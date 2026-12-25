/**
 * test/session23-n8n.tests.js — S23, pieza 5: n8n. El Trigger conoce todos los avisos, el nodo solo llama a rutas que existen,
 * un flujo guardado con la 0.4.0 sigue valiendo y las seis plantillas funcionan: su código y sus peticiones se ejecutan aquí.
 * El nodo compilado se prueba en nodo-n8n.js (aparte: necesita `npm run build`).
 */
'use strict';

const fs = require('fs'), path = require('path');
const { runFlow, nodeDescriptions } = require('./fixtures/n8n-flow');

module.exports = async function session23N8nTests({ call, check, getDB }) {
  const db = require('../db/database'), A = require('../db/agents'), F = require('../db/finance'), D = require('../db/invoicing'), W = require('../db/webhooks');
  const M = require('../services/invoicing/model'), openapi = require('../config/openapi'), { TOOLS } = require('../services/agents');
  const { createApiKey } = require('../db/apikeys'), { ubl } = require('./fixtures/einvoices');
  const NODES = path.join(__dirname, '../../integrations/n8n/nodes'), TPL = path.join(__dirname, '../../frontend/public/templates/n8n');
  const LANGS = ['es', 'en', 'fr', 'de', 'it', 'pl'], base = `http://localhost:${process.env.PORT}`;
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y) || (console.log('   ', JSON.stringify(x)?.slice(0, 500), '\n    ≠', JSON.stringify(y)?.slice(0, 500)), false);

  const saved = { fetch: global.fetch, env: Object.fromEntries(['RESEND_API_KEY', 'GEMINI_API_KEY', 'API_RATE_PER_MINUTE'].map(k => [k, process.env[k]])) };
  const mails = []; let ai = null;
  global.fetch = async (url, o) => {
    if (String(url).includes('api.resend.com')) { mails.push(JSON.parse(o.body)); return { ok: true, status: 200, json: async () => ({ id: 'x' }), text: async () => '{}' }; }
    if (String(url).includes('generativelanguage')) return { ok: true, status: 200, text: async () => '', json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(ai) }] } }] }) };
    if (!String(url).startsWith(base)) throw new Error(`Petición a fuera: ${url}`);
    return saved.fetch(url, o);
  };
  Object.assign(process.env, { RESEND_API_KEY: 're_test', GEMINI_API_KEY: 'fake', API_RATE_PER_MINUTE: '100000' });

  /* ── Ayudas ── */
  let n = 0;
  const account = () => {
    const id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'max', 'active', 'x')").run(`S23N-BBBB-CCCC-${1000 + ++n}`, `s23n${n}@example.com`).lastInsertRowid);
    db.upsertCompanyProfile(id, { company_name: 'Taller Mario', lang: 'es' });
    D.saveBillingProfile(id, { legal_name: 'Taller Mario SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid' });
    const k = createApiKey(id, 'n8n');
    return { id, key: k.key, keyId: k.id, web: db.createSession(id).token };
  };
  const level = (a, l) => A.saveProfile(a.id, a.keyId, { name: 'Tienda', levels: { collections: l, expenses: l, invoices: l, taxes: l }, max_amount: 1000 });
  const pending = (a) => A.listApprovals(a.id, { pending: true });
  const decide = async (a, approve = true) => { for (const p of pending(a)) await call('POST', `/api/approvals/agent/${p.id}`, { auth: a.web, body: { approve } }); };
  const invoices = (a) => getDB().prepare('SELECT id FROM invoices WHERE license_id = ? ORDER BY id').all(a.id).map(r => D.getInvoice(a.id, r.id));
  const FILES = fs.readdirSync(TPL).filter(f => f.endsWith('.json')).sort();
  const tpl = (f, lang = 'es') => JSON.parse(fs.readFileSync(path.join(TPL, lang === 'es' ? '' : lang, `${f}.json`), 'utf8'));
  /** Los nombres de los nodos cambian con el idioma; su sitio, no. */
  const at = (wf, k) => wf.nodes[k].name;
  const flow = (wf, a, input, o = {}) => runFlow(wf, { key: a.key, base, input, ...o });

  try {
    /* ── 1. El nodo y el Trigger, desde su TypeScript ── */
    const now = nodeDescriptions(NODES), old = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/n8n-0.4.0.json'), 'utf8'));
    const valuesOf = (d, name) => d.properties.find(p => p.name === name).options.map(o => o.value);
    check('S23N Trigger: están todos los avisos de Nokfi, y ninguno de más', () => same([...valuesOf(now.nokfiTrigger, 'events')].sort(), [...W.EVENT_TYPES].sort()));
    check('S23N Event › Get Many: los mismos avisos', () => same([...valuesOf(now.nokfi, 'eventTypes')].sort(), [...W.EVENT_TYPES].sort()));
    check('S23N Trigger: cada aviso lleva su grupo delante y van por orden alfabético', () => { const names = now.nokfiTrigger.properties.find(p => p.name === 'events').options.map(o => o.name); return names.every(x => /^[A-Z][\w*-]*( [\w*-]+)*: \S/.test(x)) && same(names, [...names].sort((x, y) => x.localeCompare(y))); });
    check('S23N Trigger: se puede filtrar por quién lo hizo; vacío de fábrica', () => { const p = now.nokfiTrigger.properties.find(x => x.name === 'madeBy'); return same(p.options.map(o => o.value).sort(), ['agent', 'automation', 'customer', 'owner']) && same(p.default, []); });

    const same0 = (x, y) => JSON.stringify(x) === JSON.stringify(y);
    check('S23N Analysis › Create: «Data (JSON)» sale en todos los tipos, y en Spreadsheet solo si se elige JSON', () => {
      const shows = now.nokfi.properties.filter(p => p.name === 'data').map(p => p.displayOptions), others = valuesOf(now.nokfi, 'analysisType').filter(v => v !== 'excel').sort();
      return shows.length === 2 && shows.every(d => !d.hide) && shows.some(d => same0(d.show.analysisType, ['excel']) && same0(d.show.dataSource, ['json'])) && shows.some(d => same0([...d.show.analysisType].sort(), others) && !d.show.dataSource);
    });

    /** ¿`p` (de ahora) sirve para todo lo que servía `q` (de la 0.4.0)? */
    const covers = (p, q) => {
      if (p.name !== q.name || p.type !== q.type || !same0(p.default, q.default)) return false;
      const was = q.displayOptions?.show || {}, is = p.displayOptions?.show || {};
      if (!Object.keys(was).every(k => !is[k] || was[k].every(v => is[k].includes(v)))) return false;
      // Una condición nueva solo vale si se cumple con lo que hay por defecto (returnAll: false).
      const defaultOf = (k) => now.nokfi.properties.filter(x => x.name === k && covering(x.displayOptions?.show || {}, was)).map(x => x.default);
      if (!Object.keys(is).every(k => was[k] || (defaultOf(k).length && defaultOf(k).every(v => is[k].includes(v))))) return false;
      if (!same0(p.displayOptions?.hide, q.displayOptions?.hide)) return false;
      if (q.values && !q.values.every(v => p.options.some(o => o.value === v))) return false;
      if (q.fields && !q.fields.every(f => p.options.some(o => covers(o, f)))) return false;
      return !q.groups || q.groups.every(g => { const now1 = p.options.find(o => o.name === g.name); return now1 && g.fields.every(f => now1.values.some(v => covers(v, f))); });
    };
    const covering = (is, was) => Object.keys(was).every(k => !is[k] || was[k].every(v => is[k].includes(v)));
    for (const name of ['nokfi', 'nokfiTrigger']) {
      const lost = old[name].properties.filter(q => q.name !== 'data' && !now[name].properties.some(p => covers(p, q))); // `data`, justo debajo
      check(`S23N ${name}: todo lo de la 0.4.0 sigue (nombres, valores, por defecto y cuándo sale cada campo)`, () => old[name].properties.length >= 2 && (!lost.length || (console.log('    falta:', JSON.stringify(lost).slice(0, 500)), false)));
      check(`S23N ${name}: versión 1 y la misma credencial`, () => now[name].version === 1 && same(now[name].credentials, old[name].credentials) && now[name].name === name);
    }
    check('S23N nodo: las operaciones que ya había paran si hace falta permiso, como antes; las nuevas siguen y lo dicen', () => {
      const p = now.nokfi.properties.filter(x => x.name === 'onApproval'), by = (d) => p.filter(x => x.default === d).flatMap(x => x.displayOptions.show.operation.map(o => `${x.displayOptions.show.resource[0]}.${o}`)).sort();
      return same(by('stop'), ['customer.create', 'invoice.cancel', 'invoice.issue', 'invoice.rectify', 'invoice.setStatus'])
        && same(by('pending'), ['business.askSupplier', 'customer.update', 'invoice.send', 'invoice.sendReminder', 'ledgerEntry.attachFile', 'ledgerEntry.create', 'ledgerEntry.markPaid', 'ledgerEntry.saveSupplierInvoices', 'ledgerEntry.update', 'quote.convertToInvoice', 'quote.create', 'quote.send', 'quote.setStatus', 'recurringInvoice.create', 'recurringInvoice.update']);
    });

    /* Las rutas que usa el nodo. */
    const src = fs.readdirSync(NODES, { recursive: true }).filter(f => f.endsWith('.ts')).map(f => fs.readFileSync(path.join(NODES, f), 'utf8')).join('\n');
    const used = new Set(), clean = (p) => p.split('?')[0].replace(/\/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, '/{id}').replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}?/g, '');
    const LIT = "(?:`(\\/[^`]*)`|'(\\/[^']*)')";
    for (const before of ["\\b(?:api|raw|write)\\(\\s*'(\\w+)',\\s*", "method: '(\\w+)', path: ", "nokfiApi\\.call\\(this, '(\\w+)', "]) for (const m of src.matchAll(new RegExp(before + LIT, 'g'))) used.add(`${m[1]} ${clean(m[2] || m[3])}`);
    for (const re of [/\.list\('(\/[^']*)'/g, /\.fileItem\(`(\/[^`]*)`/g, /[?:] `(\/invoices[^`]*(?:pdf|xml)[^`]*)`/g]) for (const m of src.matchAll(re)) used.add(`GET ${clean(m[1])}`);
    for (const m of src.matchAll(/ path = [`'](\/invoices(?:\/\$[^`]*)?)[`'];/g)) used.add(`POST ${clean(m[1])}`);
    const known = (r) => { const [method, p] = r.split(' '); if (p.startsWith('/agent/')) return method === 'POST' && TOOLS.some(t => t.name === p.slice(7)); return Object.keys(openapi.paths).some(k => k.replace(/^\/api\/v1/, '').replace(/\{\w+\}/g, '{id}') === p && openapi.paths[k][method.toLowerCase()]); };
    check(`S23N nodo: las ${used.size} rutas que usa existen en OpenAPI`, () => { const lost = [...used].filter(r => !known(r)); return used.size >= 50 && (!lost.length || (console.log('    no existen:', lost, [...used].length), false)); });

    /* ── 2. Las plantillas: archivos ── */
    const { N8N_TEMPLATES, templateFile, flowOf } = await import('../../frontend/src/pages/dev/templates.js');
    check('S23N plantillas: seis, las mismas en la pantalla y en la carpeta de cada idioma', () => N8N_TEMPLATES.length === 6 && same(N8N_TEMPLATES.map(t => path.basename(t.file)).sort(), FILES)
      && LANGS.every(l => N8N_TEMPLATES.every(t => fs.existsSync(path.join(TPL, '../..', templateFile(t, l))))) && LANGS.slice(1).every(l => same(fs.readdirSync(path.join(TPL, l)).sort(), FILES)));
    /** El código sin textos ni comentarios: tiene que ser el mismo en todos los idiomas. */
    const bare = (code) => code.replace(/\/\*\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '').replace(/'(?:[^'\\\n]|\\.)*'|`[^`]*`|"[^"\n]*"/g, 'T').replace(/\s+/g, ' ');
    const HEADINGS = 'facturas-gmail-sheets'; // las columnas de su hoja se traducen: su código no es igual
    const shape = (wf, f) => wf.nodes.map(x => [x.id, x.type, x.typeVersion, x.position, x.onError || '', !!x.notes, wf.connections[x.name]?.main?.map(o => o.map(y => wf.nodes.findIndex(z => z.name === y.node))) || null, f === HEADINGS ? 0 : bare(x.parameters.jsCode || '')]);
    for (const f of FILES.map(x => x.replace('.json', ''))) {
      const all = LANGS.map(l => tpl(f, l));
      check(`S23N ${f}: conexiones a nodos que existen, y todos conectados`, () => all.every(wf => { const names = wf.nodes.map(x => x.name), to = Object.values(wf.connections).flatMap(c => c.main.flat().map(x => x.node)); return new Set(names).size === names.length && [...Object.keys(wf.connections), ...to].every(x => names.includes(x)) && names.every(x => wf.connections[x] || to.includes(x)); }));
      check(`S23N ${f}: sin credenciales, identificadores ni direcciones de nadie`, () => all.every(wf => { const t = JSON.stringify(wf); return !/"credentials"|"webhookId"|"instanceId"|nk_(live|test)_\w|[\w.]+@[\w-]+\.\w/.test(t) && wf.nodes.every(x => !x.parameters.chatId && !x.parameters.documentId?.value && !x.parameters.sendTo) && [...t.matchAll(/https?:\/\/[^\s"'\\{?]+/g)].every(m => m[0].startsWith('https://nokfi.app/')); }));
      check(`S23N ${f}: los seis idiomas con la misma estructura y el mismo código, y con nombre propio`, () => all.every(wf => same(shape(wf, f), shape(all[0], f))) && new Set(all.map(wf => wf.name)).size === 6);
      check(`S23N ${f}: la pantalla dibuja todos sus nodos`, () => all.every(wf => { const s = flowOf(wf); return same([...s.main, ...s.other.flatMap(o => o.to)].sort(), wf.nodes.map(x => x.name).sort()); }));
    }
    check('S23N pantalla: un flujo recto no tiene otras salidas; los que se bifurcan, sí', () => { const o = (f) => flowOf(tpl(f)).other.map(x => x.to.length); return same([o('facturas-gmail-sheets'), o('avisos-telegram'), o('facturas-proveedores-libro'), o('venta-online-factura')], [[], [], [1], [2]]); });

    /* ── 3. Facturas de proveedores ── */
    const xml = (number, total = '121.00') => ({ fileName: `${number}.xml`, mimeType: 'application/xml', buffer: Buffer.from(ubl.replace('PS-2026-0042', number).replaceAll('>121.00<', `>${total}<`)) });
    const jpg = { fileName: 'menu.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2Q==', 'base64') };
    const mail = (...files) => [{ json: { subject: 'Factura' }, binary: Object.fromEntries(files.map((x, k) => [`attachment_${k}`, x])) }];
    const SUP = 'facturas-proveedores-libro';
    {
      const a = account(); level(a, 3); ai = { invoices: [{ file_name: 'menu.jpg', is_invoice: false }] };
      const wf = tpl(SUP), RESULT = at(wf, 7), REVIEW = at(wf, 8);
      const fake = { fileName: 'falso.pdf', mimeType: 'application/pdf', buffer: Buffer.from('esto no es un PDF') }, doc = { fileName: 'notas.docx', mimeType: 'application/msword', buffer: Buffer.from('x') };
      const r = await flow(wf, a, mail(xml('A-1'), xml('A-2'), xml('A-3', '150.00'), jpg, fake, doc)), rows = r.ran[RESULT] || [], left = r.ran[REVIEW] || [];
      const docs = await Promise.all(F.allEntries(a.id).map(async e => { const d = await global.fetch(`${base}/api/v1/ledger/${e.id}/document`, { headers: { Authorization: `Bearer ${a.key}` } }); return d.status === 200 && (await d.text()).includes(e.invoice_number); }));
      check('S23N proveedores: las buenas quedan en el libro, con su documento y pendientes de pagar', () => !r.error && same(rows.map(x => [x.json.number, x.json.status]), [['A-1', 'Apuntada'], ['A-2', 'Apuntada']])
        && same(F.allEntries(a.id).map(e => [e.invoice_number, e.total, !!e.paid]).sort(), [['A-1', 121, false], ['A-2', 121, false]]) && same(docs, [true, true]));
      check('S23N proveedores: la que no cuadra, la que no es factura y el archivo que no vale salen aparte, con su motivo', () => same(left.map(x => x.json.file_name).sort(), ['A-3.xml', 'falso.pdf', 'menu.jpg']) && left.every(x => x.json.reason || x.json.error)
        && left.find(x => x.json.file_name === 'A-3.xml').json.reason === 'El total no cuadra' && left.find(x => x.json.file_name === 'menu.jpg').json.reason === 'No es una factura');
      check('S23N proveedores: una sola petición al libro por correo', () => r.requests.filter(x => x.path === '/ledger').length === 1);
      const again = await flow(wf, a, mail(xml('A-1')));
      check('S23N proveedores: la repetida no se apunta dos veces', () => again.ran[RESULT][0].json.status === 'Ya estaba en el libro' && F.allEntries(a.id).length === 2);
      const nothing = await flow(wf, a, [{ json: { subject: 'Hola' } }]);
      check('S23N proveedores: un correo sin facturas no pide nada', () => !nothing.error && nothing.requests.length === 0);
    }
    await Promise.all(LANGS.map(async (l) => {
      const a = account(), wf = tpl(SUP, l), r = await flow(wf, a, mail(xml('P-1'), xml('P-2'))), rows = r.ran[at(wf, 7)] || [], asked = pending(a).length;
      await decide(a);
      check(`S23N proveedores (${l}): si hace falta permiso, uno por correo, el flujo acaba bien y al decir que sí quedan apuntadas`, () => !r.error && asked === 1 && rows.length === 2 && rows.every(x => /\/app\/permiso\?id=\d+$/.test(x.json.approve_url)) && F.allEntries(a.id).length === 2);
    }));
    {
      const wf = tpl(SUP), r = await runFlow(wf, { key: 'nk_live_mala', base, input: mail(xml('X-1')) });
      check('S23N proveedores: con la clave mal puesta, el archivo no se pierde y dice por qué', () => r.ran[at(wf, 8)]?.[0].json.file_name === 'X-1.xml' && !!r.ran[at(wf, 8)][0].json.error);
    }

    /* ── 4. Venta en la tienda ── */
    /** Un pedido como los que manda WooCommerce, con precios con IVA: `gross`, lo que se paga por la línea. */
    const order = ({ number = 1001, items = [], shipping, fee, total, nif, currency = 'EUR', ...more } = {}) => {
      const rates = [...new Set([...items, shipping, fee].filter(Boolean).map(x => x.rate ?? 21))];
      const l = (x, extra) => { const rate = x.rate ?? 21, tax = Math.round(x.gross * rate / (100 + rate) * 100) / 100; return { ...extra, total: (x.gross - tax).toFixed(2), total_tax: tax.toFixed(2), taxes: rates.map(r => ({ id: r + 1, total: r === rate ? String(tax) : '' })) }; };
      const sum = [...items, shipping, fee].filter(Boolean).reduce((s, x) => s + x.gross, 0);
      return { json: { id: number, number: String(number), status: 'processing', currency, total: (total ?? sum).toFixed(2), date_paid: '2026-12-24T10:00:00', payment_method: 'stripe',
        billing: { first_name: 'Ana', last_name: 'García', company: '', address_1: 'Calle Mayor 3', address_2: '', city: 'Toledo', state: 'TO', postcode: '45001', country: 'ES', email: 'ana@example.com' },
        meta_data: nif ? [{ id: 1, key: '_billing_nif', value: nif }] : [], refunds: [], tax_lines: rates.map(r => ({ rate_id: r + 1, rate_percent: r, label: 'IVA' })),
        line_items: items.map((x, k) => l(x, { id: k, name: x.name || `Producto ${k + 1}`, quantity: x.quantity ?? 1 })), shipping_lines: shipping ? [l(shipping, { method_title: 'Mensajería' })] : [], fee_lines: fee ? [l(fee, { name: 'Contra reembolso' })] : [], ...more } };
    };
    const SALE = 'venta-online-factura', wfSale = tpl(SALE), shop = account(); level(shop, 3);
    // El dueño dice que sí mientras el flujo espera: así acaba siempre, y se cuenta cuántas veces ha hecho falta.
    let waits = 0;
    const sell = (o, a = shop, wf = wfSale) => flow(wf, a, [o], { onWait: async () => { waits++; await decide(a); } });
    const last = (a = shop) => invoices(a).at(-1);
    {
      const r = await sell(order({ items: [{ gross: 59.97, quantity: 3, name: 'Taza' }] })), i = last();
      check('S23N venta: 3 × 19,99 € → factura de 59,97 €, con tres unidades, cobrada', () => !r.error && i?.total === 59.97 && i.lines.length === 1 && i.lines[0].quantity === 3 && i.lines[0].unit_price === 16.52 && i.paid === true && !i.due_date);
      check('S23N venta: sin NIF y hasta 400 €, simplificada; enviada a quien compró', () => i.kind === 'F2' && mails.at(-1).to[0] === 'ana@example.com');
      const before = invoices(shop).length, twice = await sell(order({ items: [{ gross: 59.97, quantity: 3, name: 'Taza' }], status: 'completed' }));
      check('S23N venta: el mismo pedido otra vez, la misma factura y sin error', () => !twice.error && invoices(shop).length === before && twice.requests[0].answer.id === i.id);
      check('S23N venta: la clave de no repetir lleva la tienda y el pedido', () => r.requests[0].headers['Idempotency-Key'] === 'mi-tienda-1001');
    }
    {
      const r = await sell(order({ number: 1002, items: [{ gross: 35.96, quantity: 2 }, { gross: 8.05, rate: 10, quantity: 7 }], shipping: { gross: 4.95 }, fee: { gross: 1.5 } })), i = last();
      check('S23N venta: envío, descuento, recargo y dos tipos de IVA → el total exacto', () => !r.error && i.total === 50.46 && same(i.taxes.map(x => x.vat_rate), [21, 10]) && i.lines.length === 4 && i.lines.some(x => x.description === 'Envío (Mensajería)'));
    }
    {
      const r = await sell(order({ number: 1004, nif: '12345678Z', items: [{ gross: 1234.56, quantity: 7000, name: 'Tornillo' }] })), i = last();
      check('S23N venta: siete mil tornillos, con un precio que no cabe en cuatro decimales → el total exacto, en una línea', () => !r.error && i.total === 1234.56 && same(i.lines.map(x => [x.quantity, x.description]), [[1, '7000 × Tornillo']]));
    }
    {
      const r = await sell(order({ number: 1003, nif: '12345678Z', items: [{ gross: 605 }] })), i = last();
      check('S23N venta: con NIF, factura completa aunque pase de 400 €', () => !r.error && i.kind === 'F1' && i.total === 605 && i.customer.tax_id === '12345678Z');
    }
    {
      const before = invoices(shop).length, base21 = (g) => { const b = Math.round(g / 1.21); return [b - 1, b, b + 1].some(x => x + Math.round(M.r2(x / 100 * 0.21) * 100) === g); };
      const none = Array.from({ length: 200 }, (_, k) => 1000 + k).find(g => !base21(g)) / 100;
      const stops = async (name, o, why) => { const r = await sell(order({ number: 1100 + ++n, ...o })); check(`S23N venta: ${name} → para antes de emitir y lo dice`, () => why.test(r.error?.message || '') && /No se ha emitido nada/.test(r.error.message) && r.requests.length === 0); };
      await stops('sin NIF y más de 400 €', { items: [{ gross: 484 }] }, /NIF/);
      await stops('un cobro que no es la suma de las líneas', { items: [{ gross: 121 }], total: 100 }, /no coincide/);
      await stops('otra moneda', { items: [{ gross: 121 }], currency: 'USD' }, /euros/);
      await stops('un IVA que no es de España', { items: [{ gross: 120, rate: 20 }] }, /4, 10 o 21/);
      await stops('un producto sin IVA', { items: [{ gross: 121 }, { gross: 10, rate: 0 }] }, /4, 10 o 21/);
      for (const [name, o] of [['sin pagar', { date_paid: null }], ['pagado a mano, pendiente', { status: 'on-hold' }], ['devuelto', { status: 'refunded' }], ['con una devolución', { refunds: [{ id: 1, total: '-5.00' }] }], ['cancelado', { status: 'cancelled' }]]) {
        const r = await sell(order({ number: 1200 + ++n, items: [{ gross: 121 }], ...o }));
        check(`S23N venta: pedido ${name} → nada`, () => !r.error && r.requests.length === 0);
      }
      check('S23N venta: nada de lo anterior ha emitido una factura', () => invoices(shop).length === before);
      const r = await sell(order({ number: 1300, nif: '12345678Z', items: [{ gross: none, name: 'Taza' }] })), i = last();
      check('S23N venta: un total que no sale con el IVA redondeado → la factura de justo lo que se pagó, enviada y cobrada', () => !r.error && i.total === none && i.paid === true && i.vat_amount !== M.r2(i.base * 0.21));
    }
    {
      // Mil pedidos inventados, siempre los mismos: o el total de Nokfi es lo que se pagó, o no se emite.
      let seed = 7; const rnd = (k) => { seed = (seed * 48271) % 2147483647; return seed % k; };
      let exact = 0, cent = 0; const wrong = [];
      const code = wfSale.nodes[1], one = { nodes: [wfSale.nodes[0], code], connections: { [wfSale.nodes[0].name]: { main: [[{ node: code.name }]] } } };
      for (let k = 0; k < 1000; k++) {
        const items = Array.from({ length: 1 + rnd(4) }, () => ({ gross: (50 + rnd(9000)) / 100, quantity: 1 + rnd(9), rate: [21, 21, 10, 4][rnd(4)] }));
        const o = order({ number: k, items, shipping: rnd(2) ? { gross: (300 + rnd(500)) / 100 } : undefined, nif: '12345678Z' });
        const r = await flow(one, shop, [o]), made = r.ran[code.name]?.[0]?.json.invoice;
        const L = made && M.normalizeLines(made.lines, { surcharge: false }), t = L?.lines && M.computeTotals(L.lines, 0, { asked: made.taxes });
        if (t?.total !== Number(o.json.total)) { wrong.push([k, t, o.json.total, r.error?.message]); continue; }
        exact++; if (M.adjustedTaxes(t)) cent++;
      }
      check(`S23N venta: mil pedidos al azar → los mil con el total exacto (${cent}, con un céntimo de ajuste en el IVA)`, () => (!wrong.length || (console.log('   ', wrong.slice(0, 5)), false)) && exact === 1000 && cent > 50);
    }
    /* ── 4 bis. La cuota de IVA que manda quien ya cobró ── */
    {
      const a = account(); level(a, 3); let k = 0; const C = { name: 'Garaje Sur SL', tax_id: 'A58818501', address: 'Calle Dos 2', postal_code: '28002', city: 'Madrid', province: 'Madrid' };
      const post = (body, path = '/invoices') => call('POST', `/api/v1${path}`, { auth: a.key, headers: { 'Idempotency-Key': `cuota-${++k}` }, body });
      const line = (unit_price, vat_rate = 21, quantity = 1) => ({ description: 'Taza', quantity, unit_price, vat_rate });
      const base = 8.29, own = M.r2(base * 0.21), up = M.r2(own + 0.01);
      const one = (await post({ customer: C, lines: [line(base)], taxes: [{ vat_rate: 21, vat_amount: up }] })).data;
      check('S23N cuota: la que manda quien cobró, a un céntimo de la calculada, es la de la factura', () => one.vat_amount === up && one.total === M.r2(base + up) && one.taxes[0].vat_amount === up);
      const entry = (await call('GET', '/api/v1/ledger?q=' + one.number, { auth: a.key })).data.entries[0];
      check('S23N cuota: el libro lleva la misma', () => entry.vat_amount === up && entry.total === one.total);
      const files = await Promise.all(['ubl', 'facturae', 'cii'].map(async f => (await call('GET', `/api/v1/invoices/${one.id}/xml?format=${f}`, { auth: a.key })))), text = (f) => (typeof f.data === 'string' ? f.data : JSON.stringify(f.data));
      check('S23N cuota: los tres formatos electrónicos llevan esa cuota y ese total', () => files.every(f => f.status === 200 && text(f).includes(up.toFixed(2)) && text(f).includes(one.total.toFixed(2))) || (console.log('   ', files.map(f => [f.status, text(f).slice(0, 200)])), false));
      const vf = getDB().prepare('SELECT * FROM verifactu_records WHERE invoice_id = ?').get(one.id);
      check('S23N cuota: y el registro de VERI*FACTU', () => JSON.stringify(vf).includes(up.toFixed(2)) && JSON.stringify(vf).includes(one.total.toFixed(2)));
      const bad = await Promise.all([[{ vat_rate: 21, vat_amount: M.r2(own + 0.02) }], [{ vat_rate: 10, vat_amount: 1 }], [{ vat_rate: 21, vat_amount: up }, { vat_rate: 21, vat_amount: up }], [{ vat_rate: 21, vat_amount: up + 0.001 }], [{ vat_rate: 21, vat_amount: String(up) }], [null], 'x', { vat_rate: 21 }].map(taxes => post({ customer: C, lines: [line(base)], taxes })));
      check('S23N cuota: a más de un céntimo, de un tipo que no está, repetida, con milésimas o mal escrita → 400', () => bad.every(r => r.status === 400 && r.data.field === 'taxes' && /céntimo/.test(r.data.message)) || (console.log('   ', bad.map(r => [r.status, r.data])), false));
      const zero = await post({ customer: C, exemption: 'E1', lines: [line(10, 0)], taxes: [{ vat_rate: 0, vat_amount: 0.01 }] });
      check('S23N cuota: y sin preguntar antes al dueño', () => pending(a).length === 0);
      check('S23N cuota: a una línea al 0 % no se le puede poner IVA', () => zero.status === 400 && zero.data.field === 'taxes');
      const two = (await post({ customer: C, lines: [line(base), line(5, 10)], taxes: [{ vat_rate: 21, vat_amount: up }] })).data;
      check('S23N cuota: el tipo que no se manda se calcula', () => two.taxes.find(t => t.vat_rate === 10).vat_amount === 0.5 && two.total === M.r2(base + up + 5.5));
      const undo = (await post({ rectification_reason: 'Devolución', lines: [line(base, 21, -1)] }, `/invoices/${one.id}/rectify`)).data;
      check('S23N cuota: al rectificarla entera se devuelve lo mismo, al céntimo', () => undo.total === -one.total && undo.vat_amount === -up || (console.log('   ', undo), false));
      const partial = (await post({ rectification_reason: 'Parte', lines: [line(1, 21, -1)] }, `/invoices/${two.id}/rectify`)).data;
      check('S23N cuota: y rectificar una parte se calcula como siempre', () => partial.vat_amount === -0.21);
      const rec = await call('POST', '/api/invoicing/recurring', { auth: a.web, body: { from_invoice_id: two.id, every_months: 1, next_date: '2027-06-01' } });
      const plan = require('../services/invoicing').issue({ license: { id: a.id }, dry: true, body: { ...rec.data.body, customer: C } });
      check('S23N cuota: si se repite cada mes, sale por el mismo total', () => rec.status === 201 && plan.invoice?.total === two.total || (console.log('   ', rec.data, plan), false));
      level(a, 2); const ask = await post({ customer: C, lines: [line(base)], taxes: [{ vat_rate: 21, vat_amount: up }] });
      const ap = A.getApproval(a.id, ask.data.approval_id);
      check('S23N cuota: el permiso enseña el total de verdad', () => ap.amount === one.total && ap.summary.total_with_vat === one.total);
    }
    {
      // Dos personas que se llaman igual, sin NIF: cada factura, a su email.
      const a = account(); level(a, 3); const who = async (number, email) => { const o = order({ number, items: [{ gross: 121 }] }); o.json.billing.email = email; await sell(o, a); return mails.at(-1).to[0]; };
      const to = [await who(1, 'ana1@example.com'), await who(2, 'ana2@example.com')];
      check('S23N venta: dos clientes con el mismo nombre no se mezclan: cada factura llega a quien compró', () => same(to, ['ana1@example.com', 'ana2@example.com']));
    }
    {
      // Con la clave en «actúa solo»: pregunta la primera vez que escribe a un cliente con NIF; después, no.
      const a = account(); level(a, 3); waits = 0; const o = (number) => order({ number, nif: '12345678Z', items: [{ gross: 121 }] });
      await sell(o(1), a); const first = waits, second = await sell(o(2), a);
      check('S23N venta: con la clave en «actúa solo», pide permiso la primera vez a cada cliente y luego ya no', () => first === 1 && waits === 1 && !second.error && invoices(a).length === 2 && invoices(a).every(i => i.paid));
      const no = account(), r = await flow(wfSale, no, [o(3)], { onWait: () => decide(no, false) });
      check('S23N venta: si el dueño dice que no, no hay factura y el flujo lo dice', () => /rechazado/.test(r.error?.message || '') && invoices(no).length === 0);
    }
    await Promise.all(LANGS.map(async (l) => {
      const a = account(), wf = tpl(SALE, l), r = await sell(order({ items: [{ gross: 59.97, quantity: 3 }], shipping: { gross: 4.95 } }), a, wf), i = last(a);
      const bad = await sell(order({ number: 5, items: [{ gross: 484 }] }), a, wf);
      check(`S23N venta (${l}): sin configurar la clave pide permiso, espera y termina emitida, enviada y cobrada, en su idioma`, () => !r.error && i?.total === 64.92 && i.paid && i.lang === l && r.requests.filter(x => x.path === '/invoices').length === 2 && /NIF|tax ID/.test(bad.error?.message || '') && !/undefined|\{total\}/.test(bad.error.message));
    }));

    /* ── 5. Avisos por Telegram ── */
    const TG = 'avisos-telegram', { default: es } = await import('../../frontend/src/i18n/es.js');
    await Promise.all(LANGS.map(async (l) => {
      const a = account(), wf = tpl(TG, l), memory = {}, sent = []; let down = false;
      const go = () => flow(wf, a, [{ json: {} }], { memory, stubs: { scheduleTrigger: (x) => x, telegram: (items, nd, val) => { if (down) throw new Error('Telegram caído'); return items.map((it, i) => { sent.push(val(nd.parameters.text, i)); return { json: { ok: true } }; }); } } });
      const add = (name) => call('POST', '/api/v1/customers', { auth: a.key, body: { name } });
      await add('Viejo'); await new Promise(r => setTimeout(r, 5));
      const r1 = await go(), first = sent.length;
      await add('A & B <SL>'); const r2 = await go(), second = sent.splice(0), r3 = await go(), third = sent.length;
      await add('Uno'); down = true; const r4 = await go(); down = false; await go(); const after = sent.splice(0);
      const texts = JSON.parse(`{${/const TEXTS = \{([\s\S]*?)\n\};/.exec(wf.nodes[3].parameters.jsCode)[1].replace(/^ {2}'([\w.]+)': '(.*?)'(,?)$/gm, (_, k, v, c) => `${JSON.stringify(k)}: ${JSON.stringify(v.replace(/\\'/g, "'"))}${c}`)}}`);
      check(`S23N Telegram (${l}): la primera vez no manda lo viejo; después, solo lo nuevo, y sin novedades nada`, () => !r1.error && !r2.error && !r3.error && first === 0 && second.length === 1 && third === 0);
      check(`S23N Telegram (${l}): el mensaje dice qué, de quién y quién lo hizo, sin romper el formato`, () => second[0].startsWith(`<b>${texts['customer.created']}</b>\nA &amp; B &lt;SL&gt;\n`) && second[0].includes('n8n'));
      check(`S23N Telegram (${l}): si Telegram falla, no se pierde: sale la próxima vez`, () => !!r4.error && after.length === 1 && after[0].includes('Uno'));
      check(`S23N Telegram (${l}): un texto para cada aviso`, () => same(Object.keys(texts).sort(), [...W.EVENT_TYPES].sort()) && Object.values(texts).every(Boolean));
    }));
    {
      const a = account(), wf = tpl(TG), sent = [], memory = {}, stubs = { scheduleTrigger: (x) => x, telegram: (items, nd, val) => items.map((it, i) => { sent.push(val(nd.parameters.text, i)); return { json: {} }; }) };
      await flow(wf, a, [{ json: {} }], { memory, stubs }); level(a, 3);
      const eur = (v) => v.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
      const inv = (await call('POST', '/api/v1/invoices', { auth: a.key, headers: { 'Idempotency-Key': 'tg-1' }, body: { customer: { name: 'Garaje Sur SL', tax_id: 'A58818501' }, lines: [{ description: 'x', unit_price: 100 }] } })).data;
      await call('POST', '/api/v1/ledger', { auth: a.key, body: { entries: Array.from({ length: 7 }, (_, k) => ({ type: 'expense', party_name: `P${k}`, invoice_number: `N${k}`, invoice_date: '2026-10-02', base: 100, vat_rate: 21, vat_amount: 21, total: 121 })) } });
      level(a, 2); await call('POST', '/api/v1/ledger', { auth: a.key, body: { entries: [{ type: 'expense', party_name: 'Z', invoice_date: '2026-10-03', base: 1, vat_rate: 0, vat_amount: 0, total: 1 }] } });
      const r = await flow(wf, a, [{ json: {} }], { memory, stubs });
      check('S23N Telegram: factura con número, cliente e importe', () => !r.error && sent.some(x => x.startsWith(`<b>${es.dev.ev_invoice_issued}</b>\n${inv.number} · Garaje Sur SL · ${eur(121)}`)));
      check('S23N Telegram: siete apuntes, un mensaje, con los que faltan', () => sent.filter(x => /P0/.test(x)).length === 1 && / y 2 más/.test(sent.find(x => /P0/.test(x))));
      check('S23N Telegram: el permiso que te piden, con su enlace', () => sent.some(x => /https:\/\/nokfi\.app\/app\/permiso\?id=\d+/.test(x)));
      const big = Array.from({ length: 55 }, (_, k) => k); sent.length = 0;
      for (const k of big) await call('POST', '/api/v1/customers', { auth: a.key, body: { name: `D${k}` } });
      await flow(wf, a, [{ json: {} }], { memory, stubs }); const one = sent.length; await flow(wf, a, [{ json: {} }], { memory, stubs });
      const names = sent.map(x => /\n(D\d+)/.exec(x)?.[1]).filter(Boolean);
      check('S23N Telegram: con más de 50 novedades, el resto sale en la siguiente vuelta, sin repetir ni perder', () => one === 50 && names.length === 55 && new Set(names).size === 55);
    }

    /* ── 6. Las tres de antes, que también se ejecutan ── */
    {
      const a = account(), pdf = xml('G-1'); ai = { invoices: [{ file_name: 'a.jpg', is_invoice: true, issuer_name: 'Sol SL', issuer_nif: 'B12345674', invoice_number: 'S-1', invoice_date: '2026-09-14', base: 100, vat_rate: 21, vat_amount: 21, irpf_amount: 0, total: 121 }] };
      const photo = { ...jpg, fileName: 'a.jpg' }, pass = (items) => items;
      const g = await flow(tpl('facturas-gmail-sheets'), a, mail(photo, pdf), { stubs: { googleSheets: pass } }), rows = Object.values(g.ran).at(-1);
      check('S23N Gmail a Sheets: una fila por factura', () => !g.error && rows.length === 1 && rows[0].json.numero === 'S-1' && rows[0].json.cuadra === 'sí');
      const d = await flow(tpl('carpeta-drive-resumen-mensual'), a, [{ json: {} }], { stubs: { scheduleTrigger: pass, googleDrive: (items, nd) => (nd.parameters.operation === 'download' ? items.map(() => ({ json: {}, binary: { data: photo } })) : [{ json: { id: '1' } }]), gmail: (items, nd, val) => items.map((_, i) => ({ json: { text: val(nd.parameters.message, i) } })) } });
      check('S23N Drive a email: los totales del mes', () => !d.error && /121,00/.test(Object.values(d.ran).at(-1)[0].json.text));
      ai = { summary: 'Vas bien', priorities: [{ title: 'Cobra', detail: 'a Sol', severity: 'low' }], action_plan: [{ title: 'z' }] };
      const w = await flow(tpl('informe-semanal-caja-telegram'), a, [{ json: {} }], { stubs: { scheduleTrigger: pass, googleSheets: () => [{ json: { fecha: '2026-10-01', entrada: 10 } }], telegram: (items, nd, val) => items.map((_, i) => ({ json: { text: val(nd.parameters.text, i) } })) } });
      check('S23N informe semanal: el resumen y las prioridades', () => !w.error && /Vas bien/.test(Object.values(w.ran).at(-1)[0].json.text) && /Cobra/.test(Object.values(w.ran).at(-1)[0].json.text));
    }
  } finally {
    global.fetch = saved.fetch;
    for (const [k, v] of Object.entries(saved.env)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
};
