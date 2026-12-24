/**
 * services/invoicing/quotes.js — S21: presupuestos. El mismo cálculo y el mismo PDF que una
 * factura, pero se pueden cambiar o borrar hasta que se convierten en factura (una sola vez).
 */
'use strict';

const D = require('../../db/invoicing');
const DB = require('../../db/billing-plans');
const M = require('./model');
const S = require('./index');
const Deals = () => require('./deals'); // S22: el enlace del cliente (se carga al usarlo: deals.js usa este archivo)
const { audit } = require('../../db/database');

const bad = (error, extra = {}) => ({ status: error === 'invalid_input' ? 400 : 422, body: { error, message: S.MESSAGES[error] || 'Dato no válido.', ...extra } });
const notFound = { status: 404, body: { error: 'not_found', message: 'No existe ese presupuesto.' } };
const locked = { status: 409, body: { error: 'quote_invoiced', message: 'Este presupuesto ya es una factura.' } };
const FIELDS = ['lines', 'irpf_rate', 'exemption', 'payment_method', 'iban', 'notes', 'lang', 'equivalence_surcharge'];
const VALID_DAYS = 30;
/** S23: avisos de un presupuesto. Nunca llevan las normas del dueño (su mínimo) ni lo que escribe el cliente. */
const emit = (license_id, type, q, extra = {}) => require('../webhooks').emit(license_id, type, { quote_id: q.id, number: q.number, ...extra });
const facts = (q) => ({ customer_id: q.customer_id, customer: q.customer?.name || '', base: q.base, total: q.total, valid_until: q.valid_until });

/**
 * Valida igual que al emitir y devuelve lo que se guarda, o { out } con el error.
 * S23: `byOwner` false, no viene de la web; `ai`, lo pide una IA; `gaps`, de un cliente que ya está en la libreta solo se rellena lo que falta; `store` false, no toca la libreta (solo comprobar).
 */
function build(license, raw, issueDate, { byOwner = true, ai = false, gaps = false, store = true } = {}) {
  const profile = D.getBillingProfile(license.id), c = D.resolveCustomer(license.id, raw);
  if (c.error) return { out: { status: 404, body: { error: c.error, message: S.MESSAGES[c.error] } } };
  const issue_date = raw.issue_date || issueDate || M.todayMadrid();
  const body = Object.fromEntries(FIELDS.filter(k => raw[k] !== undefined).map(k => [k, raw[k]]));
  body.equivalence_surcharge = raw.equivalence_surcharge !== undefined ? !!raw.equivalence_surcharge : !!c.surcharge;
  const built = M.buildInvoice({ ...body, issue_date, due_date: raw.valid_until === undefined ? M.addDays(issue_date, VALID_DAYS) : raw.valid_until }, { issuer: D.issuerFromProfile(profile), customer: c.customer, issuerIban: profile.iban, defaultLang: profile.invoice_lang, quote: true });
  if (built.error) { const { error, ...extra } = built; return { out: bad(error, extra.field === 'due_date' ? { ...extra, field: 'valid_until' } : extra) }; }
  const v = built.invoice;
  const customer_id = c.customer_id || (c.save && store ? D.rememberCustomer(license.id, c.customer, raw.equivalence_surcharge === undefined ? undefined : body.equivalence_surcharge, { byOwner, country: c.country, ai, gaps }) : null);
  const card = customer_id ? D.getCustomer(license.id, customer_id) : null, email = v.customer.email;
  return { quote: { unconfirmed: !!email && (card?.email === email ? D.emailUnconfirmed('customer', license.id, card.id) : ai), issue_date: v.issue_date, valid_until: v.due_date, customer_id, customer: v.customer, base: v.base, total: v.total,
    body: { lines: v.lines.map(({ position: _p, re_rate: _r, amount: _a, ...l }) => l), irpf_rate: v.irpf_rate, exemption: v.exemption || undefined, payment_method: v.payment_method, iban: v.iban && v.iban !== profile.iban ? v.iban : undefined, notes: v.notes, lang: v.lang, equivalence_surcharge: v.equivalence_surcharge } } };
}

function save({ license, id = null, body = {}, from = {} }) {
  const cur = id ? DB.getQuote(license.id, id) : null;
  if (id && !cur) return notFound;
  if (cur?.status === 'invoiced') return locked;
  const no = cur && Deals().guardQuote(license.id, id);
  if (no) return no;
  const r = build(license, body, cur?.issue_date, from);
  if (r.out) return r.out;
  if (cur) Deals().release(license.id, id); // el enlace enseñaba el presupuesto de antes
  if (id) return { status: 200, body: DB.updateQuote(license.id, id, r.quote) };
  const q = DB.createQuote(license.id, r.quote);
  emit(license.id, 'quote.created', q, facts(q));
  return { status: 201, body: q };
}

function setStatus({ license, id, status }) {
  if (!['open', 'accepted', 'rejected'].includes(status)) return bad('invalid_input', { field: 'status' });
  const q = DB.getQuote(license.id, id);
  if (!q) return notFound;
  if (q.status === 'invoiced') return locked;
  const deal = Deals().onStatus(license.id, id, status);
  if (deal) return deal === 'same' ? { status: 200, body: q } : deal;
  if (!DB.setQuoteStatus(license.id, id, status)) return locked;
  if (q.status !== status) answered(license.id, DB.getQuote(license.id, id));
  return { status: 200, body: DB.getQuote(license.id, id) };
}
/** S23: la respuesta que apunta el dueño a mano (la del cliente, en deals.js). Volver a dejarlo abierto no avisa. */
function answered(license_id, q) {
  const { valid_until: _v, ...f } = facts(q);
  if (q.status === 'accepted') emit(license_id, 'quote.accepted', q, { ...f, online: false, deposit: null });
  if (q.status === 'rejected') emit(license_id, 'quote.declined', q, { customer: f.customer, total: q.total, online: false });
}

/** Presupuesto → factura con fecha de hoy. Una sola vez: emitir y apuntarlo van en la misma transacción. S23: `dry`, solo comprobar (como issue). */
function toInvoice({ license, id, ip, extra = {}, dry = false }) {
  const { getDB } = require('../../db/database');
  return require('../events').together(() => getDB().transaction(() => {
    const q = DB.getQuote(license.id, id);
    if (!q) return notFound;
    if (q.status === 'invoiced') return { ...locked, body: { ...locked.body, invoice_id: q.invoice_id } };
    const no = Deals().guardQuote(license.id, id);
    if (no && no.body.error !== 'quote_accepted') return no;
    const taken = Deals().depositTaken(license.id, id); // S22: la señal ya tiene su factura: se resta
    const lines = taken ? { lines: [...q.body.lines, ...taken.lines] } : {};
    // Los datos del cliente son los de ahora (puede haberse completado el NIF), si sigue en la lista.
    const who = q.customer_id && D.getCustomer(license.id, q.customer_id) ? { customer_id: q.customer_id } : { customer: q.customer, save_customer: false };
    const out = S.issue({ license, body: { ...q.body, ...lines, ...who, ...extra }, source: 'quote', ip, dry, unconfirmed: D.emailUnconfirmed('quote', license.id, id) });
    if (out.status === 201) { Deals().release(license.id, id); DB.markInvoiced(license.id, id, out.body.id); Deals().syncEngine(license.id); audit('QUOTE_INVOICED', { license_id: license.id, ip, detail: `id=${id} factura=${out.body.id}` }); emit(license.id, 'quote.invoiced', q, { invoice_id: out.body.id, invoice_number: out.body.number, total: out.body.total }); }
    return out;
  })());
}

/** Forma de factura para el PDF y el email. */
function asDocument(license, q) {
  const profile = D.getBillingProfile(license.id);
  const v = M.buildInvoice({ ...q.body, issue_date: q.issue_date, due_date: q.valid_until }, { issuer: D.issuerFromProfile(profile), customer: q.customer, issuerIban: profile.iban, defaultLang: profile.invoice_lang, quote: true });
  return v.error ? null : { ...v.invoice, number: q.number, status: 'issued', livemode: true, footer: profile.footer };
}
async function pdf({ license, id }) {
  const q = DB.getQuote(license.id, id);
  if (!q) return notFound;
  const doc = asDocument(license, q);
  if (!doc) return bad('issuer_incomplete');
  return { status: 200, file: { body: await require('./pdf').renderInvoicePdf(doc, { footer: doc.footer }), filename: `presupuesto_${q.number}.pdf` }, doc };
}
async function send({ license, id, body = {}, ip = null }) {
  const { allowSend, SEND_LIMIT, EMAIL } = require('./send');
  const r = await pdf({ license, id });
  if (!r.file) return r;
  const to = String(body.to || r.doc.customer?.email || '').trim().toLowerCase();
  if (!EMAIL.test(to)) return bad('invalid_input', { field: 'to' });
  if (body.link !== undefined && typeof body.link !== 'boolean') return bad('invalid_input', { field: 'link' });
  const url = body.link ? Deals().link({ license, id }) : null;
  if (url && url.status !== 201) return url;
  if (!allowSend(license.id)) return { status: 429, body: { error: 'send_rate_limited', message: `Máximo ${SEND_LIMIT} envíos por hora.` } };
  try {
    const s = await require('../../utils/mailer').sendInvoiceEmail({ to, replyTo: D.getBillingProfile(license.id).email || license.email, invoice: r.doc, message: body.message, ...(url ? { link: require('../../utils/dealEmails').quoteLink(r.doc.lang, url.body.token) } : {}), attachments: [{ filename: r.file.filename, content: r.file.body }] });
    if (s?.skipped) return { status: 503, body: { error: 'email_unavailable', message: 'El envío de emails no está disponible ahora mismo.' } };
  } catch (e) {
    console.error('[QUOTE_SEND]', e.message);
    return { status: 502, body: { error: 'email_failed', message: 'No se ha podido enviar el email. Inténtalo de nuevo.' } };
  }
  DB.markSent(license.id, id);
  const q = DB.getQuote(license.id, id);
  emit(license.id, 'quote.sent', q, { ...facts(q), to, accept_online: !!url });
  audit('QUOTE_EMAILED', { license_id: license.id, ip, detail: `id=${id}` });
  return { status: 200, body: { sent: true, to } };
}
function remove({ license, id }) {
  const q = DB.getQuote(license.id, id);
  if (!q) return notFound;
  if (q.status === 'invoiced') return locked;
  const no = Deals().guardQuote(license.id, id);
  if (no) return no;
  return DB.deleteQuote(license.id, id) ? { status: 200, body: { success: true } } : locked;
}

module.exports = { emit, facts, build, save, setStatus, toInvoice, asDocument, pdf, send, remove };
