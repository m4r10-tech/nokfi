/**
 * services/agents/ledger.js — S23: buscar en el libro y corregir un apunte.
 * Buscar es solo leer y suma todo lo que encaja, no solo la página. Corregir enseña al dueño el antes y el
 * después de cada campo, y pide su permiso siempre que el apunte no lo añadiera esta misma clave.
 */
'use strict';

const F = require('../../db/finance');
const A = require('../../db/agents');
const DB = require('../../db/quarter');
const C = require('./context');
const Ctl = require('./control');
const I = require('./input');
const Sec = require('./secret');
const Page = require('../../utils/page');
const { r2 } = require('../../utils/finance');
const { nameCase } = require('../../utils/names');
const { EMAIL } = require('../invoicing/send');

const notFound = { status: 404, body: { error: 'ledger_entry_not_found', message: 'No existe ese apunte en el libro. Búscalo con search_ledger.' } };
/** Sin mayúsculas ni acentos. */
const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Apuntes con documento guardado (el mismo criterio que services/quarter.js overview). */
const withDocument = (license, livemode) => new Set(livemode ? DB.listFiles(license.id).map(f => f.ledger_entry_id) : []);

function row(license, livemode, e, docs = withDocument(license, livemode)) {
  const by = livemode ? A.getAgentEntry(license.id, e.id) : null;
  return {
    ledger_entry_id: e.id, type: e.type, invoice_date: e.invoice_date, due_date: e.due_date || null, party_name: e.party_name || '', party_nif: e.party_nif || '', party_email: e.party_email || '',
    invoice_number: e.invoice_number || '', concept: e.concept || '', category: e.category || '', base: e.base, vat_rate: e.vat_rate, vat_amount: e.vat_amount, irpf_rate: e.irpf_rate, irpf_amount: e.irpf_amount,
    total: e.total, paid: !!e.paid, paid_at: e.paid_at || null, vat_period: e.vat_period || null, needs_review: !!e.needs_review, has_document: docs.has(e.id), invoice_id: e.invoice_id || null,
    added_by_agent: by && !by.undone_at ? by.agent_name || 'API' : null
  };
}

/** El apunte con ese id en la cuenta (o en los datos de ejemplo), o undefined. */
const entryOf = (license, livemode, id) => C.load(license, livemode).entries.find(e => e.id === I.idOf(id));

/** GET /ledger/{id} */
function getEntry({ license, livemode }, id) {
  const e = entryOf(license, livemode, id);
  return e ? { status: 200, body: row(license, livemode, e) } : notFound;
}

const MONEY = I.number(0, 1e9, 'un importe sin signo');
const FILTERS = { q: I.text(100), type: I.oneOf('income', 'expense'), from: I.date, to: I.date, paid: I.bool, min_total: MONEY, max_total: MONEY, missing_document: I.bool, limit: I.any, cursor: I.any };

function search({ license, livemode, body = {} }) {
  const f = I.given(body), err = I.check(f, FILTERS);
  if (err) return err;
  if (f.from && f.to && f.from > f.to) return I.bad('to', '"to" es anterior a "from".');
  if (f.min_total > f.max_total) return I.bad('max_total', '"max_total" es menor que "min_total".');
  const after = Page.decode('ledger', f.cursor), limit = Page.clampLimit(f.limit, 25, 100);
  if (after === null) return Page.badCursor();
  const docs = withDocument(license, livemode), q = fold(f.q), nif = q.replace(/[\s.-]/g, '');
  const list = C.load(license, livemode).entries.filter(e =>
    (!q || [e.party_name, e.invoice_number, e.concept].some(x => fold(x).includes(q)) || (nif && fold(e.party_nif).includes(nif)))
    && (!f.type || e.type === f.type) && (!f.from || e.invoice_date >= f.from) && (!f.to || e.invoice_date <= f.to)
    && (f.paid === undefined || !!e.paid === f.paid)
    && (f.min_total === undefined || Math.abs(e.total) >= f.min_total) && (f.max_total === undefined || Math.abs(e.total) <= f.max_total)
    && (!f.missing_document || (e.type === 'expense' && !docs.has(e.id)))
  ).sort((a, b) => b.invoice_date.localeCompare(a.invoice_date) || b.id - a.id);
  const totals = Object.fromEntries(['income', 'expense'].map(type => {
    const l = list.filter(e => e.type === type), sum = (k) => r2(l.reduce((s, e) => s + e[k], 0));
    return [type, { count: l.length, base: sum('base'), vat: sum('vat_amount'), total: sum('total') }];
  }));
  const rest = after ? list.filter(e => e.invoice_date < after[0] || (e.invoice_date === after[0] && e.id < after[1])) : list;
  const { rows, next_cursor } = Page.page('ledger', rest.slice(0, limit + 1), limit, e => [e.invoice_date, e.id]);
  return { status: 200, body: { entries: rows.map(e => row(license, livemode, e, docs)), totals, next_cursor } };
}

const AMOUNT = I.number(-1e8, 1e8), RATE = I.number(0, 100, 'un porcentaje de 0 a 100');
const EDITABLE = {
  party_name: I.text(160), party_nif: I.text(20), party_email: I.rule('un email', (v) => v === '' || (typeof v === 'string' && v.length <= 160 && EMAIL.test(v.trim()))), invoice_number: I.text(60),
  invoice_date: I.date, due_date: I.orEmpty(I.date), concept: I.text(200), category: I.text(60), base: AMOUNT, vat_rate: RATE, vat_amount: AMOUNT, irpf_rate: RATE, irpf_amount: AMOUNT, total: AMOUNT,
  vat_period: I.orEmpty(I.rule('un trimestre como 2026-Q2', (v) => typeof v === 'string' && /^\d{4}-Q[1-4]$/i.test(v.trim()))), paid: I.bool
};
const WHY = {
  paid_at: ['invoice_date', 'La fecha de la factura no puede ser posterior a la del cobro o pago.'],
  vat_period: ['vat_period', '"vat_period" va del trimestre de la factura al actual, y solo en gastos.']
};
function refused(error, e) {
  if (error === 'invoice_locked') {
    return { status: 409, body: { error, invoice_id: e.invoice_id, message: 'Es el apunte de una factura emitida en Nokfi: solo se cambian la categoría, el email y el cobro. Lo demás se corrige con una rectificativa (issue_invoice con rectifies_id).' } };
  }
  return I.bad(...(WHY[error] || [error, `"${error}" no es válido.`]));
}

/** Lo que cambia, tal como se verá: vacío = null. */
function changesOf(before, after) {
  const show = (e, k) => { const v = k === 'party_name' ? nameCase(e[k]) : k === 'paid' ? !!e[k] : e[k]; return v === '' || v === undefined ? null : v; };
  return Object.keys(EDITABLE).map(field => ({ field, from: show(before, field), to: show(after, field) })).filter(c => c.from !== c.to);
}

async function updateEntry(ctx) {
  const { license, apiKey, livemode, replay, body = {} } = ctx;
  // `_seen`: lo que se enseñó al dueño. Solo cuenta al repetir la petición tras su sí; si lo manda un agente es un campo de más.
  const { ledger_entry_id, ...patch } = body, seen = replay ? patch._seen : null;
  if (replay) delete patch._seen;
  const e = entryOf(license, livemode, ledger_entry_id);
  if (!e) return notFound;
  const err = I.check(patch, EDITABLE);
  if (err) return err;
  if (patch.paid === true) return I.bad('paid', 'Para marcarlo como cobrado o pagado usa mark_entry_paid (por la API: este mismo PATCH, solo con "paid" y "paid_at").');
  const next = F.checkUpdate(e, patch);
  if (next.error) return refused(next.error, e);
  const changes = changesOf(e, next.merged), changed = changes.map(c => c.field);
  if (replay && Sec.canonical(changes) !== Sec.canonical(seen)) {
    return { status: 409, body: { error: 'entry_changed', message: 'El apunte ha cambiado desde que se pidió el permiso, así que no se ha tocado. Míralo otra vez y vuelve a pedirlo.' } };
  }
  if (!changed.length) return { status: 200, body: { ledger_entry_id: e.id, changed, entry: row(license, livemode, e), saved: !!livemode } };
  const by = livemode ? A.getAgentEntry(license.id, e.id) : null, own = !!by && !by.undone_at && by.key_id === apiKey.id;
  const payload = { id: e.id, changes };
  if (livemode && !replay) Ctl.forget(ctx, 'update_ledger_entry', payload); // si hay que cambiarlo otra vez, un resultado anterior ya no vale (en modo de prueba nunca cambia nada)
  return Ctl.guarded({
    ...ctx, tool: 'update_ledger_entry', area: e.type === 'expense' ? 'expenses' : 'invoices', amount: Math.max(Math.abs(e.total), Math.abs(next.merged.total)),
    // A ese email van los recordatorios de cobro: quién lo recibe lo decide siempre el dueño.
    alwaysAsk: !own || changed.includes('party_email'),
    payload, body: { ledger_entry_id: e.id, ...patch, _seen: changes }, summary: { party: e.party_name || e.party_nif, invoice_number: e.invoice_number, invoice_date: e.invoice_date, changes }
  }, () => {
    if (!livemode) return { status: 200, body: { ledger_entry_id: e.id, changed, entry: row(license, livemode, next.merged), saved: false } };
    const out = require('../invoicing').updateLedgerEntry({ license, id: e.id, patch: Object.fromEntries(Object.entries(patch).filter(([k]) => changed.includes(k))) });
    if (!out) return notFound;
    if (out.error) return refused(out.error, e);
    return { status: 200, body: { ledger_entry_id: e.id, changed, entry: row(license, livemode, out), saved: true } };
  });
}

module.exports = { search, getEntry, entryOf, updateEntry, notFound };
