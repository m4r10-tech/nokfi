/**
 * db/events.js — S23: la lista de lo que ha pasado en una cuenta, para que una IA o un flujo pregunten «¿qué hay de nuevo?».
 *   event_log      qué aviso, cuándo y el número interno de lo que cambió (qué campos caben: services/events.js refOf).
 *                  Nunca nombres, importes, emails ni textos. 30 días y 20 000 por cuenta (purgeEvents).
 *   event_cursors  hasta dónde ha leído cada clave (whats_new). Se va con la clave.
 * Solo se apunta en cuentas donde alguien puede leerla: una clave en uso o un webhook activo, de ese modo; lo real, en Pro y Max.
 */
'use strict';

const { getDB } = require('./database');

const KEEP_DAYS = 30, MAX_ROWS = 20000;

function runEventsSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS event_log (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id  INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      event_id    TEXT    NOT NULL,
      type        TEXT    NOT NULL,
      livemode    INTEGER NOT NULL DEFAULT 1,
      source      TEXT    DEFAULT NULL,
      key_id      INTEGER REFERENCES api_keys(id) ON DELETE SET NULL,
      ref_json    TEXT    NOT NULL DEFAULT '{}',
      created_at  TEXT    NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_event_log_license ON event_log (license_id, livemode, id);
    CREATE INDEX IF NOT EXISTS idx_event_log_date ON event_log (created_at);
    CREATE INDEX IF NOT EXISTS idx_event_log_key ON event_log (key_id);
    CREATE TABLE IF NOT EXISTS event_cursors (
      key_id   INTEGER PRIMARY KEY REFERENCES api_keys(id) ON DELETE CASCADE,
      last_id  INTEGER NOT NULL,
      seen_at  TEXT    NOT NULL
    );
  `);
}

// Quién puede leerla en ese modo. La de prueba vale en todos los planes, como sus claves.
const READER = `(EXISTS (SELECT 1 FROM api_keys k WHERE k.license_id = l.id AND k.mode = ? AND k.revoked_at IS NULL)
  OR EXISTS (SELECT 1 FROM webhook_endpoints w WHERE w.license_id = l.id AND w.livemode = ? AND w.enabled = 1))`;
const LIVE = "l.status = 'active' AND l.plan IN ('pro', 'max')"; // API_PLANS (middleware/requireApiKey.js)
const args = (livemode) => (livemode ? ['live', 1] : ['test', 0]);
const canLog = (license_id, livemode = true) => !!getDB().prepare(`SELECT 1 FROM licenses l WHERE l.id = ? AND ${livemode ? LIVE : "l.status = 'active'"} AND ${READER}`).get(license_id, ...args(livemode));
/** Cuentas con historial real: las miran también los avisos programados. */
const licensesThatLog = () => getDB().prepare(`SELECT l.id FROM licenses l WHERE ${LIVE} AND ${READER}`).all(...args(true)).map(r => r.id);

const insertEvent = (e) => getDB().prepare('INSERT INTO event_log (license_id, event_id, type, livemode, source, key_id, ref_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
  .run(e.license_id, e.event_id, e.type, e.livemode ? 1 : 0, e.source, e.key_id, JSON.stringify(e.ref), e.created_at);

const parse = (s) => { try { return JSON.parse(s) || {}; } catch { return {}; } };
const toEvent = ({ ref_json, livemode, ...r }) => ({ ...r, livemode: !!livemode, ref: parse(ref_json) });
const filter = (types) => (types ? ` AND type IN (${types.map(() => '?').join(', ')})` : '');

/** Del más antiguo al más nuevo, a partir del número `after` y de la fecha `since`. */
const listEvents = (license_id, livemode, { after = 0, since = '', types = null, limit }) => getDB().prepare(`SELECT id, event_id, type, livemode, source, key_id, ref_json, created_at FROM event_log
  WHERE license_id = ? AND livemode = ? AND id > ? AND created_at >= ?${filter(types)} ORDER BY id LIMIT ?`).all(license_id, livemode ? 1 : 0, after, since, ...(types || []), limit).map(toEvent);
/** Cuántos hay de cada tipo, no solo en la página. */
const countEvents = (license_id, livemode, { after = 0, since = '', types = null }) => Object.fromEntries(getDB().prepare(`SELECT type, COUNT(*) n FROM event_log
  WHERE license_id = ? AND livemode = ? AND id > ? AND created_at >= ?${filter(types)} GROUP BY type ORDER BY type`).all(license_id, livemode ? 1 : 0, after, since, ...(types || [])).map(r => [r.type, r.n]));
const lastId = (license_id, livemode) => getDB().prepare('SELECT MAX(id) m FROM event_log WHERE license_id = ? AND livemode = ?').get(license_id, livemode ? 1 : 0).m || 0;

const getCursor = (key_id) => getDB().prepare('SELECT last_id, seen_at FROM event_cursors WHERE key_id = ?').get(key_id) || null;
const setCursor = (key_id, last_id, seen_at) => getDB().prepare('INSERT INTO event_cursors (key_id, last_id, seen_at) VALUES (?, ?, ?) ON CONFLICT(key_id) DO UPDATE SET last_id = excluded.last_id, seen_at = excluded.seen_at').run(key_id, last_id, seen_at);

function purgeEvents({ now = new Date(), max = MAX_ROWS } = {}) {
  const db = getDB();
  db.prepare('DELETE FROM event_log WHERE created_at < ?').run(new Date(now.getTime() - KEEP_DAYS * 86400000).toISOString());
  for (const { id } of db.prepare('SELECT license_id AS id FROM event_log GROUP BY license_id HAVING COUNT(*) > ?').all(max)) {
    db.prepare('DELETE FROM event_log WHERE license_id = ? AND id <= (SELECT id FROM event_log WHERE license_id = ? ORDER BY id DESC LIMIT 1 OFFSET ?)').run(id, id, max);
  }
}

/** Para «descargar mis datos». */
const exportEvents = (license_id) => getDB().prepare('SELECT id, event_id, type, livemode, source, key_id, ref_json, created_at FROM event_log WHERE license_id = ? ORDER BY id').all(license_id).map(toEvent);

module.exports = { runEventsSchema, canLog, licensesThatLog, insertEvent, listEvents, countEvents, lastId, getCursor, setCursor, purgeEvents, exportEvents, KEEP_DAYS, MAX_ROWS };
