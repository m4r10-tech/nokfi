/**
 * routes/withdrawal.js — S24: desistir del contrato con Nokfi (página /app/desistir). Las reglas están en services/withdrawals.js.
 *
 *   GET  /api/withdrawal/info     (sin sesión) ?lang= → su derecho y el modelo de formulario, con el texto oficial
 *   GET  /api/withdrawal          (sesión) de qué puede desistir, hasta cuándo y cuánto se le devuelve
 *   POST /api/withdrawal          (sesión) { contract, name, lang } → desiste en el momento
 *   POST /api/withdrawal/request  (sin sesión) { contract, name, email, lang } → se apunta y se avisa; siempre contesta lo mismo,
 *                                 tenga cuenta o no ese correo
 */

'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const { requireLicense } = require('../middleware/requireLicense');
const { buyerOf, listContracts, withdraw, requestByForm, personName } = require('../services/withdrawals');
const { legalInfo } = require('../utils/withdrawalEmails');
const { isEmail } = require('../utils/email');
const { bodyStr } = require('../utils/sanitize');
const safe = require('../utils/safeRoute');

const router = express.Router();
const formLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 5, standardHeaders: true, legacyHeaders: false, message: { error: 'rate_limited' } });

router.get('/info', (req, res) => res.json({ info: legalInfo(req.query.lang) }));

router.get('/', requireLicense, safe(async (req, res) => {
  res.json({ buyer: buyerOf(req.license), email: req.license.email, contracts: await listContracts(req.license) });
}));

router.post('/', requireLicense, safe(async (req, res) => {
  const { status, body } = await withdraw(req.license, { contract: bodyStr(req.body?.contract), name: req.body?.name, lang: req.body?.lang }, req.ip);
  res.status(status).json(body);
}));

router.post('/request', formLimiter, (req, res) => {
  const name = personName(req.body?.name), email = bodyStr(req.body?.email).trim().toLowerCase();
  if (name.length < 2) return res.status(400).json({ error: 'name_required' });
  if (!isEmail(email)) return res.status(400).json({ error: 'invalid_email' });
  requestByForm({ name, email, contract: req.body?.contract === 'pack' ? 'pack' : 'plan', lang: req.body?.lang }, req.ip);
  res.json({ received: true });
});

module.exports = router;
