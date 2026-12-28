/**
 * S24: una descarga que se corta a mitad (el ZIP del trimestre se manda según se hace) es un error que se puede enseñar.
 * Sin esto, la función se rompía y el botón se quedaba girando para siempre.
 * Uso: node test/s24-descarga.test.mjs
 */
import { build } from 'esbuild';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(os.tmpdir(), `nokfi-s24-descarga-${process.pid}.test.mjs`);
await build({ stdin: { contents: "export { quarterApi, shareApi } from './src/middleware/api.js';", resolveDir: root, loader: 'js' }, bundle: true, format: 'esm', platform: 'node', define: { 'import.meta.env': '{}' }, outfile: out, logLevel: 'error' });
const { quarterApi, shareApi } = await import(pathToFileURL(out).href);
fs.rmSync(out, { force: true });

let fail = 0;
const check = (label, ok) => { if (ok) console.log('✅', label); else { fail++; console.log('❌', label); } };

const clicks = [];
Object.assign(globalThis, { document: { createElement: () => ({ click() { clicks.push(this.download); }, remove() {} }), body: { appendChild() {} } } });
URL.createObjectURL = () => 'blob:x'; URL.revokeObjectURL = () => {};
const answer = (stream) => { globalThis.fetch = async () => new Response(stream, { status: 200, headers: { 'Content-Type': 'application/zip', 'Content-Disposition': 'attachment; filename="trimestre_2026-Q4.zip"' } }); };
const get = (fn) => fn().catch(e => ({ thrown: e.message }));

answer(new ReadableStream({ start(c) { c.enqueue(new Uint8Array([1, 2])); c.close(); } }));
const good = await get(() => quarterApi.package('2026-Q4'));
check('S24 descarga: entera, se guarda con su nombre', good.ok === true && clicks.join() === 'trimestre_2026-Q4.zip');
for (const [who, fn] of [['al dueño', () => quarterApi.package('2026-Q4')], ['a la gestoría', () => shareApi.package('x')]]) {
  let n = 0;
  answer(new ReadableStream({ pull(c) { if (n++) c.error(new TypeError('terminated')); else c.enqueue(new Uint8Array([1, 2])); } }));
  const cut = await get(fn);
  check(`S24 descarga: cortada a mitad, ${who} le da el error de conexión y no guarda nada`, cut.ok === false && cut.data?.error === 'network_error' && clicks.length === 1);
}
process.exit(fail ? 1 : 0);
