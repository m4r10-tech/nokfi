/**
 * db/automations.js — S21: automatizaciones con interruptor.
 *   automations      una fila por licencia y receta: encendida, modo, tope y parámetros
 *   automation_runs  cada caso (una factura, un aviso…) una sola vez: la clave única
 *                    licencia + receta + caso impide repetirlo aunque el proceso se reinicie
 * Estados de un caso: pending (espera el sí) · running · done · failed · rejected · expired · gone (ya no hacía falta)
 */
'use strict';

const { getDB } = require('./database');

function runAutomationsSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS automations (
      license_id   INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      recipe       TEXT    NOT NULL,
      enabled      INTEGER NOT NULL DEFAULT 0,
      mode         TEXT    NOT NULL DEFAULT 'ask',
      max_amount   REAL    DEFAULT NULL,
      params_json  TEXT    NOT NULL DEFAULT '{}',
      enabled_at   TEXT    DEFAULT NULL,
      last_run_at  TEXT    DEFAULT NULL,
      warned_at    TEXT    DEFAULT NULL,
      PRIMARY KEY (license_id, recipe)
    );
    CREATE TABLE IF NOT EXISTS automation_runs (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id   INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      recipe       TEXT    NOT NULL,
      case_key     TEXT    NOT NULL,
      tool         TEXT    NOT NULL,
      status       TEXT    NOT NULL,
      amount       REAL    DEFAULT NULL,
      summary_json TEXT    NOT NULL DEFAULT '{}',
      args_json    TEXT    NOT NULL DEFAULT '{}',
      result_json  TEXT    DEFAULT NULL,
      attempts     INTEGER NOT NULL DEFAULT 0,
      next_at      TEXT    DEFAULT NULL,
      created_at   TEXT    NOT NULL,
      decided_at   TEXT    DEFAULT NULL,
      done_at      TEXT    DEFAULT NULL,
      expires_at   TEXT    DEFAULT NULL,
      UNIQUE (license_id, recipe, case_key)
    );
    CREATE INDEX IF NOT EXISTS idx_automation_runs_status ON automation_runs (license_id, status);
  `);
}

const json = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
const sql = (d) => d.toISOString().slice(0, 19).replace('T', ' ');
const toRow = (r) => r && { license_id: r.license_id, recipe: r.recipe, enabled: !!r.enabled, mode: r.mode, max_amount: r.max_amount, params: json(r.params_json, {}), enabled_at: r.enabled_at, last_run_at: r.last_run_at, warned_at: r.warned_at };
const toRun = (r) => r && { id: r.id, recipe: r.recipe, case_key: r.case_key, tool: r.tool, status: r.status, amount: r.amount, summary: json(r.summary_json, {}), args: json(r.args_json, {}), result: json(r.result_json, null), attempts: r.attempts, created_at: r.created_at, decided_at: r.decided_at, done_at: r.done_at, expires_at: r.expires_at };

const get = (license_id, recipe) => toRow(getDB().prepare('SELECT * FROM automations WHERE license_id = ? AND recipe = ?').get(license_id, recipe)) || null;
const isOn = (license_id, recipe) => !!getDB().prepare('SELECT 1 FROM automations WHERE license_id = ? AND recipe = ? AND enabled = 1').get(license_id, recipe);
const listEnabled = () => getDB().prepare("SELECT a.* FROM automations a JOIN licenses l ON l.id = a.license_id WHERE a.enabled = 1 AND l.status = 'active' ORDER BY a.license_id, a.recipe").all().map(toRow);

function save(license_id, recipe, { enabled, mode, max_amount, params }, now = new Date()) {
  const was = get(license_id, recipe);
  const enabled_at = enabled ? (was?.enabled ? was.enabled_at : sql(now)) : null;
  getDB().prepare(`INSERT INTO automations (license_id, recipe, enabled, mode, max_amount, params_json, enabled_at) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(license_id, recipe) DO UPDATE SET enabled = excluded.enabled, mode = excluded.mode, max_amount = excluded.max_amount, params_json = excluded.params_json, enabled_at = excluded.enabled_at`)
    .run(license_id, recipe, enabled ? 1 : 0, mode, max_amount, JSON.stringify(params), enabled_at);
  // Al apagarla, lo que esperaba el sí deja de esperar.
  if (!enabled) getDB().prepare("UPDATE automation_runs SET status = 'gone', done_at = ? WHERE license_id = ? AND recipe = ? AND status = 'pending'").run(sql(now), license_id, recipe);
  return get(license_id, recipe);
}
const touch = (license_id, recipe, now) => getDB().prepare('UPDATE automations SET last_run_at = ? WHERE license_id = ? AND recipe = ?').run(sql(now), license_id, recipe);
const setWarned = (license_id, recipe, now) => getDB().prepare('UPDATE automations SET warned_at = ? WHERE license_id = ? AND recipe = ?').run(sql(now), license_id, recipe);

/** Abre un caso nuevo. Devuelve el caso, o null si ya existía (nunca se repite). Uno caducado sin respuesta se vuelve a proponer. */
function openRun(license_id, recipe, c, status, now, expires = null) {
  const db = getDB();
  const info = db.prepare(`INSERT OR IGNORE INTO automation_runs (license_id, recipe, case_key, tool, status, amount, summary_json, args_json, created_at, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(license_id, recipe, c.key, c.tool, status, c.amount ?? null, JSON.stringify(c.summary || {}), JSON.stringify(c.args || {}), sql(now), expires ? sql(expires) : null);
  if (info.changes) return getRun(license_id, Number(info.lastInsertRowid));
  const again = db.prepare(`UPDATE automation_runs SET status = ?, amount = ?, summary_json = ?, args_json = ?, created_at = ?, expires_at = ?, attempts = 0, result_json = NULL, decided_at = NULL, done_at = NULL
    WHERE license_id = ? AND recipe = ? AND case_key = ? AND status IN ('expired','gone')`)
    .run(status, c.amount ?? null, JSON.stringify(c.summary || {}), JSON.stringify(c.args || {}), sql(now), expires ? sql(expires) : null, license_id, recipe, c.key);
  return again.changes ? toRun(db.prepare('SELECT * FROM automation_runs WHERE license_id = ? AND recipe = ? AND case_key = ?').get(license_id, recipe, c.key)) : null;
}
/** S24: los casos que esperan el sí del dueño o tuvieron un «no»: Map clave → estado. */
const askedKeys = (license_id, recipe) => new Map(getDB().prepare("SELECT case_key, status FROM automation_runs WHERE license_id = ? AND recipe = ? AND status IN ('pending','rejected')").raw().all(license_id, recipe));
const getRun = (license_id, id) => toRun(getDB().prepare('SELECT * FROM automation_runs WHERE license_id = ? AND id = ?').get(license_id, id)) || null;
/** Cambia de estado solo si sigue en `from` (atómico: dos clics a la vez no lo hacen dos veces). */
function move(license_id, id, from, to, { now = new Date(), result, decided = false, attempt = false, next = null } = {}) {
  return getDB().prepare(`UPDATE automation_runs SET status = ?, result_json = COALESCE(?, result_json), decided_at = CASE WHEN ? THEN ? ELSE decided_at END,
    done_at = CASE WHEN ? IN ('done','failed','gone','expired','rejected') THEN ? ELSE done_at END, attempts = attempts + ?, next_at = ? WHERE license_id = ? AND id = ? AND status = ?`)
    .run(to, result === undefined ? null : JSON.stringify(result), decided ? 1 : 0, sql(now), to, sql(now), attempt ? 1 : 0, next ? sql(next) : null, license_id, id, from).changes > 0;
}
const listPending = (license_id, now = new Date()) => getDB().prepare("SELECT * FROM automation_runs WHERE license_id = ? AND status = 'pending' AND expires_at > ? ORDER BY id").all(license_id, sql(now)).map(toRun);
const listRetry = (license_id, recipe, now) => getDB().prepare("SELECT * FROM automation_runs WHERE license_id = ? AND recipe = ? AND status = 'failed' AND next_at IS NOT NULL AND next_at <= ?").all(license_id, recipe, sql(now)).map(toRun);
const listRuns = (license_id, limit = 50) => getDB().prepare("SELECT * FROM automation_runs WHERE license_id = ? AND status NOT IN ('gone') ORDER BY COALESCE(done_at, created_at) DESC, id DESC LIMIT ?").all(license_id, limit).map(toRun);
/** Caducados, a medias de un reinicio y limpieza de lo muy antiguo. */
function sweep(now = new Date()) {
  const db = getDB(), at = sql(now), ago = (ms) => sql(new Date(now.getTime() - ms));
  db.prepare("UPDATE automation_runs SET status = 'expired', done_at = ? WHERE status = 'pending' AND expires_at <= ?").run(at, at);
  // Si el proceso se cortó en plena acción no se sabe si salió: no se repite, se avisa.
  // Las facturas que se repiten sí: emitir y pasar de periodo van juntos, así que volver a mirar no duplica.
  db.prepare("UPDATE automation_runs SET status = 'gone', done_at = ? WHERE recipe = 'recurring' AND status = 'running' AND COALESCE(decided_at, created_at) <= ?").run(at, ago(15 * 60000));
  db.prepare("UPDATE automation_runs SET status = 'failed', done_at = ?, next_at = NULL, result_json = ? WHERE status = 'running' AND COALESCE(decided_at, created_at) <= ?").run(at, JSON.stringify({ error: 'interrupted' }), ago(15 * 60000));
  db.prepare('DELETE FROM automation_runs WHERE created_at < ?').run(ago(400 * 86400000));
}
function stats(license_id, now = new Date()) {
  const from = sql(new Date(now.getTime() - 30 * 86400000)), out = {};
  for (const r of getDB().prepare('SELECT recipe, status, COUNT(*) n FROM automation_runs WHERE license_id = ? AND created_at >= ? GROUP BY recipe, status').all(license_id, from)) (out[r.recipe] ||= {})[r.status] = r.n;
  return out;
}
const lastFailed = (license_id, recipe, now) => toRun(getDB().prepare("SELECT * FROM automation_runs WHERE license_id = ? AND recipe = ? AND status = 'failed' AND done_at >= ? ORDER BY id DESC LIMIT 1").get(license_id, recipe, sql(new Date(now.getTime() - 3 * 86400000)))) || null;
const exportAutomations = (license_id) => ({
  settings: getDB().prepare('SELECT * FROM automations WHERE license_id = ?').all(license_id).map(toRow),
  runs: getDB().prepare('SELECT * FROM automation_runs WHERE license_id = ? ORDER BY id DESC LIMIT 5000').all(license_id).map(toRun)
});

module.exports = { runAutomationsSchema, get, isOn, listEnabled, save, touch, setWarned, openRun, askedKeys, getRun, move, listPending, listRetry, listRuns, sweep, stats, lastFailed, exportAutomations };
