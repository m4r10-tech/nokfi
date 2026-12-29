/**
 * routes/oauth.js — sesión 20 (fase 9): OAuth 2.1 para el servidor MCP
 * (especificación de autorización de MCP 2026-07-28).
 *
 *   Metadatos (públicos, CORS abierto)
 *     GET  /.well-known/oauth-protected-resource            RFC 9728
 *     GET  /.well-known/oauth-protected-resource/api/mcp    RFC 9728 (ruta del recurso)
 *     GET  /.well-known/oauth-authorization-server          RFC 8414
 *   Servidor de autorización
 *     GET  /oauth/authorize    valida y lleva a la pantalla de permiso (/conectar?req=…)
 *     POST /oauth/token        authorization_code (PKCE S256) y refresh_token (rota)
 *     POST /oauth/register     DCR (RFC 7591), por compatibilidad
 *     POST /oauth/revoke       RFC 7009
 *   Pantalla de permiso y gestión (sesión web)
 *     GET    /api/oauth/request/:id           quién pide y qué propone
 *     POST   /api/oauth/request/:id/approve   { levels, max_amount, name } → { redirect_to }
 *     POST   /api/oauth/request/:id/deny      → { redirect_to } con error=access_denied
 *     GET    /api/oauth/connections
 *     DELETE /api/oauth/connections/:id       corta al momento
 *
 * Cada conexión aprobada es una fila de api_keys (oauth = 1, sin clave visible;
 * modo prueba si el plan es Mini) con su perfil de agente: niveles, máximo y
 * nombre de la S19 valen igual. Los tokens solo valen en /api/mcp (audiencia).
 *
 * CSRF: la sesión web va en Authorization (nunca en cookies) y CORS rechaza los
 * orígenes ajenos (403 origin_not_allowed), así que una web de fuera no puede
 * aprobar por el dueño (ver la nota de CSRF en server.js).
 */

'use strict';

const express = require('express');
const crypto = require('crypto');
const rateLimit = require('../utils/rateLimit');
const O = require('../db/oauth');
const Cl = require('../services/oauth/clients');
const A = require('../db/agents');
const { requireLicense } = require('../middleware/requireLicense');
const { requireApiKey, acceptKey, API_PLANS } = require('../middleware/requireApiKey');
const { API_KEY_PREFIX, API_TEST_PREFIX } = require('../db/apikeys');
const { getDB, audit } = require('../db/database');
const { sanitizeFreeText } = require('../utils/sanitize');
const { securityNotice } = require('../utils/securityEmails');
const safe = require('../utils/safeRoute');

const SCOPES = ['nokfi:read', 'nokfi:write'];
const WRITE_SCOPE = 'nokfi:write';
const isProduction = () => process.env.NODE_ENV === 'production';

/** https://nokfi.app en producción (APP_PUBLIC_URL); http://localhost:<puerto> en local. */
function issuer() {
  const u = process.env.APP_PUBLIC_URL || (isProduction() ? 'https://nokfi.app' : `http://localhost:${process.env.PORT || 3001}`);
  return u.replace(/\/+$/, '');
}
const resource = () => `${issuer()}/api/mcp`;
const resourceMetadataUrl = () => `${issuer()}/.well-known/oauth-protected-resource/api/mcp`;

function protectedResourceMetadata() {
  return {
    resource: resource(),
    authorization_servers: [issuer()],
    scopes_supported: SCOPES,
    bearer_methods_supported: ['header'],
    resource_name: 'Nokfi',
    resource_documentation: `${issuer()}/docs/api`
  };
}

function authorizationServerMetadata() {
  const b = issuer();
  return {
    issuer: b,
    authorization_endpoint: `${b}/oauth/authorize`,
    token_endpoint: `${b}/oauth/token`,
    registration_endpoint: `${b}/oauth/register`,
    revocation_endpoint: `${b}/oauth/revoke`,
    scopes_supported: SCOPES,
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    revocation_endpoint_auth_methods_supported: ['none'],
    client_id_metadata_document_supported: true,
    authorization_response_iss_parameter_supported: true,
    service_documentation: `${b}/docs/api`
  };
}

/** WWW-Authenticate del recurso MCP (RFC 6750 + RFC 9728). */
function wwwAuthenticate(error) {
  const parts = [];
  if (error) parts.push(`error="${error}"`);
  parts.push(`resource_metadata="${resourceMetadataUrl()}"`, `scope="${SCOPES.join(' ')}"`);
  return `Bearer ${parts.join(', ')}`;
}

/* ════════════ Metadatos ════════════ */
const wellKnown = express.Router();
const meta = (fn) => (_req, res) => res.set('Cache-Control', 'public, max-age=3600').json(fn());
wellKnown.get(['/oauth-protected-resource', '/oauth-protected-resource/api/mcp'], meta(protectedResourceMetadata));
wellKnown.get('/oauth-authorization-server', meta(authorizationServerMetadata));

/* ════════════ /api/mcp: clave nk_ o token OAuth ════════════ */
/**
 * Sin credenciales: 401 + WWW-Authenticate (así el cliente descubre OAuth).
 * Clave nk_: requireApiKey, igual que siempre. Token OAuth: solo si es de acceso,
 * vivo y emitido para este recurso; luego, lo mismo que una clave (acceptKey).
 */
function mcpAuth(req, res, next) {
  const h = req.headers.authorization || '';
  const plain = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  if (plain.startsWith(API_KEY_PREFIX) || plain.startsWith(API_TEST_PREFIX)) return requireApiKey(req, res, next);
  if (!plain) {
    res.set('WWW-Authenticate', wwwAuthenticate());
    return res.status(401).json({ error: 'invalid_api_key', message: 'Clave de API no válida.' });
  }
  const t = O.findAccessToken(plain);
  if (!t || t.resource !== resource()) {
    res.set('WWW-Authenticate', wwwAuthenticate('invalid_token'));
    return res.status(401).json({ error: plain.startsWith(O.ACCESS_PREFIX) ? 'invalid_token' : 'invalid_api_key', message: 'Token no válido o caducado.' });
  }
  const key = getDB().prepare('SELECT * FROM api_keys WHERE id = ?').get(t.key_id);
  if (!key || key.revoked_at) {
    res.set('WWW-Authenticate', wwwAuthenticate('invalid_token'));
    return res.status(401).json({ error: 'invalid_token', message: 'Esta conexión se ha cortado.' });
  }
  req.oauth = { connection_id: t.connection_id, scope: t.scope.split(' ') };
  return acceptKey(key, req, res, next);
}

/** 403 por falta de permiso del token (RFC 6750 §3.1). */
function insufficientScope(res) {
  res.set('WWW-Authenticate', wwwAuthenticate('insufficient_scope'));
  return res.status(403).json({ error: 'insufficient_scope', message: 'Esta conexión es de solo lectura. Vuelve a conectar la app con permiso de escritura.', scope: SCOPES.join(' ') });
}

/* ════════════ Servidor de autorización ════════════ */
const oauth = express.Router();

const appUrl = (p) => `${issuer()}${p}`;
/** Vuelta al cliente con parámetros + iss (RFC 9207). Conserva la query de la redirect_uri. */
function backTo(redirect_uri, params) {
  const u = new URL(redirect_uri);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') u.searchParams.set(k, String(v));
  u.searchParams.set('iss', issuer());
  return u.href;
}

/** Ámbitos pedidos → concedidos (los desconocidos se ignoran; sin ninguno, todos). */
function grantScope(raw) {
  const asked = String(raw || '').split(/\s+/).filter(s => SCOPES.includes(s));
  return (asked.length ? SCOPES.filter(s => asked.includes(s)) : SCOPES).join(' ');
}
/** S23: sin la consulta, porque la app se conecta a /api/mcp?tools=… y es el mismo recurso. */
const sameResource = (r) => typeof r === 'string' && [resource(), `${resource()}/`].includes(r.split('?')[0]);
const B64URL43 = /^[A-Za-z0-9_-]{43}$/;
const VERIFIER = /^[A-Za-z0-9._~-]{43,128}$/;
const s256 = (v) => crypto.createHash('sha256').update(v).digest('base64url');
const one = (v) => (Array.isArray(v) ? undefined : v); // parámetro repetido = no válido

oauth.get('/authorize', safe(async (req, res) => {
  const q = Object.fromEntries(Object.entries(req.query).map(([k, v]) => [k, one(v)]));
  const toScreen = (error) => res.redirect(302, appUrl(`/conectar?error=${encodeURIComponent(error)}`));
  const found = await Cl.resolveClient(q.client_id);
  if (found.error) return toScreen(found.error);
  const client = found.client;
  // Sin una redirect_uri de confianza no se redirige a ningún sitio.
  if (typeof q.redirect_uri !== 'string' || !Cl.redirectMatches(client.redirect_uris, q.redirect_uri)) return toScreen('invalid_redirect_uri');
  const fail = (error, error_description) => res.redirect(302, backTo(q.redirect_uri, { error, error_description, state: q.state }));
  if (q.state !== undefined && (typeof q.state !== 'string' || q.state.length > 1000)) return fail('invalid_request', 'state too long');
  if (q.response_type !== 'code') return fail('unsupported_response_type', 'Only response_type=code');
  if (q.code_challenge_method !== 'S256' || !B64URL43.test(q.code_challenge || '')) return fail('invalid_request', 'PKCE with code_challenge_method=S256 is required');
  if (q.resource !== undefined && !sameResource(q.resource)) return fail('invalid_target', `resource must be ${resource()}`);
  const id = O.createRequest({ client, redirect_uri: q.redirect_uri, state: q.state, code_challenge: q.code_challenge, scope: grantScope(q.scope), resource: resource() });
  res.redirect(302, appUrl(`/conectar?req=${encodeURIComponent(id)}`));
}));

function tokenError(res, error, error_description, status = 400) {
  return res.status(status).set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' }).json({ error, error_description });
}
function tokenOk(res, t) {
  return res.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' }).json({ access_token: t.access_token, token_type: 'Bearer', expires_in: t.expires_in, refresh_token: t.refresh_token, scope: t.scope });
}
/** La conexión sigue viva (no cortada desde la web ni su clave revocada). */
function connectionAlive(id) {
  const c = O.getConnection(id);
  return c && !c.revoked_at && !c.key_revoked_at ? c : null;
}

oauth.post('/token', (req, res) => {
  const b = req.body && typeof req.body === 'object' ? Object.fromEntries(Object.entries(req.body).map(([k, v]) => [k, typeof v === 'string' ? v : undefined])) : {};
  if (b.resource !== undefined && !sameResource(b.resource)) return tokenError(res, 'invalid_target', `resource must be ${resource()}`);
  if (b.grant_type === 'authorization_code') {
    if (!b.code || !b.redirect_uri || !b.client_id || !VERIFIER.test(b.code_verifier || '')) return tokenError(res, 'invalid_request', 'code, redirect_uri, client_id and code_verifier are required');
    const used = O.useCode(b.code);
    if (!used) return tokenError(res, 'invalid_grant', 'Invalid or expired code');
    if (used.reused) {
      // Un código usado dos veces: alguien lo ha robado. Se corta la conexión.
      O.revokeConnection(used.connection_id);
      audit('OAUTH_CODE_REUSED', { ip: req.ip, detail: `connection=${used.connection_id}` });
      return tokenError(res, 'invalid_grant', 'Code already used');
    }
    const c = used.code;
    if (c.client_id !== b.client_id || c.redirect_uri !== b.redirect_uri) return tokenError(res, 'invalid_grant', 'client_id or redirect_uri does not match');
    if (s256(b.code_verifier) !== c.code_challenge) return tokenError(res, 'invalid_grant', 'PKCE verification failed');
    if (!connectionAlive(c.connection_id)) return tokenError(res, 'invalid_grant', 'Connection revoked');
    return tokenOk(res, O.issueTokens({ connection_id: c.connection_id, client_id: c.client_id, scope: c.scope, resource: c.resource }));
  }
  if (b.grant_type === 'refresh_token') {
    if (!b.refresh_token) return tokenError(res, 'invalid_request', 'refresh_token is required');
    // Tanda 3: client_id y scope se comprueban ANTES de gastar el refresco. Si no, una petición
    // equivocada lo gastaba y, cuando la app legítima lo usaba, parecía un robo y se cortaba la conexión.
    const peek = O.findAnyToken(b.refresh_token);
    if (peek && peek.kind === 'refresh') {
      if (b.client_id !== undefined && b.client_id !== peek.client_id) return tokenError(res, 'invalid_grant', 'client_id does not match');
      if (b.scope !== undefined) {
        const asked = b.scope.split(/\s+/).filter(Boolean);
        if (!asked.length || asked.some(s => !String(peek.scope || '').split(' ').includes(s))) return tokenError(res, 'invalid_scope', 'Scope wider than granted');
      }
    }
    const used = O.useRefreshToken(b.refresh_token);
    if (!used) return tokenError(res, 'invalid_grant', 'Invalid or expired refresh token');
    if (used.reused) {
      // Reutilizar un refresco ya rotado = robo: se corta la conexión entera.
      O.revokeConnection(used.connection_id);
      audit('OAUTH_REFRESH_REUSED', { ip: req.ip, detail: `connection=${used.connection_id}` });
      return tokenError(res, 'invalid_grant', 'Refresh token already used');
    }
    const t = used.token;
    if (b.client_id !== undefined && b.client_id !== t.client_id) return tokenError(res, 'invalid_grant', 'client_id does not match');
    let scope = t.scope;
    if (b.scope !== undefined) {
      const asked = b.scope.split(/\s+/).filter(Boolean);
      if (!asked.length || asked.some(s => !t.scope.split(' ').includes(s))) return tokenError(res, 'invalid_scope', 'Scope wider than granted');
      scope = SCOPES.filter(s => asked.includes(s)).join(' ');
    }
    if (!connectionAlive(t.connection_id)) return tokenError(res, 'invalid_grant', 'Connection revoked');
    return tokenOk(res, O.issueTokens({ connection_id: t.connection_id, client_id: t.client_id, scope, resource: t.resource }));
  }
  return tokenError(res, 'unsupported_grant_type', 'Use authorization_code or refresh_token');
});

/* RFC 7009: siempre 200. Revocar el refresco corta la conexión (el cliente «sale»). */
oauth.post('/revoke', (req, res) => {
  const token = typeof req.body?.token === 'string' ? req.body.token : '';
  const clientId = typeof req.body?.client_id === 'string' ? req.body.client_id : undefined;
  const t = token ? O.findAnyToken(token) : null;
  if (t && (clientId === undefined || clientId === t.client_id)) {
    if (t.kind === 'refresh') {
      O.revokeConnection(t.connection_id);
      audit('OAUTH_REVOKED_BY_CLIENT', { ip: req.ip, detail: `connection=${t.connection_id}` });
    } else O.deleteToken(token);
  }
  res.set('Cache-Control', 'no-store').status(200).json({});
});

/* Límites por IP en producción. El backend de Claude (y de otros clientes en la nube) llama desde
   unas pocas IP compartidas: con 300 y 20 todos sus usuarios se quedarían sin cupo a la vez. */
const LIMITS = { oauthPer15min: 3000, registerPerHour: 200 };

/* DCR (RFC 7591): solo clientes públicos (sin secreto) con PKCE. */
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: () => (isProduction() ? LIMITS.registerPerHour : 1000),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'rate_limited', error_description: 'Too many registrations. Try again later.' }
});
oauth.post('/register', registerLimiter, (req, res) => {
  const b = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  const bad = (error_description) => res.status(400).json({ error: 'invalid_client_metadata', error_description });
  const uris = b.redirect_uris;
  if (!Array.isArray(uris) || !uris.length || uris.length > 10 || !uris.every(Cl.validRedirectUri)) return res.status(400).json({ error: 'invalid_redirect_uri', error_description: 'redirect_uris: 1-10 https, http://localhost or app URIs' });
  if ((b.token_endpoint_auth_method ?? 'none') !== 'none') return bad('Only token_endpoint_auth_method=none (public clients with PKCE)');
  const grants = b.grant_types ?? ['authorization_code', 'refresh_token'];
  if (!Array.isArray(grants) || !grants.every(g => ['authorization_code', 'refresh_token'].includes(g))) return bad('grant_types: authorization_code, refresh_token');
  const types = b.response_types ?? ['code'];
  if (!Array.isArray(types) || !types.every(t => t === 'code')) return bad('response_types: code');
  const client = O.createClient({ client_name: Cl.text(b.client_name, 100), logo_uri: Cl.httpsUrl(b.logo_uri), client_uri: Cl.httpsUrl(b.client_uri), redirect_uris: uris });
  audit('OAUTH_CLIENT_REGISTERED', { ip: req.ip, detail: `client=${client.client_id}` });
  res.status(201).set('Cache-Control', 'no-store').json({
    client_id: client.client_id, client_id_issued_at: Math.floor(Date.now() / 1000), client_name: client.client_name || undefined,
    redirect_uris: client.redirect_uris, grant_types: grants, response_types: ['code'], token_endpoint_auth_method: 'none',
    logo_uri: client.logo_uri || undefined, client_uri: client.client_uri || undefined
  });
});

/* ════════════ Pantalla de permiso y gestión (sesión web) ════════════ */
const api = express.Router();
api.use(requireLicense);

const limitOf = (v) => (v === null || v === undefined || v === '' ? null : (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1e8 ? Math.round(v * 100) / 100 : undefined));
const notFound = (res) => res.status(404).json({ error: 'request_not_found', message: 'Esta petición de conexión no existe o ha caducado (10 minutos). Vuelve a conectar desde la app.' });
const canWrite = (scope) => scope.split(' ').includes(WRITE_SCOPE);
const proposedLevels = (scope) => Object.fromEntries(A.AREAS.map(a => [a, canWrite(scope) ? A.DEFAULT_LEVEL : 1]));

api.get('/request/:id', (req, res) => {
  const r = O.getRequest(req.params.id);
  if (!r) return notFound(res);
  const c = r.client;
  const test_mode = !API_PLANS.includes(req.license.plan);
  res.json({
    id: r.id,
    client: { client_id: c.client_id, name: c.client_name || '', kind: c.kind, logo_uri: c.logo_uri || null, client_uri: c.client_uri || null },
    redirect_domain: Cl.redirectDomain(r.redirect_uri),
    scope: r.scope.split(' '), read_only: !canWrite(r.scope),
    areas: A.AREAS, levels: proposedLevels(r.scope), max_amount: null, agent_name: c.client_name || Cl.redirectDomain(r.redirect_uri),
    plan: req.license.plan, test_mode, expires_at: r.expires_at
  });
});

/** S20: el logo de la app, descargado por el servidor (data: URL o null). */
api.get('/request/:id/logo', safe(async (req, res) => {
  const r = O.getRequest(req.params.id);
  if (!r) return notFound(res);
  res.set('Cache-Control', 'private, max-age=600');
  res.json({ logo: await Cl.fetchLogo(r.client.logo_uri) });
}));

api.post('/request/:id/approve', (req, res) => {
  const r = O.getRequest(req.params.id);
  if (!r) return notFound(res);
  const b = req.body || {};
  const levels = proposedLevels(r.scope);
  if (b.levels !== undefined) {
    if (!b.levels || typeof b.levels !== 'object' || Array.isArray(b.levels)) return res.status(400).json({ error: 'invalid_input', field: 'levels' });
    for (const a of A.AREAS) {
      if (b.levels[a] === undefined) continue;
      if (![1, 2, 3].includes(b.levels[a])) return res.status(400).json({ error: 'invalid_input', field: 'levels' });
      levels[a] = canWrite(r.scope) ? b.levels[a] : 1; // sin permiso de escritura, siempre «solo leer»
    }
  }
  const max_amount = limitOf(b.max_amount);
  if (max_amount === undefined) return res.status(400).json({ error: 'invalid_input', field: 'max_amount' });
  if (b.name !== undefined && typeof b.name !== 'string') return res.status(400).json({ error: 'invalid_input', field: 'name' });
  const name = sanitizeFreeText(b.name || '').slice(0, 60) || String(r.client.client_name || Cl.redirectDomain(r.redirect_uri)).slice(0, 60);
  const license = req.license;
  if (O.countConnections(license.id) >= O.MAX_CONNECTIONS) return res.status(409).json({ error: 'too_many_connections', message: `Máximo ${O.MAX_CONNECTIONS} conexiones. Corta alguna antes de añadir otra.` });
  if (!O.closeRequest(r.id, 'approved')) return notFound(res);
  const mode = API_PLANS.includes(license.plan) ? 'live' : 'test'; // Mini → modo prueba (datos de ejemplo)
  const conn = O.createConnection({ license_id: license.id, mode, name, client: r.client, redirect_domain: Cl.redirectDomain(r.redirect_uri), scope: r.scope, resource: r.resource });
  A.saveProfile(license.id, conn.key_id, { name, levels, max_amount });
  const code = O.createCode({ connection_id: conn.id, client_id: r.client_id, redirect_uri: r.redirect_uri, code_challenge: r.code_challenge, scope: r.scope, resource: r.resource });
  audit('OAUTH_CONNECTED', { license_id: license.id, ip: req.ip, detail: `connection=${conn.id} key=${conn.key_id} ${mode} client=${String(r.client_id).slice(0, 200)}` });
  if (mode === 'live') securityNotice(license, 'app', { name }); // S24
  res.json({ connection_id: conn.id, mode, redirect_to: backTo(r.redirect_uri, { code, state: r.state }) });
});

api.post('/request/:id/deny', (req, res) => {
  const r = O.getRequest(req.params.id);
  if (!r || !O.closeRequest(r.id, 'denied')) return notFound(res);
  res.json({ redirect_to: backTo(r.redirect_uri, { error: 'access_denied', error_description: 'The user denied the request', state: r.state }) });
});

api.get('/connections', (req, res) => res.json({ connections: O.listConnections(req.license.id) }));

api.delete('/connections/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || !O.revokeConnection(id, req.license.id)) return res.status(404).json({ error: 'not_found' });
  audit('OAUTH_DISCONNECTED', { license_id: req.license.id, ip: req.ip, detail: `connection=${id}` });
  res.json({ success: true });
});

module.exports = { LIMITS, wellKnown, oauth, api, mcpAuth, insufficientScope, issuer, resource, wwwAuthenticate, SCOPES, WRITE_SCOPE, protectedResourceMetadata, authorizationServerMetadata };
