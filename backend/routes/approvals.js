/**
 * routes/approvals.js — S21: aprobar o rechazar lo que espera el sí del dueño.
 *
 *   Con sesión:
 *     GET  /api/approvals               pendientes (agentes y automatizaciones)
 *     POST /api/approvals/:kind/:id     { approve }
 *   Con el enlace del email (el token es la credencial y va en el cuerpo):
 *     POST /api/approvals/link/view     { token }           qué se pide; no cambia nada
 *     POST /api/approvals/link/decide   { token, approve }  decide, una sola vez
 */

'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const { requireLicense } = require('../middleware/requireLicense');
const { getLicenseById } = require('../db/database');
const A = require('../db/agents');
const S = require('../services/approvals');
const Away = require('../services/away'); // S22

const router = express.Router();
const send = (res, out) => res.status(out.status).json(out.body);
const bad = (res) => res.status(400).json({ error: 'invalid_input', field: 'approve' });

const linkLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: process.env.NODE_ENV === 'production' ? 60 : 1000, standardHeaders: true, legacyHeaders: false,
  message: { error: 'rate_limited', message: 'Demasiadas peticiones. Inténtalo en unos minutos.' }
});

function byLink(req, res) {
  res.set('Cache-Control', 'no-store');
  const link = A.resolveApprovalLink(req.body?.token);
  const license = link && getLicenseById(link.license_id);
  // S22: el enlace de la persona de confianza solo vale mientras pueda decidir esto; si no, como uno caducado.
  const away = license && link.away_id ? Away.forLink(license, link) : null;
  if (!license || license.status !== 'active' || (link.away_id && !away)) { res.status(404).json({ error: 'approval_link_invalid', message: 'El enlace no es válido o ha caducado.' }); return null; }
  return { license, ...link, away };
}

router.post('/link/view', linkLimiter, (req, res) => {
  const l = byLink(req, res);
  if (!l) return;
  if (l.away) return res.json(l.away.view);
  const a = S.get(l.license.id, l.kind, l.ref_id);
  if (!a) return res.status(404).json({ error: 'approval_link_invalid' });
  const { id: _i, key_id: _k, ...view } = a;
  res.json(view);
});

router.post('/link/decide', linkLimiter, async (req, res) => {
  if (typeof req.body?.approve !== 'boolean') return bad(res);
  const l = byLink(req, res);
  if (l?.away) return send(res, await Away.decide(l.license, l.away, req.body.approve));
  if (l) send(res, await S.decide(l.license, l.kind, l.ref_id, req.body.approve, { ip: req.ip }));
});

router.get('/', requireLicense, (req, res) => res.json({ approvals: S.listPending(req.license.id) }));
router.post('/:kind/:id', requireLicense, async (req, res) => {
  if (typeof req.body?.approve !== 'boolean') return bad(res);
  send(res, await S.decide(req.license, req.params.kind, Number(req.params.id) || 0, req.body.approve, { ip: req.ip }));
});

module.exports = router;
