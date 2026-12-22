/**
 * db/bank.js — S21: movimientos del banco (tabla bank_movements de db/agents.js).
 * Llegan del extracto que sube el dueño (key_id 0) o de un agente (key_id de su clave).
 *   status  '' sin resolver · 'matched' casado con un apunte · 'ignored' el dueño dice que no lleva factura
 *   marked  1 si al casarlo Nokfi marcó el apunte como cobrado o pagado (para poder deshacerlo)
 */
'use strict';

const { getDB } = require('./database');

const WEB = 0;

function runBankSchema(db) {
  const { ensureColumn } = require('./schema4');
  ensureColumn(db, 'bank_movements', 'status', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'bank_movements', 'ledger_entry_id', 'INTEGER DEFAULT NULL');
  ensureColumn(db, 'bank_movements', 'marked', 'INTEGER NOT NULL DEFAULT 0');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_bank_entry ON bank_movements (license_id, ledger_entry_id) WHERE ledger_entry_id IS NOT NULL');
}

/** Los más recientes primero. Si el apunte casado se borró del libro, el movimiento vuelve a estar sin resolver. */
function listMovements(license_id, limit = 5000) {
  const db = getDB();
  db.prepare(`UPDATE bank_movements SET status = '', ledger_entry_id = NULL, marked = 0 WHERE license_id = ? AND ledger_entry_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM ledger_entries l WHERE l.id = bank_movements.ledger_entry_id)`).run(license_id);
  return db.prepare('SELECT id, key_id, date, amount, concept, status, ledger_entry_id, marked FROM bank_movements WHERE license_id = ? ORDER BY date DESC, id DESC LIMIT ?').all(license_id, limit);
}
const getMovement = (license_id, id) => getDB().prepare('SELECT id, date, amount, concept, status, ledger_entry_id, marked FROM bank_movements WHERE license_id = ? AND id = ?').get(license_id, id) || null;
const setMovement = (license_id, id, { status, ledger_entry_id = null, marked = 0 }) => getDB().prepare('UPDATE bank_movements SET status = ?, ledger_entry_id = ?, marked = ? WHERE license_id = ? AND id = ?').run(status, ledger_entry_id, marked ? 1 : 0, license_id, id).changes > 0;
const deleteMovements = (license_id) => getDB().prepare('DELETE FROM bank_movements WHERE license_id = ?').run(license_id).changes;

module.exports = { WEB, runBankSchema, listMovements, getMovement, setMovement, deleteMovements };
