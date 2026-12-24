/**
 * services/agents/collect.js — S23: quién debe dinero y recordárselo.
 * Las cifras son las de business_briefing (utils/finance.js receivables). El recordatorio es el de siempre
 * (services/collections.js): texto fijo, tres avisos con 14 días entre ellos y apuntado donde lo miran las
 * automatizaciones, así que nunca se repite, lo mande quien lo mande.
 */
'use strict';

const C = require('./context');
const Coll = require('../collections');
const D = require('../../db/invoicing');
const Auto = require('../../db/automations');
const { getCompanyProfile } = require('../../db/database');
const Ctl = require('./control');
const I = require('./input');
const Sec = require('./secret');
const To = require('./delivery');
const Page = require('../../utils/page');
const { receivables, r2 } = require('../../utils/finance');

const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const notFound = { status: 404, body: { error: 'ledger_entry_not_found', message: 'No existe esa factura en el libro. Búscala con list_receivables.' } };

/** Los apuntes y lo ya enviado. En los datos de ejemplo, lo pendiente lleva un email inventado para poder probar el recordatorio. */
function load(license, livemode) {
  const d = C.load(license, livemode);
  if (!livemode) return { ...d, entries: d.entries.map(e => (e.type === 'income' && !e.paid ? { ...e, party_email: `cliente${e.id}@example.com` } : e)), sent: {}, last: {} };
  return { ...d, sent: Coll.sentStages(license.id), last: Coll.lastSentDays(license.id) };
}
const stateOf = (d, e) => Coll.reminderState(e, d.ref, { sent: d.sent[e.id] || 0, last: d.last[e.id] || null, rules: d.rules });

function list({ license, livemode, body = {} }) {
  const f = I.given(body), err = I.check(f, { overdue: I.bool, can_remind: I.bool, q: I.text(100), limit: I.any, cursor: I.any });
  if (err) return err;
  const after = Page.decode('receivables', f.cursor), limit = Page.clampLimit(f.limit, 25, 100);
  if (after === null) return Page.badCursor();
  const d = load(license, livemode), byId = new Map(d.entries.map(e => [e.id, e])), q = fold(f.q), nif = q.replace(/[\s.-]/g, '');
  const all = receivables(d.entries, d.ref).pending.map(p => ({ p, state: stateOf(d, byId.get(p.id)) })).filter(({ p, state }) =>
    (f.overdue === undefined || p.is_overdue === f.overdue) && (f.can_remind === undefined || state.can === f.can_remind)
    && (!q || fold(p.party_name).includes(q) || fold(p.invoice_number).includes(q) || (nif && fold(p.party_nif).includes(nif)))
  ).sort((a, b) => a.p.effective_due_date.localeCompare(b.p.effective_due_date) || a.p.id - b.p.id);
  const late = all.filter(x => x.p.is_overdue), sum = (l) => r2(l.reduce((s, x) => s + x.p.total, 0));
  const rest = after ? all.filter(({ p }) => p.effective_due_date > after[0] || (p.effective_due_date === after[0] && p.id > after[1])) : all;
  const { rows, next_cursor } = Page.page('receivables', rest.slice(0, limit + 1), limit, ({ p }) => [p.effective_due_date, p.id]);
  return { status: 200, body: {
    receivables: rows.map(({ p, state }) => ({
      ledger_entry_id: p.id, invoice_id: byId.get(p.id).invoice_id || null, invoice_number: p.invoice_number || '', party_name: p.party_name || '', party_nif: p.party_nif || '', party_email: p.party_email || '',
      invoice_date: p.invoice_date, total: p.total, due_date: p.effective_due_date, due_date_assumed: !p.due_date, days_overdue: p.days_overdue,
      reminders_sent: d.sent[p.id] || 0, last_reminder_on: d.last[p.id] || null, can_remind_now: state.can, next_reminder_on: state.next_reminder_on, why_not: state.why_not
    })),
    totals: { count: all.length, total: sum(all), overdue_count: late.length, overdue_total: sum(late) },
    auto_reminders: livemode ? Auto.isOn(license.id, 'collect') || !!getCompanyProfile(license.id)?.auto_collections : false, next_cursor
  } };
}

const WHY = {
  no_email: 'Falta el email del cliente en ese apunte. Pónselo con update_ledger_entry (party_email).', paid: 'Esa factura ya está cobrada.',
  not_due_yet: 'Todavía no toca: el primer aviso sale 7 días después del vencimiento.', too_soon: 'Todavía no toca el siguiente aviso: hay al menos 14 días entre uno y otro.',
  all_sent: 'Ya se han enviado los tres avisos. Lo siguiente lo decide el dueño.', too_old: 'Lleva más de 180 días vencida: esas las reclama el dueño a mano.',
  customer_rejected: 'El cliente ha rechazado esa factura: antes hay que rectificarla o anularla.', blocked_by_owner: 'El dueño no quiere que se le escriba a esa empresa. No busques otra forma.', nothing_owed: 'No queda nada por cobrar de esa factura.'
};
const cannot = (reason, next = null) => ({ status: 409, body: { error: 'cannot_remind', reason, next_reminder_on: next, message: `${WHY[reason]}${next ? ` Se podrá desde el ${next}.` : ''}` } });

async function remind(ctx) {
  const { license, livemode, replay, ip, body = {} } = ctx, { _seen, ...rest } = body, b = I.given(replay || _seen === undefined ? rest : body);
  const id = I.rule('un número', (v) => I.idOf(v) > 0), err = I.check(b, { ledger_entry_id: id, invoice_id: id });
  if (err) return err;
  if ((b.ledger_entry_id === undefined) === (b.invoice_id === undefined)) return I.bad('ledger_entry_id', 'Envía "ledger_entry_id" (sale en list_receivables) o "invoice_id": uno de los dos.');
  const d = load(license, livemode), e = d.entries.find(x => (b.invoice_id !== undefined ? x.invoice_id === I.idOf(b.invoice_id) : x.id === I.idOf(b.ledger_entry_id)));
  if (!e) return notFound;
  if (e.type !== 'income') return I.bad('ledger_entry_id', 'Ese apunte es un gasto: ahí el que debe dinero eres tú.');
  const s = stateOf(d, e), to = (e.party_email || '').trim().toLowerCase(), total = r2(e.total + (e.rectified_total || 0)), now = { stage: s.stage, to, total };
  let payload = { id: e.id, ...now };
  if (!s.can) {
    const done = { ...payload, stage: d.sent[e.id] || 0 }; // si lo mandó Nokfi al aprobarlo el dueño, falta recoger ese resultado
    if (replay || !Ctl.asked(ctx, 'send_reminder', done)) return cannot(s.why_not, s.next_reminder_on);
    payload = done;
  }
  if (replay && Sec.canonical(_seen) !== Sec.canonical(now)) return { status: 409, body: { error: 'receivable_changed', message: 'La factura ha cambiado desde que se pidió el permiso, así que no se ha enviado nada. Mírala con list_receivables y vuelve a pedirlo.' } };
  const unconfirmed = livemode && !!to && !To.known(license, to);
  return Ctl.guarded({
    ...ctx, tool: 'send_reminder', area: 'collections', amount: total, alwaysAsk: unconfirmed, follow: true, payload, body: { ledger_entry_id: e.id, _seen: now },
    summary: { party: e.party_name || e.party_nif || '', invoice_number: e.invoice_number || '', total, to, reminder_stage: payload.stage, ...(unconfirmed ? { unconfirmed_email: true } : {}) }
  }, async () => {
    if (!s.can) return cannot(s.why_not, s.next_reminder_on);
    if (!livemode) return { status: 200, body: { sent: false, test: true, to, stage: s.stage } };
    if (unconfirmed) To.confirm(license, 'invoice', { id: e.invoice_id, customer_id: D.getInvoice(license.id, e.invoice_id)?.customer_id }, to);
    const { allowSend, SEND_LIMIT } = require('../invoicing/send'), entry = Coll.claimable(license.id).find(x => x.id === e.id);
    if (!entry) return cannot('nothing_owed');
    if (!allowSend(license.id)) return { status: 429, body: { error: 'send_rate_limited', message: `Máximo ${SEND_LIMIT} envíos por hora.` } };
    try {
      const r = await Coll.sendStage(license, entry, s.stage, new Date().toISOString().slice(0, 19).replace('T', ' '));
      if (r === false) return cannot('too_soon'); // otra petición o una automatización acaba de mandarlo
      if (r === 'skipped') { Coll.forgetStage(license.id, e.id, s.stage); return { status: 503, body: { error: 'email_unavailable', message: 'El envío de emails no está disponible ahora mismo.' } }; }
    } catch (x) { console.error('[COLLECT]', x.message); return { status: 502, body: { error: 'email_failed', message: 'No se ha podido enviar el email. Inténtalo de nuevo.' } }; }
    require('../../db/database').audit('COLLECTION_REMINDED', { license_id: license.id, ip, detail: `apunte=${e.id} aviso=${s.stage}` });
    return { status: 200, body: { sent: true, ledger_entry_id: e.id, invoice_number: e.invoice_number || '', to, stage: s.stage } };
  });
}

module.exports = { list, remind };
