/**
 * routes/passports.js — S20 (fase 10): pasaporte financiero firmado.
 *
 *   Con sesión:
 *     POST   /api/passports          { claims, name?, include_tax_id? } → crea (solo Pro y Max)
 *     GET    /api/passports          mis pasaportes (con el JSON firmado)
 *     DELETE /api/passports/:id      revoca (efecto inmediato)
 *   Público (noindex, límite propio por IP):
 *     GET    /api/passports/verify/:id   válido / caducado / revocado; 404 si no existe
 *     POST   /api/passports/verify       { passport } → firma, caducidad y revocación
 *
 * Listar y revocar valen en cualquier plan: quien baja a Mini tiene que poder ver
 * y revocar lo que dejó publicado.
 */

'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const { requireLicense } = require('../middleware/requireLicense');
const { API_PLANS } = require('../middleware/requireApiKey');
const { audit } = require('../db/database');
const P = require('../db/passports');
const Pass = require('../services/passports');

const router = express.Router();

const verifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 60 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'rate_limited' }
});
const publicHeaders = (_req, res, next) => { res.set('X-Robots-Tag', 'noindex, nofollow'); res.set('Cache-Control', 'no-store'); next(); };
const send = (res, out) => res.status(out.status).json(out.body);

router.get('/verify/:id', publicHeaders, verifyLimiter, (req, res) => send(res, Pass.verifyById(req.params.id)));
router.post('/verify', publicHeaders, verifyLimiter, (req, res) => {
  const b = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  send(res, Pass.verifyDocument(b.passport));
});

router.post('/', requireLicense, (req, res) => {
  if (!API_PLANS.includes(req.license.plan)) return res.status(403).json({ error: 'plan_required', message: 'El pasaporte financiero es de los planes Pro y Max.' });
  const b = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  const out = Pass.create(req.license, b);
  if (out.status === 201) audit('PASSPORT_CREATED', { license_id: req.license.id, ip: req.ip, detail: `id=${out.body.passport.id.slice(0, 10)}…` });
  send(res, out);
});

router.get('/', requireLicense, (req, res) => res.json({ passports: P.listPassports(req.license.id, { withDocument: true }) }));

router.delete('/:id', requireLicense, (req, res) => {
  const out = P.revokePassport(req.license.id, req.params.id);
  if (!out) return res.status(404).json({ error: 'passport_not_found' });
  audit('PASSPORT_REVOKED', { license_id: req.license.id, ip: req.ip, detail: `id=${out.id.slice(0, 10)}…` });
  res.json({ passport: out });
});

module.exports = router;
