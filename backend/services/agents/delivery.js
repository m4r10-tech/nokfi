/**
 * services/agents/delivery.js — S23: a quién llega lo que una IA envía.
 *
 * Un email que escribió una IA puede venir de un texto que la ha engañado. Mientras el dueño no lo dé por bueno,
 * enviar ahí pide permiso siempre. Lo da por bueno al guardarlo él en la web o al aprobar un envío a esa dirección.
 * Lo usan send_invoice, issue_invoice con send, send_quote, invoice_quote, send_reminder y save_recurring_invoice.
 * S24: y lo que Nokfi envía por su cuenta (services/automations), que si no llegaría a donde dijo la IA sin que nadie lo mirase.
 */
'use strict';

const A = require('../../db/agents');
const D = require('../../db/invoicing');
const { getDB } = require('../../db/database');
const { EMAIL } = require('../invoicing/send');

/** ¿Quien llama es una IA? Por el MCP o con una clave configurada como agente. Al repetir tras el sí del dueño, también. */
const byAi = (ctx) => !!(ctx.mcp || ctx.replay || (ctx.apiKey && A.getProfile(ctx.apiKey.id)));

/** El email de un cliente para un documento suyo: el de su ficha de hoy; si no tiene, el que lleva el documento. */
function savedEmail(license, livemode, kind, doc) {
  const card = livemode && doc.customer_id ? D.getCustomer(license.id, doc.customer_id) : null;
  if (card?.email) return { email: card.email.toLowerCase(), unconfirmed: D.emailUnconfirmed('customer', license.id, card.id) };
  const email = (doc.customer?.email || '').toLowerCase();
  return { email, unconfirmed: !!email && livemode && D.emailUnconfirmed(kind, license.id, doc.id) };
}

/** Lo que ve el dueño del destino. `other`: no es el guardado. `unconfirmed`: lo escribió una IA. */
const toSummary = ({ saved, other, unconfirmed }) => ({ ...(!other ? {} : saved ? { saved_email: saved } : { no_saved_email: true }), ...(unconfirmed ? { unconfirmed_email: true } : {}) });

/** `to`: otra dirección que pide el agente. → { saved, to, other, unconfirmed, ask } */
function destination(license, livemode, kind, doc, to) {
  const s = savedEmail(license, livemode, kind, doc), dest = String(to || s.email).trim().toLowerCase(), other = dest !== s.email, unconfirmed = !other && s.unconfirmed;
  return { saved: s.email, to: dest, other, unconfirmed, ask: other || unconfirmed };
}

/** El dueño ha aprobado enviar ahí: esa dirección ya vale para ese cliente. */
const confirm = (license, kind, doc, email) => D.confirmEmail(license.id, { customer_id: doc.customer_id || null, kind, id: doc.id, email });

/** ¿El dueño conoce esa dirección? Está en la ficha de un cliente que ha dado por buena, o en un apunte cuyo email no puso una IA. */
function known(license, email) {
  const to = String(email || '').trim().toLowerCase();
  return !!to && !!getDB().prepare(`SELECT 1 WHERE EXISTS (SELECT 1 FROM customers WHERE license_id = @id AND lower(email) = @to AND email_unconfirmed = 0)
    OR EXISTS (SELECT 1 FROM ledger_entries l LEFT JOIN invoices i ON i.id = l.invoice_id WHERE l.license_id = @id AND lower(l.party_email) = @to
      AND NOT (coalesce(i.email_unconfirmed, 0) = 1 AND lower(coalesce(json_extract(i.customer_json, '$.email'), '')) = @to))`).get({ id: license.id, to });
}

/** S24: ¿ese email de una factura o un presupuesto sigue sin dar por bueno? Vale también si el dueño lo ha guardado él en la ficha del cliente. */
function doubtful(license, kind, doc, email) {
  if (!email || !D.emailUnconfirmed(kind, license.id, doc.id)) return false;
  const card = doc.customer_id ? D.getCustomer(license.id, doc.customer_id) : null;
  return !card || card.email.toLowerCase() !== email.toLowerCase() || D.emailUnconfirmed('customer', license.id, card.id);
}

const messageOf = (v) => String(v || '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim() || null;

/* Dos peticiones a la vez no mandan dos emails: la segunda espera y ve (`twin`) si alguna de las de delante lo envió. */
const busy = new Map();
async function oneAtATime(key, fn) {
  let twin = null;
  while (busy.has(key)) { const r = await busy.get(key); if (r?.status === 200) twin = r; }
  const job = fn(twin);
  busy.set(key, job.catch(() => null));
  try { return await job; } finally { busy.delete(key); }
}

const AGAIN_MS = 24 * 3600 * 1000;
/** Fecha de SQLite → ISO si fue en las últimas 24 horas, o null. */
function recent(sqlDate) {
  const at = sqlDate ? `${sqlDate.replace(' ', 'T')}Z` : null;
  return at && Date.now() - Date.parse(at) < AGAIN_MS ? at : null;
}

module.exports = { byAi, savedEmail, destination, toSummary, confirm, known, doubtful, messageOf, oneAtATime, recent, EMAIL };
