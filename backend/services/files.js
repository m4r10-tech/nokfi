/**
 * services/files.js — S21: documentos que el dueño elige guardar junto a su apunte.
 * Cifrados (AES-256-GCM) en <BD>.files/, carpeta 700 y archivos 600. Cada noche se copian, tal
 * cual, fuera del servidor (scripts/offsite-backup.js). Se borran con el apunte, con la cuenta, a mano o a los
 * RETENTION_DAYS días; sweep() quita del disco lo que ya no está en la BD.
 * S23: también los que manda una IA o un flujo y aún no tienen apunte (db/uploads.js): mismo plazo y mismo espacio.
 */
'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const DB = require('../db/quarter');
const U = require('../db/uploads');
const { getDB } = require('../db/database');

const MAX_BYTES = 4 * 1024 * 1024;
const QUOTA_BYTES = 200 * 1024 * 1024;
const MIN_FREE_BYTES = 3 * 1024 * 1024 * 1024; // nunca se llena el disco del servidor
const RETENTION_DAYS = 455; // 15 meses: el trimestre y el resumen anual
const DIR = `${process.env.DB_PATH || path.join(__dirname, '../db/nokfi.db')}.files`;
const EXT = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/xml': 'xml' };

/** Tipo real por sus primeros bytes: lo que diga el navegador no vale. */
function sniff(b) {
  if (b.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  if (/^\s*<\?xml/.test(b.subarray(0, 200).toString('utf8'))) return 'application/xml'; // \s ya incluye la marca BOM; repetirla aparte colgaba el servidor
  return null;
}
const cleanName = (n) => String(n || '').normalize('NFC').replace(/[\u0000-\u001f\u007f/\\:*?"<>|]/g, '_').replace(/^\.+/, '').trim().slice(0, 120).replace(/[\ud800-\udbff]$/, ''); // S24: sin medio emoji al cortar
const key = () => require('./agents/secret').filesKey();
const file = (disk_name) => path.join(DIR, disk_name);

/** Comprueba, cifra y escribe en el disco → { disk_name, mime, bytes } o { error }. `freed`: lo que deja libre el que sustituye. */
function store(license_id, buf, freed = 0, disk_name = crypto.randomBytes(16).toString('hex')) {
  if (!Buffer.isBuffer(buf) || !buf.length) return { error: 'invalid_input' };
  if (buf.length > MAX_BYTES) return { error: 'file_too_big' };
  const mime = sniff(buf);
  if (!mime) return { error: 'file_type' };
  if (DB.usage(license_id).bytes - freed + buf.length > QUOTA_BYTES) return { error: 'files_full' };
  fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
  const free = fs.statfsSync(DIR);
  if (free.bavail * free.bsize < MIN_FREE_BYTES) { console.error('[FILES] poco espacio libre: no se guardan documentos'); return { error: 'files_unavailable' }; }
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  c.setAAD(Buffer.from(`${license_id}:${disk_name}`));
  const enc = Buffer.concat([c.update(buf), c.final()]);
  fs.writeFileSync(file(disk_name), Buffer.concat([iv, c.getAuthTag(), enc]), { mode: 0o600, flag: 'wx' });
  return { disk_name, mime, bytes: buf.length };
}
const nameFor = (name, mime) => cleanName(name) || `documento.${EXT[mime]}`;

function save(license_id, entry_id, buf, name) {
  const old = DB.getFile(license_id, entry_id), f = store(license_id, buf, old?.bytes);
  if (f.error) return f;
  let out;
  try { out = DB.saveFile(license_id, entry_id, { ...f, name: nameFor(name, f.mime) }); }
  catch (e) { unlink(f.disk_name); throw e; }
  if (old) unlink(old.disk_name);
  return { file: out };
}

/* ── S23: archivos sin apunte todavía ── */
/** Su nombre en el disco sale del file_id: así, cuando ya está unido a un apunte, se sabe que es ese y repetir la llamada no falla. */
const diskNameOf = (file_id) => crypto.createHash('sha256').update(String(file_id)).digest('hex').slice(0, 32);
/** `claim`: gasta el enlace de subida en la misma transacción; si otro llegó antes, no se guarda nada. */
function saveUpload(license_id, buf, { id = U.newId(), name, livemode, claim = () => true }) {
  let f;
  try { f = store(license_id, buf, 0, diskNameOf(id)); } catch (e) { if (e.code === 'EEXIST') return { error: 'link_used' }; throw e; } // dos subidas a la vez con el mismo enlace
  if (f.error) return f;
  let out = null;
  try { out = getDB().transaction(() => (claim() ? U.add(license_id, { ...f, id, livemode, name: nameFor(name, f.mime), days: RETENTION_DAYS }) : null))(); }
  finally { if (!out) unlink(f.disk_name); }
  return out ? { file: out } : { error: 'link_used' };
}
/** Pasa a ser el documento del apunte: cambia de tabla (ya va cifrado) y su file_id deja de existir. null si ya no estaba. */
function attach(license_id, entry_id, u) {
  const old = DB.getFile(license_id, entry_id);
  const out = getDB().transaction(() => (U.take(license_id, u.id) ? DB.saveFile(license_id, entry_id, u) : null))();
  if (out && old) unlink(old.disk_name);
  return out;
}
/** Otra copia del mismo archivo, para un segundo apunte → datos para DB.saveFile, o null si no se puede. */
function copy(license_id, u) {
  const data = read(license_id, u), f = data ? store(license_id, data) : { error: 'missing' };
  return f.error ? null : { ...f, name: u.name, created_at: u.created_at };
}
/** Contenido, o null si no está en el disco (p. ej. tras restaurar una copia de la BD). */
function read(license_id, f) {
  try {
    const b = fs.readFileSync(file(f.disk_name));
    const d = crypto.createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
    d.setAAD(Buffer.from(`${license_id}:${f.disk_name}`)); d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]);
  } catch (e) { console.error('[FILES] lectura:', e.message); return null; }
}
function unlink(disk_name) {
  require('../db/erased').file(disk_name); // S24: esta noche se borra también de la copia
  try { fs.unlinkSync(file(disk_name)); } catch (e) { if (e.code !== 'ENOENT') console.error('[FILES] borrado:', e.message); }
}
function remove(license_id, entry_id) {
  const f = DB.getFile(license_id, entry_id);
  if (!f || !DB.deleteFile(license_id, entry_id)) return false;
  unlink(f.disk_name);
  return true;
}
/** S24: uno solo de los que aún no tienen apunte. */
function removeUpload(license_id, id) {
  const u = U.list(license_id).find(x => x.id === id);
  if (!u || !U.take(license_id, id)) return false;
  unlink(u.disk_name);
  return true;
}
function removeAll(license_id) {
  const all = [...DB.listFiles(license_id), ...U.list(license_id)];
  DB.deleteAllFiles(license_id); U.removeAll(license_id);
  for (const f of all) unlink(f.disk_name);
  return all.length;
}
/** Caducados y restos en disco de apuntes o cuentas borrados. */
function sweep() {
  DB.deleteOldFiles(RETENTION_DAYS); U.purge();
  let names; try { names = fs.readdirSync(DIR); } catch { return 0; }
  const alive = DB.diskNames(); let n = 0;
  for (const x of names) if (/^[0-9a-f]{32}$/.test(x) && !alive.has(x)) { unlink(x); n++; }
  return n;
}

module.exports = { MAX_BYTES, QUOTA_BYTES, RETENTION_DAYS, DIR, EXT, sniff, cleanName, save, saveUpload, attach, copy, unlink, read, remove, removeUpload, removeAll, sweep, diskNameOf };
