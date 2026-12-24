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

function invoiceSummary(license, b) {
  const c = b?.customer_id ? DI.getCustomer(license.id, Number(b.customer_id)) : b?.customer;
  // El recargo, como al emitir: si no se dice, el que tenga el cliente guardado.
  const L = M.normalizeLines(b?.lines, { surcharge: !!(b?.equivalence_surcharge !== undefined ? b.equivalence_surcharge : c?.equivalence_surcharge) });
  const amount = L.lines ? M.r2(M.computeTotals(L.lines, 0).total ?? NaN) : NaN;
  // S23: lo primero que ve el dueño, y con esto decide siempre él.
  const other = otherIbans(license.id, b, c), notes = typeof b?.notes === 'string' ? b.notes.trim().slice(0, 1000) : '';
  return {
    amount: Number.isFinite(amount) ? amount : null, ask: other.length > 0,
    summary: { ...(other.length ? { other_iban: other.join(', ') } : {}), customer: String(c?.name || '').slice(0, 160), tax_id: String(c?.tax_id || '').slice(0, 20), total_with_vat: Number.isFinite(amount) ? amount : null, rectifies_id: b?.rectifies_id ?? null,
      items: (L.lines || []).slice(0, 10).map(l => `${l.quantity} × ${l.description.slice(0, 80)} · ${l.unit_price} €`), ...(notes ? { notes } : {}) }
  };
}

/** Datos de una factura ya emitida, para que el dueño sepa qué aprueba. */
function existing(license, id) {
  const i = DI.getInvoice(license.id, Number(id));
  return { amount: typeof i?.total === 'number' ? i.total : null, summary: { invoice: i?.number || String(id), customer: i?.customer?.name || '', total: i?.total ?? null } };
}

// S23: `ask` pregunta siempre. Por el MCP quien llama es una IA: también con una clave sin configurar (y al hacerlo cuando el dueño ha dicho que sí).
const guard = (ctx, tool, area, payload, info, run) => Ctl.guarded({ ...ctx, tool, area, payload, amount: info.amount ?? null, summary: info.summary || {}, legacy: !(info.ask && (ctx.mcp || ctx.replay)), alwaysAsk: !!info.ask }, run);

module.exports = {
  issue: (ctx, b, run) => guard(ctx, b?.rectifies_id ? 'rectify_invoice' : 'issue_invoice', 'invoices', b, invoiceSummary(ctx.license, b), run),
  cancel: (ctx, id, reason, run) => guard(ctx, 'cancel_invoice', 'invoices', { id: Number(id), reason }, existing(ctx.license, id), run),
  status: (ctx, id, b, run) => { const e = existing(ctx.license, id); return guard(ctx, 'set_invoice_status', 'collections', { id: Number(id), ...b }, { ...e, summary: { ...e.summary, status: String(b?.status || '') } }, run); },
  other: (ctx, tool, payload, run) => guard(ctx, tool, 'other', payload, { summary: {} }, run)
};
