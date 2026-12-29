/**
 * services/invoicing/send.js — enviar una factura al cliente por email. Lo usan la
 * pantalla de Facturas y las automatizaciones (S21), con el mismo tope por cuenta.
 */
'use strict';

const D = require('../../db/invoicing');
const S = require('./index');
const { renderInvoicePdf } = require('./pdf');
const { sendInvoiceEmail } = require('../../utils/mailer');
const { audit } = require('../../db/database');
const Quota = require('../emailQuota');

const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/i;

/** body: { to?, message?, format? } → { status, body } */
async function sendInvoice({ license, id, body = {}, ip = null }) {
  const inv = D.getInvoice(license.id, id);
  if (!inv || !inv.livemode) return { status: 404, body: { error: 'not_found' } };
  if (inv.status !== 'issued') return { status: 409, body: { error: 'invoice_cancelled', message: 'No se envía una factura anulada.' } };
  const to = String(body.to || inv.customer?.email || '').trim().toLowerCase();
  if (!EMAIL.test(to)) return { status: 400, body: { error: 'invalid_input', field: 'to', message: 'Falta un email válido del cliente.' } };
  if (!Quota.allowSend(license.id)) return Quota.tooMany(license.id);
  const profile = D.getBillingProfile(license.id);
  const replyTo = profile.email || license.email;
  try {
    const format = ['ubl', 'facturae', 'facturx'].includes(body.format) ? body.format : null;
    const attachments = [];
    if (format) {
      const e = await S.einvoice({ license, id: inv.id, format });
      if (!e.file) return e;
      attachments.push({ filename: e.file.filename, content: Buffer.isBuffer(e.file.body) ? e.file.body : Buffer.from(e.file.body, 'utf8') });
    }
    // Factur-X ya es el PDF (con el XML dentro); con UBL/Facturae va también el PDF.
    if (format !== 'facturx') attachments.unshift({ filename: S.pdfName(inv), content: await renderInvoicePdf(inv, await S.pdfOptions(license, inv)) });
    const r = await sendInvoiceEmail({ to, replyTo, invoice: inv, message: body.message, attachments });
    if (r?.skipped) return { status: 503, body: { error: 'email_unavailable', message: 'El envío de emails no está disponible ahora mismo.' } };
    Quota.countSend(license.id);
    D.addEvent(license.id, inv.id, 'emailed', format ? `${to} (${format})` : to);
    require('../webhooks').emit(license.id, 'invoice.sent', { invoice_id: inv.id, number: inv.number, customer: inv.customer?.name || '', total: inv.total, to, format });
    audit('INVOICE_EMAILED', { license_id: license.id, ip, detail: `id=${inv.id}` });
    return { status: 200, body: { sent: true, to } };
  } catch (e) {
    console.error('[INVOICE_SEND]', e.message);
    return { status: 502, body: { error: 'email_failed', message: 'No se ha podido enviar el email. Inténtalo de nuevo.' } };
  }
}

module.exports = { sendInvoice, EMAIL };
