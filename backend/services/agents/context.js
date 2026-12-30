/**
 * services/agents/context.js — sesión 19: lo que un agente puede saber del
 * negocio. Sin IA: todo sale de utils/finance.js (que no cambia). Cada cifra
 * lleva su origen, su fecha y cómo se calcula. Si falta un dato, se dice.
 */

'use strict';

const F = require('../../db/finance');
const A = require('../../db/agents');
const { getCompanyProfile } = require('../../db/database');
const { taxSummary, taxKey, receivables, isCollected, leaks, forecast, quarterOf, addDays, r2 } = require('../../utils/finance');
const { upcoming } = require('../../utils/fiscalCalendar');
const { todayMadrid } = require('../invoicing/model');

const bad = (message) => ({ status: 400, body: { error: 'invalid_input', message } });
const today = () => todayMadrid(); // S23: el día de España: con el de UTC, de madrugada una factura de hoy parecía de mañana
const keyOf = (e) => (e.party_nif || '').toUpperCase() || (e.party_name || '').trim().toLowerCase();
const fig = (value, source, as_of, method) => ({ value, source, as_of, method });
const TAX_NOTE = 'Impuestos: solo España (IVA 303 e IRPF 130), estimación con lo registrado en el libro.';

/** Datos de ejemplo de las claves de prueba (fechas relativas a hoy). */
function sample(ref) {
  const e = (id, type, party_name, party_nif, invoice_number, ago, base, paid, extra = {}) => {
    const vat = r2(base * 0.21), invoice_date = addDays(ref, -ago);
    return { id, type, party_name, party_nif, party_email: '', invoice_number, invoice_date, due_date: addDays(invoice_date, 30), concept: '', category: '', base, vat_rate: 21, vat_amount: vat,
      irpf_rate: 0, irpf_amount: 0, total: r2(base + vat), paid, paid_at: paid ? addDays(invoice_date, Math.min(20, ago)) : null, rectified_total: 0, ...extra };
  };
  return {
    profile: { legal_form: 'autonomo', company_name: 'Taller de ejemplo', sector: '', cash_balance: 8000, cash_balance_date: ref, cash_alert_threshold: 1000 },
    entries: [
      e(1, 'income', 'Cliente Puntual SL', 'B12345674', 'E-1', 60, 1500, true), e(2, 'income', 'Cliente Puntual SL', 'B12345674', 'E-2', 15, 1000, false),
      e(3, 'income', 'Cliente Lento SL', 'A58818501', 'E-3', 70, 2000, false),
      e(4, 'expense', 'Alquiler Local SL', 'B76543214', 'A-1', 80, 500, true), e(5, 'expense', 'Alquiler Local SL', 'B76543214', 'A-2', 50, 500, true), e(6, 'expense', 'Alquiler Local SL', 'B76543214', 'A-3', 20, 500, true)
    ].sort((a, b) => a.invoice_date.localeCompare(b.invoice_date)),
    dismissed: new Set(), paidTaxes: new Set(), rules: { max_amount: null, min_cash: null, blocked_parties: [], notes: [] }, reserve: () => 0
  };
}

function load(license, livemode, ref = today()) {
  if (!livemode) return { ...sample(ref), ref, livemode: false };
  const profile = getCompanyProfile(license.id) || {};
  const by = profile.cash_balance == null ? null : A.lastBalanceReceipt(license.id);
  // ¿El saldo guardado es el que puso un agente? (mismo importe y mismo día)
  if (by && by.summary?.balance === profile.cash_balance && [String(by.at).slice(0, 10), todayMadrid(new Date(`${String(by.at).slice(0, 19).replace(' ', 'T')}Z`))].includes(profile.cash_balance_date)) profile.balance_agent = by.agent || 'agent';
  return {
    profile, entries: F.allEntries(license.id), dismissed: F.dismissedSet(license.id), paidTaxes: F.paidTaxesSet(license.id), rules: A.getRules(license.id),
    reserve: (y, q) => F.getReserve(license.id, y, q), ref, livemode: true
  };
}

const cushionOf = (d) => Math.max(Number(d.profile.cash_alert_threshold) || 0, Number(d.rules.min_cash) || 0);
const baseForecast = (d, days = 90) => forecast({ entries: d.entries, balance: d.profile.cash_balance, days, threshold: cushionOf(d), legalForm: d.profile.legal_form, refDate: d.ref, dismissed: d.dismissed, paidTaxes: d.paidTaxes });

/** Trimestres con el plazo abierto (anterior si aún no venció, y el actual). */
function openTaxes(d) {
  const { year, quarter } = quarterOf(d.ref);
  const prev = quarter === 1 ? { year: year - 1, quarter: 4 } : { year, quarter: quarter - 1 };
  return [prev, { year, quarter }].filter(q => !d.paidTaxes.has(taxKey(q))).map(q => taxSummary(d.entries, { ...q, legalForm: d.profile.legal_form, reserve: d.reserve(q.year, q.quarter) }))
    .filter(t => t.due_date >= d.ref && t.total_estimated > 0)
    .map(t => ({ quarter: `${t.quarter}T ${t.year}`, due_date: t.due_date, estimated: t.total_estimated, reserved: t.reserved, missing: t.missing }));
}

const needsBalance = { needs_balance: true, message: 'Falta el saldo de caja. Pídeselo al dueño o envíalo con set_cash_balance; Nokfi no se lo inventa.' };

function spendable(d, days) {
  if (d.profile.cash_balance == null) return null;
  const end = addDays(d.ref, days);
  const outflow = (kind) => r2(baseForecast(d, Math.max(days, 7)).flows.filter(f => f.kind === kind && f.date <= end).reduce((s, f) => s - f.amount, 0));
  const taxes = r2(openTaxes(d).reduce((s, t) => s + t.estimated, 0));
  const parts = { cash: r2(d.profile.cash_balance), taxes, payables: outflow('payable'), recurring: outflow('recurring'), cushion: r2(cushionOf(d)) };
  return { ...parts, spendable: r2(parts.cash - parts.taxes - parts.payables - parts.recurring - parts.cushion) };
}

function spendableNow({ license, livemode, body = {} }) {
  const days = body.days === undefined ? 30 : Number(body.days);
  if (!Number.isInteger(days) || days < 1 || days > 90) return bad('"days" debe ser un entero entre 1 y 90.');
  const d = load(license, livemode);
  const s = spendable(d, days);
  if (!s) return { status: 200, body: needsBalance };
  const at = d.profile.cash_balance_date;
  return { status: 200, body: {
    days, currency: 'EUR',
    spendable: fig(s.spendable, 'nokfi_calculation', d.ref, 'saldo de caja − impuestos estimados con plazo abierto − facturas por pagar − gastos fijos del periodo − colchón; no cuenta cobros futuros'),
    cash: fig(s.cash, d.profile.balance_agent ? 'agent_balance' : 'owner_balance', at, 'último saldo guardado'),
    taxes: fig(s.taxes, 'ledger', d.ref, 'estimación del 303 y 130 de los trimestres con plazo abierto'),
    payables: fig(s.payables, 'ledger', d.ref, `gastos sin pagar que vencen en ${days} días`),
    recurring: fig(s.recurring, 'ledger', d.ref, `gastos fijos detectados en ${days} días`),
    cushion: fig(s.cushion, 'owner_rules', d.ref, 'el mayor entre el aviso de caja y el mínimo de las normas'),
    note: TAX_NOTE
  } };
}

const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

/** Ficha de una parte (cliente) con reglas fijas. */
function clientStats(d, key) {
  const list = d.entries.filter(e => e.type === 'income' && keyOf(e) === key);
  const paid = list.filter(isCollected);
  const late = (e) => daysBetween(e.due_date || addDays(e.invoice_date, 30), String(e.paid_at).slice(0, 10)) > 0;
  const rec = receivables(d.entries, d.ref);
  const pending = rec.pending.filter(p => keyOf(p) === key);
  const overdue = pending.filter(p => p.is_overdue);
  const onTime = paid.length ? Math.round(paid.filter(e => !late(e)).length * 100 / paid.length) : null;
  const avg = paid.length ? Math.round(paid.reduce((s, e) => s + Math.max(0, daysBetween(e.invoice_date, String(e.paid_at).slice(0, 10))), 0) / paid.length) : null;
  const worst = overdue.reduce((m, p) => Math.max(m, p.days_overdue), 0);
  return {
    invoices: list.length, billed: r2(list.reduce((s, e) => s + e.total, 0)), pending: r2(pending.reduce((s, p) => s + p.total, 0)), overdue: r2(overdue.reduce((s, p) => s + p.total, 0)),
    max_days_overdue: worst, avg_days_to_pay: avg, on_time_pct: onTime, paid_invoices: paid.length, last_invoice: list.length ? list[list.length - 1].invoice_date : null,
    tone: worst > 60 ? 'formal' : worst > 30 || (onTime !== null && paid.length >= 3 && onTime < 50) ? 'firm' : 'friendly',
    pending_invoices: pending.slice(0, 10).map(p => ({ ledger_entry_id: p.id, invoice_number: p.invoice_number, total: p.total, due_date: p.effective_due_date, days_overdue: p.days_overdue }))
  };
}

function getClient({ license, livemode, body = {} }) {
  const q = String(body.query ?? body.tax_id ?? body.name ?? '').trim();
  if (q.length < 2 || q.length > 160) return bad('Envía "query": el NIF o el nombre del cliente (mínimo 2 caracteres).');
  const d = load(license, livemode);
  const nif = q.toUpperCase().replace(/[\s.-]/g, ''), low = q.toLowerCase();
  const found = new Map();
  for (const e of d.entries) if (e.type === 'income') {
    if ((e.party_nif || '').toUpperCase() === nif) found.set(keyOf(e), { e, exact: true });
    else if ((e.party_name || '').toLowerCase().includes(low) && !found.get(keyOf(e))?.exact) found.set(keyOf(e), { e, exact: (e.party_name || '').toLowerCase() === low });
  }
  let hits = [...found.entries()];
  const exact = hits.filter(([, h]) => h.exact);
  if (exact.length === 1) hits = exact;
  if (!hits.length) return { status: 404, body: { error: 'client_not_found', message: 'No hay facturas a ese cliente en el libro.' } };
  if (hits.length > 1) return { status: 409, body: { error: 'several_clients', message: 'Hay varios clientes parecidos: repite con el NIF.', clients: hits.slice(0, 10).map(([, h]) => ({ name: h.e.party_name, tax_id: h.e.party_nif })) } };
  const [key, { e }] = hits[0];
  return { status: 200, body: { name: e.party_name, tax_id: e.party_nif, currency: 'EUR', ...clientStats(d, key),
    provenance: fig(undefined, 'ledger', d.ref, 'facturas emitidas del libro; sin vencimiento se cuentan 30 días; tono por reglas fijas (días vencidos y puntualidad)') } };
}

function priorities(d, s, fc, rec, taxes) {
  const out = [];
  if (s === null) out.push({ code: 'needs_balance', severity: 'medium', text: 'Falta el saldo de caja.' });
  if (fc?.first_below) out.push({ code: 'cash_low', severity: 'high', text: 'La caja bajará del colchón.', date: fc.first_below.date, amount: fc.first_below.balance });
  for (const t of taxes) if (daysBetween(d.ref, t.due_date) <= 20) out.push({ code: 'tax_due', severity: 'high', text: `Plazo fiscal ${t.quarter}.`, date: t.due_date, amount: t.estimated });
  const worst = rec.pending.find(p => p.is_overdue);
  if (worst) out.push({ code: 'overdue', severity: worst.days_overdue > 30 ? 'high' : 'medium', text: `Reclamar a ${worst.party_name || worst.invoice_number}.`, amount: worst.total, days_overdue: worst.days_overdue, ledger_entry_id: worst.id });
  return out;
}

function briefing({ license, livemode }) {
  const d = load(license, livemode);
  const has = d.profile.cash_balance != null;
  const fc = has ? baseForecast(d) : null;
  const rec = receivables(d.entries, d.ref), lk = leaks(d.entries, d.ref, { dismissed: d.dismissed }), taxes = openTaxes(d), s = spendable(d, 30);
  return { status: 200, body: {
    date: d.ref, currency: 'EUR', livemode: d.livemode,
    business: { name: d.profile.company_name || '', legal_form: d.profile.legal_form || null, sector: d.profile.sector || '' },
    cash: has ? { balance: fig(r2(d.profile.cash_balance), d.profile.balance_agent ? 'agent_balance' : 'owner_balance', d.profile.cash_balance_date, 'último saldo guardado'),
      in_30_days: fig(fc.at30, 'nokfi_forecast', d.ref, 'saldo + cobros pendientes − pagos, gastos fijos e impuestos'), in_90_days: fig(fc.at90, 'nokfi_forecast', d.ref, 'igual, a 90 días'),
      lowest: { date: fc.min.date, balance: r2(fc.min.balance) }, below_cushion_on: fc.first_below?.date || null } : needsBalance,
    spendable_30_days: s ? fig(s.spendable, 'nokfi_calculation', d.ref, 'ver spendable_now') : null,
    taxes: { open: taxes, next_deadlines: upcoming(d.profile.legal_form || undefined, d.ref, 3).map(x => ({ date: x.date, models: x.models, days_left: x.days_left })), note: TAX_NOTE },
    receivables: { total: fig(rec.total, 'ledger', d.ref, 'facturas emitidas sin cobrar'), overdue: rec.overdue_total, avg_collection_days: rec.avg_collection_days,
      top: rec.pending.slice(0, 5).map(p => ({ ledger_entry_id: p.id, client: p.party_name, total: p.total, due_date: p.effective_due_date, days_overdue: p.days_overdue })) },
    fixed_costs: { monthly: fig(lk.recurring_monthly_total, 'ledger', d.ref, 'gastos que se repiten 3 meses o más'), price_increases: lk.increases.slice(0, 3).map(i => ({ supplier: i.party_name, pct: i.pct })), possible_duplicates: lk.duplicates.length },
    today: priorities(d, s, fc, rec, taxes)
  } };
}

module.exports = { load, cushionOf, baseForecast, openTaxes, spendable, spendableNow, getClient, clientStats, briefing, keyOf, daysBetween, fig, bad, needsBalance, TAX_NOTE };
