/**
 * services/agents/quarter.js — S23: qué falta para cerrar el trimestre, y pedir a un proveedor la factura de un pago.
 * Todo sale de services/quarter.js. El email de la gestoría no se cuenta nunca: a una IA no le hace falta.
 */
'use strict';

const Quarter = require('../quarter');
const DB = require('../../db/quarter');
const B = require('../../db/bank');
const F = require('../../db/finance');
const Ctl = require('./control');
const I = require('./input');
const To = require('./delivery');
const { daysBetween } = require('./context');
const { otherIbans } = require('./otherIban');
const { addDays } = require('../../utils/finance');

const MAX = 25; // de cada lista; el total va en `counts`
const asked = (r) => (r && r.sent_count ? { times: r.sent_count, last_on: String(r.last_sent_at).slice(0, 10), to: r.email } : null);

/** Lo mismo que Quarter.overview, inventado, para las claves de prueba (nunca la cuenta real). */
function sample(q, today) {
  const date = q.from < today ? q.from : today;
  return { bank: { from: q.from, to: today, covers: true }, sends: [], counts: { income: 1, expenses: 2, issued: 1 },
    missing: [{ id: 1, date, amount: -121, concept: 'RECIBO TALLER EJEMPLO', guess: { name: 'Taller Ejemplo SL', email: 'taller@example.com' }, request: null }],
    incomplete: [{ id: 5, party_name: 'Papelería de ejemplo', total: 24.2, lacks: ['number'] }], documents: [{ id: 5, party_name: 'Papelería de ejemplo', invoice_number: '', invoice_date: date, total: 24.2, file: null }] };
}

function status({ license, livemode, body = {} }) {
  const b = I.given(body), err = I.check(b, { quarter: I.rule('un trimestre como 2026-Q4', (v) => typeof v === 'string' && !!Quarter.parse(v)) });
  if (err) return err;
  const today = F.todayIso(), q = b.quarter ? Quarter.parse(b.quarter) : Quarter.current(today);
  if (q.from > today) return I.bad('quarter', 'Ese trimestre todavía no ha empezado.');
  const o = livemode ? Quarter.overview(license, q.id) : sample(q, today), noDoc = o.documents.filter(e => !e.file), sent = o.sends[0];
  return { status: 200, body: {
    quarter: q.id, from: q.from, to: q.to, deadline: q.deadline, days_left: Math.max(0, daysBetween(today, q.deadline)), closed: q.to < today, bank: o.bank,
    missing_invoices: o.missing.slice(0, MAX).map(m => ({ bank_movement_id: m.id, date: m.date, amount: Math.abs(m.amount), concept: m.concept, supplier: m.guess.name || m.request?.party || '', supplier_email: m.guess.email || m.request?.email || '', asked: asked(m.request) })),
    incomplete_entries: o.incomplete.slice(0, MAX).map(e => ({ ledger_entry_id: e.id, party_name: e.party_name, total: e.total, lacks: e.lacks.map(x => (x === 'nif' ? 'party_nif' : 'invoice_number')) })),
    missing_documents: noDoc.slice(0, MAX).map(e => ({ ledger_entry_id: e.id, party_name: e.party_name, invoice_number: e.invoice_number, invoice_date: e.invoice_date, total: e.total })),
    counts: { missing_invoices: o.missing.length, incomplete_entries: o.incomplete.length, missing_documents: noDoc.length, ...o.counts },
    package: sent ? { sent_on: String(sent.created_at).slice(0, 10) } : null, ...(livemode ? {} : { test: true })
  } };
}

const FAILED = {
  send_rate_limited: 'Has llegado al máximo de emails por ahora: 30 por hora y un tope al día. Prueba más tarde o mañana.', email_unavailable: 'El envío de emails no está disponible ahora mismo.', email_failed: 'No se ha podido enviar el email. Inténtalo de nuevo.',
  already_done: 'Esa factura se acaba de pedir.', not_found: 'Ese pago ya no está entre los que no tienen factura.'
};
const RULES = {
  bank_movement_id: I.any, email: I.rule('un email', (v) => typeof v === 'string' && v.length <= 160 && To.EMAIL.test(v.trim())), party: I.text(120), lang: I.oneOf('es', 'en', 'fr', 'de', 'it', 'pl'), insist: I.bool
};

async function ask(ctx) {
  const { license, livemode, replay, ip, body = {} } = ctx, { bank_movement_id, _seen, ...rest } = body, b = I.given(replay || _seen === undefined ? rest : { ...rest, _seen });
  const err = I.check(b, RULES);
  if (err) return err;
  const id = I.idOf(bank_movement_id), day = livemode ? B.getMovement(license.id, id)?.date : null, today = F.todayIso();
  const quarter = day && `${day.slice(0, 4)}-Q${Math.floor((Number(day.slice(5, 7)) - 1) / 3) + 1}`;
  const m = (livemode ? (quarter && Quarter.overview(license, quarter)?.missing) || [] : sample(Quarter.current(today), today).missing).find(x => x.id === id);
  if (!m) return { status: 404, body: { error: 'bank_movement_not_found', message: 'Ese pago no está entre los que no tienen factura. Mira missing_invoices en quarter_status.' } };
  const cur = livemode ? DB.requestFor(license.id, m.id) : null;
  const known = [m.guess.email, cur?.email].filter(Boolean).map(x => x.toLowerCase()), to = String(b.email || known[0] || '').trim().toLowerCase();
  if (!to) return { status: 409, body: { error: 'supplier_email_missing', message: 'No se conoce el email de este proveedor. Pregúntaselo al dueño y envíalo en «email».' } };
  const party = String(b.party || m.guess.name || cur?.party || '').trim(), ownName = !!b.party && ![m.guess.name, cur?.party].includes(party);
  const lang = b.lang || cur?.lang || 'es', insist = b.insist ?? cur?.insist ?? false, other = !known.includes(to), amount = Math.abs(m.amount);
  if (replay && _seen !== other) return { status: 409, body: { error: 'supplier_changed', message: 'Los datos del proveedor han cambiado desde que se pidió el permiso, así que no se ha enviado nada. Vuelve a pedirlo.' } };
  /** Tres veces como mucho y 7 días entre una y otra, las pida quien las pida. */
  const tooMany = (r) => {
    if (!r?.sent_count) return null;
    if (r.sent_count >= Quarter.MAX_SENDS) return { status: 409, body: { error: 'too_many_requests_sent', message: `Esa factura ya se ha pedido ${Quarter.MAX_SENDS} veces. Lo siguiente lo decide el dueño.` } };
    const next_date = addDays(F.todayIso(new Date(`${String(r.last_sent_at).replace(' ', 'T')}Z`)), Quarter.GAP_DAYS);
    return next_date > today ? { status: 409, body: { error: 'already_asked', next_date, message: `Esa factura se pidió hace menos de ${Quarter.GAP_DAYS} días. Se puede pedir otra vez desde el ${next_date}.` } } : null;
  };
  const payload = { id: m.id, to, party, lang, insist };
  if (livemode && !replay) {
    const no = tooMany(cur);
    if (!no) Ctl.forget(ctx, 'ask_supplier_invoice', payload);
    else if (!Ctl.asked(ctx, 'ask_supplier_invoice', payload)) return no;
  }
  const iban = otherIbans(license.id, { message: party });
  return Ctl.guarded({
    ...ctx, tool: 'ask_supplier_invoice', area: 'expenses', amount, alwaysAsk: other || ownName || !!iban.length, follow: true, payload, body: { bank_movement_id: m.id, email: to, party, lang, insist, _seen: other },
    summary: { ...(iban.length ? { other_iban: iban.join(', ') } : {}), party, concept: m.concept, total: amount, paid_at: m.date, to, ...(!other ? {} : known[0] ? { saved_email: known[0] } : { no_supplier_email: true }), ...(insist ? { insist: true } : {}) }
  }, () => {
    if (!livemode) return { status: 200, body: { sent: false, test: true, to } };
    return To.oneAtATime(`supplier:${license.id}:${m.id}`, async () => {
      const no = tooMany(DB.requestFor(license.id, m.id));
      if (no) return no;
      // Lo que ya hubiera escrito el dueño para este proveedor se queda como estaba.
      const out = await Quarter.request({ license, ip, body: { movement_id: m.id, email: to, party, lang, insist, message: cur?.message || '' } });
      if (out.status !== 200) return { status: out.status, body: { ...out.body, message: FAILED[out.body.error] || 'No se ha podido pedir.' } };
      return { status: 200, body: { sent: true, to, times: DB.requestFor(license.id, m.id).sent_count, insist } };
    });
  });
}

module.exports = { status, ask };
