/**
 * db/billing-plans.js — S21: lo que se convierte en factura.
 *   quotes              presupuestos (P2026-0001). Se pueden cambiar hasta facturarlos
 *   recurring_invoices  facturas que se repiten cada N meses
 * body_json guarda lo que se pasará a emitir (líneas, retención, forma de pago…).
 */
'use strict';

const { getDB } = require('./database');

function runBillingPlansSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS quote_counters (
      license_id  INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      year        INTEGER NOT NULL,
      last        INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (license_id, year)
    );
    CREATE TABLE IF NOT EXISTS quotes (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id    INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      number        TEXT    NOT NULL,
      status        TEXT    NOT NULL DEFAULT 'open' CHECK(status IN ('open','accepted','rejected','invoiced')),
      issue_date    TEXT    NOT NULL,
      valid_until   TEXT    DEFAULT NULL,
      customer_id   INTEGER REFERENCES customers(id) ON DELETE SET NULL,
      customer_json TEXT    NOT NULL,
      body_json     TEXT    NOT NULL,
      base          REAL    NOT NULL,
      total         REAL    NOT NULL,
      invoice_id    INTEGER REFERENCES invoices(id) ON DELETE SET NULL,
      sent_at       TEXT    DEFAULT NULL,
      created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
      updated_at    TEXT    NOT NULL DEFAULT (datetime('now')),
      UNIQUE (license_id, number)
    );
    CREATE TABLE IF NOT EXISTS recurring_invoices (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id    INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      customer_id   INTEGER REFERENCES customers(id) ON DELETE SET NULL,
      customer_json TEXT    DEFAULT NULL,
      body_json     TEXT    NOT NULL,
      total         REAL    NOT NULL,
      every_months  INTEGER NOT NULL,
      day           INTEGER NOT NULL,
      next_date     TEXT    NOT NULL,
      end_date      TEXT    DEFAULT NULL,
      auto          INTEGER NOT NULL DEFAULT 0,
      send          INTEGER NOT NULL DEFAULT 1,
      active        INTEGER NOT NULL DEFAULT 1,
      last_invoice_id INTEGER REFERENCES invoices(id) ON DELETE SET NULL,
      created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_recurring_due ON recurring_invoices (license_id, active, next_date);
  `);
  require('./schema4').ensureColumn(db, 'quotes', 'email_unconfirmed', 'INTEGER NOT NULL DEFAULT 0'); // S23: como en customers (db/invoicing.js)
}

const json = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
const toQuote = (r) => r && { id: r.id, number: r.number, status: r.status, issue_date: r.issue_date, valid_until: r.valid_until, customer_id: r.customer_id, customer: json(r.customer_json, null), body: json(r.body_json, {}), base: r.base, total: r.total, invoice_id: r.invoice_id, invoice_number: r.invoice_number || null, sent_at: r.sent_at, created_at: r.created_at };
const Q = 'SELECT q.*, i.number AS invoice_number FROM quotes q LEFT JOIN invoices i ON i.id = q.invoice_id WHERE q.license_id = ?';
const listQuotes = (license_id, max = 1000) => getDB().prepare(`${Q} ORDER BY q.issue_date DESC, q.id DESC LIMIT ?`).all(license_id, max).map(toQuote);
const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** S23: los presupuestos por páginas, el más reciente primero: `limit + 1` filas como mucho. `after`: [fecha, id] de la última fila. */
function searchQuotes(license_id, { status, q = '', from, to, after, limit }) {
  const where = [], args = [], text = fold(q).trim(), nif = text.replace(/[\s.-]/g, '');
  if (status) { where.push('q.status = ?'); args.push(status); }
  if (from) { where.push('q.issue_date >= ?'); args.push(from); }
  if (to) { where.push('q.issue_date <= ?'); args.push(to); }
  const page = getDB().prepare(`${Q}${where.map(w => ` AND ${w}`).join('')} AND (? IS NULL OR q.issue_date < ? OR (q.issue_date = ? AND q.id < ?)) ORDER BY q.issue_date DESC, q.id DESC LIMIT 200`);
  // El texto se compara aquí (sin acentos): de 200 en 200, para no traer toda la cuenta.
  for (let out = [], at = after || [null, 0]; ;) {
    const rows = page.all(license_id, ...args, at[0], at[0], at[0], at[1]).map(toQuote);
    out.push(...rows.filter(r => !text || fold(r.number).includes(text) || fold(r.customer?.name).includes(text) || (nif && fold(r.customer?.tax_id).includes(nif))));
    if (out.length > limit || rows.length < 200) return out.slice(0, limit + 1);
    at = [rows[199].issue_date, rows[199].id];
  }
}
const getQuote = (license_id, id) => toQuote(getDB().prepare(`${Q} AND q.id = ?`).get(license_id, id)) || null;

function createQuote(license_id, q) {
  const db = getDB();
  return db.transaction(() => {
    const year = Number(q.issue_date.slice(0, 4));
    db.prepare('INSERT INTO quote_counters (license_id, year, last) VALUES (?, ?, 1) ON CONFLICT(license_id, year) DO UPDATE SET last = last + 1').run(license_id, year);
    const { last } = db.prepare('SELECT last FROM quote_counters WHERE license_id = ? AND year = ?').get(license_id, year);
    const info = db.prepare('INSERT INTO quotes (license_id, number, issue_date, valid_until, customer_id, customer_json, body_json, base, total, email_unconfirmed) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(license_id, `P${year}-${String(last).padStart(4, '0')}`, q.issue_date, q.valid_until, q.customer_id, JSON.stringify(q.customer), JSON.stringify(q.body), q.base, q.total, q.unconfirmed ? 1 : 0);
    return getQuote(license_id, Number(info.lastInsertRowid));
  })();
}
function updateQuote(license_id, id, q) {
  getDB().prepare("UPDATE quotes SET issue_date = ?, valid_until = ?, customer_id = ?, customer_json = ?, body_json = ?, base = ?, total = ?, email_unconfirmed = COALESCE(?, email_unconfirmed), status = 'open', updated_at = datetime('now') WHERE license_id = ? AND id = ? AND status != 'invoiced'")
    .run(q.issue_date, q.valid_until, q.customer_id, JSON.stringify(q.customer), JSON.stringify(q.body), q.base, q.total, q.unconfirmed === undefined ? null : q.unconfirmed ? 1 : 0, license_id, id);
  return getQuote(license_id, id);
}
const setQuoteStatus = (license_id, id, status) => getDB().prepare("UPDATE quotes SET status = ?, updated_at = datetime('now') WHERE license_id = ? AND id = ? AND status != 'invoiced'").run(status, license_id, id).changes > 0;
const markInvoiced = (license_id, id, invoice_id) => getDB().prepare("UPDATE quotes SET status = 'invoiced', invoice_id = ?, updated_at = datetime('now') WHERE license_id = ? AND id = ?").run(invoice_id, license_id, id);
const markSent = (license_id, id) => getDB().prepare("UPDATE quotes SET sent_at = datetime('now') WHERE license_id = ? AND id = ?").run(license_id, id);
const deleteQuote = (license_id, id) => getDB().prepare("DELETE FROM quotes WHERE license_id = ? AND id = ? AND status != 'invoiced'").run(license_id, id).changes > 0;

const toRec = (r) => r && { id: r.id, customer_id: r.customer_id, customer: json(r.customer_json, null), body: json(r.body_json, {}), total: r.total, every_months: r.every_months, day: r.day, next_date: r.next_date, end_date: r.end_date, auto: !!r.auto, send: !!r.send, active: !!r.active, last_invoice_id: r.last_invoice_id, last_invoice_number: r.last_number || null, created_at: r.created_at };
const R = 'SELECT r.*, i.number AS last_number FROM recurring_invoices r LEFT JOIN invoices i ON i.id = r.last_invoice_id WHERE r.license_id = ?';
const listRecurring = (license_id) => getDB().prepare(`${R} ORDER BY r.active DESC, r.next_date, r.id`).all(license_id).map(toRec);
const getRecurring = (license_id, id) => toRec(getDB().prepare(`${R} AND r.id = ?`).get(license_id, id)) || null;
const listDue = (license_id, today) => getDB().prepare(`${R} AND r.active = 1 AND r.next_date <= ? ORDER BY r.next_date, r.id LIMIT 200`).all(license_id, today).map(toRec);
function createRecurring(license_id, r) {
  const info = getDB().prepare('INSERT INTO recurring_invoices (license_id, customer_id, customer_json, body_json, total, every_months, day, next_date, end_date, auto, send) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(license_id, r.customer_id, JSON.stringify(r.customer), JSON.stringify(r.body), r.total, r.every_months, r.day, r.next_date, r.end_date, r.auto ? 1 : 0, r.send ? 1 : 0);
  return getRecurring(license_id, Number(info.lastInsertRowid));
}
function updateRecurring(license_id, id, r) {
  getDB().prepare('UPDATE recurring_invoices SET every_months = ?, day = ?, next_date = ?, end_date = ?, auto = ?, send = ?, active = ?, last_invoice_id = ?, body_json = ? WHERE license_id = ? AND id = ?')
    .run(r.every_months, r.day, r.next_date, r.end_date, r.auto ? 1 : 0, r.send ? 1 : 0, r.active ? 1 : 0, r.last_invoice_id, JSON.stringify(r.body), license_id, id);
  return getRecurring(license_id, id);
}
const deleteRecurring = (license_id, id) => getDB().prepare('DELETE FROM recurring_invoices WHERE license_id = ? AND id = ?').run(license_id, id).changes > 0;
const exportPlans = (license_id) => ({ quotes: listQuotes(license_id, -1), recurring_invoices: listRecurring(license_id) });

module.exports = { runBillingPlansSchema, listQuotes, searchQuotes, getQuote, createQuote, updateQuote, setQuoteStatus, markInvoiced, markSent, deleteQuote, listRecurring, getRecurring, listDue, createRecurring, updateRecurring, deleteRecurring, exportPlans };
