/**
 * db/agents.js — sesión 19: agentes de IA que trabajan con Nokfi.
 *
 *   agent_profiles   una clave de API configurada como agente y su nivel por área
 *   owner_rules      normas del dueño (valen para todos sus agentes)
 *   agent_approvals  acciones que esperan el sí del dueño
 *   agent_actions    comprobantes firmados de lo que hace cada agente
 *   agent_entries    qué apuntes del libro añadió un agente
 *   party_ibans      huella + 4 últimos del IBAN de un proveedor (nunca entero)
 *   bank_movements   movimientos del banco que pasa el agente
 *
 * Solo tablas nuevas: ninguna tabla anterior cambia.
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
  `);
}

const json = (s, d) => { try { return JSON.parse(s); } catch { return d; } };

function cleanLevels(raw) {
  const out = {};
  for (const a of AREAS) out[a] = [1, 2, 3].includes(raw?.[a]) ? raw[a] : DEFAULT_LEVEL;
  return out;
}
const toProfile = (r) => (r ? { key_id: r.key_id, name: r.name, levels: cleanLevels(json(r.levels_json, {})), max_amount: r.max_amount } : null);

const getProfile = (keyId) => toProfile(getDB().prepare('SELECT * FROM agent_profiles WHERE key_id = ?').get(keyId));

function listProfiles(license_id) {
  return getDB().prepare('SELECT * FROM agent_profiles WHERE license_id = ?').all(license_id).map(toProfile);
}

/** Solo sobre una clave propia y sin revocar. */
function saveProfile(license_id, keyId, { name, levels, max_amount }) {
  const key = getDB().prepare('SELECT id FROM api_keys WHERE id = ? AND license_id = ? AND revoked_at IS NULL').get(keyId, license_id);
  if (!key) return null;
  getDB().prepare(`INSERT INTO agent_profiles (key_id, license_id, name, levels_json, max_amount) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(key_id) DO UPDATE SET name = excluded.name, levels_json = excluded.levels_json, max_amount = excluded.max_amount, updated_at = datetime('now')`)
    .run(keyId, license_id, name, JSON.stringify(cleanLevels(levels)), max_amount);
  return getProfile(keyId);
}

const removeProfile = (license_id, keyId) => getDB().prepare('DELETE FROM agent_profiles WHERE key_id = ? AND license_id = ?').run(keyId, license_id).changes > 0;

function getRules(license_id) {
  const r = getDB().prepare('SELECT * FROM owner_rules WHERE license_id = ?').get(license_id);
  return { max_amount: r?.max_amount ?? null, min_cash: r?.min_cash ?? null, blocked_parties: json(r?.blocked_json, []), notes: json(r?.notes_json, []) };
}

/** ¿Está esta empresa en las bloqueadas por el dueño? Por nombre exacto (sin mayúsculas) o por NIF. */
function isBlocked(rules, { party_name = '', party_nif = '' }) {
  const name = String(party_name || '').trim().toLowerCase(), nif = String(party_nif || '').toUpperCase().replace(/[\s.-]/g, '');
  return rules.blocked_parties.some(b => { const s = String(b).trim(); return !!s && ((name && s.toLowerCase() === name) || (nif && s.toUpperCase().replace(/[\s.-]/g, '') === nif)); });
}

function saveRules(license_id, r) {
  getDB().prepare(`INSERT INTO owner_rules (license_id, max_amount, min_cash, blocked_json, notes_json) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(license_id) DO UPDATE SET max_amount = excluded.max_amount, min_cash = excluded.min_cash, blocked_json = excluded.blocked_json, notes_json = excluded.notes_json, updated_at = datetime('now')`)
    .run(license_id, r.max_amount, r.min_cash, JSON.stringify(r.blocked_parties), JSON.stringify(r.notes));
  return getRules(license_id);
}

/* ── Aprobaciones ── */
const LIVE = "expires_at > datetime('now')";
const toApproval = (r) => ({ id: r.id, key_id: r.key_id, tool: r.tool, area: r.area, amount: r.amount, summary: json(r.summary_json, {}), status: r.status, livemode: !!r.livemode, created_at: r.created_at, decided_at: r.decided_at, expires_at: r.expires_at });

function findOpenApproval(key_id, hash) {
  const r = getDB().prepare(`SELECT * FROM agent_approvals WHERE key_id = ? AND payload_hash = ? AND status IN ('pending','approved','rejected') AND ${LIVE} ORDER BY id DESC LIMIT 1`).get(key_id, hash);
  return r ? toApproval(r) : null;
}
const countPending = (license_id) => getDB().prepare(`SELECT COUNT(*) c FROM agent_approvals WHERE license_id = ? AND status = 'pending' AND ${LIVE}`).get(license_id).c;
function createApproval(a) {
  const info = getDB().prepare('INSERT INTO agent_approvals (license_id, key_id, tool, area, amount, payload_hash, summary_json, livemode) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(a.license_id, a.key_id, a.tool, a.area, a.amount, a.hash, JSON.stringify(a.summary), a.livemode ? 1 : 0);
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
function decideApproval(license_id, id, approve) {
  return getDB().prepare(`UPDATE agent_approvals SET status = ?, decided_at = datetime('now') WHERE id = ? AND license_id = ? AND status = 'pending' AND ${LIVE}`)
    .run(approve ? 'approved' : 'rejected', id, license_id).changes > 0;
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
    profiles: listProfiles(license_id), rules: getRules(license_id), approvals: listApprovals(license_id, { limit: 5000 }),
    actions: db.prepare('SELECT id, key_id, livemode, receipt_json, signature, created_at FROM agent_actions WHERE license_id = ? ORDER BY id DESC LIMIT 5000').all(license_id),
    entries: listAgentEntries(license_id, 5000), party_ibans: listPartyIbans(license_id),
    bank_movements: db.prepare('SELECT date, amount, concept, created_at FROM bank_movements WHERE license_id = ? ORDER BY date DESC LIMIT 5000').all(license_id)
  };
}

module.exports = {
  AREAS, DEFAULT_LEVEL, runAgentsSchema, cleanLevels, getProfile, listProfiles, saveProfile, removeProfile, getRules, saveRules, isBlocked,
  findOpenApproval, countPending, createApproval, getApproval, useApproval, releaseApproval, decideApproval, listApprovals,
  insertAction, listActions, lastBalanceReceipt, getPartyIban, savePartyIban, listPartyIbans, removePartyIban,
  markEntries, getAgentEntry, markUndone, listAgentEntries, insertMovement, exportAgents
};
