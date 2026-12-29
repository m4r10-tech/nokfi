/**
 * services/signIn.js — S24: todo lo que decide si alguien entra en una cuenta.
 *
 *   checkPassword      la contraseña, contando los fallos seguidos de esa cuenta, vengan de donde vengan.
 *   checkCode          el código de la verificación en dos pasos, si la cuenta la tiene (services/twoFactor.js).
 *   openSession        la sesión completa. Es el ÚNICO sitio que la crea (lo vigila test/session24-cuentas.tests.js) y, con la
 *                      verificación activada, se niega si checkCode no ha dado el visto bueno en esa misma petición: a quien se le
 *                      olvide pedir el código le sale un error, no una puerta abierta.
 *   openResumeSession  la de una cuenta bloqueada por impago: 2 horas y solo para pagar un plan.
 *
 * checkPassword y checkCode contestan ellos cuando la respuesta es no: `if (!checkCode(req, res, license, 'login')) return;`
 */

'use strict';

const { createSession, audit } = require('../db/database');
const S = require('../db/security');
const T = require('./twoFactor');
const { verifyPassword } = require('../utils/password');
const { securityNotice } = require('../utils/securityEmails');
const { bodyStr } = require('../utils/sanitize');

/** true = todavía no toca probar otra vez, y ya se ha contestado. Va antes de calcular nada. */
function tooSoon(res, license_id, kind) {
  const s = S.waitLeft(license_id, kind);
  if (s) res.status(429).set('Retry-After', String(s)).json({ error: 'too_many_attempts', message: `Demasiados intentos seguidos. Espera ${s} segundos.`, retry_after: s });
  return s > 0;
}

/** `kind`: 'login', o 'session' con la sesión ya abierta. `event`: cómo se apunta el fallo. */
function checkPassword(req, res, license, password, { event, kind = 'session', message = 'La contraseña no es correcta.' }) {
  if (tooSoon(res, license.id, kind)) return false;
  if (verifyPassword(bodyStr(password), license.password_hash)) {
    S.clearFailures(license.id, kind);
    return true;
  }
  S.addFailure(license.id, kind);
  audit(event, { license_id: license.id, ip: req.ip });
  res.status(401).json({ error: 'invalid_credentials', message });
  return false;
}

/**
 * El código que llega en `req.body.code`. Sin él contesta 200 `{ two_factor_required: true }`, y quien llama repite la misma petición
 * con el código: así se vuelve a mirar todo y no hay ningún estado a medias.
 * `path`: 'login', 'email' (restablecer o recuperar) o 'session'. Cada camino cuenta sus fallos: quien sabe la contraseña pero no
 * tiene el móvil no puede cerrarle al dueño la entrada por el correo.
 */
function checkCode(req, res, license, path) {
  if (!S.twoFactorOf(license.id)) return true;
  const code = bodyStr(req.body?.code).trim(), kind = `code_${path}`;
  if (!code) { res.json({ two_factor_required: true }); return false; }
  if (tooSoon(res, license.id, kind)) return false;
  const r = T.verify(license.id, code);
  if (r.ok) {
    S.clearFailures(license.id, kind);
    req.codeCheckedFor = license.id;
    if (r.recovery) {
      audit('TWO_FACTOR_RECOVERY_USED', { license_id: license.id, ip: req.ip, detail: `quedan=${r.left}` });
      securityNotice(license, 'code_used', { left: r.left });
    }
    return true;
  }
  if (r.used) {
    res.status(401).json({ error: 'two_factor_used', message: 'Ese código ya se ha usado. Espera a que tu app enseñe otro.' });
    return false;
  }
  const fails = S.addFailure(license.id, kind);
  audit('TWO_FACTOR_FAILED', { license_id: license.id, ip: req.ip, detail: path });
  if (fails === S.FREE_FAILS) securityNotice(license, 'code_failed');
  res.status(401).json({ error: 'two_factor_invalid', message: 'El código no es correcto.' });
  return false;
}

function openSession(req, license) {
  if (S.twoFactorOf(license.id) && req.codeCheckedFor !== license.id) throw new Error('Sesión sin comprobar el código de la verificación en dos pasos.');
  return createSession(license.id, req.ip);
}
const openResumeSession = (req, license) => createSession(license.id, req.ip, 'resume');

module.exports = { checkPassword, checkCode, openSession, openResumeSession };
