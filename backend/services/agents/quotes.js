/**
 * services/agents/quotes.js — S23: los presupuestos, para una IA o un flujo: verlos, hacerlos, enviarlos y facturarlos.
 * El cálculo, el enlace del cliente y la factura son los de la web (services/invoicing/quotes.js y deals.js). Aquí van
 * qué se pregunta al dueño y qué no se cuenta nunca: sus normas para negociar (deals.js agentView).
 * Con una clave de prueba no se ven los presupuestos reales: la lista sale vacía y uno suelto, 404.
 */
'use strict';

const crypto = require('crypto');
const D = require('../../db/invoicing');
const P = require('../../db/billing-plans');
const M = require('../invoicing/model');
const Q = require('../invoicing/quotes');
const Deals = require('../invoicing/deals');
const Ctl = require('./control');
const I = require('./input');
const Sec = require('./secret');
const To = require('./delivery');
const Page = require('../../utils/page');
const { otherIbans } = require('./otherIban');
const { taxId } = require('../taxTools');

const conflict = (error, message, extra = {}) => ({ status: 409, body: { error, ...extra, message } });
const notFound = { status: 404, body: { error: 'quote_not_found', message: 'No existe ese presupuesto. Búscalo con list_quotes.' } };
const find = ({ license, livemode }, id) => (livemode ? P.getQuote(license.id, I.idOf(id)) : null);
/** Lo que se enseña al dueño y no puede cambiar entre su sí y hacerlo. */
const printOf = (q) => crypto.createHash('sha256').update(Sec.canonical({ customer: q.customer, body: q.body, total: q.total, valid_until: q.valid_until })).digest('hex').slice(0, 20);
const changed = conflict('quote_changed', 'El presupuesto ha cambiado desde que se pidió el permiso, así que no se ha hecho nada. Míralo con get_quote y vuelve a pedirlo.');
const emailMissing = (q, what) => conflict('customer_email_missing', `Este cliente no tiene email, así que no se ha ${what}. Guárdalo con save_customer.`, { customer_id: q.customer_id || null });
const emailChanged = (now) => conflict('customer_email_changed', `El email del cliente ha cambiado desde que se pidió el permiso (ahora es ${now || 'ninguno'}), así que no se ha hecho nada. Vuelve a pedirlo.`);
const invoiced = (q) => conflict('quote_invoiced', `Este presupuesto ya es la factura ${q.invoice_number || ''}.`.replace(' .', '.'), { invoice_id: q.invoice_id });
const ibansOf = (license, doc) => { const l = otherIbans(license.id, doc, doc.customer); return l.length ? { other_iban: l.join(', ') } : {}; };

/* ── Ver ── */
function row(license, q, online = Deals.agentView({ license, id: q.id })) {
  return {
    quote_id: q.id, number: q.number, status: q.status, expired: q.status === 'open' && !!q.valid_until && q.valid_until < M.todayMadrid(), issue_date: q.issue_date, valid_until: q.valid_until,
    customer_id: q.customer_id, customer_name: q.customer?.name || '', base: q.base, total: q.total, sent_at: q.sent_at, invoice_id: q.invoice_id, invoice_number: q.invoice_number,
    online: online && { status: online.status, viewed_at: online.viewed_at, accepted_at: online.accepted?.at || null, deposit: online.deposit && { amount: online.deposit.amount, state: online.deposit.state } }
  };
}

function list({ license, livemode, body = {} }) {
  const f = I.given(body), err = I.check(f, { status: I.oneOf('open', 'accepted', 'rejected', 'invoiced'), q: I.text(100), from: I.date, to: I.date, limit: I.any, cursor: I.any });
  if (err) return err;
  if (f.from && f.to && f.from > f.to) return I.bad('to', '"to" es anterior a "from".');
  const after = Page.decode('quotes', f.cursor), limit = Page.clampLimit(f.limit, 25, 100);
  if (after === null) return Page.badCursor();
  const { rows, next_cursor } = Page.page('quotes', livemode ? P.searchQuotes(license.id, { ...f, after, limit }) : [], limit, q => [q.issue_date, q.id]);
  return { status: 200, body: { quotes: rows.map(q => row(license, q)), next_cursor } };
}

const PARTY = ['name', 'tax_id', 'email', 'address', 'postal_code', 'city', 'province', 'country'];
function get(ctx) {
  const { quote_id, ...rest } = ctx.body || {}, err = I.check(rest, {});
  if (err) return err;
  const q = find(ctx, quote_id);
  if (!q) return notFound;
  const online = Deals.agentView({ license: ctx.license, id: q.id }), L = M.normalizeLines(q.body.lines, { surcharge: !!q.body.equivalence_surcharge }).lines || [], t = M.computeTotals(L, q.body.irpf_rate || 0);
  return { status: 200, body: {
    ...row(ctx.license, q, online), customer: Object.fromEntries(PARTY.map(k => [k, q.customer?.[k] || ''])),
    lines: L.map(l => ({ description: l.description, quantity: l.quantity, unit: l.unit, unit_price: l.unit_price, discount_pct: l.discount_pct, vat_rate: l.vat_rate, amount: l.amount })),
    taxes: t.taxes, irpf_rate: q.body.irpf_rate || 0, irpf_amount: t.irpf_amount, exemption: q.body.exemption || null, equivalence_surcharge: !!q.body.equivalence_surcharge,
    payment_method: q.body.payment_method || 'transfer', notes: q.body.notes || '', lang: q.body.lang || 'es', online
  } };
}
async function pdf(ctx, id) {
  const q = find(ctx, id), out = q ? await Q.pdf({ license: ctx.license, id: q.id }) : notFound;
  return out.file ? { status: 200, file: { ...out.file, contentType: 'application/pdf' } } : out;
}

/* ── Hacer uno ── */
const amount = I.number(-1e8, 1e8);
const LINE = { description: I.rule('un texto de 1 a 500 caracteres', (v) => typeof v === 'string' && !!v.trim() && v.length <= 500), quantity: amount, unit: I.text(20), unit_price: amount, discount_pct: I.number(0, 100, 'un porcentaje de 0 a 100'), vat_rate: I.oneOf(21, 10, 4, 0) };
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const CUSTOMER = { name: I.text(160), tax_id: I.text(24), email: I.rule('un email', (v) => typeof v === 'string' && v.length <= 160 && To.EMAIL.test(v.trim())), address: I.text(200), postal_code: I.text(12), city: I.text(80), province: I.text(80), country: I.rule('un país de dos letras (ES, FR…)', (v) => typeof v === 'string' && /^[a-z]{2}$/i.test(v)) };
const CREATE = {
  customer_id: I.rule('el customer_id de list_customers', (v) => I.idOf(v) > 0), customer: I.rule('los datos del cliente', isObj), lines: I.rule('una lista de 1 a 200 líneas', (v) => Array.isArray(v) && v.length > 0 && v.length <= 200 && v.every(isObj)),
  irpf_rate: I.oneOf(0, 1, 2, 7, 15, 19), exemption: I.oneOf('E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'N1', 'N2', 'S2'), payment_method: I.oneOf('transfer', 'direct_debit', 'card', 'cash', 'other'), notes: I.text(1000),
  lang: I.oneOf('es', 'en', 'fr', 'de', 'it', 'pl'), equivalence_surcharge: I.bool, issue_date: I.date, valid_until: I.date
};
const WHY = {
  valid_until: '"valid_until" no puede ser anterior a la fecha del presupuesto.', issue_date_future: 'La fecha del presupuesto no puede ser futura.', total: 'El total tiene que ser mayor que 0.',
  exemption: 'Con IVA al 0 % di el motivo en "exemption".', customer_name: 'Falta el nombre del cliente.', customer_tax_id: 'El NIF del cliente no es válido. Si no es español, envía también su país.', customer_postal_code: 'El código postal de España tiene 5 cifras.'
};
const explain = (out) => (out.body.error === 'invalid_input' && out.body.field ? { ...out, body: { ...out.body, message: WHY[out.body.field] || `"${out.body.field}" no es válido.` } } : out);
/** Un dato de dentro (`customer.email`, `lines[0].unit_price`) → 400 con su sitio, o null. */
const inside = (where, o, rules) => { const e = I.check(o, rules); return e && I.bad(`${where}.${e.body.field}`, e.body.message); };

function create(ctx) {
  const { license, livemode, body = {} } = ctx, b = I.given(body);
  if (b.iban !== undefined) return I.bad('iban', 'La cuenta sale de los datos de facturación del dueño: no se puede poner otra aquí.');
  if (isObj(b.customer)) b.customer = I.given(b.customer);
  if (Array.isArray(b.lines) && b.lines.every(isObj)) b.lines = b.lines.map(I.given);
  const err = I.check(b, CREATE) || (b.customer ? inside('customer', b.customer, CUSTOMER) : null) || (b.lines || []).reduce((e, l, i) => e || inside(`lines[${i}]`, l, LINE), null);
  if (err) return err;
  if (!b.lines) return I.bad('lines', 'Faltan las líneas del presupuesto.');
  if (!b.customer_id === !b.customer) return I.bad('customer_id', 'Envía "customer_id" (un cliente de la libreta) o "customer" (sus datos): uno de los dos.');
  if (b.customer_id && !livemode) return { status: 404, body: { error: 'customer_not_found', message: 'Con una clave de prueba no se usa la libreta de clientes real: envía los datos del cliente en "customer".' } };
  const from = { byOwner: false, gaps: true, ai: To.byAi(ctx) }, raw = b.customer_id ? { ...b, customer_id: I.idOf(b.customer_id) } : b, plan = Q.build(license, raw, undefined, { ...from, store: false });
  if (plan.out) return explain(plan.out);
  const v = plan.quote, iban = ibansOf(license, { ...v.body, customer: v.customer });
  return Ctl.guarded({
    ...ctx, tool: 'create_quote', area: 'other', amount: v.total, alwaysAsk: !!iban.other_iban, payload: b,
    summary: { ...iban, customer: v.customer.name, tax_id: v.customer.tax_id, total: v.total, valid_until: v.valid_until, items: v.body.lines.slice(0, 10).map(l => `${l.quantity} × ${l.description.slice(0, 80)} · ${l.unit_price} €`), ...(v.body.notes ? { notes: v.body.notes } : {}) }
  }, () => {
    if (!livemode) return { status: 200, body: { quote_id: null, number: null, base: v.base, total: v.total, valid_until: v.valid_until, customer_id: null, saved: false } };
    const out = Q.save({ license, body: raw, from });
    if (out.status !== 201) return explain(out);
    const q = out.body;
    return { status: 201, body: { quote_id: q.id, number: q.number, base: q.base, total: q.total, valid_until: q.valid_until, customer_id: q.customer_id, saved: true } };
  });
}

/* ── Enviarlo ── */
const STATE = {
  quote_accepted: 'El cliente ya lo ha aceptado: para facturarlo, usa invoice_quote.', quote_answered: 'El presupuesto está rechazado. Si sigue en pie, ponlo en open con set_quote_status, o haz otro.',
  quote_withdrawn: 'El cliente se echó atrás. Haz otro presupuesto.', quote_cancelled: 'Ese acuerdo ya no está en vigor. Haz otro presupuesto.', quote_expired: 'El presupuesto ha caducado. Haz otro con create_quote, o que el dueño cambie hasta cuándo vale.'
};
const stateError = (code) => conflict(code, STATE[code]);
/** Por qué no se puede enviar ahora, o null. */
function closed(license, q) {
  if (q.status === 'invoiced') return invoiced(q);
  const signed = Deals.guardQuote(license.id, q.id);
  if (signed) return stateError(signed.body.error);
  if (q.status !== 'open') return stateError(q.status === 'accepted' ? 'quote_accepted' : 'quote_answered');
  return q.valid_until && q.valid_until < M.todayMadrid() ? stateError('quote_expired') : null;
}
/** ¿Es una empresa? Solo si su NIF es un CIF español válido; un DNI, uno de fuera o ninguno no lo dicen. */
const isCompany = (c) => (c?.country || 'ES') === 'ES' && !!c?.tax_id && (({ valid, type }) => valid && type === 'cif')(taxId(c.tax_id).body);
const alreadySent = (sent_at) => conflict('already_sent', 'Ese presupuesto ya se envió en las últimas 24 horas. Si el dueño quiere enviarlo otra vez, repítelo con resend: true.', { sent_at });
const dealOpen = conflict('deal_open', 'Ese presupuesto ya tiene un enlace en marcha, con las condiciones que puso el dueño. Envíalo sin "deposit" y se usará ese enlace.');

const SEND = {
  to: CUSTOMER.email, message: I.rule('un texto de hasta 1000 caracteres', (v) => typeof v === 'string' && v.length <= 1000), accept_online: I.bool, resend: I.bool,
  deposit: I.rule('la señal: { pct: 1-100, days: 0-60 }, con números enteros', (v) => isObj(v) && Object.keys(v).every(k => ['pct', 'days'].includes(k)) && Number.isInteger(v.pct) && v.pct >= 1 && v.pct <= 100 && Number.isInteger(v.days) && v.days >= 0 && v.days <= 60)
};

async function send(ctx) {
  const { license, livemode, replay, ip, body = {} } = ctx, { quote_id, _seen, ...rest } = body, b = I.given(replay || _seen === undefined ? rest : { ...rest, _seen });
  const q = find(ctx, quote_id);
  if (!q) return notFound;
  const err = I.check(b, SEND);
  if (err) return err;
  if (b.deposit && !b.accept_online) return I.bad('deposit', 'La señal se pide con el enlace: envía también accept_online: true.');
  const dest = To.destination(license, livemode, 'quote', q, b.to), { to } = dest, message = To.messageOf(b.message), resend = b.resend === true, deposit = b.deposit ? { pct: b.deposit.pct, days: b.deposit.days } : null;
  if (!to) return conflict('customer_email_missing', 'Este cliente no tiene email. Guárdalo con save_customer, o di a quién se envía con «to».', { customer_id: q.customer_id || null });
  // Con un enlace del dueño en marcha se usa el suyo; si no, se crea uno sin negociación.
  const linkNow = () => { const d = Deals.openDeal(license, q.id, M.todayMadrid()); return !b.accept_online ? null : d ? `deal:${d.id}` : 'new'; };
  const settings = { customer_type: 'business', ...(deposit ? { deposit } : {}) }, online = linkNow(), now = { print: printOf(q), online, to_saved: !dest.other };
  const no = replay ? closed(license, q) : null;
  if (no) return no;
  if (replay && (_seen.print !== now.print || _seen.online !== online)) return changed;
  if (replay && _seen.to_saved && dest.other) return emailChanged(dest.saved);
  const seen = replay ? _seen : now;
  /** Si no se puede enviar así ahora. Se mira antes de preguntar y otra vez al hacerlo. → { out } o { deposit } (el importe de la señal) */
  const plan = () => {
    const fresh = P.getQuote(license.id, q.id), no = fresh ? closed(license, fresh) : notFound;
    if (no) return { out: no };
    if (online && online !== 'new') return deposit ? { out: dealOpen } : { deposit: Deals.agentView({ license, id: q.id }).deposit?.amount ?? null };
    if (!online) return { deposit: null };
    const dry = Deals.save({ license, id: q.id, body: settings, dry: true });
    return dry.status === 200 ? { deposit: dry.deposit } : { out: dry };
  };
  const payloadFor = (link) => ({ quote_id: q.id, to, message, deposit, resend, ...seen, online: link });
  let payload = payloadFor(online), p = null;
  if (!replay) {
    // Tras enviarlo con un enlace nuevo, ese enlace ya está en marcha: lo que se pidió entonces era «new».
    const asked = [...new Set([online, ...(online ? ['new'] : [])])].map(payloadFor), at = To.recent(q.sent_at);
    if (!at) asked.forEach(x => Ctl.forget(ctx, 'send_quote', x)); // un «enviado» sin recoger de hace más de un día no es la respuesta de hoy
    const waiting = asked.find(x => Ctl.asked(ctx, 'send_quote', x));
    if (waiting) payload = waiting;
    else if (at && !resend) return alreadySent(at);
    else { p = plan(); if (p.out) return p.out; }
  }
  const iban = ibansOf(license, { ...q.body, message, customer: q.customer }), asBusiness = online === 'new' && !isCompany(q.customer);
  return Ctl.guarded({
    ...ctx, tool: 'send_quote', area: 'invoices', amount: q.total, alwaysAsk: dest.ask || !!message || asBusiness || !!iban.other_iban, follow: true, payload,
    body: { quote_id: q.id, to, message, ...(online ? { accept_online: true } : {}), deposit, resend, _seen: seen },
    summary: { ...iban, number: q.number, customer: q.customer?.name || '', total: q.total, to, ...To.toSummary(dest), ...(online ? { accept_online: true } : {}), ...(p?.deposit ? { deposit: p.deposit } : {}), ...(asBusiness ? { as_business: true } : {}), message }
  }, () => {
    if (dest.unconfirmed) To.confirm(license, 'quote', q, to);
    return To.oneAtATime(`quote:${license.id}:${q.id}`, async (twin) => {
      const at = resend && twin?.status !== 200 ? null : To.recent(P.getQuote(license.id, q.id)?.sent_at);
      if (at) return alreadySent(at);
      const again = plan();
      if (again.out) return again.out;
      if (online === 'new') { const made = Deals.save({ license, id: q.id, body: settings, ip }); if (made.status !== 201) return made; }
      let out = null;
      // Si el email no sale, el enlace que se acaba de crear se quita: volver a pedirlo empieza de cero.
      try { out = await Q.send({ license, id: q.id, body: { to, message, link: !!online }, ip }); } finally { if (out?.status !== 200 && online === 'new') Deals.release(license.id, q.id); }
      return out.status === 200 ? { status: 200, body: { sent: true, quote_id: q.id, number: q.number, to, accept_online: !!online } } : out;
    });
  });
}

/* ── Marcarlo ── */
function setStatus(ctx) {
  const { license } = ctx, { quote_id, ...b } = ctx.body || {}, q = find(ctx, quote_id);
  if (!q) return notFound;
  const err = I.check(b, { status: I.oneOf('open', 'accepted', 'rejected') });
  if (err) return err;
  if (!b.status) return I.bad('status', 'Falta "status": open, accepted o rejected.');
  if (q.status === 'invoiced') return invoiced(q);
  const signed = Deals.guardQuote(license.id, q.id);
  if (signed) return conflict(signed.body.error, 'El cliente respondió con su enlace: eso no se cambia desde aquí. Si hay que cambiarlo, lo hace el dueño en Nokfi.');
  const payload = { quote_id: q.id, status: b.status }, done = (x, was) => ({ status: 200, body: { quote_id: x.id, number: x.number, status: x.status, changed: was } });
  if (!ctx.replay) Ctl.forget(ctx, 'set_quote_status', payload);
  if (q.status === b.status) return done(q, false);
  const closes = !!Deals.openDeal(license, q.id, M.todayMadrid()); // al marcarlo a mano, el enlace del cliente se apaga
  // Aceptado abre la puerta a facturarlo sin preguntar: que el cliente dijo que sí lo confirma el dueño.
  const accepts = b.status === 'accepted';
  return Ctl.guarded({
    ...ctx, tool: 'set_quote_status', area: 'other', amount: q.total, alwaysAsk: closes || accepts, payload,
    summary: { number: q.number, customer: q.customer?.name || '', total: q.total, quote_status: b.status, ...(closes ? { closes_link: true } : {}) }
  }, () => { const out = Q.setStatus({ license, id: q.id, status: b.status }); return out.status === 200 ? done(out.body, true) : out; });
}

/* ── Facturarlo ── */
async function invoice(ctx) {
  const { license, livemode, replay, ip, body = {} } = ctx, { quote_id, _seen, ...rest } = body, b = I.given(replay || _seen === undefined ? rest : { ...rest, _seen });
  const q = find(ctx, quote_id);
  if (!q) return notFound;
  const err = I.check(b, { due_date: I.date, send: I.bool, deposit_paid_on: I.date });
  if (err) return err;
  if (b.deposit_paid_on && b.due_date) return I.bad('due_date', 'La factura de la señal ya está cobrada: no lleva vencimiento.');
  const wantsMail = b.send === true, dest = wantsMail ? To.destination(license, livemode, 'quote', q) : null, to = dest?.to || null;
  const make = (dry) => (b.deposit_paid_on ? Deals.deposit({ license, id: q.id, body: { date: b.deposit_paid_on }, ip, dry }) : Q.toInvoice({ license, id: q.id, ip, dry, extra: b.due_date ? { due_date: b.due_date } : {} }));
  const payloadFor = (s) => ({ quote_id: q.id, due_date: b.due_date || null, send: wantsMail, deposit_paid_on: b.deposit_paid_on || null, to, print: s.print, accepted: s.accepted, amount: s.amount });
  const plan = make(true), accepted = q.status === 'accepted';
  if (plan.status !== 200) {
    const code = plan.body.error, was = code === 'quote_invoiced' ? q.invoice_id : code === 'deposit_done' ? Deals.agentView({ license, id: q.id })?.deposit?.invoice_id : null;
    const total = was ? D.getInvoice(license.id, was)?.total : null;
    // Si lo hizo Nokfi al aprobarlo el dueño, esa es la respuesta que falta por recoger.
    const waiting = replay || !was ? null : [true, false].map(x => payloadFor({ print: printOf(q), accepted: x, amount: total })).find(x => Ctl.asked(ctx, 'invoice_quote', x));
    if (waiting) return Ctl.guarded({ ...ctx, tool: 'invoice_quote', area: 'invoices', amount: total, alwaysAsk: true, payload: waiting, body: {}, summary: {} }, () => (code === 'quote_invoiced' ? invoiced(q) : plan));
    if (code === 'quote_invoiced') return invoiced(q);
    if (code === 'deposit_done') return conflict(code, 'La señal ya está facturada.', { invoice_id: was });
    if (code === 'no_deposit') return conflict(code, 'Este presupuesto no tiene una señal pendiente: quita "deposit_paid_on" para facturarlo entero.');
    if (plan.body.field === 'date') return I.bad('deposit_paid_on', '"deposit_paid_on" va del día en que el cliente aceptó a hoy.');
    return explain(plan);
  }
  const inv = plan.invoice, now = { print: printOf(q), accepted, amount: inv.total, to };
  if (wantsMail && !to) return emailMissing(q, 'facturado nada');
  if (replay && _seen.to !== to) return emailChanged(to);
  if (replay && (_seen.print !== now.print || _seen.amount !== now.amount || (_seen.accepted && !accepted))) return changed;
  const seen = replay ? _seen : now, iban = ibansOf(license, inv);
  return Ctl.guarded({
    ...ctx, tool: 'invoice_quote', area: 'invoices', amount: inv.total, alwaysAsk: !accepted || !!b.deposit_paid_on || !!dest?.unconfirmed || !!iban.other_iban, follow: true, payload: payloadFor(seen),
    body: { quote_id: q.id, due_date: b.due_date, send: wantsMail, deposit_paid_on: b.deposit_paid_on, _seen: seen },
    summary: { ...iban, number: q.number, customer: inv.customer?.name || '', total: inv.total, ...(b.deposit_paid_on ? { deposit_paid_on: b.deposit_paid_on } : { due_date: inv.due_date }), ...(accepted ? {} : { not_accepted: true }), ...(to ? { send_to: to, ...To.toSummary(dest) } : {}) }
  }, async () => {
    const out = make(false); // una sola vez: emitir y apuntarlo van en la misma transacción
    if (out.status !== 201) return out.body.error === 'quote_invoiced' ? invoiced(P.getQuote(license.id, q.id)) : explain(out);
    const made = b.deposit_paid_on ? D.getInvoice(license.id, out.body.invoice.id) : out.body;
    const res = { quote_id: q.id, invoice_id: made.id, number: made.number, issue_date: made.issue_date, due_date: made.due_date, total: made.total, paid: made.paid };
    if (!to) return { status: 201, body: res };
    if (dest.unconfirmed) To.confirm(license, 'quote', q, to);
    const mail = await require('../invoicing/send').sendInvoice({ license, id: made.id, body: { to }, ip });
    return { status: 201, body: { ...res, to, sent: mail.status === 200, ...(mail.status === 200 ? {} : { send_error: mail.body.error, message: 'La factura está emitida, pero el email no ha salido. Envíala con send_invoice; no la factures otra vez.' }) } };
  });
}

module.exports = { list, get, pdf, create, send, setStatus, invoice };
