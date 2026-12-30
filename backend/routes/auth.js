/**
 * routes/auth.js
 *
 * Modelo de login (Fase 2 — fingerprint → contraseña): Email + Clave
 * (XXXX-XXXX-XXXX-XXXX) + Contraseña (scrypt). El anti-sharing que aportaba
 * el device-fingerprint se delega en la cuota diaria de IA por licencia.
 *
 * Endpoints:
 *   POST /api/auth/activate              → primer login: setea la contraseña elegida
 *   POST /api/auth/login                 → login con contraseña ya seteada
 *   POST /api/auth/verify                → comprobar si un token sigue siendo válido
 *   POST /api/auth/logout                → cerrar sesión actual
 *   POST /api/auth/request-password-reset → solicitar token de reset (envía email)
 *   POST /api/auth/confirm-password-reset → confirmar reset con el token + nueva contraseña
 *   POST /api/auth/request-recovery       → recuperación por email: envía OTP de 6 dígitos
 *   POST /api/auth/verify-recovery-otp    → verifica el OTP y revela las claves + recovery_token
 *   POST /api/auth/resend-recovered-keys  → reenvía las claves por email (recovery_token vivo)
 *   POST /api/auth/confirm-recovery       → cambio de contraseña opcional tras el OTP
 *   POST /api/auth/reveal-key            → (auth) revelar la clave sabiendo la contraseña
 *   POST /api/auth/change-password       → (auth) cambiar la contraseña
 *
 * S24: con la verificación en dos pasos activada, los cuatro caminos que dan sesión (activar, entrar, restablecer y recuperar)
 * contestan 200 { two_factor_required: true } hasta que la misma petición llega con `code`. Lo demás de esa función, en
 * routes/security.js; quién puede abrir una sesión, en services/signIn.js.
 */

'use strict';

const express = require('express');
const router = express.Router();

const {
  getLicenseByEmailAndKey,
  getLicenseById,
  setPasswordHash,
  canResetPassword,
  markPasswordReset,
  getSession,
  deleteSession,
  deleteSessionsForLicense,
  deleteOtherSessions,
  invalidatePendingPasswordTokens,
  createResetToken,
  consumeResetToken,
  peekResetToken,
  createOtp,
  verifyOtp,
  logAuthRequest,
  countAuthRequests,
  getActiveLicensesByEmail,
  OTP_MAX_PER_HOUR,
  OTP_MAX_PER_DAY,
  RESET_MAX_PER_HOUR,
  audit
} = require('../db/database');

const { hashPassword, isPasswordSet } = require('../utils/password');
const { checkPassword, checkCode, openSession, openResumeSession } = require('../services/signIn');
const { clearFailures, accessCounts } = require('../db/security');
const { securityNotice } = require('../utils/securityEmails');

const { sanitizeFreeText, bodyStr } = require('../utils/sanitize'); // antes definido aquí abajo
const { isEmail } = require('../utils/email');
const Email = require('../services/accountEmail');
const { payToReturn, canRecover } = require('../db/billing');
const safe = require('../utils/safeRoute');
const { sendPasswordResetEmail, sendPasswordResetLimitEmail, sendRecoveryOtpEmail, sendRecoveredKeysEmail } = require('../utils/mailer');
const { aiQuotaForPlan } = require('../db/database');
const { buyerOf, withdrawalUntil } = require('../services/withdrawals');

const KEY_REGEX = /^[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/i;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 256;

/** Validaciones de longitud/formato comunes a todos los puntos donde llega una contraseña. */
function validatePassword(plain) {
  if (typeof plain !== 'string' || plain.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, status: 400, body: { error: 'weak_password', message: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.` } };
  }
  if (plain.length > MAX_PASSWORD_LENGTH) {
    return { ok: false, status: 400, body: { error: 'weak_password', message: 'La contraseña es demasiado larga.' } };
  }
  return { ok: true };
}

/**
 * Sanitización defensiva de texto libre (device_name viaja al frontend como
 * texto y a emails ya escapados). Mismo razonamiento que antes.
 */
/* ──────────────────────────────────────────────────────────
   Helper interno: valida email + clave (sin fingerprint).
   Devuelve { email, license_key, password, device_name } o { error }.
────────────────────────────────────────────────────────── */
function validateCredentials(body) {
  const email = bodyStr(body.email).trim().toLowerCase();
  const license_key = bodyStr(body.license_key).trim().toUpperCase();
  const password = body.password;
  const device_name = sanitizeFreeText(bodyStr(body.device_name)).slice(0, 120);

  if (!email || !isEmail(email)) {
    return { error: { status: 400, body: { error: 'invalid_email', message: 'Email no válido.' } } };
  }
  if (!license_key || !KEY_REGEX.test(license_key)) {
    return { error: { status: 400, body: { error: 'invalid_key_format', message: 'Formato de clave inválido. Usa XXXX-XXXX-XXXX-XXXX.' } } };
  }
  const pwdCheck = validatePassword(password);
  if (!pwdCheck.ok) return { error: pwdCheck };
  return { email, license_key, password, device_name };
}

/* ──────────────────────────────────────────────────────────
   POST /api/auth/activate
   Primer login: la licencia aún no tiene contraseña. El usuario la elige aquí.
   Body: { email, license_key, password, device_name? }
────────────────────────────────────────────────────────── */
router.post('/activate', (req, res) => {
  const parsed = validateCredentials(req.body || {});
  if (parsed.error) return res.status(parsed.error.status).json(parsed.error.body);

  const { email, license_key, password, device_name } = parsed;
  const ip = req.ip;
  const license = getLicenseByEmailAndKey(email, license_key);

  if (!license) {
    audit('ACTIVATION_FAILED_NOT_FOUND', { ip, detail: `email=${email}` });
    return res.status(404).json({ error: 'not_found', message: 'Email o clave de licencia incorrectos.' });
  }

  // S15b T4 (borde del lote 2): alta con una tarjeta que ya tuvo trial cuyo
  // primer cobro falla → la licencia nace bloqueada por impago y sin contraseña.
  // Se deja elegir la contraseña y se responde como el login de una cuenta
  // bloqueada (403 account_blocked + sesión que solo sirve para reanudar), así
  // llega a la pantalla de pagar un plan.
  if (license.status !== 'active' && license.blocked_reason === 'payment_failed' && license.status !== 'revoked') {
    if (isPasswordSet(license)) {
      // Ya tiene contraseña: que entre por /login (allí ve la pantalla de reanudar).
      return res.status(409).json({ error: 'already_activated', message: 'Esta licencia ya tiene una contraseña. Usa la opción de iniciar sesión, o restablece la contraseña si la has olvidado.' });
    }
    if (!checkCode(req, res, license, 'login')) return;
    setPasswordHash(license.id, hashPassword(password), device_name || '');
    const { token } = openResumeSession(req, license);
    audit('ACTIVATION_BLOCKED_PAYMENT_FAILED', { license_id: license.id, ip });
    return res.status(403).json({ error: 'account_blocked', reason: 'payment_failed', resume_token: token, email: license.email, plan: license.plan, buyer: buyerOf(license) });
  }

  if (license.status !== 'active') {
    audit('ACTIVATION_FAILED_INACTIVE', { license_id: license.id, ip, detail: `status=${license.status}` });
    const message = license.status === 'revoked'
      ? 'Esta licencia ha sido revocada.'
      : 'Esta licencia está suspendida. Contacta con soporte.';
    return res.status(403).json({ error: 'license_inactive', message });
  }

  // Si ya tiene contraseña, esto no es una activación — debe usar /login
  if (isPasswordSet(license)) {
    audit('ACTIVATION_FAILED_PASSWORD_ALREADY_SET', { license_id: license.id, ip });
    return res.status(409).json({
      error: 'already_activated',
      message: 'Esta licencia ya tiene una contraseña. Usa la opción de iniciar sesión, o restablece la contraseña si la has olvidado.'
    });
  }

  // Seteo inicial de contraseña
  if (!checkCode(req, res, license, 'login')) return;
  setPasswordHash(license.id, hashPassword(password), device_name || '');
  const { token, expires_at } = openSession(req, license);
  // S24: si soporte le quitó la contraseña, esto no es un alta: se avisa como en cualquier cambio.
  if (license.last_password_reset) securityNotice(license, 'password', accessCounts(license.id));

  audit('ACTIVATION_SUCCESS', { license_id: license.id, ip, detail: `device_name=${device_name || ''}` });

  const updatedLicense = getLicenseById(license.id);
  res.status(201).json({ success: true, token, expires_at, license: publicLicenseView(updatedLicense) });
});

/* ──────────────────────────────────────────────────────────
   POST /api/auth/login
   Login con contraseña ya seteada.
   Body: { email, license_key, password }
────────────────────────────────────────────────────────── */
router.post('/login', (req, res) => {
  // Validamos email+key; la contraseña la validamos suavemente (solo longitud mínima)
  // para no filtrar si la cuenta existe antes de la verificación.
  const email = bodyStr(req.body?.email).trim().toLowerCase();
  const license_key = bodyStr(req.body?.license_key).trim().toUpperCase();
  const password = req.body?.password;

  if (!email || !isEmail(email) || !license_key || !KEY_REGEX.test(license_key) || typeof password !== 'string' || password.length === 0) {
    return res.status(400).json({ error: 'invalid_input', message: 'Email, clave o contraseña inválidos.' });
  }

  const ip = req.ip;
  const license = getLicenseByEmailAndKey(email, license_key);

  if (!license) {
    audit('LOGIN_FAILED_NOT_FOUND', { ip, detail: `email=${email}` });
    return res.status(401).json({ error: 'invalid_credentials', message: 'Email, clave o contraseña incorrectos.' });
  }

  const wrong = { event: 'LOGIN_FAILED_WRONG_PASSWORD', kind: 'login', message: 'Email, clave o contraseña incorrectos.' };
  if (license.status !== 'active') {
    // S15b (U4): bloqueada por una renovación rechazada. Solo con la contraseña
    // correcta se dice que está bloqueada y se da una sesión que únicamente sirve
    // para pagar un plan nuevo (POST /api/payments/stripe/resume-checkout).
    // S24: igual con quien canceló y se le acabó el plan: con su contraseña puede volver a pagar y sigue con sus datos.
    const reason = payToReturn(license);
    if (reason && isPasswordSet(license)) {
      if (!checkPassword(req, res, license, password, wrong)) return;
      audit(reason === 'payment_failed' ? 'LOGIN_BLOCKED_PAYMENT_FAILED' : 'LOGIN_PLAN_ENDED', { license_id: license.id, ip });
      return res.status(403).json({ error: 'account_blocked', ...toPay(req, license) });
    }
    audit('LOGIN_FAILED_INACTIVE', { license_id: license.id, ip, detail: `status=${license.status}` });
    // Bloqueada sin contraseña todavía (nunca activada): como en una cuenta
    // activa sin contraseña, se invita a activar (el par email+clave ya es válido).
    if (license.blocked_reason === 'payment_failed' && license.status !== 'revoked' && !isPasswordSet(license)) {
      return res.status(409).json({ error: 'not_activated', message: 'Esta licencia aún no tiene contraseña. Usa la opción de activación inicial.' });
    }
    // Mensaje genérico para no revelar que SÍ existe la cuenta pero está inactiva vía credenciales.
    return res.status(401).json({ error: 'invalid_credentials', message: 'Email, clave o contraseña incorrectos.' });
  }

  // Licencia migrada sin contraseña, o nunca activada → invita a activar.
  // #15 (sesión 2) — decisión deliberada: este 409 es un mini-oráculo (delata
  // que el par email+clave existe pero sin contraseña), pero se MANTIENE porque
  // en este punto el caller ya demostró conocer el par válido — la única info
  // nueva es "no hay contraseña puesta", que es justo lo que el usuario legítimo
  // necesita para entrar por el flujo de activación. Cambiarlo a 401 genérico
  // dejaría a esos usuarios sin camino de recuperación usable.
  if (!isPasswordSet(license)) {
    audit('LOGIN_FAILED_NOT_ACTIVATED', { license_id: license.id, ip });
    return res.status(409).json({
      error: 'not_activated',
      message: 'Esta licencia aún no tiene contraseña. Usa la opción de activación inicial.'
    });
  }

  if (!checkPassword(req, res, license, password, wrong) || !checkCode(req, res, license, 'login')) return;

  const { token, expires_at } = openSession(req, license);
  audit('LOGIN_SUCCESS', { license_id: license.id, ip });

  res.json({ success: true, token, expires_at, license: publicLicenseView(license) });
});

/* ──────────────────────────────────────────────────────────
   POST /api/auth/verify
   Header: Authorization: Bearer <token>
────────────────────────────────────────────────────────── */
router.post('/verify', (req, res) => {
  const authHeader = req.headers['authorization'] || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  if (!token) return res.status(401).json({ valid: false, error: 'no_token' });

  const session = getSession(token);
  if (!session) return res.status(401).json({ valid: false, error: 'session_invalid' });

  const license = getLicenseById(session.license_id);
  if (!license || license.status !== 'active') {
    return res.status(403).json({ valid: false, error: 'license_inactive' });
  }

  res.json({ valid: true, license: publicLicenseView(license) });
});

/* ──────────────────────────────────────────────────────────
   POST /api/auth/logout
   Header: Authorization: Bearer <token>
────────────────────────────────────────────────────────── */
router.post('/logout', (req, res) => {
  const authHeader = req.headers['authorization'] || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  if (!token) return res.status(400).json({ error: 'no_token' });

  const session = getSession(token, { resume: true });
  if (session) {
    deleteSession(token);
    audit('LOGOUT', { license_id: session.license_id, ip: req.ip });
  }

  res.json({ success: true });
});

/* ──────────────────────────────────────────────────────────
   POST /api/auth/reveal-key  (auth: Bearer)
   Revela la clave de licencia tras re-introducir la contraseña.
   Body: { password }
────────────────────────────────────────────────────────── */
router.post('/reveal-key', (req, res) => {
  const authHeader = req.headers['authorization'] || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!token) return res.status(401).json({ error: 'auth_required' });

  const session = getSession(token);
  if (!session) return res.status(401).json({ error: 'session_invalid' });

  const license = getLicenseById(session.license_id);
  if (!license || license.status !== 'active') {
    return res.status(403).json({ error: 'license_inactive' });
  }
  if (!isPasswordSet(license)) {
    return res.status(409).json({ error: 'not_activated' });
  }

  if (!checkPassword(req, res, license, req.body?.password, { event: 'REVEAL_KEY_FAILED' })) return;

  audit('REVEAL_KEY_SUCCESS', { license_id: license.id, ip: req.ip });
  res.json({ key: license.key });
});

/* ──────────────────────────────────────────────────────────
   POST /api/auth/change-password  (auth: Bearer)
   Body: { current_password, new_password }
────────────────────────────────────────────────────────── */
router.post('/change-password', (req, res) => {
  const authHeader = req.headers['authorization'] || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!token) return res.status(401).json({ error: 'auth_required' });

  const session = getSession(token);
  if (!session) return res.status(401).json({ error: 'session_invalid' });

  const license = getLicenseById(session.license_id);
  if (!license || license.status !== 'active') {
    return res.status(403).json({ error: 'license_inactive' });
  }
  if (!isPasswordSet(license)) {
    return res.status(409).json({ error: 'not_activated' });
  }

  const new_password = req.body?.new_password;
  if (!checkPassword(req, res, license, req.body?.current_password, { event: 'CHANGE_PASSWORD_FAILED_CURRENT', message: 'La contraseña actual no es correcta.' })) return;

  const pwdCheck = validatePassword(new_password);
  if (!pwdCheck.ok) return res.status(pwdCheck.status).json(pwdCheck.body);

  setPasswordHash(license.id, hashPassword(new_password));
  // S15b (sub7 A1): las demás sesiones de la cuenta dejan de valer; esta sigue.
  deleteOtherSessions(license.id, token);
  // S15b T4: y los enlaces de restablecer/recuperar pedidos antes, también.
  invalidatePendingPasswordTokens(license.id);
  audit('PASSWORD_CHANGED', { license_id: license.id, ip: req.ip });
  // S24: las claves de API y las apps conectadas no se cortan solas (pararía los flujos del usuario): la web dice cuántas hay.
  const access = accessCounts(license.id);
  passwordNotice(license, access);
  res.json({ success: true, ...access });
});

/* ──────────────────────────────────────────────────────────
   POST /api/auth/request-password-reset
   El usuario olvidó su contraseña. Requiere email + clave (no sesión).
   Genera un reset_token y lo envía por email.
   Body: { email, license_key }
────────────────────────────────────────────────────────── */
router.post('/request-password-reset', safe(async (req, res) => {
  const email = bodyStr(req.body?.email).trim().toLowerCase();
  const license_key = bodyStr(req.body?.license_key).trim().toUpperCase();

  if (!email || !isEmail(email) || !license_key || !KEY_REGEX.test(license_key)) {
    return res.status(400).json({ error: 'invalid_input', message: 'Email o clave inválidos.' });
  }

  // #6 (sesión 2) — oráculo de enumeración por 429: el límite por email se
  // comprueba ANTES de mirar si el par email+clave existe, contando TODAS las
  // solicitudes (auth_request_log las registra siempre). Así el 429 salta
  // igual para pares válidos e inventados y no delata qué cuentas existen.
  if (countAuthRequests(email, 'password_reset', '-1 hour') >= RESET_MAX_PER_HOUR) {
    audit('PASSWORD_RESET_REQUEST_RATE_LIMITED', { ip: req.ip, detail: `email=${email}` });
    return res.status(429).json({
      error: 'reset_limit_reached',
      message: 'Has hecho demasiadas solicitudes. Espera una hora e inténtalo de nuevo.'
    });
  }
  logAuthRequest(email, 'password_reset');

  const license = getLicenseByEmailAndKey(email, license_key);

  // Respuesta genérica siempre (anti-enumeración)
  const genericResponse = {
    success: true,
    message: 'Si los datos son correctos, recibirás un email con instrucciones para restablecer tu contraseña.'
  };

  if (!canRecover(license)) {
    audit('PASSWORD_RESET_REQUEST_INVALID', { ip: req.ip, detail: `email=${email}` });
    return res.json(genericResponse);
  }

  if (!canResetPassword(license)) {
    // #6: el límite anual ya NO se revela por HTTP (un 429 aquí delataría que
    // el par email+clave es válido). La respuesta es la genérica y la
    // explicación llega SOLO al buzón del titular (sendPasswordResetLimitEmail).
    audit('PASSWORD_RESET_REQUEST_YEARLY_LIMIT', { license_id: license.id, ip: req.ip });
    try {
      await sendPasswordResetLimitEmail({ to: license.email });
    } catch (e) {
      console.error('[EMAIL ERROR]', e.message);
    }
    return res.json(genericResponse);
  }

  const { token, expires_at } = createResetToken(license.id, 'password_reset', 30);

  try {
    await sendPasswordResetEmail({ to: license.email, token, expires_at });
  } catch (e) {
    console.error('[EMAIL ERROR]', e.message);
  }

  audit('PASSWORD_RESET_REQUESTED', { license_id: license.id, ip: req.ip });
  res.json(genericResponse);
}));

/* ──────────────────────────────────────────────────────────
   POST /api/auth/confirm-password-reset
   El usuario llega desde el enlace del email con el token.
   Body: { token, new_password, device_name? }
   Setea la nueva contraseña y crea sesión inmediata.
────────────────────────────────────────────────────────── */
router.post('/confirm-password-reset', (req, res) => {
  const token = bodyStr(req.body?.token).trim();
  const new_password = req.body?.new_password;
  const device_name = sanitizeFreeText(bodyStr(req.body?.device_name)).slice(0, 120);

  if (!token) {
    return res.status(400).json({ error: 'missing_token' });
  }
  const pwdCheck = validatePassword(new_password);
  if (!pwdCheck.ok) return res.status(pwdCheck.status).json(pwdCheck.body);

  // #9 (sesión 2): peek ANTES de consumir. Si la licencia está inactiva se
  // responde 403 SIN quemar el token — antes el consume quedaba hecho y el
  // enlace moría aunque el admin reactivara la licencia un minuto después.
  const peeked = peekResetToken(token, 'password_reset');
  if (!peeked) {
    return res.status(400).json({
      error: 'invalid_or_expired_token',
      message: 'Este enlace ya no es válido. Puede haber expirado o haberse usado ya.'
    });
  }

  const license = getLicenseById(peeked.license_id);
  if (!canRecover(license)) {
    return res.status(403).json({ error: 'license_inactive', message: 'Licencia no disponible.' });
  }

  // Token válido + licencia activa → ahora sí, consumir (un solo uso). S24: el código va antes, para que ni la contraseña
  // cambie ni el enlace se gaste si no lo hay.
  if (!checkCode(req, res, license, 'email')) return;
  const consumed = consumeResetToken(token, 'password_reset');
  if (!consumed) {
    // Carrera imposible en SQLite (writes serializados), pero por higiene.
    return res.status(400).json({ error: 'invalid_or_expired_token' });
  }

  setPasswordHash(license.id, hashPassword(new_password), device_name || null);
  markPasswordReset(license.id);
  // S15b (sub7 A1): restablecer la contraseña cierra todas las sesiones previas
  // (un token robado deja de valer); solo queda la nueva que se crea aquí.
  deleteSessionsForLicense(license.id);
  invalidatePendingPasswordTokens(license.id); // S15b T4: otros enlaces pendientes, fuera
  const entry = entryOf(req, license);

  audit('PASSWORD_RESET_CONFIRMED', { license_id: license.id, ip: req.ip });
  passwordNotice(license);
  res.json({ success: true, ...entry });
});

/* ──────────────────────────────────────────────────────────
   Helper: vista pública de la licencia — nunca exponer password_hash
   ni campos internos sensibles (stripe_customer_id queda oculto: basta un
   booleano has_subscription para que el frontend sepa si hay portal que
   gestionar). Incluye los campos de suscripción relevantes para la sección
   "Suscripción" de Configuracion (Fase 3) y la cuota IA del plan.
────────────────────────────────────────────────────────── */
function publicLicenseView(license) {
  return {
    // S24: sin la clave de licencia. Se ve en Configuración con la contraseña (POST /reveal-key).
    email: license.email,
    plan: license.plan,
    status: license.status,
    billing_model: license.billing_model || 'subscription',
    has_subscription: !!license.stripe_customer_id,
    current_period_ends_at: license.current_period_ends_at || null,
    cancel_at_period_end: !!license.cancel_at_period_end,
    trial_ends_at: license.trial_ends_at || null,
    buyer: buyerOf(license),                           // S24: 'business', 'consumer' o null
    withdrawal_until: withdrawalUntil(license),        // S24: hasta cuándo puede desistir un particular (AAAA-MM-DD), o null
    device_name: license.device_name || null,
    created_at: license.created_at,
    ai_quota: aiQuotaForPlan(license.plan)
  };
}

/** S24: contraseña nueva. Los fallos de antes eran con la vieja, y el dueño tiene que enterarse. */
/** S24: lo que recibe quien no puede entrar hasta que pague un plan: una sesión que solo sirve para eso. */
const toPay = (req, license) => ({ reason: payToReturn(license), resume_token: openResumeSession(req, license).token, email: license.email, plan: license.plan, buyer: buyerOf(license) });
/** Tras poner una contraseña nueva: la sesión o, si antes tiene que pagar, lo de arriba. */
function entryOf(req, license) {
  if (license.status !== 'active') return { account_blocked: true, ...toPay(req, license) };
  const { token, expires_at } = openSession(req, license);
  return { token, expires_at, license: publicLicenseView(getLicenseById(license.id)) };
}
function passwordNotice(license, access = accessCounts(license.id)) {
  clearFailures(license.id, 'login');
  securityNotice(license, 'password', access);
}

/* ════════════════════════════════════════════════════════════
   RECUPERACIÓN DE ACCESO CON OTP (olvido de clave y/o contraseña)
   Flujo: request-recovery (email) → verify-recovery-otp (código
   de 6 dígitos) → pantalla muestra las claves + opción de cambiar
   la contraseña (confirm-recovery). El email NUNCA lleva la clave;
   esta solo se muestra tras verificar el OTP (prueba de posesión
   del buzón, equivalente a la del reset por enlace ya existente).

   Nota sobre multi-licencia: un email puede tener varias licencias
   activas. El recovery_token se ancla a la primera (FK obligatoria
   en reset_tokens), pero confirm-recovery recibe `license_key` y
   aplica la nueva contraseña SOLO a esa licencia (tras comprobar que
   pertenece al email verificado) — un comprador puede gestionar
   licencias de terceros y no debemos tocar contraseñas ajenas.
════════════════════════════════════════════════════════════ */

/* ──────────────────────────────────────────────────────────
   POST /api/auth/request-recovery
   Body: { email }. Respuesta SIEMPRE genérica (anti-enumeración).
   Si el email tiene licencias activas, envía un OTP de 6 dígitos
   (10 min de validez).

   #7 (sesión 2) — anti-enumeración reforzada:
   · El límite (OTP_MAX_PER_HOUR/hora + OTP_MAX_PER_DAY/día, #14) se aplica
     ANTES de consultar la DB y cuenta TODAS las solicitudes del email
     (auth_request_log), así el 429 salta igual exista o no la cuenta.
   · Si el email no existe se hace trabajo dummy (delay equivalente al envío
     del email) para igualar la latencia y cerrar el oráculo de timing.
   (Además del authLimiter global por IP de la ruta.)
────────────────────────────────────────────────────────── */
const RECOVERY_DUMMY_DELAY_MS = 400; // ~ latencia típica del envío vía Resend

router.post('/request-recovery', safe(async (req, res) => {
  const email = bodyStr(req.body?.email).trim().toLowerCase();

  const genericResponse = {
    success: true,
    message: 'Si el email corresponde a una cuenta, recibirás un código de verificación.'
  };

  if (!email || !isEmail(email)) {
    return res.status(400).json({ error: 'invalid_input', message: 'Email inválido.' });
  }

  if (countAuthRequests(email, 'recovery', '-1 hour') >= OTP_MAX_PER_HOUR
      || countAuthRequests(email, 'recovery', '-24 hours') >= OTP_MAX_PER_DAY) {
    audit('RECOVERY_OTP_RATE_LIMITED', { ip: req.ip, detail: `email=${email}` });
    return res.status(429).json({
      error: 'otp_limit_reached',
      message: 'Has solicitado demasiados códigos. Espera un rato e inténtalo de nuevo.'
    });
  }
  logAuthRequest(email, 'recovery');

  const licenses = getActiveLicensesByEmail(email);
  if (licenses.length === 0) {
    // Trabajo dummy: la rama con cuenta envía un email (llamada HTTPS a
    // Resend); sin delay esta rama respondería mucho más rápido y delataría
    // por timing qué emails tienen licencia (#7).
    await new Promise(r => setTimeout(r, RECOVERY_DUMMY_DELAY_MS));
    audit('RECOVERY_OTP_REQUEST_INVALID', { ip: req.ip, detail: `email=${email}` });
    return res.json(genericResponse);
  }

  const { code, expires_at } = createOtp(email);

  try {
    await sendRecoveryOtpEmail({ to: email, code, expires_at });
  } catch (e) {
    console.error('[EMAIL ERROR]', e.message);
  }

  audit('RECOVERY_OTP_REQUESTED', { license_id: licenses[0].id, ip: req.ip });
  res.json(genericResponse);
}));

/* ──────────────────────────────────────────────────────────
   POST /api/auth/verify-recovery-otp
   Body: { email, code }. Si el OTP es válido, devuelve las claves
   activas del email + un recovery_token (15 min) para la acción
   final (reenviar claves y/o cambiar contraseña).
────────────────────────────────────────────────────────── */
router.post('/verify-recovery-otp', (req, res) => {
  const email = bodyStr(req.body?.email).trim().toLowerCase();
  const sent = req.body?.code, code = bodyStr(typeof sent === 'number' ? String(sent) : sent).trim();

  if (!email || !isEmail(email) || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ error: 'invalid_input', message: 'Email o código inválidos.' });
  }

  const result = verifyOtp(email, code);
  if (!result.ok) {
    audit('RECOVERY_OTP_FAILED', { ip: req.ip, detail: `email=${email} reason=${result.reason}` });
    if (result.reason === 'burned') {
      return res.status(429).json({
        error: 'code_burned',
        message: 'Demasiados intentos fallidos. Solicita un nuevo código.'
      });
    }
    // 'no_code' y 'mismatch' dan la misma respuesta (no pistas al atacante)
    return res.status(400).json({
      error: 'invalid_code',
      message: 'El código no es válido o ha expirado.'
    });
  }

  const licenses = getActiveLicensesByEmail(email);
  if (licenses.length === 0) {
    // OTP válido pero la licencia se desactivó entre medias — caso rarísimo
    return res.status(403).json({ error: 'license_inactive', message: 'Licencia no disponible.' });
  }

  // Anclado a la primera licencia activa (ver nota multi-licencia arriba)
  const { token: recovery_token } = createResetToken(licenses[0].id, 'recovery', 15);

  audit('RECOVERY_OTP_VERIFIED', { license_id: licenses[0].id, ip: req.ip });
  res.json({
    success: true,
    recovery_token,
    keys: licenses.map(l => ({ key: l.key, plan: l.plan }))
  });
});

/* ──────────────────────────────────────────────────────────
   POST /api/auth/resend-recovered-keys
   Body: { recovery_token }. Reenvía las claves por email SIN
   consumir el token (el usuario puede querer además cambiar la
   contraseña después). Solo funciona mientras el token vive.
────────────────────────────────────────────────────────── */
router.post('/resend-recovered-keys', safe(async (req, res) => {
  const token = bodyStr(req.body?.recovery_token).trim();
  if (!token) return res.status(400).json({ error: 'missing_token' });

  const row = peekResetToken(token, 'recovery');
  if (!row) {
    return res.status(400).json({
      error: 'invalid_or_expired_token',
      message: 'La sesión de recuperación ha expirado. Vuelve a empezar.'
    });
  }

  const license = getLicenseById(row.license_id);
  if (!canRecover(license)) {
    return res.status(403).json({ error: 'license_inactive', message: 'Licencia no disponible.' });
  }

  const licenses = getActiveLicensesByEmail(license.email);
  try {
    await sendRecoveredKeysEmail({ to: license.email, keys: licenses.map(l => l.key) });
  } catch (e) {
    console.error('[EMAIL ERROR]', e.message);
  }

  audit('RECOVERY_KEYS_RESENT', { license_id: license.id, ip: req.ip });
  res.json({ success: true, message: 'Te hemos enviado las claves por email.' });
}));

/* ──────────────────────────────────────────────────────────
   POST /api/auth/confirm-recovery
   Body: { recovery_token, license_key, new_password, device_name? }.
   Consume el recovery_token y setea la nueva contraseña SOLO en la
   licencia indicada (que debe estar activa y pertenecer al email
   verificado con el OTP). Devuelve sesión iniciada en esa licencia.
────────────────────────────────────────────────────────── */
router.post('/confirm-recovery', (req, res) => {
  const token = bodyStr(req.body?.recovery_token).trim();
  const license_key = bodyStr(req.body?.license_key).trim().toUpperCase();
  const new_password = req.body?.new_password;
  const device_name = sanitizeFreeText(bodyStr(req.body?.device_name)).slice(0, 120);

  if (!token) return res.status(400).json({ error: 'missing_token' });
  if (!license_key || !KEY_REGEX.test(license_key)) {
    return res.status(400).json({ error: 'invalid_input', message: 'Clave de licencia inválida.' });
  }
  const pwdCheck = validatePassword(new_password);
  if (!pwdCheck.ok) return res.status(pwdCheck.status).json(pwdCheck.body);

  const expired = () => res.status(400).json({
    error: 'invalid_or_expired_token',
    message: 'La sesión de recuperación ha expirado o ya se ha usado. Vuelve a empezar.'
  });
  const row = peekResetToken(token, 'recovery');
  if (!row) return expired();

  const anchor = getLicenseById(row.license_id);
  if (!canRecover(anchor)) {
    return res.status(403).json({ error: 'license_inactive', message: 'Licencia no disponible.' });
  }

  // La clave elegida debe ser una de las licencias activas del email verificado
  const target = getActiveLicensesByEmail(anchor.email).find(l => l.key === license_key);
  if (!target) {
    return res.status(400).json({
      error: 'license_key_mismatch',
      message: 'La clave indicada no pertenece a este email.'
    });
  }
  // S24: el token se gasta cuando ya no falta nada (antes, una clave mal elegida obligaba a empezar de nuevo).
  const license = getLicenseById(target.id);
  if (!checkCode(req, res, license, 'email')) return;
  if (!consumeResetToken(token, 'recovery')) return expired();

  setPasswordHash(target.id, hashPassword(new_password), device_name || null);
  markPasswordReset(target.id);

  // S15b (sub7 A1): cierra las sesiones previas de esa licencia antes de abrir la nueva.
  deleteSessionsForLicense(target.id);
  invalidatePendingPasswordTokens(target.id); // S15b T4: otros enlaces pendientes, fuera
  // Sesión para la licencia elegida (la que devuelve el login al usuario)
  const entry = entryOf(req, license);

  audit('PASSWORD_RESET_VIA_RECOVERY', { license_id: target.id, ip: req.ip });
  passwordNotice(license);
  res.json({ success: true, ...entry });
});

/* ── S24: el enlace del email para cambiar el de la cuenta, o para pararlo (services/accountEmail.js). Verlo no hace nada. ── */
const LINK_GONE = { error: 'invalid_or_expired_token', message: 'Este enlace ya no vale. Puede haber caducado o haberse usado ya.' };
router.post('/email-link/view', (req, res) => { const l = Email.view(req.body?.token); return l ? res.json(l) : res.status(400).json(LINK_GONE); });
router.post('/email-link/use', safe(async (req, res) => { const l = await Email.use(req.body?.token, req.ip); return l ? res.json({ success: true, ...l }) : res.status(400).json(LINK_GONE); }));

module.exports = router;
