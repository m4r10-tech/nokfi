/**
 * services/automations/index.js — S21: motor de las automatizaciones.
 * Cada 5 minutos mira las que están encendidas. Un caso nuevo se hace solo (modo «hazlo solo»
 * y por debajo del tope), espera el sí del dueño (modo «pregúntame») o es un aviso para él.
 * Antes de hacer nada se vuelve a comprobar el caso con los datos de ese momento.
 */
'use strict';

const DB = require('../../db/automations');
const A = require('../../db/agents');
const { getLicenseById, getCompanyProfile, audit } = require('../../db/database');
const recipes = require('./recipes');
const Quota = require('../emailQuota');
const { dayOf } = require('../../db/emails');

const { collectStage: _c, claimCase: _k, sendCase: _s, WINDOW, ...RECIPES } = recipes;
const EVERY_MS = 5 * 60 * 1000;
const MAX_PER_RUN = 25;
const APPROVAL_DAYS = 7;
const MAX_ATTEMPTS = 5;
const has = (id) => typeof id === 'string' && Object.hasOwn(RECIPES, id);
// Las facturas que se repiten usan este motor, pero se llevan desde Facturas: no salen en el catálogo.
const VISIBLE = Object.keys(RECIPES).filter(id => !RECIPES[id].hidden);
const inCatalog = (id) => VISIBLE.includes(id);

/** Valida lo que llega de la pantalla. → { config } o { error } */
function cleanConfig(id, raw, cur) {
  const R = RECIPES[id], params = {};
  for (const [k, p] of Object.entries(R.params)) {
    const v = raw.params?.[k] === undefined ? (cur?.params?.[k] ?? p.def) : raw.params[k];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < p.min || v > p.max || (k !== 'threshold' && !Number.isInteger(v))) return { error: `params.${k}` };
    params[k] = Math.round(v * 100) / 100;
  }
  const mode = raw.mode ?? cur?.mode ?? 'ask';
  if (!['ask', 'auto'].includes(mode)) return { error: 'mode' };
  const max = raw.max_amount === undefined ? (cur?.max_amount ?? null) : raw.max_amount;
  if (max !== null && (typeof max !== 'number' || !Number.isFinite(max) || max <= 0 || max > 1e7)) return { error: 'max_amount' };
  const enabled = raw.enabled ?? cur?.enabled ?? false;
  if (typeof enabled !== 'boolean') return { error: 'enabled' };
  return { config: { enabled, mode, max_amount: max, params } };
}

/** S24: a un email que puso una IA y el dueño no ha dado por bueno no se envía nada sin preguntar, tampoco en «hazlo solo». */
const needsYes = (row, c) => !!c.summary?.unconfirmed_email || (typeof c.ask === 'boolean' ? c.ask : row.mode !== 'auto' || (row.max_amount !== null && (c.amount || 0) > row.max_amount));

/** S24: esperaba el sí solo por ese email, y el dueño ya lo ha dado por bueno en otro sitio (la ficha, otro envío): se hace. */
function cleared(license, recipe, key, now) {
  const p = DB.listPending(license.id, now).find(x => x.recipe === recipe && x.case_key === key && x.summary.unconfirmed_email);
  return p && DB.move(license.id, p.id, 'pending', 'running', { now, decided: true }) ? p : null;
}

/** S24: ¿escribe a otras personas y ahora no caben más emails? Se queda como está y se vuelve a mirar en la pasada siguiente. */
const mails = (R, license, args) => (typeof R.mails === 'function' ? R.mails(license, args) : !!R.mails);
const waitingRoom = new Map(); // cuenta → día en que algo ha tenido que esperar por el tope del día
function noRoom(R, license, args) {
  const why = mails(R, license, args) && Quota.why(license.id);
  if (why && why !== 'hour') waitingRoom.set(license.id, dayOf());
  return !!why;
}

/** Hace un caso que ya está en 'running'. */
async function execute(license, run, { now = new Date(), ip = null, backTo = null, seen = false } = {}) {
  const R = RECIPES[run.recipe];
  let out;
  try {
    const why = R.check(license, run.args);
    if (why) { DB.move(license.id, run.id, 'running', 'gone', { now, result: { error: why } }); return { error: why }; }
    out = await require('../events').as({ source: 'automation' }, () => R.run(license, run.args, { now, ip, seen }));
  } catch (e) { console.error('[AUTOMATIONS]', run.recipe, e.message); out = { error: 'internal_error' }; }
  if (out.ok) DB.move(license.id, run.id, 'running', 'done', { now, result: { ok: true, ...(out.result || {}) } });
  else if (backTo && (out.retry || R.fallbackAsk)) DB.move(license.id, run.id, 'running', backTo, { now, result: { error: out.error, field: out.field } }); // que el dueño pueda arreglarlo y volver a pulsar
  else {
    const again = out.retry && run.attempts + 1 < MAX_ATTEMPTS;
    DB.move(license.id, run.id, 'running', 'failed', { now, result: { error: out.error }, attempt: true, next: again ? new Date(now.getTime() + EVERY_MS * 2 ** (run.attempts + 1)) : null });
  }
  return out;
}

/** Una receta de una cuenta. */
async function runOne(license, row, now = new Date()) {
  const R = RECIPES[row.recipe];
  DB.touch(license.id, row.recipe, now);
  // Lo que esperaba el sí y ya no hace falta (se cobró, se envió a mano…) desaparece de Inicio.
  for (const p of DB.listPending(license.id, now).filter(x => x.recipe === row.recipe)) if (R.check(license, p.args)) DB.move(license.id, p.id, 'pending', 'gone', { now });
  const h = now.getUTCHours();
  if (h < R.hours[0] || h >= R.hours[1]) return { done: 0, asked: 0 };
  let done = 0, asked = 0, lastAsk = null;
  for (const r of DB.listRetry(license.id, row.recipe, now)) if (!noRoom(R, license, r.args) && DB.move(license.id, r.id, 'failed', 'running', { now, decided: true }) && (await execute(license, r, { now })).ok) done++;
  const cases = R.find({ license, params: row.params, now, enabledAt: row.enabled_at });
  if (R.notify) {
    const fresh = cases.map(c => DB.openRun(license.id, row.recipe, c, 'running', now)).filter(Boolean);
    if (fresh.length) done += await notifyOwner(license, row, fresh, now);
    return { done, asked };
  }
  for (const c of cases) {
    if (done + asked >= MAX_PER_RUN) break;
    if (needsYes(row, c)) {
      const run = DB.openRun(license.id, row.recipe, c, 'pending', now, new Date(now.getTime() + APPROVAL_DAYS * 86400000));
      if (run) { asked++; lastAsk = run; }
    } else if (!noRoom(R, license, c.args)) {
      const orAsk = R.fallbackAsk && !mails(R, license, c.args); // S24: si solo falta el email y no sale, se reintenta como los demás
      const run = DB.openRun(license.id, row.recipe, c, 'running', now, orAsk ? new Date(now.getTime() + APPROVAL_DAYS * 86400000) : null) || cleared(license, row.recipe, c.key, now);
      if (!run) continue;
      if ((await execute(license, run, { now, backTo: orAsk ? 'pending' : null })).ok) done++;
      else if (DB.getRun(license.id, run.id).status === 'pending') { asked++; lastAsk = run; } // no ha podido sola: se lo dice al dueño
    }
  }
  // Un solo email aunque haya varias: enseña una y dice cuántas más esperan en Inicio.
  if (lastAsk && !R.quiet) await require('../approvals').notify(license, 'automation', lastAsk.id);
  return { done, asked };
}

/** Avisos para el dueño: un email con todo lo nuevo. */
async function notifyOwner(license, row, runs, now) {
  const { sendNoticeEmail } = require('../../utils/ownerEmails');
  let error = null;
  try {
    const r = await sendNoticeEmail({ to: license.email, lang: getCompanyProfile(license.id)?.lang || 'es', kind: row.recipe, items: runs.map(r2 => r2.summary), days: row.params.days });
    if (r?.skipped) error = 'email_unavailable';
  } catch (e) { console.error('[AUTOMATIONS] aviso:', e.message); error = 'email_failed'; }
  // Si no sale, el caso se queda como «gone» y se vuelve a proponer en la pasada siguiente.
  for (const r of runs) DB.move(license.id, r.id, 'running', error ? 'gone' : 'done', { now, result: error ? { error } : { ok: true } });
  if (error) emailDown.add(license.id); else emailDown.delete(license.id);
  return error ? 0 : runs.length;
}
const emailDown = new Set();

/** ¿Funciona? Qué le falta a una automatización encendida, o null. */
function issueOf(license, row, now = new Date()) {
  if (!row?.enabled) return null;
  // Recién encendida cuenta desde ahora, no desde la última pasada de antes de apagarla.
  const since = [row.last_run_at, row.enabled_at].filter(Boolean).sort().pop();
  if (since && now.getTime() - Date.parse(`${since.replace(' ', 'T')}Z`) > 2 * 3600000) return { code: 'not_running' };
  if (RECIPES[row.recipe].notify && emailDown.has(license.id)) return { code: 'email_failed' };
  if (RECIPES[row.recipe].mails && waitingRoom.get(license.id) === dayOf() && Quota.why(license.id)) return { code: 'email_limit' };
  const f = DB.lastFailed(license.id, row.recipe, now);
  if (f && ['email_failed', 'email_unavailable', 'send_rate_limited', 'interrupted', 'internal_error'].includes(f.result?.error)) return { code: f.result.error === 'interrupted' ? 'interrupted' : 'email_failed' };
  return RECIPES[row.recipe].issue?.({ license, now }) || null;
}

/** Si una automatización deja de servir por algo del dueño, se le dice por email una vez al mes. */
async function warn(license, row, now) {
  const issue = issueOf(license, row, now);
  if (!issue || !['no_balance', 'balance_old'].includes(issue.code)) return;
  if (now.getUTCHours() < 7 || (row.warned_at && now.getTime() - Date.parse(`${row.warned_at.replace(' ', 'T')}Z`) < 30 * 86400000)) return;
  DB.setWarned(license.id, row.recipe, now);
  try { await require('../../utils/ownerEmails').sendNoticeEmail({ to: license.email, lang: getCompanyProfile(license.id)?.lang || 'es', kind: 'balance_old', items: [], days: issue.n }); } catch (e) { console.error('[AUTOMATIONS] aviso:', e.message); }
}

let running = false;
async function runAll(now = new Date()) {
  if (running) return null; // una pasada larga no se pisa con la siguiente
  running = true;
  const total = { done: 0, asked: 0 };
  try {
    DB.sweep(now);
    require('../files').sweep();
    try { await require('../away').tick(now); } catch (e) { console.error('[AWAY]', e.message); } // S22: modo vacaciones
    for (const row of DB.listEnabled()) {
      if (!has(row.recipe)) continue;
      const license = getLicenseById(row.license_id);
      if (!license || license.status !== 'active') continue;
      try {
        const r = await runOne(license, row, now); total.done += r.done; total.asked += r.asked;
        await warn(license, DB.get(license.id, row.recipe), now);
      } catch (e) { console.error('[AUTOMATIONS]', row.recipe, e.message); }
    }
  } finally { running = false; }
  if (total.done || total.asked) console.log(`[AUTOMATIONS] ${total.done} hechas, ${total.asked} esperan el sí`);
  return total;
}
function startScheduler() {
  if (process.env.NODE_ENV === 'test') return;
  const tick = () => { runAll().catch(e => console.error('[AUTOMATIONS]', e.message)); };
  setTimeout(tick, 2 * 60 * 1000).unref();
  setInterval(tick, EVERY_MS).unref();
}

/* ── Para la pantalla ── */
const view = (license, id, stats, now) => {
  const row = DB.get(license.id, id), R = RECIPES[id], s = stats[id] || {};
  return { recipe: id, notify: !!R.notify, limits: R.params, enabled: !!row?.enabled, mode: row?.mode || 'ask', max_amount: row?.max_amount ?? null,
    params: { ...Object.fromEntries(Object.entries(R.params).map(([k, p]) => [k, p.def])), ...(row?.params || {}) },
    enabled_at: row?.enabled_at || null, last_run_at: row?.last_run_at || null, done_30d: s.done || 0, pending: DB.listPending(license.id, now).filter(r => r.recipe === id).length, issue: issueOf(license, row, now) };
};
function list(license, now = new Date()) {
  const stats = DB.stats(license.id, now);
  return { automations: VISIBLE.map(id => view(license, id, stats, now)),
    history: DB.listRuns(license.id, 50).map(({ args: _a, case_key: _k, attempts: _n, ...r }) => r), approval_emails: A.getApprovalEmails(license.id) };
}
/** El ensayo: el último mes y lo que haría ahora mismo si se enciende. */
function preview(license, id, raw, now = new Date()) {
  const { config, error } = cleanConfig(id, raw, DB.get(license.id, id));
  if (error) return { error };
  const sim = RECIPES[id].simulate({ license, params: config.params, now });
  const today = now.toISOString().slice(0, 10);
  const current = RECIPES[id].find({ license, params: config.params, now, enabledAt: now.toISOString().slice(0, 19).replace('T', ' ') });
  const sum = (l) => Math.round(l.reduce((s, x) => s + (x.total ?? x.amount ?? 0), 0) * 100) / 100;
  return { days: WINDOW, count: sim.items.length, total: sum([...new Map(sim.items.map(x => [`${x.party}|${x.number}|${x.total}`, x])).values()]), // cada factura cuenta una vez
     items: sim.items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 100), notes: sim.notes,
    now: RECIPES[id].notify ? null : { date: today, count: current.length, total: sum(current), ask: current.filter(c => needsYes(config, c)).length } };
}
function save(license, id, raw, ip, now = new Date()) {
  const { config, error } = cleanConfig(id, raw, DB.get(license.id, id));
  if (error) return { error };
  DB.save(license.id, id, config, now);
  audit('AUTOMATION_SAVED', { license_id: license.id, ip, detail: `${id} ${config.enabled ? 'on' : 'off'} ${config.mode}` });
  return view(license, id, DB.stats(license.id, now), now);
}
/** Para Inicio. */
function summary(license, now = new Date()) {
  const rows = Object.keys(RECIPES).map(id => DB.get(license.id, id)).filter(r => r?.enabled);
  // El tope de emails del día (S24) no pide nada al dueño: se dice en Automatizaciones.
  return { on: rows.filter(r => inCatalog(r.recipe)).length, issues: rows.map(r => ({ recipe: r.recipe, ...issueOf(license, r, now) })).filter(x => x.code && x.code !== 'email_limit') };
}

/* ── Permisos (services/approvals.js) ── */
const toApproval = (r) => ({ id: r.id, kind: 'automation', agent: 'Nokfi', tool: r.tool, amount: r.amount, summary: r.summary, livemode: true, created_at: r.created_at, decided_at: r.decided_at, expires_at: r.expires_at,
  status: r.status === 'done' || r.status === 'failed' || r.status === 'running' ? 'approved' : r.status === 'gone' ? 'expired' : r.status, executed_at: r.status === 'done' ? r.done_at : null, error: r.status === 'failed' ? r.result : null });
const approvals = {
  get: (license_id, id) => { const r = DB.getRun(license_id, id); return r && r.expires_at ? toApproval(r) : null; },
  pending: (license_id) => DB.listPending(license_id).map(toApproval),
  async decide(license, id, approve, { ip, delegate = false }) {
    const gone = { status: 404, body: { error: 'not_found', message: 'Ya no está pendiente.' } };
    const run = DB.listPending(license.id).find(r => r.id === id);
    if (!run || !DB.move(license.id, id, 'pending', approve ? 'running' : 'rejected', { decided: true })) return gone;
    audit('AUTOMATION_DECIDED', { license_id: license.id, ip, detail: `id=${id} ${approve ? 'approved' : 'rejected'}` });
    if (!approve) RECIPES[run.recipe].onReject?.(license, run.args);
    if (!approve) return { status: 200, body: { ...approvals.get(license.id, id), executed: false, error: null } };
    const out = await execute(license, run, { ip, backTo: 'pending', seen: !delegate && !!run.summary.unconfirmed_email });
    return { status: 200, body: { ...approvals.get(license.id, id), status: 'approved', executed: !!out.ok, result: out.result || null, error: out.ok ? null : { error: out.error, field: out.field } } };
  }
};

module.exports = { RECIPES, has, inCatalog, runAll, runOne, startScheduler, list, preview, save, summary, issueOf, approvals };
