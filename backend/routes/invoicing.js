/**
 * routes/invoicing.js — sesión 11 (tanda 2): Finanzas › Facturas.
 *
 *   GET    /api/invoicing/settings            datos del emisor (+ lo que falta para facturar)
 *   PUT    /api/invoicing/settings
 *   GET    /api/invoicing/customers?q         libreta de clientes
 *   POST   /api/invoicing/customers
 *   PATCH  /api/invoicing/customers/:id
 *   DELETE /api/invoicing/customers/:id
 *   GET    /api/invoicing/invoices?from&to&status&q
 *   POST   /api/invoicing/invoices            emitir (con rectifies_id → rectificativa)
 *   GET    /api/invoicing/invoices/:id        detalle con líneas y eventos
 *   POST   /api/invoicing/invoices/:id/cancel { reason }  anular (nunca se borra)
 *   GET    /api/invoicing/invoices/:id/pdf
 *   POST   /api/invoicing/invoices/:id/send   { to?, message?, format? }  email al cliente con el PDF
 *   GET    /api/invoicing/invoices/:id/xml?format=ubl|facturae|facturx|cii   factura electrónica (tanda 3)
 *   POST   /api/invoicing/invoices/:id/status { status: rejected|accepted|paid|unpaid, reason?, date? }
 *   GET    /api/invoicing/verifactu?filter=all|pending|sent|errors   estado del envío a la AEAT y registros (tanda 4)
 *   GET    /api/invoicing/verifactu/chain     comprueba la cadena de huellas
 *   POST   /api/invoicing/verifactu/retry     reintenta ya los pendientes con error de envío
 *   POST   /api/invoicing/verifactu/records/:id/resubmit   subsana un registro rechazado
 *
 *   Presupuestos (S21): GET /quotes · POST /quotes · GET|PUT|DELETE /quotes/:id · POST /quotes/:id/status { status }
 *     GET /quotes/:id/pdf · POST /quotes/:id/send { to?, message? } · POST /quotes/:id/invoice  → factura, una sola vez
 *     Con enlace (S22): GET|POST|DELETE /quotes/:id/deal · POST /quotes/:id/deal/preview · POST /quotes/:id/deal/link
 *       POST /quotes/:id/deal/deposit { date } · PUT /quotes/:id/deal/delivered { date } · POST /quotes/:id/send { link: true }
 *   Se repiten (S21):   GET /recurring · POST /recurring { from_invoice_id, every_months, next_date, end_date?, auto?, send?, descriptions? }
 *     PATCH|DELETE /recurring/:id
 *
 * Todo scopeado por req.license.id (requireLicense).
 */

'use strict';

const express = require('express');
const { requireLicense } = require('../middleware/requireLicense');
const { idempotencyFor, INVOICE_TTL_HOURS } = require('../middleware/idempotency');
const D = require('../db/invoicing');
const S = require('../services/invoicing');
const M = require('../services/invoicing/model');
const { sendInvoice } = require('../services/invoicing/send');
const V = require('../db/verifactu');
const VF = require('../services/verifactu');
const P = require('../db/billing-plans');
const Quotes = require('../services/invoicing/quotes');
const Deals = require('../services/invoicing/deals');
const Recurring = require('../services/invoicing/recurring');

const safe = require('../utils/safeRoute');

const router = express.Router();
router.use(requireLicense);

const idOf = (req) => { const n = Number(req.params.id); return Number.isInteger(n) && n > 0 ? n : 0; };
const send = (res, out) => res.status(out.status).json(out.body);

/* ── Datos del emisor ── */
function settingsBody(license_id) {
  const p = D.getBillingProfile(license_id);
  const { license_id: _l, ...profile } = p;
  return { profile, missing: M.issuerMissing(D.issuerFromProfile(p)) };
}

router.get('/settings', (req, res) => res.json(settingsBody(req.license.id)));

router.put('/settings', (req, res) => {
  const out = D.saveBillingProfile(req.license.id, req.body && typeof req.body === 'object' ? req.body : {});
  if (out.error) return res.status(400).json(out);
  res.json(settingsBody(req.license.id));
});

/* ── Clientes ── */
router.get('/customers', (req, res) => res.json({ customers: D.listCustomers(req.license.id, req.query.q || '') }));

router.post('/customers', (req, res) => {
  const out = D.createCustomer(req.license.id, req.body || {});
  if (out.error) return res.status(400).json({ error: 'invalid_input', field: out.error });
  res.status(201).json(out);
});

router.patch('/customers/:id', (req, res) => {
  const out = D.updateCustomer(req.license.id, idOf(req), req.body || {});
  if (!out) return res.status(404).json({ error: 'not_found' });
  if (out.error) return res.status(400).json({ error: 'invalid_input', field: out.error });
  res.json(out);
});

router.delete('/customers/:id', (req, res) => {
  if (!D.deleteCustomer(req.license.id, idOf(req))) return res.status(404).json({ error: 'not_found' });
  res.json({ success: true });
});

/* ── Facturas ── */
router.get('/invoices', (req, res) => {
  const { from, to, status, q, limit } = req.query;
  res.json({ invoices: D.listInvoices(req.license.id, { from, to, status, q, limit: Math.min(Number(limit) || 500, 1000) }) });
});

// S15b T4 (sub7 A6): la web manda Idempotency-Key en cada intento de emitir o
// rectificar; un doble envío (red, reintento) devuelve la misma factura.
router.post('/invoices', idempotencyFor({ hours: INVOICE_TTL_HOURS }), (req, res) => send(res, S.issue({ license: req.license, body: req.body || {}, source: 'web', ip: req.ip })));

router.get('/invoices/:id', (req, res) => {
  const inv = D.getInvoice(req.license.id, idOf(req));
  if (!inv || !inv.livemode) return res.status(404).json({ error: 'not_found' });
  res.json({ invoice: inv, events: D.listEvents(req.license.id, inv.id), verifactu: V.recordsForInvoice(req.license.id, inv.id), customer_email: Recurring.customerNow(req.license.id, inv)?.email || '' });
});

router.post('/invoices/:id/cancel', (req, res) => send(res, S.cancel({ license: req.license, id: idOf(req), reason: req.body?.reason, ip: req.ip })));

router.get('/invoices/:id/pdf', safe(async (req, res) => {
  const out = await S.pdf({ license: req.license, id: idOf(req) });
  if (!out.file) return send(res, out);
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${out.file.filename}"`, 'Cache-Control': 'no-store' });
  res.send(out.file.body);
}));

router.get('/invoices/:id/xml', safe(async (req, res) => {
  const out = await S.einvoice({ license: req.license, id: idOf(req), format: req.query.format });
  if (!out.file) return send(res, out);
  res.set({ 'Content-Type': out.file.contentType, 'Content-Disposition': `attachment; filename="${out.file.filename}"`, 'Cache-Control': 'no-store' });
  res.send(out.file.body);
}));

router.post('/invoices/:id/status', (req, res) => send(res, S.setStatus({ license: req.license, id: idOf(req), body: req.body || {}, ip: req.ip })));

/* ── VERI*FACTU ── */
router.get('/verifactu', (req, res) => {
  const filter = ['pending', 'sent', 'errors'].includes(req.query.filter) ? req.query.filter : 'all';
  res.json({ ...VF.status(req.license.id), records: V.listRecords(req.license.id, { filter }) });
});

router.get('/verifactu/chain', (req, res) => res.json(V.verifyChain(req.license.id)));

router.post('/verifactu/retry', (req, res) => res.json({ queued: V.retryNow(req.license.id) }));

router.post('/verifactu/records/:id/resubmit', (req, res) => send(res, VF.resubmit(req.license.id, idOf(req))));

router.post('/invoices/:id/send', safe(async (req, res) => send(res, await sendInvoice({ license: req.license, id: idOf(req), body: req.body || {}, ip: req.ip }))));

/* ── Presupuestos (S21) ── */
const obj = (req) => (req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {});
const ctx = (req) => ({ license: req.license, id: idOf(req), body: obj(req), ip: req.ip });
router.get('/quotes', (req, res) => res.json({ quotes: P.listQuotes(req.license.id) }));
router.post('/quotes', (req, res) => send(res, Quotes.save({ license: req.license, body: obj(req) })));
router.get('/quotes/:id', (req, res) => {
  const q = P.getQuote(req.license.id, idOf(req));
  if (!q) return res.status(404).json({ error: 'not_found' });
  res.json(q);
});
// Con id 0 (no es un número) save() crearía uno nuevo.
router.put('/quotes/:id', (req, res) => (idOf(req) ? send(res, Quotes.save(ctx(req))) : res.status(404).json({ error: 'not_found' })));
router.delete('/quotes/:id', (req, res) => send(res, Quotes.remove(ctx(req))));
router.post('/quotes/:id/status', (req, res) => send(res, Quotes.setStatus({ ...ctx(req), status: obj(req).status })));
router.post('/quotes/:id/invoice', (req, res) => send(res, Quotes.toInvoice(ctx(req))));
router.post('/quotes/:id/send', safe(async (req, res) => send(res, await Quotes.send(ctx(req)))));
router.get('/quotes/:id/pdf', safe(async (req, res) => {
  const out = await Quotes.pdf(ctx(req));
  if (!out.file) return send(res, out);
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${out.file.filename}"`, 'Cache-Control': 'no-store' });
  res.send(out.file.body);
}));

/* ── El enlace del cliente (S22). Lo que hace el cliente va en routes/deals.js ── */
router.get('/quotes/:id/deal', (req, res) => send(res, Deals.ownerView(ctx(req))));
router.post('/quotes/:id/deal', (req, res) => send(res, Deals.save(ctx(req))));
router.delete('/quotes/:id/deal', (req, res) => send(res, Deals.cancel(ctx(req))));
router.post('/quotes/:id/deal/preview', (req, res) => send(res, Deals.preview(ctx(req))));
router.post('/quotes/:id/deal/link', (req, res) => send(res.set('Cache-Control', 'no-store'), Deals.link(ctx(req))));
router.post('/quotes/:id/deal/deposit', (req, res) => send(res, Deals.deposit(ctx(req))));
router.put('/quotes/:id/deal/delivered', (req, res) => send(res, Deals.delivered(ctx(req))));

/* ── Facturas que se repiten (S21) ── */
router.get('/recurring', (req, res) => res.json({ recurring: Recurring.list(req.license) }));
router.post('/recurring', (req, res) => send(res, Recurring.create(ctx(req))));
router.patch('/recurring/:id', (req, res) => send(res, Recurring.update(ctx(req))));
router.delete('/recurring/:id', (req, res) => send(res, Recurring.remove(ctx(req))));

module.exports = router;
