/**
 * services/bank.js — S21: el extracto del banco cuadra el libro.
 * El archivo se lee en el navegador; aquí llegan solo fecha, importe y concepto.
 * Nada se marca como cobrado o pagado sin que el dueño lo confirme, y solo se propone
 * con seguridad si además del importe coincide el nombre o el número de factura.
 */
'use strict';

const crypto = require('crypto');
const { getDB, getCompanyProfile, upsertCompanyProfile } = require('../db/database');
const A = require('../db/agents');
const B = require('../db/bank');
const F = require('../db/finance');
const { receivables, addDays } = require('../utils/finance');
const { daysBetween } = require('../utils/fiscalCalendar');
const { sanitizeFreeText } = require('../utils/sanitize');

const MAX_ROWS = 3000;
const r2 = (n) => Math.round(n * 100) / 100;
const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const realDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v)) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;

/** Un IBAN en el concepto se queda en sus 4 últimos caracteres. */
const maskIban = (s) => s.replace(/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g, (m) => `····${m.replace(/ /g, '').slice(-4)}`);

/**
 * Huella de cada movimiento, para que subir dos veces el mismo extracto (o dos que se solapan) no
 * los duplique. Dos cafés iguales el mismo día son dos movimientos: llevan su número de orden.
 */
function withFingerprints(list) {
  const times = new Map();
  return list.map(m => {
    const basis = m.ref ? `id:${m.ref}` : `${m.date}|${m.amount}|${m.concept.toLowerCase()}`;
    const n = m.ref ? 0 : (times.get(basis) || 0);
    times.set(basis, n + 1);
    return { ...m, fingerprint: crypto.createHash('sha256').update(`${basis}#${n}`).digest('hex') };
  });
}

/* ── Casar movimientos con apuntes ── */
const LEGAL = new Set(['sl', 'slu', 'sll', 'slp', 'sa', 'sau', 'sc', 'cb', 'scoop', 'coop', 'the', 'and', 'del', 'los', 'las']);
const words = (s) => fold(s).replace(/\b([a-z])\.(?=[a-z]\b)/g, '$1').split(/[^a-z0-9]+/).filter(Boolean);

function hasNumber(concept, number) {
  const n = fold(number).replace(/[^a-z0-9]/g, '');
  if (!/\d/.test(n)) return false;
  if (n.length < 4) return new RegExp(`\\b(?:fra|fact|factura|invoice|f)[^a-z0-9]*(?:n[^a-z0-9]*)?0*${n}(?![a-z0-9])`).test(fold(concept));
  const c = fold(concept).replace(/[^a-z0-9]/g, '');
  for (let i = c.indexOf(n); i >= 0; i = c.indexOf(n, i + 1)) {
    if (!/\d/.test(c[i + n.length] || '') && !(/^\d/.test(n) && /\d/.test(c[i - 1] || ''))) return true;
  }
  return false;
}
function hasName(concept, name) {
  const tokens = words(name).filter(w => w.length >= 3 && !LEGAL.has(w));
  if (!tokens.length) return false;
  const c = new Set(words(concept));
  const hit = tokens.filter(w => c.has(w)).length;
  return hit === tokens.length || hit >= 2; // «Transportes» solo no basta para «Transportes López»
}
const evidence = (m, e) => (hasNumber(m.concept, e.number) ? 2 : hasName(m.concept, e.party) ? 1 : 0);

/** Salidas que no llevan factura: impuestos, nóminas, comisiones, traspasos… */
const NO_INVOICE = /\b(aeat|agencia tributaria|agencia estatal|hacienda|impuestos?|tributos?|tgss|seguridad social|cuota autonomos?|nominas?|comision(es)?|intereses|traspaso|cajero|reintegro|prestamo|hipoteca|amortizacion|embargo)\b/;

/** Clasifica los movimientos sin resolver. Puro: no toca la base de datos. */
function classify(movements, entries, ref) {
  const linked = new Set(movements.map(m => m.ledger_entry_id).filter(Boolean));
  const shape = (e, total = e.total) => ({ id: e.id, total: r2(total), date: e.invoice_date, party: e.party_name || e.party_nif || '', number: e.invoice_number || '' });
  const pend = receivables(entries, ref).pending.map(p => shape(p)).filter(p => !linked.has(p.id));
  const owed = entries.filter(e => e.type === 'expense' && !e.paid && !linked.has(e.id)).map(e => shape(e));
  const paid = entries.filter(e => e.paid && !linked.has(e.id) && !e.is_rectification)
    .map(e => ({ ...shape(e, e.total + (e.rectified_total || 0)), type: e.type, paid_at: String(e.paid_at || e.invoice_date).slice(0, 10) }));
  const same = (e, m) => Math.abs(e.total - Math.abs(m.amount)) < 0.005;
  const open = movements.filter(m => !m.status).map(m => {
    // Una devolución de un proveedor (entrada) o de un cliente (salida) no es un cobro ni un pago.
    const c = (m.amount > 0 ? pend : owed).filter(e => same(e, m) && e.date <= m.date).map(e => ({ ...e, ev: evidence(m, e) })).sort((a, b) => b.ev - a.ev || a.date.localeCompare(b.date));
    const best = c[0]?.ev || 0;
    return { m, c, sure: best > 0 && c.filter(x => x.ev === best).length === 1 ? c[0] : null, group: null };
  });
  // Dos movimientos que apuntan a la misma factura: ninguno es seguro.
  const uses = new Map();
  for (const o of open) if (o.sure) uses.set(o.sure.id, (uses.get(o.sure.id) || 0) + 1);
  for (const o of open) if (o.sure && uses.get(o.sure.id) === 1) o.group = 'sure';
  // Los que ya estaban en el libro como cobrados o pagados: uno para uno, el más parecido primero.
  const pairs = [];
  for (const o of open) {
    if (o.group) continue;
    for (const e of paid) {
      if (e.type !== (o.m.amount > 0 ? 'income' : 'expense') || !same(e, o.m)) continue;
      const after = daysBetween(e.date, o.m.date);
      if (after < -5 || after > 120) continue;
      const ev = evidence(o.m, e);
      if (!ev && o.c.length) continue; // con una factura pendiente del mismo importe, sin más datos, decide el dueño
      pairs.push({ o, e, ev, diff: Math.abs(daysBetween(e.paid_at, o.m.date)) });
    }
  }
  const taken = new Set();
  for (const p of pairs.sort((a, b) => b.ev - a.ev || a.diff - b.diff)) {
    if (p.o.group || taken.has(p.e.id)) continue;
    taken.add(p.e.id); p.o.group = 'already'; p.o.entry = p.e;
  }
  return open.map(({ m, c, sure, group, entry }) => {
    const g = group || (c.length ? 'doubt' : m.amount > 0 ? 'income' : NO_INVOICE.test(fold(m.concept)) ? 'other' : 'missing');
    const pub = (e) => ({ id: e.id, party_name: e.party, invoice_number: e.number, invoice_date: e.date, total: e.total });
    return { id: m.id, date: m.date, amount: m.amount, concept: m.concept, group: g,
      candidates: g === 'sure' ? [pub(sure)] : g === 'doubt' ? c.slice(0, 8).map(pub) : [], entry: entry && g === 'already' ? pub(entry) : null };
  });
}

function overview(license_id) {
  const rows = B.listMovements(license_id), entries = F.allEntries(license_id);
  const byId = new Map(entries.map(e => [e.id, e]));
  const open = classify(rows, entries, F.todayIso());
  const done = rows.filter(m => m.status).map(m => {
    const e = byId.get(m.ledger_entry_id);
    return { id: m.id, date: m.date, amount: m.amount, concept: m.concept, group: m.status === 'matched' ? 'done' : 'ignored', candidates: [], entry: e ? { id: e.id, party_name: e.party_name, invoice_number: e.invoice_number, invoice_date: e.invoice_date, total: e.total } : null };
  });
  const movements = [...open, ...done].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const counts = { sure: 0, doubt: 0, already: 0, missing: 0, income: 0, other: 0, done: 0, ignored: 0 };
  for (const m of movements) counts[m.group]++;
  const p = getCompanyProfile(license_id) || {};
  return { movements, counts, from: rows.length ? rows[rows.length - 1].date : null, to: rows.length ? rows[0].date : null, balance: { amount: p.cash_balance ?? null, date: p.cash_balance_date || null } };
}

/** Guarda los movimientos del extracto. → { error, index } o { added, already_known, balance_updated } */
function importRows(license_id, raw, balance) {
  if (!Array.isArray(raw) || !raw.length || raw.length > MAX_ROWS) return { error: 'movements' };
  const max = addDays(F.todayIso(), 1), list = [];
  for (const [index, m] of raw.entries()) {
    if (!m || typeof m !== 'object' || !realDate(m.date) || m.date > max || m.date < '2000-01-01' || typeof m.amount !== 'number' || !Number.isFinite(m.amount) || !r2(m.amount) || Math.abs(m.amount) > 1e8 || (m.concept != null && typeof m.concept !== 'string')) return { error: 'movement', index };
    list.push({ date: m.date, amount: r2(m.amount), concept: maskIban(sanitizeFreeText(m.concept || '')).slice(0, 200).trim() });
  }
  let added = 0;
  getDB().transaction(() => { for (const m of withFingerprints(list)) if (A.insertMovement(license_id, B.WEB, m)) added++; })();
  let balance_updated = false;
  if (balance && typeof balance.amount === 'number' && Number.isFinite(balance.amount) && Math.abs(balance.amount) < 1e9 && realDate(balance.date) && balance.date <= max) {
    const cur = getCompanyProfile(license_id) || {};
    // Un extracto viejo no pisa un saldo más reciente.
    if (!cur.cash_balance_date || cur.cash_balance == null || balance.date >= cur.cash_balance_date) {
      upsertCompanyProfile(license_id, { cash_balance: r2(balance.amount), cash_balance_date: balance.date });
      balance_updated = true;
    }
  }
  return { added, already_known: list.length - added, balance_updated };
}

/** Confirma parejas movimiento ↔ factura: marca la factura cobrada o pagada el día del movimiento. */
function confirm(license, items) {
  // Se vuelve a clasificar con el libro de ahora: puede haber cambiado desde que se pintó la pantalla.
  const rows = new Map(classify(B.listMovements(license.id), F.allEntries(license.id), F.todayIso()).map(x => [x.id, x]));
  const failed = [], used = new Set(); let confirmed = 0;
  for (const it of items) {
    const row = rows.get(Number(it?.id)), entryId = Number(it?.ledger_entry_id);
    if (!row) { failed.push({ id: it?.id ?? null, error: 'movement_not_open' }); continue; }
    if (used.has(entryId) || !row.candidates.some(c => c.id === entryId)) { failed.push({ id: row.id, error: 'entry_not_valid' }); continue; }
    const out = require('./invoicing').updateLedgerEntry({ license, id: entryId, patch: { paid: true, paid_at: row.date } });
    if (!out || out.error) { failed.push({ id: row.id, error: 'entry_not_valid' }); continue; }
    B.setMovement(license.id, row.id, { status: 'matched', ledger_entry_id: entryId, marked: 1 });
    used.add(entryId); rows.delete(row.id); confirmed++;
  }
  return { confirmed, failed };
}

/** ignore: no lleva factura · restore: vuelve a la lista y, si Nokfi marcó el apunte, lo deja como estaba. */
function setState(license, id, action) {
  const m = B.getMovement(license.id, id);
  if (!m) return false;
  if (action === 'ignore') return !m.status && B.setMovement(license.id, id, { status: 'ignored' });
  if (!m.status) return false;
  if (m.marked) {
    const e = F.getEntry(license.id, m.ledger_entry_id);
    if (e?.paid && String(e.paid_at).slice(0, 10) === m.date) require('./invoicing').updateLedgerEntry({ license, id: e.id, patch: { paid: false } });
  }
  return B.setMovement(license.id, id, { status: '' });
}

module.exports = { MAX_ROWS, withFingerprints, hasNumber, hasName, maskIban, classify, overview, importRows, confirm, setState };
