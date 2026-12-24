/**
 * db/uploads.js — S23: archivos que manda una IA o un flujo antes de unirlos a un apunte.
 *   upload_links  enlace de subida de un solo uso (15 minutos). Solo su huella; al usarlo se borra
 *   uploads       archivo subido y todavía sin unir. Va cifrado en disco y dura lo mismo que los demás
 *                 documentos (services/files.js); al unirlo pasa a ledger_files y su file_id deja de existir
 * Los de una clave de prueba (livemode 0) solo los ven las claves de prueba.
 */
'use strict';

const crypto = require('crypto');
const { getDB } = require('./database');

const LINK_MINUTES = 15;

function runUploadsSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS upload_links (
      token_hash  TEXT    PRIMARY KEY,
      license_id  INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      key_id      INTEGER NOT NULL REFERENCES api_keys(id) ON DELETE CASCADE,
      livemode    INTEGER NOT NULL DEFAULT 1,
      file_id     TEXT    NOT NULL UNIQUE,
      name        TEXT    NOT NULL,
      created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
      expires_at  TEXT    NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_upload_links_license ON upload_links (license_id);
    CREATE TABLE IF NOT EXISTS uploads (
      id          TEXT    PRIMARY KEY,
      license_id  INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      livemode    INTEGER NOT NULL DEFAULT 1,
      disk_name   TEXT    NOT NULL UNIQUE,
      name        TEXT    NOT NULL,
      mime        TEXT    NOT NULL,
      bytes       INTEGER NOT NULL,
      created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
      expires_at  TEXT    NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_uploads_license ON uploads (license_id);
  `);
}

const LIVE = "expires_at > datetime('now')";
const hash = (token) => crypto.createHash('sha256').update(token).digest('hex');
const newId = () => `file_${crypto.randomBytes(12).toString('hex')}`;
/** Fecha de SQLite (UTC) → ISO, que es como sale por la API. */
const iso = (s) => `${s.replace(' ', 'T')}Z`;

/* Enlaces de subida */
function createLink({ license_id, key_id, livemode, name }) {
  const token = crypto.randomBytes(32).toString('base64url'), file_id = newId();
  getDB().prepare(`INSERT INTO upload_links (token_hash, license_id, key_id, livemode, file_id, name, expires_at) VALUES (?, ?, ?, ?, ?, ?, datetime('now', '+${LINK_MINUTES} minutes'))`)
    .run(hash(token), license_id, key_id, livemode ? 1 : 0, file_id, name);
  return { token, file_id, expires_at: iso(getDB().prepare('SELECT expires_at e FROM upload_links WHERE file_id = ?').get(file_id).e) };
}
function findLink(token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const l = getDB().prepare(`SELECT * FROM upload_links WHERE token_hash = ? AND ${LIVE}`).get(hash(token));
  return l ? { ...l, livemode: !!l.livemode } : null;
}
/** Gasta el enlace: true solo para el primero que llega. */
const useLink = (token_hash) => getDB().prepare(`DELETE FROM upload_links WHERE token_hash = ? AND ${LIVE}`).run(token_hash).changes > 0;

/* Archivos sin unir */
const get = (license_id, livemode, id) => (typeof id === 'string' && getDB().prepare(`SELECT * FROM uploads WHERE license_id = ? AND livemode = ? AND id = ? AND ${LIVE}`).get(license_id, livemode ? 1 : 0, id)) || null;
function add(license_id, { id, livemode, disk_name, name, mime, bytes, days }) {
  getDB().prepare("INSERT INTO uploads (id, license_id, livemode, disk_name, name, mime, bytes, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', ?))")
    .run(id, license_id, livemode ? 1 : 0, disk_name, name, mime, bytes, `+${days} days`);
  return get(license_id, livemode, id);
}
/** Deja de estar suelto (se une a un apunte): true si seguía ahí. */
const take = (license_id, id) => getDB().prepare('DELETE FROM uploads WHERE license_id = ? AND id = ?').run(license_id, id).changes > 0;
const list = (license_id) => getDB().prepare('SELECT * FROM uploads WHERE license_id = ? ORDER BY created_at DESC, id').all(license_id);
const count = (license_id) => getDB().prepare('SELECT COUNT(*) c FROM uploads WHERE license_id = ?').get(license_id).c;
const removeAll = (license_id) => getDB().prepare('DELETE FROM uploads WHERE license_id = ?').run(license_id).changes;
/** Lo caducado, fuera de la BD (del disco lo quita Files.sweep). */
const purge = () => ['uploads', 'upload_links'].reduce((n, t) => n + getDB().prepare(`DELETE FROM ${t} WHERE NOT ${LIVE}`).run().changes, 0);

/** Lo que se dice de un archivo por la API. */
const view = (u) => ({ file_id: u.id, name: u.name, mime: u.mime, bytes: u.bytes, expires_at: iso(u.expires_at) });
/** Para «descargar mis datos». */
const exportUploads = (license_id) => list(license_id).map(u => ({ ...view(u), livemode: !!u.livemode, created_at: iso(u.created_at) }));

module.exports = { LINK_MINUTES, runUploadsSchema, iso, newId, createLink, findLink, useLink, get, add, take, list, count, removeAll, purge, view, exportUploads };
