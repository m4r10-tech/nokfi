/**
 * db/passports.js — S20 (fase 10): pasaporte financiero firmado.
 *
 *   passports   un pasaporte emitido: afirmaciones (umbral + se cumple, NUNCA la cifra
 *               exacta), titular (nombre comercial y NIF solo si el dueño lo marca),
 *               fechas, revocación y el JSON firmado tal cual se entregó.
 *
 * El id es largo y aleatorio (pp_ + 24 bytes en base64url, 192 bits): es lo que se
 * comparte y no se puede adivinar. Se borra con la cuenta (ON DELETE CASCADE).
 * Solo una tabla nueva: ninguna tabla anterior cambia.
 */

'use strict';

const crypto = require('crypto');
const { getDB } = require('./database');

const ID_RE = /^pp_[A-Za-z0-9_-]{32}$/;
const newId = () => `pp_${crypto.randomBytes(24).toString('base64url')}`;

function runPassportsSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS passports (
      id             TEXT    PRIMARY KEY,
      license_id     INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      claims_json    TEXT    NOT NULL,
      subject_name   TEXT    NOT NULL DEFAULT '',
      subject_tax_id TEXT    DEFAULT NULL,
      issued_at      TEXT    NOT NULL,
      expires_at     TEXT    NOT NULL,
      revoked_at     TEXT    DEFAULT NULL,
      document_json  TEXT    NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_passports_license ON passports(license_id, issued_at);
  `);
}

function insertPassport(license_id, doc) {
  getDB().prepare(`INSERT INTO passports (id, license_id, claims_json, subject_name, subject_tax_id, issued_at, expires_at, document_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(doc.id, license_id, JSON.stringify(doc.claims), doc.subject.name, doc.subject.tax_id ?? null, doc.issued_at, doc.expires_at, JSON.stringify(doc));
}

/**
 * ¿La cuenta del titular respalda sus pasaportes? Licencia activa y plan Pro o Max. Si no (suspendida,
 * impagada, revocada o bajada a Mini), un pasaporte no revocado ni caducado sale «inactive»: no vale
 * mientras tanto y vuelve a valer si la cuenta se reactiva en Pro o Max.
 */
function holderActive(license_id) {
  const l = getDB().prepare('SELECT status, plan FROM licenses WHERE id = ?').get(license_id);
  return !!l && l.status === 'active' && (l.plan === 'pro' || l.plan === 'max');
}

const statusOf = (r, now = Date.now(), active = true) =>
  (r.revoked_at ? 'revoked' : Date.parse(r.expires_at) <= now ? 'expired' : active ? 'valid' : 'inactive');

const shape = (r, active) => ({
  id: r.id, status: statusOf(r, Date.now(), active), issued_at: r.issued_at, expires_at: r.expires_at, revoked_at: r.revoked_at,
  subject: { name: r.subject_name, ...(r.subject_tax_id ? { tax_id: r.subject_tax_id } : {}) },
  claims: JSON.parse(r.claims_json)
});

function listPassports(license_id, { withDocument = false } = {}) {
  const active = holderActive(license_id);
  return getDB().prepare('SELECT * FROM passports WHERE license_id = ? ORDER BY issued_at DESC, rowid DESC').all(license_id)
    .map(r => (withDocument ? { ...shape(r, active), passport: JSON.parse(r.document_json) } : shape(r, active)));
}

/** Por id (público). null si el formato no vale o no existe. */
function findPassport(id) {
  if (typeof id !== 'string' || !ID_RE.test(id)) return null;
  return getDB().prepare('SELECT * FROM passports WHERE id = ?').get(id) || null;
}

function countActive(license_id) {
  return getDB().prepare("SELECT COUNT(*) c FROM passports WHERE license_id = ? AND revoked_at IS NULL AND expires_at > ?").get(license_id, new Date().toISOString()).c;
}

/** Revoca (efecto inmediato). null si no es suyo; si ya estaba revocado, lo deja igual. */
function revokePassport(license_id, id) {
  const r = getDB().prepare('SELECT * FROM passports WHERE id = ? AND license_id = ?').get(String(id), license_id);
  if (!r) return null;
  if (!r.revoked_at) {
    const at = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    getDB().prepare('UPDATE passports SET revoked_at = ? WHERE id = ?').run(at, r.id);
    r.revoked_at = at;
  }
  return shape(r);
}

module.exports = { runPassportsSchema, newId, ID_RE, insertPassport, listPassports, findPassport, countActive, revokePassport, statusOf, holderActive };
