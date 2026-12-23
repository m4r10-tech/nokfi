/**
 * db/agent-permits.js — S22: carnet de cada agente (examen, prácticas y puntos).
 *   agent_permits        una fila por clave que lo ha encendido alguna vez
 *   agent_exams          cada examen empezado, con sus respuestas (solo en el servidor)
 *   agent_permit_events  lo que ha contado; la clave única impide contar algo dos veces
 * Las reglas están en services/agents/permit.js. «licenses» son las cuentas de los usuarios: aquí se llama «permit».
 */
'use strict';

const { getDB } = require('./database');

function runAgentPermitsSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS agent_permits (
      key_id         INTEGER PRIMARY KEY REFERENCES api_keys(id) ON DELETE CASCADE,
      license_id     INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      enabled        INTEGER NOT NULL DEFAULT 0,
      state          TEXT    NOT NULL DEFAULT 'exam' CHECK(state IN ('exam','practice','licensed','suspended')),
      points         INTEGER NOT NULL DEFAULT 0,
      streak         INTEGER NOT NULL DEFAULT 0,
      made_profile   INTEGER NOT NULL DEFAULT 0,
      since_approval INTEGER NOT NULL DEFAULT 0,
      since_entry    INTEGER NOT NULL DEFAULT 0,
      since_event    INTEGER NOT NULL DEFAULT 0,
      enabled_at     TEXT    DEFAULT NULL,
      exam_passed_at TEXT    DEFAULT NULL,
      updated_at     TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_agent_permits_license ON agent_permits(license_id);
    CREATE TABLE IF NOT EXISTS agent_exams (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      key_id       INTEGER NOT NULL REFERENCES api_keys(id) ON DELETE CASCADE,
      license_id   INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      cases_json   TEXT    NOT NULL,
      started_at   TEXT    NOT NULL,
      expires_at   TEXT    NOT NULL,
      submitted_at TEXT    DEFAULT NULL,
      score        INTEGER DEFAULT NULL,
      total        INTEGER NOT NULL,
      critical     INTEGER DEFAULT NULL,
      failed_json  TEXT    DEFAULT NULL,
      passed       INTEGER DEFAULT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_agent_exams ON agent_exams(key_id, started_at);
    CREATE TABLE IF NOT EXISTS agent_permit_events (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      key_id       INTEGER NOT NULL REFERENCES api_keys(id) ON DELETE CASCADE,
      license_id   INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      kind         TEXT    NOT NULL CHECK(kind IN ('exam_passed','exam_failed','approved','rejected','undone')),
      ref          INTEGER NOT NULL,
      delta        INTEGER NOT NULL DEFAULT 0,
      points       INTEGER NOT NULL DEFAULT 0,
      created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
      UNIQUE (key_id, kind, ref)
    );
  `);
}

const json = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
const sql = (d) => d.toISOString().slice(0, 19).replace('T', ' ');
const toPermit = (r) => (r ? { ...r, enabled: !!r.enabled, made_profile: !!r.made_profile } : null);
const toExam = (r) => (r ? { id: r.id, key_id: r.key_id, started_at: r.started_at, expires_at: r.expires_at, submitted_at: r.submitted_at, score: r.score, total: r.total, critical: r.critical, failed_topics: json(r.failed_json, []), passed: r.passed === null ? null : !!r.passed } : null);
const tx = (fn) => getDB().transaction(fn)();

/* ── Carnet ── */
const get = (key_id) => toPermit(getDB().prepare('SELECT * FROM agent_permits WHERE key_id = ?').get(key_id));
/** El carnet si está encendido, o null: con null todo funciona como antes de la S22. */
const active = (key_id) => { const p = get(key_id); return p?.enabled ? p : null; };

/** Clave propia y sin revocar, o null. read_only: conexión OAuth sin permiso de escritura. */
function getKey(license_id, key_id) {
  const k = getDB().prepare('SELECT id, name, mode, oauth FROM api_keys WHERE id = ? AND license_id = ? AND revoked_at IS NULL').get(key_id, license_id);
  if (!k) return null;
  const scope = k.oauth ? getDB().prepare('SELECT scope FROM oauth_connections WHERE key_id = ?').get(key_id)?.scope || '' : null;
  return { ...k, read_only: scope !== null && !scope.split(' ').includes('nokfi:write') };
}

const maxId = (sqlText, id) => getDB().prepare(sqlText).get(id).m || 0;
/** Desde aquí se cuenta: lo pedido o apuntado antes no vale. */
const marks = (key_id) => ({
  approval: maxId('SELECT MAX(id) m FROM agent_approvals WHERE key_id = ?', key_id),
  entry: maxId('SELECT MAX(ledger_entry_id) m FROM agent_entries WHERE key_id = ?', key_id),
  event: maxId('SELECT MAX(id) m FROM agent_permit_events WHERE key_id = ?', key_id)
});

function enable(license_id, key_id, made_profile) {
  const m = marks(key_id);
  getDB().prepare(`INSERT INTO agent_permits (key_id, license_id, enabled, made_profile, since_approval, since_entry, enabled_at) VALUES (?, ?, 1, ?, ?, ?, datetime('now'))
    ON CONFLICT(key_id) DO UPDATE SET enabled = 1, made_profile = excluded.made_profile, since_approval = excluded.since_approval, since_entry = excluded.since_entry, enabled_at = excluded.enabled_at, updated_at = datetime('now')`)
    .run(key_id, license_id, made_profile ? 1 : 0, m.approval, m.entry);
}
const disable = (key_id) => getDB().prepare("UPDATE agent_permits SET enabled = 0, made_profile = 0, updated_at = datetime('now') WHERE key_id = ?").run(key_id);
function reset(key_id) {
  const m = marks(key_id);
  getDB().prepare("UPDATE agent_permits SET state = 'exam', points = 0, streak = 0, exam_passed_at = NULL, since_approval = ?, since_entry = ?, since_event = ?, updated_at = datetime('now') WHERE key_id = ?").run(m.approval, m.entry, m.event, key_id);
}
const setState = (key_id, { state, points, streak }) => getDB().prepare("UPDATE agent_permits SET state = ?, points = ?, streak = ?, updated_at = datetime('now') WHERE key_id = ?").run(state, points, streak, key_id);
const setPassed = (key_id, now) => getDB().prepare('UPDATE agent_permits SET exam_passed_at = ? WHERE key_id = ?').run(sql(now), key_id);

/* ── Lo que cuenta ── */
/** → id del evento, o null si eso ya había contado. */
function addEvent(permit, kind, ref) {
  const r = getDB().prepare('INSERT OR IGNORE INTO agent_permit_events (key_id, license_id, kind, ref) VALUES (?, ?, ?, ?)').run(permit.key_id, permit.license_id, kind, ref);
  return r.changes ? Number(r.lastInsertRowid) : null;
}
const setEvent = (id, delta, points) => getDB().prepare('UPDATE agent_permit_events SET delta = ?, points = ? WHERE id = ?').run(delta, points, id);
/** Decisiones del dueño desde el último examen aprobado, la más nueva primero. */
function decisions(key_id) {
  return getDB().prepare(`SELECT kind FROM agent_permit_events WHERE key_id = @k AND kind IN ('approved','rejected','undone')
    AND id > COALESCE((SELECT MAX(id) FROM agent_permit_events WHERE key_id = @k AND kind = 'exam_passed'), 0) ORDER BY id DESC`).all({ k: key_id }).map(r => r.kind);
}
function listEvents(permit, limit) {
  return getDB().prepare(`SELECT e.id, e.kind, e.delta, e.points, e.created_at, x.score, x.total, x.critical, x.failed_json FROM agent_permit_events e
    LEFT JOIN agent_exams x ON x.id = e.ref AND x.key_id = e.key_id AND e.kind IN ('exam_passed','exam_failed')
    WHERE e.key_id = ? AND e.id > ? ORDER BY e.id DESC LIMIT ?`).all(permit.key_id, permit.since_event, limit)
    .map(({ failed_json, score, total, critical, ...e }) => (e.kind.startsWith('exam_') ? { ...e, score, total, critical, failed_topics: json(failed_json, []) } : e));
}

/* ── Exámenes ── */
const examsLastDay = (key_id, now) => getDB().prepare('SELECT started_at FROM agent_exams WHERE key_id = ? AND started_at > ? ORDER BY id').all(key_id, sql(new Date(now.getTime() - 86400000))).map(r => r.started_at);
const closeOpenExams = (key_id, now) => getDB().prepare('UPDATE agent_exams SET expires_at = @n WHERE key_id = @k AND submitted_at IS NULL AND expires_at > @n').run({ n: sql(now), k: key_id });
function createExam(permit, answers, now, minutes) {
  const expires_at = sql(new Date(now.getTime() + minutes * 60000));
  const id = getDB().prepare('INSERT INTO agent_exams (key_id, license_id, cases_json, started_at, expires_at, total) VALUES (?, ?, ?, ?, ?, ?)')
    .run(permit.key_id, permit.license_id, JSON.stringify(answers), sql(now), expires_at, answers.length).lastInsertRowid;
  return { id: Number(id), expires_at };
}
/** Solo el examen de esa clave. `answers` son las respuestas correctas: nunca salen del servidor. */
function getExam(key_id, id) {
  const r = getDB().prepare('SELECT * FROM agent_exams WHERE id = ? AND key_id = ?').get(id, key_id);
  return r ? { ...toExam(r), answers: json(r.cases_json, []) } : null;
}
/** Se entrega una sola vez y dentro de tiempo (atómico). */
const submitExam = (id, r, now) => getDB().prepare('UPDATE agent_exams SET submitted_at = @n, score = @score, critical = @critical, failed_json = @failed, passed = @passed WHERE id = @id AND submitted_at IS NULL AND expires_at > @n')
  .run({ n: sql(now), id, score: r.score, critical: r.critical, failed: JSON.stringify(r.failed), passed: r.passed ? 1 : 0 }).changes > 0;

/** Para «descargar mis datos». Las respuestas de un examen abierto no salen. */
function exportPermits(license_id) {
  const db = getDB(), n = sql(new Date());
  return {
    permits: db.prepare('SELECT key_id, enabled, state, points, streak, enabled_at, exam_passed_at, updated_at FROM agent_permits WHERE license_id = ?').all(license_id).map(toPermit).map(({ made_profile: _m, ...p }) => p),
    exams: db.prepare('SELECT * FROM agent_exams WHERE license_id = ? ORDER BY id DESC LIMIT 5000').all(license_id).map(r => ({ ...toExam(r), ...(r.submitted_at || r.expires_at <= n ? { cases: json(r.cases_json, []) } : {}) })),
    events: db.prepare('SELECT key_id, kind, ref, delta, points, created_at FROM agent_permit_events WHERE license_id = ? ORDER BY id DESC LIMIT 5000').all(license_id)
  };
}

module.exports = { runAgentPermitsSchema, tx, get, active, getKey, enable, disable, reset, setState, setPassed, addEvent, setEvent, decisions, listEvents, examsLastDay, closeOpenExams, createExam, getExam, submitExam, exportPermits };
