/**
 * services/away.js — S22 «Modo vacaciones»: el dueño se va unos días y el negocio sigue. Sin ausencia, no hace nada.
 *   Dueño        status, check, create, update, end, cancel, resend (con sesión, routes/away.js)
 *   Persona      linkView, linkAnswer: acepta o dice que no puede (con su enlace)
 *   Permisos     route (a quién va cada petición), forLink y decide (lo que hace con el enlace de /app/aprobar)
 *   Motor        tick: empezar, terminar, reintentar emails y la línea del día
 * Una persona ajena a la cuenta decide cosas del dueño: ALLOWED es la lista de lo PERMITIDO (una acción nueva
 * no entra sola) y se mira al mandar el email y otra vez al decidir, con el importe de ese momento.
 * «Hoy» es el día de España. Todo acepta `now` para poder probarlo.
 */
'use strict';

const DB = require('../db/away');
const A = require('../db/agents');
const AutoDB = require('../db/automations');
const F = require('../db/finance');
const D = require('../db/invoicing');
const P = require('../db/billing-plans');
const C = require('./agents/context');
const M = require('./invoicing/model');
const Coll = require('./collections');
const Mail = require('../utils/awayEmails');
const Quota = require('./emailQuota');
const { getDB, getLicenseById, getCompanyProfile, audit } = require('../db/database');
const { forecast, isCollected } = require('../utils/finance');
const { deadlinesFor, daysBetween } = require('../utils/fiscalCalendar');
const { sanitizeFreeText } = require('../utils/sanitize');

const { r2, addDays, todayMadrid } = M;
const { sql } = DB;
const Appr = () => require('./approvals'), Auto = () => require('./automations'); // se piden entre ellos

const ALLOWED = {
  automation: ['auto_collect', 'auto_send_invoice', 'auto_issue', 'auto_issue_send'],
  agent: ['issue_invoice', 'add_ledger_entries', 'mark_entry_paid']
};
const RECIPES = ['collect', 'send_invoice', 'quarter_send'];
const MAX_DAYS = 60, MAX_AHEAD = 120, MAX_CAP = 1e7, MAX_NAME = 60; // 120 + 60 = lo que alcanza la previsión de caja
const DAILY_HOUR = 18, MAX_INVITES = 12, RETRY_DAYS = 3, SHOW_LAST_DAYS = 30, BALANCE_OLD = 30, BACKOFF_MS = 30 * 60000;

const ok = (body, status = 200) => ({ status, body });
const bad = (field) => ({ status: 400, body: { error: 'invalid_input', field } });
const fail = (status, error) => ({ status, body: { error } });
const notFound = fail(404, 'not_found');
const badLink = { status: 404, body: { error: 'away_link_invalid', message: 'Este enlace ya no sirve.' } };
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/* ── Fechas ── */
const real = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
const utc = (s) => new Date(`${s.replace(' ', 'T')}Z`);
const endOfDay = (iso) => require('./invoicing/deals').endOfDay(iso); // último segundo de ese día en España, en UTC
const startOfDay = (iso) => sql(new Date(utc(endOfDay(addDays(iso, -1))).getTime() + 1000));
const hourMadrid = (now) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' }).format(now));
const daysOf = (p) => daysBetween(p.starts_on, p.ends_on) + 1;
/** Desde cuándo cuenta: el primer día, o el momento en que la preparó si fue ese mismo día. */
const since = (p) => { const s = startOfDay(p.starts_on); return p.created_at > s ? p.created_at : s; };
const nextSecond = (now) => sql(new Date(now.getTime() + 1000));

/* ── Automatizaciones durante la ausencia ── */
const configOf = (license_id, id) => { const r = AutoDB.get(license_id, id); return r ? { enabled: r.enabled, mode: r.mode, max_amount: r.max_amount, params: r.params } : { enabled: false, mode: 'ask', max_amount: null, params: {} }; };
const differs = (a, b) => a.enabled !== b.enabled || (b.enabled && (a.mode !== b.mode || (b.mode === 'auto' && a.max_amount !== b.max_amount)));
const wanted = (license_id, changes) => Object.fromEntries(RECIPES.map(id => { const { enabled, mode, max_amount } = changes[id]?.set || configOf(license_id, id); return [id, { enabled, mode, max_amount }]; }));

/** Empieza: pone las automatizaciones como se pidió y guarda cómo estaban. Una sola vez. */
function start(license, p, now) {
  return getDB().transaction(() => {
    if (!DB.begin(license.id, p.id)) return DB.get(license.id, p.id);
    const changes = {};
    for (const [id, { set }] of Object.entries(p.changes)) {
      const was = configOf(license.id, id);
      if (!differs(was, set) || Auto().save(license, id, set, null, now).error) continue;
      changes[id] = { set, was, put: configOf(license.id, id) };
    }
    DB.saveChanges(license.id, p.id, changes);
    audit('AWAY_STARTED', { license_id: license.id, detail: `id=${p.id}` });
    return DB.get(license.id, p.id);
  })();
}
/** Termina o se cancela: vuelve solo lo que cambió la ausencia y el dueño no ha tocado. Corta los enlaces. Una sola vez. */
function finish(license, p, status, now) {
  return getDB().transaction(() => {
    const day = endOfDay(p.ends_on), at = sql(now);
    if (!DB.close(license.id, p.id, status, at < day ? at : day)) return false;
    const { changes } = DB.get(license.id, p.id);
    for (const [id, c] of Object.entries(changes)) {
      if (!c.put) continue; // no llegó a empezar
      c.end = JSON.stringify(configOf(license.id, id)) === JSON.stringify(c.put) ? 'restored' : 'kept';
      if (c.end !== 'restored') continue;
      const open = AutoDB.listPending(license.id, now).filter(r => r.recipe === id);
      Auto().save(license, id, c.was, null, now);
      for (const r of open) AutoDB.move(license.id, r.id, 'gone', 'pending', { now }); // apagarla no borra lo que te esperaba
    }
    DB.saveChanges(license.id, p.id, changes);
    audit(status === 'done' ? 'AWAY_ENDED' : 'AWAY_CANCELLED', { license_id: license.id, detail: `id=${p.id}` });
    return true;
  })();
}
/** La ausencia que está en marcha ahora mismo, o null. Si ya toca empezar y el motor no ha pasado, empieza aquí. */
function current(license, now = new Date()) {
  let p = DB.open(license.id);
  if (!p) return null;
  const today = todayMadrid(now);
  if (today < p.starts_on || today > p.ends_on) return null;
  if (p.status === 'planned') p = start(license, p, now);
  return p.status === 'active' ? p : null;
}

/* ── Qué puede decidir la persona ── */
const ready = (p) => !!(p.confirmed_at && !p.declined_at && p.delegate_email && p.cap > 0);
/** Lo que supone de verdad aprobarla ahora: el apunte puede haber cambiado desde que se pidió, y el recargo del cliente no va en lo que pide un agente. */
function amountOf(license_id, a) {
  if (typeof a.amount !== 'number' || !Number.isFinite(a.amount)) return null;
  if (a.tool === 'auto_collect') { const id = AutoDB.getRun(license_id, a.id)?.args.entry_id; return Coll.claimable(license_id).find(e => e.id === id)?.total ?? a.amount; }
  const args = a.kind === 'agent' && a.status === 'pending' ? A.approvalArgs(license_id, a.id) : null;
  if (args && a.tool === 'mark_entry_paid') return F.getEntry(license_id, Number(args.ledger_entry_id))?.total ?? a.amount;
  if (args?.customer_id && a.tool === 'issue_invoice' && args.equivalence_surcharge === undefined && D.getCustomer(license_id, Number(args.customer_id))?.equivalence_surcharge) {
    const l = M.normalizeLines(args.lines, { surcharge: true });
    return (l.lines && M.computeTotals(l.lines, 0, { asked: args.taxes }).total) ?? a.amount;
  }
  return a.amount;
}
function mayDecide(p, a) {
  if (!ready(p) || !a.livemode || !Object.hasOwn(ALLOWED, a.kind) || !ALLOWED[a.kind].includes(a.tool)) return false;
  if (a.summary?.other_iban || a.summary?.send_to || a.summary?.unconfirmed_email) return false; // S23: una factura con otra cuenta, o que además se envía, solo la decide el dueño. S24: y a un email que puso una IA
  const amount = amountOf(p.license_id, a);
  return amount !== null && r2(Math.abs(amount)) <= p.cap;
}
const SEES = ['type', 'party', 'customer', 'number', 'invoice_number', 'concept', 'to', 'items', 'count', 'total', 'total_with_vat', 'paid_at', 'notes'];
/** Lo justo: qué se pide, a quién, cuánto y hasta cuándo (como tarde, el último día de la ausencia). Ni ids, ni NIF, ni mensajes internos. */
function viewOf(p, a) {
  const amount = r2(amountOf(p.license_id, a)), summary = Object.fromEntries(SEES.filter(k => a.summary?.[k] !== undefined).map(k => [k, a.summary[k]]));
  for (const k of ['total', 'total_with_vat']) if (typeof summary[k] === 'number' && amount !== r2(a.amount)) summary[k] = amount;
  return { kind: a.kind, agent: a.agent, tool: a.tool, amount, summary, livemode: true, status: a.status, created_at: a.created_at, decided_at: a.decided_at, expires_at: [a.expires_at, endOfDay(p.ends_on)].sort()[0],
    executed_at: a.executed_at, error: a.error ? { error: a.error.error } : null, away: { owner: p.owner_name, until: p.ends_on } };
}

/** Su enlace: null si ya no puede decidir esto (fuera de fechas, tope, acción, cancelada…). */
function forLink(license, link, now = new Date()) {
  const p = DB.get(license.id, link.away_id), today = todayMadrid(now);
  if (p?.status !== 'active' || today < p.starts_on || today > p.ends_on) return null;
  const a = Appr().get(license.id, link.kind, link.ref_id);
  return a && mayDecide(p, a) ? { period: p, approval: a, view: viewOf(p, a) } : null;
}
async function decide(license, { period: p, approval: a }, approve) {
  const out = await Appr().decide(license, a.kind, a.id, approve, { ip: null, delegate: true }); // sin IP: es de un tercero
  if (out.status !== 200) return out;
  const b = out.body;
  DB.addDecision(p, a, approve, b.executed, new Date());
  audit('AWAY_DECIDED', { license_id: license.id, detail: `id=${p.id} ${a.kind}=${a.id} ${approve ? 'approved' : 'rejected'}` });
  return ok({ status: b.status, executed: !!b.executed, executed_at: b.executed_at || null, decided_at: b.decided_at || null, error: b.error ? { error: b.error.error } : null,
    ...(b.result && typeof b.result.sent === 'boolean' ? { result: { number: b.result.number, sent: b.result.sent, ...(b.result.wait ? { wait: true } : {}) } } : {}) });
}

/* ── A quién va cada petición (services/approvals.js) ── */
const langOf = (license_id) => getCompanyProfile(license_id)?.lang || 'es';
const queue = new Map(), failedAt = new Map();
/** De una en una por cuenta: dos peticiones a la vez no mandan lo mismo dos veces. */
function inOrder(license_id, fn) {
  const job = (queue.get(license_id) || Promise.resolve()).then(fn);
  const tail = job.catch(() => {}).then(() => { if (queue.get(license_id) === tail) queue.delete(license_id); });
  queue.set(license_id, tail);
  return job;
}
/** Le manda todo lo que puede decidir y aún no tiene, dentro del tope diario de emails. */
async function deliver(license, id) {
  for (const a of Appr().listPending(license.id).reverse()) {
    const p = current(license); // mientras sale un email puede haberse cancelado
    if (!p || p.id !== id || !ready(p)) return;
    if (a.created_at < since(p) || !mayDecide(p, a) || DB.linked(p.id, a)) continue;
    if (A.approvalLinksToday(license.id) >= Appr().MAX_EMAILS_DAY) return; // lo que no cabe, en la línea del día
    const token = A.createApprovalLink(license.id, a.kind, a.id, a.expires_at, p.id);
    let error = null;
    try { if ((await require('../utils/ownerEmails').sendApprovalEmail({ to: p.delegate_email, lang: langOf(license.id), approval: viewOf(p, a), token }))?.skipped) error = 'email_unavailable'; } catch (e) { error = e.message; }
    if (error) { DB.unlink(p.id, token); failedAt.set(license.id, Date.now()); console.error('[AWAY] email:', error); return; }
    failedAt.delete(license.id);
  }
}
/** null = como siempre, al dueño · true = le ha llegado a la persona · false = espera a la línea del día. Nunca lanza. */
function route(license, kind, id) {
  let p = null;
  try { p = current(license); } catch (e) { console.error('[AWAY]', e.message); }
  if (!p || !ready(p)) return null;
  return inOrder(license.id, async () => {
    await deliver(license, p.id);
    const a = Appr().get(license.id, kind, id), q = current(license);
    if (!a || !q || !ready(q)) return null;
    if (!mayDecide(q, a)) return false;
    return DB.linked(q.id, a) ? true : null;
  }).catch(e => { console.error('[AWAY]', e.message); return null; });
}

/* ── Qué ha pasado ── */
const partyOf = (a) => a?.summary?.party || a?.summary?.customer || (a?.kind === 'deal' ? a.agent : '') || '';
const itemOf = (a) => ({ kind: a.kind, tool: a.tool, amount: typeof a.amount === 'number' ? a.amount : null, party: partyOf(a), number: a.summary?.number || a.summary?.invoice_number || '', expires_at: a.expires_at });
/** Lo hecho en la cuenta en [from, to). `days` (la línea del día): los cobros, por cuándo se apuntaron; si no, por su fecha. */
function statsOf(license_id, from, to, { daily = false, range = null } = {}) {
  const db = getDB(), one = (q, ...x) => db.prepare(q).get(...x), W = '>= ? AND', entries = F.allEntries(license_id);
  const issued = one(`SELECT COUNT(*) n, COALESCE(SUM(total), 0) total FROM invoices WHERE license_id = ? AND livemode = 1 AND status = 'issued' AND kind NOT LIKE 'R%' AND created_at ${W} created_at < ?`, license_id, from, to);
  const claims = db.prepare(`SELECT deadline_key k FROM reminders_sent WHERE license_id = ? AND deadline_key LIKE 'collect-%' AND sent_at ${W} sent_at < ?`).all(license_id, from, to);
  const claimedIds = new Set(claims.map(c => Number(c.k.slice(8)))), first = todayMadrid(utc(from));
  const paid = entries.filter(e => isCollected(e) && (daily ? String(e.paid_at).slice(0, 10) >= first && e.updated_at >= from && e.updated_at < to : String(e.paid_at).slice(0, 10) >= range[0] && String(e.paid_at).slice(0, 10) <= range[1]));
  const net = (l) => r2(l.reduce((s, e) => s + e.total + (e.rectified_total || 0), 0));
  return {
    issued: { n: issued.n, total: r2(issued.total) }, claimed: { n: claims.length, total: net(entries.filter(e => claimedIds.has(e.id))) }, collected: { n: paid.length, total: net(paid) },
    sent: one(`SELECT COUNT(DISTINCT e.invoice_id) n FROM invoice_events e JOIN invoices i ON i.id = e.invoice_id WHERE e.license_id = ? AND i.livemode = 1 AND e.type = 'emailed' AND e.created_at ${W} e.created_at < ?`, license_id, from, to).n,
    quarter: one(`SELECT COUNT(*) n FROM quarter_sends WHERE license_id = ? AND created_at ${W} created_at < ?`, license_id, from, to).n,
    quotes: one(`SELECT COUNT(*) n FROM quote_deals WHERE license_id = ? AND accepted_at ${W} accepted_at < ?`, license_id, from, to).n,
    agents: one(`SELECT COUNT(*) n FROM agent_actions WHERE license_id = ? AND livemode = 1 AND receipt_json LIKE '%"verdict":"done"%' AND receipt_json NOT LIKE '%"tool":"issue_invoice"%' AND created_at ${W} created_at < ?`, license_id, from, to).n
  };
}
const decisionsOf = (p) => DB.listDecisions(p.license_id, p.id).map(d => { const a = Appr().get(p.license_id, d.kind, d.ref_id); return { approve: d.approve, done: d.done, decided_at: d.decided_at, ...(a ? itemOf(a) : { kind: d.kind, tool: '', amount: null, party: '', number: '' }) }; });
/** Lo que espera al dueño y cuánto tiene la persona por decidir. Lo que ella aprobó y no se pudo hacer vuelve al dueño. */
function waitingOf(license, p) {
  const tried = new Set(p ? DB.listDecisions(license.id, p.id).map(d => `${d.kind}:${d.ref_id}`) : []);
  const pending = Appr().listPending(license.id).filter(a => a.livemode);
  const hers = (a) => p?.status === 'active' && mayDecide(p, a) && DB.linked(p.id, a) && !tried.has(`${a.kind}:${a.id}`);
  return { you: pending.filter(a => !hers(a)).map(itemOf), them: pending.filter(hers).length };
}
const rangeOf = (p, now) => { const from = since(p), to = p.ended_at ? sql(new Date(utc(p.ended_at).getTime() + 1000)) : nextSecond(now); return { from, to, range: [p.starts_on, p.ended_at ? todayMadrid(utc(p.ended_at)) : todayMadrid(now)] }; };
const totalsOf = (p, now) => { const { from, to, range } = rangeOf(p, now); return statsOf(p.license_id, from, to, { range }); };

/* ── «Antes de irte» y el ensayo ── */
function checks(license, d, now, p = null) {
  const today = todayMadrid(now), { starts_on: a, ends_on: b } = d, inside = (x) => !!x && x >= a && x <= b, out = [];
  const add = (code, data = {}) => out.push({ code, ...data });
  const ctx = C.load(license, true, today), sum = (l, k = 'total') => r2(l.reduce((s, x) => s + x[k], 0));
  if (!process.env.RESEND_API_KEY || Auto().summary(license, now).issues.some(i => i.code === 'email_failed') || (p?.delegate_email && !p.invited_at && p.invite_tries > 0)) add('email_down');
  if (p?.delegate_name && p.declined_at) add('delegate_declined', { name: p.delegate_name });
  else if (p?.delegate_name && !p.confirmed_at) add('delegate_pending', { name: p.delegate_name });
  const years = [...new Set([a, b].map(x => Number(x.slice(0, 4))))];
  for (const t of years.flatMap(y => deadlinesFor(y, ctx.profile.legal_form || undefined)).filter(t => inside(t.date))) add('tax_due', { date: t.date, kind: t.kind, period: t.period, conditional: t.conditional });
  const bills = ctx.entries.filter(e => e.type === 'expense' && !e.paid && e.total > 0 && inside(Coll.dueOf(e)));
  if (bills.length) add('bills_due', { n: bills.length, total: sum(bills) });
  if (ctx.profile.cash_balance == null) add('no_balance');
  else {
    const threshold = C.cushionOf(ctx), fc = forecast({ entries: ctx.entries, balance: ctx.profile.cash_balance, days: daysBetween(today, b), threshold, legalForm: ctx.profile.legal_form, refDate: today, dismissed: ctx.dismissed, paidTaxes: ctx.paidTaxes });
    const days = fc.series.filter(x => inside(x.date)), low = days.find(x => x.balance < threshold), min = days.reduce((m, x) => (x.balance < m.balance ? x : m), days[0]);
    if (low) add('cash_low', { date: low.date, threshold: r2(threshold), min: min.balance, min_date: min.date });
    const age = ctx.profile.cash_balance_date ? daysBetween(ctx.profile.cash_balance_date, today) : 0;
    if (age > BALANCE_OLD) add('balance_old', { n: age });
  }
  const waiting = waitingOf(license, p).you.length;
  if (waiting) add('approvals_waiting', { n: waiting });
  const recs = P.listRecurring(license.id).filter(r => r.active).flatMap(r => {
    const dates = []; let x = r.next_date;
    while (x <= b && (!r.end_date || x <= r.end_date)) { if (x >= a) dates.push(x); x = require('./invoicing/recurring').addMonths(x, r.every_months, r.day); }
    return dates.map(() => ({ total: r.total, ask: !r.auto }));
  });
  if (recs.length) add('recurring_due', { n: recs.length, total: sum(recs), ask: recs.filter(r => r.ask).length });
  const quotes = P.listQuotes(license.id).filter(q => q.status === 'open' && inside(q.valid_until));
  if (quotes.length) add('quotes_expiring', { n: quotes.length, total: sum(quotes) });
  if (!wanted(license.id, d.changes).collect.enabled && !ctx.profile.auto_collections) {
    const late = Coll.claimable(license.id).filter(e => Coll.dueOf(e) <= b);
    if (late.length) add('collect_off', { n: late.length, total: sum(late) });
  }
  return out;
}
/** Los últimos 30 días con esta configuración: cuánto habría hecho sola, qué decidiría la persona y qué te esperaría. */
function rehearse(license, d, now) {
  return Object.entries(wanted(license.id, d.changes)).map(([recipe, c]) => {
    if (!c.enabled) return { recipe, enabled: false };
    const r = Auto().preview(license, recipe, c, now);
    if (recipe === 'quarter_send') return { recipe, enabled: true, notes: r.notes };
    const asks = r.items.filter(x => c.mode !== 'auto' || (c.max_amount !== null && x.total > c.max_amount)), them = d.cap ? asks.filter(x => x.total <= d.cap).length : 0;
    return { recipe, enabled: true, count: r.count, total: r.total, alone: r.count - asks.length, them, you: asks.length - them, notes: r.notes.filter(n => n.code === 'no_email') };
  });
}

/* ── Lo que rellena el dueño ── */
const text = (v) => (typeof v === 'string' ? sanitizeFreeText(v) : null);
/** → { data } o { out }. `cur` = la ausencia que se cambia; `draft` = a medio rellenar (solo interesa el tope de la persona). */
function clean(license, body, now, { cur = null, draft = false } = {}) {
  const today = todayMadrid(now), pick = (k, d) => (body[k] === undefined ? cur?.[k] ?? d : body[k]);
  const d = { starts_on: pick('starts_on'), ends_on: pick('ends_on'), owner_name: cur?.owner_name || '', delegate_name: cur?.delegate_name || '', delegate_email: cur?.delegate_email || '', cap: cur?.cap ?? null, changes: { ...(cur?.changes || {}) } };
  if (!real(d.starts_on) || d.starts_on < today || d.starts_on > addDays(today, MAX_AHEAD)) return { out: bad('starts_on') };
  if (!real(d.ends_on) || d.ends_on < d.starts_on || daysOf(d) > MAX_DAYS) return { out: bad('ends_on') };
  if (body.owner_name !== undefined) { d.owner_name = text(body.owner_name); if (d.owner_name === null || d.owner_name.length > MAX_NAME) return { out: bad('owner_name') }; }
  if (body.delegate === null) Object.assign(d, { delegate_name: '', delegate_email: '', cap: null });
  else if (body.delegate !== undefined) {
    if (!isObj(body.delegate)) return { out: bad('delegate') };
    const { name, email, cap } = body.delegate;
    if (!draft) {
      d.delegate_name = text(name);
      if (!d.delegate_name || d.delegate_name.length > MAX_NAME) return { out: bad('delegate.name') };
      d.delegate_email = typeof email === 'string' ? email.trim().toLowerCase() : '';
      if (d.delegate_email.length > 160 || !require('./invoicing/send').EMAIL.test(d.delegate_email) || d.delegate_email === String(license.email).toLowerCase()) return { out: bad('delegate.email') };
    }
    if (typeof cap !== 'number' || !Number.isFinite(cap) || r2(cap) <= 0 || cap > MAX_CAP) return { out: bad('delegate.cap') };
    d.cap = r2(cap);
  }
  if (!draft && d.delegate_name && !d.owner_name) return { out: bad('owner_name') };
  if (body.automations !== undefined) {
    if (!isObj(body.automations)) return { out: bad('automations') };
    for (const [id, raw] of Object.entries(body.automations)) {
      if (!RECIPES.includes(id) || !isObj(raw)) return { out: bad('automations') };
      const was = configOf(license.id, id), set = { enabled: raw.enabled ?? was.enabled, mode: raw.mode ?? was.mode, max_amount: raw.max_amount === undefined ? was.max_amount : raw.max_amount };
      const { error } = Auto().preview(license, id, set, now);
      if (error) return { out: bad(`automations.${id}.${error}`) };
      if (set.max_amount !== null) set.max_amount = r2(set.max_amount);
      // Solo se guarda lo que cambia: lo demás ni se mira al empezar ni al volver.
      if (differs(was, set)) d.changes[id] = { set }; else delete d.changes[id];
    }
  }
  return { data: d };
}

/* ── El dueño ── */
const stateOf = (p) => (p.declined_at ? 'declined' : p.confirmed_at ? 'accepted' : 'pending');
function periodView(license, p, now) {
  const today = todayMadrid(now), started = p.status !== 'planned';
  return {
    id: p.id, status: p.status, starts_on: p.starts_on, ends_on: p.ends_on, days: daysOf(p), day: p.status === 'active' ? Math.min(daysBetween(p.starts_on, today) + 1, daysOf(p)) : null, owner_name: p.owner_name, ended_at: p.ended_at,
    delegate: p.delegate_name ? { name: p.delegate_name, email: p.delegate_email, cap: p.cap, state: stateOf(p), invited: !!p.invited_at } : null,
    automations: wanted(license.id, p.status === 'planned' ? p.changes : {}), changes: Object.entries(p.changes).map(([recipe, c]) => ({ recipe, end: c.end || null })),
    stats: started ? totalsOf(p, now) : null, decisions: started ? decisionsOf(p) : [], waiting: p.status === 'done' ? null : waitingOf(license, p),
    ...(p.status === 'planned' ? { checks: checks(license, p, now, p), rehearsal: rehearse(license, p, now) } : {})
  };
}
function status({ license, now = new Date() }) {
  current(license, now); // si ya toca, que la pantalla lo enseñe en marcha
  const p = DB.open(license.id), last = p ? null : DB.last(license.id, sql(new Date(now.getTime() - SHOW_LAST_DAYS * 86400000))), profile = getCompanyProfile(license.id) || {};
  return ok({ today: todayMadrid(now), limits: { days: MAX_DAYS, ahead: MAX_AHEAD }, period: p && periodView(license, p, now), last: last && periodView(license, last, now),
    automations: wanted(license.id, {}), auto_collections: !!profile.auto_collections, owner_name: profile.company_name || '' });
}
function check({ license, body = {}, now = new Date() }) {
  const { data, out } = clean(license, body, now, { draft: true });
  return out || ok({ checks: checks(license, data, now), rehearsal: rehearse(license, data, now) });
}

/** El email que le pide que acepte. Cada envío lleva un enlace nuevo y anula el anterior. → null o el error */
async function invite(license, p, now) {
  if (!Quota.allowSend(license.id)) return 'send_rate_limited';
  const token = DB.newToken(license.id, p.id);
  let error = null;
  try { if ((await Mail.sendInvite({ to: p.delegate_email, lang: langOf(license.id), owner: p.owner_name, name: p.delegate_name, from: p.starts_on, until: p.ends_on, cap: p.cap, token }))?.skipped) error = 'email_unavailable'; } catch (e) { console.error('[AWAY] email:', e.message); error = 'email_failed'; }
  if (!error) Quota.countSend(license.id);
  DB.invited(license.id, p.id, token, !error, now);
  return error;
}
const needsInvite = (p) => !!p && ['planned', 'active'].includes(p.status) && !!p.delegate_email && !p.confirmed_at && !p.declined_at;
async function saved(license, now, code) {
  current(license, now);
  const p = DB.open(license.id);
  const error = needsInvite(p) && !p.invited_at ? await invite(license, p, now) : null;
  return ok({ ...status({ license, now }).body, invite_error: error }, code);
}
async function create({ license, body = {}, ip = null, now = new Date() }) {
  const { data, out } = clean(license, body, now);
  if (out) return out;
  const old = DB.open(license.id);
  if (old && todayMadrid(now) > old.ends_on) { finish(license, old, 'done', now); await summary(license, DB.get(license.id, old.id), now); }
  const p = DB.create(license.id, data, now);
  if (!p) return fail(409, 'away_exists');
  audit('AWAY_PLANNED', { license_id: license.id, ip, detail: `id=${p.id}` });
  return saved(license, now, 201);
}
async function update({ license, id, body = {}, ip = null, now = new Date() }) {
  current(license, now);
  const p = DB.get(license.id, id);
  if (!p) return notFound;
  if (p.status !== 'planned') return fail(409, 'away_started');
  const { data, out } = clean(license, body, now, { cur: p });
  if (out) return out;
  // Otra persona tiene que aceptar de nuevo. Al decir que no se borra su email, así que volver a escribirlo también cuenta.
  if (!DB.update(license.id, id, data, data.delegate_email !== p.delegate_email || (!data.delegate_name && !!p.delegate_name))) return fail(409, 'away_started');
  audit('AWAY_CHANGED', { license_id: license.id, ip, detail: `id=${id}` });
  return saved(license, now, 200);
}
async function end({ license, id, now = new Date() }) {
  const p = DB.get(license.id, id);
  if (!p) return notFound;
  if (p.status !== 'active' || !finish(license, p, 'done', now)) return fail(409, 'away_not_active');
  await summary(license, DB.get(license.id, id), now);
  return status({ license, now });
}
function cancel({ license, id, now = new Date() }) {
  const p = DB.get(license.id, id);
  if (!p) return notFound;
  return finish(license, p, 'cancelled', now) ? status({ license, now }) : fail(409, 'away_closed');
}
async function resend({ license, id, now = new Date() }) {
  const p = DB.get(license.id, id);
  if (!p) return notFound;
  if (!needsInvite(p)) return fail(409, 'away_no_invite');
  const error = await invite(license, p, now);
  return error ? fail(error === 'send_rate_limited' ? 429 : error === 'email_unavailable' ? 503 : 502, error) : status({ license, now });
}

/* ── La persona, con su enlace ── */
function byToken(token, now) {
  const p = DB.byToken(token), license = p && getLicenseById(p.license_id);
  return license?.status === 'active' && todayMadrid(now) <= p.ends_on ? { p, license } : null;
}
const publicView = (p) => ({ owner: p.owner_name, name: p.delegate_name, starts_on: p.starts_on, ends_on: p.ends_on, cap: p.cap, state: stateOf(p) });
function linkView({ body = {}, now = new Date() }) {
  const x = byToken(body.token, now);
  return x ? ok(publicView(x.p)) : badLink;
}
async function linkAnswer({ body = {}, now = new Date() }) {
  if (typeof body.accept !== 'boolean') return bad('accept');
  const x = byToken(body.token, now);
  if (!x) return badLink;
  const { p, license } = x;
  if (body.accept) {
    if (p.declined_at) return fail(409, 'already_declined');
    if (DB.confirm(license.id, p.id, now)) {
      audit('AWAY_DELEGATE_ACCEPTED', { license_id: license.id, detail: `id=${p.id}` });
      const cur = current(license, now);
      if (cur) await inOrder(license.id, () => deliver(license, cur.id)).catch(e => console.error('[AWAY]', e.message)); // lo pedido desde que empezó
    }
  } else if (DB.decline(license.id, p.id, now)) { // también si había aceptado: sus enlaces dejan de valer
    audit('AWAY_DELEGATE_DECLINED', { license_id: license.id, detail: `id=${p.id}` });
    await tellDecline(license, DB.get(license.id, p.id), now);
  }
  return ok(publicView(DB.get(license.id, p.id)));
}

/* ── Emails al dueño: cada uno, una vez. Si no sale, se reintenta en la pasada siguiente ── */
async function once(license, p, column, now, send) {
  if (!DB.claim(license.id, p.id, column, p[column], sql(now))) return false;
  try { if (!(await send())?.skipped) return true; } catch (e) { console.error('[AWAY] email:', e.message); }
  DB.claim(license.id, p.id, column, sql(now), p[column]);
  return false;
}
const tellDecline = (license, p, now) => once(license, p, 'decline_notified_at', now, () => Mail.sendDeclined({ to: license.email, lang: langOf(license.id), name: p.delegate_name, planned: p.status === 'planned', waiting: waitingOf(license, p).you.length }));
const summary = (license, p, now) => once(license, p, 'summary_sent_at', now, () => Mail.sendSummary({ to: license.email, lang: langOf(license.id), from: p.starts_on, until: rangeOf(p, now).range[1], name: p.delegate_name, stats: totalsOf(p, now), decisions: decisionsOf(p), waiting: waitingOf(license, null).you, changes: Object.entries(p.changes).filter(([, c]) => c.end).map(([recipe, c]) => ({ recipe, end: c.end })) }));
/** «Día 3 de 14: …», desde las 18:00. Cuenta lo ocurrido desde la línea anterior, así no se pierde lo de anoche. */
async function daily(license, p, now) {
  const today = todayMadrid(now), from = p.last_daily || since(p);
  if (hourMadrid(now) < DAILY_HOUR || todayMadrid(utc(from)) > today) return false;
  if (p.last_daily ? todayMadrid(utc(p.last_daily)) >= today : todayMadrid(utc(from)) === today && hourMadrid(utc(from)) >= DAILY_HOUR) return false; // ya salió, o la preparó esta misma tarde
  return once(license, p, 'last_daily', now, () => Mail.sendDaily({ to: license.email, lang: langOf(license.id), day: daysBetween(p.starts_on, today) + 1, days: daysOf(p), name: p.delegate_name, state: p.delegate_name ? stateOf(p) : null,
    stats: statsOf(license.id, from, sql(now), { daily: true }), decisions: decisionsOf(p).filter(d => d.decided_at >= from && d.decided_at < sql(now)), waiting: waitingOf(license, p), issues: Auto().summary(license, now).issues.length }));
}

/** Cada pasada del motor. Sin ausencias, una consulta y nada más. */
async function tick(now = new Date()) {
  for (const { id, license_id } of DB.listDue(sql(new Date(now.getTime() - RETRY_DAYS * 86400000)))) {
    try {
      const license = getLicenseById(license_id), live = license.status === 'active', today = todayMadrid(now);
      let p = DB.get(license_id, id);
      if (['planned', 'active'].includes(p.status) && today > p.ends_on) { finish(license, p, 'done', now); p = DB.get(license_id, id); }
      if (!live) continue;
      if (p.status === 'done') { if (!p.summary_sent_at) await summary(license, p, now); continue; }
      if (p.declined_at && !p.decline_notified_at) await tellDecline(license, p, now);
      if (needsInvite(p) && !p.invited_at && p.invite_tries < MAX_INVITES) await invite(license, p, now);
      if (!(p = current(license, now))) continue;
      if (ready(p) && Date.now() - (failedAt.get(license_id) || 0) > BACKOFF_MS) await inOrder(license_id, () => deliver(license, id));
      if ((p = current(license, now))) await daily(license, p, now);
    } catch (e) { console.error('[AWAY]', license_id, e.message); }
  }
}

module.exports = { ALLOWED, RECIPES, MAX_DAYS, MAX_AHEAD, current, mayDecide, route, forLink, decide, status, check, create, update, end, cancel, resend, linkView, linkAnswer, tick, statsOf };
