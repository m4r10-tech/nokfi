/**
 * services/goals/index.js — S22 «Ponle una meta»: cuánto quiere tener el dueño en el banco el último día de un mes.
 *   Dueño    overview, check, create, update, drop, act (hazlo), mark (hecho, no me interesa), finish (con sesión, routes/goals.js)
 *   Motor    weekly (receta goal_weekly: el email del lunes y el del final) y stepRecipe (goal_step: pide permiso para 3 pasos)
 * Sin una meta no hace nada. Nunca paga, aplaza un pago, toca impuestos, emite facturas ni cambia precios: solo reclama un
 * cobro o recuerda un presupuesto, y siempre con el sí del dueño. «Hoy» es el día de España. Todo acepta `now`.
 */
'use strict';

const DB = require('../../db/goals');
const AutoDB = require('../../db/automations');
const A = require('../../db/agents');
const F = require('../../db/finance');
const P = require('../../db/billing-plans');
const Coll = require('../collections');
const To = require('../agents/delivery');
const Plan = require('./plan');
const { getDB, getCompanyProfile, upsertCompanyProfile, audit } = require('../../db/database');
const { receivables, addDays, r2 } = require('../../utils/finance');
const { daysBetween } = require('../../utils/fiscalCalendar');
const { todayMadrid } = require('../invoicing/model');
// Se piden entre ellos: al usarlos.
const Recipes = () => require('../automations/recipes'), Deals = () => require('../invoicing/deals'), Quotes = () => require('../invoicing/quotes');

const WEEKLY = 'goal_weekly', STEP = 'goal_step';
const ASK_MAX = 3, ASK_DAYS = 7, HOUR = 8, MAX_REMINDERS = 2, REMIND_DAYS = 7, BALANCE_BEFORE = 3, WAIT_DAYS = 14, MAX_AMOUNT = 1e7;
const MESSAGE = {
  es: 'Te escribimos por si no lo viste o tienes alguna duda. Si te encaja, dínoslo y nos ponemos con ello.',
  en: 'We are writing in case you missed it or have any questions. If it suits you, let us know and we will get started.',
  fr: 'Nous vous écrivons au cas où vous ne l’auriez pas vu ou si vous avez des questions. S’il vous convient, dites-le-nous et nous nous y mettons.',
  de: 'wir melden uns, falls Sie es übersehen haben oder Fragen haben. Wenn es für Sie passt, sagen Sie uns Bescheid und wir legen los.',
  it: 'Le scriviamo nel caso non l’avesse visto o avesse qualche domanda. Se va bene, ce lo dica e iniziamo.',
  pl: 'piszemy na wypadek, gdyby oferta umknęła Państwa uwadze lub pojawiły się pytania. Jeśli odpowiada, prosimy o wiadomość, a zaczniemy pracę.'
};

const ok = (body, status = 200) => ({ status, body });
const fail = (status, error) => ({ status, body: { error } });
const bad = (field) => ({ status: 400, body: { error: 'invalid_input', field } });
const notFound = fail(404, 'not_found');
const isNum = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const utc = (s) => new Date(`${s.replace(' ', 'T')}Z`);
const hourMadrid = (now) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' }).format(now));
const keyOfStep = (goal_id, s) => `${goal_id}:${s.kind}:${s.ref}`;

/* ── Qué se puede hacer ahora ── */
/** S24: el email lo puso una IA y el dueño aún no lo ha dado por bueno: lo ve antes de decir que sí. */
const toConfirm = (yes) => (yes ? { unconfirmed_email: true } : {});
const doubtfulQuote = (license, q) => To.doubtful(license, 'quote', q, q.customer?.email);
/** Los cobros los lleva ya una automatización (la de la S21 o los recordatorios de siempre): aquí no se piden. */
const collecting = (license_id) => AutoDB.isOn(license_id, 'collect') || !!getCompanyProfile(license_id)?.auto_collections;

function claimsOf(license_id, entries, today) {
  const first = AutoDB.get(license_id, 'collect')?.params.days ?? Recipes().collect.params.days.def, sent = Coll.sentStages(license_id), last = Coll.lastSentDays(license_id);
  const handled = collecting(license_id), rules = A.getRules(license_id);
  const list = Coll.claimable(license_id).flatMap(e => {
    const stage = Recipes().collectStage(Coll.dueOf(e), today, first, sent[e.id] || 0, last[e.id]);
    return stage ? [{ ref: `${e.id}:${stage}`, entry_id: e.id, stage, amount: e.total, party: e.party_name, number: e.invoice_number, to: e.party_email, ...toConfirm(e.unconfirmed_email), handled }] : [];
  });
  const noEmail = receivables(entries, today).pending.filter(p => p.is_overdue && p.days_overdue >= first && p.days_overdue <= Coll.MAX_OVERDUE && !p.party_email && !A.isBlocked(rules, p));
  return [...list, ...noEmail.map(p => ({ ref: `${p.id}:email`, entry_id: p.id, need: 'email', amount: p.total, party: p.party_name, number: p.invoice_number }))];
}

/** Por qué no se le puede recordar ahora este presupuesto, o null. */
function noReminder(license_id, q, now, asking = Deals().approvals.pending(license_id, now)) {
  const today = todayMadrid(now), { EMAIL } = require('../invoicing/send');
  if (!q) return 'not_found';
  if (q.status !== 'open' || (q.valid_until && q.valid_until < today) || asking.some(a => a.summary.number === q.number)) return 'not_applicable';
  if (!q.sent_at || !EMAIL.test(q.customer?.email || '') || A.isBlocked(A.getRules(license_id), { party_name: q.customer.name, party_nif: q.customer.tax_id })) return 'not_applicable';
  const { n, last } = DB.quoteReminders(license_id, q.id), from = [q.sent_at, last].filter(Boolean).sort().pop();
  return n >= MAX_REMINDERS || daysBetween(todayMadrid(utc(from)), today) < REMIND_DAYS ? 'already_done' : null;
}
function quotesOf(license_id, now) {
  const asking = Deals().approvals.pending(license_id, now);
  return P.listQuotes(license_id).flatMap(q => {
    const of = (need, ref, o = {}) => [{ ref, need, id: q.id, number: q.number, party: q.customer?.name || '', total: q.total, base: q.base, irpf_rate: q.body.irpf_rate, until: q.valid_until, ...o }];
    if (q.status === 'open' && asking.some(a => a.summary.number === q.number)) return of('answer', `${q.id}:answer`);
    if (q.status === 'accepted') { // la señal ya facturada no cuenta otra vez
      const taken = Deals().depositTaken(license_id, q.id), base = r2(q.base - (taken ? taken.groups.reduce((s, g) => s + g.base, 0) : 0));
      return base > 0 ? of('invoice', `${q.id}:invoice`, { base, total: r2(q.total * base / q.base), until: null }) : [];
    }
    return noReminder(license_id, q, now, asking) ? [] : of(null, `${q.id}:${DB.quoteReminders(license_id, q.id).n + 1}`, { to: q.customer.email, ...toConfirm(doubtfulQuote({ id: license_id }, q)), message: MESSAGE[q.body.lang] || MESSAGE.es });
  });
}

/* ── El plan de ahora ── */
/** null si falta el saldo. */
function compute(license, target, now, rows = []) {
  const profile = getCompanyProfile(license.id) || {}, today = todayMadrid(now);
  if (profile.cash_balance == null) return null;
  const entries = F.allEntries(license.id), rules = A.getRules(license.id);
  const closed = new Map(rows.filter(s => ['done', 'skipped'].includes(s.status)).map(s => [`${s.kind}|${s.ref}`, { status: s.status, day: todayMadrid(utc(s.decided_at)) }]));
  const prepared = Plan.prepare({ entries, balance: profile.cash_balance, balance_date: profile.cash_balance_date, legalForm: profile.legal_form, dismissed: F.dismissedSet(license.id), paidTaxes: F.paidTaxesSet(license.id), today });
  return Plan.plan(prepared, { amount: target.amount, date: target.on_date, claims: claimsOf(license.id, entries, today), quotes: quotesOf(license.id, now), closed,
    keyOf: require('../decisions').clientKeys(entries), skip: (e) => A.isBlocked(rules, e) });
}
const STORED = ['claim', 'quote', 'cut'];
/** Calcula el plan y guarda sus pasos. Un paso que falló sin poder repetirse no se vuelve a proponer. */
function planOf(license, goal, now) {
  const failed = new Set(getDB().prepare("SELECT case_key FROM automation_runs WHERE license_id = ? AND recipe = ? AND status = 'failed'").all(license.id, STEP).map(r => r.case_key));
  const p = compute(license, goal, now, DB.steps(license.id, goal.id));
  if (!p) return null;
  p.steps = p.steps.filter(s => !failed.has(keyOfStep(goal.id, s)));
  const rows = new Map(DB.syncSteps(license.id, goal.id, p.steps.filter(s => STORED.includes(s.kind))).map(s => [`${s.kind}|${s.ref}`, s]));
  p.steps = p.steps.map(s => { const row = rows.get(`${s.kind}|${s.ref}`); return { ...s, ...(row ? { id: row.id, status: row.status } : {}), can_do: Plan.doable(s) }; });
  return p;
}

/* ── El final ── */
/** Desde el día siguiente a la fecha: se cierra con el saldo guardado, si es de esos días; a los 14 sin saldo, no se sabe. */
function settle(license, now) {
  const g = DB.active(license.id), today = todayMadrid(now);
  if (!g || today <= g.on_date) return;
  const p = getCompanyProfile(license.id) || {};
  if (p.cash_balance != null && p.cash_balance_date >= addDays(g.on_date, -BALANCE_BEFORE)) DB.close(license.id, g.id, p.cash_balance >= g.amount ? 'reached' : 'missed', { balance: p.cash_balance }, now);
  else if (today > addDays(g.on_date, WAIT_DAYS)) DB.close(license.id, g.id, 'unknown', { told: true }, now);
  else return;
  syncEngine(license.id, now);
}
/** El motor solo mira las cuentas con una meta en marcha o un resultado por contar: se enciende y se apaga solo. */
function syncEngine(license_id, now = new Date()) {
  const on = !!DB.active(license_id), want = { [WEEKLY]: on || DB.toTell(license_id, now).length > 0, [STEP]: on };
  for (const [id, enabled] of Object.entries(want)) if (enabled !== AutoDB.isOn(license_id, id)) AutoDB.save(license_id, id, { enabled, mode: 'ask', max_amount: null, params: {} }, now);
}

/* ── Cada semana ── */
/** Lunes de esta semana y su nombre ISO («2026-W53»: la semana es del año en que cae su jueves). */
function weekOf(today) {
  const monday = addDays(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7)), thursday = addDays(monday, 3);
  return { monday, id: `${thursday.slice(0, 4)}-W${String(Math.floor(daysBetween(`${thursday.slice(0, 4)}-01-01`, thursday) / 7) + 1).padStart(2, '0')}` };
}
/** El plan de esta semana, calculado y guardado una sola vez desde el lunes a las 8:00. null si aún no toca. */
function ensureWeek(license, goal, now) {
  const today = todayMadrid(now), w = weekOf(today), cur = DB.week(license.id, goal.id, w.id);
  if (cur) return cur;
  const made = utc(goal.created_at), day = todayMadrid(made);
  if (today >= goal.on_date || hourMadrid(now) < HOUR || !(day < w.monday || (day === w.monday && hourMadrid(made) < HOUR))) return null;
  const p = planOf(license, goal, now);
  if (!p) return null;
  DB.saveWeek(license.id, goal.id, w.id, { projection: p.projection, gap: p.gap }, p.steps.filter(s => s.can_do && ['open', 'asked'].includes(s.status)).slice(0, ASK_MAX).map(s => s.id));
  // Lo de la semana pasada que no se ha vuelto a elegir deja de esperar en Inicio.
  const asking = new Set(DB.steps(license.id, goal.id).filter(s => s.status === 'asked').map(s => s.id));
  for (const r of AutoDB.listPending(license.id, now)) if (r.recipe === STEP && !asking.has(r.args.step_id)) AutoDB.move(license.id, r.id, 'pending', 'gone', { now });
  return DB.week(license.id, goal.id, w.id);
}
const asked = (license, goal, now) => DB.steps(license.id, goal.id).filter(s => s.status === 'asked' && !blockedStep(license, goal, s, now));

const weekly = {
  hidden: true, notify: true, hours: [0, 24], params: {},
  find({ license, now }) {
    settle(license, now);
    syncEngine(license.id, now);
    if (hourMadrid(now) < HOUR) return [];
    const one = (key, summary) => [{ key, tool: 'auto_goal_weekly', amount: null, args: {}, summary }];
    const [told] = DB.toTell(license.id, now);
    if (told) return one(`result:${told.id}`, { type: 'result', status: told.status, amount: told.amount, balance: told.closed_balance, date: told.on_date });
    const g = DB.active(license.id);
    if (!g) return [];
    if (todayMadrid(now) > g.on_date) return one(`ask:${g.id}`, { type: 'ask', amount: g.amount, date: g.on_date });
    const w = ensureWeek(license, g, now);
    if (!w || w.projection === null) return [];
    return one(`week:${g.id}:${w.week}`, { type: 'week', amount: g.amount, date: g.on_date, projection: w.projection, before: DB.weekBefore(license.id, g.id, w.week)?.projection ?? null, waiting: asked(license, g, now).length });
  },
  check: () => null,
  simulate: () => ({ items: [], notes: [] })
};

/* ── Hacer un paso ── */
/** Vuelve a mirar un paso justo antes de hacerlo: null o por qué ya no. */
function blockedStep(license, goal, s, now) {
  if (goal?.status !== 'active' || !s) return 'not_found';
  if (!['open', 'asked'].includes(s.status)) return 'already_done';
  const [id, n] = s.ref.split(':').map(Number);
  if (!n || !['claim', 'quote'].includes(s.kind)) return 'not_applicable'; // lo hace el dueño
  if (s.kind === 'claim') return collecting(license.id) ? 'not_applicable' : Recipes().collect.check(license, { entry_id: id, stage: n });
  return noReminder(license.id, P.getQuote(license.id, id), now) || (DB.quoteReminders(license.id, id).n + 1 === n ? null : 'already_done');
}
function caseOf(license, goal, s) {
  const id = Number(s.ref.split(':')[0]), base = { key: keyOfStep(goal.id, s), ask: true, args: { goal_id: goal.id, step_id: s.id } };
  if (s.kind === 'claim') { const e = Coll.claimable(license.id).find(x => x.id === id); return { ...base, tool: 'auto_goal_claim', amount: e.total, summary: { party: e.party_name, number: e.invoice_number, total: e.total, to: e.party_email, ...toConfirm(e.unconfirmed_email) } }; }
  const q = P.getQuote(license.id, id);
  return { ...base, tool: 'auto_goal_quote', amount: q.total, summary: { party: q.customer?.name || '', number: q.number, total: q.total, to: q.customer.email, ...toConfirm(doubtfulQuote(license, q)), message: `«${MESSAGE[q.body.lang] || MESSAGE.es}»` } };
}
const stepRecipe = {
  hidden: true, quiet: true, hours: [0, 24], params: {}, // quiet: ya va en el email del lunes
  find({ license, now }) {
    settle(license, now);
    const g = DB.active(license.id);
    return g && todayMadrid(now) < g.on_date && ensureWeek(license, g, now) ? asked(license, g, now).map(s => caseOf(license, g, s)) : [];
  },
  check: (license, { goal_id, step_id }) => blockedStep(license, DB.get(license.id, goal_id), DB.step(license.id, goal_id, step_id), new Date()),
  async run(license, { goal_id, step_id }, { now, ip, seen }) {
    const s = DB.step(license.id, goal_id, step_id), [id, n] = s.ref.split(':').map(Number);
    let out;
    if (s.kind === 'claim') out = await Recipes().collect.run(license, { entry_id: id, stage: n }, { now, ip, seen });
    else {
      const q = P.getQuote(license.id, id), r = await Quotes().send({ license, id, ip, body: { message: MESSAGE[q.body.lang] || MESSAGE.es, link: !!Deals().openDeal(license, id, todayMadrid(now)) } });
      if (seen && r.status === 200) To.confirm(license, 'quote', q, r.body.to);
      out = r.status === 200 ? { ok: true } : { error: r.body.error, retry: ['send_rate_limited', 'email_unavailable', 'email_failed'].includes(r.body.error) };
    }
    if (out.ok) DB.setStep(license.id, s.id, ['open', 'asked'], 'done', now);
    return out;
  },
  onReject: (license, { step_id }) => DB.setStep(license.id, step_id, ['open', 'asked'], 'skipped', new Date()),
  simulate: () => ({ items: [], notes: [] })
};

/* ── Para las rutas ── */
const monthDate = (month, today) => (typeof month === 'string' ? Plan.months(today).find(m => m.month === month)?.date : null) || null;
/** Importe y mes → { target } o { out } con el error. */
function clean(body, today, cur = {}) {
  const amount = body.amount === undefined ? cur.amount : body.amount, on_date = body.month === undefined ? cur.on_date : monthDate(body.month, today);
  if (!isNum(amount, 1, MAX_AMOUNT)) return { out: bad('amount') };
  return on_date ? { target: { amount: r2(amount), on_date } } : { out: bad('month') };
}
const hasBalance = (license) => getCompanyProfile(license.id)?.cash_balance != null;

function overview({ license, now = new Date() }) {
  settle(license, now);
  const today = todayMadrid(now), p = getCompanyProfile(license.id) || {}, g = DB.active(license.id), last = g ? null : DB.lastClosed(license.id);
  const out = { today, months: Plan.months(today), balance: p.cash_balance == null ? null : { amount: p.cash_balance, date: p.cash_balance_date || null, age: p.cash_balance_date ? Math.max(0, daysBetween(p.cash_balance_date, today)) : null }, goal: null, plan: null,
    last: last && { id: last.id, amount: last.amount, on_date: last.on_date, status: last.status, closed_balance: last.closed_balance } };
  if (!g) return ok(out);
  const ended = today >= g.on_date;
  out.goal = { id: g.id, amount: g.amount, month: g.on_date.slice(0, 7), on_date: g.on_date, ended, last_week: ended ? null : DB.weekBefore(license.id, g.id, weekOf(today).id)?.projection ?? null };
  if (!ended) out.plan = planOf(license, g, now);
  return ok(out);
}
/** Lo que saldría, sin guardar nada. */
function check({ license, body = {}, now = new Date() }) {
  const c = clean(body, todayMadrid(now));
  if (c.out) return c.out;
  const g = DB.active(license.id), p = compute(license, c.target, now, g ? DB.steps(license.id, g.id) : []);
  return p ? ok(p) : fail(409, 'no_balance');
}
function create({ license, body = {}, ip = null, now = new Date() }) {
  settle(license, now);
  const c = clean(body, todayMadrid(now));
  if (c.out) return c.out;
  if (DB.active(license.id)) return fail(409, 'goal_active');
  if (!hasBalance(license)) return fail(409, 'no_balance');
  const g = DB.create(license.id, c.target, now);
  if (!g) return fail(409, 'goal_active');
  syncEngine(license.id, now);
  audit('GOAL_CREATED', { license_id: license.id, ip, detail: `id=${g.id}` });
  return ok(overview({ license, now }).body, 201);
}
/** → { g } o { out }: la meta, si es suya y sigue en marcha. */
function running(license, id, now) {
  settle(license, now);
  const g = DB.get(license.id, id);
  return !g ? { out: notFound } : g.status !== 'active' ? { out: fail(409, 'goal_closed') } : { g };
}
function update({ license, id, body = {}, ip = null, now = new Date() }) {
  const { g, out } = running(license, id, now), today = todayMadrid(now);
  if (out) return out;
  if (today >= g.on_date) return fail(409, 'goal_ended');
  const c = clean(body, today, g);
  if (c.out) return c.out;
  DB.update(license.id, id, c.target);
  audit('GOAL_CHANGED', { license_id: license.id, ip, detail: `id=${id}` });
  return overview({ license, now });
}
function drop({ license, id, ip = null, now = new Date() }) {
  const { out } = running(license, id, now);
  if (out) return out;
  DB.close(license.id, id, 'dropped', { told: true }, now);
  syncEngine(license.id, now);
  audit('GOAL_DROPPED', { license_id: license.id, ip, detail: `id=${id}` });
  return overview({ license, now });
}
/** «¿Cuánto tienes en el banco?»: guarda el saldo, como en la Previsión, y dice si ha llegado. */
function finish({ license, id, body = {}, ip = null, now = new Date() }) {
  if (!isNum(body.balance, -1e9, 1e9)) return bad('balance');
  const g = DB.get(license.id, id), today = todayMadrid(now), balance = r2(body.balance);
  if (!g) return notFound;
  if (g.status !== 'active') return fail(409, 'goal_closed');
  if (today < g.on_date) return fail(409, 'goal_not_ended');
  const done = getDB().transaction(() => {
    if (!DB.close(license.id, id, balance >= g.amount ? 'reached' : 'missed', { balance, told: true }, now)) return false;
    upsertCompanyProfile(license.id, { cash_balance: balance, cash_balance_date: today });
    return true;
  })();
  if (!done) return fail(409, 'goal_closed');
  syncEngine(license.id, now);
  audit('GOAL_CLOSED', { license_id: license.id, ip, detail: `id=${id}` });
  return overview({ license, now });
}

const HTTP = { email_failed: 502, email_unavailable: 503, send_rate_limited: 429 };
/** El permiso de este paso que ya espera en Inicio, o null. */
const waitingRun = (license_id, goal_id, s) => AutoDB.listPending(license_id).find(r => r.recipe === STEP && r.case_key === keyOfStep(goal_id, s)) || null;
/** «Hazlo»: es el sí del dueño. Si el paso ya esperaba en Inicio, es ese mismo permiso; si no, se crea y se aprueba. */
async function act({ license, id, stepId, ip = null, now = new Date() }) {
  const { g, out } = running(license, id, now);
  if (out) return out;
  const s = DB.step(license.id, id, stepId);
  if (!s) return notFound;
  if (blockedStep(license, g, s, now)) return fail(409, 'step_closed');
  const run = waitingRun(license.id, id, s) || AutoDB.openRun(license.id, STEP, caseOf(license, g, s), 'pending', now, new Date(now.getTime() + ASK_DAYS * 86400000));
  if (!run) return fail(409, 'step_closed'); // se está haciendo ahora mismo
  const r = await require('../approvals').decide(license, 'automation', run.id, true, { ip });
  if (r.status !== 200) return fail(409, 'step_closed');
  if (!r.body.executed) { const e = r.body.error?.error; return HTTP[e] ? fail(HTTP[e], e) : fail(409, 'step_closed'); }
  return overview({ license, now });
}
/** «Hecho» (solo lo que hace el dueño) y «No me interesa». */
async function mark({ license, id, stepId, status, ip = null, now = new Date() }) {
  const { out } = running(license, id, now);
  if (out) return out;
  const s = DB.step(license.id, id, stepId);
  if (!s) return notFound;
  if (status === 'done' && s.kind !== 'cut') return fail(409, 'not_yours');
  const run = waitingRun(license.id, id, s);
  if (run) await require('../approvals').decide(license, 'automation', run.id, false, { ip }); // su «no» ya lo apunta
  else if (!DB.setStep(license.id, stepId, ['open', 'asked'], status, now)) return fail(409, 'step_closed');
  return overview({ license, now });
}

module.exports = { MESSAGE, overview, check, create, update, drop, finish, act, mark, settle, syncEngine, weekOf, weekly, stepRecipe };
