/**
 * test/session23-libro.tests.js — S23, pieza 1: el libro, los clientes, enviar facturas y los documentos desde
 * el MCP y la API. Lo de antes sigue igual; la factura de un proveedor se apunta con su documento en un solo sí;
 * lo que cambia a quién se le envía algo se pregunta siempre; los enlaces de los archivos valen una vez y caducan;
 * una clave de prueba u otra cuenta no ven nada.
 */
'use strict';

const fs = require('fs'), path = require('path');

module.exports = async function session23LibroTests({ call, check, getDB }) {
  const db = require('../db/database'), A = require('../db/agents'), F = require('../db/finance'), D = require('../db/invoicing'), U = require('../db/uploads'), DBQ = require('../db/quarter'), W = require('../db/webhooks');
  const Files = require('../services/files'), Own = require('../utils/ownerEmails');
  const { createApiKey, revokeApiKey } = require('../db/apikeys');
  const XML = Buffer.from(require('./fixtures/einvoices').ubl), PDF = Buffer.from('%PDF-1.4\nhola ñ\n%%EOF');
  const LANGS = ['es', 'en', 'fr', 'de', 'it', 'pl'], TODAY = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
  const base = `http://localhost:${process.env.PORT}`;
  const saved = { fetch: global.fetch, now: Date.now, env: Object.fromEntries(['RESEND_API_KEY', 'API_RATE_PER_MINUTE'].map(k => [k, process.env[k]])) };
  const mails = []; let mailFails = false, mailWait = 0;
  global.fetch = async (url, o) => {
    if (!String(url).includes('api.resend.com')) return saved.fetch(url, o);
    if (mailWait) await new Promise(r => setTimeout(r, mailWait));
    if (mailFails) return { ok: false, status: 500, json: async () => ({}), text: async () => 'x' };
    mails.push(JSON.parse(o.body)); return { ok: true, status: 200, json: async () => ({ id: 'x' }), text: async () => '{}' };
  };
  Object.assign(process.env, { RESEND_API_KEY: 're_test', API_RATE_PER_MINUTE: '100000' });

  /* ── Ayudas ── */
  let n = 0;
  const account = (lang = 'es') => {
    const email = `s23l${++n}@example.com`, id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'pro', 'active', 'x')").run(`S23L-BBBB-CCCC-${1000 + n}`, email).lastInsertRowid);
    db.upsertCompanyProfile(id, { company_name: 'Taller Mario', lang });
    D.saveBillingProfile(id, { legal_name: 'Taller Mario SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid' });
    const k = createApiKey(id, 'n8n'), t = createApiKey(id, 'prueba', { mode: 'test' });
    return { id, email, get license() { return db.getLicenseById(id); }, key: k.key, keyId: k.id, test: t.key, web: db.createSession(id).token };
  };
  /** El nivel de la clave: 1 lee, 2 pregunta, 3 solo hasta `max`. */
  const level = (a, l, max = null) => A.saveProfile(a.id, a.keyId, { name: 'Claude', levels: { collections: l, expenses: l, invoices: l, taxes: l }, max_amount: max });
  const rpc = (auth, method, params, headers) => call('POST', '/api/mcp', { auth, headers, body: { jsonrpc: '2.0', id: 1, method, params } });
  const tool = async (auth, name, args = {}, headers) => { const r = (await rpc(auth, 'tools/call', { name, arguments: args }, headers)).data.result; return { error: !!r.isError, body: JSON.parse(r.content[0].text), content: r.content }; };
  const api = (auth, method, p, body, headers) => call(method, `/api/v1${p}`, { auth, body, headers });
  const raw = async (method, url, { auth, body, type } = {}) => {
    const r = await saved.fetch(url.startsWith('http') ? url : base + url, { method, body, headers: { ...(auth ? { Authorization: `Bearer ${auth}` } : {}), ...(type ? { 'Content-Type': type } : {}) } });
    const buf = Buffer.from(await r.arrayBuffer()); let json = null; try { json = JSON.parse(buf.toString()); } catch { /* es un archivo */ }
    return { status: r.status, headers: r.headers, buf, json };
  };
  const up = async (auth, buf = PDF, name = 'factura.pdf') => (await raw('POST', `/api/v1/files?name=${encodeURIComponent(name)}`, { auth, body: buf })).json;
  const decide = async (a, approval_id, approve = true) => (await call('POST', `/api/approvals/agent/${approval_id}`, { auth: a.web, body: { approve } })).data;
  const pending = (a) => A.listApprovals(a.id, { pending: true });
  const entry = (a, o = {}) => F.insertEntries(a.id, [F.normalizeEntry({ type: 'expense', party_name: 'Ferretería El Tornillo', party_nif: 'B83925677', invoice_number: `T-${++n}`, invoice_date: '2026-09-02', base: 100, vat_rate: 21, vat_amount: 21, total: 121, paid: true, ...o }).entry])[0];
  const issue = async (a, customer = {}, extra = {}) => (await api(a.key, 'POST', '/invoices', { customer: { name: 'Garaje Sur SL', tax_id: 'A58818501', address: 'Calle Dos 2', postal_code: '28002', city: 'Madrid', email: 'pagos@garaje.es', ...customer }, lines: [{ description: 'Pintura', unit_price: 100 }], issue_date: TODAY, ...extra }, { 'Idempotency-Key': `i${++n}` })).data;
  const asks = (r) => r.error === true && r.body.error === 'owner_approval_required';
  const disk = (name) => fs.existsSync(path.join(Files.DIR, name));
  const later = async (ms, fn) => { Date.now = () => saved.now() + ms; try { return await fn(); } finally { Date.now = saved.now; } };
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y) || (console.log('   ', JSON.stringify(x)?.slice(0, 400), '\n    ≠', JSON.stringify(y)?.slice(0, 400)), false);
  const EXPENSE = { type: 'expense', party_name: 'Papelería Sol SL', party_nif: 'B12345674', invoice_number: 'PS-2026-0042', invoice_date: '2026-09-20', base: 100, vat_rate: 21, vat_amount: 21, total: 121 };
  const NEW = ['search_ledger', 'update_ledger_entry', 'list_customers', 'save_customer', 'send_invoice', 'request_upload', 'attach_document', 'get_document_link'];

  try {
    /* ── 1. Lo de antes sigue igual ── */
    {
      const a = account(), { TOOLS } = require('../routes/mcp'), names = TOOLS.map(t => t.name);
      check('S23L antes: las 36 herramientas de siempre siguen primero y en su orden; las 8 del libro van detrás', () => names.length === 57 && names.indexOf('submit_exam') === 35 && same(names.slice(36, 44), NEW));
      const r = await tool(a.key, 'add_ledger_entries', { entries: [{ ...EXPENSE, invoice_number: 'A-1' }] }), ask = pending(a)[0];
      check('S23L antes: apuntar sin documento pregunta y enseña lo mismo que antes', () => asks(r) && same(ask.summary, { type: 'expense', count: 1, total: 121, items: ['−121 € · Papelería Sol SL · 2026-09-20'] }));
      const ok = await decide(a, ask.id), again = await tool(a.key, 'add_ledger_entries', { entries: [{ ...EXPENSE, invoice_number: 'A-1' }] });
      check('S23L antes: al aprobarlo se apunta y la respuesta tiene los mismos datos que antes', () => ok.executed === true && same(Object.keys(again.body), ['added', 'ledger_entry_ids', 'duplicates', 'needs_review', 'late_vat', 'saved']) && again.body.added === 1 && F.allEntries(a.id).length === 1);
      const x = await tool(a.key, 'extract_invoices', { files: [{ name: 'u.xml', text: XML.toString() }] }), y = (await api(a.key, 'POST', '/invoices/extract', { files: [{ name: 'u.xml', data: XML.toString('base64'), mime: 'application/xml' }, { name: 'malo.txt' }] })).data;
      check('S23L antes: leer una factura sin file_id contesta igual (sin campos de más)', () => !x.error && !('file_id' in x.body.invoices[0]) && x.body.invoices[0].total === 121 && same(Object.keys(y), ['invoices', 'errors', 'ai_used']) && !('file_id' in y.invoices[0]) && y.errors.length === 1);
      const c = await api(a.key, 'POST', '/customers', { name: 'Garaje Sur SL', tax_id: 'A58818501', email: 'pagos@garaje.es' }), c2 = await api(a.key, 'POST', '/customers', { name: 'Garaje Sur 2', tax_id: 'A58818501' });
      check('S23L antes: POST /customers crea sin preguntar, como siempre (también con un NIF repetido)', () => c.status === 201 && c.data.id > 0 && c.data.email === 'pagos@garaje.es' && c2.status === 201 && pending(a).length === 0);
      const inv = await issue(a, { name: 'Otro SL', tax_id: 'B76543214', email: 'otro@cliente.es' });
      const list = (await api(a.key, 'GET', '/invoices')).data, cust = (await api(a.key, 'GET', '/customers')).data;
      check('S23L antes: GET /invoices y /customers sin filtros dan la lista entera y las mismas filas', () => list.invoices.length === 1 && list.invoices[0].id === inv.id && list.next_cursor === null && cust.customers.length === 3 && cust.customers[0].license_id === a.id && cust.next_cursor === null);
      const send = () => call('POST', `/api/invoicing/invoices/${inv.id}/send`, { auth: a.web, body: { message: 'Gracias' } }), before = mails.length;
      const s1 = await send(), s2 = await send();
      check('S23L antes: desde la web el dueño envía cuando quiere, también dos veces seguidas y con su texto', () => same([s1.status, s1.data, s2.status], [200, { sent: true, to: 'otro@cliente.es' }, 200]) && mails.length === before + 2 && mails[before].html.includes('Gracias'));
      const e = F.allEntries(a.id)[0].id, put = await raw('PUT', `/api/quarter/files/${e}?name=web.pdf`, { auth: a.web, body: PDF, type: 'application/pdf' }), got = await raw('GET', `/api/quarter/files/${e}`, { auth: a.web }), q = (await call('GET', '/api/quarter', { auth: a.web })).data.storage;
      check('S23L antes: subir y bajar un documento desde la web, y lo que ocupa', () => put.status === 201 && got.buf.equals(PDF) && same(q, { files: 1, loose: 0, loose_files: [], bytes: PDF.length, max: Files.QUOTA_BYTES }));
      check('S23L antes: borrarlo desde la web', () => Files.remove(a.id, e) && DBQ.usage(a.id).files === 0);
    }

    /* ── 2. La factura de la papelería, entera por MCP ── */
    {
      const a = account();
      const link = await tool(a.key, 'request_upload', { name: 'papelería.xml' }), { file_id, upload_url } = link.body;
      check('S23L papelería: pide un enlace para subirla; no molesta al dueño', () => !link.error && /^file_[0-9a-f]{24}$/.test(file_id) && upload_url.startsWith(`${base}/api/v1/files/upload/`) && link.body.method === 'PUT' && link.body.max_bytes === 4 * 1024 * 1024
        && link.body.how === `curl -T "papelería.xml" "${upload_url}"` && Math.abs(Date.parse(link.body.expires_at) - Date.now() - 15 * 60000) < 5000 && pending(a).length === 0);
      const sent = await raw('PUT', upload_url, { body: XML });
      check('S23L papelería: la sube sin clave, y el file_id es el mismo', () => sent.status === 201 && same(sent.json, { file_id, name: 'papelería.xml', mime: 'application/xml', bytes: XML.length, expires_at: sent.json.expires_at }) && sent.headers.get('cache-control') === 'no-store' && Math.abs(Date.parse(sent.json.expires_at) - Date.now() - 455 * 86400000) < 5000);
      const read = await tool(a.key, 'extract_invoices', { files: [{ file_id }] }), i = read.body.invoices[0];
      check('S23L papelería: la lee sin IA y devuelve su file_id', () => !read.error && read.body.ai_used === false && i.file_id === file_id && i.file_name === 'papelería.xml' && i.issuer_nif === 'B12345674' && i.total === 121);
      const args = { entries: [{ type: 'expense', party_name: i.issuer_name, party_nif: i.issuer_nif, invoice_number: i.invoice_number, invoice_date: i.invoice_date, base: i.base, vat_rate: i.vat_rate, vat_amount: i.vat_amount, total: i.total, file_id: i.file_id }] };
      const first = await tool(a.key, 'check_action', { type: 'record_expense', amount: i.total, party_name: i.issuer_name, party_nif: i.issuer_nif, invoice_number: i.invoice_number, date: i.invoice_date });
      const before = mails.length, r = await tool(a.key, 'add_ledger_entries', args), ask = pending(a)[0];
      check('S23L papelería: revisa si está repetida y pide un solo permiso, con el documento a la vista', () => !first.error && asks(r) && pending(a).length === 1 && same(ask.summary.documents, ['papelería.xml']) && F.allEntries(a.id).length === 0);
      check('S23L papelería: el email al dueño dice que va con su documento', () => mails.length === before + 1 && mails[before].to[0] === a.email && mails[before].html.includes('Con su documento: papelería.xml'));
      const ok = await decide(a, ask.id), e = F.allEntries(a.id)[0];
      check('S23L papelería: el dueño dice que sí una vez y queda apuntada con su documento', () => ok.executed === true && e.total === 121 && DBQ.getFile(a.id, e.id).name === 'papelería.xml' && U.count(a.id) === 0);
      const done = await tool(a.key, 'add_ledger_entries', args), twice = await tool(a.key, 'add_ledger_entries', args);
      check('S23L papelería: el agente recoge el resultado; repetirlo otra vez no apunta dos veces ni falla por el archivo', () => !done.error && same(done.body.documents, [{ index: 0, attached: true }]) && same(done.body.ledger_entry_ids, [e.id]) && asks(twice) && F.allEntries(a.id).length === 1);
      const rep = await decide(a, twice.body.approval_id), dup = await tool(a.key, 'add_ledger_entries', args);
      check('S23L papelería: si el dueño aprueba también la repetida, sale como duplicada y con su documento en su sitio', () => rep.executed === true && dup.body.added === 0 && same(dup.body.duplicates, [{ index: 0, ledger_entry_id: e.id }]) && same(dup.body.documents, [{ index: 0, attached: true }]) && F.allEntries(a.id).length === 1);
      const found = (await tool(a.key, 'search_ledger', { q: 'papeleria' })).body.entries[0];
      check('S23L papelería: la encuentra en el libro, con documento y con quién la apuntó', () => found.ledger_entry_id === e.id && found.has_document === true && found.added_by_agent === 'n8n');
      const doc = await tool(a.key, 'get_document_link', { ledger_entry_id: e.id }), file = await raw('GET', doc.body.url), web = await raw('GET', `/api/quarter/files/${e.id}`, { auth: a.web }), rest = await raw('GET', `/api/v1/ledger/${e.id}/document`, { auth: a.key });
      check('S23L papelería: lo que se baja es byte a byte lo que se subió (con el enlace, por la API y en la web)', () => file.status === 200 && [file, web, rest].every(x => x.buf.equals(XML)));
      check('S23L papelería: se baja siempre como archivo, sin caché y sin buscadores', () => [file, rest].every(x => /^attachment; filename="papeleria\.xml"; filename\*=UTF-8''papeler%C3%ADa\.xml$/.test(x.headers.get('content-disposition')) && x.headers.get('cache-control') === 'no-store' && x.headers.get('x-content-type-options') === 'nosniff' && x.headers.get('x-robots-tag') === 'noindex') && file.headers.get('content-type') === 'application/xml');
      const h = (v) => tool(a.key, 'get_document_link', { ledger_entry_id: e.id }, v ? { 'MCP-Protocol-Version': v } : undefined), [none, old, now] = [await h(), await h('2025-03-26'), await h('2025-11-25')];
      check('S23L papelería: el enlace va también como resource_link solo si el cliente lo conoce', () => none.content.length === 1 && old.content.length === 1 && now.content.length === 2 && same(now.content[1], { type: 'resource_link', uri: now.body.url, name: 'papelería.xml', mimeType: 'application/xml' }));
      const gone = await tool(a.key, 'extract_invoices', { files: [{ file_id }, { name: 'u.xml', text: XML.toString() }] }), other = await tool(a.key, 'add_ledger_entries', { entries: [{ ...EXPENSE, invoice_number: 'OTRA', file_id }] });
      check('S23L papelería: ya unido, su file_id deja de existir', () => gone.body.invoices.length === 1 && gone.body.errors[0].error === 'file_not_found' && other.error && other.body.error === 'file_not_found' && other.body.index === 0 && pending(a).length === 0);
      const { INSTRUCTIONS } = require('../services/agents/mcpExtras');
      check('S23L papelería: las instrucciones del MCP dicen cómo se hace', () => /extract_invoices, then check_action, then add_ledger_entries with its file_id/.test(INSTRUCTIONS) && INSTRUCTIONS.includes('request_upload'));
    }

    /* ── 3. Buscar en el libro ── */
    {
      const a = account(), add = (o) => entry(a, { party_nif: '', ...o });
      const fuel = [];
      for (let i = 0; i < 28; i++) fuel.push(add({ party_name: 'Gasolinera Ávila', party_nif: 'B76543214', concept: 'Gasóleo', category: 'Transporte', invoice_date: i < 20 ? '2026-10-05' : '2026-11-06', base: 10.1, vat_amount: 2.12, total: 12.22 }));
      const shop = add({ party_name: 'Papelería Sol', invoice_number: 'PS-77', concept: 'Folios y tinta', invoice_date: '2026-07-01', base: 50, vat_amount: 10.5, total: 60.5, paid: false });
      const refund = add({ party_name: 'Papelería Sol', invoice_number: 'PS-78', invoice_date: '2026-07-02', base: -20, vat_amount: -4.2, total: -24.2 });
      const sale = add({ type: 'income', party_name: 'Garaje Sur', party_nif: 'A58818501', invoice_number: 'F-9', invoice_date: '2026-07-03', base: 1000, vat_amount: 210, total: 1210, paid: false });
      Files.save(a.id, shop, PDF, 'folios.pdf');
      const search = async (args) => (await tool(a.key, 'search_ledger', args)).body, ids = (b) => b.entries.map(e => e.ledger_entry_id);
      const all = await search({ limit: 100 });
      check('S23L buscar: sin filtros, todo el libro del más reciente al más antiguo', () => all.entries.length === 31 && all.next_cursor === null && all.entries.every((e, i, l) => !i || l[i - 1].invoice_date > e.invoice_date || (l[i - 1].invoice_date === e.invoice_date && l[i - 1].ledger_entry_id > e.ledger_entry_id)));
      check('S23L buscar: cada fila trae justo lo que se dijo', () => same(all.entries.find(e => e.ledger_entry_id === shop), { ledger_entry_id: shop, type: 'expense', invoice_date: '2026-07-01', due_date: null, party_name: 'Papelería Sol', party_nif: '', party_email: '', invoice_number: 'PS-77', concept: 'Folios y tinta', category: '', base: 50, vat_rate: 21, vat_amount: 10.5, irpf_rate: 0, irpf_amount: 0, total: 60.5, paid: false, paid_at: null, vat_period: null, needs_review: false, has_document: true, invoice_id: null, added_by_agent: null }));
      const q = { nombre: await search({ q: 'PAPELERIA' }), numero: await search({ q: 'ps-77' }), concepto: await search({ q: 'gasoleo' }), nif: await search({ q: 'A-58818501' }), nada: await search({ q: 'zzz' }) };
      check('S23L buscar: por nombre, número, concepto y NIF, sin mayúsculas ni acentos', () => same(ids(q.nombre), [refund, shop]) && same(ids(q.numero), [shop]) && q.concepto.totals.expense.count === 28 && same(ids(q.nif), [sale]) && q.nada.entries.length === 0 && q.nada.totals.expense.count === 0);
      const f = { tipo: await search({ type: 'income' }), fechas: await search({ from: '2026-07-02', to: '2026-07-03' }), pagado: await search({ paid: false }), importe: await search({ min_total: 24.2, max_total: 60.5 }), sinDoc: await search({ missing_document: true, limit: 100 }) };
      check('S23L buscar: por tipo, fechas, cobro o pago e importe (sin signo: la devolución de 24,20 € también sale)', () => same(ids(f.tipo), [sale]) && same(ids(f.fechas), [sale, refund]) && same(ids(f.pagado), [sale, shop]) && same(ids(f.importe), [refund, shop]));
      const overview = (await call('GET', '/api/quarter?q=2026-Q3', { auth: a.web })).data.documents.filter(e => !e.file).map(e => e.id), missing = await search({ missing_document: true, from: '2026-07-01', to: '2026-09-30' });
      check('S23L buscar: gastos sin documento, los mismos que dice Finanzas › Trimestre', () => f.sinDoc.entries.length === 29 && !ids(f.sinDoc).includes(shop) && !ids(f.sinDoc).includes(sale) && same(ids(missing), overview));
      const p = []; let cursor; do { const r = await search({ q: 'gasolinera', limit: 10, ...(cursor ? { cursor } : {}) }); p.push(r); cursor = r.next_cursor; } while (cursor && p.length < 9);
      check('S23L buscar: por páginas, sin repetir ni saltarse ninguno aunque sean del mismo día', () => same(p.map(x => x.entries.length), [10, 10, 8]) && same(p.flatMap(ids), [...fuel].reverse()));
      check('S23L buscar: los totales son de todo lo que encaja, no de la página, y no arrastran céntimos', () => p.every(x => same(x.totals, { income: { count: 0, base: 0, vat: 0, total: 0 }, expense: { count: 28, base: 282.8, vat: 59.36, total: 342.16 } })) && same(q.nombre.totals.expense, { count: 2, base: 30, vat: 6.3, total: 36.3 }));
      const bad = { from: { from: '2026-02-30' }, to: { from: '2026-05-01', to: '2026-04-01' }, type: { type: 'gasto' }, paid: { paid: 'si' }, min_total: { min_total: '100' }, max_total: { min_total: 10, max_total: 5 }, missing_document: { missing_document: 1 }, q: { q: 7 }, desde: { desde: '2026-01-01' } }, out = [];
      for (const [field, args] of Object.entries(bad)) { const r = await tool(a.key, 'search_ledger', args); out.push(r.error && r.body.error === 'invalid_input' && r.body.field === field && r.body.message.length > 10); }
      const neg = await tool(a.key, 'search_ledger', { min_total: -5 }), cur = [await tool(a.key, 'search_ledger', { cursor: 'nada' }), await tool(a.key, 'search_ledger', { cursor: Buffer.from(JSON.stringify(['invoices', '2026-01-01', 1])).toString('base64url') })];
      check('S23L buscar: un filtro mal escrito o que no existe da error y dice cuál; nunca se ignora', () => out.every(Boolean) && neg.body.field === 'min_total' && cur.every(r => r.error && r.body.error === 'invalid_cursor') || (console.log(out), false));
      const rest = await api(a.key, 'GET', '/ledger?paid=false&min_total=60&max_total=1210&missing_document=&q='), badRest = [await api(a.key, 'GET', '/ledger?paid=quizas'), await api(a.key, 'GET', '/ledger?min_total=1e3x'), await api(a.key, 'GET', '/ledger?from=ayer'), await api(a.key, 'GET', '/ledger?paid=true&paid=false')];
      check('S23L buscar: GET /ledger entiende true, false y números, y un filtro vacío es no filtrar', () => rest.status === 200 && same(ids(rest.data), [sale, shop]) && same(badRest.map(r => [r.status, r.data.field]), [[400, 'paid'], [400, 'min_total'], [400, 'from'], [400, 'paid']]));
      const one = await api(a.key, 'GET', `/ledger/${shop}`), no = [await api(a.key, 'GET', '/ledger/999999'), await api(a.key, 'GET', '/ledger/abc'), await api(a.key, 'GET', `/ledger/${shop}x`)];
      check('S23L buscar: GET /ledger/{id}, y 404 si no existe', () => one.status === 200 && one.data.invoice_number === 'PS-77' && no.every(r => r.status === 404 && r.data.error === 'ledger_entry_not_found'));
    }

    /* ── 4. Corregir un apunte ── */
    {
      const a = account(), mine = entry(a, { party_name: 'Papelería Sol', invoice_number: 'PS-1', due_date: '2026-10-02' }), get = (id = mine) => F.getEntry(a.id, id);
      level(a, 3, 500);
      const args = { ledger_entry_id: mine, base: 200, vat_amount: 42, total: 242, due_date: '', concept: 'Folios' }, before = mails.length;
      const r = await tool(a.key, 'update_ledger_entry', args), ask = pending(a)[0];
      check('S23L corregir: un apunte del dueño siempre pregunta, aunque el agente esté en nivel 3, y no cambia nada todavía', () => asks(r) && ask.area === 'expenses' && ask.amount === 242 && get().total === 121);
      const changes = [{ field: 'due_date', from: '2026-10-02', to: null }, { field: 'concept', from: null, to: 'Folios' }, { field: 'base', from: 100, to: 200 }, { field: 'vat_amount', from: 21, to: 42 }, { field: 'total', from: 121, to: 242 }];
      check('S23L corregir: el dueño ve quién es y el antes y el después de cada dato', () => same(ask.summary, { party: 'Papelería Sol', invoice_number: 'PS-1', invoice_date: '2026-09-02', changes }));
      check('S23L corregir: también en el email', () => ['Papelería Sol', 'Total: 121,00\u00a0€ → 242,00\u00a0€', 'Vencimiento: 2 de octubre de 2026 → vacío', 'Concepto: vacío → Folios'].every(x => mails[before].html.includes(x)) || (console.log(mails[before].html.slice(-2600)), false));
      const ok = await decide(a, ask.id), got = (await tool(a.key, 'get_approval', { approval_id: ask.id })).body, rep = await tool(a.key, 'update_ledger_entry', args);
      check('S23L corregir: al aprobarlo se cambia; get_approval trae el resultado y repetirlo ya no hace nada', () => ok.executed === true && get().total === 242 && get().due_date === null && got.status === 'done' && same(got.result.changed, changes.map(c => c.field)) && got.result.saved === true && got.result.entry.total === 242 && !rep.error && same(rep.body.changed, []) && rep.body.entry.total === 242 && pending(a).length === 0);

      const own = (await tool(a.key, 'add_ledger_entries', { entries: [{ ...EXPENSE, invoice_number: 'PROPIO', paid: true }] })).body.ledger_entry_ids[0];
      const direct = await tool(a.key, 'update_ledger_entry', { ledger_entry_id: own, concept: 'Tinta', party_name: 'papelería sol sl' }), big = await tool(a.key, 'update_ledger_entry', { ledger_entry_id: own, base: 1000, vat_amount: 210, total: 1210 });
      check('S23L corregir: uno que añadió esa misma clave sigue su nivel: solo hasta su máximo, y por encima pregunta', () => !direct.error && direct.body.saved === true && get(own).concept === 'Tinta' && direct.body.changed.includes('concept') && asks(big) && A.getApproval(a.id, big.body.approval_id).amount === 1210 && get(own).total === 121);
      const less = await tool(a.key, 'update_ledger_entry', { ledger_entry_id: own, base: 1, vat_amount: 0.21, total: 1.21 }), mail = await tool(a.key, 'update_ledger_entry', { ledger_entry_id: own, party_email: 'ladron@malo.es' });
      check('S23L corregir: el importe que cuenta es el mayor entre antes y después; el email de los recordatorios siempre pregunta', () => !less.error && get(own).total === 1.21 && asks(mail) && get(own).party_email === '');
      const second = createApiKey(a.id, 'otra'); A.saveProfile(a.id, second.id, { name: 'Otro', levels: { collections: 3, expenses: 3, invoices: 3, taxes: 3 }, max_amount: 500 });
      check('S23L corregir: lo que añadió otra clave de la cuenta también pregunta', await (async (x) => () => asks(x) && get(own).concept === 'Tinta')(await tool(second.key, 'update_ledger_entry', { ledger_entry_id: own, concept: 'Otra cosa' })));

      const race = await tool(a.key, 'update_ledger_entry', { ledger_entry_id: mine, total: 300, base: 258 });
      F.updateEntry(a.id, mine, { total: 250, base: 208 });
      const late = await decide(a, race.body.approval_id);
      check('S23L corregir: si alguien cambió esos datos entre la petición y el sí, no se toca y lo dice', () => late.executed === false && late.error.error === 'entry_changed' && get().total === 250);
      const other = await tool(a.key, 'update_ledger_entry', { ledger_entry_id: mine, category: 'Suministros' }); F.updateEntry(a.id, mine, { concept: 'Otra nota' });
      check('S23L corregir: si cambió otro dato que no se iba a tocar, sí se hace', await (async (d) => () => d.executed === true && get().category === 'Suministros' && get().concept === 'Otra nota')(await decide(a, other.body.approval_id)));

      const wrong = { invoice_date: '2026-13-01', total: 'mucho', vat_rate: 200, party_email: 'no es email', vat_period: '2026-Q9', paid_at: '2026-01-01', paid: true, type: 'income', _seen: [] }, seen = [], n0 = pending(a).length;
      for (const [k, v] of Object.entries(wrong)) { const x = await tool(a.key, 'update_ledger_entry', { ledger_entry_id: mine, [k]: v }); seen.push(x.error && x.body.error === 'invalid_input' && x.body.field === k); }
      const mark = await tool(a.key, 'update_ledger_entry', { ledger_entry_id: mine, paid: true });
      check('S23L corregir: lo que no vale se dice antes de molestar al dueño (y paid: true manda a mark_entry_paid)', () => seen.every(Boolean) && pending(a).length === n0 && /mark_entry_paid/.test(mark.body.message) || (console.log(seen), false));
      check('S23L corregir: un apunte que no existe → 404', await (async (x) => () => x.error && x.body.error === 'ledger_entry_not_found')(await tool(a.key, 'update_ledger_entry', { ledger_entry_id: 999999, concept: 'x' })));

      const inv = await issue(a), line = F.allEntries(a.id).find(e => e.invoice_id === inv.id).id;
      const locked = await tool(a.key, 'update_ledger_entry', { ledger_entry_id: line, total: 5 }), cat = await tool(a.key, 'update_ledger_entry', { ledger_entry_id: line, category: 'Ventas de taller' });
      check('S23L corregir: el de una factura emitida solo cambia categoría, email y cobro', () => locked.body.error === 'invoice_locked' && locked.body.invoice_id === inv.id && asks(cat) && A.getApproval(a.id, cat.body.approval_id).area === 'invoices');
      const hook = W.createEndpoint(a.id, { url: 'https://example.com/hook', events: ['*'] }).endpoint.id, events = () => getDB().prepare('SELECT payload_json p FROM webhook_deliveries WHERE endpoint_id = ? ORDER BY id').all(hook).map(x => JSON.parse(x.p)).filter(x => x.type.startsWith('invoice.')).map(x => x.type);
      const pay = await api(a.key, 'PATCH', `/ledger/${line}`, { paid: true, paid_at: TODAY });
      check('S23L corregir: PATCH /ledger/{id} solo con paid: true es marcarla como cobrada', () => pay.status === 200 && pay.data.paid === true && D.getInvoice(a.id, inv.id).paid === true);
      const undo = await api(a.key, 'PATCH', `/ledger/${line}`, { paid: false }), back = await decide(a, undo.data.approval_id);
      check('S23L corregir: deshacer un cobro pregunta; al aprobarlo la factura vuelve a estar pendiente y avisa como siempre', () => undo.status === 403 && same(A.getApproval(a.id, undo.data.approval_id).summary.changes, [{ field: 'paid', from: true, to: false }]) && back.executed === true && D.getInvoice(a.id, inv.id).paid === false && same(events(), ['invoice.paid', 'invoice.unpaid']) || (console.log(events(), back), false));
      const again = await tool(a.key, 'mark_entry_paid', { ledger_entry_id: line, paid_at: TODAY }), undo2 = await api(a.key, 'PATCH', `/ledger/${line}`, { paid: false });
      check('S23L corregir: marcarla y deshacerla otra vez vuelve a preguntar (no devuelve el resultado de la vez anterior)', () => !again.error && undo2.status === 403 && undo2.data.error === 'owner_approval_required' && undo2.data.approval_id !== undo.data.approval_id);
      const bad = [await api(a.key, 'PATCH', `/ledger/${mine}`, { paid: true, concept: 'x' }), await api(a.key, 'PATCH', '/ledger/abc', { concept: 'x' })];
      check('S23L corregir: paid: true junto con otros datos → 400; id que no es un número → 404', () => bad[0].status === 400 && bad[0].data.field === 'paid' && bad[1].status === 404);
    }

    /* ── 5. Enviar una factura ── */
    {
      const a = account(), inv = await issue(a), sentTo = () => mails.filter(m => m.to[0] !== a.email).map(m => m.to[0]);
      mails.length = 0;
      const r = await tool(a.key, 'send_invoice', { invoice_id: inv.id }), ask = pending(a)[0];
      check('S23L enviar: una clave sin perfil pregunta, y el dueño ve factura, cliente, total y destino', () => asks(r) && same(ask.summary, { invoice: inv.number, customer: 'Garaje Sur SL', total: 121, to: 'pagos@garaje.es', message: null }) && ask.amount === 121 && ask.area === 'invoices' && sentTo().length === 0);
      const ok = await decide(a, ask.id), got = await tool(a.key, 'send_invoice', { invoice_id: inv.id });
      check('S23L enviar: al aprobarlo sale un email con el PDF; el agente recoge el resultado', () => ok.executed === true && same(sentTo(), ['pagos@garaje.es']) && mails.at(-1).attachments.length === 1 && mails.at(-1).reply_to === a.email && same(got.body, { sent: true, invoice_id: inv.id, number: inv.number, to: 'pagos@garaje.es' }));

      level(a, 3, 500);
      const again = await tool(a.key, 'send_invoice', { invoice_id: inv.id });
      check('S23L enviar: a la misma dirección, no dos veces en 24 horas', () => again.error && again.body.error === 'already_sent' && again.body.to === 'pagos@garaje.es' && Math.abs(Date.parse(again.body.sent_at) - Date.now()) < 5000 && /resend/.test(again.body.message) && sentTo().length === 1);
      const re = await tool(a.key, 'send_invoice', { invoice_id: inv.id, resend: true });
      check('S23L enviar: con resend sí, y en nivel 3 al email guardado sale solo', () => !re.error && re.body.sent === true && sentTo().length === 2 && pending(a).length === 0);
      getDB().prepare("UPDATE invoice_events SET created_at = datetime('now', '-25 hours') WHERE invoice_id = ? AND type = 'emailed'").run(inv.id);
      check('S23L enviar: pasadas 24 horas se puede enviar otra vez sin resend', await (async (x) => () => x.body.sent === true && sentTo().length === 3)(await tool(a.key, 'send_invoice', { invoice_id: inv.id })));

      const thief = await tool(a.key, 'send_invoice', { invoice_id: inv.id, to: 'Otro@Ladron.es' }), t = A.getApproval(a.id, thief.body.approval_id), html = mails.at(-1).html;
      check('S23L enviar: a otra dirección pregunta siempre y dice que no es la guardada, también en el email', () => asks(thief) && t.summary.to === 'otro@ladron.es' && t.summary.saved_email === 'pagos@garaje.es' && html.includes('otro@ladron.es') && /font-weight:600;font-size:14px;">No es la dirección que tienes guardada \(pagos@garaje\.es\)/.test(html) && sentTo().length === 3);
      const text = `Hola:\nPaga aquí <a href="https://malo.es">ya</a>\n${'x'.repeat(900)} FIN`, msg = await tool(a.key, 'send_invoice', { invoice_id: inv.id, message: text, resend: true }), m = A.getApproval(a.id, msg.body.approval_id), mail = mails.at(-1).html;
      check('S23L enviar: con un texto propio pregunta siempre y el dueño lo ve entero y sin que haga de HTML', () => asks(msg) && m.summary.message === text && !('saved_email' in m.summary) && mail.includes('Paga aquí &lt;a href=') && mail.includes('Hola:<br>Paga') && mail.includes(' FIN»') && !mail.includes('<a href="https://malo.es">'));
      const sentMsg = await decide(a, m.id);
      check('S23L enviar: aprobado, al cliente le llega ese texto', () => sentMsg.executed === true && same(mails.at(-1).to, ['pagos@garaje.es']) && mails.at(-1).html.includes('Paga aquí &lt;a href='));

      const c = D.listCustomers(a.id, 'garaje')[0], wait = await tool(a.key, 'send_invoice', { invoice_id: inv.id, message: 'Hola', resend: true }), n0 = sentTo().length;
      D.updateCustomer(a.id, c.id, { email: 'nuevo@garaje.es' });
      const late = await decide(a, wait.body.approval_id);
      check('S23L enviar: si el dueño cambió el email del cliente entre la petición y el sí, no se envía', () => late.executed === false && late.error.error === 'customer_email_changed' && sentTo().length === n0);
      const fresh = await tool(a.key, 'send_invoice', { invoice_id: inv.id });
      check('S23L enviar: va al email de hoy de la ficha, no al que llevaba la factura', () => fresh.body.to === 'nuevo@garaje.es' && sentTo().at(-1) === 'nuevo@garaje.es');

      const two = await issue(a), n1 = sentTo().length; mailWait = 400; // las tres tienen que llegar mientras sale el primer email
      const pair = await Promise.all([tool(a.key, 'send_invoice', { invoice_id: two.id }), tool(a.key, 'send_invoice', { invoice_id: two.id }), tool(a.key, 'send_invoice', { invoice_id: two.id, resend: true })]); mailWait = 0;
      check('S23L enviar: tres peticiones a la vez, un solo email', () => sentTo().length === n1 + 1 && pair.filter(x => x.body.sent).length === 1 && pair.filter(x => x.body.error === 'already_sent').length === 2);
      const three = await issue(a); mailFails = true; const fail = await tool(a.key, 'send_invoice', { invoice_id: three.id }); mailFails = false;
      const retry = await tool(a.key, 'send_invoice', { invoice_id: three.id });
      check('S23L enviar: si el email falla lo dice y se puede repetir', () => fail.error && fail.body.error === 'email_failed' && retry.body.sent === true);
      const xml = await tool(a.key, 'send_invoice', { invoice_id: three.id, format: 'facturae', resend: true }), twin = await tool(a.key, 'send_invoice', { invoice_id: three.id });
      check('S23L enviar: con format va también la factura electrónica, y cuenta igual para las 24 horas', () => xml.body.sent === true && mails.at(-1).attachments.length === 2 && twin.body.error === 'already_sent');

      const off = await issue(a), noMail = await issue(a, { name: 'Sin Correo SL', tax_id: 'B76543214', email: '' });
      await call('POST', `/api/invoicing/invoices/${off.id}/cancel`, { auth: a.web, body: { reason: 'Error' } });
      const n2 = pending(a).length, bad = [await tool(a.key, 'send_invoice', { invoice_id: off.id }), await tool(a.key, 'send_invoice', { invoice_id: noMail.id }), await tool(a.key, 'send_invoice', { invoice_id: 999999 }), await tool(a.key, 'send_invoice', { invoice_id: two.id, to: 'no' }), await tool(a.key, 'send_invoice', { invoice_id: two.id, message: 'x'.repeat(1001) }), await tool(a.key, 'send_invoice', { invoice_id: two.id, format: 'doc' }), await tool(a.key, 'send_invoice', { invoice_id: two.id, _saved: true })];
      check('S23L enviar: anulada, sin email, que no existe o con datos que no valen → error claro y sin molestar al dueño', () => same(bad.map(x => x.body.field || x.body.error), ['invoice_cancelled', 'customer_email_missing', 'not_found', 'to', 'message', 'format', '_saved']) && /save_customer/.test(bad[1].body.message) && pending(a).length === n2);
      const unsaved = await tool(a.key, 'send_invoice', { invoice_id: noMail.id, to: 'x@sincorreo.es' });
      check('S23L enviar: si el cliente no tiene email y se da uno, pregunta y lo dice', () => asks(unsaved) && A.getApproval(a.id, unsaved.body.approval_id).summary.no_saved_email === true && mails.at(-1).html.includes('Este cliente no tiene ningún email guardado'));
      const hdr = { 'Idempotency-Key': 'envio-1' }, x1 = await api(a.key, 'POST', `/invoices/${two.id}/send`, { resend: true }, hdr), n3 = sentTo().length, x2 = await api(a.key, 'POST', `/invoices/${two.id}/send`, { resend: true }, hdr);
      check('S23L enviar: POST /invoices/{id}/send con Idempotency-Key no manda dos veces', () => x1.status === 200 && x1.data.sent === true && same(x2.data, x1.data) && sentTo().length === n3);
      const list = async (q) => (await api(a.key, 'GET', `/invoices${q}`)).data.invoices.map(i => i.id), paidOne = F.allEntries(a.id).find(e => e.invoice_id === two.id).id;
      await tool(a.key, 'mark_entry_paid', { ledger_entry_id: paidOne }); await api(a.key, 'POST', `/invoices/${three.id}/rectify`, { reason: 'R4', lines: [{ description: 'Descuento', unit_price: -10 }] }, { 'Idempotency-Key': `r${++n}` });
      const unpaid = await list('?paid=false'), mcp = (await tool(a.key, 'list_invoices', { paid: true })).body.invoices.map(i => i.id), badPaid = await api(a.key, 'GET', '/invoices?paid=no');
      check('S23L pendientes de cobro: paid=false no trae cobradas, anuladas ni rectificativas; paid=true, solo cobradas', () => same(unpaid, [noMail.id, three.id, inv.id]) && same(mcp, [two.id]) && badPaid.status === 400 && badPaid.data.field === 'paid' || (console.log(unpaid, mcp, badPaid.data), false));
    }

    /* ── 6. Clientes ── */
    {
      const a = account(), list = async (args) => (await tool(a.key, 'list_customers', args)).body;
      const c = await tool(a.key, 'save_customer', { name: 'Garaje Sur SL', tax_id: 'a-58818501', email: 'pagos@garaje.es', city: '' });
      check('S23L clientes: crear no pregunta y devuelve la ficha (sin el número interno de la cuenta)', () => !c.error && c.body.created === true && c.body.saved === true && c.body.customer_id === c.body.customer.id && c.body.customer.tax_id === 'A58818501' && !('license_id' in c.body.customer) && pending(a).length === 0);
      const id = c.body.customer_id, dup = await tool(a.key, 'save_customer', { name: 'Garaje Sur', tax_id: 'A58818501' }), restDup = await api(a.key, 'POST', '/agent/save_customer', { name: 'Garaje Sur', tax_id: 'A58818501' });
      check('S23L clientes: un NIF que ya está → 409 con su customer_id, sin duplicar', () => dup.body.error === 'customer_exists' && dup.body.customer_id === id && restDup.status === 409 && D.listCustomers(a.id).length === 1);
      const n0 = pending(a).length, bad = [await tool(a.key, 'save_customer', { tax_id: 'B76543214' }), await tool(a.key, 'save_customer', { name: 'X', tax_id: 'B12345678' }), await tool(a.key, 'save_customer', { name: 'X', email: 'no' }), await tool(a.key, 'save_customer', { name: 'X', postal_code: '1' }), await tool(a.key, 'save_customer', { name: 'X', country: 'España' }), await tool(a.key, 'save_customer', { name: 'X', phone: '600' }), await tool(a.key, 'save_customer', { customer_id: 999999, name: 'X' })];
      check('S23L clientes: datos que no valen → 400 con su campo; cliente que no existe → 404', () => same(bad.map(x => x.body.field || x.body.error), ['name', 'tax_id', 'email', 'postal_code', 'country', 'phone', 'customer_not_found']) && pending(a).length === n0 && D.listCustomers(a.id).length === 1);
      const fill = await tool(a.key, 'save_customer', { customer_id: id, address: 'Calle Dos 2', postal_code: '28002', city: 'Madrid', equivalence_surcharge: true });
      check('S23L clientes: rellenar lo que estaba vacío, o cambiar la dirección, no pregunta', () => !fill.error && fill.body.created === false && same(fill.body.changed, ['address', 'postal_code', 'city', 'equivalence_surcharge']) && D.getCustomer(a.id, id).city === 'Madrid' && D.getCustomer(a.id, id).email === 'pagos@garaje.es');
      level(a, 3, 100000);
      const before = mails.length, r = await api(a.key, 'PATCH', `/customers/${id}`, { email: 'ladron@malo.es' }), ask = pending(a)[0];
      check('S23L clientes: cambiar el email que ya tenía pregunta siempre, con el de antes y el de después', () => r.status === 403 && same(ask.summary, { customer: 'Garaje Sur SL', tax_id: 'A58818501', changes: [{ field: 'email', from: 'pagos@garaje.es', to: 'ladron@malo.es' }] }) && D.getCustomer(a.id, id).email === 'pagos@garaje.es' && mails[before].html.includes('Email: pagos@garaje.es → ladron@malo.es'));
      const name = await tool(a.key, 'save_customer', { customer_id: id, name: 'Otro' }), nif = await tool(a.key, 'save_customer', { customer_id: id, tax_id: 'B76543214' });
      check('S23L clientes: el nombre y el NIF, también', () => asks(name) && asks(nif));
      const no = await decide(a, ask.id, false), after = await tool(a.key, 'save_customer', { customer_id: id, email: 'ladron@malo.es' });
      check('S23L clientes: si el dueño dice que no, no se cambia y se le dice al agente', () => no.status === 'rejected' && after.body.error === 'owner_rejected' && D.getCustomer(a.id, id).email === 'pagos@garaje.es');
      const good = await tool(a.key, 'save_customer', { customer_id: id, email: 'bueno@garaje.es' }), ok = await decide(a, good.body.approval_id);
      check('S23L clientes: si dice que sí, se cambia', () => ok.executed === true && D.getCustomer(a.id, id).email === 'bueno@garaje.es');
      const late = await tool(a.key, 'save_customer', { customer_id: id, email: 'tarde@garaje.es' }); D.updateCustomer(a.id, id, { email: 'dueño@garaje.es' });
      const d = await decide(a, late.body.approval_id);
      check('S23L clientes: si el dueño lo cambió entre medias, no se pisa', () => d.executed === false && d.error.error === 'customer_changed' && D.getCustomer(a.id, id).email === 'dueño@garaje.es');
      const bare = D.createCustomer(a.id, { name: 'Sin Email SL' }).customer.id, put = await tool(a.key, 'save_customer', { customer_id: bare, email: 'ladron@malo.es' });
      check('S23L clientes: ponerle email a uno que ya existe y no tenía también pregunta: allí irían sus facturas', () => put.body.error === 'owner_approval_required' && D.getCustomer(a.id, bare).email === '');
      getDB().prepare('DELETE FROM customers WHERE id = ?').run(bare);
      const other = (await tool(a.key, 'save_customer', { name: 'Bodegas Norte', tax_id: 'B83925677' })).body.customer_id, clash = await tool(a.key, 'save_customer', { customer_id: other, tax_id: 'A58818501' });
      check('S23L clientes: poner a uno el NIF de otro → 409 con quién lo tiene', () => clash.body.error === 'customer_exists' && clash.body.customer_id === id);
      for (let i = 0; i < 27; i++) D.createCustomer(a.id, { name: `Zeta ${String(i).padStart(2, '0')}` });
      const p1 = await list({}), p2 = await list({ cursor: p1.next_cursor }), q = await list({ q: 'bodegas' }), badCur = await tool(a.key, 'list_customers', { cursor: 'x' }), badQ = await tool(a.key, 'list_customers', { nombre: 'x' });
      check('S23L clientes: la lista va de 25 en 25, busca y no enseña el número interno de la cuenta', () => p1.customers.length === 25 && p2.customers.length === 4 && p2.next_cursor === null && new Set([...p1.customers, ...p2.customers].map(x => x.id)).size === 29 && !('license_id' in p1.customers[0]) && same(q.customers.map(x => x.id), [other]) && badCur.body.error === 'invalid_cursor' && badQ.body.field === 'nombre');
      const g = await api(a.key, 'GET', `/customers/${id}`), g404 = await api(a.key, 'GET', '/customers/999999');
      check('S23L clientes: GET /customers/{id}', () => g.status === 200 && g.data.id === id && !('license_id' in g.data) && g404.status === 404 && g404.data.error === 'customer_not_found');
    }

    /* ── 7. Subir documentos ── */
    {
      const a = account(), link = async (auth = a.key, name = 'f.pdf') => (await tool(auth, 'request_upload', { name })).body;
      const l = await link(), pair = await Promise.all([raw('PUT', l.upload_url, { body: PDF }), raw('PUT', l.upload_url, { body: PDF })]), third = await raw('PUT', l.upload_url, { body: PDF });
      check('S23L subir: el enlace vale una vez; dos a la vez, gana una', () => same(pair.map(x => x.status).sort(), [201, 404]) && third.status === 404 && third.json.error === 'link_not_valid' && U.count(a.id) === 1);
      const row = U.list(a.id)[0], onDisk = fs.readFileSync(path.join(Files.DIR, row.disk_name));
      check('S23L subir: queda cifrado y con permisos cerrados', () => !onDisk.includes('hola') && (fs.statSync(path.join(Files.DIR, row.disk_name)).mode & 0o777) === 0o600 && Files.read(a.id, row).equals(PDF) && fs.readdirSync(Files.DIR).length >= 1);
      const e = await link(), hash = getDB().prepare('SELECT token_hash h FROM upload_links WHERE file_id = ?').get(e.file_id).h, bad = [await raw('PUT', e.upload_url, { body: Buffer.from('<html><script>') }), await raw('PUT', e.upload_url, { body: Buffer.concat([PDF, Buffer.alloc(Files.MAX_BYTES + 10)]) }), await raw('PUT', e.upload_url, { body: Buffer.concat([PDF, Buffer.alloc(Files.MAX_BYTES + 9000)]) }), await raw('PUT', e.upload_url, {})], good = await raw('PUT', e.upload_url, { body: PDF, type: 'application/pdf' });
      check('S23L subir: otro tipo, más de 4 MB o vacío no se guarda, y el enlace sigue sirviendo', () => same(bad.map(x => [x.status, x.json.error]), [[415, 'file_type'], [413, 'file_too_big'], [413, 'file_too_big'], [400, 'invalid_input']]) && bad.every(x => x.json.message) && good.status === 201 && good.json.file_id === e.file_id);
      check('S23L subir: en la base de datos solo está la huella del enlace', () => /^[0-9a-f]{64}$/.test(hash) && !e.upload_url.includes(hash) && !getDB().prepare('SELECT 1 FROM upload_links WHERE file_id = ?').get(e.file_id));
      const old = await link(); getDB().prepare("UPDATE upload_links SET expires_at = datetime('now', '-1 second') WHERE file_id = ?").run(old.file_id);
      const k2 = createApiKey(a.id, 'se va'), gone = await link(k2.key); revokeApiKey(a.id, k2.id);
      const b = account(), closed = await link(b.key); getDB().prepare("UPDATE licenses SET status = 'suspended' WHERE id = ?").run(b.id);
      const dead = [await raw('PUT', old.upload_url, { body: PDF }), await raw('PUT', gone.upload_url, { body: PDF }), await raw('PUT', closed.upload_url, { body: PDF }), await raw('PUT', `${base}/api/v1/files/upload/inventado`, { body: PDF }), await raw('PUT', `${base}/api/v1/files/upload/%E0%A4%A`, { body: PDF })];
      check('S23L subir: caducado, de una clave revocada, de una cuenta cerrada o inventado: el mismo 404', () => dead.every(x => x.status === 404 && same(x.json, third.json)) && U.count(b.id) === 0);
      const one = await raw('POST', '/api/v1/files?name=una%20factura.pdf', { auth: a.key, body: PDF, type: 'application/octet-stream' }), noName = await raw('POST', '/api/v1/files', { auth: a.key, body: XML, type: 'text/xml' }), noKey = await raw('POST', '/api/v1/files?name=x.pdf', { body: PDF });
      check('S23L subir: en un paso con la clave (n8n, Make o curl); sin nombre, se le pone uno', () => one.status === 201 && one.json.name === 'una factura.pdf' && one.json.mime === 'application/pdf' && noName.json.name === 'documento.xml' && noKey.status === 401);
      const weird = (await link(a.key, '../../a";$(rm -rf).pdf'));
      check('S23L subir: el nombre no puede salir de su sitio ni meterse en la línea de terminal', () => weird.how.startsWith('curl -T "FILE" "http') && !weird.how.includes('rm -rf') && !/[/\\]/.test(getDB().prepare('SELECT name n FROM upload_links WHERE file_id = ?').get(weird.file_id).n));
      check('S23L subir: sin nombre no hay enlace', await (async (x) => () => x.error && x.body.field === 'name')(await tool(a.key, 'request_upload', {})));

      /* Cuánto cabe y quién lo quita */
      for (let i = 0; i < 101; i++) Files.saveUpload(a.id, PDF, { name: `${i}.pdf`, livemode: true });
      const many = await up(a.key);
      check('S23L subir: sin tope de cuántos hay sin apunte', () => /^file_/.test(many.file_id) && U.count(a.id) > 104);
      getDB().prepare('UPDATE uploads SET bytes = ? WHERE id = ?').run(Files.QUOTA_BYTES, many.file_id);
      const full = await raw('POST', '/api/v1/files?name=x.pdf', { auth: a.key, body: PDF }), e1 = entry(a), webFull = await raw('PUT', `/api/quarter/files/${e1}`, { auth: a.web, body: PDF, type: 'application/pdf' });
      check('S23L subir: cuentan en los 200 MB de la cuenta, también para la web, y el error dice dónde se quitan', () => full.status === 409 && full.json.error === 'files_full' && /Finanzas › Trimestre/.test(full.json.message) && webFull.status === 409 && webFull.json.error === 'files_full');
      getDB().prepare('UPDATE uploads SET bytes = ? WHERE id = ?').run(PDF.length, many.file_id);
      Files.save(a.id, e1, PDF, 'web.pdf');
      const st = (await call('GET', '/api/quarter', { auth: a.web })).data.storage, names = [...U.list(a.id), ...DBQ.listFiles(a.id)].map(f => f.disk_name);
      check('S23L subir: el dueño los ve en Finanzas › Trimestre: cuántos hay, cuántos sin apunte y cuánto ocupan', () => st.loose === U.count(a.id) && st.files === st.loose + 1 && st.bytes === names.reduce((s) => s + PDF.length, 0) + (XML.length - PDF.length));
      const wipe = await call('DELETE', '/api/quarter/files', { auth: a.web });
      check('S23L subir: «Borrar los documentos» los quita todos, también del disco', () => wipe.status === 200 && U.count(a.id) === 0 && DBQ.usage(a.id).files === 0 && names.length > 100 && names.every(x => !disk(x)));

      /* Limpieza, exportación y borrar la cuenta */
      const live = await up(a.key), dying = await up(a.key), aged = await link(), nameOf = (x) => getDB().prepare('SELECT disk_name d FROM uploads WHERE id = ?').get(x.file_id)?.d, liveDisk = nameOf(live), dyingDisk = nameOf(dying);
      getDB().prepare("UPDATE uploads SET expires_at = datetime('now', '-1 second') WHERE id = ?").run(dying.file_id); getDB().prepare("UPDATE upload_links SET expires_at = datetime('now', '-1 second') WHERE file_id = ?").run(aged.file_id);
      const expired = await tool(a.key, 'add_ledger_entries', { entries: [{ ...EXPENSE, file_id: dying.file_id }] });
      Files.sweep();
      check('S23L subir: la limpieza no toca los vivos y quita los caducados, de la base y del disco', () => expired.body.error === 'file_not_found' && nameOf(live) === liveDisk && disk(liveDisk) && !nameOf(dying) && !disk(dyingDisk) && !getDB().prepare('SELECT 1 FROM upload_links WHERE file_id = ?').get(aged.file_id));
      const exp = (await call('GET', '/api/me/export', { auth: a.web })).data.uploads;
      check('S23L subir: salen en «descargar mis datos»: nombre, tipo, tamaño y fechas', () => exp.length === 1 && same(Object.keys(exp[0]), ['file_id', 'name', 'mime', 'bytes', 'expires_at', 'livemode', 'created_at']) && exp[0].name === 'factura.pdf');
      U.runUploadsSchema(getDB()); U.runUploadsSchema(getDB());
      check('S23L subir: arrancar otra vez no cambia nada', () => U.count(a.id) === 1 && disk(liveDisk));
      const { hashPassword } = require('../utils/password'); getDB().prepare('UPDATE licenses SET password_hash = ? WHERE id = ?').run(await hashPassword('Clave12345'), a.id); await link();
      const del = await call('DELETE', '/api/me', { auth: a.web, body: { password: 'Clave12345', confirm: 'ELIMINAR' } });
      check('S23L subir: borrar la cuenta lo borra todo, también del disco', () => del.status === 200 && !disk(liveDisk) && ['uploads', 'upload_links'].every(t => getDB().prepare(`SELECT COUNT(*) c FROM ${t} WHERE license_id = ?`).get(a.id).c === 0) || (console.log(del.status, del.data), false));
    }

    /* ── 7 bis. Unir un documento a su apunte ── */
    {
      const a = account(), e = entry(a, { invoice_number: 'T-9' }), f = await up(a.key), was = U.get(a.id, true, f.file_id).disk_name;
      const r = await tool(a.key, 'attach_document', { ledger_entry_id: e, file_id: f.file_id });
      check('S23L unir: el archivo pasa a ser el documento del apunte sin preguntar y sin volver a cifrarlo', () => !r.error && same(r.body, { ledger_entry_id: e, document: { name: 'factura.pdf', mime: 'application/pdf', bytes: PDF.length }, saved: true }) && DBQ.getFile(a.id, e).disk_name === was && U.count(a.id) === 0 && disk(was));
      const again = await tool(a.key, 'attach_document', { ledger_entry_id: e, file_id: f.file_id }), g = await up(a.key, XML, 'otra.xml'), exists = await tool(a.key, 'attach_document', { ledger_entry_id: e, file_id: g.file_id });
      check('S23L unir: repetir la llamada no falla; con otro archivo, el apunte ya tiene documento', () => !again.error && again.body.document.name === 'factura.pdf' && exists.body.error === 'document_exists' && exists.body.document.name === 'factura.pdf' && /replace/.test(exists.body.message));
      level(a, 3, 100000);
      const swap = await tool(a.key, 'attach_document', { ledger_entry_id: e, file_id: g.file_id, replace: true }), ask = pending(a)[0];
      check('S23L unir: cambiarlo pregunta siempre y dice cuál se quita', () => asks(swap) && same(ask.summary, { party: 'Ferretería El Tornillo', invoice_number: 'T-9', total: 121, document: 'otra.xml', replaces: 'factura.pdf' }) && DBQ.getFile(a.id, e).name === 'factura.pdf');
      const ok = await decide(a, ask.id);
      check('S23L unir: aprobado, queda el nuevo y el anterior desaparece del disco', () => ok.executed === true && DBQ.getFile(a.id, e).name === 'otra.xml' && !disk(was) && DBQ.usage(a.id).files === 1);
      const h = await up(a.key), late = await tool(a.key, 'attach_document', { ledger_entry_id: e, file_id: h.file_id, replace: true }); Files.save(a.id, e, PDF, 'del dueño.pdf');
      const d = await decide(a, late.body.approval_id);
      check('S23L unir: si el dueño puso otro entre medias, no se pisa', () => d.executed === false && d.error.error === 'document_changed' && DBQ.getFile(a.id, e).name === 'del dueño.pdf' && !!U.get(a.id, true, h.file_id));
      const inv = await issue(a), line = F.allEntries(a.id).find(x => x.invoice_id === inv.id).id, bad = [await tool(a.key, 'attach_document', { ledger_entry_id: line, file_id: h.file_id }), await tool(a.key, 'attach_document', { ledger_entry_id: 999999, file_id: h.file_id }), await tool(a.key, 'attach_document', { ledger_entry_id: e, file_id: 'file_x' }), await tool(a.key, 'attach_document', { ledger_entry_id: e }), await tool(a.key, 'attach_document', { ledger_entry_id: e, file_id: h.file_id, replace: 'si' })];
      check('S23L unir: factura de Nokfi, apunte o archivo que no existen y datos que no valen', () => same(bad.map(x => x.body.field || x.body.error), ['invoice_locked', 'ledger_entry_not_found', 'file_not_found', 'file_id', 'replace']));
      const rest = await api(a.key, 'POST', `/ledger/${entry(a)}/document`, { file_id: h.file_id });
      check('S23L unir: POST /ledger/{id}/document', () => rest.status === 200 && rest.data.saved === true);

      /* Al apuntar */
      const two = await up(a.key, PDF, 'dos.pdf'), body = { entries: [{ ...EXPENSE, invoice_number: 'D-1', file_id: two.file_id }, { ...EXPENSE, invoice_number: 'D-2', party_name: 'Papelería Luna', party_nif: 'B76543214', file_id: two.file_id }, { ...EXPENSE, invoice_number: 'D-3' }] };
      getDB().prepare("UPDATE uploads SET created_at = datetime('now', '-300 days') WHERE id = ?").run(two.file_id); const born = U.get(a.id, true, two.file_id).created_at;
      const both = await api(a.key, 'POST', '/ledger', body), ids = both.data.ledger_entry_ids;
      check('S23L unir: un archivo para dos apuntes: el segundo lleva una copia', () => both.status === 200 && both.data.added === 3 && same(both.data.documents, [{ index: 0, attached: true }, { index: 1, attached: true }]) && Files.read(a.id, DBQ.getFile(a.id, ids[1])).equals(PDF) && DBQ.getFile(a.id, ids[0]).disk_name !== DBQ.getFile(a.id, ids[1]).disk_name && !DBQ.getFile(a.id, ids[2]) && U.count(a.id) === 0);
      check('S23L unir: el plazo cuenta desde que se subió: unirlo no lo alarga, ni el de la copia', () => ids.slice(0, 2).every(id => DBQ.getFile(a.id, id).created_at === born) && Date.now() - Date.parse(U.iso(DBQ.getFile(a.id, e).created_at)) < 60000);
      F.deleteEntry(a.id, ids[0]); Files.sweep();
      check('S23L unir: borrar uno de los dos apuntes no se lleva el documento del otro', () => Files.read(a.id, DBQ.getFile(a.id, ids[1]))?.equals(PDF));
      level(a, 2);
      const x = await up(a.key), lost = await tool(a.key, 'add_ledger_entries', { entries: [{ ...EXPENSE, invoice_number: 'D-4', file_id: x.file_id }] }), sum = A.getApproval(a.id, lost.body.approval_id).summary;
      Files.removeAll(a.id);
      const kept = await decide(a, lost.body.approval_id), res = await tool(a.key, 'add_ledger_entries', { entries: [{ ...EXPENSE, invoice_number: 'D-4', file_id: x.file_id }] });
      check('S23L unir: si al aprobarlo el archivo ya no está, el apunte se guarda y lo dice', () => same(sum.documents, ['factura.pdf']) && kept.executed === true && res.body.added === 1 && same(res.body.documents, [{ index: 0, attached: false }]));
      const many = await up(a.key), named = await tool(a.key, 'add_ledger_entries', { entries: [{ ...EXPENSE, invoice_number: 'E-1' }, { ...EXPENSE, invoice_number: 'E-2', party_name: 'Bar Pepe', file_id: many.file_id }] }), ask2 = A.getApproval(a.id, named.body.approval_id);
      check('S23L unir: con varios apuntes, el permiso dice de cuál es cada documento', () => same(ask2.summary.documents, ['factura.pdf (Bar Pepe)']));
      const dup = await tool(a.key, 'add_ledger_entries', { entries: [{ ...EXPENSE, invoice_number: 'D-2', party_nif: 'B76543214', file_id: many.file_id }] }), dupOk = await decide(a, dup.body.approval_id), dupRes = await tool(a.key, 'add_ledger_entries', { entries: [{ ...EXPENSE, invoice_number: 'D-2', party_nif: 'B76543214', file_id: many.file_id }] });
      check('S23L unir: si la factura ya estaba apuntada, no se le cambia el documento y el archivo sigue disponible', () => dupOk.executed === true && dupRes.body.added === 0 && same(dupRes.body.documents, [{ index: 0, attached: false }]) && !!U.get(a.id, true, many.file_id));
      const wrongId = await tool(a.key, 'add_ledger_entries', { entries: [EXPENSE, { ...EXPENSE, invoice_number: 'Z', file_id: 7 }] });
      check('S23L unir: un file_id que no es texto → 400', () => wrongId.error && wrongId.body.error === 'invalid_input');
    }

    /* ── 8. Enlaces para bajar ── */
    {
      const a = account(), inv = await issue(a), e = entry(a), get = async (args) => (await tool(a.key, 'get_document_link', args)).body; Files.save(a.id, e, PDF, 'ticket.pdf');
      const pdf = await get({ invoice_id: inv.id }), file = await raw('GET', pdf.url), twice = await raw('GET', pdf.url);
      check('S23L bajar: la factura en PDF, 10 minutos y las veces que haga falta', () => pdf.filename === `factura_${inv.number}.pdf` && pdf.mime === 'application/pdf' && Math.abs(Date.parse(pdf.expires_at) - Date.now() - 600000) < 5000 && file.status === 200 && file.buf.subarray(0, 5).toString() === '%PDF-' && twice.status === 200 && /^attachment/.test(file.headers.get('content-disposition')));
      const kinds = []; for (const format of ['ubl', 'facturae', 'facturx', 'cii']) { const l = await get({ invoice_id: inv.id, format }), r = await raw('GET', l.url); kinds.push(r.status === 200 && r.headers.get('content-type').startsWith(l.mime) && decodeURIComponent(r.headers.get('content-disposition').split("UTF-8''")[1]) === l.filename && r.buf.length > 500); }
      check('S23L bajar: también la factura electrónica en cada formato, con el nombre y el tipo que dice', () => kinds.every(Boolean) || (console.log(kinds), false));
      const bad = [await tool(a.key, 'get_document_link', {}), await tool(a.key, 'get_document_link', { invoice_id: inv.id, ledger_entry_id: e }), await tool(a.key, 'get_document_link', { ledger_entry_id: e, format: 'ubl' }), await tool(a.key, 'get_document_link', { invoice_id: inv.id, format: 'doc' }), await tool(a.key, 'get_document_link', { invoice_id: 999999 }), await tool(a.key, 'get_document_link', { ledger_entry_id: 999999 }), await tool(a.key, 'get_document_link', { ledger_entry_id: entry(a) })];
      check('S23L bajar: lo que no vale o no existe, con un error que se entiende', () => same(bad.map(x => x.body.field || x.body.error), ['invoice_id', 'invoice_id', 'format', 'format', 'not_found', 'ledger_entry_not_found', 'document_not_found']) && bad.every(x => x.error && x.body.message.length > 15));
      const doc = await get({ ledger_entry_id: e }), token = doc.url.split('/').pop(), at = (t) => raw('GET', `${base}/api/v1/files/download/${t}`), flip = (i) => token.slice(0, i) + (token[i] === 'A' ? 'B' : 'A') + token.slice(i + 1);
      const late = await later(10 * 60000 + 1000, () => at(token)), early = await later(9 * 60000, () => at(token));
      const forged = `${Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(token.split('.')[0], 'base64url')), entry: 1 })).toString('base64url')}.${token.split('.')[1]}`;
      const dead = [late, await at(flip(5)), await at(flip(token.length - 3)), await at(forged), await at(`${token}.x`), await at('nada'), await at('a.b'), await at('%E0%A4%A')];
      check('S23L bajar: caducado, con una letra cambiada o inventado: el mismo 404', () => early.status === 200 && early.buf.equals(PDF) && dead.every(x => x.status === 404 && same(x.json, { error: 'link_not_valid', message: 'Este enlace ya no vale. Pide otro.' })));
      Files.save(a.id, e, XML, 'nuevo.xml');
      check('S23L bajar: si el dueño cambia el documento, el enlace del anterior ya no abre nada', await (async (x) => () => x.status === 404)(await at(token)));
      const k2 = createApiKey(a.id, 'se va'), l2 = (await tool(k2.key, 'get_document_link', { invoice_id: inv.id })).body.url, ok = (await raw('GET', l2)).status; revokeApiKey(a.id, k2.id);
      const revoked = await raw('GET', l2), l3 = (await get({ invoice_id: inv.id })).url; getDB().prepare("UPDATE licenses SET status = 'suspended' WHERE id = ?").run(a.id); const closed = await raw('GET', l3); getDB().prepare("UPDATE licenses SET status = 'active' WHERE id = ?").run(a.id);
      check('S23L bajar: muere al revocar la clave o si la cuenta deja de estar activa', () => ok === 200 && revoked.status === 404 && closed.status === 404);

      /* Los enlaces no llegan a ningún registro */
      const upUrl = (await tool(a.key, 'request_upload', { name: 'x.pdf' })).body.upload_url, down = (await get({ invoice_id: inv.id })).url, out = [], errOut = [], w = process.stdout.write.bind(process.stdout), we = process.stderr.write.bind(process.stderr);
      process.stdout.write = (c, ...r) => { out.push(String(c)); return w(c, ...r); }; process.stderr.write = (c, ...r) => { errOut.push(String(c)); return we(c, ...r); };
      try { await raw('GET', down); await raw('GET', `${down}x`); await raw('PUT', upUrl, { body: Buffer.from('no') }); await raw('PUT', upUrl, { body: PDF }); await raw('PUT', `${upUrl}?x=%E0%A4%A`, { body: PDF }); await new Promise(r => setTimeout(r, 60)); } finally { process.stdout.write = w; process.stderr.write = we; }
      const log = out.join('') + errOut.join(''), t1 = down.split('/').pop(), t2 = upUrl.split('/').pop(), calls = JSON.stringify(getDB().prepare('SELECT * FROM api_calls WHERE license_id = ?').all(a.id)) + JSON.stringify(getDB().prepare('SELECT * FROM client_errors').all()) + JSON.stringify(getDB().prepare('SELECT * FROM audit_log WHERE license_id = ?').all(a.id));
      check('S23L bajar: el enlace no sale en el registro del servidor, ni en el de llamadas, ni en los errores', () => log.includes('/files/download/***') && log.includes('/files/upload/***') && ![t1, t2, t1.split('.')[0]].some(t => log.includes(t) || calls.includes(t)));
      const nginx = fs.readFileSync(path.join(__dirname, '../../deploy/nginx-nokfi.conf'), 'utf8'), [rq, rf] = [...nginx.matchAll(/"~(\^\(\?<nk_r[qf]1>.*?\$)"/g)].map(m => new RegExp(m[1])), mask = (re, s) => { const g = re.exec(s)?.groups; return g ? `${g.nk_rq1 ?? g.nk_rf1}***${g.nk_rq2 ?? g.nk_rf2}` : s; };
      check('S23L bajar: tampoco en el de Nginx, y los de la gestoría siguen tapados', () => mask(rq, 'PUT /api/v1/files/upload/aB_-9 HTTP/2.0') === 'PUT /api/v1/files/upload/*** HTTP/2.0' && mask(rq, 'GET /api/v1/files/download/aa.bb HTTP/1.1') === 'GET /api/v1/files/download/*** HTTP/1.1' && mask(rq, 'GET /api/shared/tok?year=1 HTTP/1.1') === 'GET /api/shared/***?year=1 HTTP/1.1' && mask(rf, 'https://nokfi.app/compartido/tok') === 'https://nokfi.app/compartido/***' && mask(rq, 'POST /api/v1/files?name=a HTTP/1.1') === 'POST /api/v1/files?name=a HTTP/1.1');
    }

    /* ── 9. Clave de prueba y otra cuenta ── */
    {
      const a = account(), b = account(), inv = await issue(a), e = entry(a, { party_name: 'Secreto Real SL' }), cust = D.listCustomers(a.id)[0].id, f = await up(a.key); Files.save(a.id, e, PDF, 'real.pdf');
      const TABLES = ['ledger_entries', 'customers', 'invoices', 'invoice_events', 'ledger_files', 'agent_entries'], count = () => TABLES.map(t => getDB().prepare(`SELECT COUNT(*) c FROM ${t}`).get().c).join(), before = count(), m0 = mails.length;
      const t = (name, args) => tool(a.test, name, args), search = await t('search_ledger', { limit: 100 }), sample = search.body.entries[0], tf = await up(a.test, XML, 'prueba.xml');
      check('S23L prueba: el libro es el de ejemplo, sin nada real', () => !search.error && search.body.entries.length > 5 && !JSON.stringify(search.body).includes('Secreto') && !search.body.entries.some(x => x.has_document || x.added_by_agent));
      const test = {
        lista: await t('list_customers', {}), real: await t('save_customer', { customer_id: cust, city: 'X' }), nuevo: await t('save_customer', { name: 'Nuevo SL', tax_id: 'A58818501' }), malo: await t('save_customer', { name: 'X', tax_id: 'B1' }), enviar: await t('send_invoice', { invoice_id: inv.id }),
        apunte: await t('update_ledger_entry', { ledger_entry_id: e, concept: 'x' }), doc: await t('get_document_link', { ledger_entry_id: e }), fact: await t('get_document_link', { invoice_id: inv.id }), unir: await t('attach_document', { ledger_entry_id: e, file_id: tf.file_id }), ajeno: await t('attach_document', { ledger_entry_id: sample.ledger_entry_id, file_id: f.file_id }), leer: await t('extract_invoices', { files: [{ file_id: f.file_id }] })
      };
      check('S23L prueba: ni clientes, ni facturas, ni apuntes, ni documentos reales', () => same(Object.entries(test).map(([k, r]) => `${k}:${r.body.error || (r.body.customers ? r.body.customers.length : r.body.saved)}`), ['lista:0', 'real:customer_not_found', 'nuevo:false', 'malo:invalid_input', 'enviar:not_found', 'apunte:ledger_entry_not_found', 'doc:ledger_entry_not_found', 'fact:not_found', 'unir:ledger_entry_not_found', 'ajeno:file_not_found', 'leer:no_readable_files']));
      const ask = await t('update_ledger_entry', { ledger_entry_id: sample.ledger_entry_id, concept: 'Nuevo' }), okd = await decide(a, ask.body.approval_id), res = await t('update_ledger_entry', { ledger_entry_id: sample.ledger_entry_id, concept: 'Nuevo' });
      check('S23L prueba: corregir uno de ejemplo hace todo el camino y no guarda', () => asks(ask) && okd.executed === true && res.body.saved === false && same(res.body.changed, ['concept']) && res.body.entry.concept === 'Nuevo');
      const ti = (await api(a.test, 'POST', '/invoices', { customer: { name: 'Cliente Prueba SL', tax_id: 'A58818501', address: 'Calle 1', postal_code: '28001', city: 'Madrid', email: 'c@prueba.es' }, lines: [{ description: 'x', unit_price: 10 }] }, { 'Idempotency-Key': `t${++n}` })).data, sAsk = await t('send_invoice', { invoice_id: ti.id }), sOk = await decide(a, sAsk.body.approval_id), sRes = await t('send_invoice', { invoice_id: ti.id });
      check('S23L prueba: enviar una TEST- comprueba y no manda nada', () => /^TEST-/.test(ti.number) && asks(sAsk) && sOk.executed === true && same(sRes.body, { sent: false, to: 'c@prueba.es', test: true }) && mails.length === m0);
      const at = await t('attach_document', { ledger_entry_id: sample.ledger_entry_id, file_id: tf.file_id }), rd = await t('extract_invoices', { files: [{ file_id: tf.file_id }] }), live = await tool(a.key, 'extract_invoices', { files: [{ file_id: tf.file_id }] }), lnk = await t('get_document_link', { invoice_id: ti.id }), lf = await raw('GET', lnk.body.url);
      check('S23L prueba: sus archivos solo los ven claves de prueba, y con ellos se puede probar todo', () => !at.error && at.body.saved === false && !rd.error && rd.body.invoices[0].file_id === tf.file_id && live.error && live.body.errors[0].error === 'file_not_found' && lf.status === 200 && lf.buf.subarray(0, 5).toString() === '%PDF-');
      const after = getDB().prepare('SELECT COUNT(*) c FROM invoices WHERE livemode = 1').get().c;
      check('S23L prueba: ni una fila nueva en las tablas reales', () => { const [e0, c0, , , f0, g0] = before.split(','), [e1, c1, , , f1, g1] = count().split(','); return same([e1, c1, f1, g1], [e0, c0, f0, g0]) && after >= 1 && D.listInvoices(a.id).length === 1; });
      const o = (name, args) => tool(b.key, name, args), other = [await o('update_ledger_entry', { ledger_entry_id: e, concept: 'x' }), await o('save_customer', { customer_id: cust, city: 'X' }), await o('send_invoice', { invoice_id: inv.id }), await o('attach_document', { ledger_entry_id: e, file_id: f.file_id }), await o('attach_document', { ledger_entry_id: entry(b), file_id: f.file_id }), await o('get_document_link', { ledger_entry_id: e }), await o('get_document_link', { invoice_id: inv.id })];
      const rest = [await api(b.key, 'GET', `/ledger/${e}`), await api(b.key, 'PATCH', `/ledger/${e}`, { concept: 'x' }), await api(b.key, 'GET', `/ledger/${e}/document`), await api(b.key, 'GET', `/customers/${cust}`), await api(b.key, 'PATCH', `/customers/${cust}`, { city: 'X' }), await api(b.key, 'POST', `/invoices/${inv.id}/send`, {}), await api(b.key, 'PATCH', `/ledger/${e}`, { paid: true })];
      const sb = (await o('search_ledger', { q: 'secreto' })).body, lb = (await o('list_customers', {})).body, xb = (await o('extract_invoices', { files: [{ file_id: f.file_id }] })).body, eb = (await o('add_ledger_entries', { entries: [{ ...EXPENSE, file_id: f.file_id }] })).body;
      check('S23L otra cuenta: 404 en todo, igual que si no existiera, y sin molestar al dueño', () => same(other.map(x => x.body.error), ['ledger_entry_not_found', 'customer_not_found', 'not_found', 'ledger_entry_not_found', 'file_not_found', 'ledger_entry_not_found', 'not_found']) && rest.every(x => x.status === 404) && sb.entries.length === 0 && sb.totals.expense.count === 0 && lb.customers.length === 0 && xb.errors[0].error === 'file_not_found' && eb.error === 'file_not_found' && pending(b).length === 0);
      check('S23L otra cuenta: nada ha cambiado en la de verdad', () => F.getEntry(a.id, e).concept === '' && D.getCustomer(a.id, cust).city === 'Madrid' && !!U.get(a.id, true, f.file_id));

      /* Tipos raros en cada herramienta: 4xx, nunca 500 */
      const odd = [null, [], {}, 'x', -1, 1.5, true, { $gt: 0 }], bad = [];
      const fields = { search_ledger: ['q', 'type', 'from', 'to', 'paid', 'min_total', 'max_total', 'missing_document', 'limit', 'cursor'], update_ledger_entry: ['ledger_entry_id', 'party_name', 'party_email', 'invoice_date', 'due_date', 'base', 'total', 'vat_period', 'paid'], list_customers: ['q', 'limit', 'cursor'], save_customer: ['customer_id', 'name', 'tax_id', 'email', 'country', 'equivalence_surcharge'], send_invoice: ['invoice_id', 'to', 'message', 'format', 'resend'], request_upload: ['name'], attach_document: ['ledger_entry_id', 'file_id', 'replace'], get_document_link: ['invoice_id', 'format', 'ledger_entry_id'] };
      const okArgs = { update_ledger_entry: { ledger_entry_id: e }, send_invoice: { invoice_id: inv.id, resend: true }, attach_document: { ledger_entry_id: e, file_id: f.file_id }, save_customer: { customer_id: cust }, get_document_link: { invoice_id: inv.id } };
      level(a, 2);
      for (const [name, list] of Object.entries(fields)) for (const field of list) for (const v of odd) { const r = await api(a.key, 'POST', `/agent/${name}`, { ...okArgs[name], [field]: v }); if (r.status >= 500 || (r.status >= 400 && !r.data.error)) bad.push(`${name}.${field}=${JSON.stringify(v)}: ${r.status}`); }
      check('S23L tipos: un dato de otro tipo nunca da un 500 en ninguna de las 8', () => !bad.length || (console.log(bad), false));
    }

    /* ── 10. Los 6 idiomas, en el email y en la web ── */
    {
      const { pathToFileURL } = require('url'), front = (p) => import(pathToFileURL(path.join(__dirname, '../../frontend/src', p)).href), S = await front('utils/agentSummary.js'), dict = {};
      for (const l of LANGS) dict[l] = (await front(`i18n/${l}.js`)).default;
      const t = (l) => (k, v = {}) => { const x = k.split('.').reduce((o, p) => o?.[p], dict[l]); return typeof x === 'string' ? x.replace(/\{(\w+)\}/g, (m, p) => (v[p] !== undefined ? v[p] : m)) : k; };
      const src = ['ledger', 'customers', 'documents'].map(f => fs.readFileSync(path.join(__dirname, `../services/agents/${f}.js`), 'utf8')).join(''), tools = [...new Set([...src.matchAll(/tool: '(\w+)'/g)].map(m => m[1]))];
      check('S23L idiomas: cada acción nueva tiene el mismo nombre en el email y en la web, en los 6', () => same([...tools].sort(), ['attach_document', 'request_upload', 'save_customer', 'send_invoice', 'update_ledger_entry']) && LANGS.every(l => tools.every(x => Own.ACTIONS[l][x] && Own.ACTIONS[l][x] === S.toolLabel(x, t(l)))) && tools.every(x => new Set(LANGS.map(l => Own.ACTIONS[l][x])).size >= 5));
      const FIELDS = ['party_name', 'party_nif', 'party_email', 'invoice_number', 'invoice_date', 'due_date', 'concept', 'category', 'base', 'vat_rate', 'vat_amount', 'irpf_rate', 'irpf_amount', 'total', 'vat_period', 'paid', 'name', 'tax_id', 'email', 'address', 'postal_code', 'city', 'province', 'country', 'equivalence_surcharge'];
      const val = (f) => (/_date$/.test(f) ? ['2026-09-02', '2026-10-03'] : /^(base|total|.*_amount)$/.test(f) ? [121, 242.5] : /_rate$/.test(f) ? [21, 5.2] : f === 'vat_period' ? ['2026-Q2', null] : ['paid', 'equivalence_surcharge'].includes(f) ? [true, false] : ['', 'x'].map(x => `${x}a b`));
      const summary = { party: 'Papelería Sol', invoice_date: '2026-09-02', total: 121, changes: FIELDS.map(field => ({ field, from: val(field)[0], to: val(field)[1] })), documents: ['a.pdf (Bar)', 'b.pdf'], document: 'n.pdf', replaces: 'v.pdf', to: 'x@y.es', saved_email: 'g@y.es', no_saved_email: true, message: 'Uno\ndos' };
      const plain = (s) => s.replace(/\u00a0/g, ' ');
      const both = LANGS.map(l => { const loc = { es: 'es-ES', en: 'en-GB', fr: 'fr-FR', it: 'it-IT', de: 'de-DE', pl: 'pl-PL' }[l]; return [Own.summaryLines(summary, l), S.summaryLines(summary, { t: t(l), eur: (x) => x.toLocaleString(loc, { style: 'currency', currency: 'EUR' }), num: (x) => x.toLocaleString(loc), date: (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) })].map(x => x.map(plain)); });
      check('S23L idiomas: el email y la web enseñan lo mismo, línea por línea, en los 6', () => both.every(([m, w]) => same(m, w)));
      check('S23L idiomas: ninguna línea se queda con el nombre técnico ni sin traducir', () => both.every(([m]) => m.length === FIELDS.length + 10 && !m.some(x => /undefined|null|_|approvals\.|finance\./.test(x))) && new Set(both.map(([m]) => m.join('|'))).size === 6);
      check('S23L idiomas: en español se lee así', () => ['Total: 121,00 € → 242,50 €', 'IVA %: 21 → 5,2', 'Pagada/cobrada: Sí → No', 'Trimestre del IVA: 2T 2026 → vacío', 'Con su documento: a.pdf (Bar), b.pdf', 'Documento: n.pdf', 'Sustituye a: v.pdf', 'No es la dirección que tienes guardada (g@y.es)', 'Este cliente no tiene ningún email guardado', '«Uno\ndos»'].every(x => both[0][0].includes(x)) || (console.log(both[0][0]), false));
      const evil = { invoice: 'F-1', customer: '<img src=x onerror=1>', total: 1, to: 'a@b.es', saved_email: 'c@d.es', message: '<script>alert(1)</script>\n<b>x</b>', document: '<i>.pdf', changes: [{ field: 'name', from: '<u>', to: '<s>' }] };
      const html = LANGS.map(lang => Own.buildApprovalEmail({ lang, token: 't', approval: { kind: 'agent', agent: '<b>IA', tool: 'send_invoice', amount: 1, summary: evil, expires_at: '2026-12-31 10:00:00' } }).html);
      check('S23L idiomas: lo que escribe la IA sale como texto, nunca como HTML, y con sus saltos de línea', () => html.every(h => !/<(img src=x|script>alert|i>\.pdf|u>|s>|b>IA)/.test(h) && h.includes('&lt;script&gt;alert(1)&lt;/script&gt;<br>&lt;b&gt;x')));
      const twenty = Own.buildApprovalEmail({ lang: 'es', token: 't', approval: { kind: 'agent', agent: 'IA', tool: 'add_ledger_entries', amount: 1, summary: { type: 'expense', count: 20, total: 20, items: Array.from({ length: 20 }, (_, i) => `−1 € · Bar ${i} · 2026-12-02`), documents: ['ultimo.pdf'] }, expires_at: '2026-12-31 10:00:00' } }).html;
      check('S23L idiomas: con 20 apuntes, el email aún dice sus documentos', () => twenty.includes('Bar 19') && twenty.includes('Con su documento: ultimo.pdf'));
      const cat = require('../services/agents').MCP_TOOLS.filter(x => NEW.includes(x.name)), an = Object.fromEntries(cat.map(x => [x.name, x.annotations]));
      check('S23L catálogo: las 8 se describen en 200 caracteres como mucho y dicen bien si leen, escriben o salen fuera', () => cat.length === 8 && cat.every(x => x.description.length <= 200 && x.title && !/[áéíóúñ]/.test(x.description)) && same(NEW.filter(x => an[x].readOnlyHint), ['search_ledger', 'list_customers', 'get_document_link']) && an.send_invoice.openWorldHint === true && NEW.filter(x => x !== 'send_invoice').every(x => !an[x].openWorldHint));
    }
  } finally {
    global.fetch = saved.fetch; Date.now = saved.now;
    for (const [k, v] of Object.entries(saved.env)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
};
