/**
 * services/agents/secret.js — sesión 19: secreto del servidor para los agentes.
 *
 * AGENT_SECRET (64 hex) del entorno; si no está, se crea una vez en un archivo
 * 600 junto a la BD (nunca dentro: quien robe la BD no lo tiene). De él salen
 * la huella de los IBAN (HMAC) y la firma Ed25519 de los comprobantes.
 * `secretId` viaja con cada dato: si el secreto cambia, una huella vieja no se
 * compara (en vez de dar una falsa alarma de «IBAN cambiado»).
 */

'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

let cache = null;

function readSecret() {
  const env = String(process.env.AGENT_SECRET || '').trim();
  if (/^[0-9a-f]{64}$/i.test(env)) return Buffer.from(env, 'hex');
  if (env) throw new Error('AGENT_SECRET debe ser 64 caracteres hexadecimales.');
  const dbPath = process.env.DB_PATH || path.join(__dirname, '../../db/nokfi.db');
  const file = `${dbPath}.agent-secret`;
  try { fs.writeFileSync(file, crypto.randomBytes(32).toString('hex'), { mode: 0o600, flag: 'wx' }); }
  catch (e) { if (e.code !== 'EEXIST') throw e; }
  const s = fs.readFileSync(file, 'utf8').trim();
  if (!/^[0-9a-f]{64}$/i.test(s)) throw new Error('El archivo del secreto de agentes no es válido.');
  return Buffer.from(s, 'hex');
}

function keys() {
  if (cache) return cache;
  const master = readSecret();
  const derive = (info) => Buffer.from(crypto.hkdfSync('sha256', master, Buffer.alloc(0), info, 32));
  // Clave Ed25519 determinista a partir de la semilla (cabecera PKCS#8 fija).
  const priv = crypto.createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), derive('nokfi-receipts')]), format: 'der', type: 'pkcs8' });
  const pub = crypto.createPublicKey(priv);
  const publicPem = pub.export({ type: 'spki', format: 'pem' });
  cache = { hmac: derive('nokfi-iban'), files: derive('nokfi-files'), links: derive('nokfi-links'), state: derive('nokfi-mcp-state'), twoFactor: derive('nokfi-2fa'), priv, pub, publicPem, secretId: crypto.createHash('sha256').update(publicPem).digest('hex').slice(0, 12) };
  return cache;
}

/** JSON con las claves ordenadas: el mismo contenido da siempre el mismo texto. */
function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(x => canonical(x === undefined ? null : x)).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}

const sign = (obj) => crypto.sign(null, Buffer.from(canonical(obj)), keys().priv).toString('base64url');
function verify(obj, signature) {
  try { return crypto.verify(null, Buffer.from(canonical(obj)), keys().pub, Buffer.from(String(signature || ''), 'base64url')); } catch { return false; }
}
// S20 (pasaporte): firmar y comprobar bytes con la MISMA clave Ed25519 (eddsa-jcs-2022 firma hashes, no un objeto).
const signBytes = (buf) => crypto.sign(null, buf, keys().priv);
function verifyBytes(buf, signature) {
  try { return crypto.verify(null, buf, keys().pub, signature); } catch { return false; }
}
/** Clave pública como JWK (OKP Ed25519), con `kid` = secretId. */
const publicJwk = () => ({ ...keys().pub.export({ format: 'jwk' }), kid: keys().secretId, alg: 'EdDSA', use: 'sig' });
const ibanHash = (licenseId, iban) => crypto.createHmac('sha256', keys().hmac).update(`${licenseId}:${iban}`).digest('hex');

module.exports = { filesKey: () => keys().files, linksKey: () => keys().links, stateKey: () => keys().state, twoFactorKey: () => keys().twoFactor, canonical, sign, verify, ibanHash, secretId: () => keys().secretId, publicPem: () => keys().publicPem, signBytes, verifyBytes, publicJwk };
