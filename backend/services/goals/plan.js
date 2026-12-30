/**
 * services/goals/plan.js — S22 «Ponle una meta»: dónde acabará la caja el último día de un mes y qué pasos
 * cubren lo que falta. Puro: sin BD, sin IA y sin textos (aquí, códigos y cifras; las frases, la pantalla).
 *
 *   lo que ya se sabe       forecast().series[n]: saldo, cobros y pagos pendientes, gastos fijos e impuestos
 * + desde tu saldo          cobros y pagos apuntados después de la fecha del saldo (el saldo aún no los tiene)
 * + lo que sueles facturar  media de 3 meses completos (base − retención), hasta 30 días antes: se cobra a 30 días
 * − lo que sueles gastar    media de 3 meses completos de los gastos que no son fijos
 * − IRPF de lo que aún no has facturado (si no es sociedad)
 *
 * Lo que «sueles» se cuenta por meses naturales, y a cada mes se le resta lo ya apuntado en él: así quien hace una
 * factura al mes no la ve dos veces (como pendiente y como futura) el día que la emite, ni desaparecer la víspera.
 * utils/simulate.js cuenta lo mismo, pero desde hoy y sin mirar lo ya apuntado del mes: el primer día coinciden.
 */
'use strict';

const { forecast, leaks, receivables, taxSummary, taxKey, irpf130ForQuarter, quarterOf, addDays, r2 } = require('../../utils/finance');
const { quarterlyDueDate, daysBetween } = require('../../utils/fiscalCalendar');

const MAX_DAYS = 180, COLLECT_DAYS = 30, BALANCE_OLD = 30, MAX_PRICE_PCT = 10, MAX_JOBS = 10, IRPF = 0.2;
const MIN_SILENT = 14; // quien compra cada pocos días no está «callado» por un fin de semana
const monthStart = (iso, m = 0) => new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1 + m, 1)).toISOString().slice(0, 10);
const monthEnd = (iso, m = 0) => addDays(monthStart(iso, m + 1), -1);
const partyKey = (e) => (e.party_nif || '').toUpperCase() || (e.party_name || '').trim().toLowerCase(); // como en utils/finance.js
const median = (xs) => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const sum = (l, f) => l.reduce((s, x) => s + f(x), 0);

/** Los meses que se pueden elegir: los que acaban después de hoy y dentro de lo que alcanza la previsión. */
function months(today) {
  const out = [];
  for (let m = 0; m <= 6; m++) { const date = monthEnd(today, m), n = daysBetween(today, date); if (n > 0 && n <= MAX_DAYS) out.push({ month: date.slice(0, 7), date }); }
  return out;
}

/** Lo que se hace de media al mes y lo ya apuntado desde el mes actual. */
function usual(rows, value, today) {
  const from = monthStart(today, -3), to = monthStart(today), past = rows.filter(e => e.invoice_date >= from && e.invoice_date < to), now = rows.filter(e => e.invoice_date >= to);
  return { monthly: sum(past, value) / 3, before: (day) => sum(past.filter(e => Number(e.invoice_date.slice(8, 10)) <= day), value) / 3, booked: (start, end) => sum(now.filter(e => e.invoice_date >= start && e.invoice_date <= end), value) };
}
/**
 * Lo que falta por apuntar, mes a mes, desde el actual hasta `end`. Un mes entero son sus días / 30, menos lo ya apuntado.
 * `byDay`: del mes que se corta, solo lo que otros meses ya se había hecho ese día (quien factura el día 1 llega; quien lo hace el 31, no).
 */
function pending(u, today, end, byDay = false) {
  const out = [];
  for (let m = 0, start = monthStart(today); start <= end; start = monthStart(today, ++m)) {
    const cut = monthEnd(start) > end, last = cut ? end : monthEnd(start);
    const expected = cut && byDay ? u.before(Number(end.slice(8, 10))) : u.monthly / 30 * (daysBetween(start, last) + 1);
    out.push({ date: last, amount: Math.max(0, expected - u.booked(start, cut && byDay ? last : monthEnd(start))) });
  }
  return out;
}

/** Lo que no depende de la fecha elegida: se calcula una vez aunque se miren varias. */
function prepare({ entries, balance, balance_date = null, legalForm, dismissed, paidTaxes = new Set(), today }) {
  const opts = { entries, balance, legalForm, dismissed, paidTaxes }, fc = forecast({ ...opts, days: MAX_DAYS, refDate: today }), found = leaks(entries, today, { dismissed });
  const fixed = new Set(found.recurring.map(r => r.party_key)), income = entries.filter(e => e.type === 'income'), spent = entries.filter(e => e.type === 'expense');
  const base = (e) => Number(e.base) || 0, held = (e) => Number(e.irpf_amount) || 0;
  // Entre la fecha del saldo y hoy: cobros, pagos, gastos fijos e impuestos que el saldo aún no recoge. Una factura vieja
  // que se añade ya cobrada no cuenta: no se sabe si el saldo la incluía.
  let since = 0;
  if (balance_date && balance_date < today) {
    const moved = entries.filter(e => { const d = String(e.paid_at || '').slice(0, 10); return e.paid && d > balance_date && d <= today && !e.is_rectification && (e.invoice_date > balance_date || String(e.created_at || '').slice(0, 10) <= balance_date); });
    since = sum(moved, e => (e.type === 'income' ? e.total + (e.rectified_total || 0) : -e.total))
      + sum(forecast({ ...opts, days: Math.min(MAX_DAYS, daysBetween(balance_date, today)), refDate: balance_date }).flows.filter(f => f.date > balance_date && ((f.kind === 'recurring' && f.date <= today) || (f.kind === 'tax' && f.date < today))), f => f.amount);
  }
  return { entries, paidTaxes, balance: r2(balance), balance_date, since: r2(since), legalForm, today, fc, leaks: found, income, spent,
    in: usual(income, base, today), held: usual(income, held, today), out: usual(spent.filter(e => !fixed.has(partyKey(e))), base, today), all: usual(spent, base, today) };
}

/** IRPF (130) de lo que falta por facturar y gastar en cada trimestre que se paga antes de `date`: con ello menos sin ello. */
function futureIrpf(p, date) {
  if (p.legalForm === 'sociedad') return 0;
  let total = 0;
  const now = quarterOf(p.today);
  for (let i = -1; i < 4; i++) {
    const k = now.year * 4 + now.quarter - 1 + i, year = Math.floor(k / 4), quarter = k % 4 + 1, due = quarterlyDueDate(year, quarter);
    if (due < p.today || due > date || i < 0) continue; // el trimestre anterior ya está cerrado: lo cuenta la previsión
    const end = monthEnd(`${year}-${String(quarter * 3).padStart(2, '0')}-01`), rows = (u, f) => pending(u, p.today, end).map(x => ({ invoice_date: x.date, base: 0, irpf_amount: 0, ...f(x.amount) }));
    const more = [...rows(p.in, base => ({ type: 'income', base })), ...rows(p.held, irpf_amount => ({ type: 'income', irpf_amount })), ...rows(p.all, base => ({ type: 'expense', base }))];
    total += irpf130ForQuarter([...p.entries, ...more], year, quarter).result - (i === 0 ? irpf130ForQuarter(p.entries, year, quarter).result : 0);
  }
  return r2(total);
}

/** Dónde acaba la caja en `date`, con sus líneas: suman la cifra al céntimo. `est` = es una estimación. */
function project(p, date) {
  const n = daysBetween(p.today, date), flows = p.fc.flows.filter(f => f.date <= date), of = (...kinds) => r2(sum(flows.filter(f => kinds.includes(f.kind)), f => f.amount));
  const last = addDays(date, -COLLECT_DAYS), work = sum(pending(p.in, p.today, last, true), x => x.amount), kept = p.in.monthly > 0 ? 1 - p.held.monthly / p.in.monthly : 1;
  const income = r2(work * kept), spend = r2(sum(pending(p.out, p.today, addDays(date, -1)), x => x.amount)), irpf = futureIrpf(p, date);
  const lines = [{ code: 'balance', amount: p.balance }, { code: 'since', amount: p.since }, { code: 'owed', amount: of('receivable') }, { code: 'usual_income', amount: income, est: true },
    { code: 'fixed', amount: of('payable', 'recurring') }, { code: 'usual_spend', amount: -spend, est: true }, { code: 'taxes', amount: of('tax') }, { code: 'future_irpf', amount: -irpf, est: true }];
  // Impuestos de un trimestre ya empezado que se pagan después: están en la cifra, pero no son suyos.
  const q = quarterOf(p.today), later = [q.quarter === 1 ? { year: q.year - 1, quarter: 4 } : { year: q.year, quarter: q.quarter - 1 }, q].filter(x => !p.paidTaxes.has(taxKey(x))).map(x => taxSummary(p.entries, { ...x, legalForm: p.legalForm }))
    .filter(t => t.due_date > date && t.total_estimated > 0).map(t => ({ amount: t.total_estimated, date: t.due_date }))[0] || null;
  return { date, days: n, amount: r2(sum(lines, l => l.amount)), lines: lines.filter(l => l.amount || l.code === 'balance'), later_tax: later, work: r2(work), kept, bill_by: last };
}

/** De cada euro que se facture de más, cuánto queda en la caja ese día: sin la retención ni el IRPF que se paga antes. */
function keepOf(p, w) {
  if (p.legalForm === 'sociedad') return 1;
  const q = quarterOf(p.today), taxed = quarterlyDueDate(q.year, q.quarter) <= w.date;
  return Math.min(w.kept, taxed ? 1 - IRPF : 1);
}

/** Clientes a los que llamar primero: compraban con un ritmo, llevan callados 1,5 veces ese ritmo (14 días como poco) y no deben nada. */
function quietClients(p, keyOf, skip) {
  const from = addDays(p.today, -365), by = new Map(), owes = new Set(receivables(p.entries, p.today).pending.map(x => x.id));
  for (const e of p.income) {
    const k = keyOf(e);
    if (!k) continue;
    const c = by.get(k) || { name: '', days: new Set(), total: 0, owes: false, skip: false, n: 0 };
    if (owes.has(e.id)) c.owes = true;
    if (e.invoice_date >= from && e.invoice_date <= p.today && !e.is_rectification && e.total > 0) { c.n++; c.days.add(e.invoice_date); c.total += Number(e.base) || 0; c.name = e.party_name || c.name; c.skip ||= skip(e); }
    by.set(k, c);
  }
  return [...by.values()].filter(c => c.n >= 3 && c.days.size >= 2 && c.name && !c.owes && !c.skip).map(c => {
    const d = [...c.days].sort(), every = Math.max(1, Math.round(median(d.slice(1).map((x, i) => daysBetween(d[i], x))))), silent = daysBetween(d[d.length - 1], p.today);
    return { name: c.name, last: d[d.length - 1], every, silent, total: r2(c.total) };
  }).filter(c => c.silent >= Math.max(MIN_SILENT, c.every * 1.5)).sort((a, b) => b.total - a.total).slice(0, 3).map(({ total: _t, ...c }) => c);
}

/** Cargos repetidos y subidas de precio que aún se pueden corregir antes de la fecha. */
function cutsOf(p, date) {
  const dup = p.leaks.duplicates.filter(d => d.total > 0 && d.invoice_date >= addDays(p.today, -90)).map(d => ({ kind: 'cut', ref: `dup:${d.id}`, reason: 'duplicate', party: d.party_name, amount: d.total, number: d.invoice_number, seen: d.invoice_date, due_on: p.today }));
  const up = p.leaks.increases.flatMap(i => {
    const r = p.leaks.recurring.find(x => x.party_key === i.party_key), next = [];
    for (let k = 1; k <= 24; k++) { const m = monthStart(r.last_date, k * r.period_months), d = addDays(m, Math.min(r.day, daysBetween(m, monthEnd(m)) + 1) - 1); if (d > date) break; if (d > p.today) next.push(d); }
    return next.length ? [{ kind: 'cut', ref: `up:${i.party_key}:${i.to}`, reason: 'increase', party: i.party_name, amount: r2(i.charge_extra * next.length), extra: i.monthly_extra, seen: i.last_date, due_on: next[0] }] : [];
  });
  return [...dup, ...up].filter(c => c.amount > 0).sort((a, b) => b.amount - a.amount);
}

/**
 * El plan entero para una meta.
 * @param claims  facturas que toca reclamar: [{ ref, entry_id, amount, party, to, number, stage?, need_email?, handled? }]
 * @param quotes  presupuestos abiertos o aceptados: [{ ref, need, id, number, party, total, base, irpf_rate, until }]
 * @param closed  pasos que ya no se proponen: Map('kind|ref' → { status, day })
 */
function plan(p, { amount, date, claims = [], quotes = [], closed = new Map(), keyOf = partyKey, skip = () => false }) {
  const w = project(p, date), n = w.days, gap = r2(amount - w.amount), keep = keepOf(p, w), is = (s) => closed.get(`${s.kind}|${s.ref}`);
  const rec = new Map(receivables(p.entries, p.today).pending.map(x => [x.id, x]));
  const out = { amount: r2(amount), date, days: n, projection: w.amount, gap: Math.max(0, gap), lines: w.lines, later_tax: w.later_tax, status: 'on_track', reason: null, losing: null, no_rhythm: p.in.monthly <= 0, suggestion: null };
  const monthly = { in: r2(p.in.monthly - p.held.monthly), out: r2(p.all.monthly) };
  if (monthly.in > 0 && monthly.out > monthly.in) out.losing = monthly;

  const claim = claims.map(c => {
    // Un cobro vencido la previsión lo espera dentro de 14 días: si la fecha llega antes, no está contado y suma.
    const r = rec.get(c.entry_id), when = r ? r.due_date || addDays(r.invoice_date, r.client_avg_days ?? 30) : null, counted = !!when && (when < p.today ? addDays(p.today, 14) : when) <= date;
    return { kind: 'claim', due_on: p.today, days_overdue: r?.days_overdue ?? null, ...c, counted, then: r2(w.amount + (counted ? -c.amount : c.amount)) };
  }).filter(s => !is(s)).sort((a, b) => b.amount - a.amount);
  if (gap <= 0) return { ...out, steps: claim.filter(c => c.counted) };

  // Un presupuesto que se cierre ahora hay que hacerlo, facturarlo y cobrarlo: con menos de 30 días no llega.
  const quote = n < COLLECT_DAYS ? [] : quotes.map(q => {
    const net = r2(q.base * Math.min(1 - (Number(q.irpf_rate) || 0) / 100, p.legalForm === 'sociedad' ? 1 : keep));
    return { kind: 'quote', ref: q.ref, need: q.need, quote_id: q.id, number: q.number, party: q.party, amount: q.total, to: q.to, ...(q.unconfirmed_email ? { unconfirmed_email: true } : {}), message: q.message, due_on: q.until && q.until < w.bill_by ? q.until : w.bill_by, reaches: w.amount + net >= amount, then: r2(w.amount + net) };
  }).filter(s => !is(s)).sort((a, b) => b.amount - a.amount);

  const all = cutsOf(p, date), cut = all.filter(c => !is(c));
  // Lo que ya se ha reclamado al proveedor cuenta hasta que se vea en el libro (la factura siguiente) o en el saldo.
  const done = all.filter(c => { const x = is(c); return x?.status === 'done' && (c.reason === 'increase' ? c.seen <= x.day : !p.balance_date || p.balance_date <= x.day); });
  const cuts = r2(sum([...cut, ...done], c => c.amount)), need = r2(Math.max(0, gap - cuts)), more = [];
  out.cuts = cuts; out.cuts_done = r2(sum(done, c => c.amount));

  const window = Math.max(0, n - COLLECT_DAYS + 1), normal = p.in.monthly / 30 * window, bill = r2(need / keep);
  if (need > 0 && !window) { if (r2(sum(claim.filter(c => !c.counted), c => c.amount)) < need) out.reason = 'no_time'; }
  else if (need > 0 && !out.no_rhythm && bill > normal) out.reason = 'too_much';
  out.status = out.reason ? 'unrealistic' : 'possible';
  if (out.reason) {
    const step = w.amount >= 1000 ? 100 : 10, first = months(p.today).filter(m => m.date > date).find(m => project(p, m.date).amount >= amount);
    out.suggestion = { amount: w.amount >= step ? Math.floor(w.amount / step) * step : null, month: first?.month || null };
  } else if (need > 0 && window) {
    const from = addDays(p.today, -182), jobs = out.no_rhythm ? [] : p.income.filter(e => e.invoice_date > from && e.invoice_date <= p.today && !e.is_rectification && e.base > 0).map(e => Number(e.base));
    const typical = jobs.length ? r2(median(jobs)) : null, count = typical ? Math.ceil(bill / typical - 1e-9) : null;
    more.push({ kind: 'sell', amount: need, bill, due_on: w.bill_by, count: count && count <= MAX_JOBS ? count : null, typical: count && count <= MAX_JOBS ? typical : null,
      per_month: !typical || count > MAX_JOBS ? r2(bill / Math.max(1, window / 30)) : null, call: quietClients(p, keyOf, skip) });
    const pct = w.work > 0 ? Math.ceil(need / (w.work * keep) * 100 - 1e-9) : null;
    if (pct && pct <= MAX_PRICE_PCT) more.push({ kind: 'price', amount: need, pct, due_on: p.today });
  }
  // Primero, los tres que puede hacer Nokfi; después, los del dueño; y el resto, detrás de «y N más».
  const nokfi = [...claim, ...quote], mine = nokfi.filter(doable), top = mine.slice(0, 3);
  return { ...out, steps: [...top, ...more, ...cut, ...nokfi.filter(s => !top.includes(s))] };
}
/** ¿Lo puede hacer Nokfi? Reclamar con email y recordar un presupuesto; lo demás lo hace el dueño. */
const doable = (s) => (s.kind === 'claim' && !s.need && !s.handled) || (s.kind === 'quote' && !s.need);

module.exports = { MAX_DAYS, COLLECT_DAYS, BALANCE_OLD, months, prepare, project, plan, doable, monthEnd };
