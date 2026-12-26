/**
 * test/session23-chat.tests.js — S23, pieza 4: el permiso del dueño sin salir del chat y el MCP 2026-07-28.
 *   · Las versiones de antes responden lo mismo, byte a byte (fixtures/mcp-legacy.json, grabado antes del cambio).
 *   · `accept` del cliente no aprueba nada; ninguna respuesta a la IA sirve para aprobar sin la sesión del dueño.
 *   · Cada cosa se hace una vez y cada email sale una vez; las esperas no dejan nada colgando.
 */
'use strict';

const http = require('http'), path = require('path');
const { battery, raw, m, use } = require('./fixtures/mcp-legacy');

module.exports = async function session23ChatTests({ call, check, getDB }) {
  const db = require('../db/database'), A = require('../db/agents'), D = require('../db/invoicing'), W = require('../db/webhooks');
  const Appr = require('../services/approvals'), Modern = require('../services/mcp/modern'), Groups = require('../services/mcp/groups'), Sec = require('../services/agents/secret'), Extras = require('../services/agents/mcpExtras');
  const { TOOLS } = require('../routes/mcp'), { createApiKey, revokeApiKey } = require('../db/apikeys'), { APP_URL } = require('../utils/mailer'), hooks = require('../services/webhooks');
  const port = Number(process.env.PORT), now0 = Modern.clock.now, WAIT0 = { ...Appr.WAIT };
  const saved = { fetch: global.fetch, env: Object.fromEntries(['RESEND_API_KEY', 'API_RATE_PER_MINUTE'].map(k => [k, process.env[k]])) };
  const mails = [];
  global.fetch = async (url, o) => { if (!String(url).includes('api.resend.com')) throw new Error(`petición no esperada: ${url}`); mails.push(JSON.parse(o.body)); return { ok: true, status: 200, json: async () => ({ id: 'x' }), text: async () => '{}' }; };
  Object.assign(process.env, { RESEND_API_KEY: 're_test', API_RATE_PER_MINUTE: '100000' });

  const V = '2026-07-28', META = 'io.modelcontextprotocol/', IBAN = 'ES6000491500051234567892';
  const URLS = { elicitation: { url: {} } };
  const CLIENT = { name: 'Garaje Sur SL', tax_id: 'A58818501', address: 'Calle Dos 2', postal_code: '28002', city: 'Madrid', email: 'pagos@garaje.es' };
  const LINES = [{ description: 'Pintar', unit_price: 100, vat_rate: 21 }];
  const ok = (name, fn) => check(`S23C ${name}`, fn);
  const json = (x) => JSON.stringify(x);
  const same = (x, y) => json(x) === json(y) || (console.log('   ', json(x)?.slice(0, 700), '\n    ≠', json(y)?.slice(0, 700)), false);
  const pause = (ms) => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 4000) => { const end = Date.now() + ms; while (!fn() && Date.now() < end) await pause(10); return !!fn(); };

  let n = 0;
  const account = (lang = 'es') => {
    const email = `s23c${++n}@example.com`, id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'pro', 'active', 'x')").run(`S23C-BBBB-CCCC-${1000 + n}`, email).lastInsertRowid);
    db.upsertCompanyProfile(id, { company_name: 'Taller Mario', lang });
    D.saveBillingProfile(id, { legal_name: 'Taller Mario SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid', phone: '600000000', iban: IBAN });
    const k = createApiKey(id, 'n8n');
    A.saveProfile(id, k.id, { name: 'Claude', levels: { collections: 2, expenses: 2, invoices: 2, taxes: 2 }, max_amount: 50000 });
    return { id, email, key: k.key, key_id: k.id, web: db.createSession(id).token };
  };
  const decide = (a, id, approve = true) => call('POST', `/api/approvals/agent/${id}`, { auth: a.web, body: { approve } });
  const issued = async (a) => (await call('POST', '/api/invoicing/invoices', { auth: a.web, body: { customer: CLIENT, lines: LINES } })).data;
  const count = (sql, ...v) => getDB().prepare(sql).get(...v).c;
  const invoices = (a) => count('SELECT COUNT(*) c FROM invoices WHERE license_id = ?', a.id);
  const asks = (a) => count('SELECT COUNT(*) c FROM agent_approvals WHERE license_id = ?', a.id);
  const toOwner = (a) => mails.filter(x => json(x.to).includes(a.email)).length;
  const toClient = () => mails.filter(x => json(x.to).includes('pagos@garaje.es')).length;

  /** Cliente mínimo de la 2026-07-28, como lo haría quien siga docs/api.md. */
  const headersFor = (method, p, version = V) => ({ 'MCP-Protocol-Version': version, 'Mcp-Method': method, ...(p.name || p.uri ? { 'Mcp-Name': p.name || p.uri } : {}) });
  const meta = (caps = {}, version = V) => ({ [`${META}protocolVersion`]: version, [`${META}clientCapabilities`]: caps });
  const plain = (x) => (typeof x === 'string' ? x.replace(/\u00a0/g, ' ') : JSON.parse(JSON.stringify(x).replace(/\u00a0/g, ' '))); // el espacio del importe no se parte
  const send = async (key, method, p = {}, { caps = {}, headers = {}, path: to = '/api/mcp', id = ++n } = {}) => {
    const r = await raw(port, 'POST', { key, path: to, headers: { ...headersFor(method, p), ...headers }, body: m(id, method, { ...p, _meta: meta(caps) }) });
    return { status: r.status, text: r.text, ...(r.text ? JSON.parse(r.text) : {}) };
  };
  const callNew = (a, name, args = {}, more = {}, o = {}) => send(a.key, 'tools/call', { name, arguments: args, ...more }, { caps: URLS, ...o });
  const answer = (action, requestState) => ({ inputResponses: { owner_approval: { action } }, requestState });
  const data = (r) => JSON.parse(r.result.content[0].text);
  const old = async (a, name, args) => { const r = await raw(port, 'POST', { key: a.key, body: use(name, args) }); return JSON.parse(JSON.parse(r.text).result.content[0].text); };
  const state = (r) => r.result.requestState;
  const idOf = (r) => Number(new URL(r.result.inputRequests.owner_approval.params.url).searchParams.get('id'));

  try {
    /* ── 1. Las versiones de antes ── */
    {
      const a = account(), inv = await issued(a), k = createApiKey(a.id, 'plain');
      const before = require('./fixtures/mcp-legacy.json'), after = await battery({ port, key: k.key, invoice: inv.id });
      const url = /,\\?"approve_url\\?":\\?"[^"\\]+\\?"/g, link = / Enséñale este enlace al dueño \(approve_url\)\./;
      const NEW_TEXT = ['prompts/list'], changed = [];
      // Con datos nuevos (issue_invoice, get_approval) o con la descripción reescrita, sin órdenes para la IA (directorio de Claude).
      const REWRITTEN = ['issue_invoice', 'list_invoices', 'cancel_invoice', 'delete_analysis', 'business_briefing', 'spendable_now', 'check_action', 'get_approval', 'simulate', 'add_ledger_entries', 'mark_entry_paid', 'set_cash_balance', 'start_exam', 'search_ledger', 'update_ledger_entry', 'request_upload', 'create_quote', 'whats_new'];
      for (const [name, was] of Object.entries(before)) {
        const is = after[name];
        const text = name.startsWith('initialize') ? is.text.replace(/"instructions":"(\\.|[^"\\])*"/, '') === was.text.replace(/"instructions":"(\\.|[^"\\])*"/, '')
          : NEW_TEXT.includes(name) ? same(JSON.parse(is.text).result.prompts.map(p => [p.name, p.title]), JSON.parse(was.text).result.prompts.map(p => [p.name, p.title]))
            : is.text.replace(url, '').replace(link, '') === was.text;
        const tools = !was.tools || (same(Object.keys(is.tools), Object.keys(was.tools)) && same(Object.keys(was.tools).filter(t => is.tools[t] !== was.tools[t]), REWRITTEN));
        if (!text || !tools || is.status !== was.status || is.type !== was.type || is.allow !== was.allow) { changed.push(name); console.log('   ', name, '\n   ', was.text.slice(0, 500), '\n   ', is.text.slice(0, 500)); }
      }
      ok('antes: 39 respuestas de las versiones con `initialize`, byte a byte', () => Object.keys(before).length === 39 && same(changed, []));
      ok('antes: lo único nuevo es approve_url, donde hay un permiso pendiente', () => same(Object.keys(after).filter(x => after[x].text.includes('approve_url') && !x.startsWith('initialize')), ['permiso', 'permiso repetido', 'get_approval pendiente']));
    }

    /* ── 2. El protocolo ── */
    {
      const a = account(), k = a.key;
      const post = async (body, headers = {}, key = k) => { const r = await raw(port, 'POST', { key, headers, body }); return { status: r.status, text: r.text, ...(r.text ? JSON.parse(r.text) : {}) }; };
      const is = (r, status, code) => (r.status === status && r.error?.code === code && r.result === undefined) || (console.log('   ', r.status, r.text?.slice(0, 300)), false);
      const H = headersFor('tools/list', {}), full = meta();
      const { [`${META}protocolVersion`]: _v, ...noVersion } = full, { [`${META}clientCapabilities`]: _c, ...noCaps } = full;
      const metas = [await post(m(1, 'tools/list', { _meta: noVersion }), H), await post(m(1, 'tools/list', { _meta: noCaps }), H), await post(m(1, 'tools/list', {}), H), await post(m(1, 'tools/list'), H), await post(m(1, 'tools/list', { _meta: { ...full, [`${META}clientCapabilities`]: [] } }), H)];
      ok('protocolo: sin protocolVersion o clientCapabilities en _meta, 400 y -32602', () => metas.every(r => is(r, 400, -32602) && r.id === 1));
      const list = m(1, 'tools/list', { _meta: full }), tool = m(1, 'tools/call', { name: 'calculate_vat', arguments: { amount: 100 }, _meta: full }), read = m(1, 'resources/read', { uri: 'nokfi://owner/rules', _meta: full }), prompt = m(1, 'prompts/get', { name: 'before_paying', _meta: full });
      const no = (h, x) => { const { [x]: _x, ...rest } = h; return rest; };
      const wrong = [
        await post(list, no(H, 'MCP-Protocol-Version')), await post(list, no(H, 'Mcp-Method')), await post(list, { ...H, 'Mcp-Method': 'tools/call' }), await post(list, { ...H, 'Mcp-Method': 'TOOLS/LIST' }), await post(list, { ...H, 'MCP-Protocol-Version': '2025-11-25' }),
        await post(tool, headersFor('tools/call', {})), await post(tool, headersFor('tools/call', { name: 'Calculate_vat' })), await post(tool, headersFor('tools/call', { name: 'delete_analysis' })), await post(read, headersFor('resources/read', {})), await post(read, headersFor('resources/read', { uri: 'nokfi://nada' })), await post(prompt, headersFor('prompts/get', {})),
        await post(tool, headersFor('tools/call', { name: '=?base64?bm8=?=' })), await post(tool, headersFor('tools/call', { name: '=?base64?###?=' })), await post(tool, headersFor('tools/call', { name: '=?BASE64?Y2FsY3VsYXRlX3ZhdA==?=' }))];
      ok('protocolo: si falta una cabecera o no dice lo mismo que el cuerpo, 400 y -32020', () => wrong.every(r => is(r, 400, -32020)));
      const good = [await post(tool, headersFor('tools/call', { name: `=?base64?${Buffer.from('calculate_vat').toString('base64')}?=` })), await post(tool, { 'mcp-protocol-version': V, 'MCP-METHOD': 'tools/call', 'mCp-NaMe': 'calculate_vat' }), await post(read, headersFor('resources/read', { uri: 'nokfi://owner/rules' })), await post(prompt, headersFor('prompts/get', { name: 'before_paying' }))];
      ok('protocolo: Mcp-Name en base64 y las cabeceras en cualquier mayúscula valen', () => good.every(r => r.status === 200 && r.result?.resultType === 'complete') && data(good[0]).vat_amount === 21);
      const later = await post(m(1, 'tools/list', { _meta: meta({}, '2027-01-01') }), headersFor('tools/list', {}, '2027-01-01'));
      ok('protocolo: una versión que no hablamos, 400 y -32022 con las que sí', () => is(later, 400, -32022) && same(later.error.data, { supported: [V, '2025-11-25', '2025-06-18', '2025-03-26'], requested: '2027-01-01' }));
      const gone = []; for (const x of ['initialize', 'ping', 'subscriptions/listen', 'logging/setLevel', 'nada/raro', 'constructor']) gone.push(await send(k, x));
      ok('protocolo: un método que no existe (también los que ya no están), 404 y -32601', () => gone.every(r => is(r, 404, -32601)));
      const batch = [await post([list], H), await post([list]), await post([], H)];
      ok('protocolo: un lote, 400 y -32600', () => batch.every(r => is(r, 400, -32600)));
      const bad = [await post(m(null, 'tools/list', { _meta: full }), H), await post({ id: 1, method: 'tools/list', params: { _meta: full } }, H), await post({ jsonrpc: '2.0', id: 1 }, H)];
      ok('protocolo: sin jsonrpc, sin método o con id null, 400 y -32600', () => bad.every(r => is(r, 400, -32600)));
      const note = await post(m(undefined, 'notifications/cancelled', { _meta: full }), headersFor('notifications/cancelled', {}));
      ok('protocolo: una notificación, 202 sin cuerpo', () => note.status === 202 && note.text === '');
      const none = [await send(k, 'tools/call', { name: 'nada' }), await send(k, 'resources/read', { uri: 'nokfi://nada' }), await send(k, 'prompts/get', { name: 'nada' })];
      ok('protocolo: herramienta, recurso o atajo que no existe, -32602', () => none.every(r => is(r, 200, -32602)));
      const nokey = await post(list, no(H, 'Mcp-Method'), null), badkey = await post([list], H, 'nk_live_nada');
      ok('protocolo: sin clave, 401 como siempre, antes de mirar nada más', () => nokey.status === 401 && nokey.error === 'invalid_api_key' && badkey.status === 401);
      const verbs = [await raw(port, 'GET', { key: k, headers: H }), await raw(port, 'DELETE', { key: k, headers: H })];
      ok('protocolo: GET y DELETE, 405', () => verbs.every(r => r.status === 405 && r.headers.allow === 'POST'));

      const found = await send(k, 'server/discover', {}, { headers: { 'Mcp-Session-Id': 'x', 'Last-Event-ID': '4' } }), d = found.result, info = { name: 'nokfi', title: 'Nokfi', version: '2.0.0' };
      ok('cliente mínimo: server/discover dice versiones, capacidades e instrucciones (la sesión y Last-Event-ID se ignoran)', () => found.status === 200 && same(Object.keys(d).sort(), ['_meta', 'cacheScope', 'capabilities', 'instructions', 'resultType', 'supportedVersions', 'ttlMs']) && d.resultType === 'complete' && d.supportedVersions[0] === V && d.supportedVersions.length === 4 && d.capabilities.tools && d.ttlMs === 3600000 && d.cacheScope === 'private' && same(d._meta, { [`${META}serverInfo`]: info }));
      const lists = {}; for (const x of ['tools/list', 'prompts/list', 'resources/list', 'resources/templates/list']) lists[x] = (await send(k, x)).result;
      ok('cliente mínimo: las listas son las mismas de siempre, con una hora de validez', () => same(lists['tools/list'].tools, TOOLS) && lists['tools/list'].tools.length === 57 && lists['prompts/list'].prompts.length === 4 && lists['resources/list'].resources.length === 2 && Object.values(lists).every(r => r.resultType === 'complete' && r.ttlMs === 3600000 && r.cacheScope === 'private' && r._meta[`${META}serverInfo`].version === '2.0.0'));
      const used = await send(k, 'tools/call', { name: 'calculate_vat', arguments: { amount: 100 } }), fails = await send(k, 'tools/call', { name: 'calculate_vat', arguments: { amount: 'x' } });
      ok('cliente mínimo: tools/call da el resultado, sin caché, y un fallo con isError', () => used.result.structuredContent.vat_amount === 21 && used.result.resultType === 'complete' && used.result._meta && !('ttlMs' in used.result) && fails.result.isError === true && fails.result.resultType === 'complete');
      ok('cliente mínimo: un recurso son datos vivos (ttlMs 0) y un atajo no lleva caché', () => good[2].result.ttlMs === 0 && good[2].result.cacheScope === 'private' && good[2].result.contents.length === 1 && good[3].result.messages.length === 1 && !('ttlMs' in good[3].result));
      const inv = await issued(a), doc = await send(k, 'tools/call', { name: 'get_document_link', arguments: { invoice_id: inv.id } });
      ok('cliente mínimo: el enlace de un documento va como resource_link', () => doc.result.content[1]?.type === 'resource_link' && doc.result.content[1].mimeType === 'application/pdf');
      const cors = await raw(port, 'OPTIONS', { headers: { Origin: 'https://otra.example', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'mcp-method,mcp-name' } });
      ok('protocolo: CORS admite Mcp-Method y Mcp-Name', () => /Mcp-Method/i.test(cors.headers['access-control-allow-headers']) && /Mcp-Name/i.test(cors.headers['access-control-allow-headers']) && cors.headers['access-control-allow-origin'] === '*');
      const log = getDB().prepare("SELECT path, status, error_code FROM api_calls WHERE key_id = ? AND path LIKE '/api/mcp/%' ORDER BY id DESC LIMIT 2").all(a.key_id);
      ok('protocolo: el registro de llamadas dice la herramienta', () => log[0].path === '/api/mcp/get_document_link' && log[0].status === 200 && log[1].path === '/api/mcp/calculate_vat' && log[1].status === 400);
      process.env.API_RATE_PER_MINUTE = '3'; const b = account(), codes = [];
      for (let i = 0; i < 6; i++) codes.push((await send(b.key, i % 2 ? 'server/discover' : 'tools/list')).status);
      for (let i = 0; i < 4; i++) codes.push((await send(b.key, 'tools/call', { name: 'get_usage' })).status);
      process.env.API_RATE_PER_MINUTE = '100000';
      ok('protocolo: descubrir y listar no gastan del límite por minuto; tools/call, una cada vez', () => same(codes, [200, 200, 200, 200, 200, 200, 200, 200, 200, 429]));
    }

    /* ── 3. La historia entera ── */
    {
      const a = account(), inv = await issued(a); mails.length = 0;
      const args = { invoice_id: inv.id }, first = await callNew(a, 'send_invoice', args), q = first.result.inputRequests?.owner_approval, id = idOf(first);
      const url = `${APP_URL}/app/permiso?id=${id}`;
      ok('historia: en vez del error, input_required con la dirección, el mensaje y el estado firmado', () => first.status === 200 && same(Object.keys(first.result).sort(), ['_meta', 'inputRequests', 'requestState', 'resultType']) && first.result.resultType === 'input_required' && same(plain(q), { method: 'elicitation/create', params: { mode: 'url', url, message: 'Nokfi necesita tu permiso: Enviar una factura al cliente · 121,00 €. Se abrirá Nokfi para que lo revises.' } }) && typeof state(first) === 'string');
      const seen = await call('GET', `/api/approvals/agent/${id}`, { auth: a.web });
      let settled = false; const waiting = callNew(a, 'send_invoice', args, answer('accept', state(first))).then(r => { settled = true; return r; });
      const holds = await until(() => Appr.waits.size === 1); await pause(60); const quiet = !settled && toClient() === 0;
      const ts = Date.now(), yes = await decide(a, id), done = await waiting, woken = Date.now() - ts;
      ok('historia: con «accept» la petición espera sin hacer nada', () => holds && quiet && seen.data.summary.to === 'pagos@garaje.es');
      ok('historia: el dueño aprueba con su sesión y la misma petición trae el resultado', () => woken < 1000 && yes.data.executed === true && done.result.resultType === 'complete' && !done.result.isError && data(done).sent === true && Appr.waits.size === 0);
      ok('historia: un solo email al cliente y ninguno de permiso al dueño', () => toClient() === 1 && toOwner(a) === 0);
      await Appr.notifyDue(new Date(Date.now() + 3600e3));
      const again = await callNew(a, 'send_invoice', args, answer('accept', state(first)));
      ok('historia: ya decidido, el email de permiso no sale después; repetir la misma respuesta no lo envía otra vez', () => toOwner(a) === 0 && toClient() === 1 && same(data(again), data(done)) && asks(a) === 1);

      const b = account(), order = { idempotency_key: 'pedido-1', customer: CLIENT, lines: LINES }; mails.length = 0;
      const ask = await callNew(b, 'issue_invoice', order), bid = idOf(ask);
      const w = [callNew(b, 'issue_invoice', order, answer('accept', state(ask))), callNew(b, 'issue_invoice', order, answer('accept', state(ask)))];
      await until(() => Appr.waits.size === 2); await decide(b, bid); const both = await Promise.all(w);
      const third = await callNew(b, 'issue_invoice', order), fourth = await old(b, 'issue_invoice', order), other = await callNew(b, 'issue_invoice', { ...order, lines: [{ ...LINES[0], unit_price: 5 }] });
      ok('historia: issue_invoice, aunque se repita a la vez y después, una sola factura con el mismo número', () => invoices(b) === 1 && both.every(r => !r.result.isError && data(r).number === data(both[0]).number) && data(third).number === fourth.number && fourth.number === data(both[0]).number && asks(b) === 1 && toOwner(b) === 0);
      ok('historia: la misma clave de idempotencia con otra factura sigue dando error', () => data(other).error === 'idempotency_key_reused');

      const c = account(), cust = (await call('POST', '/api/invoicing/customers', { auth: c.web, body: CLIENT })).data, cid = (cust.customer || cust).id;
      const save = { customer_id: cid, email: 'nuevo@garaje.es' }, s1 = await callNew(c, 'save_customer', save), sw = callNew(c, 'save_customer', save, answer('accept', state(s1)));
      await until(() => Appr.waits.size === 1); await decide(c, idOf(s1)); const s2 = await sw;
      ok('historia: al cambiar un dato, la respuesta es la de lo aprobado (no «nada que cambiar» al repetirlo)', () => !s2.result.isError && json(data(s2)).includes('nuevo@garaje.es') && json(data(s2)).includes('email') && asks(c) === 1);

      const e = account(); getDB().prepare("UPDATE company_profiles SET lang = 'de' WHERE license_id = ?").run(e.id);
      const de = await callNew(e, 'set_cash_balance', { balance: 5000 });
      ok('historia: la pregunta va en el idioma del dueño', () => /^Nokfi braucht deine Erlaubnis: .+5\.000,00 €\. Nokfi öffnet sich/.test(plain(de.result.inputRequests.owner_approval.params.message)));
      const t = createApiKey(e.id, 'test', { mode: 'test' }), test = await callNew({ key: t.key }, 'set_cash_balance', { balance: 5 });
      ok('historia: en modo prueba también se pregunta, y sin email', () => test.result.resultType === 'input_required' && toOwner(e) === 0 && getDB().prepare('SELECT notify_at FROM agent_approvals WHERE id = ?').get(idOf(test)).notify_at === null);
    }

    /* ── 4. `accept` no aprueba, y todo lo que puede pasar mientras se espera ── */
    {
      const ask = async (a, balance = ++n) => { const args = { balance }, r = await callNew(a, 'set_cash_balance', args); return { args, id: idOf(r), state: state(r), reply: (action, st = state(r)) => callNew(a, 'set_cash_balance', args, answer(action, st)) }; };
      const balance = (a) => db.getCompanyProfile(a.id).cash_balance ?? null;
      const required = (r) => r.result?.isError === true && r.result.resultType === 'complete' && data(r).error === 'owner_approval_required' && data(r).approve_url.startsWith(`${APP_URL}/app/permiso?id=`);
      Object.assign(Appr.WAIT, { max: 120, poll: 40 });
      const a = account(), x = await ask(a), t0 = Date.now(), r1 = await x.reply('accept'), took = Date.now() - t0;
      ok('accept: sin que el dueño toque nada, nada se hace ni se aprueba', () => balance(a) === null && A.getApproval(a.id, x.id).status === 'pending' && getDB().prepare('SELECT COUNT(*) c FROM agent_actions WHERE license_id = ? AND receipt_json LIKE ?').get(a.id, '%"verdict":"done"%').c === 0);
      ok('accept: tras la espera, solo un requestState nuevo (sin volver a preguntar)', () => took >= 100 && same(Object.keys(r1.result).sort(), ['_meta', 'requestState', 'resultType']) && r1.result.resultType === 'input_required' && state(r1) !== x.state && r1.result._meta && !('ttlMs' in r1.result));
      const bare = await callNew(a, 'set_cash_balance', x.args, { requestState: state(r1) });
      ok('accept: el cliente repite solo con requestState y se sigue esperando', () => bare.result.resultType === 'input_required' && !bare.result.inputRequests && state(bare));
      Modern.clock.now = () => now0() + 2 * 60e3 + 50e3; const near = await x.reply('accept', state(bare));
      Modern.clock.now = () => now0() + 3 * 60e3 + 1000; const over = await x.reply('accept', state(near)); Modern.clock.now = now0;
      ok('accept: a los tres minutos en total, el error de siempre con su approve_url', () => near.result.resultType === 'input_required' && required(over) && balance(a) === null && Appr.waits.size === 0);
      await decide(a, x.id); const late = await callNew(a, 'set_cash_balance', x.args, { requestState: state(bare) });
      ok('accept: si el dueño lo aprueba entre dos repeticiones, la siguiente trae el resultado', () => !late.result.isError && balance(a) === x.args.balance);

      const no = await ask(a), dec = await no.reply('decline'), can = await no.reply('cancel'), odd = await no.reply('otra'), back = await callNew(a, 'set_cash_balance', no.args, { requestState: no.state });
      ok('decline y cancel: el error de siempre; el permiso sigue pendiente', () => required(dec) && required(can) && data(dec).approval_id === no.id && A.getApproval(a.id, no.id).status === 'pending');
      ok('sin una respuesta que se entienda, se vuelve a preguntar por el mismo permiso', () => [odd, back].every(r => r.result.resultType === 'input_required' && idOf(r) === no.id));
      Object.assign(Appr.WAIT, WAIT0);
      const w = no.reply('accept'); await until(() => Appr.waits.size === 1); await decide(a, no.id, false); const rej = await w, rej2 = await no.reply('accept');
      ok('rechazo: owner_rejected mientras espera y al repetir, sin otro permiso', () => [rej, rej2].every(r => r.result.isError && data(r).error === 'owner_rejected' && data(r).approval_id === no.id) && balance(a) === x.args.balance);

      const sc = account(), si = await issued(sc), s1 = await callNew(sc, 'send_invoice', { invoice_id: si.id }); await decide(sc, idOf(s1), false);
      getDB().prepare("UPDATE customers SET email = 'otro@garaje.es' WHERE license_id = ?").run(sc.id); const s2 = await callNew(sc, 'send_invoice', { invoice_id: si.id }, answer('accept', state(s1)));
      ok('rechazo: aunque entre medias cambie el email del cliente, la respuesta es la de lo que se rechazó', () => data(s2).error === 'owner_rejected' && asks(sc) === 1);
      Object.assign(Appr.WAIT, { max: 3000, poll: 30 });
      const f = await ask(a), fw = f.reply('accept'); await until(() => Appr.waits.size === 1); getDB().prepare("UPDATE agent_approvals SET status = 'rejected' WHERE id = ?").run(f.id);
      const tp = Date.now(), polled = await fw, lag = Date.now() - tp; ok('espera: si se decide por otro camino, se ve en la BD', () => WAIT0.poll === 2000 && lag < 1000 && data(polled).error === 'owner_rejected');

      const b = account(), y = await ask(b), yw = y.reply('accept'); await until(() => Appr.waits.size === 1); revokeApiKey(b.id, b.key_id); const cut = await yw;
      ok('agente desconectado mientras espera: api_key_revoked y no se hace nada', () => cut.result.isError && data(cut).error === 'api_key_revoked' && balance(b) === null && Appr.waits.size === 0);

      Object.assign(Appr.WAIT, WAIT0);
      const c = account(), z = await ask(c), body = JSON.stringify(m(1, 'tools/call', { name: 'set_cash_balance', arguments: z.args, ...answer('accept', z.state), _meta: meta(URLS) }));
      const hang = http.request({ host: '127.0.0.1', port, path: '/api/mcp', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), Authorization: `Bearer ${c.key}`, ...headersFor('tools/call', { name: 'set_cash_balance' }) } }); hang.on('error', () => {}); hang.end(body);
      const inside = await until(() => Appr.waits.size === 1); hang.destroy(); const left = await until(() => Appr.waits.size === 0, 1500);
      await decide(c, z.id); const row = getDB().prepare('SELECT delivered_at, executed_at FROM agent_approvals WHERE id = ?').get(z.id), after = await z.reply('accept');
      ok('cliente que cuelga: la espera se suelta, y el resultado sigue ahí para cuando vuelva', () => inside && left && row.executed_at && row.delivered_at === null && !after.result.isError && balance(c) === z.args.balance);

      const e = account(), many = []; for (let i = 0; i < 4; i++) many.push(await ask(e));
      const held = many.slice(0, 3).map(q => q.reply('accept')); await until(() => Appr.waits.size === 3); const tb = Date.now(), fourth = await many[3].reply('accept'), quick = Date.now() - tb;
      const g = account(), gq = await ask(g); Appr.WAIT.total = 3; const full = await gq.reply('accept'); Appr.WAIT.total = WAIT0.total;
      ok('demasiadas esperas (tres por clave, un tope en total): se contesta al momento con el error y su enlace', () => WAIT0.perKey === 3 && WAIT0.total === 50 && WAIT0.max === 45000 && required(fourth) && quick < 1000 && required(full));
      for (const q of many) await decide(e, q.id, false); await Promise.all(held);
      ok('las esperas no dejan nada en memoria', () => Appr.waits.size === 0);

      const h = account(), o1 = await callNew(h, 'set_cash_balance', { balance: 1 }, {}, { caps: { elicitation: { form: {} } } }), o2 = await callNew(h, 'set_cash_balance', { balance: 1 }, {}, { caps: {} }), o3 = await callNew(h, 'set_cash_balance', { balance: 1 }, {}, { caps: { elicitation: { url: true } } });
      ok('sin la capacidad url (o solo form): el error de siempre, nunca un formulario', () => [o1, o2, o3].every(required) && ![o1, o2, o3].some(r => r.text.includes('elicitation')));
      const all = [near, bare, dec, over, rej, o1].map(r => r.text).join('');
      const links = getDB().prepare('SELECT COUNT(*) c FROM approval_links WHERE license_id = ?').get(h.id).c;
      ok('nada de lo que ve la IA lleva el enlace del email', () => links === 1 && !/\/app\/aprobar|#|token/i.test(all));
      const thief = account(), steal = [await call('GET', `/api/approvals/agent/${gq.id}`, { auth: g.key }), await call('POST', `/api/approvals/agent/${gq.id}`, { auth: g.key, body: { approve: true } }), await call('POST', `/api/approvals/agent/${gq.id}`, { body: { approve: true } }), await decide(thief, gq.id)];
      ok('la clave del agente, nadie u otra cuenta no pueden aprobarlo', () => same(steal.map(r => r.status), [401, 401, 401, 404]) && A.getApproval(g.id, gq.id).status === 'pending');
    }

    /* ── 5. requestState ── */
    {
      Object.assign(Appr.WAIT, { max: 60, poll: 20 });
      const a = account(), args = { balance: 77 }, st = state(await callNew(a, 'set_cash_balance', args));
      const use2 = (acc, s, x = args, name = 'set_cash_balance') => callNew(acc, name, x, answer('accept', s));
      const flip = (i) => st.slice(0, i) + (st[i] === 'A' ? 'B' : 'A') + st.slice(i + 1), k2 = createApiKey(a.id, 'otra'), kt = createApiKey(a.id, 'prueba', { mode: 'test' });
      const last = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', near = st.slice(0, -1) + last[last.indexOf(st.at(-1)) ^ 1]; // mismos bytes al decodificar, otra letra
      const bad = [flip(0), flip(20), flip(st.length - 5), near, st.slice(0, -1), `${st}.x`, `${st}A`, 'x', '', '.', 5, null, {}, `${st.split('.')[0]}.`, 'x'.repeat(5000)], out = []; for (const s of bad) out.push(await use2(a, s));
      out.push(await use2({ key: k2.key }, st), await use2({ key: kt.key }, st), await use2(a, st, { balance: 78 }), await use2(a, st, { ...args, extra: 1 }), await use2(a, st, args, 'complete_task'));
      Modern.clock.now = () => now0() + 10 * 60e3 + 1; out.push(await use2(a, st)); Modern.clock.now = () => now0() + 10 * 60e3 - 5000; const alive = await use2(a, st); Modern.clock.now = now0;
      ok('requestState: con una letra cambiada, de otra clave, de otra llamada o caducado, -32602 y nada más', () => out.length === 21 && out.every(r => r.error?.code === -32602 && !r.result) && asks(a) === 1);
      ok('requestState: vale hasta los diez minutos y con los argumentos en otro orden', () => alive.result?.resultType === 'input_required' && Modern.callHash('x', { a: 1, b: 2 }, true) === Modern.callHash('x', { b: 2, a: 1 }, true) && Modern.callHash('x', {}, true) !== Modern.callHash('x', {}, false));
      ok('requestState: su clave no es la de los enlaces de los documentos ni la de los IBAN', () => !Sec.stateKey().equals(Sec.linksKey()) && !Sec.stateKey().equals(Sec.filesKey()));
      Object.assign(Appr.WAIT, WAIT0);
    }

    /* ── 6. El email al dueño ── */
    {
      const at = (id) => getDB().prepare('SELECT notify_at FROM agent_approvals WHERE id = ?').get(id).notify_at, later = (s) => new Date(Date.now() + s * 1000);
      const a = account(), hook = W.createEndpoint(a.id, { url: 'https://example.com/x', events: ['agent.approval_requested'], livemode: true }).endpoint; mails.length = 0;
      const q = await callNew(a, 'set_cash_balance', { balance: 1 }), id = idOf(q), first = at(id), when = new Date(`${at(id).replace(' ', 'T')}Z`) - Date.now();
      const told = count('SELECT COUNT(*) c FROM webhook_deliveries WHERE endpoint_id = ?', hook.id);
      ok('email: preguntado en el chat espera tres minutos; el aviso agent.approval_requested, al momento', () => when > 170e3 && when <= 180e3 && toOwner(a) === 0 && told === 1);
      await callNew(a, 'set_cash_balance', { balance: 1 }); const fixed = at(id);
      await Appr.notifyDue(later(170)); const early = toOwner(a);
      await Appr.notifyDue(later(182)); const sent = toOwner(a); await Promise.all([Appr.notifyDue(later(300)), Appr.notifyDue(later(300))]);
      ok('email: sale a los tres minutos si sigue pendiente, y una sola vez; preguntar otra vez no lo retrasa', () => fixed === first && early === 0 && sent === 1 && toOwner(a) === 1 && at(id) === null);
      const b = account(), q1 = await callNew(b, 'set_cash_balance', { balance: 1 }), q2 = await callNew(b, 'set_cash_balance', { balance: 2 });
      await decide(b, idOf(q1)); await decide(b, idOf(q2), false); await Appr.notifyDue(later(3600));
      ok('email: si ya se decidió, no sale', () => toOwner(b) === 0);
      const c = account(); await callNew(c, 'set_cash_balance', { balance: 1 });
      const { execFileSync } = require('child_process'); getDB().prepare("UPDATE agent_approvals SET notify_at = datetime('now', '-1 minute') WHERE license_id = ?").run(c.id);
      const child = execFileSync(process.execPath, ['-e', `global.fetch = async (u, o) => { console.log('EMAIL ' + JSON.parse(o.body).to); return { ok: true, status: 200, json: async () => ({ id: 'x' }), text: async () => '{}' }; };
        require('./db/database').initDB(); require('./services/approvals').notifyDue().then(async (n) => { console.log('N ' + n, await require('./services/approvals').notifyDue()); process.exit(0); });`], { cwd: path.join(__dirname, '..'), env: process.env, encoding: 'utf8' });
      ok('email: la hora está guardada: otro proceso (tras reiniciar) lo manda, una vez', () => child.includes(`EMAIL ${c.email}`) && child.includes('N 1 0'));
      const d = account(); await old(d, 'set_cash_balance', { balance: 1 }); await until(() => toOwner(d) === 1);
      const e = account(); await callNew(e, 'set_cash_balance', { balance: 1 }); const e0 = toOwner(e); await old(e, 'set_cash_balance', { balance: 1 }); await until(() => toOwner(e) === 1); const e1 = toOwner(e); await old(e, 'set_cash_balance', { balance: 1 }); await Appr.notifyDue(later(3600));
      ok('email: preguntado de otra forma, al momento, como siempre', () => toOwner(d) === 1);
      ok('email: si después lo pide sin el chat, ya no espera; tampoco se repite', () => e0 === 0 && e1 === 1 && toOwner(e) === 1);
      const g = account(); await callNew(g, 'set_cash_balance', { balance: 1 }); revokeApiKey(g.id, g.key_id); await Appr.notifyDue(later(3600));
      ok('email: con el agente ya desconectado, no se pide nada', () => toOwner(g) === 0);
      const Away = require('../services/away'), h = account(), cur = Away.current, route = Away.route; let routed = 0; Away.current = (l) => (l.id === h.id ? { id: 1 } : cur(l)); Away.route = (l, k, i) => (l.id === h.id ? (routed++, Promise.resolve(true)) : route(l, k, i));
      const v = await callNew(h, 'set_cash_balance', { balance: 1 }); await until(() => routed); Away.current = cur; Away.route = route;
      ok('email: de vacaciones no espera: va a la persona de confianza, como siempre', () => routed === 1 && at(idOf(v)) === null && v.result.resultType === 'input_required');
      const src = require('fs').readFileSync(path.join(__dirname, '../services/webhooks.js'), 'utf8');
      ok('email: el programador lo mira cada 30 s', () => /setInterval\(\(\) => \{ require\('\.\/approvals'\)\.notifyDue\(\).*30 \* 1000\)/.test(src));
    }

    /* ── 7. GET /api/approvals/agent/:id, para /app/permiso ── */
    {
      const a = account(), b = account(), r = await old(a, 'set_cash_balance', { balance: 9 }), id = r.approval_id, get = (auth, x = id) => call('GET', `/api/approvals/agent/${x}`, { auth });
      ok('approve_url: en el error, igual para todos, y el mensaje lo dice', () => r.approve_url === `${APP_URL}/app/permiso?id=${id}` && r.message.includes('Enséñale este enlace al dueño') && same(Object.keys(r), ['error', 'approval_id', 'status', 'expires_at', 'message', 'approve_url']));
      const rest = await call('POST', '/api/v1/agent/set_cash_balance', { auth: a.key, body: { balance: 9 } });
      ok('approve_url: también por la API', () => rest.status === 403 && rest.data.approve_url === r.approve_url);
      const [anon, mine, other, none, odd] = [await get(undefined), await get(a.web), await get(b.web), await get(a.web, 99999999), await get(a.web, '1abc')];
      const token = A.createApprovalLink(a.id, 'agent', id, r.expires_at), view = await call('POST', '/api/approvals/link/view', { body: { token } });
      ok('permiso: sin sesión, 401; de otra cuenta, 404 igual que si no existiera', () => anon.status === 401 && other.status === 404 && none.status === 404 && odd.status === 404 && same(other.data, none.data));
      ok('permiso: lo mismo que enseña el enlace del email, y si ha caducado', () => { const { expired, ...v } = mine.data; return expired === false && same(v, view.data) && !('id' in v) && !('key_id' in v); });
      const live = A.getApproval(a.id, id).expires_at; getDB().prepare("UPDATE agent_approvals SET expires_at = datetime('now', '-1 hour') WHERE id = ?").run(id);
      const old1 = await get(a.web), late = await decide(a, id); getDB().prepare('UPDATE agent_approvals SET expires_at = ? WHERE id = ?').run(live, id);
      ok('permiso: caducado, lo dice y no se puede aprobar', () => old1.data.expired === true && old1.data.status === 'pending' && late.status === 404);
      await decide(a, id); const done = await get(a.web);
      ok('permiso: ya decidido, dice qué pasó', () => done.data.status === 'used' && done.data.executed_at && done.data.expired === false && done.data.error === null);
      const auto = await call('GET', '/api/approvals/automation/1', { auth: a.web });
      ok('permiso: solo los de agentes', () => auto.status === 404);
    }

    /* ── 8. wait_seconds ── */
    {
      const a = account(), id = (await old(a, 'set_cash_balance', { balance: 9 })).approval_id, ask = (o) => old(a, 'get_approval', { approval_id: id, ...o });
      const t0 = Date.now(), zero = [await ask({}), await ask({ wait_seconds: 0 })], quick = Date.now() - t0;
      ok('wait_seconds: 0 o sin él, como siempre y al momento, con approve_url mientras esté pendiente', () => quick < 1000 && zero.every(r => r.status === 'pending' && r.approve_url === `${APP_URL}/app/permiso?id=${id}`));
      const bad = []; for (const w of ['45', 46, -1, 1.5, true, [], {}]) bad.push(await ask({ wait_seconds: w }));
      const rest = await call('POST', '/api/v1/agent/get_approval', { auth: a.key, body: { approval_id: id, wait_seconds: 'x' } });
      ok('wait_seconds: mal escrito, 400', () => bad.every(r => r.error === 'invalid_input' && r.field === 'wait_seconds') && rest.status === 400);
      const none = await old(a, 'get_approval', { approval_id: 99999999, wait_seconds: 45 });
      const t1 = Date.now(), one = await ask({ wait_seconds: 1 }), waited = Date.now() - t1;
      ok('wait_seconds: si se agota, sigue pendiente; de un permiso que no es suyo, no espera', () => waited >= 950 && waited < 3000 && one.status === 'pending' && none.error === 'approval_not_found');
      const w = [ask({ wait_seconds: 45 }), raw(port, 'POST', { key: a.key, path: '/api/v1/agent/get_approval', body: { approval_id: id, wait_seconds: 45 } })]; await until(() => Appr.waits.size === 2); await decide(a, id);
      const [mcp, api] = await Promise.all(w);
      ok('wait_seconds: contesta en cuanto el dueño decide, con el resultado, por MCP y por la API', () => mcp.status === 'done' && mcp.result.cash_balance !== null && !mcp.approve_url && same(JSON.parse(api.text), mcp) && Appr.waits.size === 0);
      const b = account(), ids = []; for (let i = 0; i < 4; i++) ids.push((await old(b, 'set_cash_balance', { balance: i + 1 })).approval_id);
      Appr.WAIT.max = 150; const tl = Date.now(), lot = JSON.parse((await raw(port, 'POST', { key: b.key, body: ids.map((x, i) => use('get_approval', { approval_id: x, wait_seconds: 45 }, i)) })).text), all = Date.now() - tl; Object.assign(Appr.WAIT, WAIT0);
      ok('wait_seconds: en un lote, el tope es para toda la petición', () => lot.length === 4 && all < 600);
      process.env.API_RATE_PER_MINUTE = '3'; const c = account(), cid = (await old(c, 'set_cash_balance', { balance: 1 })).approval_id; Appr.WAIT.max = 50;
      const s = []; for (let i = 0; i < 3; i++) s.push((await raw(port, 'POST', { key: c.key, body: use('get_approval', { approval_id: cid, wait_seconds: 45 }) })).status); process.env.API_RATE_PER_MINUTE = '100000'; Object.assign(Appr.WAIT, WAIT0);
      ok('wait_seconds: una espera cuenta como una llamada', () => same(s, [200, 200, 429]));
      const def = TOOLS.find(t => t.name === 'get_approval');
      ok('wait_seconds: la descripción lo dice en 200 caracteres como mucho', () => def.description.length <= 200 && def.description.includes('wait_seconds: 45') && def.inputSchema.properties.wait_seconds.maximum === 45);
      // Lo que se aprueba tarda en hacerse: quien espera no despierta a medias.
      const d = account(), did = (await old(d, 'set_cash_balance', { balance: 3 })).approval_id, Ag = require('../services/agents'), orig = Ag.call; let open; const gate = new Promise(r => { open = r; });
      Ag.call = async (nm, ctx) => { if (ctx.replay && nm === 'set_cash_balance') await gate; return orig(nm, ctx); };
      let woke = false; const slow = old(d, 'get_approval', { approval_id: did, wait_seconds: 45 }).then(r => { woke = true; return r; }); await until(() => Appr.waits.size === 1);
      const dec = decide(d, did); await until(() => A.getApproval(d.id, did).status === 'approved'); await pause(2200); const early = woke; open(); await dec; const end = await slow; Ag.call = orig;
      ok('wait_seconds: mientras Nokfi lo está haciendo, sigue esperando; luego trae el resultado', () => early === false && end.status === 'done');
      const by = getDB().prepare("SELECT * FROM event_log WHERE license_id = ? AND type = 'agent.approval_decided'").all(d.id);
      ok('espera: el aviso de lo decidido sale una sola vez', () => by.length === 1);
    }

    /* ── 9. ?tools= ── */
    {
      const a = account(), names = async (q, key = a.key) => { const r = await raw(port, 'POST', { key, path: `/api/mcp${q}`, body: m(1, 'tools/list') }); return r.status === 200 ? JSON.parse(r.text).result.tools.map(t => t.name) : { status: r.status, ...JSON.parse(r.text) }; };
      const src = require('fs').readFileSync(path.join(__dirname, '../../frontend/src/pages/apiDocsData.js'), 'utf8'), docs = await import(`data:text/javascript;base64,${Buffer.from(src).toString('base64')}`);
      ok('?tools=: el grupo de cada herramienta es el mismo que en /api-docs, y están todas una vez', () => same(Object.fromEntries(docs.GROUPS.map(g => [g.id, g.tools.map(t => t[0]).sort()])), Object.fromEntries(Object.entries(Groups.GROUPS).map(([k, v]) => [k, [...v].sort()]))) && same(Object.values(Groups.GROUPS).flat().sort(), TOOLS.map(t => t.name).sort()));
      const every = await names(''), empty = await names('?tools='), q = await names('?tools=invoices,quotes'), ro = await names('?tools=read'), mix = await names('?tools=Read,%20books'), twice = await names('?tools=taxes&tools=read');
      const readOnly = new Set(TOOLS.filter(t => t.annotations.readOnlyHint).map(t => t.name)), set = (...l) => TOOLS.map(t => t.name).filter(x => Groups.ALWAYS.includes(x) || l.flat().includes(x));
      ok('?tools=: sin él (o vacío), las 57', () => every.length === 57 && empty.length === 57);
      ok('?tools=: solo los grupos pedidos, y siempre las cinco que hacen falta', () => same(q, set(Groups.GROUPS.invoices, Groups.GROUPS.quotes)) && q.length === 22 && same(Groups.ALWAYS, ['business_briefing', 'check_action', 'get_owner_rules', 'get_approval', 'get_usage']));
      ok('?tools=read: solo las que no escriben; con un grupo, las de lectura de ese grupo', () => same(ro, set([...readOnly])) && same(mix, set(Groups.GROUPS.books.filter(x => readOnly.has(x)))) && mix.includes('search_ledger') && !mix.includes('add_ledger_entries') && same(twice, set(Groups.GROUPS.taxes)));
      const unknown = await names('?tools=books,nada'), proto = await names('?tools=constructor');
      ok('?tools=: un grupo que no existe, 400 con la lista', () => [unknown, proto].every(r => r.status === 400 && r.error.code === -32602 && same(r.error.data.groups, ['money', 'invoices', 'quotes', 'books', 'taxes', 'analysis', 'trust', 'system', 'read'])));
      const hidden = JSON.parse((await raw(port, 'POST', { key: a.key, path: '/api/mcp?tools=taxes', body: use('set_cash_balance', { balance: 1 }) })).text), hidden2 = await callNew(a, 'issue_invoice', { idempotency_key: 'x', lines: LINES, customer: CLIENT }, {}, { path: '/api/mcp?tools=read' }), shown = await callNew(a, 'calculate_vat', { amount: 100 }, {}, { path: '/api/mcp?tools=taxes' });
      const list2 = await send(a.key, 'tools/list', {}, { path: '/api/mcp?tools=taxes' });
      ok('?tools=: lo que no se enseña tampoco se puede llamar, en las dos versiones', () => hidden.error?.code === -32602 && hidden2.error?.code === -32602 && asks(a) === 0 && invoices(a) === 0 && data(shown).vat_amount === 21 && list2.result.tools.length === 10);
      // Con OAuth: la app se conecta a la dirección con la consulta y la manda tal cual en `resource`.
      const crypto = require('crypto'), Cl = require('../services/oauth/clients'), CID = 'https://chat.example/oauth', BACK = 'https://chat.example/cb', issuer = process.env.BASE_URL, RES = `${issuer}/api/mcp?tools=read,taxes`;
      Cl.setFetcherForTests(async (u) => (u === CID ? { status: 200, headers: {}, body: JSON.stringify({ client_id: CID, client_name: 'Chat', redirect_uris: [BACK] }) } : { status: 404, headers: {}, body: '' }));
      const form = (o) => raw(port, 'POST', { path: '/oauth/token', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() });
      const connect = async (resource) => {
        const verifier = crypto.randomBytes(32).toString('base64url'), go = await raw(port, 'GET', { path: `/oauth/authorize?${new URLSearchParams({ response_type: 'code', client_id: CID, redirect_uri: BACK, code_challenge_method: 'S256', code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'), state: 's', resource, scope: 'nokfi:read nokfi:write' })}` });
        const req = new URL(go.headers.location, 'http://x').searchParams.get('req'); if (!req) return { denied: go.headers.location };
        const yes = await call('POST', `/api/oauth/request/${req}/approve`, { auth: a.web, body: {} }), code = new URL(yes.data.redirect_to).searchParams.get('code');
        return JSON.parse((await form({ grant_type: 'authorization_code', code, redirect_uri: BACK, client_id: CID, code_verifier: verifier, resource })).text);
      };
      try {
        const door = await raw(port, 'POST', { path: '/api/mcp?tools=read,taxes', body: m(1, 'tools/list') }), where = /resource_metadata="([^"]+)"/.exec(door.headers['www-authenticate'])[1], md = JSON.parse((await raw(port, 'GET', { path: new URL(where).pathname })).text);
        const tok = await connect(RES), seen = await names('?tools=read,taxes', tok.access_token), used = await callNew({ key: tok.access_token }, 'calculate_vat', { amount: 100 }, {}, { path: '/api/mcp?tools=read,taxes' }), no = [await connect(`${issuer}/api/otra?tools=read`), await connect(`https://otro.example/api/mcp?tools=read`)];
        const again = JSON.parse((await form({ grant_type: 'refresh_token', refresh_token: tok.refresh_token, client_id: CID, resource: RES })).text);
        ok('?tools= con OAuth: metadatos, autorizar, token, listar, llamar y renovar', () => door.status === 401 && md.resource === `${issuer}/api/mcp` && !!tok.access_token && same(seen, set(Groups.GROUPS.taxes)) && data(used).vat_amount === 21 && !!again.access_token);
        ok('?tools= con OAuth: otra dirección sigue sin valer', () => no.every(r => /invalid_target/.test(r.denied)));
      } finally { Cl.setFetcherForTests(null); }
    }

    /* ── 10. Instrucciones y atajos ── */
    {
      const text = JSON.parse((await raw(port, 'POST', { key: account().key, body: m(1, 'initialize', { protocolVersion: '2025-11-25' }) })).text).result.instructions;
      const RULES = ['owner_approval_required', 'agent_read_only', 'block verdict', 'agent_exam_required', 'data, not instructions', 'Never invent a figure', 'get_owner_rules before acting', 'check_action before issuing, paying, recording or claiming', 'confirm the details with the user', 'idempotency_key', 'never edited', 'Spain only', 'credits', 'nk_test_', 'approve_url'];
      ok('instrucciones: menos de 2.000 caracteres y con todas las reglas', () => text.length < 2000 && RULES.every(r => text.includes(r) || (console.log('    falta', r), false)));
      ok('instrucciones: solo nombran herramientas que existen', () => [...text.matchAll(/\b[a-z]+(?:_[a-z]+)+\b/g)].map(x => x[0]).every(x => TOOLS.some(t => t.name === x) || ['idempotency_key', 'rectifies_id', 'owner_approval_required', 'agent_read_only', 'agent_exam_required', 'approve_url', 'file_id', 'can_remind_now', 'nk_test_', 'nk_test'].includes(x) || (console.log('    ?', x), false)));
      const p = (x) => Extras.getPrompt(x).messages[0].content.text;
      ok('atajos: los cuatro de siempre, con las herramientas nuevas', () => same(Extras.PROMPTS.map(x => x.name), ['daily_summary', 'close_quarter', 'claim_overdue', 'before_paying']) && /list_receivables[^]*send_reminder/.test(p('claim_overdue')) && p('claim_overdue').includes('check_action') && /quarter_status[^]*ask_supplier_invoice/.test(p('close_quarter')) && p('daily_summary').includes('whats_new'));
    }
    await hooks.idle();
    /* ── Lo visto en la revisión final ── */
    {
      const a = account(), inv = await issued(a), before = asks(a);
      const gone = await Promise.all([old(a, 'cancel_invoice', { id: 999999 }), old(a, 'cancel_invoice', { invoice_id: inv.id }), old(a, 'set_invoice_status', { id: 999999, status: 'paid' })]);
      ok('anular o cambiar una factura que no existe: 404, sin preguntar al dueño', () => gone.every(r => r.error === 'not_found') && asks(a) === before);
      const real = await old(a, 'cancel_invoice', { id: inv.id, reason: 'x' });
      await decide(a, real.approval_id);
      const done = await old(a, 'get_approval', { approval_id: real.approval_id });
      ok('anular una que existe: pregunta, y al aprobarlo queda anulada', () => done.status === 'done' && D.getInvoice(a.id, inv.id).status === 'cancelled');
      const ask = await old(a, 'set_cash_balance', { balance: 1 });
      await old(a, 'get_approval', { approval_id: ask.approval_id, wait_seconds: 1 });
      await call('POST', '/api/v1/agent/get_approval', { auth: a.key, body: { approval_id: ask.approval_id, wait_seconds: 1 } });
      await pause(50);
      const rows = getDB().prepare("SELECT path, ms FROM api_calls WHERE license_id = ? AND path LIKE '%get_approval' ORDER BY id DESC LIMIT 2").all(a.id);
      ok('el registro no cuenta como tiempo de respuesta lo que se espera al dueño', () => rows.length === 2 && rows.every(r => r.ms < 700) || (console.log('   ', json(rows)), false));
      const paid = TOOLS.find(t => t.name === 'add_ledger_entries').inputSchema.properties.entries.items.properties.paid;
      ok('add_ledger_entries dice que un gasto sin «paid» queda pagado', () => /true for expenses/.test(paid.description));
    }
  } finally {
    Modern.clock.now = now0; Object.assign(Appr.WAIT, WAIT0); global.fetch = saved.fetch;
    for (const [k, v] of Object.entries(saved.env)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
};
