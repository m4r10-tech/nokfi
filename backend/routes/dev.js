/**
 * routes/dev.js — sesión 9 (API, Bloque 2.5): panel de Desarrolladores
 * (sesión web, no clave de API).
 *
 *   Webhooks
 *     GET    /api/dev/webhooks                    lista + tipos de evento
 *     POST   /api/dev/webhooks                    { url, events, description } → con el secreto
 *     PATCH  /api/dev/webhooks/:id                { url?, events?, description?, enabled? }
 *     DELETE /api/dev/webhooks/:id
 *     GET    /api/dev/webhooks/:id/secret         mostrar el secreto de firma
 *     POST   /api/dev/webhooks/:id/rotate-secret  secreto nuevo (el anterior deja de valer)
 *     POST   /api/dev/webhooks/:id/test           envía un evento "ping" y devuelve el resultado
 *     GET    /api/dev/deliveries?endpoint_id&before
 *     POST   /api/dev/deliveries/:id/resend
 *   Registro, clientes y trabajos
 *     GET    /api/dev/calls?key_id&client&result&mode&before
 *     GET    /api/dev/clients
 *     GET    /api/dev/jobs
 *   Playground
 *     POST   /api/dev/playground                  { operation, mode: test|live, input }
 *
 * Regla de planes: en modo prueba todo está disponible en todos los planes
 * (Mini incluido); lo real (claves nk_live_, Playground real y eventos reales)
 * es de Pro y Max. Los webhooks de una cuenta Mini solo reciben eventos de prueba.
 */

'use strict';

const express = require('express');
const rateLimit = require('../utils/rateLimit');
const { requireLicense } = require('../middleware/requireLicense');
const { API_PLANS } = require('../middleware/requireApiKey');
const W = require('../db/webhooks');
const webhooks = require('../services/webhooks');
const jobs = require('../services/jobs');
const T = require('../services/taxTools');
const { listApiCalls, apiCallStats, clientsSummary, logApiCall } = require('../db/apikeys');
const { handlers: H } = require('./v1');
const { audit } = require('../db/database');
const safe = require('../utils/safeRoute');

const router = express.Router();
router.use(requireLicense);

const idParam = (req) => { const n = Number(req.params.id); return Number.isInteger(n) ? n : 0; };
const send = (res, out) => res.status(out.status).json(out.body);

/* ── Webhooks ── */
router.get('/webhooks', (req, res) => res.json({
  webhooks: W.listEndpoints(req.license.id, { withKey: true }), // S24: `key`, la clave que lo dejó puesto (null: el dueño)
  event_types: W.EVENT_TYPES,
  live_events: API_PLANS.includes(req.license.plan)
}));
// S15: cada webhook es real o de prueba. Desde el panel, `mode` (live|test);
// sin él, real en Pro/Max y de prueba en Mini (que no tiene eventos reales).
router.post('/webhooks', (req, res) => {
  const hasApi = API_PLANS.includes(req.license.plan);
  const mode = req.body?.mode === 'live' || req.body?.mode === 'test' ? req.body.mode : (hasApi ? 'live' : 'test');
  if (mode === 'live' && !hasApi) {
    return res.status(403).json({ error: 'api_plan_required', message: 'Los webhooks reales son de los planes Pro y Max. En modo prueba puedes crearlos en cualquier plan.' });
  }
  const { mode: _m, ...body } = req.body || {};
  send(res, H.createWebhook(req.license, body, req.ip, mode === 'live'));
});
router.patch('/webhooks/:id', (req, res) => send(res, H.updateWebhook(req.license, idParam(req), req.body)));
router.delete('/webhooks/:id', (req, res) => send(res, H.deleteWebhook(req.license, idParam(req), req.ip)));
router.get('/webhooks/:id/secret', (req, res) => {
  const ep = W.getEndpoint(req.license.id, idParam(req), { withSecret: true });
  return ep ? res.json({ secret: ep.secret }) : res.status(404).json({ error: 'not_found' });
});
router.post('/webhooks/:id/rotate-secret', (req, res) => {
  const ep = W.rotateSecret(req.license.id, idParam(req));
  return ep ? res.json({ secret: ep.secret }) : res.status(404).json({ error: 'not_found' });
});
router.post('/webhooks/:id/test', safe(async (req, res) => {
  const r = await webhooks.sendTest(req.license.id, idParam(req));
  return r ? res.json(r) : res.status(404).json({ error: 'not_found' });
}));
router.get('/deliveries', (req, res) => res.json({
  deliveries: W.listDeliveries(req.license.id, { endpoint_id: Number(req.query.endpoint_id) || null, before: req.query.before, limit: req.query.limit })
}));
router.post('/deliveries/:id/resend', safe(async (req, res) => {
  const r = await webhooks.resend(req.license.id, idParam(req));
  if (r.error === 'not_found') return res.status(404).json({ error: 'not_found' });
  if (r.error === 'payload_expired') return res.status(410).json({ error: 'payload_expired', message: 'El contenido de este envío ya se ha borrado (se guarda 24 h).' });
  res.json(r);
}));

/* ── Registro de llamadas, clientes y trabajos ── */
router.get('/calls', (req, res) => res.json(listApiCalls(req.license.id, req.query)));
router.get('/calls/stats', (req, res) => res.json(apiCallStats(req.license.id, req.query)));
router.get('/clients', (req, res) => res.json({ clients: clientsSummary(req.license.id) }));
router.get('/jobs', (req, res) => res.json({ jobs: jobs.listJobs(req.license.id, req.query.limit) }));

/* ── S19: agentes de IA (lo maneja el dueño con su sesión web) ── */
const AG = require('../db/agents');
const Permit = require('../services/agents/permit'); // S22
const Daily = require('../services/agents/daily'); // S24
const { sanitizeFreeText } = require('../utils/sanitize');
const limitOf = (v) => (v === null || v === undefined || v === '' ? null : (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1e8 ? Math.round(v * 100) / 100 : undefined));
const dayLimitOf = (v) => (v === undefined ? {} : { max_per_day: limitOf(v) }); // S24: sin decir nada, se queda el que había (la web abierta antes de actualizar)
const textList = (v) => (v === undefined ? [] : Array.isArray(v) && v.length <= 50 && v.every(x => typeof x === 'string') ? v.map(x => sanitizeFreeText(x).trim().slice(0, 200)).filter(Boolean) : undefined);
const badInput = (res, field) => res.status(400).json({ error: 'invalid_input', field });

router.get('/agents', (req, res) => {
  const id = req.license.id;
  const profiles = new Map(AG.listProfiles(id).map(p => [p.key_id, p])), rules = AG.getRules(id);
  const today = (limit, who) => (typeof limit === 'number' ? { today: Daily.spent({ license_id: id, ...who }) } : {}); // S24: lo que lleva hoy, si hay máximo al día
  res.json({
    keys: require('../db/apikeys').listApiKeys(id).filter(k => !k.revoked_at).map(k => ({ id: k.id, name: k.name, prefix: k.prefix, mode: k.mode, oauth: !!k.oauth, last_used_at: k.last_used_at, profile: profiles.get(k.id) || null, permit: Permit.forOwner(id, k.id, rules, profiles.get(k.id)), ...today(profiles.get(k.id)?.max_per_day, { key_id: k.id, livemode: k.mode !== 'test' }) })),
    rules, ...today(rules.max_per_day, { livemode: true }), approval_emails: AG.getApprovalEmails(id), approvals: AG.listApprovals(id, { pending: true }), actions: AG.listActions(id, { limit: 50 }),
    entries: AG.listAgentEntries(id, 50), ibans: AG.listPartyIbans(id), areas: AG.AREAS
  });
});
router.put('/agents/rules', (req, res) => {
  const b = req.body || {};
  const r = { max_amount: limitOf(b.max_amount), ...dayLimitOf(b.max_per_day), min_cash: limitOf(b.min_cash), blocked_parties: textList(b.blocked_parties), notes: textList(b.notes) };
  for (const k of Object.keys(r)) if (r[k] === undefined) return badInput(res, k);
  audit('AGENT_RULES_SAVED', { license_id: req.license.id, ip: req.ip });
  res.json(AG.saveRules(req.license.id, r));
});
router.put('/agents/keys/:id', (req, res) => {
  const b = req.body || {};
  const max_amount = limitOf(b.max_amount), day = dayLimitOf(b.max_per_day);
  if (max_amount === undefined) return badInput(res, 'max_amount');
  if ('max_per_day' in day && day.max_per_day === undefined) return badInput(res, 'max_per_day');
  if (b.name !== undefined && typeof b.name !== 'string') return badInput(res, 'name');
  if (!b.levels || AG.AREAS.some(a => ![1, 2, 3].includes(b.levels[a]))) return badInput(res, 'levels');
  const p = AG.saveProfile(req.license.id, idParam(req), { name: sanitizeFreeText(b.name || '').trim().slice(0, 60), levels: b.levels, max_amount, ...day });
  if (!p) return res.status(404).json({ error: 'not_found' });
  audit('AGENT_PROFILE_SAVED', { license_id: req.license.id, ip: req.ip, detail: `key=${p.key_id}` });
  res.json(p);
});
router.delete('/agents/keys/:id', (req, res) => {
  // S20: una conexión OAuth siempre lleva su perfil. Sin él, las herramientas de antes de la S19
  // funcionarían sin límites (control.js): para quitarla se desconecta, no se le quitan los límites.
  const key = require('../db/database').getDB().prepare('SELECT oauth FROM api_keys WHERE id = ? AND license_id = ?').get(idParam(req), req.license.id);
  if (key?.oauth) return res.status(409).json({ error: 'oauth_profile_required', message: 'Una conexión OAuth siempre tiene sus permisos. Para quitarla, desconéctala en Conexiones.' });
  if (Permit.active(idParam(req))?.license_id === req.license.id) return res.status(409).json({ error: 'permit_on', message: 'Este agente tiene el carnet encendido. Quítalo antes de quitar los límites.' });
  if (!AG.removeProfile(req.license.id, idParam(req))) return res.status(404).json({ error: 'not_found' });
  audit('AGENT_PROFILE_REMOVED', { license_id: req.license.id, ip: req.ip, detail: `key=${idParam(req)}` });
  res.json({ success: true });
});
// S22: carnet del agente.
router.put('/agents/keys/:id/permit', (req, res) => {
  if (typeof req.body?.enabled !== 'boolean') return badInput(res, 'enabled');
  send(res, Permit.setEnabled(req.license, idParam(req), req.body.enabled, { ip: req.ip }));
});
router.post('/agents/keys/:id/permit/reset', (req, res) => send(res, Permit.reset(req.license, idParam(req), { ip: req.ip })));
router.post('/agents/approvals/:id', safe(async (req, res) => {
  if (typeof req.body?.approve !== 'boolean') return badInput(res, 'approve');
  send(res, await require('../services/approvals').decide(req.license, 'agent', idParam(req), req.body.approve, { ip: req.ip }));
}));
router.put('/agents/approval-emails', (req, res) => {
  if (typeof req.body?.enabled !== 'boolean') return badInput(res, 'enabled');
  res.json({ enabled: AG.setApprovalEmails(req.license.id, req.body.enabled) });
});
router.post('/agents/entries/:id/undo', (req, res) => {
  const row = AG.getAgentEntry(req.license.id, idParam(req));
  if (!row || row.undone_at) return res.status(404).json({ error: 'not_found' });
  const out = require('../services/agents/write').undo(req.license, idParam(req));
  if (out.status === 200) Permit.count(row.key_id, 'undone', row.ledger_entry_id); // S22
  send(res, out);
});
router.delete('/agents/ibans', (req, res) => {
  const key = typeof req.body?.party_key === 'string' ? req.body.party_key : '';
  return AG.removePartyIban(req.license.id, key) ? res.json({ success: true }) : res.status(404).json({ error: 'not_found' });
});

/* ── Playground ──
 * Ejecuta la MISMA función que la API con la sesión web (no hace falta pegar
 * la clave en el navegador). Queda en el Registro como "Playground". */
const OPERATIONS = {
  'analyze': { method: 'POST', path: '/api/v1/analyze', ai: true, run: (c) => H.analyze(c) },
  'invoices.extract': { method: 'POST', path: '/api/v1/invoices/extract', ai: true, run: (c) => H.extractInvoices(c) },
  'tax.nif': { method: 'GET', path: '/api/v1/tax/nif', run: (c) => T.taxId(c.body.value) },
  'tax.vat': { method: 'POST', path: '/api/v1/tax/vat', run: (c) => T.vat(c.body) },
  'tax.withholding': { method: 'POST', path: '/api/v1/tax/withholding', run: (c) => T.withholding(c.body) },
  'tax.model-130': { method: 'POST', path: '/api/v1/tax/model-130', run: (c) => T.model130(c.license, c.body, { livemode: c.livemode }) },
  'tax.quarter': { method: 'GET', path: '/api/v1/tax/quarter', run: (c) => T.quarter(c.license, c.body, { livemode: c.livemode }) },
  'tax.calendar': { method: 'GET', path: '/api/v1/tax/calendar', run: (c) => T.calendar(c.license, c.body) },
  'usage': { method: 'GET', path: '/api/v1/usage', run: (c) => ({ status: 200, body: H.usage(c.license, c.livemode) }) },
  // Facturas: en el Playground solo en modo prueba (TEST-…), para no emitir una factura real por accidente.
  'invoices.issue': { method: 'POST', path: '/api/v1/invoices', testOnly: true, run: (c) => H.issueInvoice(c) },
  'invoices.list': { method: 'GET', path: '/api/v1/invoices', run: (c) => require('../services/invoicing').list({ license: c.license, query: c.body, livemode: c.livemode }) }
};

const playgroundLimiter = rateLimit({
  windowMs: 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false,
  keyGenerator: (req) => `pg:${req.license.id}`,
  message: { error: 'rate_limited', message: 'Máximo 20 ejecuciones por minuto en el Playground.' }
});

router.post('/playground', playgroundLimiter, safe(async (req, res) => {
  const op = OPERATIONS[req.body?.operation];
  if (!op) return res.status(400).json({ error: 'invalid_operation', message: `operation debe ser una de: ${Object.keys(OPERATIONS).join(', ')}.` });
  const livemode = req.body?.mode === 'live';
  if (livemode && !API_PLANS.includes(req.license.plan)) {
    return res.status(403).json({ error: 'api_plan_required', message: 'El modo real está en los planes Pro y Max. En modo prueba puedes probarlo todo.' });
  }
  if (livemode && op.testOnly) {
    return res.status(400).json({ error: 'test_only', message: 'En el Playground las facturas se emiten solo en modo prueba. Para emitir una real usa la API o la app.' });
  }
  const input = req.body?.input && typeof req.body.input === 'object' ? req.body.input : {};
  const started = Date.now();
  let out;
  try {
    out = await op.run({ license: req.license, body: input, ip: req.ip, source: 'api', livemode, bytes: H.bodyBytes(req) });
  } catch (e) {
    console.error('[PLAYGROUND]', e.message);
    out = { status: 500, body: { error: 'internal_error' } };
  }
  const ms = Date.now() - started;
  try {
    logApiCall({ license_id: req.license.id, key_id: null, method: op.method, path: op.path, status: out.status, error_code: out.body?.error || '', ms, livemode });
  } catch (_) { /* el registro nunca rompe la respuesta */ }
  res.json({ status: out.status, body: out.body, ms, livemode, request: { method: op.method, path: op.path }, uses_quota: !!op.ai && livemode && out.body?.ai_used !== false });
}));

module.exports = router;
module.exports.OPERATIONS = OPERATIONS;
