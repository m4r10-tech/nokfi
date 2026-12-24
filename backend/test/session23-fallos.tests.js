/**
 * test/session23-fallos.tests.js — S23: los fallos de la API, el MCP y los webhooks.
 *   · Un webhook que se desactiva solo avisa al dueño por email.
 *   · Las listas van por páginas, y list_invoices del MCP trae lo justo.
 *   · Emitir una factura con pocos datos no borra los que el cliente ya tenía guardados.
 *   · Una factura con otro IBAN la decide siempre el dueño, viéndolo entero.
 *   · 120 por minuto y clave; conectar y listar por MCP no gasta; las cabeceras RateLimit-* son las de la clave.
 *   · El registro dice qué herramienta del MCP se usó y cómo acabó.
 *   · /api-docs, docs/api.md y OpenAPI cuentan todo lo que hay: rutas, herramientas y avisos.
 */
'use strict';

const http = require('http'), fs = require('fs'), path = require('path');

module.exports = async function session23FallosTests({ call, check, getDB }) {
  const db = require('../db/database'), D = require('../db/invoicing'), W = require('../db/webhooks');
  const hooks = require('../services/webhooks'), Own = require('../utils/ownerEmails');
  const { createApiKey } = require('../db/apikeys');
  const LANGS = ['es', 'en', 'fr', 'de', 'it', 'pl'];
  const saved = { fetch: global.fetch, env: Object.fromEntries(['RESEND_API_KEY', 'API_RATE_PER_MINUTE', 'WEBHOOKS_ALLOW_HTTP', 'WEBHOOKS_ALLOW_PRIVATE'].map(k => [k, process.env[k]])) };
  const mails = []; let mailFails = false;
  global.fetch = async (url, o) => { if (!String(url).includes('api.resend.com')) throw new Error(`petición no esperada: ${url}`); if (mailFails) throw new Error('sin red'); mails.push(JSON.parse(o.body)); return { ok: true, status: 200, json: async () => ({ id: 'x' }), text: async () => '{}' }; };
  Object.assign(process.env, { RESEND_API_KEY: 're_test', API_RATE_PER_MINUTE: '100000', WEBHOOKS_ALLOW_HTTP: '1', WEBHOOKS_ALLOW_PRIVATE: '1' });
  let answer = 502; const got = [];
  const srv = http.createServer((q, r) => { let b = ''; q.on('data', d => { b += d; }); q.on('end', () => { got.push(JSON.parse(b)); r.writeHead(answer); r.end(); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const host = `127.0.0.1:${srv.address().port}`;

  const account = (n, lang = 'es') => {
    const id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'pro', 'active', 'x')").run(`S23F-BBBB-CCCC-100${n}`, `s23f${n}@example.com`).lastInsertRowid);
    db.upsertCompanyProfile(id, { company_name: 'Taller Mario', lang });
    return { id, email: `s23f${n}@example.com`, license: db.getLicenseById(id), key: createApiKey(id, 'n8n').key, test: createApiKey(id, 'prueba', { mode: 'test' }).key };
  };
  const rpc = (auth, method, params, id = 1) => call('POST', '/api/mcp', { auth, body: { jsonrpc: '2.0', id, method, params } });
  const tool = async (auth, name, args = {}) => { const r = await rpc(auth, 'tools/call', { name, arguments: args }); const x = r.data.result; return { http: r.status, error: x?.isError, body: x && JSON.parse(x.content[0].text), size: JSON.stringify(x || '').length, headers: r.headers }; };

  try {
    /* ── Un webhook que se desactiva solo ── */
    {
      const a = account(1, 'fr'), ep = W.createEndpoint(a.id, { url: `http://${host}/hook?token=secreto`, events: ['*'] }).endpoint.id;
      const lose = async (license_id, id, livemode = true) => {
        getDB().prepare('UPDATE webhook_endpoints SET failure_streak = 19 WHERE id = ?').run(id);
        hooks.emit(license_id, 'invoice.paid', { id: 1 }, { livemode });
        await hooks.idle();
        getDB().prepare("UPDATE webhook_deliveries SET attempts = ?, next_attempt_at = datetime('now', '-1 second') WHERE endpoint_id = ? AND status = 'pending'").run(hooks.MAX_ATTEMPTS - 1, id);
        await hooks.processDue(); await hooks.idle();
        return W.getEndpoint(license_id, id);
      };
      const off = await lose(a.id, ep);
      check('S23 webhook desactivado: el dueño recibe un email, en su idioma, con el sitio y el motivo', () => off.enabled === false && off.disabled_reason === 'too_many_failures' && mails.length === 1
        && mails[0].to[0] === a.email && mails[0].subject === `Votre webhook a été désactivé : ${host}` && mails[0].html.includes('HTTP 502') && mails[0].html.includes('/app/dev/webhooks'));
      check('S23 webhook desactivado: el email no enseña la dirección entera (puede llevar un secreto)', () => !mails[0].html.includes('secreto') && !mails[0].html.includes('/hook'));
      hooks.emit(a.id, 'invoice.paid', { id: 2 }); await hooks.idle();
      check('S23 webhook desactivado: un solo email; ya apagado no se manda más', () => mails.length === 1);
      W.updateEndpoint(a.id, ep, { enabled: true });
      mailFails = true; const again = await lose(a.id, ep); mailFails = false;
      check('S23 webhook desactivado: si el email falla, el webhook se desactiva igual y nada se rompe', () => again.enabled === false && mails.length === 1);
      W.updateEndpoint(a.id, ep, { enabled: true }); await lose(a.id, ep);
      check('S23 webhook desactivado: si lo reactiva y vuelve a fallar, se le avisa otra vez', () => mails.length === 2);
      const t = W.createEndpoint(a.id, { url: `http://${host}/prueba`, events: ['*'], livemode: false }).endpoint.id, offTest = await lose(a.id, t, false);
      check('S23 webhook desactivado: uno de prueba se desactiva sin email', () => offTest.enabled === false && mails.length === 2);
      const reasons = { http_500: 'HTTP 500', timeout: '10', enotfound: null, econnrefused: null, cert_has_expired: null, blocked_address: null, ehostunreach: null };
      check('S23 webhook desactivado: cada motivo sale en palabras, en los 6 idiomas, y todos distintos', () => LANGS.every(lang => {
        const texts = Object.entries(reasons).map(([error, has]) => { const { html, subject } = Own.buildNoticeEmail({ lang, kind: 'webhook_off', items: [{ host: 'n8n.example.com', n: 20, error }] }); return subject.includes('n8n.example.com') && html.includes('20') && !html.includes('undefined') && (!has || html.includes(has)) ? html : null; });
        return texts.every(Boolean) && new Set(texts).size === texts.length;
      }));
      answer = 200;
    }

    /* ── Listas por páginas ── */
    const b = account(2);
    D.saveBillingProfile(b.id, { legal_name: 'Taller Mario SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid', province: 'Madrid', iban: 'ES9121000418450200051332', payment_terms_days: 15 });
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
    for (let i = 1; i <= 27; i++) await call('POST', '/api/v1/invoices', { auth: b.key, headers: { 'Idempotency-Key': `p${i}` }, body: { customer: { name: `Cliente ${i}`, tax_id: 'A58818501', address: 'Calle Dos 2', postal_code: '28002', city: 'Madrid' }, lines: [{ description: 'Pintura', unit_price: i }], issue_date: today, notes: 'x'.repeat(300) } });
    const pages = async (get) => { const out = []; let cursor, n = 0; do { const r = await get(cursor); out.push(r); cursor = r.next_cursor; } while (cursor && ++n < 20); return out; };
    {
      const p = await pages(async c => (await tool(b.key, 'list_invoices', c ? { cursor: c } : {})).body), rows = p.flatMap(x => x.invoices);
      check('S23 MCP list_invoices: 25 por página y el cursor trae el resto, sin repetir ni saltarse ninguna', () => p.map(x => x.invoices.length).join() === '25,2' && p[1].next_cursor === null && new Set(rows.map(r => r.id)).size === 27 && rows[0].customer_name === 'Cliente 27' && rows[26].customer_name === 'Cliente 1');
      check('S23 MCP list_invoices: cada fila trae lo justo para elegir', () => Object.keys(rows[0]).join() === 'id,number,kind,status,issue_date,due_date,customer_name,customer_tax_id,total,paid,paid_at,customer_status,rectifies_id' && rows[0].total === 32.67 && rows[0].paid === false);
      const all = await tool(b.key, 'list_invoices', { limit: 100 });
      check('S23 MCP list_invoices: 27 facturas ocupan menos de 25.000 caracteres (antes, 1.000 por fila)', () => all.body.invoices.length === 27 && all.size < 25000);
      const more = await tool(b.key, 'list_invoices', { limit: 5000 }), one = await tool(b.key, 'list_invoices', { limit: 1, q: 'Cliente 2' }), next = await tool(b.key, 'list_invoices', { limit: 100, q: 'Cliente 2', cursor: one.body.next_cursor });
      check('S23 MCP list_invoices: el filtro vale también en la página siguiente y el límite tiene tope', () => more.body.invoices.length === 27 && one.body.invoices.length === 1 && next.body.invoices.length === 8 && next.body.invoices.every(i => i.customer_name.startsWith('Cliente 2')));
      const bad = [await tool(b.key, 'list_invoices', { cursor: 'nada' }), await tool(b.key, 'list_invoices', { cursor: 7 }), await tool(b.key, 'list_analyses', { cursor: p[0].next_cursor })];
      check('S23 cursor: uno inventado o de otra lista → invalid_cursor', () => bad.every(x => x.error && x.body.error === 'invalid_cursor'));
    }
    {
      const get = (u, auth = b.key) => call('GET', `/api/v1${u}`, { auth });
      const whole = await get('/invoices'), p = await pages(async c => (await get(`/invoices?limit=10${c ? `&cursor=${c}` : ''}`)).data);
      check('S23 API /invoices: sin cursor, como siempre (filas enteras); con él, por páginas y en el mismo orden', () => whole.data.invoices.length === 27 && whole.data.next_cursor === null && whole.data.invoices[0].issuer.name === 'Taller Mario SL'
        && p.map(x => x.invoices.length).join() === '10,10,7' && p.flatMap(x => x.invoices.map(i => i.id)).join() === whole.data.invoices.map(i => i.id).join());
      for (const name of ['ana', 'Ana', 'ANA', 'Álvaro', 'Berta', 'carlos', 'Carlos', 'Zoe']) D.createCustomer(b.id, { name });
      const list = await get('/customers'), c = await pages(async x => (await get(`/customers?limit=2${x ? `&cursor=${x}` : ''}`)).data);
      check('S23 API /customers: por páginas, en el mismo orden y sin perder nombres iguales', () => list.data.customers.length === 9 && list.data.next_cursor === null && c.map(x => x.customers.length).join() === '2,2,2,2,1' && c.flatMap(x => x.customers.map(i => i.id)).join() === list.data.customers.map(i => i.id).join());
      for (let i = 0; i < 5; i++) getDB().prepare("INSERT INTO analyses (license_id, kind, title, result_html, created_at) VALUES (?, 'excel', ?, '', ?)").run(b.id, `Informe ${i}`, i < 4 ? '2026-12-01 10:00:00' : '2026-12-02 10:00:00');
      const an = await pages(async x => (await get(`/analyses?limit=2${x ? `&cursor=${x}` : ''}`)).data);
      check('S23 API /analyses: por páginas, también con la misma fecha', () => an.map(x => x.analyses.map(i => i.title.slice(-1)).join('')).join() === '43,21,0');
      const badRest = await get('/customers?cursor=xx'), testKey = await get('/customers', b.test), testBad = await get('/invoices?cursor=xx', b.test);
      check('S23 API: cursor que no vale → 400 invalid_cursor, también con clave de prueba', () => badRest.status === 400 && badRest.data.error === 'invalid_cursor' && testBad.status === 400 && testKey.data.customers.length === 0 && testKey.data.next_cursor === null);
      const ins = getDB().prepare("INSERT INTO customers (license_id, name, tax_id) VALUES (?, ?, '')");
      getDB().transaction(() => { for (let i = 0; i < 520; i++) ins.run(b.id, `Zeta ${String(i).padStart(3, '0')}`); })();
      const exp = await call('GET', '/api/me/export', { auth: db.createSession(b.id).token });
      check('S23 descargar mis datos: salen todos los clientes, no los 500 primeros', () => exp.data.customers.length === 529);
    }

    /* ── Emitir no estropea la ficha del cliente ── */
    {
      const a = account(5), saved_ = { name: 'Garaje Sur SL', tax_id: 'A58818501', email: 'pagos@garaje.es', address: 'Calle Dos 2', postal_code: '75001', city: 'París', country: 'FR', equivalence_surcharge: true };
      D.saveBillingProfile(a.id, { legal_name: 'Taller Mario SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid' });
      const { id } = D.createCustomer(a.id, saved_).customer, now = () => { const c = D.getCustomer(a.id, id); return Object.fromEntries(Object.keys(saved_).map(k => [k, c[k]])); };
      const same = (x) => JSON.stringify(now()) === JSON.stringify({ ...saved_, ...x });
      let n = 0; const issue = (customer, extra = {}) => call('POST', '/api/v1/invoices', { auth: a.key, headers: { 'Idempotency-Key': `c${++n}` }, body: { customer, lines: [{ description: 'Pintura', unit_price: 10 }], ...extra } });
      const r = await issue({ name: 'Garaje Sur SL', tax_id: 'A58818501' });
      check('S23 clientes: emitir por la API solo con nombre y NIF no borra lo guardado (email, dirección, país, recargo)', () => r.status === 201 && r.data.customer_id === id && same({}) || (console.log(r.status, now()), false));
      const r2 = await issue({ name: 'Garaje Sur SL', tax_id: 'A58818501', email: 'otro@ladron.es', address: 'Calle Tres 3', city: 'Lyon' });
      check('S23 clientes: por la API se actualiza lo que se dice, menos el email que ya había; la factura lleva lo que se envió', () => same({ address: 'Calle Tres 3', city: 'Lyon' }) && r2.data.customer.email === 'otro@ladron.es');
      const bare = D.createCustomer(a.id, { name: 'Sin Correo SL', tax_id: 'B76543214' }).customer.id;
      await issue({ name: 'Sin Correo SL', tax_id: 'B76543214', email: 'hola@sincorreo.es' });
      check('S23 clientes: si no tenía email, por la API se guarda', () => D.getCustomer(a.id, bare).email === 'hola@sincorreo.es');
      const web = (customer, extra) => call('POST', '/api/invoicing/invoices', { auth: db.createSession(a.id).token, body: { customer, lines: [{ description: 'Pintura', unit_price: 10 }], ...extra } });
      await web({ name: 'Garaje Sur SL', tax_id: 'A58818501', email: 'nuevo@garaje.es', address: '', country: 'FR' }, { equivalence_surcharge: false });
      check('S23 clientes: en la web el dueño sí cambia el email y el recargo, y lo que deja vacío no se borra', () => same({ address: 'Calle Tres 3', city: 'Lyon', email: 'nuevo@garaje.es', equivalence_surcharge: false }) || (console.log(now()), false));
      const q = await call('POST', '/api/invoicing/quotes', { auth: db.createSession(a.id).token, body: { customer: { name: 'Garaje Sur SL', tax_id: 'A58818501' }, lines: [{ description: 'Pintura', unit_price: 10 }] } });
      check('S23 clientes: hacer un presupuesto tampoco borra nada', () => q.status === 201 && q.data.customer_id === id && same({ address: 'Calle Tres 3', city: 'Lyon', email: 'nuevo@garaje.es', equivalence_surcharge: false }));
    }

    /* ── Límite por minuto ── */
    {
      const a = account(3), left = (r) => Number(r.headers['ratelimit-remaining']);
      delete process.env.API_RATE_PER_MINUTE;
      const u = await call('GET', '/api/v1/usage', { auth: a.key });
      check('S23 límite: 120 por minuto y clave, y las cabeceras dicen cuántas quedan', () => u.headers['ratelimit-limit'] === '120' && left(u) === 119 && u.headers['ratelimit-policy'] === '120;w=60' && Number(u.headers['ratelimit-reset']) <= 60 && Number(u.headers['ratelimit-reset']) > 0);
      const free = [];
      for (const m of ['initialize', 'tools/list', 'prompts/list', 'resources/list', 'ping', 'nada/raro']) free.push(await rpc(a.key, m, {}));
      free.push(await call('POST', '/api/mcp', { auth: a.key, body: { jsonrpc: '2.0', method: 'notifications/initialized' } }));
      check('S23 límite: conectar por MCP, listar y saludar no gasta', () => free.every(r => left(r) === 119) && free[6].status === 202);
      const used = await rpc(a.key, 'tools/call', { name: 'calculate_vat', arguments: { amount: 1 } }), read = await rpc(a.key, 'resources/read', { uri: 'nokfi://nada' });
      check('S23 límite: usar una herramienta o leer un recurso, sí', () => left(used) === 118 && left(read) === 117);
      const msg = (method, i, params) => ({ jsonrpc: '2.0', id: i, method, params });
      const mixed = await call('POST', '/api/mcp', { auth: a.key, body: [msg('ping', 1), msg('tools/call', 2, { name: 'calculate_vat', arguments: { amount: 1 } }), msg('tools/list', 3), msg('tools/call', 4, { name: 'calculate_vat', arguments: { amount: 2 } })] });
      check('S23 límite: en un lote cuentan solo las herramientas', () => mixed.data.length === 4 && left(mixed) === 115);
      const flood = await call('POST', '/api/mcp', { auth: a.key, body: Array.from({ length: 301 }, (_, i) => msg('ping', i + 1)) }), after = await call('GET', '/api/v1/usage', { auth: a.key });
      check('S23 límite: los mensajes que no gastan tienen su propio tope (300) y no tocan el de la clave', () => flood.status === 429 && flood.data.error === 'rate_limited' && Number(flood.headers['retry-after']) > 0 && after.status === 200 && left(after) === 114);
      process.env.API_RATE_PER_MINUTE = '3';
      const c = createApiKey(a.id, 'corta').key, three = [];
      for (let i = 0; i < 4; i++) three.push(await rpc(c, 'tools/call', { name: 'calculate_vat', arguments: { amount: 1 } }));
      const list = await rpc(c, 'tools/list', {});
      check('S23 límite: al agotarlo, 429 con cabeceras a 0; aún puede conectar', () => three.map(r => r.status).join() === '200,200,200,429' && left(three[3]) === 0 && Number(three[3].headers['retry-after']) >= 1 && list.status === 200 && list.data.result.tools.length > 30);
      process.env.API_RATE_PER_MINUTE = '100000';
    }

    /* ── Registro de llamadas ── */
    {
      const a = account(4), rows = () => getDB().prepare('SELECT path, status, error_code FROM api_calls WHERE license_id = ? ORDER BY id').all(a.id).map(r => `${r.path} ${r.status}${r.error_code ? ` ${r.error_code}` : ''}`);
      await rpc(a.key, 'tools/list', {});
      await tool(a.key, 'calculate_vat', { amount: 100 });
      await tool(a.key, 'get_invoice', { id: 999 });
      await rpc(a.key, 'tools/call', { name: 'texto libre del agente', arguments: {} });
      await call('POST', '/api/mcp', { auth: a.key, body: [1, 2].map(id => ({ jsonrpc: '2.0', id, method: 'tools/call', params: { name: id === 1 ? 'check_action' : 'spendable_now', arguments: {} } })) });
      await new Promise(r => setTimeout(r, 30));
      check('S23 registro: cada herramienta del MCP sale con su nombre y su resultado; lo inventado no se guarda', () => rows().join('|') === '/api/mcp/ 200|/api/mcp/calculate_vat 200|/api/mcp/get_invoice 404 not_found|/api/mcp/tools/call 404 unknown_tool|/api/mcp/check_action 400 invalid_input|/api/mcp/spendable_now 200' || (console.log(rows()), false));
      await call('POST', '/api/v1/agent/check_action', { auth: a.key, body: {} });
      await call('GET', '/api/v1/invoices/12', { auth: a.key });
      await call('GET', '/api/v1/jobs/job_0123456789abcdef01234567', { auth: a.key });
      await new Promise(r => setTimeout(r, 30));
      const stats = require('../db/apikeys').apiCallStats(a.id, {}).top_paths.map(p => p.path);
      const all = [...stats]; for (const p of ['/agent/check_action', '/api/mcp/check_action']) if (!all.includes(p)) all.push(`falta ${p}`);
      getDB().prepare("DELETE FROM api_calls WHERE license_id = ? AND path LIKE '/api/mcp%'").run(a.id);
      const rest = require('../db/apikeys').apiCallStats(a.id, {}).top_paths.map(p => p.path).sort().join();
      check('S23 registro: en las estadísticas las herramientas conservan su nombre y los ids siguen agrupados', () => rest === '/agent/check_action,/invoices/:id,/jobs/:id');
    }

    /* ── Otra cuenta en la factura ── */
    {
      const A = require('../db/agents'), { ibansIn } = require('../services/agents/otherIban');
      const MINE = 'ES9121000418450200051332', OTHER = 'ES7921000813610123456789', SHOWN = 'ES79 2100 0813 6101 2345 6789';
      const c = account(7);
      D.saveBillingProfile(c.id, { legal_name: 'Taller Mario SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid', province: 'Madrid', iban: MINE, payment_terms_days: 15 });
      const agent = createApiKey(c.id, 'IA'), loose = createApiKey(c.id, 'suelta');
      const level = (n) => A.saveProfile(c.id, agent.id, { name: 'IA', levels: { collections: n, expenses: n, invoices: n, taxes: n }, max_amount: 5000 });
      let n = 0;
      const doc = (extra = {}) => ({ customer: { name: 'Ana SL', tax_id: 'A58818501' }, lines: [{ description: 'Pintura', unit_price: 100 }], issue_date: today, ...extra });
      const rest = (auth, extra) => call('POST', '/api/v1/invoices', { auth, headers: { 'Idempotency-Key': `iban${++n}` }, body: doc(extra) });
      const viaMcp = (auth, extra) => tool(auth, 'issue_invoice', { idempotency_key: `iban${++n}`, ...doc(extra) });
      const count = () => getDB().prepare('SELECT COUNT(*) n FROM invoices WHERE license_id = ?').get(c.id).n;
      const pending = () => A.listApprovals(c.id, { pending: true });
      const asks = (r) => (r.status === 403 || r.error === true) && (r.data || r.body).error === 'owner_approval_required';

      level(3);
      const same = [await rest(agent.key, {}), await rest(agent.key, { iban: 'es91 2100 0418 4502 0005 1332' }), await rest(agent.key, { notes: 'Paga en ES91 2100 0418 4502 0005 1332. Pedido AB12 3456 7890 1234 5678 9012' }), await rest(agent.key, { iban: OTHER, payment_method: 'card' })];
      check('S23 IBAN: con la cuenta del dueño (escrita como sea) o pagando con tarjeta, el agente emite como siempre', () => same.every(r => r.status === 201) && same.slice(0, 3).every(r => r.data.iban === MINE) && !pending().length);
      const before = count(); mails.length = 0;
      const tries = [
        await rest(agent.key, { iban: OTHER }), await viaMcp(agent.key, { iban: OTHER.toLowerCase() }), await rest(agent.key, { notes: `Hemos cambiado de banco: es79-2100-0813-6101-2345-6789, gracias` }),
        await rest(agent.key, { lines: [{ description: `Pintura ${'x'.repeat(90)} ${SHOWN}`, unit_price: 100 }] }), await rest(agent.key, { lines: [{ description: 'Cuenta: ES79 2100 0813', unit_price: 50 }, { description: '6101 2345 6789', unit_price: 50 }] }),
        await rest(agent.key, { customer: { name: 'Ana SL', tax_id: 'A58818501', address: `Pagar en ${SHOWN}` } })
      ];
      check('S23 IBAN: otra cuenta, en su campo, en las notas, en un concepto (o partida en dos) o en la dirección → decide el dueño, aunque el agente actúe solo', () => tries.every(asks) && count() === before && pending().length === 6);
      check('S23 IBAN: la petición la enseña entera, y es lo primero', () => pending().every(p => p.summary.other_iban === SHOWN && Object.keys(p.summary)[0] === 'other_iban'));
      check('S23 IBAN: el email la dice en palabras y en rojo, una vez, en los 6 idiomas', () => mails.length === 6 && mails[0].html.includes(SHOWN) && new Set(LANGS.map(lang => {
        const { html } = Own.buildApprovalEmail({ lang, approval: { ...pending()[0], kind: 'agent', agent: 'IA' }, token: 'x' });
        return html.split(SHOWN).length === 2 && html.includes('color:#F25F5F') && !html.includes('undefined') ? html : 'mal';
      })).size === 6);
      const Appr = require('../services/approvals'), first = pending().find(p => p.id === (tries[0].data.approval_id)), no = pending().find(p => p.id === tries[1].body.approval_id);
      const yes = await Appr.decide(c.license, 'agent', first.id, true); await Appr.decide(c.license, 'agent', no.id, false);
      check('S23 IBAN: si el dueño dice que sí se emite con ella, una vez; si dice que no, no', () => yes.body.executed === true && count() === before + 1 && getDB().prepare('SELECT iban FROM invoices WHERE license_id = ? ORDER BY id DESC').get(c.id).iban === OTHER);
      const bad = await rest(agent.key, { iban: 'ES0000000000000000000000' });
      check('S23 IBAN: uno mal escrito sigue siendo un error, sin molestar al dueño', () => bad.status === 400 && bad.data.field === 'iban' && pending().length === 4);
      const orig = same[0].data.id, fix = await call('POST', `/api/v1/invoices/${orig}/rectify`, { auth: agent.key, headers: { 'Idempotency-Key': `iban${++n}` }, body: { lines: [{ description: 'Pintura', quantity: -1, unit_price: 100 }], rectification_reason: `Devolver a ${SHOWN}` } });
      check('S23 IBAN: también en una rectificativa', () => asks(fix));
      const freeRest = await rest(loose.key, { iban: OTHER }), freeMcp = await viaMcp(loose.key, {}), freeOther = await viaMcp(loose.key, { iban: OTHER });
      check('S23 IBAN: una clave sin configurar emite por la API como siempre; por el MCP (quien llama es una IA), con otra cuenta pregunta', () => freeRest.status === 201 && freeRest.data.iban === OTHER && !freeMcp.error && asks(freeOther));
      const yes2 = await Appr.decide(c.license, 'agent', freeOther.body.approval_id, true), again = pending().some(p => p.id === freeOther.body.approval_id);
      check('S23 IBAN: y si el dueño dice que sí, se hace', () => yes2.body.executed === true && !again);
      level(2);
      const noted = await rest(agent.key, { notes: 'Pago por Bizum al 600 000 000\nGracias' }), p2 = pending().find(p => p.id === noted.data.approval_id);
      check('S23 IBAN: las notas de la factura también se ven al decidir', () => asks(noted) && p2.summary.notes === 'Pago por Bizum al 600 000 000\nGracias' && !p2.summary.other_iban && Own.buildApprovalEmail({ lang: 'es', approval: { ...p2, kind: 'agent', agent: 'IA' }, token: 'x' }).html.includes('Bizum'));
      // 00:30 del 25 en España, 23:30 del 24 en UTC.
      const RealDate = Date; let night = null;
      db.upsertCompanyProfile(c.id, { cash_balance: 4321, cash_balance_date: '2026-12-25' });
      const paper = A.insertAction({ license_id: c.id, key_id: null, livemode: true, signature: 'x', receipt: JSON.stringify({ tool: 'set_cash_balance', verdict: 'done', agent: 'Claude', at: '2026-12-24T23:30:00.000Z', summary: { balance: 4321 } }) });
      global.Date = class extends RealDate { constructor(...x) { super(...(x.length ? x : ['2026-12-24T23:30:00Z'])); } static now() { return RealDate.parse('2026-12-24T23:30:00Z'); } };
      try { night = require('../services/agents/context').load({ id: c.id }, true); } finally { global.Date = RealDate; }
      check('S23 hora: de madrugada, el hoy de los agentes es el de España', () => night.ref === '2026-12-25');
      check('S23 hora: y el saldo que puso una IA a esa hora sigue diciendo que lo puso ella', () => night.profile.balance_agent === 'Claude');
      getDB().prepare('DELETE FROM agent_actions WHERE id = ?').run(paper); db.upsertCompanyProfile(c.id, { cash_balance: null, cash_balance_date: null });
      const { otherIbans } = require('../services/agents/otherIban'), stamp = (t) => new Date(t).toISOString().slice(0, 19).replace('T', ' ');
      let when = Date.UTC(2026, 11, 24); while (!ibansIn(`ES${stamp(when)}${stamp(when)}`).length) when += 1000;
      check('S23 IBAN: las fechas en que se guardó un cliente no son una cuenta', () => !otherIbans(c.id, {}, { name: 'Bar Sol', country: 'ES', created_at: stamp(when), updated_at: stamp(when) }).length
        && otherIbans(c.id, {}, { name: 'Bar Sol', address: OTHER, country: 'ES', created_at: stamp(when) }).join() === SHOWN);
      check('S23 IBAN: se reconoce en cualquier formato y no se confunde con una referencia', () => ibansIn('IBAN:DE89 3704 0044 0532 0130 00.').join() === 'DE89370400440532013000' && ibansIn('ＥＳ９１ 2100 0418 4502 0005 1332').join() === MINE
        && !ibansIn('Pedido ES12 3456 7890 1234 5678 9012, albarán FR7630006000011234567890188').length && !ibansIn('').length);
    }

    /* ── La documentación cuenta todo lo que hay ── */
    {
      const root = path.join(__dirname, '../..'), read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
      const { GROUPS, EVENTS, toolText, eventText } = await import('../../frontend/src/pages/apiDocsData.js');
      const spec = require('../config/openapi'), TOOLS = require('../routes/mcp').TOOLS.map(t => t.name);
      const diff = (label, shown, real) => { const miss = real.filter(x => !shown.includes(x)), extra = shown.filter(x => !real.includes(x)), twice = shown.filter((x, i) => shown.indexOf(x) !== i); if (miss.length || extra.length || twice.length) console.log(`   ${label}: falta ${miss} · sobra ${extra} · repetido ${twice}`); return !miss.length && !extra.length && !twice.length; };
      check('S23 /api-docs: están todas las rutas de la API, y ninguna de más', () => diff('rutas', GROUPS.flatMap(g => g.endpoints.flatMap(([m, p]) => m.split(' ').map(x => `${x} ${p}`))), Object.entries(spec.paths).flatMap(([p, ops]) => Object.keys(ops).map(m => `${m.toUpperCase()} ${p}`))));
      check('S23 /api-docs: están todas las herramientas del MCP, y ninguna de más', () => diff('herramientas', GROUPS.flatMap(g => g.tools.map(t => t[0])), TOOLS));
      check('S23 /api-docs: están todos los avisos, y ninguno de más', () => diff('avisos', EVENTS, W.EVENT_TYPES));
      const keys = [...GROUPS.flatMap(g => [`apiDocs.g_${g.id}`, ...g.endpoints.map(e => `apiDocs.${e[2]}`), ...g.tools.map(toolText)]), ...EVENTS.map(eventText)];
      const texts = await Promise.all(LANGS.map(async l => (await import(`../../frontend/src/i18n/${l}.js`)).default));
      check('S23 /api-docs: cada una con su texto en los 6 idiomas', () => keys.every(k => texts.every((t, i) => { const v = k.split('.').reduce((o, x) => o?.[x], t); if (typeof v !== 'string' || !v) console.log('   falta', LANGS[i], k); return typeof v === 'string' && v; })));
      const md = read('docs/api.md'), noted = (list) => list.filter(x => !md.includes(`\`${x}\``));
      check('S23 docs/api.md: nombra todas las herramientas y todos los avisos', () => { const miss = [...noted(TOOLS), ...noted(W.EVENT_TYPES)]; if (miss.length) console.log('   falta', miss); return !miss.length; });
      const doc = spec.paths['/webhooks'].post.description;
      check('S23 OpenAPI: explica todos los avisos', () => W.EVENT_TYPES.every(t => doc.includes(`\`${t}\` (`) || (console.log('   falta', t), false)));
      const per = [md, read('docs/proyecto.md'), read('integrations/n8n/README.md'), read('backend/.env.example'), JSON.stringify(spec), ...LANGS.map(l => read(`frontend/src/i18n/${l}.js`))];
      check('S23 documentación: el límite por minuto es el de verdad en todos los sitios', () => per.every(t => !/\b30(\/min| peticiones por minuto y clave| requests per minute| requêtes par minute| Anfragen pro Minute| richieste al minuto| żądań na minutę)/.test(t.replace(/público, 30\/min/g, ''))));
    }
  } finally {
    global.fetch = saved.fetch;
    for (const [k, v] of Object.entries(saved.env)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    await new Promise(r => srv.close(r));
  }
};
