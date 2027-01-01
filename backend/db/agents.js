/**
 * db/agents.js — sesión 19: agentes de IA que trabajan con Nokfi.
 *
 *   agent_profiles   una clave de API configurada como agente, su nivel por área y sus máximos (por acción y, S24, al día)
 *   owner_rules      normas del dueño (valen para todos sus agentes)
 *   agent_approvals  acciones que esperan el sí del dueño
 *   agent_actions    comprobantes firmados de lo que hace cada agente
 *   agent_entries    qué apuntes del libro añadió un agente
 *   party_ibans      huella + 4 últimos del IBAN de un proveedor (nunca entero)
 *   bank_movements   movimientos del banco que pasa el agente
 *   approval_links   enlaces de un solo uso para aprobar desde el email (S21, solo la huella)
 */

'use strict';

const { getDB } = require('./database');

const AREAS = ['collections', 'expenses', 'invoices', 'taxes'];
const DEFAULT_LEVEL = 2;

function runAgentsSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS agent_profiles (
      key_id       INTEGER PRIMARY KEY REFERENCES api_keys(id) ON DELETE CASCADE,
      license_id   INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      name         TEXT    NOT NULL DEFAULT '',
      levels_json  TEXT    NOT NULL DEFAULT '{}',
      max_amount   REAL    DEFAULT NULL,
      updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_agent_profiles_license ON agent_profiles(license_id);
    CREATE TABLE IF NOT EXISTS owner_rules (
      license_id   INTEGER PRIMARY KEY REFERENCES licenses(id) ON DELETE CASCADE,
      max_amount   REAL    DEFAULT NULL,
      min_cash     REAL    DEFAULT NULL,
      blocked_json TEXT    NOT NULL DEFAULT '[]',
      notes_json   TEXT    NOT NULL DEFAULT '[]',
      updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS agent_approvals (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id   INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      key_id       INTEGER NOT NULL REFERENCES api_keys(id) ON DELETE CASCADE,
      tool         TEXT    NOT NULL,
      area         TEXT    NOT NULL,
      amount       REAL    DEFAULT NULL,
      payload_hash TEXT    NOT NULL,
      summary_json TEXT    NOT NULL DEFAULT '{}',
      status       TEXT    NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','used')),
      livemode     INTEGER NOT NULL DEFAULT 1,
      created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
      decided_at   TEXT    DEFAULT NULL,
      expires_at   TEXT    NOT NULL DEFAULT (datetime('now', '+7 days'))
    );
    CREATE INDEX IF NOT EXISTS idx_agent_approvals ON agent_approvals(license_id, status, key_id);
    CREATE TABLE IF NOT EXISTS agent_actions (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id   INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      key_id       INTEGER DEFAULT NULL,
      livemode     INTEGER NOT NULL DEFAULT 1,
      receipt_json TEXT    NOT NULL,
      signature    TEXT    NOT NULL,
      created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_agent_actions ON agent_actions(license_id, id);
    CREATE TABLE IF NOT EXISTS agent_entries (
      ledger_entry_id INTEGER NOT NULL,
      license_id   INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      key_id       INTEGER NOT NULL,
      agent_name   TEXT    NOT NULL DEFAULT '',
      summary      TEXT    NOT NULL DEFAULT '',
      created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
      undone_at    TEXT    DEFAULT NULL,
      PRIMARY KEY (license_id, ledger_entry_id)
    );
    CREATE TABLE IF NOT EXISTS party_ibans (
      license_id   INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      party_key    TEXT    NOT NULL,
      party_name   TEXT    NOT NULL DEFAULT '',
      secret_id    TEXT    NOT NULL,
      iban_hash    TEXT    NOT NULL,
      last4        TEXT    NOT NULL,
      created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (license_id, party_key)
    );
    CREATE TABLE IF NOT EXISTS bank_movements (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id   INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      key_id       INTEGER NOT NULL,
      fingerprint  TEXT    NOT NULL,
      date         TEXT    NOT NULL,
      amount       REAL    NOT NULL,
      concept      TEXT    NOT NULL DEFAULT '',
      created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
      UNIQUE (license_id, fingerprint)
    );
    CREATE TABLE IF NOT EXISTS approval_links (
      token_hash   TEXT    PRIMARY KEY,
      license_id   INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      kind         TEXT    NOT NULL,
      ref_id       INTEGER NOT NULL,
      expires_at   TEXT    NOT NULL,
      created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_approval_links ON approval_links(license_id, created_at);
  `);
  // S21: lo que hace falta para que Nokfi haga la acción al aprobarla y el agente recoja el resultado.
  const { ensureColumn } = require('./schema4');
  ensureColumn(db, 'agent_approvals', 'args_json', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'agent_approvals', 'result_json', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'agent_approvals', 'executed_at', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'agent_approvals', 'delivered_at', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'agent_approvals', 'notify_at', 'TEXT DEFAULT NULL'); // S23: se preguntó en el chat; el email sale a esta hora si sigue pendiente
  ensureColumn(db, 'owner_rules', 'approval_emails', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn(db, 'approval_links', 'away_id', 'INTEGER DEFAULT NULL'); // S22: enlace de la persona de confianza (vacío = del dueño)
  // S24: máximo al día, opcional: el de un agente y el de todos juntos (services/agents/daily.js).
  ensureColumn(db, 'agent_profiles', 'max_per_day', 'REAL DEFAULT NULL');
  ensureColumn(db, 'owner_rules', 'max_per_day', 'REAL DEFAULT NULL');
  db.exec('CREATE INDEX IF NOT EXISTS idx_agent_actions_day ON agent_actions(license_id, created_at)');
}

const json = (s, d) => { try { return JSON.parse(s); } catch { return d; } };

function cleanLevels(raw) {
  const out = {};
  for (const a of AREAS) out[a] = [1, 2, 3].includes(raw?.[a]) ? raw[a] : DEFAULT_LEVEL;
  return out;
}
const toProfile = (r) => (r ? { key_id: r.key_id, name: r.name, levels: cleanLevels(json(r.levels_json, {})), max_amount: r.max_amount, max_per_day: r.max_per_day } : null);

const getProfile = (keyId) => toProfile(getDB().prepare('SELECT * FROM agent_profiles WHERE key_id = ?').get(keyId));

function listProfiles(license_id) {
  return getDB().prepare('SELECT * FROM agent_profiles WHERE license_id = ?').all(license_id).map(toProfile);
}

/** Solo sobre una clave propia y sin revocar. Sin `max_per_day` (S24), se queda el que tenía. */
function saveProfile(license_id, keyId, { name, levels, max_amount, max_per_day = getProfile(keyId)?.max_per_day ?? null }) {
  const key = getDB().prepare('SELECT id FROM api_keys WHERE id = ? AND license_id = ? AND revoked_at IS NULL').get(keyId, license_id);
  if (!key) return null;
  getDB().prepare(`INSERT INTO agent_profiles (key_id, license_id, name, levels_json, max_amount, max_per_day) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(key_id) DO UPDATE SET name = excluded.name, levels_json = excluded.levels_json, max_amount = excluded.max_amount, max_per_day = excluded.max_per_day, updated_at = datetime('now')`)
    .run(keyId, license_id, name, JSON.stringify(cleanLevels(levels)), max_amount, max_per_day);
  return getProfile(keyId);
}

const removeProfile = (license_id, keyId) => getDB().prepare('DELETE FROM agent_profiles WHERE key_id = ? AND license_id = ?').run(keyId, license_id).changes > 0;

function getRules(license_id) {
  const r = getDB().prepare('SELECT * FROM owner_rules WHERE license_id = ?').get(license_id);
  return { max_amount: r?.max_amount ?? null, max_per_day: r?.max_per_day ?? null, min_cash: r?.min_cash ?? null, blocked_parties: json(r?.blocked_json, []), notes: json(r?.notes_json, []) };
}

/** ¿Está esta empresa en las bloqueadas por el dueño? Por nombre exacto (sin mayúsculas) o por NIF. */
function isBlocked(rules, { party_name = '', party_nif = '' }) {
  const name = String(party_name || '').trim().toLowerCase(), nif = String(party_nif || '').toUpperCase().replace(/[\s.-]/g, '');
  return rules.blocked_parties.some(b => { const s = String(b).trim(); return !!s && ((name && s.toLowerCase() === name) || (nif && s.toUpperCase().replace(/[\s.-]/g, '') === nif)); });
}

/** Sin `max_per_day` (S24), se queda el que había. */
function saveRules(license_id, { max_per_day = getRules(license_id).max_per_day, ...r }) {
  getDB().prepare(`INSERT INTO owner_rules (license_id, max_amount, max_per_day, min_cash, blocked_json, notes_json) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(license_id) DO UPDATE SET max_amount = excluded.max_amount, max_per_day = excluded.max_per_day, min_cash = excluded.min_cash, blocked_json = excluded.blocked_json, notes_json = excluded.notes_json, updated_at = datetime('now')`)
    .run(license_id, r.max_amount, max_per_day, r.min_cash, JSON.stringify(r.blocked_parties), JSON.stringify(r.notes));
  return getRules(license_id);
}

/* ── Aprobaciones ── */
const LIVE = "expires_at > datetime('now')";
const toApproval = (r) => ({ id: r.id, key_id: r.key_id, tool: r.tool, area: r.area, amount: r.amount, summary: json(r.summary_json, {}), status: r.status, livemode: !!r.livemode, created_at: r.created_at, decided_at: r.decided_at, expires_at: r.expires_at, executed_at: r.executed_at, error: r.executed_at ? null : json(r.result_json, null) });

function findOpenApproval(key_id, hash) {
  const r = getDB().prepare(`SELECT * FROM agent_approvals WHERE key_id = ? AND payload_hash = ? AND status IN ('pending','approved','rejected') AND ${LIVE} ORDER BY id DESC LIMIT 1`).get(key_id, hash);
  return r ? toApproval(r) : null;
}
/** S22: ¿ya pidió esto mismo y sigue abierto, o está hecho y aún no ha recogido el resultado? */
const hasRequest = (key_id, hash) => !!findOpenApproval(key_id, hash) || !!getDB().prepare(`SELECT 1 FROM agent_approvals WHERE key_id = ? AND payload_hash = ? AND executed_at IS NOT NULL AND delivered_at IS NULL AND ${LIVE}`).get(key_id, hash);
const countPending = (license_id) => getDB().prepare(`SELECT COUNT(*) c FROM agent_approvals WHERE license_id = ? AND status = 'pending' AND ${LIVE}`).get(license_id).c;
function createApproval(a) {
  const info = getDB().prepare('INSERT INTO agent_approvals (license_id, key_id, tool, area, amount, payload_hash, summary_json, livemode, args_json, notify_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime(?))')
    .run(a.license_id, a.key_id, a.tool, a.area, a.amount, a.hash, JSON.stringify(a.summary), a.livemode ? 1 : 0, a.args === undefined ? null : JSON.stringify(a.args), a.notify_at || null);
  return getApproval(a.license_id, Number(info.lastInsertRowid));
}
function getApproval(license_id, id) {
  const r = getDB().prepare('SELECT * FROM agent_approvals WHERE id = ? AND license_id = ?').get(id, license_id);
  return r ? toApproval(r) : null;
}
/** approved → used, una sola vez (atómico). */
const useApproval = (id) => getDB().prepare(`UPDATE agent_approvals SET status = 'used' WHERE id = ? AND status = 'approved' AND ${LIVE}`).run(id).changes > 0;
/** La acción falló después de usar el permiso: vuelve a estar aprobada. */
const releaseApproval = (id) => getDB().prepare("UPDATE agent_approvals SET status = 'approved' WHERE id = ? AND status = 'used'").run(id);
/** S24: el agente lo hace por su cuenta (ya cabe en el máximo) y la petición que esperaba se cierra: aprobarla después no lo hace otra vez. */
const closePending = (id) => getDB().prepare("UPDATE agent_approvals SET status = 'used' WHERE id = ? AND status = 'pending'").run(id).changes > 0;
const reopenPending = (id) => getDB().prepare("UPDATE agent_approvals SET status = 'pending' WHERE id = ? AND status = 'used' AND executed_at IS NULL").run(id);
function decideApproval(license_id, id, approve) {
  return getDB().prepare(`UPDATE agent_approvals SET status = ?, decided_at = datetime('now') WHERE id = ? AND license_id = ? AND status = 'pending' AND ${LIVE}`)
    .run(approve ? 'approved' : 'rejected', id, license_id).changes > 0;
}
/** Contenido exacto que pidió el agente (undefined en los permisos de antes de la S21). */
function approvalArgs(license_id, id) {
  const r = getDB().prepare('SELECT args_json FROM agent_approvals WHERE id = ? AND license_id = ?').get(id, license_id);
  return r?.args_json ? json(r.args_json, undefined) : undefined;
}
/** Hecho por Nokfi tras el sí del dueño: el agente recoge `out` la próxima vez que repita la llamada. */
const saveExecuted = (id, out) => getDB().prepare("UPDATE agent_approvals SET status = 'used', executed_at = datetime('now'), result_json = ?, args_json = NULL WHERE id = ?").run(JSON.stringify(out), id);
/** Aprobado, pero no se pudo hacer: se guarda el motivo. */
const saveExecError = (id, error) => getDB().prepare('UPDATE agent_approvals SET result_json = ? WHERE id = ?').run(JSON.stringify(error), id);
/** Resultado de lo que ya hizo Nokfi, una sola vez: repetir la llamada no lo hace dos veces. */
function takeExecuted(key_id, hash) {
  const r = getDB().prepare(`SELECT id, result_json FROM agent_approvals WHERE key_id = ? AND payload_hash = ? AND executed_at IS NOT NULL AND delivered_at IS NULL AND ${LIVE} ORDER BY id LIMIT 1`).get(key_id, hash);
  if (!r || !getDB().prepare("UPDATE agent_approvals SET delivered_at = datetime('now') WHERE id = ? AND delivered_at IS NULL").run(r.id).changes) return null;
  return { id: r.id, out: json(r.result_json, null) };
}
/** S23: el resultado de un permiso concreto, para la misma llamada que lo pidió en el chat (si se corta la red, puede volver a pedirlo). */
function resultOf(key_id, id) {
  const r = getDB().prepare('SELECT result_json FROM agent_approvals WHERE id = ? AND key_id = ? AND executed_at IS NOT NULL').get(id, key_id);
  if (!r?.result_json) return null;
  getDB().prepare("UPDATE agent_approvals SET delivered_at = datetime('now') WHERE id = ? AND delivered_at IS NULL").run(id);
  return json(r.result_json, null);
}
/** S23: emails de permiso que esperaban por haberse preguntado en el chat y a los que ya les toca. */
const dueNotices = (now) => getDB().prepare(`SELECT id, license_id, key_id, livemode FROM agent_approvals WHERE notify_at IS NOT NULL AND notify_at <= datetime(?) AND status = 'pending' AND ${LIVE} ORDER BY id LIMIT 100`).all(now);
/** Se queda con el email que esperaba: true una sola vez. */
const takeNotice = (id) => getDB().prepare("UPDATE agent_approvals SET notify_at = NULL WHERE id = ? AND notify_at IS NOT NULL AND status = 'pending'").run(id).changes > 0;
/** Estado de un permiso para el agente que lo pidió. */
function approvalStatus(license_id, key_id, id) {
  const r = getDB().prepare(`SELECT *, (${LIVE}) AS live FROM agent_approvals WHERE id = ? AND license_id = ? AND key_id = ?`).get(id, license_id, key_id);
  if (!r) return null;
  const status = r.executed_at || r.status === 'used' ? 'done' : r.status === 'rejected' ? 'rejected' : !r.live ? 'expired' : r.status === 'approved' && r.result_json ? 'failed' : r.status;
  return { approval_id: r.id, tool: r.tool, status, expires_at: r.expires_at, result: r.result_json ? (r.executed_at ? json(r.result_json, {}).body : json(r.result_json, null)) : null };
}
/** El contenido pedido y el resultado no se guardan más de lo que hace falta. */
const purgeApprovals = () => getDB().prepare(`UPDATE agent_approvals SET args_json = NULL, result_json = NULL WHERE (args_json IS NOT NULL OR result_json IS NOT NULL) AND (status = 'rejected' OR NOT ${LIVE})`).run().changes;

/* ── Enlaces de aprobación por email ── */
const linkHash = (t) => require('crypto').createHash('sha256').update(t).digest('hex');
function createApprovalLink(license_id, kind, ref_id, expires_at, away_id = null) {
  const token = require('crypto').randomBytes(32).toString('base64url');
  getDB().prepare('INSERT INTO approval_links (token_hash, license_id, kind, ref_id, expires_at, away_id) VALUES (?, ?, ?, ?, ?, ?)').run(linkHash(token), license_id, kind, ref_id, expires_at, away_id);
  return token;
}
function resolveApprovalLink(token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{40,50}$/.test(token)) return null;
  return getDB().prepare("SELECT license_id, kind, ref_id, away_id FROM approval_links WHERE token_hash = ? AND expires_at > datetime('now')").get(linkHash(token)) || null;
}
const approvalLinksToday = (license_id) => getDB().prepare("SELECT COUNT(*) c FROM approval_links WHERE license_id = ? AND created_at > datetime('now', '-1 day')").get(license_id).c;
const purgeApprovalLinks = () => getDB().prepare("DELETE FROM approval_links WHERE expires_at < datetime('now', '-1 day')").run().changes;
function getApprovalEmails(license_id) {
  const r = getDB().prepare('SELECT approval_emails e FROM owner_rules WHERE license_id = ?').get(license_id);
  return r ? !!r.e : true;
}
function setApprovalEmails(license_id, on) {
  getDB().prepare(`INSERT INTO owner_rules (license_id, approval_emails) VALUES (?, ?)
    ON CONFLICT(license_id) DO UPDATE SET approval_emails = excluded.approval_emails`).run(license_id, on ? 1 : 0);
  return getApprovalEmails(license_id);
}

function listApprovals(license_id, { pending = false, limit = 100 } = {}) {
  return getDB().prepare(`SELECT * FROM agent_approvals WHERE license_id = ? ${pending ? `AND status = 'pending' AND ${LIVE}` : ''} ORDER BY id DESC LIMIT ?`).all(license_id, limit).map(toApproval);
}

/* ── Comprobantes ── */
function insertAction(a) {
  return Number(getDB().prepare('INSERT INTO agent_actions (license_id, key_id, livemode, receipt_json, signature) VALUES (?, ?, ?, ?, ?)')
    .run(a.license_id, a.key_id, a.livemode ? 1 : 0, a.receipt, a.signature).lastInsertRowid);
}
function listActions(license_id, { key_id, livemode, before, limit = 50 } = {}) {
  const where = ['license_id = ?'], args = [license_id];
  if (key_id) { where.push('key_id = ?'); args.push(key_id); }
  if (livemode !== undefined) { where.push('livemode = ?'); args.push(livemode ? 1 : 0); }
  if (Number(before) > 0) { where.push('id < ?'); args.push(Number(before)); }
  return getDB().prepare(`SELECT * FROM agent_actions WHERE ${where.join(' AND ')} ORDER BY id DESC LIMIT ?`).all(...args, Math.min(Math.max(Math.trunc(Number(limit)) || 50, 1), 200))
    .map(r => ({ id: r.id, key_id: r.key_id, livemode: !!r.livemode, created_at: r.created_at, receipt: json(r.receipt_json, {}), signature: r.signature }));
}

/** S24: euros, sin signo, de lo que los agentes han hecho solos desde `since` (UTC): los de una clave o, sin ella, los de todas. No cuenta lo que aprobó el dueño ni lo que no mueve dinero (`other`). */
const aloneSince = (license_id, since, livemode, key_id = null) => getDB().prepare(`SELECT COALESCE(SUM(ABS(json_extract(receipt_json, '$.amount'))), 0) n FROM agent_actions
  WHERE license_id = ? AND created_at >= ? AND livemode = ? AND (? IS NULL OR key_id = ?)
    AND json_extract(receipt_json, '$.reasons[0]') = 'within_limits' AND json_extract(receipt_json, '$.area') <> 'other'`).get(license_id, since, livemode ? 1 : 0, key_id, key_id).n;

function lastBalanceReceipt(license_id) {
  const r = getDB().prepare(`SELECT receipt_json FROM agent_actions WHERE license_id = ? AND livemode = 1 AND receipt_json LIKE '%"tool":"set_cash_balance"%' AND receipt_json LIKE '%"verdict":"done"%' ORDER BY id DESC LIMIT 1`).get(license_id);
  return r ? json(r.receipt_json, null) : null;
}

/* ── IBAN de proveedores (solo huella) ── */
const getPartyIban = (license_id, key) => getDB().prepare('SELECT * FROM party_ibans WHERE license_id = ? AND party_key = ?').get(license_id, key) || null;
function savePartyIban(license_id, key, name, secret_id, iban_hash, last4) {
  getDB().prepare(`INSERT INTO party_ibans (license_id, party_key, party_name, secret_id, iban_hash, last4) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(license_id, party_key) DO UPDATE SET party_name = excluded.party_name, secret_id = excluded.secret_id, iban_hash = excluded.iban_hash, last4 = excluded.last4, created_at = datetime('now')`)
    .run(license_id, key, name, secret_id, iban_hash, last4);
}
const listPartyIbans = (license_id) => getDB().prepare('SELECT party_key, party_name, last4, created_at FROM party_ibans WHERE license_id = ? ORDER BY party_name').all(license_id);
const removePartyIban = (license_id, key) => getDB().prepare('DELETE FROM party_ibans WHERE license_id = ? AND party_key = ?').run(license_id, key).changes > 0;

/* ── Apuntes añadidos por agentes y movimientos ── */
function markEntries(license_id, key_id, agent_name, items) {
  const stmt = getDB().prepare('INSERT INTO agent_entries (ledger_entry_id, license_id, key_id, agent_name, summary) VALUES (?, ?, ?, ?, ?)');
  for (const i of items) stmt.run(i.id, license_id, key_id, agent_name, i.summary);
}
const getAgentEntry = (license_id, id) => getDB().prepare('SELECT * FROM agent_entries WHERE license_id = ? AND ledger_entry_id = ?').get(license_id, id) || null;
const markUndone = (license_id, id) => getDB().prepare("UPDATE agent_entries SET undone_at = datetime('now') WHERE license_id = ? AND ledger_entry_id = ?").run(license_id, id);
/** exists: el apunte sigue en el libro (el dueño puede haberlo borrado a mano). */
const listAgentEntries = (license_id, limit = 100) => getDB().prepare(`SELECT a.ledger_entry_id, a.key_id, a.agent_name, a.summary, a.created_at, a.undone_at,
  EXISTS(SELECT 1 FROM ledger_entries l WHERE l.id = a.ledger_entry_id AND l.license_id = a.license_id) AS present
  FROM agent_entries a WHERE a.license_id = ? ORDER BY a.ledger_entry_id DESC LIMIT ?`).all(license_id, limit).map(r => ({ ...r, present: !!r.present }));
function insertMovement(license_id, key_id, m) {
  return getDB().prepare('INSERT OR IGNORE INTO bank_movements (license_id, key_id, fingerprint, date, amount, concept) VALUES (?, ?, ?, ?, ?, ?)')
    .run(license_id, key_id, m.fingerprint, m.date, m.amount, m.concept).changes > 0;
}

/** Para «descargar mis datos». */
function exportAgents(license_id) {
  const db = getDB();
  return {
    profiles: listProfiles(license_id), rules: getRules(license_id), approvals: listApprovals(license_id, { limit: -1 }), approval_emails: getApprovalEmails(license_id),
    approval_contents: db.prepare('SELECT id, args_json, result_json FROM agent_approvals WHERE license_id = ? AND (args_json IS NOT NULL OR result_json IS NOT NULL)').all(license_id),
    actions: db.prepare('SELECT id, key_id, livemode, receipt_json, signature, created_at FROM agent_actions WHERE license_id = ? ORDER BY id DESC').all(license_id),
    entries: listAgentEntries(license_id, -1), party_ibans: listPartyIbans(license_id),
    bank_movements: db.prepare('SELECT id, date, amount, concept, status, ledger_entry_id, more_entries, created_at FROM bank_movements WHERE license_id = ? ORDER BY date DESC').all(license_id)
  };
}

module.exports = {
  AREAS, DEFAULT_LEVEL, runAgentsSchema, cleanLevels, getProfile, listProfiles, saveProfile, removeProfile, getRules, saveRules, isBlocked,
  findOpenApproval, hasRequest, countPending, createApproval, getApproval, useApproval, releaseApproval, closePending, reopenPending, decideApproval, listApprovals,
  approvalArgs, saveExecuted, saveExecError, takeExecuted, resultOf, dueNotices, takeNotice, approvalStatus, purgeApprovals,
  createApprovalLink, resolveApprovalLink, approvalLinksToday, purgeApprovalLinks, getApprovalEmails, setApprovalEmails,
  insertAction, listActions, aloneSince, lastBalanceReceipt, getPartyIban, savePartyIban, listPartyIbans, removePartyIban,
  markEntries, getAgentEntry, markUndone, listAgentEntries, insertMovement, exportAgents
};
