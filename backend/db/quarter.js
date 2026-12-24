/**
 * db/quarter.js — S21: cerrar el trimestre.
 *   ledger_files      documento de un apunte (solo si el dueño elige guardarlo). El archivo va
 *                     cifrado en disco (services/files.js); aquí, sus datos
 *   invoice_requests  facturas pedidas por email a un proveedor, una por movimiento del banco
 *   quarter_sends     envíos del trimestre a la gestoría
 */
'use strict';

const { getDB } = require('./database');

function runQuarterSchema(db) {
  const { ensureColumn } = require('./schema4');
  db.exec(`
    CREATE TABLE IF NOT EXISTS ledger_files (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id      INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      ledger_entry_id INTEGER NOT NULL UNIQUE REFERENCES ledger_entries(id) ON DELETE CASCADE,
      disk_name       TEXT    NOT NULL UNIQUE,
      name            TEXT    NOT NULL,
      mime            TEXT    NOT NULL,
      bytes           INTEGER NOT NULL,
      created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_ledger_files_license ON ledger_files (license_id);
    CREATE TABLE IF NOT EXISTS invoice_requests (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id   INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      movement_id  INTEGER NOT NULL UNIQUE REFERENCES bank_movements(id) ON DELETE CASCADE,
      party        TEXT    NOT NULL DEFAULT '',
      email        TEXT    NOT NULL,
      lang         TEXT    NOT NULL DEFAULT 'es',
      message      TEXT    NOT NULL DEFAULT '',
      insist       INTEGER NOT NULL DEFAULT 1,
      sent_count   INTEGER NOT NULL DEFAULT 0,
      last_sent_at TEXT    DEFAULT NULL,
      created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS quarter_sends (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id    INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      quarter       TEXT    NOT NULL,
      email         TEXT    NOT NULL,
      share_link_id INTEGER REFERENCES share_links(id) ON DELETE SET NULL,
      created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_quarter_sends ON quarter_sends (license_id, quarter);
  `);
  ensureColumn(db, 'company_profiles', 'advisor_email', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'company_profiles', 'advisor_lang', "TEXT NOT NULL DEFAULT 'es'");
  // Un enlace solo da los documentos si se creó para eso, y solo los de ese trimestre.
  ensureColumn(db, 'share_links', 'package_quarter', 'TEXT DEFAULT NULL');
}

/* Documentos */
const FILE = 'SELECT f.id, f.ledger_entry_id, f.disk_name, f.name, f.mime, f.bytes, f.created_at FROM ledger_files f WHERE f.license_id = ?';
const getFile = (license_id, entry_id) => getDB().prepare(`${FILE} AND f.ledger_entry_id = ?`).get(license_id, entry_id) || null;
const listFiles = (license_id) => getDB().prepare(`${FILE} ORDER BY f.id DESC`).all(license_id);
/** Lo que ocupa la cuenta. S23: también lo subido y sin unir (db/uploads.js). */
const usage = (license_id) => getDB().prepare('SELECT COUNT(*) files, COALESCE(SUM(bytes), 0) bytes FROM (SELECT bytes FROM ledger_files WHERE license_id = ? UNION ALL SELECT bytes FROM uploads WHERE license_id = ?)').get(license_id, license_id);
/** S23: `f.created_at`, solo si ya estaba subido (db/uploads.js): unirlo a un apunte no alarga su plazo. */
function saveFile(license_id, entry_id, f) {
  const db = getDB();
  db.transaction(() => {
    db.prepare('DELETE FROM ledger_files WHERE license_id = ? AND ledger_entry_id = ?').run(license_id, entry_id);
    db.prepare("INSERT INTO ledger_files (license_id, ledger_entry_id, disk_name, name, mime, bytes, created_at) VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')))").run(license_id, entry_id, f.disk_name, f.name, f.mime, f.bytes, f.created_at || null);
  })();
  return getFile(license_id, entry_id);
}
const deleteFile = (license_id, entry_id) => getDB().prepare('DELETE FROM ledger_files WHERE license_id = ? AND ledger_entry_id = ?').run(license_id, entry_id).changes > 0;
const deleteAllFiles = (license_id) => getDB().prepare('DELETE FROM ledger_files WHERE license_id = ?').run(license_id).changes;
const deleteOldFiles = (days) => getDB().prepare("DELETE FROM ledger_files WHERE created_at < datetime('now', ?)").run(`-${days} days`).changes;
const diskNames = () => new Set(getDB().prepare('SELECT disk_name FROM ledger_files UNION ALL SELECT disk_name FROM uploads').all().map(r => r.disk_name));

/* Facturas pedidas */
const toReq = (r) => r && { ...r, insist: !!r.insist };
const listRequests = (license_id) => getDB().prepare('SELECT * FROM invoice_requests WHERE license_id = ? ORDER BY id DESC').all(license_id).map(toReq);
const getRequest = (license_id, id) => toReq(getDB().prepare('SELECT * FROM invoice_requests WHERE license_id = ? AND id = ?').get(license_id, id)) || null;
const requestFor = (license_id, movement_id) => toReq(getDB().prepare('SELECT * FROM invoice_requests WHERE license_id = ? AND movement_id = ?').get(license_id, movement_id)) || null;
function createRequest(license_id, r) {
  const info = getDB().prepare('INSERT INTO invoice_requests (license_id, movement_id, party, email, lang, message, insist) VALUES (?, ?, ?, ?, ?, ?, ?)').run(license_id, r.movement_id, r.party, r.email, r.lang, r.message, r.insist ? 1 : 0);
  return getRequest(license_id, Number(info.lastInsertRowid));
}
const updateRequest = (license_id, id, r) => getDB().prepare('UPDATE invoice_requests SET party = ?, email = ?, lang = ?, message = ?, insist = ? WHERE license_id = ? AND id = ?').run(r.party, r.email, r.lang, r.message, r.insist ? 1 : 0, license_id, id);
/** Apunta el envío ANTES de mandarlo y solo si nadie lo ha apuntado ya (dos clics no mandan dos). */
const claimSend = (license_id, id, from, at) => getDB().prepare('UPDATE invoice_requests SET sent_count = sent_count + 1, last_sent_at = ? WHERE license_id = ? AND id = ? AND sent_count = ?').run(at, license_id, id, from).changes > 0;
const undoSend = (license_id, id, prev) => getDB().prepare('UPDATE invoice_requests SET sent_count = ?, last_sent_at = ? WHERE license_id = ? AND id = ?').run(prev.sent_count, prev.last_sent_at, license_id, id);
const stopRequest = (license_id, id) => getDB().prepare('UPDATE invoice_requests SET insist = 0 WHERE license_id = ? AND id = ?').run(license_id, id).changes > 0;
const deleteRequest = (license_id, id) => getDB().prepare('DELETE FROM invoice_requests WHERE license_id = ? AND id = ?').run(license_id, id);

/* Gestoría */
const getAdvisor = (license_id) => { const r = getDB().prepare('SELECT advisor_email, advisor_lang FROM company_profiles WHERE license_id = ?').get(license_id); return { email: r?.advisor_email || '', lang: r?.advisor_lang || 'es' }; };
function setAdvisor(license_id, { email, lang }) {
  const db = getDB();
  db.prepare('INSERT OR IGNORE INTO company_profiles (license_id) VALUES (?)').run(license_id);
  db.prepare('UPDATE company_profiles SET advisor_email = ?, advisor_lang = ? WHERE license_id = ?').run(email, lang, license_id);
}
const listSends = (license_id, quarter) => getDB().prepare('SELECT id, quarter, email, share_link_id, created_at FROM quarter_sends WHERE license_id = ? AND (? IS NULL OR quarter = ?) ORDER BY id DESC').all(license_id, quarter ?? null, quarter ?? null);
const addSend = (license_id, quarter, email, share_link_id) => getDB().prepare('INSERT INTO quarter_sends (license_id, quarter, email, share_link_id) VALUES (?, ?, ?, ?)').run(license_id, quarter, email, share_link_id);
const setPackage = (license_id, link_id, quarter) => getDB().prepare('UPDATE share_links SET package_quarter = ? WHERE license_id = ? AND id = ?').run(quarter, license_id, link_id);

const exportQuarter = (license_id) => ({
  advisor: getAdvisor(license_id), sends: listSends(license_id), requests: listRequests(license_id),
  documents: listFiles(license_id).map(({ disk_name: _d, ...f }) => f)
});

module.exports = { runQuarterSchema, getFile, listFiles, usage, saveFile, deleteFile, deleteAllFiles, deleteOldFiles, diskNames, listRequests, getRequest, requestFor, createRequest, updateRequest, claimSend, undoSend, stopRequest, deleteRequest, getAdvisor, setAdvisor, listSends, addSend, setPackage, exportQuarter };
