/**
 * db/bank.js — S21: movimientos del banco (tabla bank_movements de db/agents.js).
 * Llegan del extracto que sube el dueño (key_id 0) o de un agente (key_id de su clave).
 *   status  '' sin resolver · 'matched' casado con un apunte · 'ignored' el dueño dice que no lleva factura
 *   more_entries  S24: si un solo ingreso paga varias facturas, las demás (JSON con sus ids); la primera, en ledger_entry_id
 *   marked  1 si al casarlo Nokfi marcó el apunte como cobrado o pagado (para poder deshacerlo)
 */
'use strict';

const crypto = require('crypto');
const { getDB } = require('./database');
const { maskIban } = require('../utils/iban');

const WEB = 0;

/** Huella de un movimiento: de qué se saca (sin identificador del banco) y cómo. `n`: su orden entre los iguales del mismo envío. */
const basisOf = (m) => `${m.date}|${m.amount}|${m.concept.toLowerCase()}`;
const markOf = (basis, n) => crypto.createHash('sha256').update(`${basis}#${n}`).digest('hex');

function runBankSchema(db) {
  const { ensureColumn } = require('./schema4');
  ensureColumn(db, 'bank_movements', 'status', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'bank_movements', 'ledger_entry_id', 'INTEGER DEFAULT NULL');
  ensureColumn(db, 'bank_movements', 'marked', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'bank_movements', 'more_entries', 'TEXT DEFAULT NULL');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_bank_entry ON bank_movements (license_id, ledger_entry_id) WHERE ledger_entry_id IS NOT NULL');
  hideIbans(db);
}

/** S24: hasta ahora, lo que mandaba un agente guardaba el IBAN entero. Se tapa y se rehace su huella, para que el mismo movimiento no entre otra vez. */
function hideIbans(db) {
  const rows = db.prepare("SELECT id, license_id, date, amount, concept, fingerprint FROM bank_movements WHERE concept GLOB '*[A-Z][A-Z][0-9][0-9]*'").all();
  const save = db.prepare('UPDATE OR IGNORE bank_movements SET concept = ?, fingerprint = ? WHERE id = ?');
  db.transaction(() => {
    for (const r of rows) {
      const concept = maskIban(r.concept);
      if (concept === r.concept) continue;
      let n = 0;
      while (n < 50 && markOf(basisOf(r), n) !== r.fingerprint) n++;
      if (n === 50) { save.run(concept, r.fingerprint, r.id); continue; } // con identificador del banco: su huella no lleva el concepto
      while (!save.run(concept, markOf(basisOf({ ...r, concept }), n), r.id).changes) n++;
    }
  })();
}

/** Los apuntes con los que está casado un movimiento, y cómo se guardan los que van detrás del primero. */
const entriesOf = (m) => (m.ledger_entry_id ? [m.ledger_entry_id, ...(m.more_entries ? JSON.parse(m.more_entries) : [])] : []);
const moreOf = (ids) => (ids.length > 1 ? JSON.stringify(ids.slice(1)) : null);

/** Los más recientes primero. Si el apunte casado se borró del libro, el movimiento vuelve a estar sin resolver. */
function listMovements(license_id, limit = 5000) {
  const db = getDB();
  // De un ingreso por varias facturas, si se borró alguna del libro, quedan las otras.
  for (const m of db.prepare('SELECT id, ledger_entry_id, more_entries FROM bank_movements WHERE license_id = ? AND more_entries IS NOT NULL').all(license_id)) {
    const ids = entriesOf(m), left = ids.filter(id => db.prepare('SELECT 1 FROM ledger_entries WHERE id = ?').get(id));
    if (left.length && left.length < ids.length) db.prepare('UPDATE bank_movements SET ledger_entry_id = ?, more_entries = ? WHERE id = ?').run(left[0], moreOf(left), m.id);
  }
  db.prepare(`UPDATE bank_movements SET status = '', ledger_entry_id = NULL, more_entries = NULL, marked = 0 WHERE license_id = ? AND ledger_entry_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM ledger_entries l WHERE l.id = bank_movements.ledger_entry_id)`).run(license_id);
  return db.prepare('SELECT id, key_id, date, amount, concept, status, ledger_entry_id, more_entries, marked FROM bank_movements WHERE license_id = ? ORDER BY date DESC, id DESC LIMIT ?').all(license_id, limit);
}
const getMovement = (license_id, id) => getDB().prepare('SELECT id, date, amount, concept, status, ledger_entry_id, more_entries, marked FROM bank_movements WHERE license_id = ? AND id = ?').get(license_id, id) || null;
const setMovement = (license_id, id, { status, entries = [], marked = 0 }) => getDB().prepare('UPDATE bank_movements SET status = ?, ledger_entry_id = ?, more_entries = ?, marked = ? WHERE license_id = ? AND id = ?').run(status, entries[0] || null, moreOf(entries), marked ? 1 : 0, license_id, id).changes > 0;
const deleteMovements = (license_id) => getDB().prepare('DELETE FROM bank_movements WHERE license_id = ?').run(license_id).changes;

module.exports = { WEB, basisOf, markOf, runBankSchema, hideIbans, entriesOf, listMovements, getMovement, setMovement, deleteMovements };
