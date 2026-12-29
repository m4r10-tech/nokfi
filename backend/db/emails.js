/**
 * db/emails.js — S24: cuántos emails salen cada día. Lo usa services/emailQuota.js.
 *
 *   email_sends   por día (UTC, como el tope del proveedor): los que manda cada cuenta a otras personas y, en license_id 0, todos los
 *                 de Nokfi. Solo el número: ni a quién ni qué. Se guarda una semana.
 */

'use strict';

const { getDB } = require('./database');

const ALL = 0, KEEP_DAYS = 7;

function runEmailsSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS email_sends (
      day        TEXT    NOT NULL,
      license_id INTEGER NOT NULL,
      n          INTEGER NOT NULL,
      PRIMARY KEY (day, license_id)
    ) WITHOUT ROWID;
  `);
}

const dayOf = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
const get = (license_id, day = dayOf()) => getDB().prepare('SELECT n FROM email_sends WHERE day = ? AND license_id = ?').get(day, license_id)?.n || 0;
function add(license_id, day = dayOf()) {
  const db = getDB();
  db.prepare('INSERT INTO email_sends (day, license_id, n) VALUES (?, ?, 1) ON CONFLICT (day, license_id) DO UPDATE SET n = n + 1').run(day, license_id);
  db.prepare('DELETE FROM email_sends WHERE day < ?').run(dayOf(Date.parse(day) - KEEP_DAYS * 86400000));
}
/** Como mínimo `n` en total hoy: el proveedor ha dicho que no caben más. */
const atLeast = (n, day = dayOf()) => getDB().prepare('INSERT INTO email_sends (day, license_id, n) VALUES (?, ?, ?) ON CONFLICT (day, license_id) DO UPDATE SET n = MAX(n, excluded.n)').run(day, ALL, n);

module.exports = { runEmailsSchema, dayOf, get, add, atLeast, ALL };
