/**
 * routes/v1.js — F4: API pública versionada para automatizaciones
 * (n8n, Make, Zapier…). Claves reales en Pro y Max; claves de prueba
 * (nk_test_) en todos los planes. Misma cuota diaria que la web.
 *
 *   GET  /api/v1/openapi.json       especificación OpenAPI 3 (pública)
 *   GET  /api/v1/usage              cuota de hoy
 *   POST /api/v1/analyze            { type, data, lang?, title? } → informe JSON
 *   GET  /api/v1/analyses           lista
 *   GET  /api/v1/analyses/:id       informe completo (JSON estructurado)
 *   PATCH  /api/v1/analyses/:id     { title } renombrar (S15b D8)
 *   DELETE /api/v1/analyses/:id     borrar con su plan de acción (S15b D8)
 *   POST /api/v1/invoices/extract   { files: [{ name, mime, data } | { name, text } | { file_id }] }
 *                                   → facturas con checks y warnings (sesión 7)
 *                                   XML/Factur-X: lectura exacta sin IA ni cuota (sesión 11)
 *
 * Sesión 9 (Bloque 2):
 *   ?async=true | Prefer: respond-async   en analyze e invoices/extract → 202 + job
 *   GET  /api/v1/jobs, /api/v1/jobs/:id   estado y resultado (24 h)
 *   Idempotency-Key                        opcional en los POST que crean o cambian algo (analyze,
 *                                          invoices/extract, webhooks, customers, invoices/:id/cancel,
 *                                          /status y /send, ledger y ledger/:id/document); OBLIGATORIA
 *                                          en emitir y rectificar (30 días).
 *                                          /tax/* y webhooks/:id/test la ignoran (no cambian nada).
 *   /api/v1/webhooks[/:id][/test]          endpoints de webhook (los usa el Trigger de n8n)
 *   /api/v1/tax/*                          herramientas sin IA (no gastan cuota)
 *
 * Sesión 11b (emisión de facturas, misma lógica que la app: services/invoicing):
 *   POST /api/v1/invoices                  emitir (Idempotency-Key OBLIGATORIA)
 *   GET  /api/v1/invoices[?from&to&status&q&paid&limit&cursor]
 *   GET  /api/v1/invoices/:id              con eventos y registro VERI*FACTU
 *   POST /api/v1/invoices/:id/rectify      rectificativa (Idempotency-Key OBLIGATORIA)
 *   POST /api/v1/invoices/:id/cancel       { reason }
 *   POST /api/v1/invoices/:id/status       { status: rejected|accepted|paid|unpaid, reason?, date? }
 *   GET  /api/v1/invoices/:id/pdf
 *   GET  /api/v1/invoices/:id/xml?format=ubl|facturae|facturx|cii
 *   GET/POST /api/v1/customers
 *   Claves nk_test_: facturas de prueba (TEST-…) que no entran al libro ni van a la AEAT.
 *
 * S23 (las mismas herramientas que las IA y los mismos permisos: services/agents):
 *   GET/POST  /api/v1/ledger               buscar en el libro (con totales) y añadir apuntes
 *   GET/PATCH /api/v1/ledger/:id           un apunte · { campos } lo corrige · { paid: true, paid_at? } lo marca pagado
 *   GET/POST  /api/v1/ledger/:id/document  su documento · { file_id, replace? } se lo pone
 *   GET/PATCH /api/v1/customers/:id
 *   POST /api/v1/invoices/:id/send         { to?, message?, format?, resend? }
 *   GET/POST  /api/v1/quotes               presupuestos · GET /quotes/:id[/pdf] · POST /quotes/:id/send, /status y /invoice
 *   GET  /api/v1/receivables               quién debe dinero · POST /receivables/:id/remind (id del apunte) se lo recuerda
 *   GET  /api/v1/quarter?quarter=          qué falta para cerrarlo · POST /quarter/ask-supplier pide una factura a un proveedor
 *   GET/POST  /api/v1/recurring            facturas que se repiten · PATCH /recurring/:id
 *   GET  /api/v1/events                    lo que ha pasado: ?cursor&since&types&limit (para sondear sin webhook)
 *   POST /api/v1/files?name=               sube un documento (cuerpo = el archivo, máx. 4 MB) → file_id
 *   PUT  /api/v1/files/upload/:token       lo mismo con el enlace de request_upload (sin clave, un solo uso)
 *   GET  /api/v1/files/download/:token     baja lo de get_document_link (sin clave, 10 minutos)
 *
 * S15 (lote 8): modo prueba separado de verdad, como en Stripe. Una clave
 * nk_test_ solo ve datos de prueba: ni el historial de análisis, ni la libreta
 * de clientes, ni el libro (impuestos desde el libro = libro vacío), ni los
 * trabajos o webhooks reales; y una clave real no ve los de prueba.
 *
 * Nunca acepta prompts libres: los tipos son los de la web y el backend arma
 * el prompt (F2).
 */

'use strict';

const express = require('express');
const router = express.Router();
const { requireApiKey } = require('../middleware/requireApiKey');
const { idempotency, idempotencyFor, isAsync, INVOICE_TTL_HOURS } = require('../middleware/idempotency');
const { runAnalysis, checkInput } = require('../services/ai/analyze');
const { quotaMessage } = require('../services/ai/quota');
const { listAnalyses, getAnalysis, renameAnalysis, deleteAnalysis, aiQuotaForPlan, countAiAnalysesToday, audit } = require('../db/database');
const { creditBalance } = require('../db/credits');
const { listActionsForAnalysis } = require('../db/actions');
const openapi = require('../config/openapi');
const Reader = require('../services/documentReader'); // S24: en un proceso aparte
const { MAX_INVOICES } = require('../services/einvoice');
const { checkInvoice } = require('../services/invoiceChecks');
const jobs = require('../services/jobs');
const webhooks = require('../services/webhooks');
const W = require('../db/webhooks');
const Legacy = require('../services/agents/legacy'); // S19
const safe = require('../utils/safeRoute'); // S19
const Page = require('../utils/page'); // S23
const Docs = require('../services/agents/documents'); // S23
const T = require('../services/taxTools');
const { sampleAnalysis, sampleInvoices } = require('../services/testMode');

const { absoluteLinks } = require('../services/ai/financeContext');
const { validTitle, MAX_TITLE } = require('./analyses');

const TYPES = ['cuestionario', 'excel', 'compare', 'folder'];

router.get('/openapi.json', (_req, res) => res.json(openapi));

router.get('/usage', requireApiKey, (req, res) => res.json(usage(req.license, req.livemode)));

const typeError = () => ({ status: 400, body: { error: 'invalid_type', message: `type debe ser uno de: ${TYPES.join(', ')}.` } });

/** Lógica compartida por la API REST y el servidor MCP (sesión 7). Devuelve { status, body }. */
async function analyze({ license, body, ip, source = 'api', livemode = true }) {
  const type = String(body?.type || '');
  if (!TYPES.includes(type)) return typeError();
  if (!livemode) {
    const err = checkInput({ license, task: type, input: body?.data, lang: body?.lang });
    if (err) return err;
    const out = absoluteLinks(sampleAnalysis({ type, data: body?.data, title: body?.title }));
    webhooks.emit(license.id, 'analysis.completed', { id: null, type: out.type, title: out.title, source, report: out.report, health: out.health }, { livemode: false });
    return { status: 200, body: out };
  }
  const out = await runAnalysis({ license, task: type, input: body?.data, lang: body?.lang, title: body?.title, ip, source });
  if (out.status !== 200) return out;
  const b = out.body;
  return { status: 200, body: absoluteLinks({ id: b.analysis_id, type: b.kind, title: b.title, report: b.report, health: b.health, actions: b.actions }) };
}

/* S15b (U1/U2): «análisis» pasa a llamarse «créditos». Se mantienen daily_quota y
 * used_today (integraciones existentes) y se añaden los campos nuevos; el saldo
 * de paquetes es el mismo que en la web (Q3). */
function usage(license, livemode = true) {
  const daily = aiQuotaForPlan(license.plan);
  const used = countAiAnalysesToday(license.id);
  const pack = creditBalance(license.id);
  const leftToday = Math.max(0, daily - used);
  return {
    plan: license.plan, mode: livemode ? 'live' : 'test', daily_quota: daily, used_today: used,
    daily_credits: daily, daily_credits_used: used, daily_credits_left: leftToday, pack_credits: pack, credits_available: leftToday + pack
  };
}

/* Los análisis de prueba no se guardan: con una clave de prueba el historial está vacío (S15). */
function listApiAnalyses(license, query = {}, livemode = true) {
  const after = Page.decode('analyses', query.cursor), limit = Page.clampLimit(query.limit, 50, 100);
  if (after === null) return Page.badCursor();
  if (!livemode) return { status: 200, body: { analyses: [], next_cursor: null } };
  const { rows, next_cursor } = Page.page('analyses', listAnalyses(license.id, limit + 1, after), limit, a => [a.created_at, a.id]);
  return { status: 200, body: { analyses: rows.map(a => ({ id: a.id, type: a.kind, title: a.title, format: a.format, source: a.source || 'web', created_at: a.created_at })), next_cursor } };
}

function getApiAnalysis(license, rawId, livemode = true) {
  if (!livemode) return null;
  const id = Number(rawId);
  const a = Number.isInteger(id) ? getAnalysis(license.id, id) : null;
  if (!a) return null;
  return absoluteLinks({
    id: a.id, type: a.kind, title: a.title, created_at: a.created_at, format: a.format,
    report: a.result_json || null, html: a.result_json ? undefined : a.result_html,
    health: a.meta?.health || null,
    actions: a.format === 'json' ? listActionsForAnalysis(license.id, a.id) : []
  });
}

router.get('/analyses', requireApiKey, (req, res) => send(res, listApiAnalyses(req.license, req.query, req.livemode)));

router.get('/analyses/:id', requireApiKey, (req, res) => {
  const a = getApiAnalysis(req.license, req.params.id, req.livemode);
  if (!a) return res.status(404).json({ error: 'not_found' });
  res.json(a);
});

/* S15b D8: renombrar y borrar. Los análisis de prueba no se guardan, así que una
   clave nk_test_ no puede tocar ninguno (404, como al leerlos): nunca toca el historial real.
   Las mismas funciones las usa el MCP (rename_analysis / delete_analysis, S15b T4). */
function renameApiAnalysis(license, rawId, rawTitle, livemode = true) {
  const id = Number(rawId);
  if (!livemode || !Number.isInteger(id)) return { status: 404, body: { error: 'not_found' } };
  const title = validTitle(rawTitle);
  if (!title) return { status: 400, body: { error: 'invalid_title', message: `title: texto de 1 a ${MAX_TITLE} caracteres.` } };
  if (!renameAnalysis(license.id, id, title)) return { status: 404, body: { error: 'not_found' } };
  return { status: 200, body: { id, title } };
}

function deleteApiAnalysis(license, rawId, livemode = true) {
  const id = Number(rawId);
  if (!livemode || !Number.isInteger(id)) return { status: 404, body: { error: 'not_found' } };
  if (!deleteAnalysis(license.id, id)) return { status: 404, body: { error: 'not_found' } };
  return { status: 200, body: { deleted: true, id } };
}

router.patch('/analyses/:id', requireApiKey, safe(async (req, res) => {
  const out = await Legacy.other(actx(req), 'rename_analysis', { id: req.params.id, title: req.body?.title }, () => renameApiAnalysis(req.license, req.params.id, req.body?.title, req.livemode));
  res.status(out.status).json(out.body);
}));

router.delete('/analyses/:id', requireApiKey, safe(async (req, res) => {
  const out = await Legacy.other(actx(req), 'delete_analysis', { id: req.params.id }, () => deleteApiAnalysis(req.license, req.params.id, req.livemode));
  res.status(out.status).json(out.body);
}));

/* ── Sesión 7: extracción de facturas (Bloque 1.2) ──
 * Hasta 5 documentos por petición (1 análisis de la cuota por petición).
 * PDF digital → se extrae el texto aquí; imagen (JPG/PNG/WebP) → la lee el
 * modelo con visión; texto → tal cual. No se guarda nada: ni el archivo ni
 * los datos extraídos (a diferencia de la web, aquí no hay libro).
 *
 * Sesión 11: las facturas ELECTRÓNICAS (Facturae, UBL, CII, Factur-X/ZUGFeRD
 * embebido en PDF) se leen tal cual, sin IA. Si todos los documentos lo son,
 * la petición no gasta cuota (ai_used: false). */
const INVOICE_MAX_FILES = 5;
const INVOICE_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_B64 = 7 * 1024 * 1024;
/** Lo que ocupa la petición entera: es lo que sigue en memoria mientras un documento suyo espera turno. */
const bodyBytes = (req) => Number(req.get('content-length')) || 0;

/**
 * Lee y valida los documentos. Devuelve { error } o
 * { files (para la IA), structured (facturas ya leídas), errors }.
 * Cada entrada lleva su posición (_i) para devolver el resultado en orden.
 */
async function readInvoiceFiles(body, { license, livemode, bytes }) {
  const raw = Array.isArray(body?.files) ? body.files : [];
  if (!raw.length) return { error: { status: 400, body: { error: 'invalid_input', message: 'Envía al menos un documento en "files".' } } };
  if (raw.length > INVOICE_MAX_FILES) return { error: { status: 400, body: { error: 'too_many_files', message: `Máximo ${INVOICE_MAX_FILES} documentos por petición.` } } };
  const files = [];
  const structured = [];
  const errors = [];
  const fileIds = {}; // S23: posición → file_id de lo que ya está subido
  for (const [i, sent] of raw.entries()) {
    const up = sent?.file_id ? Docs.readUpload(license, livemode, sent.file_id) : null, f = up ? { ...up, name: sent.name || up.name } : sent;
    const name = String(f?.name || `documento-${i + 1}`).slice(0, 120);
    const mime = String(f?.mime || '').toLowerCase();
    if (up) fileIds[i] = sent.file_id;
    else if (sent?.file_id) { errors.push({ file_name: name, error: 'file_not_found', message: Docs.fileNotFound.body.message }); continue; }
    try {
      if ((typeof f?.data === 'string' && f.data.length > MAX_FILE_B64) || (typeof f?.text === 'string' && f.text.length > MAX_FILE_B64)) {
        errors.push({ file_name: name, error: 'file_too_large', message: 'El archivo supera 5 MB.' }); continue;
      }
      const s = await Reader.read(f, name, mime, { owner: license.id, bytes });
      if (s?.error === 'too_many_invoices') { errors.push({ file_name: name, error: 'unreadable_file', message: `Tiene más de ${MAX_INVOICES} facturas: divídelo en varios archivos.` }); continue; }
      if (s?.error) { errors.push({ file_name: name, error: s.error, message: 'XML no reconocido: se admiten Facturae 3.2.x, UBL 2.x (Invoice/CreditNote) y CII (Factur-X/ZUGFeRD).' }); continue; }
      if (s?.invoices) { structured.push(...s.invoices.map(inv => ({ ...inv, _i: i }))); continue; }
      if (typeof f?.text === 'string' && f.text.trim()) { files.push({ name, text: f.text.slice(0, 12000), _i: i }); continue; }
      if (typeof f?.data !== 'string' || !f.data) { errors.push({ file_name: name, error: 'empty_file', message: 'Falta "data" (base64) o "text".' }); continue; }
      if (mime === 'application/pdf') {
        const text = s.text;
        if (text.replace(/\s/g, '').length < 30) { errors.push({ file_name: name, error: 'pdf_scanned', message: 'El PDF no tiene texto (está escaneado): envíalo como imagen JPG o PNG.' }); continue; }
        files.push({ name, text, _i: i });
      } else if (INVOICE_IMAGE_MIMES.includes(mime)) {
        files.push({ name, mime, data: f.data, _i: i });
      } else {
        errors.push({ file_name: name, error: 'unsupported_type', message: 'Formatos admitidos: application/pdf, image/jpeg, image/png, image/webp, application/xml (factura electrónica) o texto.' });
      }
    } catch (e) {
      errors.push({ file_name: name, error: 'unreadable_file', message: e.code === 'busy' ? 'Ahora hay muchos documentos a la vez. Envíalo otra vez en un momento.' : 'No se ha podido leer el archivo.' });
    }
  }
  if (!files.length && !structured.length) return { error: { status: 400, body: { error: 'no_readable_files', message: 'Ningún documento se ha podido leer.', errors } } };
  return { files, structured, errors, fileIds };
}

/** ¿Hace falta la IA (y por tanto cuota) para estos documentos? */
const needsAi = (parsed) => parsed.files.length > 0;

const withChecks = ({ check_ok, _i, ...inv }) => ({ ...inv, ...checkInvoice(inv) });

async function extractInvoices({ license, body, ip, source = 'api', livemode = true, parsed = null, bytes }) {
  const p = parsed || await readInvoiceFiles(body, { license, livemode, bytes });
  if (p.error) return p.error;
  let fromAi = [];
  if (needsAi(p)) {
    if (!livemode) fromAi = sampleInvoices(p.files).map((inv, k) => ({ ...inv, _i: p.files[k]._i }));
    else {
      const out = await runAnalysis({ license, task: 'invoices', input: { files: p.files.map(({ _i, ...f }) => f) }, lang: body?.lang, ip, source });
      if (out.status !== 200) return out;
      fromAi = out.body.invoices.map((inv, k) => ({ ...inv, _i: p.files[k]?._i ?? 99 }));
    }
  }
  const invoices = [...p.structured, ...fromAi].sort((a, b) => a._i - b._i).map(inv => ({ ...withChecks(inv), ...(p.fileIds[inv._i] ? { file_id: p.fileIds[inv._i] } : {}) }));
  return { status: 200, body: { invoices, errors: p.errors, ai_used: needsAi(p), ...(livemode ? {} : { test: true }) } };
}

/**
 * Sesión 9: responde en síncrono o, con ?async=true / Prefer: respond-async,
 * encola un trabajo y devuelve 202. Los errores de entrada y de cuota se
 * devuelven al momento (no llegan a crear el trabajo).
 */
async function respond(req, res, { kind, validate, run }) {
  if (!isAsync(req)) {
    const out = await run(null);
    return res.status(out.status).json(out.body);
  }
  const pre = await validate();
  if (pre?.error) return res.status(pre.error.status).json(pre.error.body);
  if (req.livemode && (pre?.files ? needsAi(pre) : true)) {
    const limit = aiQuotaForPlan(req.license.plan);
    if (countAiAnalysesToday(req.license.id) >= limit && creditBalance(req.license.id) <= 0) {
      return res.status(429).json({ error: 'license_daily_limit_reached', message: quotaMessage(limit) });
    }
  }
  const job = jobs.createJob({ license: req.license, keyId: req.apiKey.id, kind, livemode: req.livemode, run: () => run(pre) });
  // RFC 7240: si se pidió con Prefer, se confirma que se ha respetado (S15).
  if (/respond-async/i.test(req.get('Prefer') || '')) res.set('Preference-Applied', 'respond-async');
  res.status(202).set('Location', `/api/v1/jobs/${job.id}`).json(job);
}

router.post('/analyze', requireApiKey, idempotency, safe((req, res) => respond(req, res, {
  kind: 'analyze',
  validate: () => {
    const type = String(req.body?.type || '');
    if (!TYPES.includes(type)) return { error: typeError() };
    const err = checkInput({ license: req.license, task: type, input: req.body?.data, lang: req.body?.lang });
    return err ? { error: err } : {};
  },
  run: () => analyze({ license: req.license, body: req.body, ip: req.ip, livemode: req.livemode })
})));

router.post('/invoices/extract', requireApiKey, idempotency, safe((req, res) => respond(req, res, {
  kind: 'invoices.extract',
  validate: () => readInvoiceFiles(req.body, { ...ctx(req), bytes: bodyBytes(req) }),
  run: (parsed) => extractInvoices({ license: req.license, body: req.body, ip: req.ip, livemode: req.livemode, parsed, bytes: bodyBytes(req) })
})));

/* ── Sesión 9: trabajos ── */
router.get('/jobs', requireApiKey, (req, res) => res.json({ jobs: jobs.listJobs(req.license.id, req.query.limit, req.livemode) }));

router.get('/jobs/:id', requireApiKey, (req, res) => {
  const job = jobs.getJob(req.license.id, req.params.id, req.livemode);
  if (!job) return res.status(404).json({ error: 'not_found', message: 'No existe un trabajo con ese id.' });
  res.json(job);
});

/* ── Sesión 9: webhooks (compartido con el panel, routes/dev.js) ──
 * S15: cada webhook tiene modo (`livemode`): el que crea una clave de prueba
 * solo recibe eventos de prueba, y una clave solo ve y toca los de su modo.
 * Desde el panel (livemode undefined en update/delete) se gestionan todos.
 * S24: `key`, la clave que lo hace; sin ella, el dueño en el panel. */
function createWebhook(license, body, ip, livemode = true, key = null) {
  const u = webhooks.validateUrl(body?.url);
  if (u.error) return { status: 400, body: u };
  const events = W.normalizeEvents(body?.events);
  if (!events) return { status: 400, body: { error: 'invalid_events', message: `events debe ser "*" o una lista de: ${W.EVENT_TYPES.join(', ')}.` } };
  const out = W.createEndpoint(license.id, { url: u.url, events, description: body?.description, livemode, key_id: key?.id });
  if (out.error) return { status: 400, body: { error: out.error, message: `Máximo ${W.MAX_ENDPOINTS} webhooks ${livemode ? 'reales' : 'de prueba'} por cuenta.` } };
  audit('WEBHOOK_CREATED', { license_id: license.id, ip, detail: `id=${out.endpoint.id}${livemode ? '' : ' test'}${key ? ` key=${key.id}` : ''}` });
  if (key) webhooks.tellOwner(license, key, out.endpoint.id);
  return { status: 201, body: out.endpoint };
}

function updateWebhook(license, id, body, livemode, key = null) {
  if (!W.getEndpointRow(license.id, id, livemode)) return { status: 404, body: { error: 'not_found' } };
  const patch = {};
  if (body?.url !== undefined) {
    const u = webhooks.validateUrl(body.url);
    if (u.error) return { status: 400, body: u };
    patch.url = u.url;
  }
  if (body?.events !== undefined) {
    patch.events = W.normalizeEvents(body.events);
    if (!patch.events) return { status: 400, body: { error: 'invalid_events', message: `events debe ser "*" o una lista de: ${W.EVENT_TYPES.join(', ')}.` } };
  }
  if (body?.description !== undefined) patch.description = String(body.description);
  if (body?.enabled !== undefined) {
    // S15b (sub5 #8): booleano estricto; antes !!"false" lo dejaba activado.
    if (typeof body.enabled !== 'boolean') return { status: 400, body: { error: 'invalid_enabled', message: 'enabled debe ser true o false (booleano, sin comillas).' } };
    patch.enabled = body.enabled;
  }
  const ep = W.updateEndpoint(license.id, id, patch, key?.id);
  if (!ep) return { status: 404, body: { error: 'not_found' } };
  if (key) webhooks.tellOwner(license, key, id);
  else if (!ep.enabled) W.forgetAddress(license.id, ep.url);
  return { status: 200, body: ep };
}

function deleteWebhook(license, id, ip, livemode, key = null) {
  const row = W.getEndpointRow(license.id, id, livemode);
  if (!row || !W.deleteEndpoint(license.id, id)) return { status: 404, body: { error: 'not_found' } };
  if (!key) W.forgetAddress(license.id, row.url);
  audit('WEBHOOK_DELETED', { license_id: license.id, ip, detail: `id=${id}` });
  return { status: 200, body: { deleted: true, id } };
}

const idParam = (req) => { const n = Number(req.params.id); return Number.isInteger(n) ? n : 0; };
const send = (res, out) => res.status(out.status).json(out.body);

router.get('/webhooks', requireApiKey, (req, res) => res.json({ webhooks: W.listEndpoints(req.license.id, { livemode: req.livemode }), event_types: W.EVENT_TYPES }));
router.post('/webhooks', requireApiKey, idempotency, safe(async (req, res) => send(res, await Legacy.other(actx(req), 'create_webhook', body(req), () => createWebhook(req.license, req.body, req.ip, req.livemode, req.apiKey)))));
router.get('/webhooks/:id', requireApiKey, (req, res) => {
  const ep = W.getEndpoint(req.license.id, idParam(req), { livemode: req.livemode });
  return ep ? res.json(ep) : res.status(404).json({ error: 'not_found' });
});
router.patch('/webhooks/:id', requireApiKey, safe(async (req, res) => send(res, await Legacy.other(actx(req), 'update_webhook', body(req), () => updateWebhook(req.license, idParam(req), req.body, req.livemode, req.apiKey)))));
router.delete('/webhooks/:id', requireApiKey, safe(async (req, res) => send(res, await Legacy.other(actx(req), 'delete_webhook', { id: idParam(req) }, () => deleteWebhook(req.license, idParam(req), req.ip, req.livemode, req.apiKey)))));
router.post('/webhooks/:id/test', requireApiKey, safe(async (req, res) => {
  const r = await webhooks.sendTest(req.license.id, idParam(req), req.livemode);
  return r ? res.json(r) : res.status(404).json({ error: 'not_found' });
}));

/* ── Sesión 11b: emisión de facturas ── */
const S = require('../services/invoicing');
const DI = require('../db/invoicing');
const { byAi } = require('../services/agents/delivery');

/** Emitir sin Idempotency-Key puede duplicar una factura si se reintenta: es obligatoria. */
function requireIdempotencyKey(req, res, next) {
  if (req.get('Idempotency-Key') === undefined) {
    return res.status(400).json({ error: 'idempotency_key_required', message: 'Para emitir facturas hace falta la cabecera Idempotency-Key (evita facturas duplicadas al reintentar).' });
  }
  next();
}

const ctx = (req) => ({ license: req.license, livemode: req.livemode, ip: req.ip });
// S19: igual, con la clave (los límites del dueño solo se aplican a claves de agente).
const actx = (req) => ({ ...ctx(req), apiKey: req.apiKey, res: req.res }); // `res`: si cuelga mientras espera, se suelta
const body = (req) => (req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {});

/** S15: la libreta de clientes es real; con una clave de prueba no se puede usar (customer_id). */
const testCustomerId = (b, livemode) => (!livemode && b && b.customer_id !== undefined && b.customer_id !== null && b.customer_id !== ''
  ? { status: 404, body: { error: 'customer_not_found', message: 'Con una clave de prueba no se usa la libreta de clientes real: envía los datos del cliente en "customer".' } }
  : null);

// S23: `ai`, lo pide una IA; `dry`, solo comprobar (services/invoicing issue).
function issueInvoice({ license, body: b, livemode, ip, source = 'api', ai = false, dry = false }) {
  const { rectifies_id: _r, ...rest } = b || {};
  return testCustomerId(rest, livemode) || S.issue({ license, body: rest, source, livemode, ip, ai, dry });
}
function rectifyInvoice({ license, id, body: b, livemode, ip, source = 'api', ai = false, dry = false }) {
  return testCustomerId(b, livemode) || S.issue({ license, body: { ...(b || {}), rectifies_id: id }, source, livemode, ip, ai, dry });
}

/**
 * Estado de una factura. S15: las facturas de prueba no tienen asiento en el
 * libro, así que «paid/unpaid» no se puede aplicar: error propio y claro en
 * vez del 409 status_conflict («primero revierte el estado anterior»).
 */
function setInvoiceStatus({ license, id, body: b = {}, livemode, ip }) {
  if (!livemode && (b.status === 'paid' || b.status === 'unpaid')) {
    const found = S.get({ license, id, livemode });
    if (found.status !== 200) return found;
    return { status: 409, body: { error: 'test_invoice_not_in_ledger', message: 'Las facturas de prueba (TEST-) no entran en el libro, así que no se pueden marcar como cobradas ni pendientes. «rejected» y «accepted» sí funcionan en modo prueba.' } };
  }
  return S.setStatus({ license, id, body: b, livemode, ip });
}

function listCustomers(license, query = {}, livemode = true) {
  const after = Page.decode('customers', query.cursor), limit = Page.clampLimit(query.limit, 500, 500);
  if (after === null) return Page.badCursor();
  // Con una clave de prueba no se ve la libreta real (nombres, NIF, direcciones).
  const { rows, next_cursor } = Page.page('customers', livemode ? DI.listCustomers(license.id, query.q || '', { limit: limit + 1, after }) : [], limit, c => [c.name, c.id]);
  return { status: 200, body: { customers: rows, next_cursor } };
}
function createCustomer(license, b, livemode, ai = false) {
  // Con una clave de prueba no se escribe en la libreta real: se valida y se devuelve.
  const out = livemode ? DI.createCustomer(license.id, b || {}, { unconfirmed: ai }) : DI.validateCustomer(b || {});
  if (out.error) return { status: 400, body: { error: 'invalid_input', field: out.error, message: 'Dato del cliente no válido.' } };
  return { status: livemode ? 201 : 200, body: out.customer };
}

async function sendFile(res, out) {
  if (!out.file) return res.status(out.status).json(out.body);
  res.set({ 'Content-Type': out.file.contentType, 'Content-Disposition': `attachment; filename="${out.file.filename}"`, 'Cache-Control': 'no-store' });
  res.send(out.file.body);
}

// S15 (Q6): la Idempotency-Key de una emisión dura 30 días, no 24 h.
const invoiceIdempotency = idempotencyFor({ hours: INVOICE_TTL_HOURS });
router.post('/invoices', requireApiKey, requireIdempotencyKey, invoiceIdempotency, safe(async (req, res) => send(res, await Legacy.issue(actx(req), body(req), (o) => issueInvoice({ ...ctx(req), body: body(req), ...o })))));
router.get('/invoices', requireApiKey, (req, res) => send(res, S.list({ license: req.license, query: req.query, livemode: req.livemode })));
router.get('/invoices/:id', requireApiKey, (req, res) => send(res, S.get({ license: req.license, id: idParam(req), livemode: req.livemode })));
router.post('/invoices/:id/rectify', requireApiKey, requireIdempotencyKey, invoiceIdempotency, safe(async (req, res) => send(res, await Legacy.issue(actx(req), { ...body(req), rectifies_id: idParam(req) }, (o) => rectifyInvoice({ ...ctx(req), id: idParam(req), body: body(req), ...o })))));
router.post('/invoices/:id/cancel', requireApiKey, idempotency, safe(async (req, res) => send(res, await Legacy.cancel(actx(req), idParam(req), body(req).reason, () => S.cancel({ ...ctx(req), id: idParam(req), reason: body(req).reason })))));
router.post('/invoices/:id/status', requireApiKey, idempotency, safe(async (req, res) => send(res, await Legacy.status(actx(req), idParam(req), body(req), () => setInvoiceStatus({ ...ctx(req), id: idParam(req), body: body(req) })))));
router.get('/invoices/:id/pdf', requireApiKey, safe(async (req, res) => sendFile(res, await S.pdf({ license: req.license, id: idParam(req), livemode: req.livemode }))));
router.get('/invoices/:id/xml', requireApiKey, safe(async (req, res) => sendFile(res, await S.einvoice({ license: req.license, id: idParam(req), format: req.query.format, livemode: req.livemode }))));
router.get('/customers', requireApiKey, (req, res) => send(res, listCustomers(req.license, req.query, req.livemode)));
router.post('/customers', requireApiKey, idempotency, safe(async (req, res) => send(res, await Legacy.other(actx(req), 'create_customer', body(req), () => createCustomer(req.license, body(req), req.livemode, byAi(actx(req)))))));

/* ── Sesión 9: herramientas fiscales sin IA (no gastan cuota) ── */
const input = (req) => (req.method === 'GET' ? req.query : req.body) || {};
const nif = (req, res) => send(res, T.taxId(input(req).value ?? input(req).nif));
router.get('/tax/nif', requireApiKey, nif);
router.post('/tax/nif', requireApiKey, nif);
router.post('/tax/vat', requireApiKey, (req, res) => send(res, T.vat(req.body)));
router.post('/tax/withholding', requireApiKey, (req, res) => send(res, T.withholding(req.body)));
router.post('/tax/model-130', requireApiKey, (req, res) => send(res, T.model130(req.license, req.body, { livemode: req.livemode })));
router.get('/tax/quarter', requireApiKey, (req, res) => send(res, T.quarter(req.license, req.query, { livemode: req.livemode })));
router.get('/tax/calendar', requireApiKey, (req, res) => send(res, T.calendar(req.license, req.query)));

/* ── S19: herramientas para agentes (sin IA ni créditos) ── */
const Agents = require('../services/agents');
const Sec = require('../services/agents/secret');
router.get('/agent/public-key', (_req, res) => res.json({ key: Sec.secretId(), algorithm: 'Ed25519', public_key_pem: Sec.publicPem() }));
router.post('/agent/verify-receipt', (req, res) => res.json({ valid: !!req.body?.receipt && Sec.verify(req.body.receipt, req.body.signature) }));
router.post('/agent/:tool', requireApiKey, safe(async (req, res) => {
  const out = await Agents.call(req.params.tool, { ...actx(req), body: body(req) });
  return out ? send(res, out) : res.status(404).json({ error: 'unknown_tool', message: `Herramientas: ${Agents.TOOLS.map(t => t.name).join(', ')}.` });
}));

/* ── S23: el libro, los clientes, enviar facturas y los documentos: las herramientas de arriba, por su ruta ── */
const Ledger = require('../services/agents/ledger');
const Customers = require('../services/agents/customers');
const { idOf } = require('../services/agents/input');
const runTool = (name, input) => safe(async (req, res) => send(res, await Agents.call(name, { ...actx(req), body: input(req) })));
/** En una dirección todo es texto. Lo que no sea un número o true/false se deja igual: la herramienta dirá que no vale. */
const fromText = (v) => (v === 'true' ? true : v === 'false' ? false : typeof v === 'string' && /^\d+(\.\d+)?$/.test(v) ? Number(v) : v);
const typed = (query, names) => Object.fromEntries(Object.entries(query).map(([k, v]) => [k, names.includes(k) ? fromText(v) : v]));

router.get('/ledger', requireApiKey, runTool('search_ledger', (req) => typed(req.query, ['paid', 'missing_document', 'min_total', 'max_total'])));
router.post('/ledger', requireApiKey, idempotency, runTool('add_ledger_entries', body));
router.get('/ledger/:id', requireApiKey, (req, res) => send(res, Ledger.getEntry(actx(req), req.params.id)));
router.patch('/ledger/:id', requireApiKey, safe(async (req, res) => {
  const { ledger_entry_id: _id, ...patch } = body(req), { paid, ...rest } = patch;
  const pay = paid === true && Object.keys(rest).every(k => k === 'paid_at');
  send(res, await Agents.call(pay ? 'mark_entry_paid' : 'update_ledger_entry', { ...actx(req), body: { ...(pay ? rest : patch), ledger_entry_id: idOf(req.params.id) } }));
}));
router.get('/ledger/:id/document', requireApiKey, (req, res) => Docs.sendFile(res, Docs.entryDocument(actx(req), req.params.id)));
router.post('/ledger/:id/document', requireApiKey, idempotency, runTool('attach_document', (req) => ({ ...body(req), ledger_entry_id: idOf(req.params.id) })));
router.get('/customers/:id', requireApiKey, (req, res) => send(res, Customers.getCustomer(actx(req), req.params.id)));
router.patch('/customers/:id', requireApiKey, runTool('save_customer', (req) => ({ ...body(req), customer_id: idOf(req.params.id) })));
router.post('/invoices/:id/send', requireApiKey, idempotency, runTool('send_invoice', (req) => ({ ...body(req), invoice_id: idOf(req.params.id) })));

/* S23: presupuestos, cobros, trimestre y facturas que se repiten. */
const Quotes = require('../services/agents/quotes');
const query = (...names) => (req) => typed(req.query, names), withId = (field) => (req) => ({ ...body(req), [field]: idOf(req.params.id) });
router.get('/quotes', requireApiKey, runTool('list_quotes', query()));
router.post('/quotes', requireApiKey, idempotency, runTool('create_quote', body));
router.get('/quotes/:id', requireApiKey, runTool('get_quote', (req) => ({ quote_id: idOf(req.params.id) })));
router.get('/quotes/:id/pdf', requireApiKey, safe(async (req, res) => sendFile(res, await Quotes.pdf(actx(req), req.params.id))));
router.post('/quotes/:id/send', requireApiKey, idempotency, runTool('send_quote', withId('quote_id')));
router.post('/quotes/:id/status', requireApiKey, idempotency, runTool('set_quote_status', withId('quote_id')));
router.post('/quotes/:id/invoice', requireApiKey, idempotency, runTool('invoice_quote', withId('quote_id')));
router.get('/receivables', requireApiKey, runTool('list_receivables', query('overdue', 'can_remind')));
router.post('/receivables/:id/remind', requireApiKey, idempotency, runTool('send_reminder', withId('ledger_entry_id')));
router.get('/quarter', requireApiKey, runTool('quarter_status', query()));
router.post('/quarter/ask-supplier', requireApiKey, idempotency, runTool('ask_supplier_invoice', body));
router.get('/recurring', requireApiKey, runTool('list_recurring_invoices', query()));
router.post('/recurring', requireApiKey, idempotency, runTool('save_recurring_invoice', body));
router.patch('/recurring/:id', requireApiKey, runTool('save_recurring_invoice', withId('recurring_id')));

/* Lo que ha pasado en la cuenta, del más antiguo al más nuevo (services/events.js). */
router.get('/events', requireApiKey, safe((req, res) => send(res, require('../services/events').feed({ ...actx(req), query: req.query }))));

/* Archivos. Los dos enlaces van sin clave (el enlace es el permiso): límite propio por IP y nunca en una caché. */
const linkLimiter = require('../utils/rateLimit')({ windowMs: 15 * 60 * 1000, max: process.env.NODE_ENV === 'production' ? 600 : 2000, standardHeaders: true, legacyHeaders: false, message: { error: 'rate_limited', message: 'Demasiadas peticiones. Inténtalo en unos minutos.' } });
const rawFile = express.raw({ type: () => true, limit: require('../services/files').MAX_BYTES + 1024 });
router.use('/files', (_req, res, next) => { res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }); next(); });
router.post('/files', requireApiKey, rawFile, safe(async (req, res) => send(res, await Docs.upload(actx(req), req.body, req.query.name))));
// El enlace se mira antes de recibir nada: con uno que no vale no se leen los 4 MB.
router.put('/files/upload/:token', linkLimiter, (req, res, next) => (Docs.uploadLink(req.params.token) ? next() : send(res, Docs.GONE)), rawFile, (req, res) => send(res, Docs.receive(req.params.token, req.body)));
router.get('/files/download/:token', linkLimiter, safe(async (req, res) => Docs.sendFile(res, await Docs.open(req.params.token))));
router.use('/files', Docs.onError);

/* ── S20: pasaporte financiero (solo listar y comprobar; se crea en la web) ── */
const Passports = require('../services/passports');
function listPassports(license, livemode = true) {
  // Con una clave de prueba no se ven datos reales.
  return { status: 200, body: { passports: livemode ? require('../db/passports').listPassports(license.id, { withDocument: true }) : [] } };
}
router.get('/passports', requireApiKey, (req, res) => send(res, listPassports(req.license, req.livemode)));
router.post('/passports/verify', requireApiKey, (req, res) => send(res, Passports.verify(body(req))));

module.exports = router;
module.exports.handlers = {
  listPassports,
  analyze, extractInvoices, readInvoiceFiles, bodyBytes, usage, listApiAnalyses, getApiAnalysis, renameApiAnalysis, deleteApiAnalysis, createWebhook, updateWebhook, deleteWebhook,
  issueInvoice, rectifyInvoice, setInvoiceStatus, listCustomers, createCustomer,
  TYPES, INVOICE_MAX_FILES
};
