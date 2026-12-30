/**
 * routes/security.js — S24: la seguridad de la cuenta, con la sesión abierta (Configuración › Seguridad).
 *
 *   GET    /api/security                      si tiene la verificación en dos pasos, y cuántas claves y apps entran sin contraseña
 *                                             (y los webhooks que siguen mandando datos y puso una clave)
 *   POST   /api/security/confirm              { password } → esta sesión queda confirmada 10 minutos (middleware/requireConfirmed.js)
 *   DELETE /api/security/access               corta todas las claves de API y todas las apps conectadas, y apaga esos webhooks
 *   POST   /api/security/email                { password, code?, email } → manda un enlace al nuevo y avisa al de ahora
 *   POST   /api/security/two-factor/setup     { password } → { qr, secret, uri } para la app del móvil; vale 10 minutos
 *   POST   /api/security/two-factor/enable    { code } → activada, con sus 10 códigos de recuperación (solo salen aquí)
 *   POST   /api/security/two-factor/codes     { password, code } → 10 códigos nuevos; los de antes dejan de valer
 *   POST   /api/security/two-factor/disable   { password, code }
 *
 * El código vale de la app o de recuperación. Las claves de API y las apps ya conectadas no lo piden nunca: la web lo dice.
 */

'use strict';

const express = require('express');
const { requireLicense } = require('../middleware/requireLicense');
const { audit, confirmSession, deleteOtherSessions } = require('../db/database');
const { listApiKeys, revokeApiKey } = require('../db/apikeys');
const O = require('../db/oauth');
const W = require('../db/webhooks');
const S = require('../db/security');
const T = require('../services/twoFactor');
const Email = require('../services/accountEmail');
const { checkPassword, checkCode } = require('../services/signIn');
const { securityNotice } = require('../utils/securityEmails');
const { bodyStr } = require('../utils/sanitize');
const safe = require('../utils/safeRoute');

const router = express.Router();
router.use(requireLicense, (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

const alreadyOn = (res) => res.status(409).json({ error: 'two_factor_on', message: 'La verificación en dos pasos ya está activada.' });
/** Para quitarla o cambiar los códigos: tiene que estar activada, y hacen falta la contraseña y un código. */
function passwordAndCode(req, res, next) {
  if (!S.twoFactorOf(req.license.id)) return res.status(409).json({ error: 'two_factor_off', message: 'La verificación en dos pasos no está activada.' });
  if (checkPassword(req, res, req.license, req.body?.password, { event: 'TWO_FACTOR_PASSWORD_FAILED' }) && checkCode(req, res, req.license, 'session')) next();
}

router.get('/', (req, res) => {
  const two_factor = S.twoFactorStatus(req.license.id);
  if (two_factor.enabled) two_factor.codes_left = S.codesLeft(req.license.id);
  res.json({ two_factor, ...S.accessCounts(req.license.id), webhooks: W.activeByKeys(req.license.id).length, email_change: Email.pending(req.license) });
});

router.post('/confirm', (req, res) => {
  if (!checkPassword(req, res, req.license, req.body?.password, { event: 'CONFIRM_FAILED' })) return;
  confirmSession(req.session.id);
  res.json({ success: true });
});

router.post('/email', safe(async (req, res) => {
  if (!checkPassword(req, res, req.license, req.body?.password, { event: 'EMAIL_CHANGE_PASSWORD_FAILED' }) || !checkCode(req, res, req.license, 'session')) return;
  const out = await Email.request(req.license, req.body?.email, req.ip);
  res.status(out.status || 200).json(out.body);
}));

router.delete('/access', (req, res) => {
  const id = req.license.id, { keys, apps } = S.accessCounts(id);
  for (const k of listApiKeys(id)) if (!k.oauth && k.mode === 'live') revokeApiKey(id, k.id);
  for (const a of O.listConnections(id)) if (a.mode === 'live') O.revokeConnection(a.id, id);
  const webhooks = W.disableByKey(id);
  audit('ACCESS_CUT', { license_id: id, ip: req.ip, detail: `claves=${keys} apps=${apps} webhooks=${webhooks}` });
  res.json({ success: true, keys, apps, webhooks });
});

router.post('/two-factor/setup', safe(async (req, res) => {
  if (S.twoFactorOf(req.license.id)) return alreadyOn(res);
  if (!checkPassword(req, res, req.license, req.body?.password, { event: 'TWO_FACTOR_PASSWORD_FAILED' })) return;
  const setup = await T.begin(req.license);
  if (!setup) return alreadyOn(res);
  res.json(setup);
}));

router.post('/two-factor/enable', (req, res) => {
  const { license } = req;
  if (S.twoFactorOf(license.id)) return alreadyOn(res);
  const { codes, error } = T.enable(license.id, bodyStr(req.body?.code));
  if (error) return res.status(400).json({ error, message: error === 'two_factor_expired' ? 'Han pasado más de 10 minutos. Empieza otra vez.' : 'El código no es correcto.' });
  deleteOtherSessions(license.id, req.headers.authorization.slice(7).trim());
  audit('TWO_FACTOR_ON', { license_id: license.id, ip: req.ip });
  securityNotice(license, 'on');
  res.json({ success: true, codes });
});

router.post('/two-factor/codes', passwordAndCode, (req, res) => {
  const codes = T.renewCodes(req.license.id);
  audit('TWO_FACTOR_NEW_CODES', { license_id: req.license.id, ip: req.ip });
  securityNotice(req.license, 'codes');
  res.json({ success: true, codes });
});

router.post('/two-factor/disable', passwordAndCode, (req, res) => {
  S.removeTwoFactor(req.license.id);
  audit('TWO_FACTOR_OFF', { license_id: req.license.id, ip: req.ip });
  securityNotice(req.license, 'off');
  res.json({ success: true });
});

module.exports = router;
