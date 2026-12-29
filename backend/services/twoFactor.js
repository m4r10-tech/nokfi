/**
 * services/twoFactor.js — S24: verificación en dos pasos, opcional y con la app que el dueño prefiera (Google Authenticator, Authy,
 * 1Password, Aegis…).
 *
 * RFC 6238 tal como la entienden todas: SHA-1, 6 cifras, 30 segundos y un secreto de 20 bytes. Vale también el código de antes y el
 * de después, por si el reloj del móvil no va fino, y cada uno una sola vez. Se calcula con `crypto` de Node y el QR se dibuja aquí:
 * el secreto no sale nunca hacia otro servicio.
 *
 * El secreto se guarda cifrado con una clave que no está en la base de datos (services/agents/secret.js). Si esa clave se pierde,
 * los códigos de la app dejan de valer, pero los de recuperación siguen: son un hash y no dependen de ella.
 */

'use strict';

const crypto = require('crypto');
const QRCode = require('qrcode');
const { getDB } = require('../db/database');
const S = require('../db/security');
const { twoFactorKey } = require('./agents/secret');

const STEP_MS = 30 * 1000;
const CODES = 10; // de recuperación

/* ── Código de la app ── */

function hotp(secret, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = crypto.createHmac('sha1', secret).update(counter).digest(), at = mac[19] & 15;
  return String((mac.readUInt32BE(at) & 0x7fffffff) % 1e6).padStart(6, '0');
}

/** En qué intervalo de 30 segundos es bueno ese código, o null. Mira siempre los tres. */
function stepOf(secret, code) {
  const now = Math.floor(Date.now() / STEP_MS), given = Buffer.from(code);
  return [now - 1, now, now + 1].filter((step) => crypto.timingSafeEqual(Buffer.from(hotp(secret, step)), given)).pop() ?? null;
}

/* ── El secreto, cifrado. El id de la cuenta va atado: copiado a otra fila, no se abre ── */

function seal(license_id, secret) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', twoFactorKey(), iv).setAAD(Buffer.from(String(license_id)));
  const data = Buffer.concat([c.update(secret), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString('base64');
}
function open(row) {
  try {
    const b = Buffer.from(row.secret, 'base64');
    const d = crypto.createDecipheriv('aes-256-gcm', twoFactorKey(), b.subarray(0, 12)).setAAD(Buffer.from(String(row.license_id))).setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]);
  } catch (e) {
    console.error('[2FA] no se puede leer el secreto de la cuenta %s (¿ha cambiado el del servidor?): solo valen sus códigos de recuperación. %s', row.license_id, e.message);
    return null;
  }
}

/* ── Códigos de recuperación: 60 bits, sin letras que se confundan (i, l, o, u) ── */

const LETTERS = '0123456789abcdefghjkmnpqrstvwxyz';
const RECOVERY = /^[0-9a-hjkmnp-tv-z]{12}$/;
const newCode = () => Array.from({ length: 12 }, () => LETTERS[crypto.randomInt(32)]).join('');
/** Lento a propósito, para quien robe la base de datos y quiera ir probando. */
const hashCode = (license_id, code) => crypto.scryptSync(code, `nokfi-recovery:${license_id}`, 32, { N: 8192, r: 8, p: 1 }).toString('hex');
function newCodes(license_id) {
  const codes = Array.from({ length: CODES }, newCode);
  return { hashes: codes.map((c) => hashCode(license_id, c)), codes: codes.map((c) => c.match(/.{4}/g).join('-')) };
}

/** Lo que se escribe en el campo: con espacios, guiones o mayúsculas da igual; y una «o» es un cero y una «i» o una «l», un uno. */
const clean = (text) => String(text).toLowerCase().replace(/[\s-]/g, '').replace(/o/g, '0').replace(/[il]/g, '1');

/**
 * Comprueba y gasta un código, de la app o de recuperación.
 * → { ok: true } · { ok: true, recovery: true, left } · { ok: false } · { ok: false, used: true } (bueno, pero ya usado)
 */
function verify(license_id, text) {
  const row = S.twoFactorOf(license_id), code = clean(text);
  if (!row) return { ok: false };
  if (/^\d{6}$/.test(code)) {
    const secret = open(row), step = secret && stepOf(secret, code);
    if (step === null) return { ok: false };
    return S.useStep(license_id, step) ? { ok: true } : { ok: false, used: true };
  }
  if (!RECOVERY.test(code) || !S.useCode(license_id, hashCode(license_id, code))) return { ok: false };
  return { ok: true, recovery: true, left: S.codesLeft(license_id) };
}

/* ── Activarla ── */

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const base32 = (buf) => [...buf].map((b) => b.toString(2).padStart(8, '0')).join('').match(/.{5}/g).map((x) => B32[parseInt(x, 2)]).join('');

/** Primer paso: el secreto nuevo, para escanear o escribir a mano. No protege nada hasta `enable`. null = ya estaba activada. */
async function begin(license) {
  const secret = crypto.randomBytes(20), text = base32(secret);
  if (!S.startTwoFactor(license.id, seal(license.id, secret))) return null;
  // Con varias cuentas en el mismo correo, el final de la clave las distingue: hay apps que pisan una entrada con el mismo nombre.
  const several = getDB().prepare('SELECT COUNT(*) c FROM licenses WHERE email = ?').get(license.email).c > 1;
  const uri = `otpauth://totp/Nokfi:${encodeURIComponent(license.email + (several ? ` (${license.key.slice(-4)})` : ''))}?secret=${text}&issuer=Nokfi`;
  const svg = await QRCode.toString(uri, { type: 'svg', margin: 4, errorCorrectionLevel: 'M' });
  return { uri, secret: text.match(/.{4}/g).join(' '), qr: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}` };
}

/** Segundo paso: el primer código demuestra que la app lo tiene. → { codes } · { error: 'two_factor_expired' | 'two_factor_invalid' } */
function enable(license_id, text) {
  const row = S.pendingTwoFactor(license_id), code = clean(text);
  if (!row) return { error: 'two_factor_expired' };
  const secret = open(row), step = secret && /^\d{6}$/.test(code) ? stepOf(secret, code) : null;
  if (step === null) return { error: 'two_factor_invalid' };
  const { codes, hashes } = newCodes(license_id);
  S.enableTwoFactor(license_id, step, hashes);
  return { codes };
}

function renewCodes(license_id) {
  const { codes, hashes } = newCodes(license_id);
  S.replaceCodes(license_id, hashes);
  return codes;
}

module.exports = { begin, enable, verify, renewCodes, hotp };
