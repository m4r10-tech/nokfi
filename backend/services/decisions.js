/**
 * services/decisions.js — S22 «¿Acerté?»: el dueño apunta un cambio, Nokfi guarda lo que espera y a los
 * tres meses lo compara con sus facturas. Sin IA. Dice cuánto ha cambiado, no por qué: las pistas (`hints`)
 * son cosas que tener en cuenta. Todo sin IVA. Los textos los ponen la pantalla y el email: aquí, códigos.
 *
 *   media       = base de los 3 meses completos anteriores al cambio / 3 (como incomeRate de utils/simulate.js)
 *   lo ocurrido = lo facturado (o gastado) en los k primeros meses − media × k
 *   lo esperado = lo esperado al mes × k
 * Meses naturales desde el día del cambio (del 15 de enero al 15 de febrero), no 30, 60 y 90 días: así quien
 * factura una vez al mes tiene una factura en cada mes.
 */
'use strict';

const DB = require('../db/decisions');
const F = require('../db/finance');
const Sim = require('../utils/simulate');
const { getDB, getCompanyProfile, audit } = require('../db/database');
const { addDays, r2 } = require('../utils/finance');
const { sanitizeFreeText } = require('../utils/sanitize');
const { todayMadrid } = require('./invoicing/model');
const { addMonths } = require('./invoicing/recurring');

const RECIPE = 'decision_result';
const STEPS = [1, 2, 3], LAST = 3; // meses
const BACK = 30, AHEAD = 90, MAX_TRACKING = 50, MAX_LABEL = 80;
const TOLERANCE = 0.2, CLIENT_SHARE = 0.15, SEASON = 0.1, MIN_FOR_ACCURACY = 3, MAX_OTHERS = 3;
const KINDS = { price_change: 'billed', extra_income: 'billed', lose_client: 'billed', hire: 'billed', recurring_expense: 'spent', one_off_expense: 'billed' };
const TYPE = { billed: 'income', spent: 'expense' };

/* ── Cuentas (puras) ── */
const monthStart = (iso, m) => new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1 + m, 1)).toISOString().slice(0, 10);
/** El día en que se cumplen `k` meses desde `start` (sin contarlo). Siempre desde el inicio: el 31 de enero no arrastra el 28 a marzo. */
const after = (start, k) => addMonths(start, k, Number(start.slice(8, 10)));
const yearBefore = (iso) => { const y = Number(iso.slice(0, 4)) - 1; return iso.slice(5) === '02-29' ? `${y}-02-28` : `${y}${iso.slice(4)}`; };
const sum = (rows) => rows.reduce((s, e) => s + (Number(e.base) || 0), 0);
/** Apuntes de `metric` con fecha en [from, to]. */
const within = (entries, metric, from, to) => entries.filter(e => e.type === TYPE[metric] && e.invoice_date >= from && e.invoice_date <= to);

/** Quién es el cliente de un apunte: su NIF o, si falta, el de otro apunte con el mismo nombre. */
function clientKeys(entries) {
  const nif = (e) => (e.party_nif || '').toUpperCase(), name = (e) => (e.party_name || '').trim().toLowerCase(), byName = new Map();
  for (const e of entries) if (e.type === 'income' && nif(e) && name(e) && !byName.has(name(e))) byName.set(name(e), nif(e));
  return (e) => nif(e) || byName.get(name(e)) || name(e);
}
/** Lo facturado por cliente, de mayor a menor. */
function byClient(rows, keyOf) {
  const m = new Map();
  for (const e of rows) { const k = keyOf(e), c = m.get(k) || { key: k, name: e.party_name || k, total: 0 }; c.total += Number(e.base) || 0; m.set(k, c); }
  return [...m.values()].filter(c => c.key).sort((a, b) => b.total - a.total);
}

/** La media de antes. Un cambio con fecha futura se compara con los 3 últimos meses que ya están completos. */
function baseline(entries, metric, start, today) {
  const ref = start < today ? start : today, from = monthStart(ref, -3), to = addDays(monthStart(ref, 0), -1);
  const rows = within(entries, metric, from, to);
  return { ref, from, to, rows, monthly: r2(sum(rows) / 3), months: new Set(rows.map(e => e.invoice_date.slice(0, 7))).size };
}

function verdictOf(change, expected) {
  if (!expected) return null;
  return Math.abs(change - expected) <= Math.abs(expected) * TOLERANCE + 1e-9 ? 'hit' : change < expected ? 'less' : 'more';
}

/** Lo que hay que tener en cuenta en los `k` primeros meses: solo lo que se cumple, con sus cifras. */
function hintsFor(d, entries, others, k) {
  const end = addDays(after(d.start_date, k), -1), rows = within(entries, d.metric, d.start_date, end), out = [];
  if (d.metric === 'billed') {
    const keyOf = clientKeys(entries), before = byClient(within(entries, 'billed', d.baseline_from, d.baseline_to), keyOf), now = byClient(rows, keyOf);
    for (const c of before) {
      const monthly = r2(c.total / 3);
      if (monthly > 0 && monthly >= d.baseline_monthly * CLIENT_SHARE && !now.some(x => x.key === c.key) && !(d.kind === 'lose_client' && d.params.client === c.key)) out.push({ code: 'client_stopped', name: c.name, monthly });
    }
    const old = new Set(entries.filter(e => e.type === 'income' && e.invoice_date < d.start_date).map(keyOf)), total = sum(rows);
    for (const c of now) if (total > 0 && c.total >= total * CLIENT_SHARE && !old.has(c.key)) out.push({ code: 'client_new', name: c.name, total: r2(c.total), pct: Math.round(c.total * 100 / total) });
  }
  // Las mismas fechas del año pasado, contra los tres meses de antes de entonces.
  const prev = sum(within(entries, d.metric, yearBefore(d.baseline_from), yearBefore(d.baseline_to))) / 3, from = yearBefore(d.start_date);
  const then = within(entries, d.metric, from, addDays(after(from, k), -1));
  if (prev > 0 && then.length) {
    const ratio = sum(then) / k / prev - 1;
    if (Math.abs(ratio) >= SEASON - 1e-9) out.push({ code: 'season', pct: Math.round(ratio * 100) });
  }
  out.push(...others.filter(o => o.id !== d.id && o.start_date <= end && after(o.start_date, LAST) > d.start_date).slice(0, MAX_OTHERS).map(o => ({ code: 'other_decision', label: o.label })));
  return out;
}

/** Cómo va: lo ocurrido y lo esperado al mes, a los dos meses y a los tres. Lo que aún no ha llegado va con `reached: false`. */
function progress(d, entries, others, today) {
  const steps = STEPS.map(months => {
    const date = after(d.start_date, months), s = { months, date, reached: today >= date, expected: r2(d.expected_monthly * months), change: null, no_data: false };
    if (!s.reached) return s;
    const rows = within(entries, d.metric, d.start_date, addDays(date, -1));
    // Sin facturas no se sabe: nunca se cuenta como «−100 %».
    return rows.length ? { ...s, change: r2(sum(rows) - d.baseline_monthly * months) } : { ...s, no_data: true };
  });
  const last = steps.filter(s => s.reached && !s.no_data).pop(), end = steps[STEPS.length - 1];
  return { steps, verdict: end.reached && !end.no_data ? verdictOf(end.change, end.expected) : null, hints: last ? hintsFor(d, entries, others, last.months) : [] };
}

/** Tu puntería, con 3 terminadas o más (sin contar las que no se pueden juzgar). */
function accuracy(list) {
  const ends = list.filter(d => d.status === 'done' && d.result?.verdict).map(d => ({ hit: d.result.verdict === 'hit', ...d.result.steps[STEPS.length - 1] }));
  if (ends.length < MIN_FOR_ACCURACY) return null;
  const r = ends.map(e => e.change / e.expected).sort((a, b) => a - b), mid = Math.floor(r.length / 2), median = r.length % 2 ? r[mid] : (r[mid - 1] + r[mid]) / 2;
  // «Sueles esperar un X % más (o menos) de lo que luego pasa»: lo esperado contra lo ocurrido.
  const pct = median > 0 ? Math.round((1 / median - 1) * 100) : null;
  return { total: ends.length, hits: ends.filter(e => e.hit).length, bias: pct === null || Math.abs(pct) < 5 ? null : pct > 100 ? { code: 'over_double' } : { code: pct > 0 ? 'over' : 'under', pct: Math.abs(pct) } };
}

/** Cuánto cambia la caja a los 90 días. Solo la diferencia: el saldo de `simulate` no cuenta todos los gastos. */
function cashDifference({ entries, license_id, legalForm, balance, base, kind, params, expected }) {
  if (balance == null) return null;
  const billing = expected ? [{ kind: 'price_change', pct: expected * 100 / base.monthly }] : [];
  const own = { hire: [{ kind: 'hire', amount: params.amount }], one_off_expense: [{ kind: 'one_off_expense', amount: params.amount }] }[kind] || [];
  const list = kind === 'recurring_expense' ? (expected > 0 ? [{ kind, amount: expected }] : []) : kind === 'extra_income' && expected > 0 ? [{ kind, amount: expected }] : [...own, ...billing];
  if (!list.length) return expected === 0 ? 0 : null;
  if (Sim.parse(list).error) return null;
  const out = Sim.run({ entries, balance, cushion: 0, legalForm, dismissed: F.dismissedSet(license_id), paidTaxes: F.paidTaxesSet(license_id), ref: base.ref, keyOf: clientKeys(entries), decisions: list });
  return out.error ? null : out.difference.at90;
}

/* ── Validación ── */
const bad = (field) => ({ status: 400, body: { error: 'invalid_input', field } });
const notFound = { status: 404, body: { error: 'not_found' } };
const isNum = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
const cleanLabel = (v) => { const s = typeof v === 'string' ? sanitizeFreeText(v) : ''; return s && s.length <= MAX_LABEL ? s : null; };
const isExpected = (v) => isNum(v, -1e7, 1e7);

/** Comprueba lo que llega y calcula la media y lo esperado. → { plan } o { error: respuesta } */
function plan(license, body, now) {
  const today = todayMadrid(now), entries = F.allEntries(license.id);
  if (typeof body.kind !== 'string' || !Object.hasOwn(KINDS, body.kind)) return { error: bad('kind') };
  const kind = body.kind, metric = KINDS[kind], start_date = body.start_date === undefined ? today : body.start_date;
  let params = {}, client = null;
  if (kind === 'price_change') { if (!isNum(body.pct, -100, 200) || !r2(body.pct)) return { error: bad('pct') }; params = { pct: r2(body.pct) }; }
  else if (kind === 'lose_client') {
    if (typeof body.client !== 'string' || !body.client.trim() || body.client.length > 200) return { error: bad('client') };
    const q = body.client.trim().toLowerCase();
    client = byClient(entries.filter(e => e.type === 'income'), clientKeys(entries)).find(c => c.key.toLowerCase() === q || c.name.toLowerCase() === q);
    if (!client) return { error: bad('client') };
    params = { client: client.key, name: client.name };
  } else { if (!isNum(body.amount, 0.01, 1e7)) return { error: bad('amount') }; params = { amount: r2(body.amount) }; }
  if (!isDate(start_date) || start_date < addDays(today, -BACK) || start_date > addDays(today, AHEAD)) return { error: bad('start_date') };
  if (body.expected_monthly !== undefined && !isExpected(body.expected_monthly)) return { error: bad('expected_monthly') };

  const base = baseline(entries, metric, start_date, today);
  if (base.monthly <= 0) return { error: { status: 409, body: { error: 'not_enough_data', metric, from: base.from, to: base.to } } };
  const own = kind === 'lose_client' ? byClient(base.rows, clientKeys(entries)).find(c => c.key === client.key)?.total || 0 : 0;
  const suggested = { price_change: r2(base.monthly * params.pct / 100), extra_income: params.amount, recurring_expense: params.amount, lose_client: r2(-own / 3) }[kind] ?? null; // contratar y un gasto puntual: lo pone el dueño
  const expected = body.expected_monthly === undefined ? suggested : r2(body.expected_monthly);
  return { plan: { kind, metric, params, start_date, base, entries, suggested, expected } };
}

/* ── Para las rutas ── */
/** El motor solo mira las cuentas que tienen la receta encendida: se enciende y se apaga sola. */
function syncEngine(license_id, now = new Date()) {
  const A = require('../db/automations'), on = DB.countTracking(license_id) > 0 || DB.toNotify(license_id, now).length > 0;
  if (on !== A.isOn(license_id, RECIPE)) A.save(license_id, RECIPE, { enabled: on, mode: 'ask', max_amount: null, params: {} }, now);
}
/** Guarda el resultado de las que ya han cumplido tres meses. */
function settle(license_id, now) {
  const today = todayMadrid(now), all = DB.list(license_id), due = all.filter(d => d.status === 'tracking' && today >= after(d.start_date, LAST));
  if (!due.length) return all;
  const entries = F.allEntries(license_id);
  for (const d of due) DB.finish(license_id, d.id, progress(d, entries, all, today), now);
  return DB.list(license_id);
}
const view = (d, entries, all, today) => {
  const { result, ...x } = d;
  return { ...x, end_date: after(d.start_date, LAST), started: d.start_date <= today, ...(result || progress(d, entries, all, today)) };
};
const one = (license_id, id, now) => view(DB.get(license_id, id), F.allEntries(license_id), DB.list(license_id), todayMadrid(now));

function list({ license, now = new Date() }) {
  const all = settle(license.id, now), today = todayMadrid(now), entries = F.allEntries(license.id);
  const billed = baseline(entries, 'billed', today, today), spent = baseline(entries, 'spent', today, today);
  return { status: 200, body: { decisions: all.map(d => view(d, entries, all, today)), accuracy: accuracy(all), today, ready: { billed: billed.monthly > 0, spent: spent.monthly > 0 },
    clients: byClient(billed.rows, clientKeys(entries)).filter(c => c.total > 0).map(c => ({ key: c.key, name: c.name, monthly: r2(c.total / 3) })) } };
}
function preview({ license, body = {}, now = new Date() }) {
  const { plan: p, error } = plan(license, body, now);
  if (error) return error;
  const profile = getCompanyProfile(license.id) || {};
  return { status: 200, body: { metric: p.metric, start_date: p.start_date, baseline_monthly: p.base.monthly, baseline_from: p.base.from, baseline_to: p.base.to, suggested_monthly: p.suggested, expected_monthly: p.expected,
    expected_total: p.expected === null ? null : r2(p.expected * LAST), notes: p.base.months < 3 ? [{ code: 'few_months', n: p.base.months }] : [],
    cash_90: p.expected === null ? null : cashDifference({ entries: p.entries, license_id: license.id, legalForm: profile.legal_form, balance: profile.cash_balance, base: p.base, kind: p.kind, params: p.params, expected: p.expected }) } };
}
function create({ license, body = {}, ip = null, now = new Date() }) {
  const { plan: p, error } = plan(license, body, now);
  if (error) return error;
  const label = cleanLabel(body.label);
  if (!label) return bad('label');
  if (p.expected === null) return bad('expected_monthly');
  if (DB.countTracking(license.id) >= MAX_TRACKING) return { status: 409, body: { error: 'too_many' } };
  const d = getDB().transaction(() => {
    const x = DB.create(license.id, { kind: p.kind, params: p.params, label, metric: p.metric, start_date: p.start_date, baseline_monthly: p.base.monthly, baseline_from: p.base.from, baseline_to: p.base.to, expected_monthly: p.expected }, now);
    syncEngine(license.id, now);
    return x;
  })();
  audit('DECISION_CREATED', { license_id: license.id, ip, detail: `id=${d.id} ${d.kind}` });
  return { status: 201, body: one(license.id, d.id, now) };
}
function update({ license, id, body = {}, now = new Date() }) {
  settle(license.id, now);
  const cur = DB.get(license.id, id);
  if (!cur) return notFound;
  if (cur.status !== 'tracking') return { status: 409, body: { error: 'finished' } };
  const label = body.label === undefined ? cur.label : cleanLabel(body.label);
  if (!label) return bad('label');
  if (body.expected_monthly !== undefined && !isExpected(body.expected_monthly)) return bad('expected_monthly');
  DB.update(license.id, id, { label, expected_monthly: body.expected_monthly === undefined ? cur.expected_monthly : r2(body.expected_monthly) });
  return { status: 200, body: one(license.id, id, now) };
}
function remove({ license, id, ip = null, now = new Date() }) {
  if (!DB.remove(license.id, id)) return notFound;
  syncEngine(license.id, now);
  audit('DECISION_DELETED', { license_id: license.id, ip, detail: `id=${id}` });
  return { status: 200, body: { success: true } };
}

/** Receta para services/automations: el email del resultado, una vez por decisión. */
const recipe = {
  hidden: true, notify: true, hours: [7, 19], params: {},
  find({ license, now }) {
    settle(license.id, now);
    syncEngine(license.id, now);
    return DB.toNotify(license.id, now).map(d => {
      const end = d.result.steps[STEPS.length - 1];
      return { key: String(d.id), tool: 'auto_decision_result', amount: null, args: {}, summary: { party: d.label, expected: end.expected, change: end.change, no_data: end.no_data, metric: d.metric } };
    });
  },
  check: () => null,
  simulate: () => ({ items: [], notes: [] })
};

module.exports = { KINDS, STEPS, baseline, progress, verdictOf, accuracy, cashDifference, clientKeys, list, preview, create, update, remove, settle, syncEngine, recipe };
