/**
 * services/agents/customers.js — S23: la libreta de clientes y enviarles su factura.
 * Al email guardado le llegan las facturas del dueño, y una IA puede estar engañada por un texto que ha leído:
 * cambiarlo, enviar a otra dirección o añadir un texto propio pide permiso siempre, enseñándolo entero.
 */
'use strict';

const D = require('../../db/invoicing');
const S = require('../invoicing');
const Ctl = require('./control');
const I = require('./input');
const Sec = require('./secret');
const Page = require('../../utils/page');
const { sendInvoice: sendEmail, EMAIL } = require('../invoicing/send');
const { customerNow } = require('../invoicing/recurring');

const slim = ({ license_id: _l, ...c }) => c;
const customerNotFound = { status: 404, body: { error: 'customer_not_found', message: 'No existe ese cliente en la libreta. Búscalo con list_customers.' } };

/* ── Libreta ── */
function list({ license, livemode, body = {} }) {
  const f = I.given(body), err = I.check(f, { q: I.text(100), limit: I.any, cursor: I.any });
  if (err) return err;
  const out = require('../../routes/v1').handlers.listCustomers(license, { q: f.q, cursor: f.cursor, limit: Page.clampLimit(f.limit, 25, 100) }, livemode);
  return out.status === 200 ? { status: 200, body: { ...out.body, customers: out.body.customers.map(slim) } } : out;
}

/** GET /customers/{id}. Con clave de prueba no se ve la libreta real. */
function getCustomer({ license, livemode }, id) {
  const c = livemode ? D.getCustomer(license.id, I.idOf(id)) : null;
  return c ? { status: 200, body: slim(c) } : customerNotFound;
}

const FIELDS = {
  name: I.text(160), tax_id: I.text(24), email: I.rule('un email', (v) => v === '' || (typeof v === 'string' && v.length <= 160 && EMAIL.test(v.trim()))), address: I.text(200), postal_code: I.text(12),
  city: I.text(80), province: I.text(80), country: I.rule('un país de dos letras (ES, FR…)', (v) => typeof v === 'string' && /^[a-z]{2}$/i.test(v)), equivalence_surcharge: I.bool
};
const WHY = { customer_name: ['name', 'Falta el nombre del cliente.'], customer_tax_id: ['tax_id', 'Ese NIF no es válido. Si el cliente no es español, envía también su país.'], customer_postal_code: ['postal_code', 'El código postal de España tiene 5 cifras.'] };
const ASKS = ['name', 'tax_id']; // si ya tenía uno, cambiarlo lo decide el dueño. El email, también si estaba vacío: allí irían las facturas que ya tiene

async function save(ctx) {
  const { license, livemode, replay, body = {} } = ctx;
  const { customer_id, _seen, ...rest } = body, isNew = customer_id === undefined || customer_id === null;
  // `_seen` (lo que vio el dueño) solo vale al repetir la petición tras su sí. Al crear, null es «no lo sé»; al cambiar, un error: borraría un dato.
  const raw = replay || _seen === undefined ? rest : { ...rest, _seen }, fields = isNew ? Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== null)) : raw;
  const cur = isNew || !livemode ? null : D.getCustomer(license.id, I.idOf(customer_id));
  if (!isNew && !cur) return customerNotFound;
  const err = I.check(fields, FIELDS);
  if (err) return err;
  const v = D.validateCustomer({ ...cur, ...fields });
  if (v.error) return I.bad(...(WHY[v.error] || [v.error, 'Dato del cliente no válido.']));
  const next = v.customer;
  const twin = livemode && next.tax_id && next.tax_id !== cur?.tax_id ? D.customerByTaxId(license.id, next.tax_id) : null;
  if (twin) return { status: 409, body: { error: 'customer_exists', customer_id: twin.id, message: `Ya hay un cliente con ese NIF en la libreta (${twin.name}). Para cambiar sus datos, envía ese customer_id.` } };

  if (isNew) {
    return Ctl.guarded({ ...ctx, tool: 'save_customer', area: 'other', payload: fields, summary: { customer: next.name, tax_id: next.tax_id, email: next.email } }, () => {
      const customer = livemode ? slim(D.createCustomer(license.id, fields).customer) : next;
      return { status: 200, body: { customer_id: customer.id, customer, created: true, saved: !!livemode } };
    });
  }
  const show = (x) => (x === '' ? null : x);
  const changes = Object.keys(FIELDS).map(field => ({ field, from: show(cur[field]), to: show(next[field]) })).filter(c => c.from !== c.to), changed = changes.map(c => c.field);
  if (replay && Sec.canonical(changes) !== Sec.canonical(_seen)) {
    return { status: 409, body: { error: 'customer_changed', message: 'Los datos del cliente han cambiado desde que se pidió el permiso, así que no se han tocado. Míralos otra vez y vuelve a pedirlo.' } };
  }
  if (!changed.length) return { status: 200, body: { customer_id: cur.id, customer: slim(cur), created: false, changed, saved: true } };
  const payload = { id: cur.id, changes };
  if (!replay) Ctl.forget(ctx, 'save_customer', payload); // si hay que cambiarlo otra vez, un resultado anterior ya no vale
  return Ctl.guarded({
    ...ctx, tool: 'save_customer', area: 'other', alwaysAsk: changes.some(c => c.field === 'email' || (ASKS.includes(c.field) && c.from !== null)), payload,
    body: { customer_id: cur.id, ...fields, _seen: changes }, summary: { customer: cur.name, tax_id: cur.tax_id, changes }
  }, () => {
    const out = D.updateCustomer(license.id, cur.id, fields);
    return out ? { status: 200, body: { customer_id: cur.id, customer: slim(out.customer), created: false, changed, saved: true } } : customerNotFound;
  });
}

/* ── Enviar una factura ── */
const AGAIN_MS = 24 * 3600 * 1000;
const sending = new Map(); // envío en curso por factura y destino: dos peticiones a la vez no mandan dos emails

/** Cuándo se envió a esa dirección, si fue en las últimas 24 horas (desde la web, una automatización o un agente), o null. */
function sentAt(license_id, invoice_id, to) {
  const last = D.listEvents(license_id, invoice_id).filter(e => e.type === 'emailed' && e.detail.split(' (')[0] === to).pop();
  const at = last ? `${last.created_at.replace(' ', 'T')}Z` : null;
  return at && Date.now() - Date.parse(at) < AGAIN_MS ? at : null;
}
const alreadySent = (sent_at, to) => ({ status: 409, body: { error: 'already_sent', sent_at, to, message: `Esa factura ya se envió a ${to} en las últimas 24 horas. Si el dueño quiere enviarla otra vez, repítelo con resend: true.` } });

const SEND = {
  to: I.rule('un email', (v) => typeof v === 'string' && v.length <= 160 && EMAIL.test(v.trim())), message: I.rule('un texto de hasta 1000 caracteres', (v) => typeof v === 'string' && v.length <= 1000),
  format: I.oneOf('ubl', 'facturae', 'facturx'), resend: I.bool
};

async function sendInvoice(ctx) {
  const { license, livemode, replay, ip, body = {} } = ctx;
  const { invoice_id, _saved, ...rest } = body, b = I.given(replay || _saved === undefined ? rest : { ...rest, _saved });
  const inv = S.find(license, I.idOf(invoice_id), livemode);
  if (!inv) return { status: 404, body: { error: 'not_found', message: 'No existe esa factura.' } };
  const err = I.check(b, SEND);
  if (err) return err;
  if (inv.status !== 'issued') return { status: 409, body: { error: 'invoice_cancelled', message: 'La factura está anulada: no se envía.' } };
  // El email de la ficha de hoy; si no tiene, el que llevaba la factura. Una de prueba nunca mira la libreta.
  const saved = ((livemode && customerNow(license.id, inv)?.email) || inv.customer?.email || '').toLowerCase();
  const to = String(b.to || saved).trim().toLowerCase(), other = to !== saved;
  if (!to) return { status: 409, body: { error: 'customer_email_missing', customer_id: inv.customer_id || null, message: 'Este cliente no tiene email. Guárdalo con save_customer, o di a quién se envía con «to».' } };
  if (replay && _saved && other) return { status: 409, body: { error: 'customer_email_changed', message: `El email del cliente ha cambiado desde que se pidió el permiso (ahora es ${saved || 'ninguno'}), así que no se ha enviado. Vuelve a pedirlo.` } };
  const message = String(b.message || '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim() || null, format = b.format || null, resend = b.resend === true;
  if (format) { const f = await S.renderFormat(license, inv, format); if (!f.file) return f; } // que no falle después de molestar al dueño
  const to_saved = replay ? _saved === true : !other; // lo que se le dijo al dueño del destino forma parte de lo que aprueba
  const payload = { invoice_id: inv.id, to, message, format, resend, to_saved };
  if (livemode && !replay) {
    const at = sentAt(license.id, inv.id, to);
    if (!at) Ctl.forget(ctx, 'send_invoice', payload); // un «enviada» sin recoger de hace más de un día no es la respuesta de hoy
    else if (!resend && !Ctl.asked(ctx, 'send_invoice', payload)) return alreadySent(at, to);
  }
  return Ctl.guarded({
    ...ctx, tool: 'send_invoice', area: 'invoices', amount: inv.total, alwaysAsk: other || !!message, payload, body: { invoice_id: inv.id, to, message, format, resend, _saved: to_saved },
    summary: { invoice: inv.number, customer: inv.customer?.name || '', total: inv.total, to, ...(!other ? {} : saved ? { saved_email: saved } : { no_saved_email: true }), message }
  }, async () => {
    if (!livemode) return { status: 200, body: { sent: false, to, test: true } };
    const key = `${license.id}:${inv.id}:${to}`;
    let twin = null;
    while (sending.has(key)) twin = await sending.get(key);
    const at = resend && twin?.status !== 200 ? null : sentAt(license.id, inv.id, to);
    if (at) return alreadySent(at, to);
    const job = sendEmail({ license, id: inv.id, body: { to, message, format }, ip });
    sending.set(key, job.catch(() => null));
    let out;
    try { out = await job; } finally { sending.delete(key); }
    return out.status === 200 ? { status: 200, body: { sent: true, invoice_id: inv.id, number: inv.number, to } } : out;
  });
}

module.exports = { list, getCustomer, save, sendInvoice };
