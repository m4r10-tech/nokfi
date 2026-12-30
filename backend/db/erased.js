/**
 * db/erased.js — S24: qué se ha borrado, para que las copias de seguridad lo sepan. Solo un número o un nombre al azar y la fecha.
 *
 *   deleted_accounts  si se restaura una copia antigua, esas cuentas se vuelven a borrar (scripts/offsite-backup.js). 400 días:
 *                     más de lo que dura la copia más vieja.
 *   deleted_files     esa noche se borran también de la copia de documentos. Se apunta aquí en vez de borrar «lo que falte»:
 *                     si un día se pierde la carpeta entera del servidor, su copia no se toca.
 */
'use strict';

function runErasedSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS deleted_accounts (
      license_id INTEGER NOT NULL,
      deleted_at TEXT    NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (license_id, deleted_at)
    );
    CREATE TABLE IF NOT EXISTS deleted_files (
      disk_name  TEXT PRIMARY KEY,
      deleted_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

const { getDB } = require('./database');
const account = (license_id) => getDB().prepare('INSERT OR IGNORE INTO deleted_accounts (license_id) VALUES (?)').run(license_id);
const file = (disk_name) => getDB().prepare('INSERT OR IGNORE INTO deleted_files (disk_name) VALUES (?)').run(disk_name);

module.exports = { runErasedSchema, account, file };
