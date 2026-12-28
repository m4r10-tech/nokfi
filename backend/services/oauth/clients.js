/**
 * services/oauth/clients.js — sesión 20 (fase 9): quién pide entrar.
 *
 * Dos formas de identificar a un cliente OAuth (MCP 2026-07-28):
 *   - CIMD (preferida): el client_id es una URL HTTPS con el documento de
 *     metadatos del cliente. Se descarga con protección anti-SSRF: solo HTTPS,
 *     DNS resuelto y comprobado (nada de IP privadas, loopback ni link-local) y la
 *     conexión va a ESA IP (no se vuelve a resolver: evita el DNS rebinding),
 *     5 s como mucho, 5 KB como mucho, sin seguir redirecciones. Se cachea en
 *     memoria según Cache-Control (entre 1 min y 24 h; no-store no se guarda).
 *   - DCR (RFC 7591, compatibilidad): client_id «nkc_…» de la tabla oauth_clients.
 *
 * Tests: setFetcherForTests() cambia la descarga por una función propia. Solo
 * funciona con NODE_ENV=test, así que en producción la protección no se puede saltar.
 */

'use strict';

const https = require('https');
const dns = require('dns');
const net = require('net');
const O = require('../../db/oauth');

const TIMEOUT_MS = 5000;
const MAX_BYTES = 5 * 1024;
const CACHE_MIN_S = 60, CACHE_MAX_S = 24 * 3600, CACHE_DEFAULT_S = 3600;
const cache = new Map(); // url → { client, until }

/* ── IP que no se pueden visitar ── */
function ipv4Blocked(ip) {
  const [a, b, c] = ip.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||     // CGNAT
    (a === 169 && b === 254) ||               // link-local (metadatos de la nube)
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113);
}
function isBlockedIp(ip) {
  const fam = net.isIP(ip);
  if (fam === 4) return ipv4Blocked(ip);
  if (fam !== 6) return true;
  // S20 (ataque): forma canónica (0:0:0:0:0:0:0:1 → ::1), para que no se cuele escrita de otra manera.
  let v;
  try { v = new URL(`http://[${ip.toLowerCase().replace(/%.*$/, '')}]/`).hostname.slice(1, -1); } catch { return true; }
  // ::/80 entero: sin especificar, loopback, IPv4 compatible (::a.b.c.d) y mapeada (::ffff:a.b.c.d).
  if (v.startsWith('::')) return true;
  return /^(fc|fd|fe[89ab]|ff)/.test(v) || v.startsWith('64:ff9b:') || v.startsWith('2001:db8:') || v.startsWith('2002:');
}

/** Resuelve y comprueba TODAS las IP; la conexión usa la primera. */
function safeLookup(hostname, options, cb) {
  dns.lookup(hostname, { all: true, verbatim: true }, (err, list) => {
    if (err) return cb(err);
    if (!list.length || list.some(a => isBlockedIp(a.address))) return cb(Object.assign(new Error('blocked_address'), { code: 'EBLOCKED' }));
    const first = list[0];
    if (options && options.all) return cb(null, [first]);
    cb(null, first.address, first.family);
  });
}

/**
 * Descarga real (producción). → { status, headers, body }
 * S20 (ataque): `timeout` de https.request solo mide el tiempo SIN datos (se reinicia con cada
 * byte), así que una web que manda 1 byte cada pocos segundos tenía la conexión abierta horas.
 * Ahora hay además un plazo TOTAL (TIMEOUT_MS) para toda la descarga.
 */
function httpsFetch(url, { maxBytes = MAX_BYTES, accept = 'application/json', binary = false, timeoutMs = TIMEOUT_MS } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    if (u.protocol !== 'https:') return reject(new Error('https_required'));
    if (net.isIP(u.hostname.replace(/^\[|\]$/g, ''))) return reject(new Error('ip_literal_not_allowed'));
    let deadline = null;
    const done = (fn) => (v) => { clearTimeout(deadline); fn(v); };
    const ok = done(resolve), fail = done(reject);
    const req = https.request(u, { method: 'GET', lookup: safeLookup, timeout: timeoutMs, headers: { Accept: accept, 'User-Agent': 'Nokfi-OAuth/1.0' } }, (res) => {
      if (res.statusCode !== 200) { res.resume(); return ok({ status: res.statusCode, headers: res.headers, body: '' }); }
      let size = 0; const chunks = [];
      res.on('data', (d) => {
        size += d.length;
        if (size > maxBytes) { req.destroy(new Error('too_large')); return; }
        chunks.push(d);
      });
      res.on('end', () => { const b = Buffer.concat(chunks); ok({ status: 200, headers: res.headers, body: binary ? b : b.toString('utf8') }); });
      res.on('error', fail);
      res.on('aborted', () => fail(new Error('aborted')));
    });
    deadline = setTimeout(() => req.destroy(new Error('timeout')), timeoutMs);
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', fail);
    req.end();
  });
}

let fetcher = httpsFetch;
function setFetcherForTests(fn) {
  if (process.env.NODE_ENV !== 'test') throw new Error('setFetcherForTests solo vale en los tests');
  fetcher = fn || httpsFetch;
  cache.clear();
  logoCache.clear();
}

/* ── Logo de la app (S20) ──
 * Lo descarga el servidor (mismo anti-SSRF que el CIMD) y la pantalla lo recibe como data: URL:
 * el navegador del usuario no contacta con la web de la app (no le llega su IP) y la CSP de la
 * web sigue con img-src 'self' data:. Solo imágenes de verdad (se miran los primeros bytes). */
const LOGO_MAX_BYTES = 64 * 1024;
const logoCache = new Map(); // url → { dataUrl, until }
/** ¿Empieza por <svg>, con o sin <?xml…>, comentarios y DOCTYPE delante? Los comentarios se saltan de uno en uno: en una
 *  sola expresión había tantas formas de repartirlos que un logo preparado dejaba el servidor sin contestar. */
function isSvg(head) {
  let s = head.replace(/^<\?xml[^>]*>\s*/i, '');
  while (s.startsWith('<!--')) {
    const end = s.indexOf('-->', 4);
    if (end < 0) return false;
    s = s.slice(end + 3).trimStart();
  }
  return /^(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(s);
}
function sniffImage(buf) {
  if (buf.length >= 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 6 && /^GIF8[79]a$/.test(buf.slice(0, 6).toString('latin1'))) return 'image/gif';
  if (buf.length >= 12 && buf.slice(0, 4).toString('latin1') === 'RIFF' && buf.slice(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  const head = buf.slice(0, 512).toString('utf8').replace(/^\uFEFF/, '').trimStart();
  if (isSvg(head)) return 'image/svg+xml';
  return null;
}
async function fetchLogo(url) {
  if (!httpsUrl(url)) return null;
  const hit = logoCache.get(url);
  if (hit && hit.until > Date.now()) return hit.dataUrl;
  let dataUrl = null;
  try {
    const res = await fetcher(url, { maxBytes: LOGO_MAX_BYTES, accept: 'image/*', binary: true });
    const body = Buffer.isBuffer(res.body) ? res.body : Buffer.from(String(res.body || ''), 'utf8');
    const type = res.status === 200 && body.length && body.length <= LOGO_MAX_BYTES ? sniffImage(body) : null;
    if (type) dataUrl = `data:${type};base64,${body.toString('base64')}`;
  } catch { dataUrl = null; }
  logoCache.set(url, { dataUrl, until: Date.now() + (dataUrl ? 3600 : 300) * 1000 });
  if (logoCache.size > 500) logoCache.delete(logoCache.keys().next().value);
  return dataUrl;
}

/* ── URLs ── */
const DENIED_SCHEMES = new Set(['javascript', 'data', 'file', 'vbscript', 'about', 'blob', 'filesystem', 'view-source', 'ws', 'wss', 'ftp', 'mailto', 'tel', 'chrome', 'intent']);
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * redirect_uri aceptable: https, http solo a localhost/127.0.0.1 (RFC 8252) o
 * esquema propio de app (cursor://, vscode://…). Nunca javascript:, data:…
 */
function validRedirectUri(s) {
  if (typeof s !== 'string' || s.length > 500) return false;
  let u;
  try { u = new URL(s); } catch { return false; }
  if (u.hash || u.username || u.password) return false;
  const scheme = u.protocol.slice(0, -1).toLowerCase();
  if (scheme === 'https') return !!u.hostname;
  if (scheme === 'http') return LOOPBACK.has(u.hostname);
  return /^[a-z][a-z0-9+.-]{1,40}$/.test(scheme) && !DENIED_SCHEMES.has(scheme);
}

/** Exacta; para http://localhost y http://127.0.0.1, cualquier puerto. */
function redirectMatches(registered, requested) {
  if (!validRedirectUri(requested)) return false;
  if (registered.includes(requested)) return true;
  const q = new URL(requested);
  if (q.protocol !== 'http:' || !LOOPBACK.has(q.hostname)) return false;
  return registered.some(r => {
    try {
      const u = new URL(r);
      return u.protocol === 'http:' && u.hostname === q.hostname && u.pathname === q.pathname && u.search === q.search;
    } catch { return false; }
  });
}

/** Dominio que se enseña al dueño («claude.ai», «localhost»…). */
function redirectDomain(uri) {
  try { const u = new URL(uri); return u.hostname || `${u.protocol}//`; } catch { return ''; }
}

/** client_id que es una URL de CIMD: https, con ruta, sin fragmento ni usuario. */
function isCimdUrl(s) {
  if (typeof s !== 'string' || s.length > 500 || !s.startsWith('https://')) return false;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' && !!u.hostname && u.pathname.length > 1 && !u.hash && !u.username && !u.password && !/\/\.\.?(\/|$)/.test(u.pathname) && u.href === s;
  } catch { return false; }
}

const httpsUrl = (s) => { try { return typeof s === 'string' && s.length <= 500 && new URL(s).protocol === 'https:' ? s : ''; } catch { return ''; } };
const text = (s, n) => (typeof s === 'string' ? s.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, n) : '');

function cacheSeconds(headers = {}) {
  const cc = String(headers['cache-control'] || '').toLowerCase();
  if (/no-store|no-cache|private/.test(cc)) return 0;
  const m = cc.match(/max-age=(\d+)/);
  const s = m ? Number(m[1]) : CACHE_DEFAULT_S;
  return Math.min(CACHE_MAX_S, Math.max(CACHE_MIN_S, s));
}

/** Lee y valida un documento CIMD. → { client } o { error } */
function parseCimd(url, body) {
  let doc;
  try { doc = JSON.parse(body); } catch { return { error: 'invalid_metadata' }; }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return { error: 'invalid_metadata' };
  if (doc.client_id !== url) return { error: 'client_id_mismatch' };
  const uris = Array.isArray(doc.redirect_uris) ? doc.redirect_uris : [];
  if (!uris.length || uris.length > 20 || !uris.every(validRedirectUri)) return { error: 'invalid_redirect_uris' };
  const auth = doc.token_endpoint_auth_method ?? 'none';
  if (auth !== 'none') return { error: 'unsupported_auth_method' };
  if ('client_secret' in doc) return { error: 'invalid_metadata' };
  return { client: { client_id: url, kind: 'cimd', client_name: text(doc.client_name, 100) || redirectDomain(url), logo_uri: httpsUrl(doc.logo_uri), client_uri: httpsUrl(doc.client_uri), redirect_uris: uris } };
}

/** → { client } o { error: invalid_client | … } */
async function resolveClient(client_id) {
  if (typeof client_id !== 'string' || !client_id) return { error: 'invalid_client' };
  if (client_id.startsWith('nkc_')) {
    const c = O.getClient(client_id);
    return c ? { client: c } : { error: 'invalid_client' };
  }
  if (!isCimdUrl(client_id)) return { error: 'invalid_client' };
  const hit = cache.get(client_id);
  if (hit && hit.until > Date.now()) return { client: hit.client };
  let res;
  try { res = await fetcher(client_id); } catch { return { error: 'client_metadata_unreachable' }; }
  if (!res || res.status !== 200) return { error: 'client_metadata_unreachable' };
  if (Buffer.byteLength(String(res.body || '')) > MAX_BYTES) return { error: 'client_metadata_too_large' };
  const out = parseCimd(client_id, String(res.body || ''));
  if (out.error) return out;
  const s = cacheSeconds(res.headers);
  if (s) {
    if (cache.size > 500) cache.clear();
    cache.set(client_id, { client: out.client, until: Date.now() + s * 1000 });
  }
  return out;
}

module.exports = {
  fetchLogo, LOGO_MAX_BYTES, httpsFetch,
  resolveClient, setFetcherForTests, isBlockedIp, validRedirectUri, redirectMatches, redirectDomain, isCimdUrl, parseCimd, cacheSeconds, text, httpsUrl,
  TIMEOUT_MS, MAX_BYTES
};
