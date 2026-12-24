/**
 * services/events.js — S23: quién ha hecho cada cosa, qué se apunta de cada aviso y cómo se lee.
 *
 *   as(who, fn)     lo que pase dentro de `fn` lo ha hecho `who`: { source: 'agent' | 'automation' | 'customer', key_id? }.
 *                   Sin decir nada, el dueño en la web. Se conserva en lo asíncrono (AsyncLocalStorage).
 *   together(fn)    los avisos que salgan dentro de `fn` (una transacción) esperan a que acabe bien; si lanza, no sale ninguno.
 *   refOf           lo único de un aviso que entra en la lista (event_log): números internos y claves públicas.
 *   feed            GET /api/v1/events. whats_new (services/agents/news.js) usa las mismas piezas.
 *
 * Al leer, cada aviso se completa con los datos de AHORA: si el cliente ha cambiado de nombre sale el nuevo, y si algo se borró, no queda rastro.
 */
'use strict';

const { AsyncLocalStorage } = require('async_hooks');
const E = require('../db/events');
const Page = require('../utils/page');
const { EVENT_TYPES } = require('../db/webhooks');
const { isRealDate } = require('../db/finance');
const { todayMadrid } = require('./invoicing/model');

/* ── Quién ── */
const OWNER = { source: 'owner' };
const actor = new AsyncLocalStorage();
const as = (who, fn) => actor.run(who, fn);
const current = () => actor.getStore() || OWNER;

/* ── Juntos, cuando se haya guardado ── */
let waiting = null;
function together(fn) {
  if (waiting) return fn(); // ya hay uno por fuera: salen con él
  const mine = waiting = [];
  let out;
  try { out = fn(); } finally { waiting = null; }
  for (const send of mine) send();
  return out;
}
/** Lo hace ahora o, dentro de together(), al acabar. → true si espera. */
function afterSave(send) {
  if (!waiting) { send(); return false; }
  waiting.push(send);
  return true;
}

/* ── Lo que se apunta ── */
const MAX_IDS = 100;
const id = (v) => (Number.isSafeInteger(v) && v > 0 ? v : undefined);
const like = (re) => (v) => (typeof v === 'string' && re.test(v) ? v : undefined);
// Los nombres de los campos que pueden cambiar en un apunte o en un cliente.
const CHANGED = ['type', 'party_name', 'party_nif', 'party_email', 'invoice_number', 'invoice_date', 'due_date', 'concept', 'category', 'base', 'vat_rate', 'vat_amount', 'irpf_rate', 'irpf_amount', 'total', 'paid', 'paid_at', 'vat_period',
  'name', 'tax_id', 'email', 'address', 'postal_code', 'city', 'province', 'country', 'equivalence_surcharge'];
const OK = {
  invoice_id: id, quote_id: id, customer_id: id, approval_id: id, analysis_id: id,
  ledger_entry_ids: (v) => (Array.isArray(v) && v.length && v.every(id) ? v.slice(0, MAX_IDS) : undefined), count: id,
  job_id: like(/^job_[0-9a-f]{24}$/), key: like(/^\d{4}(-[0-9A-Z]{1,5}){1,4}$/), date: like(/^\d{4}-\d{2}-\d{2}$/),
  threshold: (v) => (v === 80 || v === 100 ? v : undefined), changed: (v) => (Array.isArray(v) ? v.filter(x => CHANGED.includes(x)) : undefined)
};
/** Tipo de aviso → de dónde sale cada número. Lo que no esté aquí no se guarda. */
const entry = (d) => ({ ledger_entry_ids: [d.ledger_entry_id], count: 1 }), entries = (d) => ({ ledger_entry_ids: d.ledger_entry_ids, count: d.ledger_entry_ids?.length });
const invoice = (d) => ({ invoice_id: d.id }), invoiceId = (d) => ({ invoice_id: d.invoice_id }), quote = (d) => ({ quote_id: d.quote_id, invoice_id: d.invoice_id });
const customer = (d) => ({ customer_id: d.customer_id, changed: d.changed }), approval = (d) => ({ approval_id: d.approval_id }), job = (d) => ({ job_id: d.job_id });
const REF = {
  'analysis.completed': (d) => ({ analysis_id: d.id }), 'job.completed': job, 'job.failed': job, 'quota.threshold': (d) => ({ threshold: d.threshold }), 'fiscal.deadline': (d) => ({ key: d.key, date: d.date }),
  'invoice.issued': invoice, 'invoice.cancelled': invoice, 'invoice.rejected': invoice, 'invoice.accepted': invoice, 'invoice.paid': invoice, 'invoice.unpaid': invoice,
  'verifactu.accepted': invoiceId, 'verifactu.rejected': invoiceId,
  'cash.low': () => ({}), 'invoice.overdue': entry, 'leak.detected': (d) => (d.ledger_entry_id ? entry(d) : {}), 'agent.entry_added': entries, 'agent.approval_requested': approval, 'agent.approval_decided': approval,
  'invoice.sent': invoiceId, 'invoice.reminder_sent': (d) => ({ ...entry(d), invoice_id: d.invoice_id }),
  'quote.created': quote, 'quote.sent': quote, 'quote.viewed': quote, 'quote.proposal': quote, 'quote.accepted': quote, 'quote.declined': quote, 'quote.withdrawn': quote, 'quote.deposit_paid': quote, 'quote.invoiced': quote,
  'ledger.entries_created': entries, 'ledger.entry_updated': (d) => ({ ...entry(d), changed: d.changed }), 'ledger.entry_deleted': entry,
  'customer.created': customer, 'customer.updated': customer, 'customer.deleted': customer
};
function refOf(type, data) {
  const raw = Object.hasOwn(REF, type) ? REF[type](data || {}) : {};
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, OK[k](v)]).filter(([, v]) => v !== undefined));
}
function record(license_id, event, who) {
  E.insertEvent({ license_id, event_id: event.id, type: event.type, livemode: event.livemode, source: who?.source || null, key_id: who?.key_id || null, ref: refOf(event.type, event.data), created_at: event.created_at });
}

/** El nombre del agente: el de su perfil o, si no tiene, el de su clave. */
function agentName(key_id) {
  const r = key_id ? require('../db/database').getDB().prepare('SELECT k.name, p.name AS agent FROM api_keys k LEFT JOIN agent_profiles p ON p.key_id = k.id WHERE k.id = ?').get(key_id) : null;
  return r?.agent || r?.name || '';
}

/* ── Leer ── */
const D = () => require('../db/invoicing');
const invoiceNow = (l, live, v) => { const i = D().getInvoice(l, v); return i && i.livemode === live ? { type: 'invoice', id: i.id, number: i.number, customer: i.customer?.name || '', total: i.total, status: i.status, paid: i.paid } : null; };
const quoteNow = (l, live, v) => { const q = live && require('../db/billing-plans').getQuote(l, v); return q ? { type: 'quote', id: q.id, number: q.number, customer: q.customer?.name || '', total: q.total, status: q.status } : null; };
const customerNow = (l, live, v) => { const c = live && D().getCustomer(l, v); return c ? { type: 'customer', id: c.id, name: c.name } : null; };
function entriesNow(l, live, { ledger_entry_ids: ids, count }) {
  const F = require('../db/finance'), found = [];
  for (const v of live ? ids : []) { const e = F.getEntry(l, v); if (e) found.push({ id: e.id, name: e.party_name || e.party_nif, total: e.total, paid: e.paid }); if (found.length === 5) break; }
  return found.length ? { type: 'ledger_entries', count, entries: found } : null;
}
function approvalNow(l, live, v) {
  const a = require('../db/agents').getApproval(l, v), done = a && (a.executed_at || a.status === 'used');
  return a && a.livemode === live ? { type: 'approval', id: a.id, tool: a.tool, status: done ? 'done' : a.status } : null;
}
const jobNow = (l, live, v) => { const j = require('./jobs').getJob(l, v, live); return j && { type: 'job', id: j.id, kind: j.kind, status: j.status }; };
const analysisNow = (l, live, v) => { const a = live && require('../db/database').getAnalysis(l, v); return a ? { type: 'analysis', id: a.id, kind: a.kind, title: a.title } : null; };

/** De qué va el aviso. Los que no son de nada en concreto (la caja, la cuota, un plazo) no tienen objeto. */
function objectOf(l, { type, livemode: live, ref: r }) {
  const [family] = type.split('.');
  if (family === 'quote' && r.quote_id) return quoteNow(l, live, r.quote_id);
  if (r.invoice_id) return invoiceNow(l, live, r.invoice_id);
  if (r.ledger_entry_ids) return entriesNow(l, live, r);
  if (r.customer_id) return customerNow(l, live, r.customer_id);
  if (r.approval_id) return approvalNow(l, live, r.approval_id);
  if (r.job_id) return jobNow(l, live, r.job_id);
  if (r.analysis_id) return analysisNow(l, live, r.analysis_id);
  return undefined;
}

/** Filas de la lista → lo que se responde. `key_id`, quien pregunta. */
function complete(license_id, rows, key_id) {
  const names = new Map(), nameOf = (k) => { if (!names.has(k)) names.set(k, agentName(k)); return names.get(k); };
  return rows.map(e => {
    const object = objectOf(license_id, e);
    return { id: e.event_id, type: e.type, created_at: e.created_at, livemode: e.livemode, source: e.source, ...(e.source === 'agent' && e.key_id ? { agent: nameOf(e.key_id) } : {}), by_you: !!e.key_id && e.key_id === key_id,
      object: object || null, ...(object === null ? { deleted: true } : {}), ref: e.ref };
  });
}

const bad = (field, message) => ({ error: { status: 400, body: { error: 'invalid_input', field, message } } });
/** Lista de tipos, o texto separado por comas; «quote.*» son todos los de presupuestos. → { types } (null, todos) o { error }. */
function readTypes(raw) {
  if (raw === undefined || raw === null || raw === '') return { types: null };
  const list = (Array.isArray(raw) ? raw : String(raw).split(',')).map(s => String(s).trim()).filter(Boolean), out = new Set();
  for (const t of list) {
    const hit = t === '*' ? EVENT_TYPES : /^[a-z]+\.\*$/.test(t) ? EVENT_TYPES.filter(x => x.startsWith(t.slice(0, -1))) : EVENT_TYPES.filter(x => x === t);
    if (!hit.length) return bad('types', `"${t.slice(0, 60)}" no es un tipo de aviso. Vale: ${EVENT_TYPES.join(', ')}, o una familia entera, como quote.*.`);
    hit.forEach(x => out.add(x));
  }
  return list.length ? { types: [...out] } : bad('types', '"types" está vacío.');
}
/** Fecha (desde que empieza ese día en España) o fecha y hora con zona. → { since } en UTC o { error }. */
function readSince(raw) {
  if (raw === undefined || raw === null || raw === '') return { since: null };
  const s = typeof raw === 'string' ? raw.trim().replace(/ (?=\d{2}:\d{2}$)/, '+') : ''; // en una dirección, un «+» sin codificar llega como espacio
  const why = bad('since', '"since" debe ser una fecha (2026-12-24) o una fecha y hora con su zona (2026-12-24T09:00:00Z o 2026-12-24T10:00:00+01:00).');
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const t = isRealDate(s) && [2, 1, 0].map(h => Date.parse(`${s}T00:00:00Z`) - h * 3600000).find(x => todayMadrid(new Date(x)) === s);
    return t ? { since: new Date(t).toISOString() } : why;
  }
  const t = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/.test(s) && isRealDate(s.slice(0, 10)) ? Date.parse(s) : NaN;
  return Number.isNaN(t) ? why : { since: new Date(t).toISOString() };
}
const LIST = 'events';
/** → { after } (undefined si no viene) o { error }. */
function readCursor(raw) {
  const keys = Page.decode(LIST, raw);
  if (keys === undefined) return {};
  return keys && keys.length === 1 && Number.isSafeInteger(keys[0]) && keys[0] >= 0 ? { after: keys[0] } : { error: { status: 400, body: { ...Page.badCursor().body, message: 'Ese cursor no vale: usa el de la respuesta anterior de esta misma lista.' } } };
}
const cursorOf = (n) => Page.encode(LIST, [n]);

/** GET /events. `cursor` viene siempre: se guarda y se manda la próxima vez. */
function feed({ license, apiKey, livemode, query = {} }) {
  const t = readTypes(query.types), s = readSince(query.since), c = readCursor(query.cursor), no = t.error || s.error || c.error;
  if (no) return no;
  const limit = Page.clampLimit(query.limit, 100, 500), end = E.lastId(license.id, livemode);
  // El cursor ya dice desde dónde: con él, `since` no quita nada.
  const from = c.after !== undefined ? { after: c.after } : { since: s.since || new Date(Date.now() - 86400000).toISOString() };
  const rows = E.listEvents(license.id, livemode, { ...from, types: t.types, limit: limit + 1 }), page = rows.slice(0, limit), has_more = rows.length > limit;
  // Sin más que dar, se sigue desde el último de todos: los de otros tipos no hay que volver a mirarlos.
  const next = has_more ? page[page.length - 1].id : Math.max(end, c.after || 0);
  return { status: 200, body: { events: complete(license.id, page, apiKey?.id), cursor: cursorOf(next), has_more } };
}

module.exports = { as, current, together, afterSave, refOf, record, agentName, complete, readTypes, readSince, readCursor, cursorOf, feed, REF };
