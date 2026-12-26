/**
 * test/fixtures/mcp-legacy.js — S23, pieza 4: la tanda de peticiones de las versiones del MCP con `initialize`.
 * mcp-legacy.json son las respuestas del servidor ANTES de hablar la 2026-07-28 (commit 7650c96); session23-chat.tests.js repite
 * la tanda y las compara. Lo que cambia solo (números, fechas y enlaces) se tapa; el catálogo se guarda como huellas.
 */
'use strict';

const http = require('http'), crypto = require('crypto');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 24);

/** Petición tal cual: estado, tipo y el texto de la respuesta, sin interpretar. */
const raw = (port, method, { key, headers = {}, body, path = '/api/mcp' } = {}) => new Promise((resolve, reject) => {
  const text = body === undefined ? null : typeof body === 'string' ? body : JSON.stringify(body);
  const r = http.request({ host: '127.0.0.1', port, path, method, headers: { ...(text !== null ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(text) } : {}), ...(key ? { Authorization: `Bearer ${key}` } : {}), ...headers } }, (res) => {
    let b = ''; res.on('data', d => { b += d; }); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: b }));
  });
  r.on('error', reject); if (text !== null) r.write(text); r.end();
});

const hide = (s) => s.replace(/(approval_id\\?":)\d+/g, '$1N').replace(/\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(\.\d+)?Z?/g, 'FECHA').replace(/https?:[^"\\]*\/files\/download\/[\w.-]+/g, 'ENLACE').replace(/F20\d\d-/g, 'F-');
const m = (id, method, params) => ({ jsonrpc: '2.0', ...(id === undefined ? {} : { id }), method, ...(params === undefined ? {} : { params }) });
const use = (name, args = {}, id = 7) => m(id, 'tools/call', { name, arguments: args });

/** `invoice`: una factura emitida de la cuenta. → { nombre: respuesta } */
async function battery({ port, key, invoice }) {
  const V = (v) => ({ 'MCP-Protocol-Version': v }), out = {};
  const go = async (name, body, o = {}) => { const r = await raw(port, o.method || 'POST', { key, body, ...o }); out[name] = { status: r.status, type: r.headers['content-type'] || '', allow: r.headers.allow || '', text: hide(r.text) }; return r; };
  for (const v of ['2025-11-25', '2025-06-18', '2025-03-26', '1999-01-01', '2026-07-28']) await go(`initialize ${v}`, m(1, 'initialize', { protocolVersion: v, capabilities: { elicitation: { url: {} } }, clientInfo: { name: 'x', version: '1' } }));
  await go('initialize sin nada', m('a', 'initialize'));
  await go('ping', m(2, 'ping')); await go('ping con id de texto', m('dos', 'ping', {}), { headers: V('2025-11-25') });
  await go('tools/list', m(3, 'tools/list')); await go('tools/list con _meta', m(3, 'tools/list', { _meta: { progressToken: 1 } }), { headers: V('2025-06-18') });
  await go('resources/list', m(3, 'resources/list')); await go('resources/templates/list', m(3, 'resources/templates/list')); await go('prompts/list', m(3, 'prompts/list'));
  await go('prompts/get', m(4, 'prompts/get', { name: 'before_paying' })); await go('prompts/get que no existe', m(4, 'prompts/get', { name: 'nada' }));
  await go('resources/read', m(4, 'resources/read', { uri: 'nokfi://owner/rules' })); await go('resources/read que no existe', m(4, 'resources/read', { uri: 'nokfi://nada' }));
  await go('método que no existe', m(5, 'nada/raro', {})); await go('server/discover sin _meta', m(5, 'server/discover', {})); await go('subscriptions/listen', m(5, 'subscriptions/listen', {}));
  await go('sin jsonrpc', { id: 6, method: 'ping' }); await go('sin método', { jsonrpc: '2.0', id: 6 });
  await go('notificación', m(undefined, 'notifications/initialized')); await go('id null', m(null, 'ping'));
  await go('lote', [m(1, 'ping'), m(undefined, 'notifications/initialized'), use('validate_tax_id', { value: 'B12345674' }, 2), m(3, 'nada')]);
  await go('lote de avisos', [m(undefined, 'notifications/initialized')]); await go('lote vacío', []);
  await go('herramienta', use('calculate_vat', { amount: 100 })); await go('herramienta con error', use('calculate_vat', { amount: 'x' })); await go('herramienta que no existe', use('nada'));
  await go('documento', use('get_document_link', { invoice_id: invoice })); await go('documento con enlace', use('get_document_link', { invoice_id: invoice }), { headers: V('2025-06-18') });
  const ask = await go('permiso', use('set_cash_balance', { balance: 100 })), id = JSON.parse(JSON.parse(ask.text).result.content[0].text).approval_id;
  await go('permiso repetido', use('set_cash_balance', { balance: 100 }), { headers: V('2025-11-25') });
  await go('get_approval pendiente', use('get_approval', { approval_id: id })); await go('get_approval que no existe', use('get_approval', { approval_id: 999999999 }));
  await go('sin clave', m(1, 'ping'), { key: undefined }); await go('GET', undefined, { method: 'GET' }); await go('DELETE', undefined, { method: 'DELETE' });
  for (const k of ['tools/list', 'tools/list con _meta']) {
    const o = JSON.parse(out[k].text), { tools, ...rest } = o.result;
    out[k].text = JSON.stringify({ ...o, result: rest }); out[k].tools = Object.fromEntries(tools.map(t => { const { title: _t, ...annotations } = t.annotations; return [t.name, sha(JSON.stringify({ ...t, annotations }))]; })); // annotations.title es posterior a la grabación: fuera de la huella
  }
  return out;
}

module.exports = { battery, raw, m, use };
