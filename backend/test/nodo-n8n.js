/**
 * test/nodo-n8n.js — S23, pieza 5: el nodo n8n COMPILADO contra un Nokfi local, con un contexto de n8n simulado.
 * Va aparte de la batería porque necesita compilar el nodo:
 *
 *   cd integrations/n8n && npm run build
 *   node backend/test/nodo-n8n.js
 *
 * NODO_ANTES=<carpeta dist de la 0.4.0>: además compara las operaciones de siempre, petición a petición, con las
 * de esa versión. DEMO_PORT cambia el puerto (4551). Nada sale de este ordenador: la IA y el email son de mentira.
 */
'use strict';

const fs = require('fs'), os = require('os'), path = require('path');

const N8N = path.join(__dirname, '../../integrations/n8n');
const DIST = path.join(N8N, 'dist');
if (!fs.existsSync(path.join(DIST, 'nodes/Nokfi/client.js'))) { console.error('Falta compilar el nodo: cd integrations/n8n && npm run build'); process.exit(1); }
const PORT = Number(process.env.DEMO_PORT) || 4551, DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nokfi-nodo-'));
process.on('exit', () => fs.rmSync(DIR, { recursive: true, force: true }));
Object.assign(process.env, {
  NODE_ENV: 'test', PORT: String(PORT), DB_PATH: path.join(DIR, 'nodo.db'), BASE_URL: `http://localhost:${PORT}`, ADMIN_SECRET: 'f'.repeat(64),
  ALLOWED_ORIGINS: 'http://localhost', APP_PUBLIC_URL: 'http://localhost', RESEND_API_KEY: 're_test', GEMINI_API_KEY: 'fake', AI_PROVIDERS: 'gemini', API_RATE_PER_MINUTE: '100000',
});

// La versión de antes puede estar en cualquier carpeta: su `n8n-workflow` es el mismo que el de ahora.
const Module = require('module'), resolve = Module._resolveFilename;
Module._resolveFilename = function (name, ...rest) { return resolve.call(this, name === 'n8n-workflow' ? path.join(N8N, 'node_modules/n8n-workflow') : name, ...rest); };
const { NodeHelpers } = require('n8n-workflow');
const say = console.log.bind(console); // el servidor escribe mucho: aquí solo salen las comprobaciones
const BASE = `http://localhost:${PORT}`, net = global.fetch;
let ok = 0, bad = 0;
const check = (name, value) => { if (value) ok++; else { bad++; say(`  FAIL ${name}`); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b) || (say('     ', JSON.stringify(a)?.slice(0, 900), '\n    ≠ ', JSON.stringify(b)?.slice(0, 900)), false);
const wait = (ms) => new Promise(r => setTimeout(r, ms));

/* ── La IA y el email, de mentira ── */
const mails = []; let mailFails = false, aiReads = null;
global.fetch = async (url, o) => {
  const u = String(url);
  if (u.startsWith(BASE)) return net(url, o);
  if (u.includes('api.resend.com')) {
    if (mailFails) return { ok: false, status: 500, json: async () => ({}), text: async () => 'x' };
    mails.push(JSON.parse(o.body)); return { ok: true, status: 200, json: async () => ({ id: 'x' }), text: async () => '{}' };
  }
  if (u.includes('generativelanguage')) {
    const text = JSON.stringify(aiReads || { summary: 'Informe', priorities: [{ title: 'x', detail: 'y', severity: 'low' }], action_plan: [{ title: 'z' }] });
    return { ok: true, status: 200, text: async () => '', json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) };
  }
  throw new Error(`Petición a fuera: ${u}`);
};

/* ── n8n simulado ── */
const load = (dist, name) => { const M = require(path.join(dist, `nodes/${name}/${name}.node.js`))[name]; return new M(); };
const node = load(DIST, 'Nokfi');
let runs = 0;
/** Lo que hace n8n al pedir: con `ignoreHttpStatusErrors` y `returnFullResponse`, la respuesta entera; si no, el cuerpo o un error. */
async function http(key, log, o) {
  const buffer = Buffer.isBuffer(o.body);
  const headers = { Authorization: `Bearer ${key}`, ...(o.body && !buffer ? { 'Content-Type': 'application/json' } : {}), ...o.headers };
  const body = o.body ? (buffer ? o.body : JSON.stringify(o.body)) : undefined;
  log.push({ method: o.method, path: o.url.replace(`${BASE}/api/v1`, ''), body: buffer ? `<${o.body.length}>` : o.body && JSON.parse(body), key: o.headers?.['Idempotency-Key'] });
  if (http.fake) { const r = http.fake(log.at(-1)); if (r) return answer(o, r.status, r.headers || {}, Buffer.from(typeof r.body === 'string' ? r.body : JSON.stringify(r.body))); }
  const r = await net(o.url, { method: o.method, headers, body });
  return answer(o, r.status, Object.fromEntries(r.headers), Buffer.from(await r.arrayBuffer()));
}
function answer(o, status, headers, buf) {
  let out = buf;
  if (o.encoding !== 'arraybuffer') { out = buf.toString('utf8'); if (o.json || /json/.test(headers['content-type'] || '')) try { out = JSON.parse(out); } catch { /* texto */ } }
  if (status >= 400 && !o.ignoreHttpStatusErrors) throw Object.assign(new Error(`Request failed with status code ${status}`), { response: { status, body: out }, statusCode: status });
  return o.returnFullResponse ? { statusCode: status, headers, body: out } : out;
}
/** Ejecuta el nodo con los parámetros que pondría el editor (los que faltan, por defecto). */
async function run(key, params, { items = [{ json: {} }], keep = false, type = node, memory = {}, execution = `e${++runs}`, signal, base = BASE } = {}) {
  const log = [];
  const all = NodeHelpers.getNodeParameters(type.description.properties, params, true, false, { typeVersion: 1 }, type.description);
  const missing = Object.keys(params).filter(k => !(k in all));
  if (missing.some(k => k !== 'dataSource')) throw new Error(`Parámetros que el nodo no enseña: ${missing}`);
  const ctx = {
    getInputData: () => items,
    getNodeParameter: (name, i, fallback) => {
      if (name in all) { const v = all[name]; return typeof v === 'function' ? v(items[i], i) : v; }
      if (fallback === undefined) throw new Error(`Could not get parameter ${name}`);
      return fallback;
    },
    getCredentials: async () => ({ apiKey: key, baseUrl: base }),
    getNode: () => ({ id: 'nodo', name: 'Nokfi', type: 'nokfi', typeVersion: 1, parameters: {}, position: [0, 0] }),
    getExecutionId: () => execution, getWorkflowStaticData: () => memory, getExecutionCancelSignal: () => signal,
    continueOnFail: () => keep, logger: console,
    helpers: {
      httpRequestWithAuthentication: async (_c, o) => http(key, log, o),
      assertBinaryData: (i, name) => { const b = items[i].binary?.[name]; if (!b) throw new Error(`This operation expects the node's input data to contain a binary file '${name}', but none was found [item ${i}]`); return b; },
      getBinaryDataBuffer: async (i, name) => items[i].binary[name].buffer,
      prepareBinaryData: async (buffer, fileName, mimeType) => ({ buffer, fileName, mimeType }),
      returnJsonArray: (j) => [].concat(j).map(json => ({ json })),
    },
  };
  const out = { log, memory };
  try { out.items = (await type.execute.call(ctx))[0]; out.json = out.items.map(x => x.json); } catch (e) { out.error = e; }
  return out;
}
const op = async (key, resource, operation, params = {}, o) => { const r = await op0(key, resource, operation, params, o); if (process.env.VER) say(resource, operation, r.error ? [r.error.message, r.error.description] : JSON.stringify(r.json).slice(0, 700)); return r; };
const op0 = (key, resource, operation, params = {}, o) => run(key, { resource, operation, ...params }, o);
const file = (buffer, fileName, mimeType = 'application/pdf') => ({ buffer, fileName, mimeType });
const mail = (...files) => [{ json: {}, binary: Object.fromEntries(files.map((f, k) => [`attachment_${k}`, f])) }];

(async () => {
  console.log = console.info = () => {};
  process.stdout.write = ((write) => (x, ...r) => (/^(GET|POST|PUT|PATCH|DELETE) \//.test(String(x).replace(/\x1b\[\d*m/g, '')) ? true : write(x, ...r)))(process.stdout.write.bind(process.stdout));
  require('../server');
  for (let i = 0; i < 100; i++) { try { if ((await net(`${BASE}/api/health`)).ok) break; } catch { /* aún no */ } await wait(100); }
  const db = require('../db/database'), A = require('../db/agents'), F = require('../db/finance'), D = require('../db/invoicing');
  const { createApiKey } = require('../db/apikeys'), { ubl } = require('./fixtures/einvoices');
  const TODAY = F.todayIso(), plus = (n) => { const d = new Date(`${TODAY}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  let n = 0;
  const account = () => {
    const id = Number(db.getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'max', 'active', 'x')").run(`NODO-BBBB-CCCC-${1000 + ++n}`, `nodo${n}@example.com`).lastInsertRowid);
    db.upsertCompanyProfile(id, { company_name: 'Taller Mario', lang: 'es' });
    D.saveBillingProfile(id, { legal_name: 'Taller Mario SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid', iban: 'ES9121000418450200051332' });
    const k = createApiKey(id, 'n8n');
    return { id, key: k.key, keyId: k.id, ...(({ key, id: testId }) => ({ test: key, testId }))(createApiKey(id, 'prueba', { mode: 'test' })), web: db.createSession(id).token };
  };
  const level = (a, l, max = 100000) => A.saveProfile(a.id, a.keyId, { name: 'n8n', levels: { collections: l, expenses: l, invoices: l, taxes: l }, max_amount: max });
  const decide = async (a, id, approve = true) => (await net(`${BASE}/api/approvals/agent/${id}`, { method: 'POST', headers: { Authorization: `Bearer ${a.web}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ approve }) })).json();
  const pending = (a) => A.listApprovals(a.id, { pending: true });
  const xml = (number, total = '121.00') => file(Buffer.from(ubl.replace('PS-2026-0042', number).replaceAll('>121.00<', `>${total}<`)), `${number}.xml`, 'application/xml');
  const customer = { name: 'Garaje Sur SL', tax_id: 'A58818501', address: 'Calle Dos 2', postal_code: '28002', city: 'Madrid', email: 'pagos@garaje.es' };
  const line = (unit_price, more = {}) => ({ line: [{ description: 'Trabajo', quantity: 1, unit_price, vat_rate: 21, discount_pct: 0, unit: '', ...more }] });

  /* ── 1. Un flujo de la 0.4.0: las mismas peticiones y los mismos datos ── */
  if (process.env.NODO_ANTES) {
    const before = load(process.env.NODO_ANTES, 'Nokfi'), one = [{ json: { a: 1 } }];
    const page = (key, count) => ({ [key]: Array.from({ length: count }, (_, k) => ({ id: k + 1 })), next_cursor: null });
    http.fake = ({ method, path: p, body }) => {
      const limit = Number(/limit=(\d+)/.exec(p)?.[1] || 500);
      if (p === '/jobs/roto') return { status: 404, headers: { 'content-type': 'application/json' }, body: { error: 'not_found', message: 'No existe' } };
      if (/\/(pdf|xml)/.test(p)) return { status: 200, headers: { 'content-type': 'application/pdf' }, body: '%PDF-x' };
      if (method === 'GET' && p.startsWith('/invoices?')) return { status: 200, body: page('invoices', Math.min(limit, 7)) };
      if (p.startsWith('/analyses?')) return { status: 200, body: page('analyses', Math.min(limit, 7)) };
      if (p.startsWith('/customers') && method === 'GET') return { status: 200, body: page('customers', 7) };
      if (p.startsWith('/tax/calendar')) return { status: 200, body: { deadlines: [{ d: 1 }, { d: 2 }] } };
      if (p.startsWith('/invoices/extract')) return { status: 200, body: p.includes('async') ? { object: 'job', id: 'job_1' } : { invoices: body.files.map(f => ({ file_name: f.name })), errors: [{ file_name: 'e', error: 'x' }] } };
      return { status: 200, body: { id: 5, echo: body || null } };
    };
    const six = mail(...[1, 2, 3, 4, 5, 6].map(k => file(Buffer.from(`f${k}`), `f${k}.pdf`)), file(Buffer.from('x'), 'a.gif', 'image/gif'), file(Buffer.from('<x/>'), 'b.xsig', 'text/plain'), file(Buffer.from('hola'), 'c.txt', 'text/plain'));
    const OLD = [
      ['usage'], ['job', undefined, { jobId: ' job_1 ' }], ['job', undefined, { jobId: 'roto' }],
      ['customer', 'getAll'], ['customer', 'getAll', { customerSearch: 'gar & co' }], ['customer', 'create', { customerName: 'Ana', customerFields: { email: 'a@b.es', city: '' } }],
      ['tax', 'quarter', { year: 2026, quarter: 3 }], ['tax', 'taxId', { taxId: 'B12345674' }], ['tax', 'vat', { amount: 100, includesVat: true }], ['tax', 'withholding', { amount: 100 }],
      ['tax', 'model130', { source: 'input', figures: { income: 10 } }], ['tax', 'model130', { source: 'ledger' }], ['tax', 'calendar'], ['tax', 'calendar', { legalForm: 'autonomo', calendarLimit: 3 }],
      ['analysis', 'get', { analysisId: 3 }], ['analysis', 'rename', { analysisId: 3, newTitle: ' x ' }], ['analysis', 'delete', { analysisId: 3 }], ['analysis', 'getAll'], ['analysis', 'getAll', { limit: 3 }],
      ['analysis', 'create'], ['analysis', 'create', { async: true, title: 'T' }], ['analysis', 'create', { dataSource: 'json', data: '{"files":[]}' }], ['analysis', 'create', { analysisType: 'cuestionario', dataSource: 'json', data: '{"a":1}' }],
      ['invoice', 'issue', { lines: line(10), customer }], ['invoice', 'issue', { lines: line(10), customerMode: 'id', customerId: 4, invoiceFields: { idempotencyKey: 'P-1', series: 'F', due_date: '' } }],
      ['invoice', 'issue', { lines: line(10), customerMode: 'none', invoiceFields: { rectification_kind: 'R4' } }], ['invoice', 'issue'],
      ['invoice', 'rectify', { invoiceId: 3, lines: line(-1), rectificationReason: 'x', invoiceFields: { rectification_kind: 'R4' } }], ['invoice', 'get', { invoiceId: 3 }],
      ['invoice', 'getAll'], ['invoice', 'getAll', { invoiceLimit: 5, invoiceFilters: { q: 'a b', from: '2026-01-01', to: '', status: 'issued' } }], ['invoice', 'cancel', { invoiceId: 3 }], ['invoice', 'cancel', { invoiceId: 3, cancelReason: 'x' }],
      ['invoice', 'setStatus', { invoiceId: 3 }], ['invoice', 'setStatus', { invoiceId: 3, statusDate: '2026-10-01' }], ['invoice', 'setStatus', { invoiceId: 3, invoiceStatus: 'rejected', statusReason: 'r' }],
      ['invoice', 'download', { invoiceId: 3 }], ['invoice', 'download', { invoiceId: 3, format: 'facturae', outputBinaryField: 'f' }],
      ['invoice', 'extract', { binaryPropertyName: '*' }], ['invoice', 'extract', { binaryPropertyName: '*', splitOutput: false, lang: 'en' }], ['invoice', 'extract', { binaryPropertyName: 'attachment_0, attachment_7', async: true }],
      ['invoice', 'extract', { inputMode: 'text', text: 'hola' }], ['invoice', 'extract', {}],
    ];
    const show = (r) => ({ log: r.log, items: r.items, error: r.error?.message, description: r.error?.description });
    let equal = 0;
    for (const [resource, operation, params = {}] of OLD) for (const keep of [false, true]) {
      const items = resource === 'invoice' && operation === 'extract' ? six : [...one, { json: { b: 2 } }];
      const p = { resource, ...(operation ? { operation } : {}), ...params }, o = { items, keep, execution: 'x' };
      const a = show(await run('k', p, { ...o, type: before })), b = show(await run('k', p, o));
      const good = same(a, b); if (good) equal++;
      check(`antes: ${resource} ${operation || ''} ${JSON.stringify(params).slice(0, 60)}${keep ? ' (seguir si falla)' : ''}`, good);
    }
    http.fake = null;
    say(`  0.4.0 = 0.5.0 en ${equal} de ${OLD.length * 2} casos`);
  } else say('  (sin NODO_ANTES: no se compara con la 0.4.0)');

  /* ── 2. Lo de siempre, contra el servidor ── */
  for (const analysisType of ['compare', 'folder', 'cuestionario']) {
    http.fake = (r) => ({ status: 200, body: { echo: r.body } });
    const r = await run('k', { resource: 'analysis', operation: 'create', analysisType, data: '{"a":1}' }); http.fake = null;
    check(`Analysis › Create (${analysisType}): lleva sus datos (en la 0.4.0 fallaba)`, !r.error && r.log.length === 1 && JSON.stringify(r.log[0]).includes(analysisType));
  }
  const a = account();
  const issued = await op(a.key, 'invoice', 'issue', { lines: line(100), customer });
  const inv = issued.json?.[0]?.id;
  check('Issue: emite', inv > 0 && issued.json[0].total === 121);
  check('Issue con el mismo Idempotency Key: una sola factura', same((await op(a.key, 'invoice', 'issue', { lines: line(10), customer, invoiceFields: { idempotencyKey: 'P-1' } })).json[0].id, (await op(a.key, 'invoice', 'issue', { lines: line(10), customer, invoiceFields: { idempotencyKey: 'P-1' } })).json[0].id));
  check('Invoice Get', (await op(a.key, 'invoice', 'get', { invoiceId: inv })).json[0].id === inv);
  check('Download PDF y XML', (await op(a.key, 'invoice', 'download', { invoiceId: inv })).items[0].binary.data.buffer.subarray(0, 4).toString() === '%PDF' && (await op(a.key, 'invoice', 'download', { invoiceId: inv, format: 'ubl' })).items[0].binary.data.buffer.toString().includes('<Invoice'));
  check('Set Status: cobrada', !(await op(a.key, 'invoice', 'setStatus', { invoiceId: inv })).error);
  check('Rectify y Cancel', (await op(a.key, 'invoice', 'rectify', { invoiceId: inv, lines: line(-10), rectificationReason: 'Error en el precio' })).json?.[0].id > 0 && !(await op(a.key, 'invoice', 'cancel', { invoiceId: (await op(a.key, 'invoice', 'issue', { lines: line(5), customer })).json[0].id, cancelReason: 'Prueba' })).error);
  check('Extract', (await op(a.key, 'invoice', 'extract', { binaryPropertyName: '*' }, { items: mail(xml('E-1')) })).json[0].invoice_number === 'E-1');
  check('Tax: cinco operaciones', (await op(a.key, 'tax', 'taxId', { taxId: 'B12345674' })).json[0].valid === true && (await op(a.key, 'tax', 'vat', { amount: 100 })).json.length === 1 && !(await op(a.key, 'tax', 'withholding', { amount: 100 })).error
    && !(await op(a.key, 'tax', 'model130', { source: 'ledger' })).error && !(await op(a.key, 'tax', 'quarter')).error && (await op(a.key, 'tax', 'calendar')).json.length > 0);
  const an = await op(a.key, 'analysis', 'create', { module: 'ventas' }, { items: [{ json: { a: 1 } }, { json: { a: 2 } }] });
  check('Analysis: crear, leer, listar, renombrar y borrar', an.json?.[0].id > 0 && (await op(a.key, 'analysis', 'get', { analysisId: an.json[0].id })).json[0].id === an.json[0].id && (await op(a.key, 'analysis', 'getAll')).json.length === 1
    && !(await op(a.key, 'analysis', 'rename', { analysisId: an.json[0].id, newTitle: 'Otro' })).error && !(await op(a.key, 'analysis', 'delete', { analysisId: an.json[0].id })).error);
  const job = await op(a.key, 'analysis', 'create', { module: 'ventas', async: true });
  check('Job Get', (await op(a.key, 'job', undefined, { jobId: job.json[0].id })).json[0].id === job.json[0].id);
  check('Usage', (await op(a.key, 'usage')).json[0].daily_quota > 0);

  /* ── 3. Clientes, facturas y recurrentes nuevas ── */
  const c = (await op(a.key, 'customer', 'create', { customerName: 'Ana López', customerFields: { email: 'ana@example.com', city: 'Madrid' } })).json[0];
  check('Customer Get', (await op(a.key, 'customer', 'get', { addressBookId: c.id })).json[0].name === 'Ana López');
  level(a, 3);
  check('Customer Update: solo cambia lo que se manda', same((({ city, email, province }) => ({ city, email, province }))((await op(a.key, 'customer', 'update', { addressBookId: c.id, customerUpdate: { province: 'Toledo' } })).json[0].customer), { city: 'Madrid', email: 'ana@example.com', province: 'Toledo' }));
  const sent = await op(a.key, 'invoice', 'issue', { lines: line(50), customer, sendToCustomer: true });
  check('Issue con Send to the Customer: emite y envía', sent.json?.[0].sent === true && mails.at(-1).to[0] === 'pagos@garaje.es');
  mailFails = true;
  const half = await op(a.key, 'invoice', 'issue', { lines: line(51), customer, sendToCustomer: true });
  mailFails = false;
  check('Issue: si falla el email, sale bien con send_error y no se repite', half.json?.[0].id > 0 && half.json[0].sent === false && !!half.json[0].send_error && half.log.length === 1);
  check('Invoice Send', (await op(a.key, 'invoice', 'send', { invoiceId: half.json[0].id })).json?.[0].sent === true);
  const many = await op(a.key, 'invoice', 'getAll', { returnAll: true }), unpaid = await op(a.key, 'invoice', 'getAll', { returnAll: true, invoiceFilters: { paid: false } }), paid = await op(a.key, 'invoice', 'getAll', { returnAll: true, invoiceFilters: { paid: true } });
  check('Invoice Get Many: Paid', paid.json.some(x => x.id === inv) && paid.json.every(x => x.paid) && unpaid.json.every(x => !x.paid) && unpaid.json.length > 1 && !unpaid.json.some(x => x.id === inv) && many.json.length >= unpaid.json.length + 1);
  const owed = F.insertEntries(a.id, [F.normalizeEntry({ type: 'income', party_name: 'Moroso SL', party_nif: 'B76543214', party_email: 'debe@example.com', invoice_number: 'V-9', invoice_date: plus(-60), due_date: plus(-30), base: 100, vat_rate: 21, vat_amount: 21, total: 121, paid: false }).entry])[0];
  const rec = await op(a.key, 'invoice', 'getReceivables', { receivableFilters: { overdue: true } });
  check('Get Receivables', rec.json.length === 1 && rec.json[0].invoice_number === 'V-9' && rec.json[0].can_remind_now === true);
  const remind = await op(a.key, 'invoice', 'sendReminder', { reminderEntryId: rec.json[0].ledger_entry_id ?? owed });
  check('Send Payment Reminder por apunte', !remind.error && !remind.json[0].owner_approval && mails.at(-1).to[0] === 'debe@example.com');
  const early = await op(a.key, 'invoice', 'sendReminder', { reminderBy: 'invoice', reminderInvoiceId: half.json[0].id });
  check('Send Payment Reminder por factura: llega a Nokfi, que dice por qué no', early.log[0].path === '/agent/send_reminder' && !!early.error);

  /* ── 4. Presupuestos ── */
  const q = (await op(a.key, 'quote', 'create', { customer, lines: line(1000), quoteFields: { notes: 'Obra' } })).json?.[0];
  check('Quote Create', q?.quote_id > 0 && q.total === 1210);
  check('Quote Create con Customer ID', (await op(a.key, 'quote', 'create', { customerMode: 'id', customerId: c.id, lines: line(10) })).json?.[0].quote_id > 0);
  check('Quote Create sin líneas: error claro', (await op(a.key, 'quote', 'create', { customer })).error?.message === 'Add at least one line');
  check('Quote Get, Get Many y Download', (await op(a.key, 'quote', 'get', { quoteId: q.quote_id })).json[0].quote_id === q.quote_id && (await op(a.key, 'quote', 'getAll')).json.length === 2 && (await op(a.key, 'quote', 'download', { quoteId: q.quote_id })).items[0].binary.data.buffer.subarray(0, 4).toString() === '%PDF');
  const qs = await op(a.key, 'quote', 'send', { quoteId: q.quote_id, acceptOnline: true, depositPct: 30 });
  check('Quote Send con aceptación y señal', !qs.error && same(qs.log[0].body, { accept_online: true, deposit: { pct: 30, days: 7 } }) && !qs.json[0].owner_approval);
  const st = await op(a.key, 'quote', 'setStatus', { quoteId: q.quote_id, quoteStatus: 'accepted' });
  check('Quote Set Status accepted: siempre pide permiso y sale como pendiente', st.json?.[0].owner_approval === 'pending' && /^http/.test(st.json[0].approve_url) && st.json[0].approval_id > 0 && !!st.json[0].expires_at && !!st.json[0].message);
  await decide(a, st.json[0].approval_id);
  check('Approval Get: hecho, con su resultado', (await op(a.key, 'approval', 'get', { approvalId: st.json[0].approval_id })).json[0].status === 'done');
  const conv = await op(a.key, 'quote', 'convertToInvoice', { quoteId: q.quote_id });
  check('Quote Convert to Invoice', !conv.error && (conv.json[0].id > 0 || conv.json[0].invoice_id > 0));

  /* ── 5. Recurrentes ── */
  const r1 = await op(a.key, 'recurringInvoice', 'create', { recurringInvoiceId: half.json[0].id, recurringNext: plus(20), recurringFields: { descriptions: 'Mantenimiento {month}' } });
  check('Recurring Create: pide permiso', r1.json?.[0].owner_approval === 'pending' && same(r1.log[0].body.descriptions, ['Mantenimiento {month}']));
  await decide(a, r1.json[0].approval_id);
  const list = await op(a.key, 'recurringInvoice', 'getAll');
  check('Recurring Get Many', list.json.length === 1 && list.json[0].next_date === plus(20));
  const r2 = await op(a.key, 'recurringInvoice', 'update', { recurringId: list.json[0].recurring_id, recurringUpdate: { active: false } });
  check('Recurring Update: pide permiso', r2.json?.[0].owner_approval === 'pending');

  /* ── 6. El negocio ── */
  check('Briefing y Spendable', !(await op(a.key, 'business', 'getBriefing')).error && !(await op(a.key, 'business', 'getSpendable')).error);
  check('Check Before Acting', ['allow', 'warn', 'block'].includes((await op(a.key, 'business', 'checkAction', { checkAmount: 100, checkParty: 'Papelería Sol', checkFields: { invoice_number: 'X-1' } })).json?.[0].verdict)
    && !(await op(a.key, 'business', 'checkAction', { checkType: 'claim_payment', checkEntryId: owed })).error);
  check('Quarter Status', !(await op(a.key, 'business', 'getQuarterStatus')).error && (await op(a.key, 'business', 'getQuarterStatus', { quarterId: '2026-Q3' })).json[0].quarter !== undefined);
  db.getDB().prepare("INSERT INTO bank_movements (license_id, key_id, fingerprint, date, amount, concept) VALUES (?, 0, 'h1', ?, -48.4, 'RECIBO PAPELERIA SOL')").run(a.id, plus(-5));
  const mv = db.getDB().prepare('SELECT id FROM bank_movements WHERE license_id = ?').get(a.id);
  const ask = await op(a.key, 'business', 'askSupplier', { bankMovementId: mv.id, askFields: { email: 'papeleria@example.com', party: 'Papelería Sol' } });
  check('Ask Supplier: a una dirección nueva, pide permiso', ask.json?.[0].owner_approval === 'pending');

  /* ── 7. El libro ── */
  const e = (await op(a.key, 'ledgerEntry', 'create', { entryParty: 'Ferretería', entryDate: plus(-3), entryBase: 33.33, entryFields: { invoice_number: 'T-1', irpf_rate: 15 } })).json?.[0];
  const got = await op(a.key, 'ledgerEntry', 'get', { ledgerEntryId: e?.ledger_entry_id ?? e?.id });
  check('Ledger Create y Get: cuota, retención y total calculados', !got.error && same([got.json[0].base, got.json[0].vat_amount, got.json[0].irpf_amount, got.json[0].total, !!got.json[0].paid], [33.33, 7, 5, 35.33, false]));
  const eid = got.json[0].ledger_entry_id;
  check('Ledger Update', (await op(a.key, 'ledgerEntry', 'update', { ledgerEntryId: eid, entryUpdate: { concept: 'Tornillos' } })).json?.[0].entry?.concept === 'Tornillos');
  check('Ledger Mark as Paid y Undo Payment', !!(await op(a.key, 'ledgerEntry', 'markPaid', { ledgerEntryId: eid, entryPaidAt: plus(-1) })).json?.[0].paid && (await op(a.key, 'ledgerEntry', 'update', { ledgerEntryId: eid, entryUpdate: { undo_payment: true } })).json?.[0].entry?.paid === false);
  const PDF = Buffer.from('%PDF-1.4\nhola ñ\n%%EOF');
  const att = await op(a.key, 'ledgerEntry', 'attachFile', { ledgerEntryId: eid }, { items: [{ json: {}, binary: { data: file(PDF, 'ticket ñ.pdf') } }] });
  const down = await op(a.key, 'ledgerEntry', 'downloadFile', { ledgerEntryId: eid });
  check('Ledger Attach File y Download File', !att.error && down.items?.[0].binary.data.buffer.equals(PDF) && down.items[0].binary.data.mimeType === 'application/pdf' && down.json[0].file_name.endsWith('.pdf'));
  const twice = await op(a.key, 'ledgerEntry', 'attachFile', { ledgerEntryId: eid }, { items: [{ json: {}, binary: { data: file(PDF, 'b.pdf') } }] });
  check('Ledger Attach File: no pisa el que hay', !!twice.error);
  const none = await op(a.key, 'ledgerEntry', 'downloadFile', { ledgerEntryId: 999999 });
  check('Un archivo que no existe: el mensaje de Nokfi y su código, no «Buffer»', /Nokfi error code: \w+/.test(none.error?.description || '') && !/Buffer|\{/.test(none.error.message));
  const totals = await op(a.key, 'ledgerEntry', 'getAll', { ledgerOutput: 'totals', ledgerFilters: { q: 'Ferretería' } });
  check('Ledger Get Many: totales', totals.json.length === 1 && JSON.stringify(totals.json[0]).includes('33.33'));

  /* ── 8. Return All con tres páginas ── */
  const b = account();
  F.insertEntries(b.id, Array.from({ length: 230 }, (_, k) => F.normalizeEntry({ type: 'income', party_name: `Cliente ${k}`, invoice_number: `L-${k}`, invoice_date: plus(-40), due_date: plus(-20), base: 10, vat_rate: 21, vat_amount: 2.1, total: 12.1, paid: false }).entry));
  const ids = (r) => new Set(r.json.map(x => x.id ?? x.ledger_entry_id)).size;
  const l3 = await op(b.key, 'ledgerEntry', 'getAll', { returnAll: true }), r3 = await op(b.key, 'invoice', 'getReceivables', { returnAll: true });
  check('Return All: tres páginas del libro, sin repetir', l3.json.length === 230 && ids(l3) === 230 && l3.log.length === 3);
  check('Return All: tres páginas de cobros', r3.json.length === 230 && ids(r3) === 230 && r3.log.length === 3);
  const l130 = await op(b.key, 'ledgerEntry', 'getAll', { limit: 130 });
  check('Limit de 130: dos páginas y ni una fila de más', l130.json.length === 130 && l130.log.length === 2 && l130.log[1].path.includes('limit=30'));
  const ins = db.getDB().prepare('INSERT INTO customers (license_id, name) VALUES (?, ?)');
  db.getDB().transaction(() => { for (let k = 0; k < 1100; k++) ins.run(b.id, `Cliente ${k}`); })();
  const c3 = await op(b.key, 'customer', 'getAll'), c5 = await op(b.key, 'customer', 'getAll', { returnAll: false, limit: 5 });
  check('Customer Get Many: por defecto, todos (1100 en tres páginas); con límite, 5', c3.json.length === 1100 && ids(c3) === 1100 && c3.log.length === 3 && c5.json.length === 5);

  /* ── 9. Avisos ── */
  const g = account(), memory = {};
  const ev = (o = {}, x) => op(g.key, 'event', 'getAll', { eventTypes: ['customer.created'], ...o }, x);
  for (let k = 0; k < 3; k++) await op(g.key, 'customer', 'create', { customerName: `C${k}` });
  await wait(300);
  const e1 = await ev({ onlyNew: true, limit: 2 }, { memory }), e2 = await ev({ onlyNew: true, limit: 2 }, { memory }), e3 = await ev({ onlyNew: true, limit: 2 }, { memory });
  check('Event Get Many: solo lo nuevo, sin perder ni repetir', same([e1, e2, e3].map(x => x.json.length), [2, 1, 0]) && same([...e1.json, ...e2.json].map(x => x.type), Array(3).fill('customer.created')) && !!memory.eventsCursor);
  await op(g.key, 'customer', 'create', { customerName: 'Nuevo' }); await wait(200);
  check('Event Get Many: el siguiente trae el que acaba de pasar, con quién lo hizo', same((await ev({ onlyNew: true }, { memory })).json.map(x => [x.type, x.source ?? x.data?.source]), [['customer.created', 'agent']]));
  check('Event Get Many sin memoria: todos los de las últimas 24 horas', (await ev({ returnAll: true })).json.length === 4);

  /* ── 10. Save Supplier Invoices ── */
  const s = account(); level(s, 3); level({ id: s.id, keyId: s.testId }, 3);
  const book = (o, items, x) => op(s.key, 'ledgerEntry', 'saveSupplierInvoices', o, { items, ...x });
  const s1 = await book({}, mail(xml('A-1'), xml('A-2', '150.00'), file(Buffer.from('GIF89a'), 'foto.gif', 'image/gif')));
  const by = (r, f) => r.json.find(x => x.file_name === f);
  check('Save Supplier Invoices: la buena se apunta con su documento', by(s1, 'A-1.xml')?.saved === true && by(s1, 'A-1.xml').ledger_entry_id > 0 && by(s1, 'A-1.xml').total === 121
    && (await op(s.key, 'ledgerEntry', 'downloadFile', { ledgerEntryId: by(s1, 'A-1.xml').ledger_entry_id })).items?.[0].binary.data.buffer.toString().includes('A-1'));
  check('Save Supplier Invoices: la que no cuadra no se apunta', by(s1, 'A-2.xml')?.saved === false && by(s1, 'A-2.xml').reason === 'totals_mismatch');
  check('Save Supplier Invoices: un archivo que no vale sale con su motivo y no para a los demás', by(s1, 'foto.gif')?.saved === false && !!by(s1, 'foto.gif').reason && s1.json.length === 3);
  check('Save Supplier Invoices: una sola petición al libro', s1.log.filter(x => x.path === '/ledger').length === 1 && s1.log.filter(x => x.path === '/invoices/extract').length === 1);
  const s2 = await book({}, mail(xml('A-1')));
  check('Save Supplier Invoices: la repetida', s2.json[0].saved === false && s2.json[0].reason === 'duplicate' && s2.json[0].ledger_entry_id === by(s1, 'A-1.xml').ledger_entry_id);
  const s3 = await book({ supplierOptions: { category: 'Oficina', paid: true } }, mail(...Array.from({ length: 23 }, (_, k) => xml(`B-${k}`))));
  check('Save Supplier Invoices: 23 archivos, leídos de 5 en 5 y apuntados de 20 en 20', s3.json.length === 23 && s3.json.every(x => x.saved) && s3.log.filter(x => x.path === '/invoices/extract').length === 5 && s3.log.filter(x => x.path === '/ledger').length === 2);
  const row = F.allEntries(s.id).find(x => x.invoice_number === 'B-3');
  check('Save Supplier Invoices: categoría y pagada', row?.category === 'Oficina' && !!row.paid && !F.allEntries(s.id).find(x => x.invoice_number === 'A-1').paid);
  check('Save Supplier Invoices: Only Save if the Totals Match, apagado', (await book({ onlyIfTotalsMatch: false }, mail(xml('A-3', '150.00')))).json[0].reason !== 'totals_mismatch');
  aiReads = { invoices: [{ file_name: 'menu.jpg', is_invoice: false }] };
  const photo = await book({}, mail(file(Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2Q==', 'base64'), 'menu.jpg', 'image/jpeg')));
  aiReads = null;
  check('Save Supplier Invoices: lo que no es una factura', photo.json?.[0].saved === false && photo.json[0].reason === 'not_an_invoice');
  check('Save Supplier Invoices: un correo sin adjuntos', same((await book({}, [{ json: {} }])).json.map(x => x.reason), ['no_files']));
  const t = await op(s.test, 'ledgerEntry', 'saveSupplierInvoices', {}, { items: mail(xml('T-9')) });
  check('Save Supplier Invoices con clave de prueba: no dice que se ha guardado', !t.error && t.json.length > 0 && t.json.every(x => x.saved === false && x.ledger_entry_id === null));

  /* ── 11. Los tres modos de permiso ── */
  level(s, 2);
  const p1 = await book({}, mail(xml('P-1'), xml('P-2')));
  check('Permiso, «pendiente»: un solo permiso para todo el correo', p1.json.length === 2 && p1.json.every(x => x.owner_approval === 'pending' && x.saved === false && x.reason === 'owner_approval_pending' && /^http/.test(x.approve_url)) && pending(s).length === 1);
  await decide(s, p1.json[0].approval_id);
  check('Permiso: al decir que sí, Nokfi las apunta con su documento sin que el flujo haga nada', ['P-1', 'P-2'].every(k => F.allEntries(s.id).some(x => x.invoice_number === k)));
  const p2 = await book({ onApproval: 'stop' }, mail(xml('P-3')));
  check('Permiso, «parar»: error con el enlace', /approve/.test(p2.error?.message) && /https?:\/\//.test(p2.error.message) && /owner_approval_required/.test(p2.error.description));
  const asWait = async (invoice, yes, minutes = 1) => {
    const before = new Set(pending(s).map(x => x.id)), t0 = Date.now(), going = book({ onApproval: 'wait', approvalWait: minutes }, mail(xml(invoice)));
    await wait(1200);
    const mine = pending(s).find(x => !before.has(x.id));
    if (yes !== null) await decide(s, mine.id, yes);
    return { ...(await going), ms: Date.now() - t0, mine };
  };
  const w1 = await asWait('W-1', true);
  check(`Permiso, «esperar»: el dueño dice que sí mientras espera y sale guardada (${w1.ms} ms)`, w1.json?.[0].saved === true && w1.json[0].ledger_entry_id > 0 && w1.ms < 8000);
  const w2 = await asWait('W-2', false);
  check('Permiso, «esperar»: rechazado → error claro', /rejected/.test(w2.error?.message) && /owner_rejected/.test(w2.error.description));
  const old = await op(s.key, 'invoice', 'issue', { lines: line(10), customer });
  check('Permiso en las operaciones de siempre: por defecto, error (como antes) y con el enlace', /https?:\/\//.test(old.error?.message || '') && /owner_approval_required/.test(old.error.description));
  const off = new AbortController(), t0 = Date.now(), stopped = book({ onApproval: 'wait', approvalWait: 60 }, mail(xml('W-3')), { signal: off.signal });
  // La petición abierta termina cuando el servidor contesta (45 s como mucho): se corta para no esperar aquí.
  http.fake = ({ path: p }) => (p === '/agent/get_approval' ? { status: 200, body: { status: 'pending' } } : null);
  await wait(1500); off.abort();
  const cut = await stopped; http.fake = null;
  check('Permiso, «esperar»: si se para la ejecución, deja de esperar', /cancelled/.test(cut.error?.message) && Date.now() - t0 < 6000);
  let asked = 0;
  http.fake = ({ path: p }) => (p === '/agent/get_approval' ? (asked++, { status: 200, body: { status: 'pending' } }) : null);
  const real = Date.now, start = real(); Date.now = () => start + (real() - start) * 6; // un minuto en diez segundos
  const slow = await book({ onApproval: 'wait', approvalWait: 1 }, mail(xml('W-4')));
  Date.now = real; http.fake = null;
  check(`Permiso, «esperar»: se acaba el tiempo → pendiente, sin preguntar sin pausa (${asked} veces)`, slow.json?.[0].owner_approval === 'pending' && asked >= 2 && asked <= 14);

  /* ── 12. 429, errores y seguir si falla ── */
  let calls = 0;
  const limited = (after, times) => { calls = 0; http.fake = ({ path: p }) => (p.startsWith('/ledger') && calls++ < times ? { status: 429, headers: after ? { 'retry-after': String(after) } : {}, body: { error: 'rate_limited', message: 'Demasiadas peticiones' } } : null); };
  limited(1, 1); const h1 = await op(s.key, 'ledgerEntry', 'getAll');
  check('429: espera lo que dice Retry-After y repite una vez', !h1.error && calls === 2);
  limited(1, 9); const h2 = await op(s.key, 'ledgerEntry', 'getAll');
  check('429: solo una vez', h2.error?.message === 'Demasiadas peticiones' && calls === 2);
  limited(3600, 9); const h3 = await op(s.key, 'ledgerEntry', 'getAll');
  check('429 con una espera de una hora: no espera', !!h3.error && calls === 1);
  http.fake = null;
  const wrong = await op(s.key, 'event', 'getAll', { since: 'ayer' });
  check('Los errores llevan mensaje, código y campo', /Nokfi error code: \w+\. Field: /.test(wrong.error?.description || '') && wrong.error.context.itemIndex === 0);
  const two = await op(s.key, 'ledgerEntry', 'get', { ledgerEntryId: (_, i) => (i ? by(s1, 'A-1.xml').ledger_entry_id : 999999) }, { items: [{ json: {} }, { json: {} }], keep: true });
  check('Continue On Fail: el primero sale con su error y el segundo, bien', two.json?.length === 2 && !!two.json[0].error && !!two.json[0].error_code && two.json[1].invoice_number === 'A-1' && two.items[1].pairedItem.item === 1);
  const key = await op('nk_live_falsa', 'ledgerEntry', 'getAll');
  check('Clave mala: error de Nokfi', /invalid_api_key/.test(key.error?.description || ''));

  /* ── 13. El Trigger ── */
  const trigger = load(DIST, 'NokfiTrigger'), { sign } = { sign: (secret, raw) => { const t1 = Math.floor(Date.now() / 1000); return `t=${t1},v1=${require('crypto').createHmac('sha256', secret).update(`${t1}.${raw}`).digest('hex')}`; } };
  const fire = async (event, params = {}, secret = 'whsec_x') => {
    const raw = JSON.stringify(event), all = NodeHelpers.getNodeParameters(trigger.description.properties, { events: ['ledger.updated'], ...params }, true, false, { typeVersion: 1 }, trigger.description); let status = 200;
    const r = await trigger.webhook.call({ getRequestObject: () => ({ headers: { 'nokfi-signature': sign(secret, raw) }, rawBody: Buffer.from(raw), body: event }), getResponseObject: () => ({ status: (x) => { status = x; return { json() {} }; } }), getWorkflowStaticData: () => ({ secret: 'whsec_x' }),
      getNodeParameter: (name, fallback) => (name in all ? all[name] : fallback), helpers: { returnJsonArray: (j) => [{ json: j }] } });
    return status === 200 ? (r.workflowData ? 'arranca' : 'nada') : status;
  };
  const by_ = (source) => ({ type: 'ledger.updated', livemode: true, data: { ...(source ? { source } : {}) } });
  check('Trigger: sin filtro, arranca con todos', same(await Promise.all(['owner', 'agent', 'customer', 'automation', ''].map(x => fire(by_(x)))), Array(5).fill('arranca')));
  check('Trigger: Only Changes Made By; los que no dicen quién, pasan', same(await Promise.all(['owner', 'agent', 'customer', 'automation', ''].map(x => fire(by_(x), { madeBy: ['owner', 'customer'] }))), ['arranca', 'nada', 'arranca', 'nada', 'arranca']));
  check('Trigger: firma falsa, 401; aviso de prueba u otro aviso, nada', same([await fire(by_('owner'), {}, 'otra'), await fire({ ...by_('owner'), livemode: false }), await fire({ ...by_('owner'), type: 'invoice.paid' })], [401, 'nada', 'nada']));

  say(`\n${ok} OK, ${bad} FAIL`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
