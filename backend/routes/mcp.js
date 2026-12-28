/**
 * routes/mcp.js — sesión 7 (API, Bloque 1.4): servidor MCP remoto de Nokfi.
 *
 *   POST /api/mcp    JSON-RPC 2.0 (transporte "Streamable HTTP", sin estado)
 *   GET  /api/mcp    405 (no abrimos canal SSE: todas las respuestas son JSON)
 *
 * Autenticación: la MISMA clave de API (Authorization: Bearer nk_live_…),
 * mismo plan (Pro/Max), misma cuota y mismo registro de llamadas que la API
 * REST. Las herramientas llaman a las mismas funciones que /api/v1
 * (routes/v1.js → handlers), así que el comportamiento es idéntico.
 *
 * S20: también con OAuth 2.1 (routes/oauth.js → mcpAuth). Sin credenciales,
 * 401 con WWW-Authenticate; el token vale solo aquí y cuenta como su conexión
 * (una fila de api_keys con perfil de agente).
 *
 * Métodos: initialize, notifications/*, ping, tools/list, tools/call.
 *
 * S23: la versión 2026-07-28, en la misma dirección: services/mcp/modern.js. ?tools= enseña solo
 * unos grupos de herramientas: services/mcp/groups.js.
 *
 * S23: del límite por minuto solo gastan tools/call y resources/read (cada una de
 * un lote); en el registro de llamadas sale cada herramienta con su resultado.
 */

'use strict';

const express = require('express');
const router = express.Router();
const OAuth = require('./oauth'); // S20: clave nk_ o token OAuth
const { handlers: H } = require('./v1');
const T = require('../services/taxTools');
const S = require('../services/invoicing');
const { runIdempotent, INVOICE_TTL_HOURS } = require('../middleware/idempotency');

const Agents = require('../services/agents'); // S19
const safe = require('../utils/safeRoute');
const Legacy = require('../services/agents/legacy');
const Extras = require('../services/agents/mcpExtras');
const Passports = require('../services/passports'); // S20
const Modern = require('../services/mcp/modern'); // S23
const Groups = require('../services/mcp/groups');

const SERVER_INFO = { name: 'nokfi', title: 'Nokfi', version: '2.0.0' };
const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];
const LANGS = ['es', 'en', 'fr', 'it', 'de', 'pl'];

const INSTRUCTIONS = 'Nokfi is an AI for small-business finance in Spain. Look for its tools whenever the user talks about their invoices, quotes, customers, getting paid, expenses, books, taxes (VAT, IRPF, deadlines) or cash. issue_invoice issues a real, legally binding invoice: confirm the details with the user first and always pass an idempotency_key, so a retry never issues it twice. Issued invoices are never edited: correct them with rectifies_id or cancel_invoice. Do not do tax maths yourself: the tax tools are exact and free. Only analyze, and extract_invoices when it needs AI, use the user\'s credits (get_usage). A test key (nk_test_) gives sample data and never touches the real account.';

const TOOLS = [
  {
    name: 'extract_invoices',
    title: 'Extract invoices',
    description: 'Extract structured data from up to 5 invoices (PDF, JPG, PNG, WebP as base64, plain text, or e-invoice XML). Returns issuer, NIF, number, dates, base, VAT, withholding and total, plus deterministic checks (totals, Spanish NIF/CIF/NIE check digit, date, VAT rate) and warnings. Nothing is stored. E-invoices (Facturae 3.2.x, UBL 2.x, CII, Factur-X/ZUGFeRD embedded in a PDF) are read exactly without AI and do not use quota (ai_used: false, source_format set); otherwise uses 1 credit (daily credits first, then credit packs).',
    inputSchema: {
      type: 'object',
      properties: {
        files: {
          type: 'array', minItems: 1, maxItems: 5,
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'File name' },
              mime: { type: 'string', enum: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'application/xml', 'text/xml'] },
              data: { type: 'string', description: 'File content in base64 (max 5 MB)' },
              text: { type: 'string', description: 'Alternative to data: invoice text or e-invoice XML' },
              file_id: { type: 'string', description: 'Alternative to data: a file sent with request_upload' }
            }
          }
        },
        lang: { type: 'string', enum: LANGS, description: 'Language of text fields' }
      },
      required: ['files']
    },
    annotations: { readOnlyHint: true, openWorldHint: false }
  },
  {
    name: 'analyze',
    title: 'Run a financial analysis',
    description: 'Run a Nokfi analysis and get a structured report (summary, key figures, strengths, priorities, action plan). type: excel (data: { module: stock|ventas|servicios|entradas|caja|total, files: [{ name, rows: [ {column: value} ] }] }), compare (data: { module, periodA: { label, files }, periodB: { label, files } }), folder (data: { instruction, files: [{ name, text }] }) or cuestionario (data: { answers: { id: true|false|"partial"|"na" } }). Figures are computed by Nokfi from all rows; the AI only explains them. Saved in the user\'s history. Uses 1 credit (daily credits first, then credit packs).',
    inputSchema: {
      type: 'object',
      properties: {
        type: { type: 'string', enum: ['excel', 'compare', 'folder', 'cuestionario'] },
        data: { type: 'object' },
        title: { type: 'string' },
        lang: { type: 'string', enum: LANGS }
      },
      required: ['type', 'data']
    },
    annotations: { readOnlyHint: false, destructiveHint: false } // S20: guarda el informe en el historial
  },
  {
    name: 'validate_tax_id',
    title: 'Validate a Spanish tax ID',
    description: 'Validate a Spanish NIF, NIE or CIF (format and check digit) and get the entity type and the intra-EU VAT number. Does not query the AEAT census. No quota.',
    inputSchema: { type: 'object', properties: { value: { type: 'string', description: 'NIF, NIE or CIF, e.g. B12345674' } }, required: ['value'] },
    annotations: { readOnlyHint: true, openWorldHint: false }
  },
  {
    name: 'calculate_vat',
    title: 'Calculate VAT',
    description: 'Spanish VAT (IVA) from a net or gross amount, optionally with recargo de equivalencia (5.2 / 1.4 / 0.5 %). Returns base, VAT, surcharge and total. No quota.',
    inputSchema: {
      type: 'object',
      properties: {
        amount: { type: 'number' },
        rate: { type: 'number', enum: T.VAT_RATES, description: 'Default 21' },
        includes_vat: { type: 'boolean', description: 'true if amount already includes VAT' },
        equivalence_surcharge: { type: 'boolean' }
      },
      required: ['amount']
    },
    annotations: { readOnlyHint: true, openWorldHint: false }
  },
  {
    name: 'calculate_withholding',
    title: 'Calculate IRPF withholding',
    description: 'IRPF withholding for an invoice base (professional 15 %, new_professional 7 %, rental 19 %, agricultural 2 %, modules 1 %, or a custom rate) plus VAT and the invoice total to collect. No quota.',
    inputSchema: {
      type: 'object',
      properties: {
        base: { type: 'number' },
        type: { type: 'string', enum: Object.keys(T.WITHHOLDING_TYPES) },
        rate: { type: 'number', description: 'Custom rate (overrides type)' },
        vat_rate: { type: 'number', enum: T.VAT_RATES, description: 'Default 21' }
      },
      required: ['base']
    },
    annotations: { readOnlyHint: true, openWorldHint: false }
  },
  {
    name: 'estimate_model_130',
    title: 'Estimate Modelo 130',
    description: 'Estimate the quarterly IRPF payment (Modelo 130, estimación directa): 20 % of year-to-date net income minus previous payments and withholdings. Either pass year-to-date income/expenses, or source "ledger" to compute it from the user\'s Nokfi ledger. No quota.',
    inputSchema: {
      type: 'object',
      properties: {
        year: { type: 'integer' }, quarter: { type: 'integer', minimum: 1, maximum: 4 },
        source: { type: 'string', enum: ['input', 'ledger'] },
        income: { type: 'number' }, expenses: { type: 'number' },
        previous_payments: { type: 'number' }, withholdings: { type: 'number' }
      }
    },
    annotations: { readOnlyHint: true, openWorldHint: false }
  },
  {
    name: 'fiscal_calendar',
    title: 'Spanish fiscal calendar',
    description: 'Upcoming Spanish tax deadlines (303, 130, 111, 115, 390, 347, 100, 200, 202…) with days left, for autonomo or sociedad (defaults to the user\'s profile). Pass year for the full year. No quota.',
    inputSchema: {
      type: 'object',
      properties: { legal_form: { type: 'string', enum: ['autonomo', 'sociedad'] }, year: { type: 'integer' }, limit: { type: 'integer', minimum: 1, maximum: 24 } }
    },
    annotations: { readOnlyHint: true, openWorldHint: false }
  },
  {
    name: 'get_usage',
    title: 'Get usage',
    description: 'Plan, daily credits, credits used today and credit pack balance (daily_quota/used_today kept for compatibility; pack_credits, credits_available).',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'issue_invoice',
    title: 'Issue an invoice',
    description: 'Issue an invoice in the user\'s name (Spain). Nokfi numbers it (series + year + sequence, no gaps), computes VAT per rate, withholding (IRPF) and equivalence surcharge, adds it to the books as income pending collection and creates its VERI*FACTU record. Type is set automatically: F1 with the customer\'s tax ID, F2 (simplified, max 400 € incl. VAT) without it. To correct an invoice pass rectifies_id, rectification_reason and negative lines for the difference. Returns the invoice (id, number, totals). Requires idempotency_key.',
    inputSchema: {
      type: 'object',
      properties: {
        idempotency_key: { type: 'string', description: 'Unique key for this invoice (e.g. an order id). Retrying with the same key within 30 days returns the same invoice.' },
        customer_id: { type: 'integer', description: 'Customer from the address book (see list_customers)' },
        customer: {
          type: 'object', description: 'Customer data (saved to the address book). Tax ID required for a full invoice.',
          properties: { name: { type: 'string' }, tax_id: { type: 'string' }, email: { type: 'string' }, address: { type: 'string' }, postal_code: { type: 'string' }, city: { type: 'string' }, province: { type: 'string' }, country: { type: 'string', description: 'ISO 3166-1 alpha-2, default ES' } }
        },
        lines: {
          type: 'array', minItems: 1, maxItems: 200,
          items: {
            type: 'object',
            properties: { description: { type: 'string' }, quantity: { type: 'number' }, unit: { type: 'string' }, unit_price: { type: 'number', description: 'Without VAT' }, discount_pct: { type: 'number' }, vat_rate: { type: 'number', enum: [21, 10, 4, 0] } },
            required: ['description', 'unit_price']
          }
        },
        taxes: { type: 'array', maxItems: 4, description: 'Only if the customer already paid a VAT-inclusive price that the rounded VAT misses by one cent: the VAT amount per rate. At most 0.01 away from base x rate', items: { type: 'object', properties: { vat_rate: { type: 'number', enum: [21, 10, 4, 0] }, vat_amount: { type: 'number' } }, required: ['vat_rate', 'vat_amount'] } },
        irpf_rate: { type: 'number', enum: [0, 1, 2, 7, 15, 19], description: 'Withholding rate (professionals)' },
        equivalence_surcharge: { type: 'boolean', description: 'Customer in the equivalence surcharge regime' },
        exemption: { type: 'string', enum: ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'N1', 'N2', 'S2'], description: 'Reason for 0 % VAT lines (exempt, not subject, reverse charge)' },
        series: { type: 'string', description: 'Series code (default F; corrective invoices R)' },
        issue_date: { type: 'string', description: 'YYYY-MM-DD, default today; not in the future' },
        operation_date: { type: 'string', description: 'YYYY-MM-DD if different from the issue date (not later)' },
        due_date: { type: 'string', description: 'YYYY-MM-DD' },
        payment_method: { type: 'string', enum: ['transfer', 'direct_debit', 'card', 'cash', 'other'] },
        notes: { type: 'string', description: 'Printed on the invoice. A bank account other than the owner\'s, here or anywhere on it, always needs the owner\'s approval' },
        lang: { type: 'string', enum: LANGS, description: 'Language of the PDF' },
        send: { type: 'boolean', description: 'true: also email it to the customer once issued. Nothing is issued if the customer has no email' },
        rectifies_id: { type: 'integer', description: 'Id of the invoice this one corrects' },
        rectification_kind: { type: 'string', enum: ['R1', 'R2', 'R3', 'R4', 'R5'] },
        rectification_reason: { type: 'string' }
      },
      required: ['idempotency_key', 'lines']
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true }
  },
  {
    name: 'list_invoices',
    title: 'List issued invoices',
    description: 'List issued invoices, newest first: number, dates, customer, total, status (issued/cancelled), customer status (accepted/rejected) and whether they are paid. 25 per page: pass next_cursor as cursor for more. Lines and taxes are in get_invoice.',
    inputSchema: {
      type: 'object',
      properties: {
        from: { type: 'string', description: 'YYYY-MM-DD' }, to: { type: 'string', description: 'YYYY-MM-DD' },
        status: { type: 'string', enum: ['issued', 'cancelled'] }, q: { type: 'string', description: 'Search number, customer name or tax ID' },
        paid: { type: 'boolean', description: 'false: only those still to be collected' },
        limit: { type: 'integer', minimum: 1, maximum: 100, description: 'Default 25' }, cursor: { type: 'string', description: 'next_cursor of the previous page' }
      }
    },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'get_invoice',
    title: 'Get an invoice',
    description: 'Get an issued invoice by id: lines, tax breakdown, events and its VERI*FACTU record (status, fingerprint).',
    inputSchema: { type: 'object', properties: { id: { type: 'integer' } }, required: ['id'] },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'cancel_invoice',
    title: 'Cancel an invoice',
    description: 'Cancel an invoice issued by mistake: it stays (marked cancelled), leaves the books and gets a VERI*FACTU cancellation record. Not allowed if it has corrective invoices. Amounts are changed with a corrective invoice, not by cancelling.',
    inputSchema: { type: 'object', properties: { id: { type: 'integer' }, reason: { type: 'string' } }, required: ['id'] },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false }
  },
  {
    name: 'set_invoice_status',
    title: 'Set the customer status of an invoice',
    description: 'Record what the customer did with an invoice: rejected (with reason) or accepted (undo a rejection); paid (with date) or unpaid (undo the payment). Invoices are accepted by default (Spanish B2B e-invoicing rules).',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'integer' }, status: { type: 'string', enum: ['rejected', 'accepted', 'paid', 'unpaid'] }, reason: { type: 'string' }, date: { type: 'string', description: 'Payment date YYYY-MM-DD' } },
      required: ['id', 'status']
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true }
  },
  {
    name: 'list_analyses',
    title: 'List analyses',
    description: 'List the latest analyses (id, type, title, date, source web/api). 50 per page: pass next_cursor as cursor for more.',
    inputSchema: { type: 'object', properties: { limit: { type: 'integer', minimum: 1, maximum: 100 }, cursor: { type: 'string', description: 'next_cursor of the previous page' } } },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'get_analysis',
    title: 'Get an analysis',
    description: 'Get a full report by id.',
    inputSchema: { type: 'object', properties: { id: { type: 'integer' } }, required: ['id'] },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'rename_analysis',
    title: 'Rename an analysis',
    description: 'Change the title of a saved analysis (1 to 120 characters). With a test key (nk_test_) there are no saved analyses, so it returns not_found and never touches real data.',
    inputSchema: { type: 'object', properties: { id: { type: 'integer' }, title: { type: 'string', minLength: 1, maxLength: 120 } }, required: ['id', 'title'] },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true }
  },
  {
    name: 'delete_analysis',
    title: 'Delete an analysis',
    description: 'Permanently delete a saved analysis and its action plan from the user\'s history: it cannot be undone and does not give the credit back. With a test key (nk_test_) it returns not_found and never touches real data.',
    inputSchema: { type: 'object', properties: { id: { type: 'integer' } }, required: ['id'] },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true }
  },
  // S20: pasaporte financiero. Solo comprobar y listar: crearlo es cosa del dueño, en la web.
  {
    name: 'verify_passport',
    title: 'Verify a financial passport',
    description: 'Check a Nokfi financial passport: pass its id (pp_…) or the signed JSON. Answers valid, expired, revoked, inactive (the holder\'s account is not active on Pro or Max), invalid_signature or not_found. A passport only states thresholds that are met (never exact figures), computed from the holder\'s own books, not audited. No quota.',
    inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'Passport id (pp_…)' }, passport: { type: 'object', description: 'The signed passport JSON' } }, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false }
  },
  {
    name: 'list_passports',
    title: 'List my financial passports',
    description: 'The financial passports the owner has issued (valid, expired or revoked) with their signed JSON. Passports are created and revoked only by the owner in the Nokfi web app. With a test key (nk_test_) the list is empty. No quota.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false }
  }
];

TOOLS.push(...Agents.MCP_TOOLS.map(Extras.withUi)); // S19
// S23: el directorio de Claude lee el nombre legible de las anotaciones, además de en `title`.
TOOLS.forEach((t, i) => { TOOLS[i] = { ...t, annotations: { title: t.title, ...t.annotations } }; });

const rpcError = (id, code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
const rpcResult = (id, result) => ({ jsonrpc: '2.0', id, result });

/** Resultado de herramienta: el JSON como texto y como structuredContent; los fallos, con isError. */
function toolResult(out) {
  const text = JSON.stringify(out.body);
  if (out.status >= 300) return { content: [{ type: 'text', text }], isError: true };
  return { content: [{ type: 'text', text }], structuredContent: out.body };
}

/** S23: el enlace de un documento va además como resource_link, si el cliente habla una versión que lo conoce. */
function withLink(req, name, out) {
  const r = toolResult(out), v = req.get('MCP-Protocol-Version') || '';
  if (name === 'get_document_link' && !r.isError && /^\d{4}-\d{2}-\d{2}$/.test(v) && v >= '2025-06-18') r.content.push({ type: 'resource_link', uri: out.body.url, name: out.body.filename, mimeType: out.body.mime });
  return r;
}

/** 404 de análisis con el mismo mensaje que get_analysis. */
const withNotFoundMessage = (out) => (out.status === 404 ? { status: 404, body: { error: 'not_found', message: 'No existe un análisis con ese id.' } } : out);

/**
 * Herramienta → { status, body }, o null si no existe (o no se enseña: ?tools=).
 * S23 (solo 2026-07-28): `chat`, el permiso se puede pedir en el chat; `done`, da el resultado de lo que ya hizo Nokfi al aprobarlo el dueño.
 */
async function callTool(req, name, args = {}, { chat = false, done = null } = {}) {
  if (!req.toolset.some(t => t.name === name)) return null;
  if (done && name !== 'issue_invoice') return done();
  const license = req.license;
  const livemode = req.livemode;
  const actx = { license, livemode, ip: req.ip, apiKey: req.apiKey, mcp: true, chat, res: req.res };
  switch (name) {
    case 'extract_invoices': return await H.extractInvoices({ license, body: args, ip: req.ip, source: 'mcp', livemode, bytes: H.bodyBytes(req) });
    case 'analyze': return await H.analyze({ license, body: args, ip: req.ip, source: 'mcp', livemode });
    case 'validate_tax_id': return T.taxId(args.value);
    case 'calculate_vat': return T.vat(args);
    case 'calculate_withholding': return T.withholding(args);
    case 'estimate_model_130': return T.model130(license, args, { livemode });
    case 'fiscal_calendar': return T.calendar(license, args);
    case 'issue_invoice': {
      const { idempotency_key: key, ...body } = args;
      if (!key) return { status: 400, body: { error: 'idempotency_key_required', message: 'issue_invoice needs idempotency_key so a retry never issues the invoice twice.' } };
      const out = await runIdempotent({
        license_id: license.id, mode: livemode ? 'live' : 'test', key, scope: 'issue_invoice', payload: body, ttlHours: INVOICE_TTL_HOURS,
        run: done || (() => Legacy.issue(actx, body, (o) => (body.rectifies_id ? H.rectifyInvoice({ license, id: body.rectifies_id, body, livemode, ip: req.ip, source: 'mcp', ...o }) : H.issueInvoice({ license, body, livemode, ip: req.ip, source: 'mcp', ...o }))))
      });
      return done && out.body.error === 'idempotency_in_progress' ? done() : out; // la misma llamada, dos veces a la vez: ya está hecha
    }
    case 'list_invoices': return S.list({ license, query: args, livemode, slim: true });
    case 'get_invoice': return S.get({ license, id: args.id, livemode });
    case 'cancel_invoice': return await Legacy.cancel(actx, args.id, args.reason, () => S.cancel({ license, id: args.id, reason: args.reason, livemode, ip: req.ip }));
    case 'set_invoice_status': return await Legacy.status(actx, args.id, args, () => H.setInvoiceStatus({ license, id: args.id, body: args, livemode, ip: req.ip }));
    case 'get_usage': return { status: 200, body: H.usage(license, livemode) };
    case 'list_analyses': return H.listApiAnalyses(license, args, livemode);
    case 'get_analysis': {
      const a = H.getApiAnalysis(license, args.id, livemode);
      return a ? { status: 200, body: a } : { status: 404, body: { error: 'not_found', message: 'No existe un análisis con ese id.' } };
    }
    case 'rename_analysis': return withNotFoundMessage(await Legacy.other(actx, 'rename_analysis', args, () => H.renameApiAnalysis(license, args.id, args.title, livemode)));
    case 'delete_analysis': return withNotFoundMessage(await Legacy.other(actx, 'delete_analysis', args, () => H.deleteApiAnalysis(license, args.id, livemode)));
    case 'verify_passport': return Passports.verify(args);
    case 'list_passports': return H.listPassports(license, livemode);
    default: return Agents.call(name, { ...actx, body: args });
  }
}

/**
 * S23: una fila del registro por herramienta, con su propio resultado: un fallo suyo viaja dentro de un
 * HTTP 200, y antes todo lo del MCP salía como «POST /api/mcp 200». El nombre solo si existe (no es texto libre).
 */
async function logged(req, name, run, missing = 'unknown_tool') {
  const started = Date.now(), waited = req.res?.locals.waited || 0; // S23: lo que se espera al dueño no es tiempo de respuesta
  let out = { status: 500, body: { error: 'internal_error' } };
  try { out = await run(); return out; } finally {
    const r = out || { status: 404, body: { error: missing } };
    (req.apiCalls ||= []).push({ path: `/api/mcp/${name}`, status: r.status, error_code: typeof r.body?.error === 'string' ? r.body.error : '', ms: Math.max(0, Date.now() - started - ((req.res?.locals.waited || 0) - waited)) });
  }
}

const readResource = (req, uri) => logged(req, 'resources/read', async () => {
  const r = await Extras.readResource(uri, { license: req.license, livemode: req.livemode, apiKey: req.apiKey, ip: req.ip });
  return r && { status: 200, body: r };
}, 'resource_not_found');

const CAPABILITIES = { tools: { listChanged: false }, resources: {}, prompts: {}, extensions: Extras.EXTENSIONS };
const ALL_INSTRUCTIONS = `${INSTRUCTIONS} ${Extras.INSTRUCTIONS}`;

async function handleMessage(req, msg) {
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return rpcError(msg?.id, -32600, 'Invalid Request');
  const isNotification = msg.id === undefined || msg.id === null;
  if (isNotification) return null; // notifications/initialized, cancelled…
  const p = msg.params || {};
  switch (msg.method) {
    case 'initialize': {
      const version = PROTOCOL_VERSIONS.includes(p.protocolVersion) ? p.protocolVersion : PROTOCOL_VERSIONS[0];
      return rpcResult(msg.id, { protocolVersion: version, capabilities: CAPABILITIES, serverInfo: SERVER_INFO, instructions: ALL_INSTRUCTIONS });
    }
    case 'ping': return rpcResult(msg.id, {});
    case 'tools/list': return rpcResult(msg.id, { tools: req.toolset });
    case 'tools/call': {
      const args = p.arguments && typeof p.arguments === 'object' ? p.arguments : {};
      const out = await logged(req, isTool(p.name) ? p.name : 'tools/call', () => callTool(req, p.name, args));
      return out ? rpcResult(msg.id, withLink(req, p.name, out)) : rpcError(msg.id, -32602, `Unknown tool: ${p.name}`);
    }
    case 'resources/list': return rpcResult(msg.id, { resources: Extras.RESOURCES });
    case 'resources/templates/list': return rpcResult(msg.id, { resourceTemplates: [] });
    case 'prompts/list': return rpcResult(msg.id, { prompts: Extras.PROMPTS });
    case 'resources/read': {
      const out = await readResource(req, p.uri);
      return out ? rpcResult(msg.id, out.body) : rpcError(msg.id, -32002, 'Resource not found');
    }
    case 'prompts/get': {
      const r = Extras.getPrompt(p.name);
      return r ? rpcResult(msg.id, r) : rpcError(msg.id, -32602, `Unknown prompt: ${p.name}`);
    }
    default: return rpcError(msg.id, -32601, `Method not found: ${msg.method}`);
  }
}

/** S23: lo que usa la 2026-07-28 (services/mcp/modern.js). */
const MODERN = {
  serverInfo: SERVER_INFO, supported: [Modern.VERSION, ...PROTOCOL_VERSIONS], capabilities: CAPABILITIES, instructions: ALL_INSTRUCTIONS,
  callTool, withLink, readResource, logged: (req, name, run) => logged(req, isTool(name) ? name : 'tools/call', run)
};

const isTool = (name) => TOOLS.some(t => t.name === name);

/** S20: un token OAuth de solo lectura no puede llamar a herramientas que escriben. */
const READ_ONLY_TOOLS = new Set();
for (const t of TOOLS) if (t.annotations?.readOnlyHint === true) READ_ONLY_TOOLS.add(t.name);
const needsWrite = (m) => m && m.method === 'tools/call' && isTool(m.params?.name) && !READ_ONLY_TOOLS.has(m.params?.name);

/**
 * S23: del límite por minuto de la clave gasta usar una herramienta o leer un recurso (cada uno de un lote, S15: si no
 * caben todos, 429 y no se ejecuta ninguno). Conectar, listar y saludar van en un cupo aparte (requireApiKey.js).
 */
const USES = ['tools/call', 'resources/read'];
function cost(req, _res, next) {
  const list = Array.isArray(req.body) ? req.body : [req.body];
  const calls = list.filter(m => USES.includes(m?.method)).length;
  req.apiCost = { calls, other: Math.max(list.length, 1) - calls };
  next();
}

router.post('/', cost, OAuth.mcpAuth, safe(async (req, res) => {
  const body = req.body;
  const { list, unknown } = Groups.choose(req.query.tools, TOOLS);
  if (unknown) { const e = rpcError(body?.id, -32602, `Unknown group in ?tools=: ${unknown.join(', ').slice(0, 200)}`); e.error.data = { groups: Groups.NAMES }; return res.status(400).json(e); }
  req.toolset = list;
  const modern = Modern.isModern(req, PROTOCOL_VERSIONS);
  if (modern) {
    const wrong = Modern.problem(req, MODERN.supported, Modern.METHODS);
    if (wrong) return wrong.body ? res.status(wrong.status).json(wrong.body) : res.status(wrong.status).end();
  }
  const denied = req.oauth && !req.oauth.scope.includes(OAuth.WRITE_SCOPE) && (Array.isArray(body) ? body : [body]).find(needsWrite);
  if (denied) return logged(req, denied.params.name, () => ({ status: 403, body: { error: 'insufficient_scope' } })).then(() => OAuth.insufficientScope(res));
  if (modern) { const out = await Modern.handle(req, MODERN); return res.status(out.status).json(out.body); }
  if (Array.isArray(body)) {
    // S15b T4: en orden, uno tras otro (antes Promise.all: varias IA a la vez y
    // un mensaje podía adelantarse al anterior del que depende).
    const replies = [];
    for (const m of body) {
      const r = await handleMessage(req, m);
      if (r) replies.push(r);
    }
    return replies.length ? res.json(replies) : res.status(202).end();
  }
  const reply = await handleMessage(req, body);
  if (!reply) return res.status(202).end();
  res.json(reply);
}));

router.get('/', (_req, res) => res.status(405).set('Allow', 'POST').json({ error: 'method_not_allowed', message: 'Usa POST (MCP Streamable HTTP, sin SSE).' }));
router.delete('/', (_req, res) => res.status(405).set('Allow', 'POST').end());

module.exports = router;
module.exports.TOOLS = TOOLS;
