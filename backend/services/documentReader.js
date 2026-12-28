/**
 * services/documentReader.js — S24: los PDF y los XML que llegan de fuera se abren en un proceso aparte.
 *
 * Un archivo de pocos MB puede llevar dentro miles, o atascar al lector. Abierto en el proceso de la app (o en un hilo
 * suyo, que comparte la memoria) la dejaba sin contestar a nadie o sin memoria. Así, si pasa de LIMITS se cierra ese
 * proceso, ese documento da «no se ha podido leer» y lo demás ni se entera.
 *
 * Hay dos lectores como mucho y cada cuenta usa uno: la que mande un documento malo no hace esperar a las demás. Se
 * quedan abiertos entre documentos (arrancar cuesta unas décimas de segundo) y se cierran solos al rato. No reciben
 * ninguna variable de entorno: no hay secretos a su alcance.
 */
'use strict';

const childProcess = require('child_process');
const path = require('path');
const einvoice = require('./einvoice');
const { turns, busy } = require('../utils/turns');

const LIMITS = {
  timeMs: 10000,                    // por documento (caben 5 en una petición y Nginx corta a los 60 s)
  memoryMb: 400,                    // del proceso entero; con un PDF normal, unos 130
  accountBytes: 80 * 1024 * 1024,   // lo que una cuenta puede tener esperando turno, que sigue en la memoria de la app
  totalBytes: 240 * 1024 * 1024,    // y entre todas
  idleMs: 60000
};
const turn = turns({ total: 2, waitMs: 45000 });
const idle = new Set();   // lectores abiertos sin nada que hacer
const held = new Map();   // cuenta → bytes esperando o leyéndose

function start() {
  const child = childProcess.fork(path.join(__dirname, 'documentReader.child.js'), [String(LIMITS.memoryMb)], {
    env: {}, execArgv: ['--max-old-space-size=256'], serialization: 'advanced', stdio: ['ignore', 'ignore', 'inherit', 'ipc']
  });
  child.on('error', () => {});    // no ha podido arrancar o ya no está: lo cuenta `exit` o el tope de tiempo
  child.on('exit', () => idle.delete(child));
  return child;
}
/** Un lector parado no impide que el proceso principal termine. */
const hold = (child, on) => { for (const x of [child, child.channel]) if (x) x[on ? 'ref' : 'unref'](); };
function take() {
  const [child] = idle;
  if (!child) return start();
  idle.delete(child); clearTimeout(child.sleep); hold(child, true);
  return child;
}
function leave(child) {
  hold(child, false);
  idle.add(child);
  child.sleep = setTimeout(() => { idle.delete(child); child.kill('SIGKILL'); }, LIMITS.idleMs).unref();
}

/** Un documento en un lector. Falla si tarda demasiado, si el lector se cierra (memoria) o si no se puede leer. */
function open(job) {
  return new Promise((resolve, reject) => {
    const child = take();
    const end = (error, reply) => {
      clearTimeout(timer);
      child.off('message', done); child.off('exit', gone);
      if (error || reply.tired) child.kill('SIGKILL'); else leave(child);
      if (error || reply.failed) reject(error || new Error('documento ilegible')); else resolve(reply.out);
    };
    const done = (reply) => end(null, reply), gone = () => end(new Error('el lector se ha cerrado'));
    const timer = setTimeout(() => end(new Error('tarda demasiado')), LIMITS.timeMs);
    child.on('message', done); child.on('exit', gone);
    child.send(job, (e) => { if (e) end(e); });
  });
}

/**
 * { invoices } si es una factura electrónica, { error } si es un XML que no se entiende o con demasiadas facturas, { text } si es
 * un PDF, o null si no hay nada que abrir (una imagen o un texto: los lee la IA).
 * `owner`: la cuenta que lo manda. `bytes`: lo que ocupa su petición entera, que espera con él.
 */
async function read(f, name, mime, { owner, bytes = 0 }) {
  if (!(await einvoice.mustOpen(f, name, mime))) return null;
  const file = typeof f.text === 'string' && f.text.trim() ? { text: f.text } : { data: f.data };
  const size = Math.max(bytes, (file.text || file.data).length), mine = held.get(owner) || 0;
  const all = [...held.values()].reduce((a, b) => a + b, 0);
  if (mine + size > LIMITS.accountBytes || all + size > LIMITS.totalBytes) throw busy();
  held.set(owner, mine + size);
  try { return await turn(owner, () => open({ file, name, mime })); }
  finally { const left = held.get(owner) - size; if (left > 0) held.set(owner, left); else held.delete(owner); }
}

module.exports = { read, LIMITS, _idle: idle };
