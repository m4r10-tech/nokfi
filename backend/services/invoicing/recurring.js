/**
 * services/invoicing/recurring.js — S21: facturas que se repiten. Se crean a partir de una ya
 * emitida. El día que toca, el motor de automatizaciones pregunta (o la emite sola, si el dueño
 * lo eligió) y la envía. Una factura emitida no se puede borrar: por defecto se pregunta.
 * Cada periodo se emite una sola vez: emitir y pasar al siguiente van en la misma transacción.
 * S24: si el email del cliente lo puso una IA y el dueño no lo ha dado por bueno, se emite en su fecha y se pregunta solo el envío. Y si
 * ese día no caben más emails, se emite y el envío sale cuando vuelve a haber sitio.
 */
'use strict';

const D = require('../../db/invoicing');
const DB = require('../../db/billing-plans');
const M = require('./model');
const S = require('./index');
const To = require('../agents/delivery');
const Quota = require('../emailQuota');
const { getDB, audit } = require('../../db/database');

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const real = (v) => ISO.test(String(v)) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
const EVERY = [1, 2, 3, 6, 12];
const LOCALES = { es: 'es-ES', en: 'en-GB', fr: 'fr-FR', it: 'it-IT', de: 'de-DE', pl: 'pl-PL' };

/** El mismo día `months` meses después; si ese mes no lo tiene (31, 30…), el último del mes. */
function addMonths(iso, months, day) {
  const y = Number(iso.slice(0, 4)), m = Number(iso.slice(5, 7)) - 1 + months;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(day, last))).toISOString().slice(0, 10);
}
function nextFrom(rec, min) {
  let d = rec.next_date;
  while (d < min) d = addMonths(d, rec.every_months, rec.day);
  return d;
}
/** «Mantenimiento {mes}» → «Mantenimiento diciembre de 2026», en el idioma de la factura. */
const fillMonth = (text, date, lang) => String(text).replace(/\{(?:mes|month|mois|mese|monat|miesiac|miesiąc)\}/gi, new Date(`${date}T00:00:00Z`).toLocaleDateString(LOCALES[lang] || LOCALES.es, { month: 'long', year: 'numeric', timeZone: 'UTC' }));

const bad = (field) => ({ status: 400, body: { error: 'invalid_input', field } });
const notFound = { status: 404, body: { error: 'not_found' } };

function schedule(raw, cur, today) {
  const every_months = raw.every_months ?? cur?.every_months, next_date = raw.next_date ?? cur?.next_date;
  if (!EVERY.includes(every_months)) return { error: 'every_months' };
  if (!real(next_date) || next_date > M.addDays(today, 400)) return { error: 'next_date' };
  if (next_date <= today && next_date !== cur?.next_date) return { error: 'next_date' }; // la primera, como pronto mañana
  const end_date = raw.end_date === undefined ? (cur?.end_date ?? null) : (raw.end_date || null);
  if (end_date !== null && (!real(end_date) || end_date < next_date)) return { error: 'end_date' };
  for (const k of ['auto', 'send', 'active']) if (raw[k] !== undefined && typeof raw[k] !== 'boolean') return { error: k };
  return { every_months, next_date, end_date, day: next_date === cur?.next_date ? cur.day : Number(next_date.slice(8, 10)), auto: raw.auto ?? cur?.auto ?? false, send: raw.send ?? cur?.send ?? true, active: raw.active ?? cur?.active ?? true };
}

/** El motor solo mira las cuentas que tienen la receta encendida: se enciende y se apaga sola. */
function syncEngine(license_id, now) {
  const A = require('../../db/automations'), on = DB.listRecurring(license_id).some(r => r.active) || waiting(license_id, now).length > 0;
  if (on !== A.isOn(license_id, 'recurring')) A.save(license_id, 'recurring', { enabled: on, mode: 'ask', max_amount: null, params: {} });
}

/** Conceptos cambiados a mano (p. ej. con {mes}): uno por línea. undefined = los de la factura; false = no valen. */
function cleanDescriptions(d, n) {
  if (d === undefined) return undefined;
  return Array.isArray(d) && d.length === n && d.every(x => typeof x === 'string' && x.trim() && x.length <= 480) ? d.map(x => x.trim()) : false;
}

/** S23: comprueba sin guardar → { status: 201, rec, invoice } o el error. Lo usa también el permiso de las IA. */
function prepareCreate({ license, body = {}, today = M.todayMadrid(), livemode = true }) {
  const inv = D.getInvoice(license.id, Number(body.from_invoice_id));
  if (!inv || inv.livemode !== livemode) return notFound;
  if (inv.kind.startsWith('R') || inv.status !== 'issued') return { status: 409, body: { error: 'not_repeatable', message: 'Solo se repite una factura emitida que no sea rectificativa ni esté anulada.' } };
  const descriptions = cleanDescriptions(body.descriptions, inv.lines.length);
  if (descriptions === false) return bad('descriptions');
  const s = schedule(body, null, today);
  if (s.error) return bad(s.error);
  // Factura del 31 y primera repetición el 28 de febrero: las siguientes vuelven a fin de mes.
  const issuedDay = Number(inv.issue_date.slice(8, 10));
  if (issuedDay > s.day && addMonths(s.next_date, 0, 31) === s.next_date) s.day = issuedDay;
  if (DB.listRecurring(license.id).length >= 200) return { status: 409, body: { error: 'too_many' } };
  const terms = inv.due_date ? Math.round((Date.parse(inv.due_date) - Date.parse(inv.issue_date)) / 86400000) : null;
  return { status: 201, invoice: inv, rec: { ...s, active: true, customer_id: inv.customer_id || null, customer: inv.customer, total: inv.total, body: {
    lines: inv.lines.map((l, i) => ({ description: descriptions?.[i] || l.description, quantity: l.quantity, unit: l.unit, unit_price: l.unit_price, discount_pct: l.discount_pct, vat_rate: l.vat_rate })),
    irpf_rate: inv.irpf_rate, exemption: inv.exemption || undefined, payment_method: inv.payment_method, iban: inv.iban && inv.iban !== D.getBillingProfile(license.id).iban ? inv.iban : undefined, notes: inv.notes, lang: inv.lang, equivalence_surcharge: inv.equivalence_surcharge, taxes: M.adjustedTaxes(inv), terms_days: terms } } };
}
function create(o) {
  const p = prepareCreate({ ...o, livemode: true });
  if (!p.rec) return p;
  const rec = DB.createRecurring(o.license.id, p.rec);
  syncEngine(o.license.id);
  return { status: 201, body: rec };
}
/** Igual para cambiarla → { status: 200, cur, rec } o el error. */
function prepareUpdate({ license, id, body = {}, today = M.todayMadrid() }) {
  const cur = DB.getRecurring(license.id, id);
  if (!cur) return notFound;
  // Al reanudar no se emiten de golpe las de los meses en pausa.
  const base = body.active === true && !cur.active ? { ...cur, next_date: nextFrom(cur, M.addDays(today, 1)) } : cur;
  const s = schedule(body, base, today);
  if (s.error) return bad(s.error);
  const d = cleanDescriptions(body.descriptions, cur.body.lines.length);
  if (d === false) return bad('descriptions');
  const lines = cur.body.lines.map((l, i) => ({ ...l, description: d?.[i] || l.description }));
  return { status: 200, cur, rec: { ...s, body: { ...cur.body, lines }, last_invoice_id: cur.last_invoice_id } };
}
function update(o) {
  const p = prepareUpdate(o);
  if (!p.rec) return p;
  const rec = DB.updateRecurring(o.license.id, o.id, p.rec);
  syncEngine(o.license.id);
  return { status: 200, body: rec };
}
function remove({ license, id }) {
  if (!DB.deleteRecurring(license.id, id)) return notFound;
  syncEngine(license.id);
  return { status: 200, body: { success: true } };
}

/** Pasa al periodo siguiente (al emitir o si el dueño dice que esta vez no). */
function advance(license_id, rec, invoice_id = rec.last_invoice_id) {
  const next_date = addMonths(rec.next_date, rec.every_months, rec.day);
  return DB.updateRecurring(license_id, rec.id, { ...rec, next_date, active: rec.active && !(rec.end_date && next_date > rec.end_date), last_invoice_id: invoice_id });
}

const customerNow = (license_id, rec) => (rec.customer_id && D.getCustomer(license_id, rec.customer_id)) || rec.customer;

/* S24: emitir en su fecha y enviar después. */
/** ¿El email de ese cliente (customerNow) lo puso una IA y el dueño aún no lo ha dado por bueno? */
const doubtful = (license, c) => !!c?.email && (c.id ? D.emailUnconfirmed('customer', license.id, c.id) : !To.known(license, c.email));
/** Las emitidas en la última semana que esperan para enviarse: ids. */
const held = (license_id, now = new Date()) => getDB().prepare(`SELECT json_extract(result_json, '$.invoice_id') FROM automation_runs
    WHERE license_id = ? AND recipe = 'recurring' AND status = 'done' AND done_at >= ? AND json_extract(result_json, '$.wait')`).pluck()
  .all(license_id, new Date(now.getTime() - 7 * 86400000).toISOString().slice(0, 19).replace('T', ' '));
/** De esas, las que aún se pueden enviar: ni enviadas a mano, ni anuladas, ni con un «no». */
function waiting(license_id, now) {
  const ids = held(license_id, now);
  if (!ids.length) return ids;
  const asked = require('../../db/automations').askedKeys(license_id, 'recurring'), { check } = require('../automations/recipes').send_invoice;
  return ids.filter(id => asked.get(`mail:${id}`) !== 'rejected' && !check({ id: license_id }, { invoice_id: id }));
}
function mailCase(license, id) {
  const i = D.getInvoice(license.id, id);
  return { ...require('../automations/recipes').sendCase(license, { ...i, party: i.customer.name || '', email: i.customer.email }), key: `mail:${id}`, ask: false };
}

/** Receta para services/automations. */
const recipe = {
  hidden: true, fallbackAsk: true, hours: [6, 19], params: {}, mails: (license, { invoice_id }) => !!invoice_id,
  find({ license, now }) {
    const due = DB.listDue(license.id, M.todayMadrid(now)), mails = waiting(license.id, now).map(id => mailCase(license, id));
    if (!due.length && !mails.length) syncEngine(license.id, now);
    return [...mails, ...due.map(r => {
      const c = customerNow(license.id, r);
      return { key: `${r.id}:${r.next_date}`, tool: r.send && c?.email ? 'auto_issue_send' : 'auto_issue', amount: r.total, ask: !r.auto, args: { recurring_id: r.id, date: r.next_date },
        summary: { party: c?.name || '', concept: fillMonth(r.body.lines[0]?.description || '', r.next_date, r.body.lang).slice(0, 120), total: r.total, ...(r.send && c?.email ? { to: c.email, ...(!r.auto && doubtful(license, c) ? { unconfirmed_email: true } : {}) } : {}) } };
    })];
  },
  check(license, { recurring_id, date, invoice_id }) {
    if (invoice_id) return require('../automations/recipes').send_invoice.check(license, { invoice_id });
    const r = DB.getRecurring(license.id, recurring_id);
    return !r || !r.active ? 'not_found' : r.next_date !== date ? 'already_done' : null;
  },
  async run(license, { recurring_id, date, invoice_id }, { now, ip, seen }) {
    if (invoice_id) return require('../automations/recipes').send_invoice.run(license, { invoice_id }, { now, ip, seen });
    const r = DB.getRecurring(license.id, recurring_id), issue_date = M.todayMadrid(now), c = customerNow(license.id, r), send = r.send && !!c?.email;
    const doubt = !seen && doubtful(license, c), wait = send && (doubt || !Quota.room(license.id));
    const { terms_days, ...body } = r.body;
    const who = r.customer_id && D.getCustomer(license.id, r.customer_id) ? { customer_id: r.customer_id } : r.customer ? { customer: r.customer, save_customer: false } : {};
    const out = require('../events').together(() => getDB().transaction(() => {
      const x = S.issue({ license, source: 'recurring', ip, unconfirmed: doubt, body: { ...body, ...who, issue_date, due_date: terms_days == null ? null : M.addDays(issue_date, terms_days), lines: body.lines.map(l => ({ ...l, description: fillMonth(l.description, date, body.lang) })) } });
      if (x.status === 201) advance(license.id, r, x.body.id);
      return x;
    })());
    if (out.status !== 201) return { error: out.body.error, field: out.body.fields?.[0] || out.body.field };
    if (!wait && !DB.getRecurring(license.id, r.id).active) syncEngine(license.id, now); // era la última
    audit('RECURRING_ISSUED', { license_id: license.id, ip, detail: `id=${r.id} factura=${out.body.id}` });
    const result = { invoice_id: out.body.id, number: out.body.number };
    if (seen) To.confirm(license, 'invoice', out.body, out.body.customer.email);
    // La factura ya existe: si el email no sale, se dice, pero no se vuelve a emitir.
    if (wait) Object.assign(result, { sent: false, wait });
    else if (send) result.sent = (await require('./send').sendInvoice({ license, id: out.body.id, ip })).status === 200;
    return { ok: true, result };
  },
  onReject(license, { recurring_id, date }) {
    const r = DB.getRecurring(license.id, recurring_id);
    if (r && r.next_date === date) { advance(license.id, r); syncEngine(license.id); }
  },
  issue({ license, now }) {
    const r = require('../../db/automations').listRuns(license.id, 50).find(x => x.recipe === 'recurring' && x.status === 'done' && x.result?.sent === false && !x.result.wait && now.getTime() - Date.parse(`${x.done_at.replace(' ', 'T')}Z`) < 3 * 86400000);
    if (!r) return null;
    const emailed = getDB().prepare("SELECT 1 FROM invoice_events WHERE invoice_id = ? AND type = 'emailed'").get(r.result.invoice_id);
    return emailed || D.getInvoice(license.id, r.result.invoice_id)?.status !== 'issued' ? null : { code: 'not_sent', number: r.result.number };
  },
  simulate: () => ({ items: [], notes: [] })
};

/** La lista, con la ficha actual del cliente: es la que se usará al emitir y enviar. */
const list = (license) => DB.listRecurring(license.id).map(r => ({ ...r, customer: customerNow(license.id, r) }));

module.exports = { create, update, prepareCreate, prepareUpdate, remove, list, customerNow, held, waiting, addMonths, nextFrom, fillMonth, recipe };
