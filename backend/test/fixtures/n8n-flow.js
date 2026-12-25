/**
 * test/fixtures/n8n-flow.js — S23, pieza 5: un n8n diminuto, lo justo para ejecutar las plantillas de
 * frontend/public/templates/n8n contra el servidor de pruebas, y para leer el nodo sin compilarlo.
 *
 *   runFlow(wf, { input, key, stubs, memory, onWait })   ejecuta un flujo; las peticiones a nokfi.app van a `base`
 *   nodeDescriptions(dir)                                la descripción de los dos nodos, desde el TypeScript
 */
'use strict';

const fs = require('fs'), path = require('path');
const AsyncFunction = (async () => {}).constructor;
const PUBLIC = 'https://nokfi.app';

/** `={{ … }}` → el valor; texto con {{ … }} dentro → texto; lo demás, tal cual. */
function evaluate(raw, scope) {
  if (typeof raw !== 'string' || !raw.startsWith('=')) return raw;
  const value = (code) => new Function(...Object.keys(scope), `return (${code});`)(...Object.values(scope));
  const whole = /^=\{\{((?:(?!\}\}).)*)\}\}$/s.exec(raw);
  return whole ? value(whole[1]) : raw.slice(1).replace(/\{\{(.*?)\}\}/gs, (_, code) => value(code));
}

/**
 * `input`: lo que da el primer nodo. `stubs`: { tipo: (items, nodo) → items } para los de fuera (Telegram, Gmail…).
 * Cada ítem recuerda por dónde ha pasado (`trail`), como los pares de n8n: de ahí salen $('Nodo').item e itemMatching().
 * → { ran: { nodo: [ítems de todas sus salidas] }, requests, error }
 */
async function runFlow(wf, { input, key, base, stubs = {}, memory = {}, onWait = async () => {}, fetch = global.fetch }) {
  const nodes = new Map(wf.nodes.map(n => [n.name, n])), ran = {}, requests = [];
  const outsOf = (name) => (wf.connections[name]?.main || []).map(o => (o || []).map(x => x.node));
  const fed = new Set(Object.keys(wf.connections).flatMap(n => outsOf(n).flat()));
  const first = wf.nodes.find(n => !fed.has(n.name));
  const scopeOf = (items, i) => ({
    $json: items[i]?.json, $binary: items[i]?.binary, $input: { all: () => items, first: () => items[0], item: items[i] }, $getWorkflowStaticData: () => memory,
    $: (name) => {
      if (!nodes.has(name)) throw new Error(`No existe el nodo «${name}»`);
      const of = (k) => { const it = items[k]?.trail?.[name]; if (!it) throw new Error(`Sin pareja en «${name}»`); return it; };
      return { get item() { return of(i); }, itemMatching: of, all: () => ran[name], first: () => ran[name][0] };
    }
  });

  async function http(n, items, i) {
    const p = n.parameters, s = scopeOf(items, i), url = String(evaluate(p.url, s));
    if (!url.startsWith(`${PUBLIC}/api/v1/`)) throw new Error(`Dirección rara: ${url}`);
    if (p.authentication !== 'genericCredentialType' || p.genericAuthType !== 'httpBearerAuth') throw new Error('Sin credencial Bearer');
    const headers = { Authorization: `Bearer ${key}` }; let body;
    if (p.sendHeaders) for (const h of p.headerParameters.parameters) headers[h.name] = String(evaluate(h.value, s));
    if (p.sendBody && p.contentType === 'binaryData') { const b = items[i].binary[p.inputDataFieldName]; body = b.buffer; headers['Content-Type'] = b.mimeType; }
    else if (p.sendBody) { if (p.specifyBody !== 'json') throw new Error('Cuerpo sin JSON'); body = evaluate(p.jsonBody, s); JSON.parse(body); headers['Content-Type'] = 'application/json'; }
    const r = await fetch(url.replace(PUBLIC, base), { method: p.method || 'GET', headers, body }), text = await r.text();
    let json; try { json = JSON.parse(text); } catch { json = { data: text }; }
    requests.push({ node: n.name, method: p.method || 'GET', path: url.replace(`${PUBLIC}/api/v1`, ''), status: r.status, headers, body: typeof body === 'string' ? JSON.parse(body) : undefined, answer: json });
    if (r.ok || p.options?.response?.response?.neverError) return [0, json];
    if (n.onError === 'continueErrorOutput') return [1, { ...items[i].json, error: json.message || json.error }];
    throw new Error(`${n.name}: ${r.status} ${text.slice(0, 200)}`);
  }

  /** → una lista de ítems por salida. */
  async function run(n, items) {
    const type = n.type.replace('n8n-nodes-base.', ''), p = n.parameters, outs = [[], []];
    const from = (i, item) => ({ ...item, trail: { ...items[i]?.trail } });
    if (stubs[type]) return [(await stubs[type](items, n, (raw, i) => evaluate(raw, scopeOf(items, i)))).map((x, i) => from(Math.min(i, items.length - 1), x))];
    if (type === 'code') {
      const s = scopeOf(items, 0), helpers = { getBinaryDataBuffer: async (i, k) => items[i].binary[k].buffer };
      const out = await new AsyncFunction(...Object.keys(s), p.jsCode).call({ helpers }, ...Object.values(s));
      if (!Array.isArray(out) || out.some(x => !x || typeof x.json !== 'object')) throw new Error(`${n.name}: no devuelve ítems`);
      return [out.map((x, i) => { const at = x.pairedItem?.item ?? x.pairedItem ?? (items.length === 1 ? 0 : i); return { json: x.json, binary: x.binary, trail: { ...items[at]?.trail } }; })];
    }
    if (type === 'httpRequest') { for (let i = 0; i < items.length; i++) { const [k, json] = await http(n, items, i); outs[k].push(from(i, { json, binary: undefined })); } return outs; }
    const holds = (c, i) => c.conditions.every(x => evaluate(x.leftValue, scopeOf(items, i)) === true);
    if (type === 'if') { items.forEach((it, i) => outs[holds(p.conditions, i) ? 0 : 1].push(from(i, it))); return outs; }
    if (type === 'switch') {
      const rules = p.rules.values, sw = Array.from({ length: rules.length + 1 }, () => []);
      items.forEach((it, i) => { const k = rules.findIndex(r => holds(r.conditions, i)); sw[k < 0 ? rules.length : k].push(from(i, it)); });
      return sw;
    }
    if (type === 'stopAndError') throw new Error(evaluate(p.errorMessage, scopeOf(items, 0)));
    if (type === 'wait') { await onWait(); return [items.map((it, i) => from(i, it))]; }
    if (type === 'noOp') return [items.map((it, i) => from(i, it))];
    throw new Error(`Nodo sin imitar: ${type}`);
  }

  let error = null;
  const queue = [[first, input.map(x => ({ ...x, trail: {} }))]];
  try {
    for (let steps = 0; queue.length; steps++) {
      if (steps > 60) throw new Error('El flujo no acaba');
      const [n, items] = queue.shift(), outs = n === first ? (stubs[n.type.replace('n8n-nodes-base.', '')] ? await run(n, items) : [items]) : await run(n, items);
      outs.forEach(list => list.forEach(it => { it.trail = { ...it.trail, [n.name]: it }; }));
      ran[n.name] = [...(ran[n.name] || []), ...outs.flat()];
      outsOf(n.name).forEach((next, k) => { if (outs[k]?.length) for (const to of next) queue.push([nodes.get(to), outs[k]]); });
    }
  } catch (e) { error = e; }
  const clean = Object.fromEntries(Object.entries(ran).map(([k, v]) => [k, v.map(({ json, binary }) => ({ json, ...(binary ? { binary } : {}) }))]));
  return { ran: clean, requests, error, memory };
}

/** Lee el nodo desde su TypeScript: Node quita los tipos (22.13 o más nuevo) y `n8n-workflow` es de mentira. */
function nodeDescriptions(dir) {
  const { stripTypeScriptTypes } = require('module'), cache = new Map();
  if (!stripTypeScriptTypes) throw new Error('Para leer el nodo de n8n sin compilarlo hace falta Node 22.13 o más nuevo');
  const { emitWarning } = process;
  const load = (file) => {
    if (cache.has(file)) return cache.get(file);
    const exports = {}; cache.set(file, exports);
    process.emitWarning = () => {}; let js;
    try { js = stripTypeScriptTypes(fs.readFileSync(file, 'utf8')); } finally { process.emitWarning = emitWarning; }
    const names = [...js.matchAll(/^export (?:async )?(?:const|class|function) (\w+)/gm)].map(m => m[1]);
    js = js.replace(/^import \{([^}]*)\} from '([^']+)';/gm, (_, what, from) => `const {${what}} = need('${from}');`).replace(/^export /gm, '') + `\n${names.map(x => `out.${x} = ${x};`).join('\n')}`;
    new Function('need', 'out', js)((from) => (from === 'n8n-workflow' ? { NodeConnectionTypes: { Main: 'main' }, NodeOperationError: Error, NodeApiError: Error, sleep: async () => {} }
      : from.startsWith('.') ? load(path.join(path.dirname(file), `${from}.ts`)) : require(from)), exports);
    return exports;
  };
  const one = (name) => new (load(path.join(dir, name, `${name}.node.ts`))[name])().description;
  return { nokfi: one('Nokfi'), nokfiTrigger: one('NokfiTrigger') };
}

module.exports = { runFlow, nodeDescriptions };
