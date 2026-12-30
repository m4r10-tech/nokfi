/**
 * routes/account.js — sesión 4.
 *
 *   F4 — claves de API (sesión web):
 *     GET    /api/keys           lista (sin la clave: solo prefijo)
 *     POST   /api/keys {name}    crea → devuelve la clave UNA vez (solo Pro/Max). S24: pide la contraseña si
 *                                hace más de 10 minutos que se puso (403 confirm_required), y avisa por email
 *     DELETE /api/keys/:id       revoca. S24: con ?webhooks=off apaga también los webhooks que dejó puestos
 *     GET    /api/keys/summary   resumen del espacio Desarrolladores (sesión 7)
 *
 *   C9 — RGPD autoservicio:
 *     GET    /api/me/export      todos mis datos en JSON (S24: también pide la contraseña reciente)
 *     DELETE /api/me {password}  borra la cuenta (antes hay que cancelar la
 *                                suscripción de Stripe: 409 subscription_active)
 *
 *   C8 — POST /api/client-errors  errores técnicos del frontend (sin auth,
 *                                 sin datos del usuario, límite por IP).
 */

'use strict';

const { pipeline } = require('stream/promises');
const express = require('express');
const rateLimit = require('../utils/rateLimit');
const { requireLicense } = require('../middleware/requireLicense');
const { requireConfirmed } = require('../middleware/requireConfirmed');
const { API_PLANS } = require('../middleware/requireApiKey');
const {
  getDB, audit, aiQuotaForPlan, countAiAnalysesToday
} = require('../db/database');
const { createApiKey, setApiKeyClient, listApiKeys, revokeApiKey, callsTodayByKey, apiSummary } = require('../db/apikeys');
const W = require('../db/webhooks');
const { checkPassword } = require('../services/signIn');
const { securityNotice } = require('../utils/securityEmails');
const { sanitizeFreeText } = require('../utils/sanitize');
const { deleteAccount } = require('../services/accounts');
const { exportAccount } = require('../services/accountExport');
const { maskUrl } = require('../utils/maskUrl');
const { creditBalance } = require('../db/credits');
const safe = require('../utils/safeRoute');

const keys = express.Router();
const me = express.Router();
const telemetry = express.Router();

/* ── F4 ── */
keys.get('/', requireLicense, (req, res) => {
  const calls = callsTodayByKey(req.license.id), hooks = W.activeByKeys(req.license.id);
  // S24: `webhooks`, a dónde siguen mandando datos los que dejó puestos: no se apagan solos al revocarla.
  const hostsOf = (id) => [...new Set(hooks.filter(w => w.key_id === id).map(w => new URL(w.url).host))];
  // available = claves reales (Pro/Max); las de prueba, en todos los planes (sesión 9).
  // S20: las conexiones OAuth no son claves: van en /api/oauth/connections.
  res.json({ keys: listApiKeys(req.license.id).filter(k => !k.oauth).map(k => ({ ...k, calls_today: calls[k.id] || 0, webhooks: hostsOf(k.id) })), available: API_PLANS.includes(req.license.plan), test_available: true });
});

// Sesión 7 — Resumen de Desarrolladores: llamadas de hoy, cuota, claves activas y último error.
keys.get('/summary', requireLicense, (req, res) => {
  const id = req.license.id;
  res.json({
    plan: req.license.plan,
    available: API_PLANS.includes(req.license.plan),
    quota: { daily: aiQuotaForPlan(req.license.plan), used_today: countAiAnalysesToday(id), pack: creditBalance(id) },
    ...keyCounts(listApiKeys(id).filter(k => !k.oauth)),
    webhooks_total: getDB().prepare('SELECT COUNT(*) c FROM webhook_endpoints WHERE license_id = ?').get(id).c,
    ...apiSummary(id)
  });
});

// keys_total incluye las revocadas: sirve para marcar "Crea una clave" como hecho.
function keyCounts(list) {
  return { keys_active: list.filter(k => !k.revoked_at).length, keys_total: list.length };
}

keys.post('/', requireLicense, requireConfirmed, (req, res) => {
  const mode = req.body?.mode === 'test' ? 'test' : 'live';
  // El plan se valida SIEMPRE en el backend, no solo en la UI. Las claves de
  // prueba (sesión 9) están en todos los planes.
  if (mode === 'live' && !API_PLANS.includes(req.license.plan)) {
    return res.status(403).json({ error: 'api_plan_required', message: 'Las claves de API reales están disponibles en los planes Pro y Max. Puedes crear una clave de prueba.' });
  }
  const out = createApiKey(req.license.id, sanitizeFreeText(req.body?.name || ''), { mode, client: sanitizeFreeText(req.body?.client || '') });
  if (out.error) return res.status(400).json({ error: out.error, message: 'Has alcanzado el máximo de claves activas.' });
  audit('API_KEY_CREATED', { license_id: req.license.id, ip: req.ip, detail: `id=${out.id} mode=${mode}` });
  if (mode === 'live') securityNotice(req.license, 'key', { name: sanitizeFreeText(req.body?.name || '').slice(0, 60) || `${out.key.slice(0, 12)}…` });
  res.status(201).json(out);
});

// Sesión 9 — Clientes: asignar una clave a un cliente final ('' = sin cliente).
keys.patch('/:id', requireLicense, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || typeof req.body?.client !== 'string') return res.status(400).json({ error: 'invalid_input' });
  if (!setApiKeyClient(req.license.id, id, sanitizeFreeText(req.body.client).trim())) return res.status(404).json({ error: 'not_found' });
  res.json({ success: true });
});

keys.delete('/:id', requireLicense, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || !revokeApiKey(req.license.id, id)) return res.status(404).json({ error: 'not_found' });
  const off = req.query.webhooks === 'off' ? W.disableByKey(req.license.id, id) : 0;
  audit('API_KEY_REVOKED', { license_id: req.license.id, ip: req.ip, detail: `id=${id}${off ? ` webhooks=${off}` : ''}` });
  res.json({ success: true, webhooks_off: off });
});

/* ── C9 ── */
me.get('/export', requireLicense, requireConfirmed, safe(async (req, res) => {
  const parts = exportAccount(req.license), first = await parts.next(); // si falla aquí, todavía se puede contestar con un error
  audit('DATA_EXPORTED', { license_id: req.license.id, ip: req.ip });
  res.set({ 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="nokfi-mis-datos.json"' });
  try { await pipeline(async function* () { yield first.value; yield* parts; }, res); }
  catch (e) { if (e.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error('[EXPORT]', e.message); } // ya ha empezado: se corta y la descarga falla, nunca queda a medias sin decirlo
}));

me.delete('/', requireLicense, safe(async (req, res) => {
  const l = req.license;
  if (!checkPassword(req, res, l, req.body?.password, { event: 'ACCOUNT_DELETE_FAILED' })) return;
  // La suscripción debe estar ya cancelada (a fin de periodo) desde Ajustes ›
  // Plan: así el usuario decide conscientemente renunciar a lo que queda pagado.
  const subscriptionActive = l.billing_model === 'subscription' && l.stripe_subscription_id && !l.cancel_at_period_end;
  if (subscriptionActive) {
    return res.status(409).json({ error: 'subscription_active', message: 'Cancela primero tu plan en Configuración › Plan.' });
  }
  // S15b (P8, Q5): se termina ya la suscripción y se borra el cliente de Stripe
  // (email y nombre). Si Stripe falla, la cuenta NO se borra (se puede reintentar)
  // para no dejar datos personales huérfanos en Stripe. S24: services/accounts.js.
  try {
    await deleteAccount(l, { ip: req.ip, event: 'ACCOUNT_DELETED_BY_USER', detail: `plan=${l.plan}` });
  } catch (e) {
    if (!e.stripe) throw e;
    return res.status(502).json({ error: 'stripe_error' });
  }
  res.json({ success: true });
}));

/* ── C8 ── */
const errorLimiter = rateLimit({ windowMs: 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, message: { error: 'rate_limited' } });

/* S15b (sub7 A2): límite global para que la tabla no se pueda llenar. El limitador
   por IP de POST /api/client-errors no basta (muchas IP, o errores del servidor que
   no pasan por él): como mucho ERRORS_MAX_PER_MIN filas por minuto entre todas las
   fuentes y ERRORS_MAX_ROWS filas en total (se borran las más antiguas). */
const ERRORS_MAX_PER_MIN = 60;
const ERRORS_MAX_ROWS = 5000;
const errorWindow = { start: 0, count: 0, warned: false };

function recordError({ source, message, stack, path, version, userAgent }) {
  try {
    const now = Date.now();
    if (now - errorWindow.start >= 60 * 1000) { errorWindow.start = now; errorWindow.count = 0; errorWindow.warned = false; }
    if (errorWindow.count >= ERRORS_MAX_PER_MIN) {
      if (!errorWindow.warned) { errorWindow.warned = true; console.warn(`[ERRORS] más de ${ERRORS_MAX_PER_MIN} errores en un minuto: el resto no se guarda`); }
      return;
    }
    errorWindow.count++;
    getDB().prepare('INSERT INTO client_errors (source, message, stack, path, version, user_agent) VALUES (?, ?, ?, ?, ?, ?)')
      .run(source, maskUrl(message).slice(0, 500), maskUrl(stack).slice(0, 3000), maskUrl(path).split('?')[0].slice(0, 200), // S24: sin enlaces secretos
        String(version || '').slice(0, 40), String(userAgent || '').slice(0, 200));
    getDB().prepare('DELETE FROM client_errors WHERE id <= (SELECT id FROM client_errors ORDER BY id DESC LIMIT 1 OFFSET ?)').run(ERRORS_MAX_ROWS);
  } catch (e) {
    console.error('[ERRORS] no se pudo guardar el error:', e.message);
  }
}

telemetry.post('/', errorLimiter, (req, res) => {
  const b = req.body || {};
  if (typeof b.message !== 'string' || !b.message) return res.status(400).json({ error: 'invalid_input' });
  recordError({ source: 'client', message: b.message, stack: b.stack, path: b.path, version: b.version, userAgent: req.headers['user-agent'] });
  res.status(204).end();
});

/* ── Sesión 12: eventos de la web pública (sin cookies, solo recuentos) ── */
const webEvents = express.Router();
const eventLimiter = rateLimit({ windowMs: 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, message: { error: 'rate_limited' } });
webEvents.post('/', eventLimiter, (req, res) => {
  const { recordEvent } = require('../services/webEvents');
  if (!recordEvent(req.body?.name, req.body?.path)) return res.status(400).json({ error: 'invalid_input' });
  res.status(204).end();
});

module.exports = { keys, me, telemetry, webEvents, recordError, ERRORS_MAX_PER_MIN, ERRORS_MAX_ROWS };
