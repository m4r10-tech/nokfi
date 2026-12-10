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
  const v = ip.toLowerCase();
  const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return ipv4Blocked(mapped[1]);
  if (v === '::' || v === '::1') return true;
  return /^(fc|fd|fe[89ab]|ff)/.test(v) || v.startsWith('64:ff9b:') || v.startsWith('2001:db8:') || v.startsWith('::ffff:');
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

/** Descarga real (producción). → { status, headers, body } */
function httpsFetch(url) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    if (u.protocol !== 'https:') return reject(new Error('https_required'));
    if (net.isIP(u.hostname.replace(/^\[|\]$/g, ''))) return reject(new Error('ip_literal_not_allowed'));
    const req = https.request(u, { method: 'GET', lookup: safeLookup, timeout: TIMEOUT_MS, headers: { Accept: 'application/json', 'User-Agent': 'Nokfi-OAuth/1.0' } }, (res) => {
      if (res.statusCode !== 200) { res.resume(); return resolve({ status: res.statusCode, headers: res.headers, body: '' }); }
      let size = 0; const chunks = [];
      res.on('data', (d) => {
        size += d.length;
        if (size > MAX_BYTES) { req.destroy(new Error('too_large')); return; }
        chunks.push(d);
      });
      res.on('end', () => resolve({ status: 200, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    req.end();
  });
}

let fetcher = httpsFetch;
function setFetcherForTests(fn) {
  if (process.env.NODE_ENV !== 'test') throw new Error('setFetcherForTests solo vale en los tests');
  fetcher = fn || httpsFetch;
  cache.clear();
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
  resolveClient, setFetcherForTests, isBlockedIp, validRedirectUri, redirectMatches, redirectDomain, isCimdUrl, parseCimd, cacheSeconds, text, httpsUrl,
  TIMEOUT_MS, MAX_BYTES
};
