/**
 * services/agents/legacy.js — sesión 19: los límites del dueño también valen
 * para lo que ya existía (facturas, estados, análisis, webhooks, clientes),
 * SOLO con claves configuradas como agente. Las demás, igual que siempre.
 */

'use strict';

const Ctl = require('./control');
const DI = require('../../db/invoicing');
const M = require('../invoicing/model');
const { otherIbans } = require('./otherIban');
const I = require('./input');
const To = require('./delivery'); // S23

function invoiceSummary(license, b) {
  const c = b?.customer_id ? DI.getCustomer(license.id, Number(b.customer_id)) : b?.customer;
  // El recargo, como al emitir: si no se dice, el que tenga el cliente guardado.
  const L = M.normalizeLines(b?.lines, { surcharge: !!(b?.equivalence_surcharge !== undefined ? b.equivalence_surcharge : c?.equivalence_surcharge) });
  const amount = L.lines ? M.r2(M.computeTotals(L.lines, 0, { asked: b.taxes, original: b.rectifies_id ? DI.getInvoice(license.id, Number(b.rectifies_id)) : null }).total ?? NaN) : NaN;
  // S23: lo primero que ve el dueño, y con esto decide siempre él.
  const other = otherIbans(license.id, b, c), notes = typeof b?.notes === 'string' ? b.notes.trim().slice(0, 1000) : '';
  return {
    amount: Number.isFinite(amount) ? amount : null, ask: other.length > 0,
    summary: { ...(other.length ? { other_iban: other.join(', ') } : {}), customer: String(c?.name || '').slice(0, 160), tax_id: String(c?.tax_id || '').slice(0, 20), total_with_vat: Number.isFinite(amount) ? amount : null, rectifies_id: b?.rectifies_id ?? null,
      items: (L.lines || []).slice(0, 10).map(l => `${l.quantity} × ${l.description.slice(0, 80)} · ${l.unit_price} €`), ...(notes ? { notes } : {}) }
  };
}

/** Datos de una factura ya emitida, para que el dueño sepa qué aprueba. S23: null si no existe (se contesta 404, sin preguntarle). */
function existing({ license, livemode }, id) {
  const i = DI.getInvoice(license.id, Number(id));
  if (!i || i.livemode !== !!livemode) return null;
  return { amount: typeof i?.total === 'number' ? i.total : null, summary: { invoice: i?.number || String(id), customer: i?.customer?.name || '', total: i?.total ?? null } };
}

// S23: `ask` pregunta siempre. Por el MCP quien llama es una IA: también con una clave sin configurar (y al hacerlo cuando el dueño ha dicho que sí).
const guard = (ctx, tool, area, payload, info, run) => Ctl.guarded({ ...ctx, tool, area, payload, amount: info.amount ?? null, summary: info.summary || {}, legacy: !(info.ask && (ctx.mcp || ctx.replay)), alwaysAsk: !!info.ask }, run);

/**
 * S23: emitir y, con `send: true`, enviarla al cliente: un solo permiso para las dos cosas. Se comprueba todo antes (una factura
 * emitida no se borra): si falta el email, no se emite. Si el email falla después, la factura queda emitida y se dice.
 * `run({ dry, ai })` emite, o solo comprueba con `dry`.
 */
async function issueAndSend(ctx, tool, b, run) {
  const { license, livemode, replay } = ctx, { _to, ...body } = b, ai = To.byAi(ctx);
  const plan = run({ dry: true, ai });
  if (plan.status !== 200) return plan;
  const card = plan.customer_id && livemode ? To.savedEmail(license, livemode, 'invoice', { customer_id: plan.customer_id }) : null;
  const fromOriginal = !body.customer && !body.customer_id && plan.invoice.rectifies_id;
  const typed = plan.invoice.customer?.email || '', to = card?.email || typed;
  if (!to) return { status: 409, body: { error: 'customer_email_missing', customer_id: plan.customer_id, message: 'Este cliente no tiene email, así que no se ha emitido nada. Guárdalo con save_customer o ponlo en «customer», o emite la factura sin «send».' } };
  if (replay && _to !== to) return { status: 409, body: { error: 'customer_email_changed', message: `El email del cliente ha cambiado desde que se pidió el permiso (ahora es ${to}), así que no se ha emitido nada. Vuelve a pedirlo.` } };
  const unconfirmed = livemode && (card?.email ? card.unconfirmed : fromOriginal ? DI.emailUnconfirmed('invoice', license.id, fromOriginal) : ai);
  const info = invoiceSummary(license, body);
  return Ctl.guarded({
    ...ctx, tool, area: 'invoices', amount: info.amount, alwaysAsk: info.ask || unconfirmed, follow: true, payload: { ...body, to }, body: { ...body, _to: to },
    summary: { ...info.summary, send_to: to, ...(unconfirmed ? { unconfirmed_email: true } : {}) }
  }, async () => {
    const out = run({ ai });
    if (out.status !== 201) return out;
    if (!livemode) return { status: 201, body: { ...out.body, sent: false, test: true, to } };
    if (unconfirmed) To.confirm(license, 'invoice', out.body, to);
    const mail = await require('../invoicing/send').sendInvoice({ license, id: out.body.id, body: { to }, ip: ctx.ip });
    return { status: 201, body: { ...out.body, to, sent: mail.status === 200, ...(mail.status === 200 ? {} : { send_error: mail.body.error, message: 'La factura está emitida, pero el email no ha salido. Envíala con send_invoice; no la emitas otra vez.' }) } };
  });
}

function issue(ctx, b, run) {
  const { send, ...rest } = b || {}, tool = b?.rectifies_id ? 'rectify_invoice' : 'issue_invoice';
  if (send !== undefined && send !== null && send !== '' && typeof send !== 'boolean') return I.bad('send', '"send" debe ser true o false.');
  if (send === true) return issueAndSend(ctx, tool, b, run);
  const ai = To.byAi(ctx);
  // S23: lo que no se puede emitir se dice antes de preguntar al dueño.
  const check = () => { const plan = run({ dry: true, ai }); return plan.status === 200 ? null : plan; };
  return guard({ ...ctx, check }, tool, 'invoices', rest, invoiceSummary(ctx.license, rest), () => run({ ai }));
}

module.exports = {
  issue,
  cancel: (ctx, id, reason, run) => { const e = existing(ctx, id); return e ? guard(ctx, 'cancel_invoice', 'invoices', { id: Number(id), reason }, e, run) : run(); },
  status: (ctx, id, b, run) => { const e = existing(ctx, id); return e ? guard(ctx, 'set_invoice_status', 'collections', { id: Number(id), ...b }, { ...e, summary: { ...e.summary, status: String(b?.status || '') } }, run) : run(); },
  other: (ctx, tool, payload, run) => guard(ctx, tool, 'other', payload, { summary: {} }, run)
};
