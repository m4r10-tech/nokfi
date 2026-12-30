/**
 * utils/finance.js — cálculos DETERMINISTAS del núcleo de valor (sesión 4).
 *
 *   V2  taxSummary      IVA trimestral (modelo 303) y pago fraccionado IRPF (130)
 *   V4  receivables     cobros pendientes, días medios de cobro por cliente
 *   V5  leaks           suscripciones/recurrentes, duplicados y subidas de precio
 *   V3  forecast        previsión de caja 30/60/90 días con escenarios
 *
 * Todo sale del libro (ledger_entries, V1). La IA NO calcula nada de esto:
 * como mucho lo explica. Son ESTIMACIONES orientativas (la UI lo dice): no
 * es asesoramiento fiscal. Alcance V2: régimen general; recargo de
 * equivalencia, módulos e Impuesto de Sociedades quedan fuera.
 */

'use strict';

const { quarterlyDueDate, daysBetween, iso } = require('./fiscalCalendar');

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const today = () => iso(new Date());

function quarterOf(dateIso) {
  const m = Number(String(dateIso).slice(5, 7));
  return { year: Number(String(dateIso).slice(0, 4)), quarter: Math.floor((m - 1) / 3) + 1 };
}

function quarterRange(year, q) {
  const from = `${year}-${String((q - 1) * 3 + 1).padStart(2, '0')}-01`;
  const endMonth = q * 3;
  const last = new Date(Date.UTC(year, endMonth, 0)).getUTCDate();
  return { from, to: `${year}-${String(endMonth).padStart(2, '0')}-${last}` };
}

const inRange = (e, from, to) => e.invoice_date >= from && e.invoice_date <= to;

/** '2026-Q2': trimestre de una fecha. */
const periodKey = (dateIso) => { const { year, quarter } = quarterOf(dateIso); return `${year}-Q${quarter}`; };
// El IVA de un gasto metido tarde se desgrava en el trimestre que eligió el dueño (art. 99 LIVA);
// si no eligió ninguno, en el de la fecha de la factura (como siempre).
const vatPeriodOf = (e) => (e.type === 'expense' && e.vat_period) || periodKey(e.invoice_date);

/**
 * Gasto de un trimestre cuyo plazo del 303 ya acabó: propone desgravarlo en el trimestre de hoy.
 * Devuelve '2026-Q2' o null si aún se puede meter en el suyo.
 */
// Tanda 3: «hoy» en España (como el libro, todayMadrid). Con UTC, entre las 00:00 y las 01:00/02:00
// del día siguiente al plazo todavía se veía abierto y no se proponía el trimestre actual.
const todayEs = (now = new Date()) => require('../services/invoicing/model').todayMadrid(now);
function lateVatPeriod(invoiceDate, todayIso = todayEs()) {
  const { year, quarter } = quarterOf(invoiceDate);
  return todayIso > quarterlyDueDate(year, quarter) ? periodKey(todayIso) : null;
}

/* ── V2: 303 + 130 ── */
// IVA del trimestre solo (repercutido − soportado), sin compensaciones.
function vatOwnQuarter(entries, year, q) {
  const key = `${year}-Q${q}`;
  let output = 0, input = 0;
  for (const e of entries) {
    if (vatPeriodOf(e) !== key) continue;
    if (e.type === 'income') output += e.vat_amount;
    else input += e.vat_amount;
  }
  return { output: r2(output), input: r2(input), result: r2(output - input) };
}

/**
 * Modelo 303 del trimestre (S15b F1): el resultado del propio trimestre menos
 * las cuotas a compensar de trimestres ANTERIORES del mismo año (un 303
 * negativo del 1T-3T no se paga ni se devuelve: se descuenta después). Si
 * después de compensar sigue negativo, queda a compensar (o a devolver en el
 * 4T). No se arrastra el 4T del año anterior: se supone que se pidió la
 * devolución (lo habitual, y lo que dice la pantalla de Impuestos).
 *
 *   quarter_result         repercutido − soportado del trimestre
 *   previous_compensation  saldo a compensar que viene de trimestres anteriores
 *   result                 quarter_result − previous_compensation (lo del 303)
 */
function vatForQuarter(entries, year, q) {
  let carry = 0;
  for (let k = 1; k < q; k++) {
    const r = vatOwnQuarter(entries, year, k).result - carry;
    carry = r < 0 ? -r : 0;
  }
  const own = vatOwnQuarter(entries, year, q);
  return { ...own, quarter_result: own.result, previous_compensation: r2(carry), result: r2(own.result - carry) };
}

/**
 * Modelo 130 (estimación directa): 20 % del rendimiento neto ACUMULADO del
 * año hasta el trimestre − pagos fraccionados de trimestres anteriores −
 * retenciones soportadas acumuladas. Si sale negativo, se ingresa 0.
 */
function irpf130ForQuarter(entries, year, q) {
  let prevPayments = 0;
  let last = null;
  for (let k = 1; k <= q; k++) {
    const { to } = quarterRange(year, k);
    const from = `${year}-01-01`;
    let income = 0, expense = 0, withholdings = 0;
    for (const e of entries) {
      if (!inRange(e, from, to)) continue;
      if (e.type === 'income') { income += e.base; withholdings += e.irpf_amount; }
      else expense += e.base;
    }
    const net = income - expense;
    const gross = Math.max(0, net) * 0.2;
    const payable = Math.max(0, gross - prevPayments - withholdings);
    last = { income: r2(income), expense: r2(expense), net: r2(net), gross: r2(gross), previous_payments: r2(prevPayments), withholdings: r2(withholdings), result: r2(payable) };
    prevPayments += payable;
  }
  return last;
}

/** 'año-trimestre': así se apuntan los impuestos ya pagados. */
const taxKey = (q) => `${q.year}-${q.quarter}`;

function taxSummary(entries, { year, quarter, legalForm, reserve = 0 }) {
  const vat = vatForQuarter(entries, year, quarter);
  const irpf = legalForm === 'sociedad' ? null : irpf130ForQuarter(entries, year, quarter);
  const toPay = Math.max(0, vat.result) + (irpf ? irpf.result : 0);
  return {
    year, quarter,
    due_date: quarterlyDueDate(year, quarter),
    vat, irpf130: irpf,
    total_estimated: r2(toPay),
    reserved: r2(reserve),
    missing: r2(Math.max(0, toPay - reserve)),
    vat_refund: vat.result < 0 ? r2(-vat.result) : 0
  };
}

/* ── V4: cobros ── */
function partyKey(e) {
  return (e.party_nif || '').toUpperCase() || (e.party_name || '').trim().toLowerCase();
}

/** Un cobro de verdad. Una rectificativa o un abono se guardan como pagados el mismo día y no dicen cuánto tarda el cliente. */
const isCollected = (e) => e.type === 'income' && !!e.paid && !!e.paid_at && !e.is_rectification && e.total > 0;

function receivables(entries, refDate = today()) {
  const incomes = entries.filter(e => e.type === 'income');
  const byClient = new Map();
  for (const e of incomes.filter(isCollected)) {
    const k = partyKey(e);
    const days = daysBetween(e.invoice_date, String(e.paid_at).slice(0, 10));
    if (days < 0) continue;
    const c = byClient.get(k) || { sum: 0, n: 0 };
    c.sum += days; c.n++;
    byClient.set(k, c);
  }
  const avgDays = (k) => { const c = byClient.get(k); return c ? Math.round(c.sum / c.n) : null; };
  // Sesión 11: una factura rechazada por el cliente no es un cobro pendiente (se rectifica o se anula).
  // Las rectificativas se descuentan de su factura original (no son un cobro aparte).
  const pending = incomes.filter(e => !e.paid && !e.invoice_rejected && !e.is_rectification && r2(e.total + (e.rectified_total || 0)) > 0).map(e => {
    const age = daysBetween(e.invoice_date, refDate);
    // Sin vencimiento: emisión + 30 días (igual que el recordatorio automático).
    const due = e.due_date || addDays(e.invoice_date, 30);
    const overdue = daysBetween(due, refDate);
    return {
      id: e.id, party_name: e.party_name, party_nif: e.party_nif, party_email: e.party_email || '', invoice_number: e.invoice_number,
      invoice_date: e.invoice_date, due_date: e.due_date, effective_due_date: due, total: r2(e.total + (e.rectified_total || 0)),
      days_outstanding: age, days_overdue: Math.max(0, overdue), days_to_due: Math.max(0, -overdue), is_overdue: overdue > 0,
      level: overdue > 60 ? 'critical' : overdue > 30 ? 'high' : overdue > 0 ? 'medium' : 'ok',
      client_avg_days: avgDays(partyKey(e))
    };
  }).sort((a, b) => (b.days_overdue - a.days_overdue) || (a.days_to_due - b.days_to_due));
  const allPaid = [...byClient.values()].reduce((s, c) => ({ sum: s.sum + c.sum, n: s.n + c.n }), { sum: 0, n: 0 });
  return {
    pending,
    total: r2(pending.reduce((s, p) => s + p.total, 0)),
    overdue_total: r2(pending.filter(p => p.is_overdue).reduce((s, p) => s + p.total, 0)),
    overdue_60: r2(pending.filter(p => p.days_overdue > 60).reduce((s, p) => s + p.total, 0)),
    avg_collection_days: allPaid.n ? Math.round(allPaid.sum / allPaid.n) : null
  };
}

/* ── V5: fugas ── */
const monthOf = (d) => String(d).slice(0, 7);

// Categorías de tipo suscripción: su importe puede variar (la luz) y aun así
// son un gasto que se repite cada mes. Se comparan sin tildes ni mayúsculas.
const SUBSCRIPTION_CATEGORIES = ['tecnolog', 'software', 'suscrip', 'suministro', 'seguro', 'alquiler'];
const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const isSubscriptionCategory = (c) => { const f = fold(c); return !!f && SUBSCRIPTION_CATEGORIES.some(k => f.includes(k)); };

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// ±5 % alrededor de la mediana (tolerancia para redondeos y pequeñas variaciones).
const STABLE = 0.05;
const isStable = (xs) => { if (xs.length < 2) return false; const m = median(xs); return m > 0 && xs.every(x => Math.abs(x - m) <= m * STABLE); };

// Meses entre cargos: mediana de la separación entre meses distintos (YYYY-MM ordenados).
function periodMonths(months) {
  const idx = months.map(m => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)));
  const gaps = idx.slice(1).map((v, i) => v - idx[i]);
  return gaps.length ? Math.min(12, Math.max(1, Math.round(median(gaps)))) : 1;
}

/**
 * Fugas sobre los gastos del libro, agrupados por proveedor (NIF o nombre).
 *
 * - Recurrente: 3+ meses distintos Y (base mensual estable ±5 % O categoría de
 *   tipo suscripción). Las compras de mercancía o recambios con importes
 *   variables NO son recurrentes (falso positivo de la sesión 5).
 * - Posible subida de precio: solo en recurrentes cuya base era estable en los
 *   meses anteriores y el último mes sube > 5 %. Se comparan BASES (sin IVA).
 *   Un proveedor sin categoría de suscripción tiene que ser estable en TODOS
 *   los meses para ser recurrente, así que nunca da "subida".
 * - Periodicidad (S15b F4): la mediana de la separación en meses entre cargos
 *   (1 = mensual, 3 = trimestral…). `amount` es el importe de cada cargo y
 *   `monthly`/`yearly` lo reparten según la periodicidad (363 € trimestrales
 *   = 121 €/mes, 1.452 €/año).
 * - Duplicados: mismo nº de factura, o mismo importe en ≤ 7 días.
 * - `dismissed`: claves de proveedor que el usuario ha marcado como "No es una
 *   fuga"; se excluyen de todo (también de la previsión).
 */
function leaks(entries, refDate = today(), { dismissed = new Set() } = {}) {
  const expenses = entries.filter(e => e.type === 'expense').sort((a, b) => a.invoice_date.localeCompare(b.invoice_date));
  const groups = new Map();
  for (const e of expenses) {
    const k = partyKey(e);
    if (!k || dismissed.has(k)) continue;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  }
  const currentMonth = monthOf(refDate);
  const recurring = [], increases = [], duplicates = [];

  for (const [key, list] of groups) {
    const last = list[list.length - 1];
    const name = last.party_name || last.party_nif;
    // Base por mes (si hay varias facturas en un mes, se suman). Sin base, el total.
    const byMonth = new Map();
    for (const e of list) {
      const m = monthOf(e.invoice_date);
      byMonth.set(m, (byMonth.get(m) || 0) + (Number(e.base) || Number(e.total) || 0));
    }
    const months = [...byMonth.keys()].sort();
    if (months.length >= 3) {
      const bases = months.map(m => byMonth.get(m));
      const prevBases = bases.slice(0, -1);
      const lastBase = bases[bases.length - 1];
      const subscription = list.some(e => isSubscriptionCategory(e.category));
      if (isStable(bases) || subscription) {
        const period = periodMonths(months);
        // Importe de cada cargo = el ÚLTIMO (tras una subida, la mediana se quedaría corta).
        recurring.push({
          party_key: key, party_name: name, party_nif: last.party_nif, months: months.length, period_months: period, amount: r2(last.total),
          monthly: r2(last.total / period), yearly: r2(last.total * 12 / period), last_date: last.invoice_date, category: last.category, day: Number(last.invoice_date.slice(8, 10))
        });
        const before = median(prevBases);
        if (isStable(prevBases) && before > 0 && lastBase > before * (1 + STABLE)) {
          increases.push({
            party_key: key, party_name: name, from: r2(before), to: r2(lastBase), pct: r2(((lastBase - before) / before) * 100),
            since: list[0].invoice_date, last_date: last.invoice_date,
            period_months: period, monthly_extra: r2((lastBase - before) / period), charge_extra: r2(lastBase - before), this_month: monthOf(last.invoice_date) === currentMonth,
            delta_vs_previous: r2(lastBase - prevBases[prevBases.length - 1])
          });
        }
      }
    }
    for (let i = 1; i < list.length; i++) {
      for (let j = 0; j < i; j++) {
        const a = list[j], b = list[i];
        const sameNumber = a.invoice_number && a.invoice_number === b.invoice_number;
        const sameAmount = Math.abs(a.total - b.total) < 0.01 && Math.abs(daysBetween(a.invoice_date, b.invoice_date)) <= 7;
        if (sameNumber || sameAmount) {
          duplicates.push({ id: b.id, original_id: a.id, party_key: key, party_name: name, total: r2(b.total), invoice_date: b.invoice_date, invoice_number: b.invoice_number, reason: sameNumber ? 'same_number' : 'same_amount', this_month: monthOf(b.invoice_date) === currentMonth });
          break;
        }
      }
    }
  }
  // Contador "Nokfi te ha ayudado a detectar X € este mes": solo importes
  // IDENTIFICADOS (cargos duplicados + sobrecoste de subidas este mes), no
  // ahorros supuestos.
  const detected = duplicates.filter(d => d.this_month).reduce((s, d) => s + d.total, 0)
    + increases.filter(i => i.this_month).reduce((s, i) => s + i.charge_extra, 0);
  return {
    recurring: recurring.sort((a, b) => b.yearly - a.yearly),
    increases: increases.sort((a, b) => b.pct - a.pct),
    duplicates,
    recurring_monthly_total: r2(recurring.reduce((s, x) => s + x.monthly, 0)),
    detected_this_month: r2(detected)
  };
}

/* ── V3: previsión de caja ── */
function addDays(isoDate, n) {
  const d = new Date(isoDate + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
}

/**
 * @param {object} o
 * @param {Array}  o.entries
 * @param {number} o.balance         saldo actual (manual)
 * @param {number} [o.days=90]
 * @param {number} [o.threshold=0]   aviso si baja de aquí
 * @param {string} [o.legalForm]
 * @param {Set}    [o.paidTaxes]     trimestres ya pagados, 'año-trimestre' (db/finance.js, paidTaxesSet)
 * @param {object} [o.scenario]      { hire_monthly, payment_delay_days, extra_monthly_income }
 */
function forecast({ entries, balance, days = 90, threshold = 0, legalForm, scenario = {}, refDate = today(), dismissed, paidTaxes }) {
  const horizon = Math.min(Math.max(Number(days) || 90, 7), 180);
  const end = addDays(refDate, horizon);
  const flows = []; // { date, amount, kind, label }
  const delay = Math.max(0, Math.min(Number(scenario.payment_delay_days) || 0, 180));

  // Cobros pendientes (V4): vencimiento o fecha + días medios del cliente (o 30).
  const rec = receivables(entries, refDate);
  // Prudencia: un cobro YA vencido no se da por cobrado hoy, sino dentro de 14 días.
  for (const p of rec.pending) {
    const expected = p.due_date || addDays(p.invoice_date, p.client_avg_days ?? 30);
    let date = expected < refDate ? addDays(refDate, 14) : expected;
    date = addDays(date, delay);
    flows.push({ date, amount: p.total, kind: 'receivable', label: p.party_name || p.invoice_number });
  }
  // Pagos pendientes a proveedores (gastos marcados sin pagar).
  for (const e of entries.filter(x => x.type === 'expense' && !x.paid)) {
    let date = e.due_date || addDays(e.invoice_date, 30);
    if (date < refDate) date = refDate;
    flows.push({ date, amount: -e.total, kind: 'payable', label: e.party_name });
  }
  // Gastos recurrentes (V5), proyectados el mismo día cada `period_months`
  // meses desde el último cargo (S15b F4: un trimestral no se cobra cada mes).
  const lk = leaks(entries, refDate, { dismissed });
  for (const r of lk.recurring) {
    const period = r.period_months || 1;
    const y = Number(r.last_date.slice(0, 4)), m0 = Number(r.last_date.slice(5, 7)) - 1;
    for (let k = 1; k < 400; k++) {
      const mo = m0 + k * period;
      const lastDay = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
      const date = iso(new Date(Date.UTC(y, mo, Math.min(r.day || 1, lastDay))));
      if (date > end) break;
      if (date > refDate) flows.push({ date, amount: -(r.amount ?? r.monthly), kind: 'recurring', label: r.party_name });
    }
  }
  // Impuestos previstos (V2): trimestre anterior (si aún no ha vencido) y actual.
  const { year, quarter } = quarterOf(refDate);
  const quarters = [quarter === 1 ? { year: year - 1, quarter: 4 } : { year, quarter: quarter - 1 }, { year, quarter }];
  for (const q of quarters) {
    if (paidTaxes?.has(taxKey(q))) continue; // S24: el dueño ya lo ha pagado y su saldo ya lo cuenta
    const ts = taxSummary(entries, { ...q, legalForm });
    if (ts.due_date >= refDate && ts.due_date <= end && ts.total_estimated > 0) {
      flows.push({ date: ts.due_date, amount: -ts.total_estimated, kind: 'tax', label: `${q.quarter}T ${q.year}`, quarter: q.quarter, year: q.year });
    }
  }
  // Escenarios.
  const monthlyStarts = [];
  for (let m = 1; m <= 7; m++) {
    const d = new Date(refDate + 'T00:00:00Z');
    const date = iso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + m, 1)));
    if (date <= end) monthlyStarts.push(date);
  }
  const hire = Math.max(0, Number(scenario.hire_monthly) || 0);
  const extra = Math.max(0, Number(scenario.extra_monthly_income) || 0);
  for (const date of monthlyStarts) {
    if (hire) flows.push({ date, amount: -hire, kind: 'scenario_hire', label: 'hire' });
    if (extra) flows.push({ date, amount: extra, kind: 'scenario_income', label: 'income' });
  }

  flows.sort((a, b) => a.date.localeCompare(b.date));
  const series = [];
  let bal = Number(balance) || 0;
  let min = { date: refDate, balance: bal };
  let firstBelow = null;
  let fi = 0;
  for (let i = 0; i <= horizon; i++) {
    const date = addDays(refDate, i);
    while (fi < flows.length && flows[fi].date <= date) { bal += flows[fi].amount; fi++; }
    series.push({ date, balance: r2(bal) });
    if (bal < min.balance) min = { date, balance: r2(bal) };
    if (!firstBelow && bal < threshold) firstBelow = { date, balance: r2(bal) };
  }
  const at = (n) => series[Math.min(n, series.length - 1)].balance;
  return {
    start: r2(balance), days: horizon, threshold: r2(threshold),
    series, flows: flows.map(f => ({ ...f, amount: r2(f.amount) })),
    min, first_below: firstBelow,
    at30: at(30), at60: at(60), at90: at(90)
  };
}

/* ── Importes con el formato del idioma (S15b F7): «8.470,00 €», no «8470.00 €» ── */
const LOCALES = { es: 'es-ES', en: 'en-GB', fr: 'fr-FR', it: 'it-IT', de: 'de-DE', pl: 'pl-PL' };
function formatEur(n, lang = 'es') {
  const loc = LOCALES[String(lang || '').slice(0, 2)] || 'es-ES';
  const s = new Intl.NumberFormat(loc, { style: 'currency', currency: 'EUR', useGrouping: 'always', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n) || 0);
  return s.replace(/[\u00a0\u202f]/g, ' ');
}

module.exports = { formatEur, isSubscriptionCategory, quarterOf, quarterRange, periodKey, lateVatPeriod, vatForQuarter, irpf130ForQuarter, taxSummary, taxKey, receivables, isCollected, leaks, forecast, addDays, r2 };
