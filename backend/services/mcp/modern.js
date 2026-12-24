/**
 * services/mcp/modern.js — S23: el MCP 2026-07-28 (sin `initialize`: cada petición dice su versión y lo que sabe hacer el cliente).
 * Va en el mismo POST /api/mcp que las versiones anteriores, que siguen igual en routes/mcp.js, de donde llegan las herramientas (`d`).
 *
 * El permiso del dueño dentro del chat: si el cliente sabe abrir una dirección, en vez del error owner_approval_required recibe
 * `input_required` con /app/permiso. Repite la llamada con `requestState` y aquí se espera la respuesta del dueño. Que el cliente
 * diga `accept` solo significa que ha abierto la página: lo único que cuenta es lo que el dueño pulse en Nokfi, con su sesión.
 */
'use strict';

const crypto = require('crypto');
const A = require('../../db/agents');
const Appr = require('../approvals');
const Ctl = require('../agents/control');
const Sec = require('../agents/secret');
const Extras = require('../agents/mcpExtras');
const { getCompanyProfile } = require('../../db/database');
const { ACTIONS } = require('../../utils/ownerEmails');
const { LOCALES } = require('../../utils/mailer');

const VERSION = '2026-07-28';
const META = 'io.modelcontextprotocol/';
const STATE_TTL = 10 * 60 * 1000;
const CHAT_MAX = 3 * 60 * 1000; // lo que se espera en total desde que el dueño abre la página
const LIST_TTL = 60 * 60 * 1000;
const NAMED = { 'tools/call': 'name', 'resources/read': 'uri', 'prompts/get': 'name' }; // lo que tiene que decir Mcp-Name
const clock = { now: () => Date.now() }; // las pruebas lo adelantan

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const metaVersion = (m) => (isObject(m?.params?._meta) ? m.params._meta[`${META}protocolVersion`] : undefined);

/** ¿Habla la 2026-07-28 o una posterior? Si no, todo sigue como siempre. */
function isModern(req, old) {
  const h = req.get('MCP-Protocol-Version') || '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(h) && h >= VERSION) return true;
  return [req.body].flat().some(m => { const v = metaVersion(m); return v !== undefined && !old.includes(v); });
}

const fail = (status, id, code, message, data) => ({ status, body: { jsonrpc: '2.0', id: typeof id === 'string' || typeof id === 'number' ? id : null, error: { code, message, ...(data ? { data } : {}) } } });

/** Mcp-Name puede venir como =?base64?…?= (UTF-8). null si no se entiende. */
function headerValue(v) {
  const b = /^=\?base64\?(.*)\?=$/.exec(v);
  if (!b) return v;
  const bytes = Buffer.from(b[1], 'base64');
  return bytes.toString('base64') === b[1] ? bytes.toString('utf8') : null;
}

/** Lo que hay que comprobar antes de hacer nada. → la respuesta de error, 202 si es un aviso, o null si todo está bien. */
function problem(req, supported, known) {
  const msg = req.body;
  if (Array.isArray(msg)) return fail(400, null, -32600, 'Batches are not supported in this protocol version');
  if (!isObject(msg) || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return fail(400, msg?.id, -32600, 'Invalid Request');
  if (msg.id === undefined) return { status: 202 };
  if (typeof msg.id !== 'string' && typeof msg.id !== 'number') return fail(400, null, -32600, 'Invalid Request: id must be a string or a number');
  const { id, method } = msg, version = metaVersion(msg), p = isObject(msg.params) ? msg.params : {};
  if (typeof version !== 'string' || !version) return fail(400, id, -32602, `Missing _meta["${META}protocolVersion"]`);
  if (!isObject(p._meta[`${META}clientCapabilities`])) return fail(400, id, -32602, `Missing _meta["${META}clientCapabilities"]`);
  const want = { 'MCP-Protocol-Version': version, 'Mcp-Method': method, ...(Object.hasOwn(NAMED, method) ? { 'Mcp-Name': p[NAMED[method]] } : {}) };
  for (const [name, value] of Object.entries(want)) {
    const got = req.get(name);
    if (got === undefined || got === '') return fail(400, id, -32020, `Missing header: ${name}`);
    if ((name === 'Mcp-Name' ? headerValue(got) : got) !== value) return fail(400, id, -32020, `Header ${name} does not match the request body`);
  }
  if (version !== VERSION) return fail(400, id, -32022, 'Unsupported protocol version', { supported, requested: version });
  if (!known.includes(method)) return fail(404, id, -32601, `Method not found: ${method}`);
  return null;
}

/* ── requestState: «esto es la repetición de aquello». No da permiso a nada. ── */
const callHash = (name, args, livemode) => crypto.createHash('sha256').update(Sec.canonical({ name, args, livemode: !!livemode })).digest('base64url');
const mac = (text) => crypto.createHmac('sha256', Sec.stateKey()).update(text).digest('base64url');
/** `t`: cuándo se preguntó. `w`: cuándo se empezó a esperar (null hasta el primer `accept`). `e`: cuándo caduca. */
function seal({ approval_id, key_id, hash, t, w = null }) {
  const now = clock.now(), text = Buffer.from(JSON.stringify({ v: 1, a: approval_id, k: key_id, h: hash, t: t ?? now, w, e: now + STATE_TTL })).toString('base64url');
  return `${text}.${mac(text)}`;
}
/** El estado si es nuestro, de esta clave, de esta misma llamada y no ha caducado; si no, null. */
function unseal(state, { key_id, hash }) {
  if (typeof state !== 'string' || state.length > 1000) return null;
  const [text, sig, more] = state.split('.');
  if (!text || !sig || more !== undefined) return null;
  const good = Buffer.from(mac(text)), got = Buffer.from(sig);
  if (good.length !== got.length || !crypto.timingSafeEqual(good, got)) return null;
  const s = JSON.parse(Buffer.from(text, 'base64url').toString('utf8'));
  return s.v === 1 && s.k === key_id && s.h === hash && s.e > clock.now() ? s : null;
}

/* ── La pregunta, en el idioma del dueño: qué y cuánto, sin nombres ── */
const ASK = {
  es: (x) => `Nokfi necesita tu permiso: ${x}. Se abrirá Nokfi para que lo revises.`,
  en: (x) => `Nokfi needs your permission: ${x}. Nokfi will open so you can review it.`,
  fr: (x) => `Nokfi a besoin de votre permission : ${x}. Nokfi s’ouvrira pour que vous puissiez vérifier.`,
  de: (x) => `Nokfi braucht deine Erlaubnis: ${x}. Nokfi öffnet sich, damit du es prüfen kannst.`,
  it: (x) => `Nokfi ha bisogno del tuo permesso: ${x}. Si aprirà Nokfi per farti controllare.`,
  pl: (x) => `Nokfi potrzebuje Twojej zgody: ${x}. Otworzy się Nokfi, aby można było to sprawdzić.`
};
function question(license, a) {
  const l = getCompanyProfile(license.id)?.lang, lang = Object.hasOwn(ASK, l) ? l : 'es';
  const amount = typeof a.amount === 'number' ? ` · ${a.amount.toLocaleString(LOCALES[lang], { style: 'currency', currency: 'EUR' })}` : '';
  return ASK[lang](`${ACTIONS[lang][a.tool] || a.tool}${amount}`);
}
const askInput = (license, a, state) => ({ inputRequests: { owner_approval: { method: 'elicitation/create', params: { mode: 'url', url: Appr.approveUrl(a.id), message: question(license, a) } } }, requestState: state });

/**
 * tools/call. → { out } (el resultado de la herramienta), { input } (falta el dueño) o { invalid } (requestState que no vale).
 * `out` va siempre: es lo que se apunta en el registro de llamadas.
 */
async function callTool(req, p, args, d) {
  const { license, apiKey, livemode } = req, key_id = apiKey.id, hash = callHash(p.name, args, livemode);
  const canOpen = isObject(p._meta[`${META}clientCapabilities`].elicitation?.url);
  const state = p.requestState === undefined ? null : unseal(p.requestState, { key_id, hash });
  if (p.requestState !== undefined && !state) return { invalid: true, out: { status: 400, body: { error: 'invalid_request_state' } } };

  if (state) {
    const id = state.a, still = () => { const a = A.getApproval(license.id, id), out = Ctl.pendingAnswer(a); return { a, out }; };
    if (!Appr.settled(license.id, id)) {
      const action = p.inputResponses?.owner_approval?.action;
      if (action === 'decline' || action === 'cancel') return { out: still().out };
      if (action !== 'accept' && state.w === null) {
        const { a, out } = still();
        return canOpen ? { out, input: askInput(license, a, seal({ approval_id: id, key_id, hash, t: state.t })) } : { out };
      }
      const w = state.w ?? clock.now(), left = w + CHAT_MAX - clock.now();
      const end = left > 0 ? await Appr.waitFor(license.id, id, left, { key_id, res: req.res }) : 'timeout';
      if (end === 'timeout' && w + CHAT_MAX > clock.now()) return { out: still().out, input: { requestState: seal({ approval_id: id, key_id, hash, t: state.t, w }) } };
      if (end !== 'settled') return { out: still().out }; // tres minutos, demasiadas esperas o el cliente ha colgado: aquí no se hace nada más
    }
    // Decidido. Si ya está hecho, el resultado es el de ESE permiso: repetir la llamada entera podría encontrar los datos ya cambiados.
    if (!Appr.keyWorks(license.id, id) && A.getApproval(license.id, id)) return { out: Appr.revoked };
    const s = A.approvalStatus(license.id, key_id, id);
    if (s?.status === 'rejected') return { out: Ctl.rejectedAnswer(id) };
    if (s?.status === 'done') return { out: await d.callTool(req, p.name, args, { done: () => A.resultOf(key_id, id) || { status: 200, body: s } }) };
  }

  const out = await d.callTool(req, p.name, args, { chat: canOpen });
  if (!canOpen || out?.body?.error !== 'owner_approval_required') return { out };
  const a = A.getApproval(license.id, out.body.approval_id);
  return { out, input: askInput(license, a, seal({ approval_id: a.id, key_id, hash })) };
}

/** Una petición de la 2026-07-28, ya comprobada. → { status, body } */
async function handle(req, d) {
  const { id, method, params: p } = req.body;
  const done = (result, resultType = 'complete') => ({ status: 200, body: { jsonrpc: '2.0', id, result: { resultType, ...result, _meta: { [`${META}serverInfo`]: d.serverInfo } } } });
  const list = (result) => done({ ...result, ttlMs: LIST_TTL, cacheScope: 'private' }); // private: depende de la clave y de ?tools=
  switch (method) {
    case 'server/discover': return list({ supportedVersions: d.supported, capabilities: d.capabilities, instructions: d.instructions });
    case 'tools/list': return list({ tools: req.toolset });
    case 'resources/list': return list({ resources: Extras.RESOURCES });
    case 'resources/templates/list': return list({ resourceTemplates: [] });
    case 'prompts/list': return list({ prompts: Extras.PROMPTS });
    case 'prompts/get': { const r = Extras.getPrompt(p.name); return r ? done(r) : fail(200, id, -32602, `Unknown prompt: ${p.name}`); }
    case 'resources/read': { const out = await d.readResource(req, p.uri); return out ? done({ ...out.body, ttlMs: 0, cacheScope: 'private' }) : fail(200, id, -32602, 'Resource not found'); }
    case 'tools/call': {
      const args = isObject(p.arguments) ? p.arguments : {};
      let r = {};
      await d.logged(req, p.name, async () => { r = await callTool(req, p, args, d); return r.out; });
      if (r.invalid) return fail(200, id, -32602, 'Invalid or expired requestState');
      if (r.input) return done(r.input, 'input_required');
      return r.out ? done(d.withLink(req, p.name, r.out)) : fail(200, id, -32602, `Unknown tool: ${p.name}`);
    }
  }
}
const METHODS = ['server/discover', 'tools/list', 'tools/call', 'resources/list', 'resources/templates/list', 'resources/read', 'prompts/list', 'prompts/get'];

module.exports = { VERSION, CHAT_MAX, METHODS, clock, isModern, problem, handle, seal, unseal, callHash, isObject };
