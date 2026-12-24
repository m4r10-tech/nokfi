/**
 * routes/deals.js — S22: lo que hace el cliente con el enlace de un presupuesto. Sin cuenta ni sesión.
 * El enlace es la credencial: va en el # de la URL (no llega al servidor ni a sus registros) y viaja
 * en el cuerpo. Uno malo, caducado, anulado o de nadie contesta siempre el mismo 404.
 *
 *   POST /api/deals/view      { token, lang? }
 *   POST /api/deals/ask       { token, total }                       pide otro precio
 *   POST /api/deals/propose   { token, total, name, email, message? } se lo pasa a la empresa
 *   POST /api/deals/accept    { token, option, total, name, email, tax_id?, address?, postal_code?, city?, start_early? }
 *   POST /api/deals/decline   { token }
 *   POST /api/deals/withdraw  { token, name, email }                 desiste (particulares)
 *   POST /api/deals/pdf       { token }
 */
'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const Deals = require('../services/invoicing/deals');

const router = express.Router();
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: process.env.NODE_ENV === 'production' ? 60 : 1000, standardHeaders: true, legacyHeaders: false,
  message: { error: 'rate_limited', message: 'Demasiadas peticiones. Inténtalo en unos minutos.' }
});
router.use(limiter, (_req, res, next) => { res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }); next(); });

const handle = (fn) => async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
    const out = await require('../services/events').as({ source: 'customer' }, () => fn({ body })); // S23: en los avisos, lo ha hecho el cliente
    if (!out.file) return res.status(out.status).json(out.body);
    res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${out.file.filename}"` });
    return res.send(out.file.body);
  } catch (e) { console.error('[DEALS]', e.message); return res.status(500).json({ error: 'internal_error' }); }
};
for (const action of ['view', 'ask', 'propose', 'accept', 'decline', 'withdraw', 'pdf']) router.post(`/${action}`, handle(Deals[action]));

module.exports = router;
