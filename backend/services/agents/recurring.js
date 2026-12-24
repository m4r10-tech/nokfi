/**
 * services/agents/recurring.js — S23: las facturas que se repiten. Guardar o cambiar una pide permiso siempre: lo que
 * se apruebe aquí emitirá facturas dentro de meses. Se comprueba antes de preguntar. Borrarla, solo en Nokfi.
 */
'use strict';

const R = require('../invoicing/recurring');
const Ctl = require('./control');
const I = require('./input');
const Sec = require('./secret');
const To = require('./delivery');
const Page = require('../../utils/page');
const { otherIbans } = require('./otherIban');

const notFound = { status: 404, body: { error: 'recurring_not_found', message: 'No existe esa factura que se repite. Búscala con list_recurring_invoices.' } };
const row = (r) => ({
  recurring_id: r.id ?? null, customer_id: r.customer_id, customer_name: r.customer?.name || '', customer_email: r.customer?.email || '', concept: r.body.lines[0]?.description || '', total: r.total,
  every_months: r.every_months, next_date: r.next_date, end_date: r.end_date, auto: r.auto, send: r.send, active: r.active, last_invoice_id: r.last_invoice_id ?? null, last_invoice_number: r.last_invoice_number ?? null
});
const rowOf = (license, id) => row(R.list(license).find(r => r.id === id));

function list({ license, livemode, body = {} }) {
  const f = I.given(body), err = I.check(f, { limit: I.any, cursor: I.any });
  if (err) return err;
  const after = Page.decode('recurring', f.cursor), limit = Page.clampLimit(f.limit, 25, 100);
  if (after === null) return Page.badCursor();
  // En marcha primero y por fecha, como en la web.
  const key = (r) => [r.active ? 0 : 1, r.next_date, r.id], cmp = (a, b) => a[0] - b[0] || String(a[1]).localeCompare(String(b[1])) || a[2] - b[2];
  const all = livemode ? R.list(license).sort((a, b) => cmp(key(a), key(b))) : [];
  const { rows, next_cursor } = Page.page('recurring', all.filter(r => !after || cmp(key(r), after) > 0).slice(0, limit + 1), limit, key);
  return { status: 200, body: { recurring: rows.map(row), next_cursor } };
}

const RULES = {
  every_months: I.oneOf(1, 2, 3, 6, 12), next_date: I.date, end_date: I.orEmpty(I.date), auto: I.bool, send: I.bool, active: I.bool,
  descriptions: I.rule('la lista de conceptos, uno por línea de la factura, de hasta 480 letras', (v) => Array.isArray(v) && v.length > 0 && v.every(x => typeof x === 'string' && x.trim() && x.length <= 480))
};
const WHY = {
  every_months: '"every_months" debe ser 1, 2, 3, 6 o 12.', next_date: '"next_date" va de mañana a dentro de 400 días.', end_date: '"end_date" no puede ser anterior a "next_date".',
  descriptions: '"descriptions" lleva un concepto por cada línea de la factura, en el mismo orden.'
};
function failed(out, what) {
  if (out.status === 404) return what;
  if (out.status === 400) return I.bad(out.body.field, WHY[out.body.field] || `"${out.body.field}" no es válido.`);
  return { ...out, body: { ...out.body, message: out.body.message || 'Ya hay 200 facturas que se repiten: es el máximo.' } };
}

const concepts = (r) => r.body.lines.map(l => l.description).join('; ');
const SHOWN = ['every_months', 'next_date', 'end_date', 'auto', 'send', 'active'];
const changesOf = (a, b) => [...SHOWN.map(field => ({ field, from: a[field], to: b[field] })), { field: 'concept', from: concepts(a), to: concepts(b) }].filter(c => c.from !== c.to);

async function save(ctx) {
  const { license, livemode, replay, body = {} } = ctx, { recurring_id, invoice_id, _seen, ...rest } = body, isNew = recurring_id === undefined || recurring_id === null || recurring_id === '';
  const sent = replay || _seen === undefined ? rest : { ...rest, _seen }, b = isNew ? I.given(sent) : Object.fromEntries(Object.entries(sent).filter(([k, v]) => k === 'end_date' || (v !== null && v !== '')));
  if (!isNew && invoice_id !== undefined && invoice_id !== null) return I.bad('invoice_id', 'Una que ya se repite no cambia de factura: envía solo "recurring_id" y lo que cambia.');
  const err = I.check(b, RULES);
  if (err) return err;
  if (isNew && b.active !== undefined) return I.bad('active', '"active" es para parar o reanudar una que ya se repite: envía también "recurring_id".');
  const invoiceMissing = { status: 404, body: { error: 'not_found', message: 'No existe esa factura.' } };
  const plan = isNew ? R.prepareCreate({ license, livemode, body: { ...b, from_invoice_id: I.idOf(invoice_id) } }) : livemode ? R.prepareUpdate({ license, id: I.idOf(recurring_id), body: b }) : notFound;
  if (!plan.rec) return failed(plan, isNew ? invoiceMissing : notFound);
  const rec = { ...plan.cur, ...plan.rec }, changes = isNew ? null : changesOf(plan.cur, rec);
  if (!isNew && !changes.length) return { status: 200, body: { ...rowOf(license, plan.cur.id), changed: [], saved: true } };
  const saved = To.savedEmail(license, livemode, 'invoice', { id: isNew ? plan.invoice.id : null, customer_id: rec.customer_id, customer: rec.customer }), to = rec.send && saved.email ? saved.email : null;
  const seen = { changes, to };
  if (replay && Sec.canonical(_seen) !== Sec.canonical(seen)) return { status: 409, body: { error: 'recurring_changed', message: 'Los datos han cambiado desde que se pidió el permiso, así que no se ha guardado nada. Míralo con list_recurring_invoices y vuelve a pedirlo.' } };
  const payload = isNew ? { invoice_id: plan.invoice.id, ...Object.fromEntries(SHOWN.map(k => [k, rec[k]])), descriptions: b.descriptions || null, to } : { recurring_id: plan.cur.id, ...seen };
  if (!isNew && !replay) Ctl.forget(ctx, 'save_recurring_invoice', payload);
  const iban = otherIbans(license.id, rec.body, rec.customer), unconfirmed = !!to && saved.unconfirmed;
  return Ctl.guarded({
    ...ctx, tool: 'save_recurring_invoice', area: 'invoices', amount: rec.total, alwaysAsk: true, payload, body: { ...(isNew ? { invoice_id: plan.invoice.id } : { recurring_id: plan.cur.id }), ...b, _seen: seen },
    summary: { ...(iban.length ? { other_iban: iban.join(', ') } : {}), customer: rec.customer?.name || '', ...(changes?.some(c => c.field === 'concept') ? {} : { concept: concepts(rec).slice(0, 500) }), total: rec.total,
      ...(isNew ? { every_months: rec.every_months, next_date: rec.next_date, ...(rec.end_date ? { end_date: rec.end_date } : {}) } : { changes }), ...(rec.active ? { auto: rec.auto } : {}),
      ...(to && rec.active ? { send_to: to, ...(unconfirmed ? { unconfirmed_email: true } : {}) } : {}) }
  }, () => {
    if (!livemode) return { status: 200, body: { ...row(rec), saved: false } };
    const out = isNew ? R.create({ license, body: { ...b, from_invoice_id: plan.invoice.id } }) : R.update({ license, id: plan.cur.id, body: b });
    if (out.status >= 300) return failed(out, isNew ? invoiceMissing : notFound);
    if (unconfirmed && rec.active) To.confirm(license, 'invoice', { id: isNew ? plan.invoice.id : null, customer_id: rec.customer_id }, to);
    return { status: isNew ? 201 : 200, body: { ...rowOf(license, out.body.id), ...(isNew ? {} : { changed: changes.map(c => c.field) }), saved: true } };
  });
}

module.exports = { list, save };
