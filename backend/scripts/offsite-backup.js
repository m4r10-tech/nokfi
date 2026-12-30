#!/usr/bin/env node
/**
 * scripts/offsite-backup.js — copias de seguridad fuera del VPS, en Cloudflare R2.
 *
 * Lo llama backup-db.sh cada noche con la copia local ya verificada. La copia de la BD se comprime (gzip) y se CIFRA
 * (AES-256-GCM) antes de salir del servidor: en R2 solo hay datos ilegibles sin BACKUP_ENCRYPTION_KEY. Los documentos de los
 * usuarios ya están cifrados en el disco (services/files.js) y se suben tal cual: se abren con el secreto de los agentes.
 * Las dos claves se guardan también fuera del VPS (gestor de contraseñas): sin ellas no se puede restaurar.
 *
 *   db/          la de cada noche               30 días
 *   semanal/     la primera de cada semana      3 meses
 *   mensual/     la primera de cada mes         12 meses
 *   documentos/  cada archivo, una sola vez     hasta que se borra en Nokfi
 *   borradas/    qué cuentas se han borrado (número y fecha), para volver a quitarlas al restaurar una copia antigua
 *
 * Los plazos son reglas de ciclo de vida del bucket, y sus reglas de bloqueo impiden borrar antes las de la BD, también desde
 * el VPS (docs/deploy.md §10). «La primera de cada semana o mes» y no «el domingo» o «el día 1»: si esa noche falla, se hace
 * la siguiente. Lo que falle no impide lo demás: queda en db/backups/offsite.json y lo dice el informe diario.
 *
 * Uso:       node scripts/offsite-backup.js db/backups/nokfi-XXXX.db
 * Listar:    node scripts/offsite-backup.js --list
 * Probar:    node scripts/offsite-backup.js --ensayo      (baja las últimas, las abre y las borra; solo, una vez al mes)
 * Restaurar: node scripts/offsite-backup.js --restore latest salida.db   (o --restore mensual/nokfi-XXXX.db.gz.enc salida.db)
 *            node scripts/offsite-backup.js --restore-files carpeta      (los documentos)
 *            node scripts/offsite-backup.js --decrypt copia.db.gz.enc salida.db   (archivo ya descargado)
 * Formato del archivo: "NKB1" | iv(12) | tag(16) | datos cifrados (gzip de la BD).
 */

'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const Database = require('better-sqlite3');
const R2 = require('../utils/r2');

const BACKEND = path.join(__dirname, '..');
const MAGIC = Buffer.from('NKB1');
const ERASED_KEY = 'borradas/cuentas.enc';
const DOC = /^[0-9a-f]{32}$/;

function key() {
  const k = String(process.env.BACKUP_ENCRYPTION_KEY || '');
  if (!/^[0-9a-f]{64}$/i.test(k)) throw new Error('BACKUP_ENCRYPTION_KEY debe tener 64 caracteres hex (openssl rand -hex 32)');
  return Buffer.from(k, 'hex');
}

function encrypt(buf) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([c.update(zlib.gzipSync(buf, { level: 9 })), c.final()]);
  return Buffer.concat([MAGIC, iv, c.getAuthTag(), data]);
}

function decrypt(buf) {
  if (!buf.subarray(0, 4).equals(MAGIC)) throw new Error('No es una copia de Nokfi (NKB1)');
  const d = crypto.createDecipheriv('aes-256-gcm', key(), buf.subarray(4, 16));
  d.setAuthTag(buf.subarray(16, 32));
  return zlib.gunzipSync(Buffer.concat([d.update(buf.subarray(32)), d.final()]));
}

/** Carpeta de los documentos: la misma que services/files.js (DB_PATH, si es relativa, sale de backend/). */
const filesDir = () => `${path.resolve(BACKEND, process.env.DB_PATH || 'db/nokfi.db')}.files`;
const monthOf = (name) => /nokfi-(\d{6})/.exec(name)?.[1] || null;
/** Lunes de la semana de una copia, por la fecha de su nombre. */
function weekOf(name) {
  const m = /nokfi-(\d{4})(\d{2})(\d{2})/.exec(name);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
/** Abre una copia en memoria: en el disco, SQLite dejaría archivos -wal y -shm a su lado. Los bytes 18 y 19 son el modo WAL. */
function openCopy(buf) {
  const b = Buffer.from(buf);
  b[18] = b[19] = 1;
  return new Database(b);
}
/** Lee una tabla de la copia; una copia anterior a la S24 no la tiene. */
function rows(db, table, sql) {
  return db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(table) ? db.prepare(sql).all() : [];
}

/** Sube la copia de la semana o del mes si aún no hay ninguna. → true si la ha subido */
async function periodCopy(prefix, periodOf, name, body) {
  if ((await R2.list(prefix)).some(o => periodOf(o.key) === periodOf(name))) return false;
  await R2.put(prefix + name, body);
  return true;
}

/** Documentos: sube los nuevos y quita los que se han borrado en Nokfi. Lo que falta en el servidor sin haberse borrado, no se toca. */
async function syncFiles(db) {
  const erased = new Set(rows(db, 'deleted_files', 'SELECT disk_name n FROM deleted_files').map(r => r.n));
  const alive = new Set(['ledger_files', 'uploads'].flatMap(t => rows(db, t, `SELECT disk_name n FROM ${t}`)).map(r => r.n));
  const remote = new Map((await R2.list('documentos/')).map(o => [o.key.slice('documentos/'.length), o.size]));
  const dir = filesDir();
  let names = [];
  try { names = fs.readdirSync(dir).filter(n => DOC.test(n)); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const local = new Set(names);
  const out = { uploaded: 0, removed: 0, total: 0, bytes: 0, problems: [] };
  let failed = 0, lastError = '';
  const attempt = async (fn) => { try { await fn(); return true; } catch (e) { failed++; lastError = e.message; return false; } };
  for (const n of local) {
    if (erased.has(n)) continue;
    let body;
    try { body = fs.readFileSync(path.join(dir, n)); } catch (e) { if (e.code === 'ENOENT') continue; throw e; } // lo acaban de borrar
    if (remote.get(n) === body.length) continue;
    if (await attempt(() => R2.put(`documentos/${n}`, body))) { remote.set(n, body.length); out.uploaded++; }
  }
  for (const n of [...remote.keys()]) {
    if (erased.has(n) && await attempt(() => R2.del(`documentos/${n}`))) { remote.delete(n); out.removed++; }
  }
  if (failed) out.problems.push(`${failed} documentos no se han podido subir o borrar en R2 (${lastError})`);
  const gone = [...alive].filter(n => !local.has(n));
  const lost = gone.filter(n => !remote.has(n)).length;
  if (gone.length - lost) out.problems.push(`${gone.length - lost} documentos faltan en el servidor pero están en R2: --restore-files`);
  if (lost) out.problems.push(`${lost} documentos no están ni en el servidor ni en R2`);
  const extra = [...remote.keys()].filter(n => !alive.has(n) && !local.has(n) && !erased.has(n)).length;
  if (extra) out.problems.push(`${extra} documentos de R2 ya no son de nadie`);
  out.total = remote.size;
  out.bytes = [...remote.values()].reduce((s, b) => s + b, 0);
  return out;
}

/** Cuentas borradas que se saben fuera del servidor. [] si aún no hay lista. */
async function readErased() {
  try { return JSON.parse(decrypt(await R2.get(ERASED_KEY)).toString('utf8')); } catch (e) { if (e.status === 404) return []; throw e; }
}
/** Añade las nuevas a la lista de R2, que sobrevive aunque se pierda la BD, y quita las de más de 400 días. */
async function syncErased(db) {
  const limit = new Date(Date.now() - 400 * 86400000).toISOString().slice(0, 19).replace('T', ' ');
  const before = await readErased(), all = new Map();
  for (const r of [...before, ...rows(db, 'deleted_accounts', 'SELECT license_id id, deleted_at at FROM deleted_accounts')]) if (r.at >= limit) all.set(`${r.id}|${r.at}`, { id: r.id, at: r.at });
  const list = [...all.values()];
  if (list.length !== before.length || before.some(r => !all.has(`${r.id}|${r.at}`))) await R2.put(ERASED_KEY, encrypt(Buffer.from(JSON.stringify(list))));
  return list.length;
}

/** Baja la última de cada noche y la última mensual, las abre (en memoria) y las cuenta, y compara un documento. */
async function rehearse() {
  const seen = [];
  for (const prefix of ['db/', 'mensual/']) {
    const last = (await R2.list(prefix)).pop();
    if (!last) continue;
    const db = openCopy(decrypt(await R2.get(last.key)));
    try {
      if (db.pragma('integrity_check', { simple: true }) !== 'ok') throw new Error(`${last.key} está dañada`);
      seen.push(`${last.key}: ${db.prepare('SELECT COUNT(*) c FROM licenses').get().c} cuentas y ${db.prepare('SELECT COUNT(*) c FROM ledger_entries').get().c} apuntes`);
    } finally { db.close(); }
  }
  if (!seen.length) throw new Error('no hay ninguna copia en R2');
  const doc = (await R2.list('documentos/')).find(o => fs.existsSync(path.join(filesDir(), path.basename(o.key))));
  if (doc) {
    if (!(await R2.get(doc.key)).equals(fs.readFileSync(path.join(filesDir(), path.basename(doc.key))))) throw new Error('un documento de R2 no es igual que el del servidor');
    seen.push('un documento, igual que el del servidor');
  }
  return seen;
}

/** Todo lo de una noche. Falla solo si no sube la copia diaria; lo demás va en `problems`. */
async function backup(file) {
  const plain = fs.readFileSync(file), body = encrypt(plain);
  // Comprobación antes de subir: la copia cifrada se descifra igual que el original.
  if (!decrypt(body).equals(plain)) throw new Error('La verificación del cifrado ha fallado');
  const name = `${path.basename(file)}.gz.enc`;
  await R2.put(`db/${name}`, body);
  const out = { at: new Date().toISOString(), kb: Math.round(body.length / 1024), weekly: false, monthly: false, files: null, rehearsal: null, problems: [] };
  const step = async (what, fn) => { try { return await fn(); } catch (e) { out.problems.push(`${what}: ${e.message}`); return null; } };
  out.weekly = await step('copia semanal en R2', () => periodCopy('semanal/', weekOf, name, body));
  out.monthly = await step('copia mensual en R2', () => periodCopy('mensual/', monthOf, name, body));
  const db = openCopy(plain);
  try {
    out.files = await step('documentos en R2', () => syncFiles(db));
    await step('lista de cuentas borradas en R2', () => syncErased(db));
  } finally { db.close(); }
  if (out.files) { out.problems.push(...out.files.problems); delete out.files.problems; }
  if (out.monthly) out.rehearsal = await step('ensayo de restauración', rehearse);
  return out;
}

/** Descarga una copia y la descifra en un archivo nuevo, sin las cuentas que se han borrado después. */
async function restore(objectKey, out) {
  if (!objectKey || !out) throw new Error('Uso: offsite-backup.js --restore <mensual/archivo.db.gz.enc|latest> <salida.db>');
  if (fs.existsSync(out)) throw new Error(`${out} ya existe; no se sobrescribe`);
  if (objectKey === 'latest') {
    const last = (await R2.list('db/')).pop();
    if (!last) throw new Error('No hay copias en R2');
    objectKey = last.key;
  }
  const erased = await readErased(); // antes de escribir nada: si no se sabe qué cuentas se borraron, no se restaura
  fs.writeFileSync(out, decrypt(await R2.get(objectKey)), { mode: 0o600 });
  return { objectKey, erased: erased.length ? await eraseAgain(out, erased) : 0 };
}
/** Con el mismo código que borra una cuenta en Nokfi, sobre la BD restaurada (abrirla la pone también al día). */
async function eraseAgain(out, erased) {
  process.env.DB_PATH = path.resolve(out);
  const DB = require('../db/database'), { eraseLocal } = require('../services/accounts');
  await DB.initDB();
  const db = DB.getDB();
  let n = 0;
  try {
    for (const e of erased) {
      const l = db.prepare('SELECT * FROM licenses WHERE id = ? AND created_at <= ?').get(e.id, e.at); // el número puede ser de una cuenta posterior
      if (l) { eraseLocal(l); n++; }
      db.prepare('INSERT OR IGNORE INTO deleted_accounts (license_id, deleted_at) VALUES (?, ?)').run(e.id, e.at);
    }
  } finally { db.close(); }
  return n;
}

async function restoreFiles(dir) {
  if (!dir) throw new Error('Uso: offsite-backup.js --restore-files <carpeta>');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  let n = 0;
  for (const o of await R2.list('documentos/')) {
    const f = path.join(dir, path.basename(o.key));
    if (fs.existsSync(f)) continue;
    fs.writeFileSync(f, await R2.get(o.key), { mode: 0o600 });
    n++;
  }
  return n;
}

async function main() {
  require('dotenv').config({ path: path.join(BACKEND, '.env') });
  const [cmd, a, b] = process.argv.slice(2);
  if (cmd === '--decrypt') {
    fs.writeFileSync(b, decrypt(fs.readFileSync(a)), { mode: 0o600 });
    console.log(`[offsite] Descifrada → ${b}`);
  } else if (cmd === '--list') {
    for (const p of ['db/', 'semanal/', 'mensual/', 'documentos/']) for (const o of await R2.list(p)) console.log(`${o.key}\t${Math.round(o.size / 1024)} KB`);
  } else if (cmd === '--ensayo') {
    for (const s of await rehearse()) console.log(`[offsite] Ensayo OK → ${s}`);
  } else if (cmd === '--restore') {
    const r = await restore(a, b);
    console.log(`[offsite] Restaurada ${r.objectKey} → ${b}${r.erased ? ` (quitadas otra vez ${r.erased} cuentas borradas)` : ''}`);
  } else if (cmd === '--restore-files') {
    console.log(`[offsite] ${await restoreFiles(a)} documentos → ${a}`);
  } else {
    if (!cmd || !fs.existsSync(cmd)) throw new Error('Uso: offsite-backup.js <copia.db>');
    const r = await backup(cmd);
    fs.writeFileSync(path.join(path.dirname(cmd), 'offsite.json'), JSON.stringify(r), { mode: 0o600 }); // lo lee services/opsReport.js
    console.log(`[offsite] OK → ${path.basename(cmd)} (${r.kb} KB cifrados)${r.weekly ? ' · semanal' : ''}${r.monthly ? ' · mensual' : ''}${r.files ? ` · documentos: ${r.files.total} (+${r.files.uploaded} −${r.files.removed})` : ''}`);
    for (const p of r.problems) console.error(`[offsite] AVISO: ${p}`);
  }
}

if (require.main === module) {
  main().catch(e => { console.error(`[offsite] ERROR: ${e.message}`); process.exit(1); });
}

module.exports = { encrypt, decrypt, backup, rehearse, restore, restoreFiles, weekOf };
