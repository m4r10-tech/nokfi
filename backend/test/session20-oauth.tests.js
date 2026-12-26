/**
 * test/session20-oauth.tests.js — S20 (fase 9): OAuth 2.1 del servidor MCP.
 * Metadatos, 401 con WWW-Authenticate, CIMD con anti-SSRF, DCR, autorización con
 * PKCE, pantalla de permiso, tokens (rotación, reutilización, caducidad), audiencia,
 * Mini → modo prueba, solo lectura → 403 insufficient_scope, gestión, RGPD y que
 * las claves nk_ siguen igual.
 */

'use strict';

module.exports = async function session20OAuthTests({ check, checkAsync, getDB }) {
  const http = require('http');
  const crypto = require('crypto');
  const { createSession, deleteLicense } = require('../db/database');
  const { createApiKey } = require('../db/apikeys');
  const Cl = require('../services/oauth/clients');
  const R = require('../routes/oauth');
  const { TOOLS } = require('../routes/mcp');
  const rate = process.env.API_RATE_PER_MINUTE;
  process.env.API_RATE_PER_MINUTE = '100000';

  const base = `http://localhost:${process.env.PORT}`;
  const ISS = R.issuer(), RES = `${ISS}/api/mcp`;

  function raw(method, path, { headers = {}, body, form } = {}) {
    return new Promise((resolve, reject) => {
      const h = { ...headers };
      let data;
      if (form) { data = new URLSearchParams(form).toString(); h['Content-Type'] = 'application/x-www-form-urlencoded'; }
      else if (body !== undefined) { data = JSON.stringify(body); h['Content-Type'] = 'application/json'; }
      if (data) h['Content-Length'] = Buffer.byteLength(data);
      const req = http.request(new URL(path, base), { method, headers: h }, (res) => {
        let s = '';
        res.on('data', d => { s += d; });
        res.on('end', () => { let j; try { j = JSON.parse(s); } catch { j = s; } resolve({ status: res.statusCode, headers: res.headers, data: j }); });
      });
      req.on('error', reject);
      req.setTimeout(8000, () => { req.destroy(); reject(new Error('timeout')); });
      if (data) req.write(data);
      req.end();
    });
  }
  const bearer = (t) => ({ Authorization: `Bearer ${t}` });
  const rpc = (t, method, params = {}) => raw('POST', '/api/mcp', { headers: bearer(t), body: { jsonrpc: '2.0', id: 1, method, params } });
  const callTool = (t, name, args = {}) => rpc(t, 'tools/call', { name, arguments: args });

  let n = 0;
  function account(plan = 'pro') {
    n++;
    const lic = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, ?, 'active', 'x')").run(`S20O-BBBB-CCCC-${1000 + n}`, `s20o-${n}@example.com`, plan).lastInsertRowid);
    return { lic, session: createSession(lic, '127.0.0.1').token };
  }

  /* ── Clientes CIMD simulados (sin red) ── */
  const CIMD = 'https://claude.example/oauth/client-metadata';
  const CODE_CLI = 'https://cli.example/oauth/metadata';
  const docs = {
    [CIMD]: { client_id: CIMD, client_name: 'Claude', logo_uri: 'https://claude.example/logo.png', redirect_uris: ['https://claude.example/api/mcp/auth_callback'], token_endpoint_auth_method: 'none' },
    [CODE_CLI]: { client_id: CODE_CLI, client_name: 'CLI', redirect_uris: ['http://localhost/callback', 'http://127.0.0.1/callback'] },
    'https://evil.example/mismatch': { client_id: 'https://other.example/x', redirect_uris: ['https://evil.example/cb'] },
    'https://big.example/meta': 'BIG'
  };
  let fetches = 0;
  // S20: logos (los descarga el servidor). Uno de verdad (PNG) y uno que dice ser PNG y es HTML.
  const PNG = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
  const images = {
    'https://claude.example/logo.png': { status: 200, headers: { 'content-type': 'image/png' }, body: PNG },
    'https://fake.example/logo.png': { status: 200, headers: { 'content-type': 'image/png' }, body: Buffer.from('<html><script>alert(1)</script></html>') }
  };
  Cl.setFetcherForTests(async (url) => {
    fetches++;
    if (images[url]) return images[url];
    const d = docs[url];
    if (!d) return { status: 404, headers: {}, body: '' };
    if (d === 'BIG') return { status: 200, headers: {}, body: JSON.stringify({ client_id: url, redirect_uris: ['https://big.example/cb'], pad: 'x'.repeat(6000) }) };
    return { status: 200, headers: { 'cache-control': 'max-age=600' }, body: JSON.stringify(d) };
  });

  const REDIRECT = docs[CIMD].redirect_uris[0];
  const pkce = () => { const verifier = crypto.randomBytes(32).toString('base64url'); return { verifier, challenge: crypto.createHash('sha256').update(verifier).digest('base64url') }; };
  function authorizeUrl(o = {}) {
    const q = { response_type: 'code', client_id: CIMD, redirect_uri: REDIRECT, code_challenge_method: 'S256', state: 'st-123', resource: RES, scope: 'nokfi:read nokfi:write', ...o };
    for (const k of Object.keys(q)) if (q[k] === null) delete q[k];
    return `/oauth/authorize?${new URLSearchParams(q)}`;
  }
  const loc = (r) => new URL(r.headers.location || 'http://x/');
  /** Flujo completo hasta tener tokens. */
  async function connect(acc, { client_id = CIMD, redirect_uri = REDIRECT, scope, approve = {} } = {}) {
    const p = pkce();
    const a = await raw('GET', authorizeUrl({ client_id, redirect_uri, code_challenge: p.challenge, ...(scope ? { scope } : {}) }));
    const req = loc(a).searchParams.get('req');
    const ok = await raw('POST', `/api/oauth/request/${req}/approve`, { headers: bearer(acc.session), body: approve });
    const back = new URL(ok.data.redirect_to);
    const tok = await raw('POST', '/oauth/token', { form: { grant_type: 'authorization_code', code: back.searchParams.get('code'), redirect_uri, client_id, code_verifier: p.verifier } });
    return { req, approve: ok, back, tok, ...tok.data, connection_id: ok.data.connection_id, pkce: p };
  }

  /* ── Metadatos ── */
  const prm = await raw('GET', '/.well-known/oauth-protected-resource/api/mcp', { headers: { Origin: 'https://inspector.example' } });
  const prmRoot = await raw('GET', '/.well-known/oauth-protected-resource');
  check('S20 OAuth: metadatos del recurso (RFC 9728) en la ruta del MCP y en la raíz, sin offline_access', () =>
    prm.status === 200 && prm.data.resource === RES && JSON.stringify(prm.data.authorization_servers) === JSON.stringify([ISS]) &&
    prm.data.scopes_supported.includes('nokfi:write') && !prm.data.scopes_supported.includes('offline_access') && prmRoot.status === 200 && prmRoot.data.resource === RES);
  check('S20 OAuth: metadatos con CORS abierto (MCP Inspector)', () => prm.headers['access-control-allow-origin'] === '*');
  const as = await raw('GET', '/.well-known/oauth-authorization-server');
  check('S20 OAuth: metadatos del servidor de autorización (RFC 8414)', () => {
    const m = as.data;
    return as.status === 200 && m.issuer === ISS && m.authorization_endpoint === `${ISS}/oauth/authorize` && m.token_endpoint === `${ISS}/oauth/token` &&
      m.registration_endpoint === `${ISS}/oauth/register` && m.revocation_endpoint === `${ISS}/oauth/revoke` &&
      JSON.stringify(m.code_challenge_methods_supported) === '["S256"]' && JSON.stringify(m.token_endpoint_auth_methods_supported) === '["none"]' &&
      m.client_id_metadata_document_supported === true && m.authorization_response_iss_parameter_supported === true &&
      JSON.stringify(m.response_types_supported) === '["code"]' && m.grant_types_supported.includes('refresh_token');
  });
  check('S20 OAuth: el issuer sale de APP_PUBLIC_URL (https://nokfi.app en producción)', () => {
    const old = process.env.APP_PUBLIC_URL;
    process.env.APP_PUBLIC_URL = 'https://nokfi.app/';
    const v = R.issuer() === 'https://nokfi.app' && R.resource() === 'https://nokfi.app/api/mcp';
    if (old === undefined) delete process.env.APP_PUBLIC_URL; else process.env.APP_PUBLIC_URL = old;
    return v;
  });

  /* ── /api/mcp sin credenciales ── */
  const noAuth = await raw('POST', '/api/mcp', { headers: { Origin: 'https://inspector.example' }, body: { jsonrpc: '2.0', id: 1, method: 'initialize' } });
  check('S20 OAuth: /api/mcp sin credenciales → 401 con WWW-Authenticate (resource_metadata y scope) y la cabecera expuesta por CORS', () =>
    noAuth.status === 401 && noAuth.headers['www-authenticate'] === `Bearer resource_metadata="${ISS}/.well-known/oauth-protected-resource/api/mcp", scope="nokfi:read nokfi:write"` &&
    /WWW-Authenticate/i.test(noAuth.headers['access-control-expose-headers'] || ''));
  const v1NoAuth = await raw('GET', '/api/v1/usage');
  check('S20 OAuth: /api/v1 sin clave sigue igual (401 invalid_api_key, sin WWW-Authenticate)', () => v1NoAuth.status === 401 && v1NoAuth.data.error === 'invalid_api_key' && !v1NoAuth.headers['www-authenticate']);
  const junk = await raw('POST', '/api/mcp', { headers: bearer('nko_at_falso'), body: { jsonrpc: '2.0', id: 1, method: 'ping' } });
  check('S20 OAuth: token no válido → 401 invalid_token con error en WWW-Authenticate', () => junk.status === 401 && junk.data.error === 'invalid_token' && /error="invalid_token"/.test(junk.headers['www-authenticate'] || ''));

  /* ── Las claves nk_ siguen igual ── */
  const pro = account('pro');
  const nkKey = createApiKey(pro.lic, 'clave de siempre').key;
  const nkList = await rpc(nkKey, 'tools/list');
  check('S20 OAuth: una clave nk_live_ sigue funcionando igual en /api/mcp (57 herramientas)', () => nkList.status === 200 && nkList.data.result.tools.length === 57 && !nkList.headers['www-authenticate']);

  /* ── Anotaciones ── */
  const byName = Object.fromEntries(TOOLS.map(t => [t.name, t]));
  check('S20 anotaciones: analyze → readOnlyHint false, destructiveHint false', () => byName.analyze.annotations?.readOnlyHint === false && byName.analyze.annotations?.destructiveHint === false);
  check('S20 anotaciones: set_cash_balance → destructiveHint true', () => byName.set_cash_balance.annotations?.destructiveHint === true && byName.set_cash_balance.annotations?.readOnlyHint === false);
  check('S23 anotaciones: las 57 llevan su nombre legible también en annotations.title, y las marcas de siempre', () => nkList.data.result.tools.every(t => t.title && t.annotations?.title === t.title && typeof t.annotations.readOnlyHint === 'boolean'));

  /* ── Anti-SSRF del CIMD ── */
  check('S20 CIMD anti-SSRF: IP privadas, loopback, link-local y mapeadas bloqueadas; públicas no', () =>
    ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1'].every(Cl.isBlockedIp) &&
    !Cl.isBlockedIp('8.8.8.8') && !Cl.isBlockedIp('2606:4700::1111'));
  check('S20 CIMD: la descarga simulada solo se puede poner en los tests', () => {
    const env = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    let threw = false;
    try { Cl.setFetcherForTests(async () => ({ status: 200, headers: {}, body: '{}' })); } catch { threw = true; }
    process.env.NODE_ENV = env;
    return threw;
  });
  check('S20 CIMD: client_id solo URL https con ruta (sin http, sin fragmento, sin usuario)', () =>
    Cl.isCimdUrl(CIMD) && !Cl.isCimdUrl('http://claude.example/meta') && !Cl.isCimdUrl('https://claude.example/') && !Cl.isCimdUrl('https://claude.example/m#x') && !Cl.isCimdUrl('https://u:p@claude.example/m'));
  check('S20 CIMD: caché según Cache-Control (no-store no se guarda, entre 1 min y 24 h)', () =>
    Cl.cacheSeconds({ 'cache-control': 'max-age=120' }) === 120 && Cl.cacheSeconds({ 'cache-control': 'no-store' }) === 0 && Cl.cacheSeconds({ 'cache-control': 'max-age=1' }) === 60 && Cl.cacheSeconds({ 'cache-control': 'max-age=999999' }) === 86400);
  check('S20 redirect_uri: javascript:, data: y http a otro sitio no valen; https, loopback y esquema de app sí', () =>
    !Cl.validRedirectUri('javascript:alert(1)') && !Cl.validRedirectUri('data:text/html,x') && !Cl.validRedirectUri('http://evil.example/cb') &&
    Cl.validRedirectUri('https://claude.ai/api/mcp/auth_callback') && Cl.validRedirectUri('http://127.0.0.1:3333/cb') && Cl.validRedirectUri('cursor://anysphere.cursor-retrieval/oauth/callback'));
  {
    // Descarga real (sin simular) a una dirección de loopback: se corta antes de conectar.
    Cl.setFetcherForTests(null);
    const r = await Cl.resolveClient('https://localhost/oauth/metadata');
    check('S20 CIMD anti-SSRF: la descarga real a un nombre que resuelve a loopback se rechaza', () => r.error === 'client_metadata_unreachable');
    Cl.setFetcherForTests(async (url) => {
      fetches++;
      if (images[url]) return images[url];
      const d = docs[url];
      if (!d) return { status: 404, headers: {}, body: '' };
      if (d === 'BIG') return { status: 200, headers: {}, body: JSON.stringify({ client_id: url, redirect_uris: ['https://big.example/cb'], pad: 'x'.repeat(6000) }) };
      return { status: 200, headers: { 'cache-control': 'max-age=600' }, body: JSON.stringify(d) };
    });
  }

  /* ── Autorización ── */
  const p0 = pkce();
  fetches = 0;
  const a1 = await raw('GET', authorizeUrl({ code_challenge: p0.challenge }));
  const a2 = await raw('GET', authorizeUrl({ code_challenge: p0.challenge }));
  check('S20 authorize: válida → 302 a /conectar?req=<id> del front', () => a1.status === 302 && loc(a1).origin === new URL(ISS).origin && loc(a1).pathname === '/conectar' && !!loc(a1).searchParams.get('req'));
  check('S20 CIMD: el documento se cachea (una sola descarga para dos peticiones)', () => fetches === 1 && a2.status === 302);
  const bad = async (o) => raw('GET', authorizeUrl({ code_challenge: p0.challenge, ...o }));
  const [mism, big, unknown, wrongRedirect] = await Promise.all([
    bad({ client_id: 'https://evil.example/mismatch', redirect_uri: 'https://evil.example/cb' }), bad({ client_id: 'https://big.example/meta', redirect_uri: 'https://big.example/cb' }),
    bad({ client_id: 'cliente-inventado' }), bad({ redirect_uri: 'https://evil.example/robar' })]);
  check('S20 CIMD: client_id del documento distinto de la URL → no se redirige al cliente', () => loc(mism).pathname === '/conectar' && loc(mism).searchParams.get('error') === 'client_id_mismatch');
  check('S20 CIMD: documento de más de 5 KB → rechazado', () => loc(big).searchParams.get('error') === 'client_metadata_too_large');
  check('S20 authorize: cliente desconocido → error en /conectar', () => loc(unknown).searchParams.get('error') === 'invalid_client');
  check('S20 authorize: redirect_uri que no está en el documento → error en /conectar, nunca se redirige allí', () => loc(wrongRedirect).pathname === '/conectar' && loc(wrongRedirect).searchParams.get('error') === 'invalid_redirect_uri');
  const [noPkce, plain, wrongRes, token] = await Promise.all([bad({ code_challenge: null, code_challenge_method: null }), bad({ code_challenge_method: 'plain' }), bad({ resource: 'https://otro.example/api/mcp' }), bad({ response_type: 'token' })]);
  check('S20 authorize: sin PKCE → vuelve con error=invalid_request, state e iss', () => loc(noPkce).href.startsWith(REDIRECT) && loc(noPkce).searchParams.get('error') === 'invalid_request' && loc(noPkce).searchParams.get('state') === 'st-123' && loc(noPkce).searchParams.get('iss') === ISS);
  check('S20 authorize: PKCE plain no vale (solo S256)', () => loc(plain).searchParams.get('error') === 'invalid_request');
  check('S20 authorize: resource de otro servidor → invalid_target', () => loc(wrongRes).searchParams.get('error') === 'invalid_target');
  check('S20 authorize: response_type distinto de code → unsupported_response_type', () => loc(token).searchParams.get('error') === 'unsupported_response_type');
  const [loop, loopOther, loopPath] = await Promise.all([
    bad({ client_id: CODE_CLI, redirect_uri: 'http://127.0.0.1:54321/callback' }), bad({ client_id: CODE_CLI, redirect_uri: 'http://localhost:9999/callback' }), bad({ client_id: CODE_CLI, redirect_uri: 'http://127.0.0.1:54321/otra' })]);
  check('S20 authorize: http://127.0.0.1 y http://localhost con cualquier puerto; otra ruta no', () => loc(loop).pathname === '/conectar' && !!loc(loop).searchParams.get('req') && !!loc(loopOther).searchParams.get('req') && loc(loopPath).searchParams.get('error') === 'invalid_redirect_uri');

  /* ── Pantalla de permiso ── */
  const reqId = loc(a1).searchParams.get('req');
  const view = await raw('GET', `/api/oauth/request/${reqId}`, { headers: bearer(pro.session) });
  const viewNoSession = await raw('GET', `/api/oauth/request/${reqId}`);
  check('S20 permiso: sin sesión web → 401', () => viewNoSession.status === 401);
  check('S20 permiso: quién pide (nombre, dominio de la redirect_uri, logo), 4 áreas en nivel 2 y plan', () =>
    view.status === 200 && view.data.client.name === 'Claude' && view.data.redirect_domain === 'claude.example' && view.data.client.logo_uri === 'https://claude.example/logo.png' &&
    Object.keys(view.data.levels).length === 4 && Object.values(view.data.levels).every(l => l === 2) && view.data.plan === 'pro' && view.data.test_mode === false);
  const logo = await raw('GET', `/api/oauth/request/${reqId}/logo`, { headers: bearer(pro.session) });
  const logoNoSession = await raw('GET', `/api/oauth/request/${reqId}/logo`);
  const fakeLogo = await Cl.fetchLogo('https://fake.example/logo.png');
  check('S20 permiso: el logo lo descarga el servidor y llega como data: URL (sin sesión → 401; lo que no es imagen → null)', () =>
    logo.status === 200 && logo.data.logo === `data:image/png;base64,${PNG.toString('base64')}` && logoNoSession.status === 401 && fakeLogo === null);
  const foreign = await raw('POST', `/api/oauth/request/${reqId}/approve`, { headers: { ...bearer(pro.session), Origin: 'https://evil.example' }, body: {} });
  check('S20 permiso (CSRF): aprobar desde otro origen → 403 origin_not_allowed', () => foreign.status === 403 && foreign.data.error === 'origin_not_allowed');
  const badLevels = await raw('POST', `/api/oauth/request/${reqId}/approve`, { headers: bearer(pro.session), body: { levels: { invoices: 7 } } });
  check('S20 permiso: nivel fuera de 1-3 → 400', () => badLevels.status === 400 && badLevels.data.field === 'levels');
  const approved = await raw('POST', `/api/oauth/request/${reqId}/approve`, { headers: bearer(pro.session), body: { levels: { invoices: 3, taxes: 1 }, max_amount: 150, name: 'Mi Claude' } });
  const back1 = new URL(approved.data.redirect_to || 'http://x/');
  check('S20 permiso: aprobar → URL de vuelta con code, state e iss', () => approved.status === 200 && back1.href.startsWith(REDIRECT) && !!back1.searchParams.get('code') && back1.searchParams.get('state') === 'st-123' && back1.searchParams.get('iss') === ISS);
  const again = await raw('POST', `/api/oauth/request/${reqId}/approve`, { headers: bearer(pro.session), body: {} });
  check('S20 permiso: la petición vale una vez', () => again.status === 404);
  const conn1 = getDB().prepare('SELECT c.*, k.oauth, k.mode, k.prefix FROM oauth_connections c JOIN api_keys k ON k.id = c.key_id WHERE c.id = ?').get(approved.data.connection_id);
  const prof1 = require('../db/agents').getProfile(conn1.key_id);
  check('S20 conexión = perfil de agente: fila de api_keys (oauth, live en Pro, sin clave nk_) y perfil con niveles, máximo y nombre', () =>
    conn1.oauth === 1 && conn1.mode === 'live' && conn1.prefix === 'oauth' && prof1.name === 'Mi Claude' && prof1.max_amount === 150 && prof1.levels.invoices === 3 && prof1.levels.taxes === 1 && prof1.levels.collections === 2);

  /* ── Tokens ── */
  const code1 = back1.searchParams.get('code');
  const tokBad = await raw('POST', '/oauth/token', { form: { grant_type: 'authorization_code', code: code1, redirect_uri: REDIRECT, client_id: CIMD, code_verifier: pkce().verifier } });
  check('S20 token: code_verifier que no cuadra con el code_challenge → invalid_grant', () => tokBad.status === 400 && tokBad.data.error === 'invalid_grant');
  const c2 = await connect(pro, { approve: { name: 'Claude 2' } });
  check('S20 token: el código se cambia por tokens (form-urlencoded, Bearer, 1 h, no-store)', () =>
    c2.tok.status === 200 && c2.access_token.startsWith('nko_at_') && c2.refresh_token.startsWith('nko_rt_') && c2.token_type === 'Bearer' && c2.expires_in === 3600 && c2.tok.headers['cache-control'] === 'no-store');
  check('S20 token: se guardan solo los hashes (código y tokens)', () =>
    !getDB().prepare('SELECT 1 FROM oauth_tokens WHERE token_hash IN (?, ?)').get(c2.access_token, c2.refresh_token) && !!getDB().prepare('SELECT 1 FROM oauth_tokens WHERE token_hash = ?').get(crypto.createHash('sha256').update(c2.access_token).digest('hex')));
  const mcpOk = await rpc(c2.access_token, 'tools/list');
  const rules = await callTool(c2.access_token, 'get_owner_rules');
  check('S20 MCP con token OAuth: funciona y el agente es el perfil de la conexión', () => mcpOk.status === 200 && mcpOk.data.result.tools.length === 57 && rules.data.result.structuredContent.agent.name === 'Claude 2');
  const v1 = await raw('GET', '/api/v1/usage', { headers: bearer(c2.access_token) });
  check('S20 audiencia: el token OAuth no vale en /api/v1', () => v1.status === 401);
  const reuse = await raw('POST', '/oauth/token', { form: { grant_type: 'authorization_code', code: c2.back.searchParams.get('code'), redirect_uri: REDIRECT, client_id: CIMD, code_verifier: c2.pkce.verifier } });
  const afterReuse = await rpc(c2.access_token, 'ping');
  check('S20 token: el código vale una vez; reutilizarlo corta la conexión', () => reuse.data.error === 'invalid_grant' && afterReuse.status === 401);

  const c3 = await connect(pro);
  const ref1 = await raw('POST', '/oauth/token', { form: { grant_type: 'refresh_token', refresh_token: c3.refresh_token, client_id: CIMD } });
  check('S20 refresco: devuelve tokens nuevos y un refresco nuevo (rota)', () => ref1.status === 200 && ref1.data.refresh_token !== c3.refresh_token && ref1.data.access_token !== c3.access_token);
  const ping3 = await rpc(ref1.data.access_token, 'ping');
  const ref2 = await raw('POST', '/oauth/token', { form: { grant_type: 'refresh_token', refresh_token: c3.refresh_token, client_id: CIMD } });
  const ping3b = await rpc(ref1.data.access_token, 'ping');
  check('S20 refresco: reutilizar uno ya rotado → invalid_grant y la conexión se corta', () => ping3.status === 200 && ref2.status === 400 && ref2.data.error === 'invalid_grant' && ping3b.status === 401);

  // Tanda 3: un client_id ajeno o un scope más amplio no gastan el refresco (la app legítima sigue).
  const c3b = await connect(pro);
  const refWrong = await raw('POST', '/oauth/token', { form: { grant_type: 'refresh_token', refresh_token: c3b.refresh_token, client_id: 'https://otro.example/cliente' } });
  const refWide = await raw('POST', '/oauth/token', { form: { grant_type: 'refresh_token', refresh_token: c3b.refresh_token, client_id: CIMD, scope: 'nokfi:read nokfi:admin' } });
  const refGood = await raw('POST', '/oauth/token', { form: { grant_type: 'refresh_token', refresh_token: c3b.refresh_token, client_id: CIMD } });
  const pingGood = refGood.status === 200 ? await rpc(refGood.data.access_token, 'ping') : { status: 0 };
  check('S20 refresco: client_id ajeno o scope más amplio → error sin gastarlo; luego la app legítima refresca bien', () =>
    refWrong.status === 400 && refWrong.data.error === 'invalid_grant' && refWide.status === 400 && refWide.data.error === 'invalid_scope' && refGood.status === 200 && pingGood.status === 200);

  const c4 = await connect(pro);
  const rt = getDB().prepare("SELECT (julianday(expires_at) - julianday(created_at)) d FROM oauth_tokens WHERE kind = 'refresh' AND connection_id = ?").get(c4.connection_id);
  getDB().prepare("UPDATE oauth_tokens SET expires_at = datetime('now', '-1 minute') WHERE connection_id = ?").run(c4.connection_id);
  const exp = await rpc(c4.access_token, 'ping');
  const expRef = await raw('POST', '/oauth/token', { form: { grant_type: 'refresh_token', refresh_token: c4.refresh_token, client_id: CIMD } });
  check('S20 caducidad: token de acceso caducado → 401 invalid_token', () => exp.status === 401 && /invalid_token/.test(exp.headers['www-authenticate'] || ''));
  check('S20 caducidad: refresco caducado (90 días sin uso) → invalid_grant', () => expRef.status === 400 && expRef.data.error === 'invalid_grant');
  check('S20 caducidad: el refresco dura 90 días', () => Math.round(rt.d) === 90);
  const grant = await raw('POST', '/oauth/token', { form: { grant_type: 'password', username: 'x' } });
  check('S20 token: otros grant_type → unsupported_grant_type', () => grant.status === 400 && grant.data.error === 'unsupported_grant_type');
  const optToken = await raw('OPTIONS', '/oauth/token', { headers: { Origin: 'https://inspector.example', 'Access-Control-Request-Method': 'POST' } });
  check('S20 CORS: /oauth/token abierto a clientes de navegador', () => optToken.headers['access-control-allow-origin'] === '*');

  /* ── Solo lectura → 403 insufficient_scope ── */
  const ro = await connect(pro, { scope: 'nokfi:read', approve: { levels: { invoices: 3 } } });
  const roProf = require('../db/agents').getProfile(getDB().prepare('SELECT key_id FROM oauth_connections WHERE id = ?').get(ro.connection_id).key_id);
  const roRead = await callTool(ro.access_token, 'business_briefing');
  const roWrite = await callTool(ro.access_token, 'set_cash_balance', { balance: 1 });
  check('S20 solo lectura: niveles a 1 aunque se pida más', () => Object.values(roProf.levels).every(l => l === 1));
  check('S20 solo lectura: leer vale; escribir → 403 insufficient_scope con WWW-Authenticate', () => roRead.status === 200 && roWrite.status === 403 && roWrite.data.error === 'insufficient_scope' && /error="insufficient_scope"/.test(roWrite.headers['www-authenticate'] || ''));

  // Quitar los límites de una conexión OAuth la dejaría sin perfil (sin límites): no se puede.
  const roKeyId = getDB().prepare('SELECT key_id FROM oauth_connections WHERE id = ?').get(ro.connection_id).key_id;
  const noRemove = await raw('DELETE', `/api/dev/agents/keys/${roKeyId}`, { headers: bearer(pro.session) });
  check('S20: a una conexión OAuth no se le pueden quitar los límites (409) y conserva su perfil', () =>
    noRemove.status === 409 && noRemove.data.error === 'oauth_profile_required' && !!require('../db/agents').getProfile(roKeyId));

  /* ── Mini → modo prueba ── */
  const mini = account('mini');
  const pm = pkce();
  const am = await raw('GET', authorizeUrl({ code_challenge: pm.challenge }));
  const vm = await raw('GET', `/api/oauth/request/${loc(am).searchParams.get('req')}`, { headers: bearer(mini.session) });
  check('S20 Mini: la pantalla dice modo prueba', () => vm.data.plan === 'mini' && vm.data.test_mode === true);
  const cm = await connect(mini);
  const brief = await callTool(cm.access_token, 'business_briefing');
  check('S20 Mini: la conexión es de prueba (datos de ejemplo, nunca los reales)', () => cm.approve.data.mode === 'test' && brief.status === 200 && brief.headers['nokfi-mode'] === 'test' && brief.data.result.structuredContent.livemode === false);

  /* ── Denegar y caducar ── */
  const pd = pkce();
  const ad = await raw('GET', authorizeUrl({ code_challenge: pd.challenge }));
  const denied = await raw('POST', `/api/oauth/request/${loc(ad).searchParams.get('req')}/deny`, { headers: bearer(pro.session) });
  const bd = new URL(denied.data.redirect_to || 'http://x/');
  check('S20 permiso: denegar → vuelta con error=access_denied, state e iss', () => denied.status === 200 && bd.searchParams.get('error') === 'access_denied' && bd.searchParams.get('state') === 'st-123' && bd.searchParams.get('iss') === ISS);
  const ae = await raw('GET', authorizeUrl({ code_challenge: pd.challenge }));
  const eid = loc(ae).searchParams.get('req');
  getDB().prepare("UPDATE oauth_requests SET expires_at = datetime('now', '-1 second') WHERE id = ?").run(eid);
  const expired = await raw('GET', `/api/oauth/request/${eid}`, { headers: bearer(pro.session) });
  check('S20 permiso: petición pendiente de más de 10 min → 404', () => expired.status === 404 && expired.data.error === 'request_not_found');
  const reqTtl = getDB().prepare("SELECT round((julianday(expires_at) - julianday(created_at)) * 1440) m FROM oauth_requests WHERE id = ?").get(loc(ad).searchParams.get('req'));
  const codeTtl = getDB().prepare("SELECT round((julianday(expires_at) - julianday('now')) * 1440) m FROM oauth_codes ORDER BY rowid DESC LIMIT 1").get();
  check('S20 caducidad: peticiones pendientes y códigos, 10 minutos', () => reqTtl.m === 10 && codeTtl.m <= 10 && codeTtl.m >= 9);

  /* ── Gestión desde la web ── */
  const c5 = await connect(pro, { approve: { name: 'Para cortar' } });
  const list = await raw('GET', '/api/oauth/connections', { headers: bearer(pro.session) });
  const item = (list.data.connections || []).find(c => c.id === c5.connection_id);
  check('S20 conexiones: lista con app, fecha, último uso y perfil; sin las cortadas', () =>
    list.status === 200 && item && item.client_name === 'Claude' && !!item.created_at && 'last_used_at' in item && item.profile.name === 'Para cortar' && !list.data.connections.some(c => c.id === c2.connection_id));
  const otherAcc = account('pro');
  const delOther = await raw('DELETE', `/api/oauth/connections/${c5.connection_id}`, { headers: bearer(otherAcc.session) });
  const del = await raw('DELETE', `/api/oauth/connections/${c5.connection_id}`, { headers: bearer(pro.session) });
  const afterDel = await rpc(c5.access_token, 'ping');
  const refDel = await raw('POST', '/oauth/token', { form: { grant_type: 'refresh_token', refresh_token: c5.refresh_token, client_id: CIMD } });
  const keyRow = getDB().prepare('SELECT k.revoked_at FROM oauth_connections c JOIN api_keys k ON k.id = c.key_id WHERE c.id = ?').get(c5.connection_id);
  check('S20 conexiones: otra cuenta no puede cortar la mía', () => delOther.status === 404);
  check('S20 conexiones: cortar → el token deja de valer al momento, el refresco también y la clave queda desactivada', () => del.status === 200 && afterDel.status === 401 && refDel.data.error === 'invalid_grant' && !!keyRow.revoked_at);

  /* ── Revocación RFC 7009 ── */
  const c6 = await connect(pro);
  const revA = await raw('POST', '/oauth/revoke', { form: { token: c6.access_token, client_id: CIMD } });
  const pingA = await rpc(c6.access_token, 'ping');
  const refA = await raw('POST', '/oauth/token', { form: { grant_type: 'refresh_token', refresh_token: c6.refresh_token, client_id: CIMD } });
  check('S20 revoke: revocar el token de acceso lo anula (200) y el refresco sigue', () => revA.status === 200 && pingA.status === 401 && refA.status === 200);
  const revR = await raw('POST', '/oauth/revoke', { form: { token: refA.data.refresh_token } });
  const pingR = await rpc(refA.data.access_token, 'ping');
  const revJunk = await raw('POST', '/oauth/revoke', { form: { token: 'nada' } });
  check('S20 revoke: revocar el refresco corta la conexión; un token desconocido también da 200', () => revR.status === 200 && pingR.status === 401 && revJunk.status === 200);

  /* ── DCR ── */
  const reg = await raw('POST', '/oauth/register', { body: { client_name: 'Inspector', redirect_uris: ['http://localhost:6274/oauth/callback'], token_endpoint_auth_method: 'none' } });
  check('S20 DCR: registro → 201 con client_id, sin secreto, con límite de peticiones', () => reg.status === 201 && reg.data.client_id.startsWith('nkc_') && !reg.data.client_secret && reg.data.token_endpoint_auth_method === 'none' && !!reg.headers['ratelimit-limit']);
  const [regJs, regSecret, regEmpty] = await Promise.all([
    raw('POST', '/oauth/register', { body: { redirect_uris: ['javascript:alert(1)'] } }),
    raw('POST', '/oauth/register', { body: { redirect_uris: ['https://app.example/cb'], token_endpoint_auth_method: 'client_secret_basic' } }),
    raw('POST', '/oauth/register', { body: {} })]);
  check('S20 DCR: redirect_uri peligrosa, cliente con secreto o sin redirect_uris → 400', () => regJs.status === 400 && regSecret.status === 400 && regSecret.data.error === 'invalid_client_metadata' && regEmpty.status === 400);
  const cd = await connect(pro, { client_id: reg.data.client_id, redirect_uri: 'http://localhost:6274/oauth/callback' });
  check('S20 DCR: el cliente registrado completa el flujo y llama al MCP', () => cd.tok.status === 200 && !!cd.tok.headers['ratelimit-limit']);
  const cdPing = await rpc(cd.access_token, 'ping');
  check('S20 DCR: el token del cliente registrado vale en /api/mcp', () => cdPing.status === 200);

  /* ── Claves, agentes, RGPD ── */
  const keys = await raw('GET', '/api/keys', { headers: bearer(pro.session) });
  const agents = await raw('GET', '/api/dev/agents', { headers: bearer(pro.session) });
  check('S20: las conexiones no salen como claves en /api/keys; en Agentes sí, marcadas oauth', () =>
    keys.data.keys.length === 1 && keys.data.keys[0].oauth === 0 && agents.data.keys.some(k => k.oauth === true) && agents.data.keys.some(k => k.oauth === false));
  check('S20: las conexiones no cuentan en el máximo de 10 claves', () => {
    const r = [];
    for (let i = 0; i < 9; i++) r.push(createApiKey(pro.lic, `k${i}`));
    return r.every(x => x.key);
  });
  const exp1 = await raw('GET', '/api/me/export', { headers: bearer(pro.session) });
  check('S20 RGPD: las conexiones salen en la exportación (sin tokens)', () => Array.isArray(exp1.data.oauth_connections) && exp1.data.oauth_connections.length >= 5 && !JSON.stringify(exp1.data.oauth_connections).includes('nko_'));
  const live = await connect(otherAcc);
  deleteLicense(otherAcc.lic);
  const gone = getDB().prepare('SELECT (SELECT COUNT(*) FROM oauth_connections WHERE license_id = ?) c, (SELECT COUNT(*) FROM oauth_tokens WHERE connection_id = ?) t').get(otherAcc.lic, live.connection_id);
  const pingGone = await rpc(live.access_token, 'ping');
  check('S20 RGPD: borrar la cuenta borra sus conexiones y tokens', () => gone.c === 0 && gone.t === 0 && pingGone.status === 401);

  const lim = await raw('GET', '/.well-known/oauth-authorization-server');
  check('S20: límite de peticiones en /.well-known, /oauth y /api/oauth', () => !!lim.headers['ratelimit-limit'] && !!view.headers['ratelimit-limit']);
  const { LIMITS } = require('../routes/oauth');
  check('S20: límites por IP de OAuth pensados para IP compartidas (≥ 3000/15 min y ≥ 200 registros/h)', () => LIMITS.oauthPer15min >= 3000 && LIMITS.registerPerHour >= 200);

  Cl.setFetcherForTests(null);
  if (rate === undefined) delete process.env.API_RATE_PER_MINUTE; else process.env.API_RATE_PER_MINUTE = rate;
};
