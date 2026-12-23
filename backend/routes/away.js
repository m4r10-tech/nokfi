/**
 * routes/away.js — S22 «Modo vacaciones».
 *   Con sesión (el dueño):
 *     GET    /api/away             la ausencia abierta, la última terminada y cómo están las automatizaciones
 *     POST   /api/away/check       { starts_on, ends_on, delegate?, automations? } → «antes de irte» y el ensayo; no guarda nada
 *     POST   /api/away             { starts_on, ends_on, owner_name?, delegate?: { name, email, cap }, automations? }
 *     PATCH  /api/away/:id         lo mismo, solo lo que cambie y solo antes de empezar
 *     POST   /api/away/:id/end     «ya he vuelto»
 *     DELETE /api/away/:id         cancelar
 *     POST   /api/away/:id/resend  otro email a la persona de confianza (el enlace anterior deja de valer)
 *   Con el enlace de esa persona (va en el # de la URL y viaja en el cuerpo). Uno malo, caducado o anulado: el mismo 404.
 *     POST   /api/away/link/view    { token }
 *     POST   /api/away/link/answer  { token, accept }
 */
'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const { requireLicense } = require('../middleware/requireLicense');
const Away = require('../services/away');

const router = express.Router();
const linkLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: process.env.NODE_ENV === 'production' ? 60 : 1000, standardHeaders: true, legacyHeaders: false,
  message: { error: 'rate_limited', message: 'Demasiadas peticiones. Inténtalo en unos minutos.' }
});
const noStore = (_req, res, next) => { res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }); next(); };
const handle = (fn) => async (req, res) => {
  try {
    const out = await fn({ license: req.license, ip: req.ip, id: /^\d{1,15}$/.test(req.params.id || '') ? Number(req.params.id) : -1, body: req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {} });
    return res.status(out.status).json(out.body);
  } catch (e) { console.error('[AWAY]', e.message); return res.status(500).json({ error: 'internal_error' }); }
};

router.post('/link/view', linkLimiter, noStore, handle(Away.linkView));
router.post('/link/answer', linkLimiter, noStore, handle(Away.linkAnswer));

router.use(requireLicense);
router.get('/', handle(Away.status));
router.post('/check', handle(Away.check));
router.post('/', handle(Away.create));
router.patch('/:id', handle(Away.update));
router.post('/:id/end', handle(Away.end));
router.delete('/:id', handle(Away.cancel));
router.post('/:id/resend', handle(Away.resend));

module.exports = router;
