/**
 * services/agents/legacy.js — sesión 19: los límites del dueño también valen
 * para lo que ya existía (facturas, estados, análisis, webhooks, clientes),
 * SOLO con claves configuradas como agente. Las demás, igual que siempre.
 */

'use strict';

const Ctl = require('./control');
const DI = require('../../db/invoicing');
const M = require('../invoicing/model');

function invoiceSummary(license, b) {
  const c = b?.customer_id ? DI.listCustomers(license.id, '').find(x => x.id === Number(b.customer_id)) : b?.customer;
  // El recargo, como al emitir: si no se dice, el que tenga el cliente guardado.
  const L = M.normalizeLines(b?.lines, { surcharge: !!(b?.equivalence_surcharge !== undefined ? b.equivalence_surcharge : c?.equivalence_surcharge) });
  const amount = L.lines ? M.r2(M.computeTotals(L.lines, 0).total ?? NaN) : NaN;
  return {
    amount: Number.isFinite(amount) ? amount : null,
    summary: { customer: String(c?.name || '').slice(0, 160), tax_id: String(c?.tax_id || '').slice(0, 20), total_with_vat: Number.isFinite(amount) ? amount : null, rectifies_id: b?.rectifies_id ?? null,
      items: (L.lines || []).slice(0, 10).map(l => `${l.quantity} × ${l.description.slice(0, 80)} · ${l.unit_price} €`) }
  };
}

/** Datos de una factura ya emitida, para que el dueño sepa qué aprueba. */
function existing(license, id) {
  const i = DI.getInvoice(license.id, Number(id));
  return { amount: typeof i?.total === 'number' ? i.total : null, summary: { invoice: i?.number || String(id), customer: i?.customer?.name || '', total: i?.total ?? null } };
}

const guard = (ctx, tool, area, payload, info, run) => Ctl.guarded({ ...ctx, tool, area, payload, amount: info.amount ?? null, summary: info.summary || {}, legacy: true }, run);

module.exports = {
  issue: (ctx, b, run) => guard(ctx, b?.rectifies_id ? 'rectify_invoice' : 'issue_invoice', 'invoices', b, invoiceSummary(ctx.license, b), run),
  cancel: (ctx, id, reason, run) => guard(ctx, 'cancel_invoice', 'invoices', { id: Number(id), reason }, existing(ctx.license, id), run),
  status: (ctx, id, b, run) => { const e = existing(ctx.license, id); return guard(ctx, 'set_invoice_status', 'collections', { id: Number(id), ...b }, { ...e, summary: { ...e.summary, status: String(b?.status || '') } }, run); },
  other: (ctx, tool, payload, run) => guard(ctx, tool, 'other', payload, { summary: {} }, run)
};
