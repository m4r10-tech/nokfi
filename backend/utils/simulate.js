/**
 * utils/simulate.js — sesión 19: gemelo financiero. Cambia una COPIA de la
 * previsión y la compara con «no hacer nada». No toca utils/finance.js.
 *
 * Los ingresos futuros que aún no están facturados no salen en la previsión
 * (solo cuenta lo ya facturado), así que aquí se añade un ritmo normal: la
 * media de lo facturado en los 3 meses anteriores completos, sin IVA y menos la
 * retención, cobrada al mes siguiente. Y lo que se suele gastar (la media de los
 * gastos que no son fijos: los fijos ya van en la previsión), día a día.
 * Va igual en los dos lados de la comparación.
 */

'use strict';

const { forecast, leaks, addDays, r2 } = require('./finance');

const KINDS = ['lose_client', 'one_off_expense', 'recurring_expense', 'price_change', 'no_work_month', 'hire', 'payment_delay', 'extra_income'];
const monthStart = (ref, m) => { const d = new Date(`${ref}T00:00:00Z`); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + m, 1)).toISOString().slice(0, 10); };

const partyKey = (e) => (e.party_nif || '').toUpperCase() || (e.party_name || '').trim().toLowerCase(); // como en utils/finance.js

/** Media mensual de los 3 meses completos anteriores: lo facturado por cliente (base), lo que llega al banco (sin la retención) y lo gastado que no es fijo. */
function monthly({ entries, dismissed }, ref, keyOf) {
  const from = monthStart(ref, -3), to = monthStart(ref, 0), past = entries.filter(e => e.invoice_date >= from && e.invoice_date < to);
  const rate = new Map(), net = new Map(), add = (m, k, n) => m.set(k, (m.get(k) || 0) + n / 3);
  for (const e of past.filter(x => x.type === 'income')) { const k = keyOf(e), base = Number(e.base) || 0; add(rate, k, base); add(net, k, base - (Number(e.irpf_amount) || 0)); }
  const fixed = new Set(leaks(entries, ref, { dismissed }).recurring.map(r => r.party_key));
  return { rate, net, spend: past.filter(e => e.type === 'expense' && !fixed.has(partyKey(e))).reduce((s, e) => s + (Number(e.base) || 0) / 3, 0) };
}

/** Valida las decisiones. → { decisions } o { error } */
function parse(raw) {
  if (!Array.isArray(raw) || !raw.length || raw.length > 10) return { error: 'Envía "decisions": una lista de 1 a 10 decisiones.' };
  const out = [];
  for (const x of raw) {
    if (!x || !KINDS.includes(x.kind)) return { error: `"kind" debe ser uno de: ${KINDS.join(', ')}.` };
    const n = (k, min, max) => (typeof x[k] === 'number' && Number.isFinite(x[k]) && x[k] >= min && x[k] <= max);
    if (x.kind === 'lose_client' && (typeof x.client !== 'string' || !x.client.trim())) return { error: 'lose_client necesita "client" (NIF o nombre exacto).' };
    if (['one_off_expense', 'recurring_expense', 'hire', 'extra_income'].includes(x.kind) && !n('amount', 0.01, 1e7)) return { error: `${x.kind} necesita "amount" mayor que 0.` };
    if (x.kind === 'price_change' && !n('pct', -100, 200)) return { error: 'price_change necesita "pct" entre -100 y 200.' };
    if (x.kind === 'payment_delay' && !n('days', 1, 180)) return { error: 'payment_delay necesita "days" entre 1 y 180.' };
    if (['one_off_expense', 'no_work_month'].includes(x.kind) && x.in_days !== undefined && !n('in_days', 0, 90)) return { error: '"in_days" debe estar entre 0 y 90.' };
    out.push(x);
  }
  return { decisions: out };
}

function run({ entries, balance, cushion, legalForm, dismissed, paidTaxes, ref, keyOf, decisions }) {
  const opts = { entries, balance, days: 120, threshold: cushion, legalForm, refDate: ref, dismissed, paidTaxes };
  const { rate, net, spend } = monthly({ entries, dismissed }, ref, keyOf);
  const sum = (m) => [...m.values()].reduce((s, v) => s + v, 0);
  const notes = [];

  const lost = new Set();
  let price = 1;
  const off = []; // [desde, hasta) sin facturar
  const scenario = {};
  const extra = []; // movimientos añadidos
  for (const x of decisions) {
    if (x.kind === 'lose_client') {
      const q = x.client.trim();
      const key = [...new Set(entries.filter(e => e.type === 'income').map(keyOf))].find(k => k === q.toUpperCase().replace(/[\s.-]/g, '') || k === q.toLowerCase()
        || entries.some(e => e.type === 'income' && keyOf(e) === k && (e.party_name || '').toLowerCase() === q.toLowerCase()));
      if (!key) return { error: `No hay facturas al cliente «${q.slice(0, 80)}».` };
      lost.add(key);
      if (!rate.get(key)) notes.push(`A «${q.slice(0, 80)}» no se le ha facturado en los 3 meses anteriores: perderlo no cambia la previsión.`);
    }
    if (x.kind === 'price_change') price *= 1 + x.pct / 100;
    if (x.kind === 'no_work_month') { const s = addDays(ref, x.in_days ?? 0); off.push([s, addDays(s, 30)]); }
    if (x.kind === 'one_off_expense') extra.push({ date: addDays(ref, x.in_days ?? 0), amount: -x.amount });
    if (x.kind === 'recurring_expense') for (let m = 1; m <= 4; m++) extra.push({ date: monthStart(ref, m), amount: -x.amount });
    if (x.kind === 'hire') scenario.hire_monthly = (scenario.hire_monthly || 0) + x.amount;
    if (x.kind === 'extra_income') scenario.extra_monthly_income = (scenario.extra_monthly_income || 0) + x.amount;
    if (x.kind === 'payment_delay') scenario.payment_delay_days = (scenario.payment_delay_days || 0) + x.days;
  }

  /** Cobros del trabajo nuevo: se factura día a día y se cobra 30 días después (+ retraso). */
  function newWork(changed) {
    const out = [];
    const perDay = [...net].filter(([k]) => !(changed && lost.has(k))).reduce((s, [, v]) => s + v, 0) / 30 * (changed ? price : 1);
    const delay = 30 + (changed ? scenario.payment_delay_days || 0 : 0);
    for (let i = 0; i <= 90 - Math.min(delay, 90); i++) {
      const work = addDays(ref, i);
      if (delay > 90 || (changed && off.some(([a, b]) => work >= a && work < b))) continue;
      if (perDay) out.push({ date: addDays(work, delay), amount: perDay });
    }
    return out;
  }

  function project(changed) {
    const f = forecast({ ...opts, scenario: changed ? scenario : {} });
    const spent = spend > 0 ? Array.from({ length: 90 }, (_, i) => ({ date: addDays(ref, i + 1), amount: -spend / 30 })) : [];
    const add = [...newWork(changed), ...spent, ...(changed ? extra : [])];
    const series = f.series.filter((_, i) => i <= 90).map(p => ({ date: p.date, balance: r2(p.balance + add.filter(a => a.date <= p.date).reduce((s, a) => s + a.amount, 0)) }));
    const low = series.reduce((m, p) => (p.balance < m.balance ? p : m), series[0]);
    return { at30: series[30].balance, at60: series[60].balance, at90: series[90].balance, lowest: low, below_cushion_on: series.find(p => p.balance < cushion)?.date || null, below_zero_on: series.find(p => p.balance < 0)?.date || null, series };
  }

  const before = project(false), after = project(true);
  if (!sum(rate)) notes.push('No hay facturas en los 3 meses anteriores: el trabajo futuro cuenta como 0.');
  if (scenario.payment_delay_days > 90) notes.push('Con un retraso tan largo, el trabajo nuevo no se cobra dentro de los 90 días.');
  notes.push('El trabajo futuro es una estimación: media de los 3 meses anteriores, sin IVA y menos la retención, cobrada a 30 días. Las compras que no son fijas cuentan igual: su media, sin IVA. El IVA y el IRPF de ese trabajo futuro y de las decisiones no están incluidos.');
  return {
    baseline: before, simulated: after,
    difference: { at30: r2(after.at30 - before.at30), at60: r2(after.at60 - before.at60), at90: r2(after.at90 - before.at90), lowest: r2(after.lowest.balance - before.lowest.balance) },
    assumed_monthly_income: r2(sum(rate)), assumed_monthly_spending: r2(spend), notes
  };
}

module.exports = { run, parse, KINDS };
