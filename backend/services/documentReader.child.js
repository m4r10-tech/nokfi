/**
 * services/documentReader.child.js — el proceso que abre los documentos. Lo lanza documentReader.js con la memoria que
 * puede gastar (MB); recibe uno, contesta y espera al siguiente.
 */
'use strict';

const { Worker } = require('worker_threads');
const einvoice = require('./einvoice');
const { pdfText } = require('../utils/pdfText');

const bytes = Number(process.argv[2]) * 1024 * 1024;

// Lo vigila un hilo suyo: aunque el lector esté atascado, si se infla o la app ya no está, se cierra.
new Worker(`
  const { workerData } = require('worker_threads');
  setInterval(() => { if (process.memoryUsage.rss() > workerData.bytes || process.ppid !== workerData.parent) process.kill(process.pid, 'SIGKILL'); }, 50);
`, { eval: true, workerData: { bytes, parent: process.ppid } });
// Y si aun así al servidor le faltara memoria, que Linux cierre este proceso y no la app.
try { require('fs').writeFileSync('/proc/self/oom_score_adj', '1000'); } catch { /* no es Linux */ }

async function read({ file, name, mime }) {
  const s = await einvoice.readStructured(file, name, mime);
  if (s) return s.invoices?.length > einvoice.MAX_INVOICES ? { error: 'too_many_invoices' } : s;
  return mime === 'application/pdf' && file.data ? { text: await pdfText(file.data) } : null;
}

process.on('disconnect', () => process.exit());
process.on('message', async (job) => {
  let reply;
  try { reply = { out: await read(job) }; } catch { reply = { failed: true }; }
  // Tras un documento grande se queda con la memoria: mejor empezar el siguiente con uno nuevo.
  process.send({ ...reply, tired: process.memoryUsage.rss() > bytes / 2 });
});
