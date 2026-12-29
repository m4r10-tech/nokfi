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

const express = require('express');
const rateLimit = require('../utils/rateLimit');
const { requireLicense } = require('../middleware/requireLicense');
const { requireConfirmed } = require('../middleware/requireConfirmed');
const { API_PLANS } = require('../middleware/requireApiKey');
const {
  getDB, getCompanyProfile, listAnalyses, getAnalysis, audit, aiQuotaForPlan, countAiAnalysesToday
} = require('../db/database');
const { createApiKey, setApiKeyClient, listApiKeys, revokeApiKey, callsTodayByKey, apiSummary } = require('../db/apikeys');
const W = require('../db/webhooks');
const { listActions } = require('../db/actions');
const { listLedger } = require('../db/finance');
const { checkPassword } = require('../services/signIn');
const { securityNotice } = require('../utils/securityEmails');
const { sanitizeFreeText } = require('../utils/sanitize');
const { deleteAccount } = require('../services/accounts');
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
me.get('/export', requireLicense, requireConfirmed, (req, res) => {
  const l = req.license;
  const db = getDB();
  const analyses = listAnalyses(l.id, 10000).map(a => {
    const full = getAnalysis(l.id, a.id);
    return { id: a.id, kind: a.kind, title: a.title, created_at: a.created_at, report: full.result_json || undefined, html: full.result_json ? undefined : full.result_html };
  });
  audit('DATA_EXPORTED', { license_id: l.id, ip: req.ip });
  res.setHeader('Content-Disposition', 'attachment; filename="nokfi-mis-datos.json"');
  res.json({
    exported_at: new Date().toISOString(),
    account: {
      email: l.email, plan: l.plan, status: l.status, billing_model: l.billing_model, created_at: l.created_at,
      current_period_ends_at: l.current_period_ends_at, cancel_at_period_end: !!l.cancel_at_period_end, trial_ends_at: l.trial_ends_at,
      device_name: l.device_name, buyer: l.buyer, contract_at: l.contract_at,
      two_factor: require('../db/security').twoFactorStatus(l.id) // S24: si la tiene y desde cuándo (ni el secreto ni los códigos)
    },
    withdrawals: require('../db/billing').exportWithdrawals(l.id), // S24: desistimientos
    company_profile: getCompanyProfile(l.id),
    analyses,
    action_items: listActions(l.id, { limit: 10000 }),
    ledger_entries: listLedger(l.id),
    // Sesión 11: facturación.
    billing_profile: require('../db/invoicing').getBillingProfile(l.id),
    customers: require('../db/invoicing').listCustomers(l.id, '', { limit: 100000 }),
    invoices: [true, false].flatMap(livemode => require('../db/invoicing').listInvoices(l.id, { limit: 100000, livemode })).map(i => require('../db/invoicing').getInvoice(l.id, i.id)),
    tax_reserves: db.prepare('SELECT year, quarter, amount, updated_at FROM tax_reserves WHERE license_id = ?').all(l.id),
    leak_dismissals: db.prepare('SELECT party_key, party_name, created_at FROM leak_dismissals WHERE license_id = ?').all(l.id),
    agents: require('../db/agents').exportAgents(l.id), // S19
    ...require('../db/billing-plans').exportPlans(l.id), // S21: quotes y recurring_invoices
    quote_deals: require('../db/quote-deals').exportDeals(l.id), // S22: acuerdos con su aceptación firmada (sin enlaces)
    quarter: require('../db/quarter').exportQuarter(l.id), // S21: gestoría, facturas pedidas y lista de documentos
    uploads: require('../db/uploads').exportUploads(l.id), // S23: documentos subidos y sin unir a un apunte
    automations: require('../db/automations').exportAutomations(l.id), // S21
    events: require('../db/events').exportEvents(l.id), // S23: lista de lo que ha pasado (30 días, solo números internos)
    agent_permits: require('../db/agent-permits').exportPermits(l.id), // S22
    decisions: require('../db/decisions').exportDecisions(l.id), // S22: ¿Acerté?
    goals: require('../db/goals').exportGoals(l.id), // S22: ponle una meta
    away: require('../db/away').exportAway(l.id), // S22: ausencias y lo que decidió la persona de confianza (sin enlaces)
    oauth_connections: require('../db/oauth').exportConnections(l.id), // S20: apps conectadas por OAuth (sin tokens)
    passports: require('../db/passports').listPassports(l.id, { withDocument: true }), // S20
    api_calls: db.prepare('SELECT key_id, method, path, status, error_code, ms, created_at FROM api_calls WHERE license_id = ? ORDER BY id DESC LIMIT 5000').all(l.id),
    api_keys: listApiKeys(l.id),
    webhook_endpoints: db.prepare('SELECT id, url, events, description, enabled, key_id, created_at FROM webhook_endpoints WHERE license_id = ?').all(l.id),
    webhook_deliveries: db.prepare('SELECT endpoint_id, event_id, event_type, status, attempts, last_status, created_at FROM webhook_deliveries WHERE license_id = ? ORDER BY id DESC LIMIT 5000').all(l.id),
    api_jobs: db.prepare('SELECT id, kind, status, error_code, created_at, finished_at FROM api_jobs WHERE license_id = ? ORDER BY created_at DESC LIMIT 5000').all(l.id)
  });
});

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
      .run(source, String(message || '').slice(0, 500), String(stack || '').slice(0, 3000), String(path || '').split('?')[0].slice(0, 200),
        String(version || '').slice(0, 40), String(userAgent || '').slice(0, 200));
    getDB().prepare('DELETE FROM client_errors WHERE id <= (SELECT id FROM client_errors ORDER BY id DESC LIMIT 1 OFFSET ?)').run(ERRORS_MAX_ROWS);
    // Retención: 30 días.
    if (Math.random() < 0.05) getDB().prepare("DELETE FROM client_errors WHERE created_at < datetime('now', '-30 days')").run();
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
