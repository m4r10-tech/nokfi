/**
 * db/oauth.js — sesión 20 (fase 9): OAuth 2.1 para el servidor MCP.
 *
 *   oauth_clients      clientes registrados por DCR (RFC 7591). Los de CIMD no se
 *                      guardan aquí: su documento se descarga y se cachea en memoria.
 *   oauth_requests     peticiones de autorización pendientes (10 min), sin cuenta
 *                      hasta que el dueño dice sí o no en /conectar.
 *   oauth_connections  una por cada «sí»: apunta a su fila de api_keys (oauth = 1,
 *                      sin clave visible) y a su agent_profiles (niveles y máximo).
 *   oauth_codes        códigos de autorización: un solo uso, 10 min, solo el hash.
 *   oauth_tokens       tokens de acceso (1 h) y de refresco (90 días sin uso, rotan
 *                      en cada uso): solo el hash.
 *
 * Borrar la cuenta borra las conexiones (ON DELETE CASCADE) y, con ellas, sus
 * códigos y tokens.
 */

'use strict';

const crypto = require('crypto');
const { getDB } = require('./database');
const { ensureColumn } = require('./schema4');

const CODE_TTL_S = 10 * 60;
const REQUEST_TTL_S = 10 * 60;
const ACCESS_TTL_S = 60 * 60;
const REFRESH_TTL_S = 90 * 24 * 60 * 60;
const MAX_CONNECTIONS = 20;

const hash = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
const random = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');
const json = (s, d) => { try { return JSON.parse(s); } catch { return d; } };

function runOAuthSchema(db) {
  // La fila de api_keys de una conexión OAuth: sin clave que mostrar (su hash es
  // de un secreto aleatorio que nadie ve), así que no vale como clave nk_.
  ensureColumn(db, 'api_keys', 'oauth', 'INTEGER NOT NULL DEFAULT 0');
  db.exec(`
    CREATE TABLE IF NOT EXISTS oauth_clients (
      client_id          TEXT    PRIMARY KEY,
      client_name        TEXT    NOT NULL DEFAULT '',
      logo_uri           TEXT    NOT NULL DEFAULT '',
      client_uri         TEXT    NOT NULL DEFAULT '',
      redirect_uris_json TEXT    NOT NULL DEFAULT '[]',
      created_at         TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS oauth_requests (
      id             TEXT    PRIMARY KEY,
      client_id      TEXT    NOT NULL,
      client_json    TEXT    NOT NULL DEFAULT '{}',
      redirect_uri   TEXT    NOT NULL,
      state          TEXT    DEFAULT NULL,
      code_challenge TEXT    NOT NULL,
      scope          TEXT    NOT NULL,
      resource       TEXT    NOT NULL,
      status         TEXT    NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','denied')),
      created_at     TEXT    NOT NULL DEFAULT (datetime('now')),
      expires_at     TEXT    NOT NULL
    );
    CREATE TABLE IF NOT EXISTS oauth_connections (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id      INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      key_id          INTEGER NOT NULL REFERENCES api_keys(id) ON DELETE CASCADE,
      client_id       TEXT    NOT NULL,
      client_name     TEXT    NOT NULL DEFAULT '',
      redirect_domain TEXT    NOT NULL DEFAULT '',
      logo_uri        TEXT    NOT NULL DEFAULT '',
      scope           TEXT    NOT NULL,
      resource        TEXT    NOT NULL,
      created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
      revoked_at      TEXT    DEFAULT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_oauth_connections_license ON oauth_connections(license_id);
    CREATE TABLE IF NOT EXISTS oauth_codes (
      code_hash      TEXT    PRIMARY KEY,
      connection_id  INTEGER NOT NULL REFERENCES oauth_connections(id) ON DELETE CASCADE,
      client_id      TEXT    NOT NULL,
      redirect_uri   TEXT    NOT NULL,
      code_challenge TEXT    NOT NULL,
      scope          TEXT    NOT NULL,
      resource       TEXT    NOT NULL,
      expires_at     TEXT    NOT NULL,
      used_at        TEXT    DEFAULT NULL
    );
    CREATE TABLE IF NOT EXISTS oauth_tokens (
      token_hash     TEXT    PRIMARY KEY,
      kind           TEXT    NOT NULL CHECK(kind IN ('access','refresh')),
      connection_id  INTEGER NOT NULL REFERENCES oauth_connections(id) ON DELETE CASCADE,
      client_id      TEXT    NOT NULL,
      scope          TEXT    NOT NULL,
      resource       TEXT    NOT NULL,
      created_at     TEXT    NOT NULL DEFAULT (datetime('now')),
      expires_at     TEXT    NOT NULL,
      used_at        TEXT    DEFAULT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_oauth_tokens_connection ON oauth_tokens(connection_id);
  `);
}

const plus = (s) => `+${Math.round(s)} seconds`;

/* ── Clientes DCR ── */
function createClient({ client_name, logo_uri, client_uri, redirect_uris }) {
  const client_id = 'nkc_' + random(18);
  getDB().prepare('INSERT INTO oauth_clients (client_id, client_name, logo_uri, client_uri, redirect_uris_json) VALUES (?, ?, ?, ?, ?)')
    .run(client_id, client_name, logo_uri, client_uri, JSON.stringify(redirect_uris));
  return getClient(client_id);
}
function getClient(client_id) {
  const r = getDB().prepare('SELECT * FROM oauth_clients WHERE client_id = ?').get(String(client_id));
  return r ? { client_id: r.client_id, client_name: r.client_name, logo_uri: r.logo_uri, client_uri: r.client_uri, redirect_uris: json(r.redirect_uris_json, []), kind: 'dcr', created_at: r.created_at } : null;
}

/* ── Peticiones pendientes ── */
function createRequest(r) {
  const id = random(24);
  const db = getDB();
  db.prepare(`INSERT INTO oauth_requests (id, client_id, client_json, redirect_uri, state, code_challenge, scope, resource, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))`)
    .run(id, r.client.client_id, JSON.stringify(r.client), r.redirect_uri, r.state ?? null, r.code_challenge, r.scope, r.resource, plus(REQUEST_TTL_S));
  if (Math.random() < 0.05) db.prepare("DELETE FROM oauth_requests WHERE expires_at < datetime('now', '-1 day')").run();
  return id;
}
/** Solo las que siguen pendientes y sin caducar. */
function getRequest(id) {
  const r = getDB().prepare("SELECT * FROM oauth_requests WHERE id = ? AND status = 'pending' AND expires_at > datetime('now')").get(String(id || ''));
  return r ? { ...r, client: json(r.client_json, {}) } : null;
}
/** pending → approved|denied, una sola vez. */
const closeRequest = (id, status) => getDB().prepare("UPDATE oauth_requests SET status = ? WHERE id = ? AND status = 'pending' AND expires_at > datetime('now')").run(status, String(id)).changes > 0;

/* ── Conexiones ── */
const countConnections = (license_id) => getDB().prepare('SELECT COUNT(*) c FROM oauth_connections WHERE license_id = ? AND revoked_at IS NULL').get(license_id).c;

/** Crea la fila de api_keys (oauth = 1) y la conexión. → { id, key_id } */
function createConnection({ license_id, mode, name, client, redirect_domain, scope, resource }) {
  const db = getDB();
  return db.transaction(() => {
    const key = db.prepare('INSERT INTO api_keys (license_id, name, key_hash, prefix, mode, client, oauth) VALUES (?, ?, ?, ?, ?, ?, 1)')
      .run(license_id, name, hash('oauth:' + random(32)), 'oauth', mode, '');
    const key_id = Number(key.lastInsertRowid);
    const c = db.prepare('INSERT INTO oauth_connections (license_id, key_id, client_id, client_name, redirect_domain, logo_uri, scope, resource) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(license_id, key_id, client.client_id, String(client.client_name || '').slice(0, 100), redirect_domain, String(client.logo_uri || '').slice(0, 500), scope, resource);
    return { id: Number(c.lastInsertRowid), key_id };
  })();
}

function getConnection(id) {
  return getDB().prepare(`SELECT c.*, k.mode, k.revoked_at AS key_revoked_at, k.last_used_at FROM oauth_connections c
    JOIN api_keys k ON k.id = c.key_id WHERE c.id = ?`).get(id) || null;
}

function listConnections(license_id) {
  const A = require('./agents');
  return getDB().prepare(`SELECT c.id, c.key_id, c.client_id, c.client_name, c.redirect_domain, c.logo_uri, c.scope, c.created_at, k.mode, k.last_used_at
    FROM oauth_connections c JOIN api_keys k ON k.id = c.key_id
    WHERE c.license_id = ? AND c.revoked_at IS NULL AND k.revoked_at IS NULL ORDER BY c.id DESC`).all(license_id)
    .map(r => ({ ...r, scope: r.scope.split(' '), profile: A.getProfile(r.key_id) }));
}

/** Corta la conexión al momento: tokens y códigos fuera, clave desactivada. */
function revokeConnection(id, license_id = null) {
  const db = getDB();
  return db.transaction(() => {
    const c = db.prepare(`SELECT * FROM oauth_connections WHERE id = ? ${license_id == null ? '' : 'AND license_id = ?'}`).get(...(license_id == null ? [id] : [id, license_id]));
    if (!c) return false;
    db.prepare('DELETE FROM oauth_tokens WHERE connection_id = ?').run(c.id);
    db.prepare('DELETE FROM oauth_codes WHERE connection_id = ?').run(c.id);
    db.prepare("UPDATE api_keys SET revoked_at = datetime('now') WHERE id = ? AND revoked_at IS NULL").run(c.key_id);
    return db.prepare("UPDATE oauth_connections SET revoked_at = datetime('now') WHERE id = ? AND revoked_at IS NULL").run(c.id).changes > 0;
  })();
}

/** Para «descargar mis datos» (sin tokens ni hashes). */
function exportConnections(license_id) {
  return getDB().prepare(`SELECT c.id, c.client_id, c.client_name, c.redirect_domain, c.scope, c.created_at, c.revoked_at, k.mode, k.last_used_at
    FROM oauth_connections c JOIN api_keys k ON k.id = c.key_id WHERE c.license_id = ? ORDER BY c.id DESC`).all(license_id);
}

/* ── Códigos ── */
function createCode(c) {
  const code = random(32);
  getDB().prepare(`INSERT INTO oauth_codes (code_hash, connection_id, client_id, redirect_uri, code_challenge, scope, resource, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', ?))`)
    .run(hash(code), c.connection_id, c.client_id, c.redirect_uri, c.code_challenge, c.scope, c.resource, plus(CODE_TTL_S));
  return code;
}
/**
 * Gasta el código (atómico). → { code } si vale; { reused, connection_id } si ya se
 * había usado; null si no existe o caducó.
 */
function useCode(code) {
  const db = getDB();
  const h = hash(code);
  const r = db.prepare('SELECT *, expires_at > datetime(\'now\') AS alive FROM oauth_codes WHERE code_hash = ?').get(h);
  if (!r) return null;
  if (r.used_at) return { reused: true, connection_id: r.connection_id };
  if (!r.alive) return null;
  if (db.prepare("UPDATE oauth_codes SET used_at = datetime('now') WHERE code_hash = ? AND used_at IS NULL").run(h).changes !== 1) return { reused: true, connection_id: r.connection_id };
  return { code: r };
}

/* ── Tokens ── */
const ACCESS_PREFIX = 'nko_at_';
const REFRESH_PREFIX = 'nko_rt_';

function issueTokens({ connection_id, client_id, scope, resource }) {
  const db = getDB();
  const access = ACCESS_PREFIX + random(32), refresh = REFRESH_PREFIX + random(32);
  const ins = db.prepare(`INSERT INTO oauth_tokens (token_hash, kind, connection_id, client_id, scope, resource, expires_at) VALUES (?, ?, ?, ?, ?, ?, datetime('now', ?))`);
  db.transaction(() => {
    ins.run(hash(access), 'access', connection_id, client_id, scope, resource, plus(ACCESS_TTL_S));
    ins.run(hash(refresh), 'refresh', connection_id, client_id, scope, resource, plus(REFRESH_TTL_S));
  })();
  if (Math.random() < 0.02) db.prepare("DELETE FROM oauth_tokens WHERE expires_at < datetime('now', '-1 day')").run();
  return { access_token: access, refresh_token: refresh, expires_in: ACCESS_TTL_S, scope };
}

/** Token de acceso vivo, de una conexión viva. */
function findAccessToken(plain) {
  if (typeof plain !== 'string' || !plain.startsWith(ACCESS_PREFIX)) return null;
  return getDB().prepare(`SELECT t.*, c.key_id, c.license_id FROM oauth_tokens t JOIN oauth_connections c ON c.id = t.connection_id
    WHERE t.token_hash = ? AND t.kind = 'access' AND t.expires_at > datetime('now') AND c.revoked_at IS NULL`).get(hash(plain)) || null;
}

/**
 * Gasta un token de refresco (rota). → { token } si vale; { reused, connection_id }
 * si ya se había usado (robo: el llamante revoca la conexión); null si no existe o caducó.
 */
function useRefreshToken(plain) {
  if (typeof plain !== 'string' || !plain.startsWith(REFRESH_PREFIX)) return null;
  const db = getDB();
  const h = hash(plain);
  const r = db.prepare(`SELECT t.*, t.expires_at > datetime('now') AS alive, c.revoked_at AS conn_revoked FROM oauth_tokens t
    JOIN oauth_connections c ON c.id = t.connection_id WHERE t.token_hash = ? AND t.kind = 'refresh'`).get(h);
  if (!r || r.conn_revoked) return null;
  if (r.used_at) return { reused: true, connection_id: r.connection_id };
  if (!r.alive) return null;
  if (db.prepare("UPDATE oauth_tokens SET used_at = datetime('now') WHERE token_hash = ? AND used_at IS NULL").run(h).changes !== 1) return { reused: true, connection_id: r.connection_id };
  return { token: r };
}

/** RFC 7009: el token (de cualquier tipo) → { kind, connection_id } o null. */
function findAnyToken(plain) {
  const r = getDB().prepare('SELECT kind, connection_id, client_id, scope FROM oauth_tokens WHERE token_hash = ?').get(hash(String(plain || '')));
  return r || null;
}
const deleteToken = (plain) => getDB().prepare('DELETE FROM oauth_tokens WHERE token_hash = ?').run(hash(String(plain || '')));

module.exports = {
  runOAuthSchema, hash, CODE_TTL_S, REQUEST_TTL_S, ACCESS_TTL_S, REFRESH_TTL_S, MAX_CONNECTIONS, ACCESS_PREFIX, REFRESH_PREFIX,
  createClient, getClient, createRequest, getRequest, closeRequest,
  countConnections, createConnection, getConnection, listConnections, revokeConnection, exportConnections,
  createCode, useCode, issueTokens, findAccessToken, useRefreshToken, findAnyToken, deleteToken
};
