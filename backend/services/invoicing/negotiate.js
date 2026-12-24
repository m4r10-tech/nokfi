/**
 * services/invoicing/negotiate.js — S22: las normas con las que Nokfi negocia un presupuesto. Puro: sin BD.
 *
 *   doc    { body, ctx }  el presupuesto (body con sus líneas) y lo que necesita buildInvoice
 *   rules  { min_base, steps: [{ off, deposit, days }] }  de menor a mayor rebaja
 *   state  { shown: [{ off, deposit, days }], answers: [{ ask, n }], rounds, exhausted }
 *
 * 1. Nunca por debajo del mínimo (sobre la base que sale de buildInvoice).
 * 2. Nunca una rebaja sin más señal que el precio normal.
 * 3. Nunca más rebaja de la que piden.
 * 4. Si piden menos de lo que se alcanza, sale el cambio siguiente. La respuesta no depende de la cifra.
 *    Si ya ha visto casi ese mismo (pidió un precio justo por encima), sale el de después.
 * 5. Tres respuestas como mucho; repetir la misma cifra no gasta.
 * 6. Lo enseñado no se retira: `shown` solo crece.
 */
'use strict';

const M = require('./model');

const MAX_ROUNDS = 3, ALMOST = 0.1; // ALMOST: una rebaja que mejora menos de un 10 % la ya vista
const { r2 } = M;
/** Dos decimales hacia abajo (sin que 14.499999999 se quede en 14.49). */
const floor2 = (n) => Math.floor(n * 100 + 1e-6) / 100;

/** La rebaja va como descuento de cada línea y se suma al que ya tuviera. */
const withOff = (lines, off) => (off > 0 ? lines.map(l => ({ ...l, discount_pct: floor2(100 - (100 - (Number(l.discount_pct) || 0)) * (100 - off) / 100) })) : lines);

/** El documento entero con esa rebaja, con las mismas comprobaciones que al facturar, o null. */
function build(doc, off = 0, lines = withOff(doc.body.lines, off)) {
  const day = doc.body.issue_date || '2026-01-01';
  const r = M.buildInvoice({ ...doc.body, lines, issue_date: day, due_date: null }, { ...doc.ctx, quote: true, today: day });
  return r.error ? null : r.invoice;
}
/** Solo los totales: es lo mismo que calcula buildInvoice, pero mucho más rápido para buscar. */
function totals(doc, off) {
  const L = M.normalizeLines(withOff(doc.body.lines, off), { surcharge: !!doc.body.equivalence_surcharge });
  return M.computeTotals(L.lines, Number(doc.body.irpf_rate ?? 0));
}

/**
 * La señal repartida por tipo de IVA. Si el céntimo del redondeo de una cuota no cuadra
 * (señal + resto ≠ total), se mueve la base unos céntimos hasta que cuadre.
 */
function splitDeposit(taxes, pct) {
  return taxes.filter(g => g.base).map(g => {
    const target = r2(g.base * pct / 100);
    const miss = (d) => { const rest = r2(g.base - d); return Math.abs(r2(r2(d * g.vat_rate / 100) + r2(rest * g.vat_rate / 100) - g.vat_amount)) + Math.abs(r2(r2(d * g.re_rate / 100) + r2(rest * g.re_rate / 100) - g.re_amount)); };
    let best = target, err = miss(target);
    for (let i = 1; i <= 10 && err > 0; i++) for (const d of [r2(target + i / 100), r2(target - i / 100)]) if (Math.sign(d) === Math.sign(g.base) && Math.abs(d) < Math.abs(g.base) && miss(d) < err) { best = d; err = miss(d); }
    return { vat_rate: g.vat_rate, base: best };
  }).filter(g => g.base);
}
const depositLines = (taxes, pct, label) => splitDeposit(taxes, pct).map(g => ({ description: label, quantity: 1, unit_price: g.base, discount_pct: 0, vat_rate: g.vat_rate }));
/** Líneas en negativo que restan del final lo ya facturado como señal. `groups` = [{ vat_rate, base }]. */
const deductLines = (groups, label) => groups.filter(g => g.base).map(g => ({ description: label, quantity: 1, unit_price: r2(-g.base), discount_pct: 0, vat_rate: g.vat_rate }));

/**
 * Lo que saldría con una rebaja y una señal:
 * { off, lines, base, total, taxes, deposit: { pct, days, amount, lines } | null, rest } o null si no se puede facturar.
 */
function option(doc, { off = 0, deposit = 0, days = 0 }, label = 'Señal') {
  const lines = withOff(doc.body.lines, off), v = build(doc, off, lines);
  if (!v) return null;
  const out = { off, lines, base: v.base, total: v.total, taxes: v.taxes, deposit: null, rest: v.total };
  if (!deposit) return out;
  if (deposit >= 100) return { ...out, rest: 0, deposit: { pct: 100, days, amount: v.total, lines: null } };
  const dl = depositLines(v.taxes, deposit, label), d = dl.length ? build(doc, 0, dl) : null;
  const rest = d && build(doc, 0, [...lines, ...deductLines(dl.map(l => ({ vat_rate: l.vat_rate, base: l.unit_price })), label)]);
  return d && rest ? { ...out, rest: rest.total, deposit: { pct: deposit, days, amount: d.total, lines: dl } } : null;
}

/** La mayor rebaja (hasta `max`) cuyo total no baja de lo que piden, o 0. */
function offFor(doc, ask, max) {
  const full = totals(doc, 0).total;
  let hi = Math.min(max, floor2((1 - ask / full) * 100) + 0.01);
  if (hi < 0.01) return 0;
  hi = floor2(hi);
  if (totals(doc, hi).total >= ask) return hi;
  let lo = 0, step = 0.01;
  for (;; step *= 2) { const p = r2(hi - step); if (p <= 0) break; if (totals(doc, p).total >= ask) { lo = p; break; } hi = p; }
  while (r2(hi - lo) > 0.01) { const mid = floor2((lo + hi) / 2); if (totals(doc, mid).total >= ask) lo = mid; else hi = mid; }
  return lo;
}

const aboveMin = (doc, rules, off) => { const v = build(doc, off); return !!v && v.base >= rules.min_base; };

/**
 * Responde a «quiero pagar `ask`» (total con impuestos).
 *   { error: 'total' }        no es una rebaja
 *   { error: 'closed' }       ya no contesta más
 *   { n, repeat: true }       eso ya se lo ha contestado, o ya ha visto algo igual o mejor (n = opción; null = «no hay más»)
 *   { offer }                 una opción nueva
 *   { max: true }             no puede bajar más
 */
function respond(doc, rules, state, ask) {
  if (typeof ask !== 'number' || !Number.isFinite(ask)) return { error: 'total' };
  ask = r2(ask);
  if (ask <= 0 || ask >= totals(doc, 0).total) return { error: 'total' };
  const old = state.answers.find(a => a.ask === ask);
  if (old) return { n: old.n, repeat: true };
  const { shown } = state;
  const steps = rules.steps.filter(s => aboveMin(doc, rules, s.off));
  const cover = steps.find(s => totals(doc, s.off).total <= ask);
  if (cover) {
    const off = offFor(doc, ask, cover.off);
    if (off <= 0) return { error: 'total' };
    const same = shown.findIndex(o => o.off >= off && o.deposit <= cover.deposit && o.days >= cover.days);
    if (same >= 0) return { n: same + 1, repeat: true };
    if (state.exhausted || state.rounds >= MAX_ROUNDS) return { error: 'closed' };
    if (aboveMin(doc, rules, off)) return { offer: { off, deposit: cover.deposit, days: cover.days } };
  }
  if (state.exhausted || state.rounds >= MAX_ROUNDS) return { error: 'closed' };
  // Demasiado baja: el siguiente cambio, sea cual sea la cifra. Nunca uno peor que otro ya visto.
  const top = Math.max(0, ...shown.map(o => o.off)), [first, second] = steps.filter(s => s.off > top);
  // Unos céntimos menos no son una respuesta. Un cambio entero que ya se ha enseñado no cuenta: los pone el dueño.
  const almost = !!second && top > 0 && !steps.some(s => s.off === top) && first.off - top < first.off * ALMOST;
  const next = almost ? second : first;
  return next ? { offer: { off: next.off, deposit: next.deposit, days: next.days } } : { max: true };
}

module.exports = { MAX_ROUNDS, floor2, withOff, build, totals, splitDeposit, depositLines, deductLines, option, offFor, respond };
