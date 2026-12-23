/**
 * test/paralelo.js — S21: la misma batería que e2e.test.js, repartida en
 * procesos a la vez (cada uno con su puerto y su BD). Lanza TODOS los bloques:
 * los lee del propio e2e.test.js, así que uno nuevo entra solo.
 *
 * Uso: node test/paralelo.js            todo
 *      node test/paralelo.js session21  solo esos bloques
 */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, 'e2e.test.js'), 'utf8');
const all = [...new Set([...src.matchAll(/wants\('([\w-]+)'\)/g)].map(m => m[1]))];
const asked = process.argv.slice(2);
const bad = asked.filter(x => !all.includes(x));
if (bad.length) { console.error('Bloque desconocido:', bad.join(', '), '\nHay:', all.join(', ')); process.exit(2); }
// session10 usa licencias que crea «base»: van en el mismo proceso.
const WITH = { base: 'base,session10' };
const blocks = asked.length ? asked.map(b => (b === 'session10' ? 'base,session10' : b)) : all.filter(b => b !== 'session10').map(b => WITH[b] || b);
const WORKERS = Math.min(6, blocks.length);
const t0 = Date.now();
let next = 0, ok = 0, bads = 0, crashed = 0;

function run(name, port) {
  return new Promise((resolve) => {
    const c = spawn(process.execPath, [path.join(__dirname, 'e2e.test.js')], { env: { ...process.env, E2E_PORT: String(port), E2E_ONLY: name } });
    let out = '';
    c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { out += d; });
    c.on('close', (code) => {
      const m = /✅ (\d+) OK  ❌ (\d+) FAIL/.exec(out);
      if (m) { ok += Number(m[1]); bads += Number(m[2]); }
      if (!m || (code && !Number(m[2]))) crashed++;
      if (code) console.log(`── ${name}\n${out.split('\n').filter(l => /❌|CRASH|FATAL|Error/.test(l)).slice(0, 25).join('\n') || out.slice(-800)}`);
      for (const f of ['', '-wal', '-shm', '.agent-secret', '.files']) fs.rmSync(path.join(__dirname, `test-e2e-${port}.db${f}`), { force: true, recursive: true });
      resolve();
    });
  });
}
async function worker(i) { while (next < blocks.length) await run(blocks[next++], 4100 + i); }

Promise.all(Array.from({ length: WORKERS }, (_, i) => worker(i))).then(() => {
  console.log(`✅ ${ok} OK  ❌ ${bads} FAIL  (${ok + bads} total, ${blocks.length} bloques, ${((Date.now() - t0) / 1000).toFixed(1)} s)${crashed ? `  ⚠ ${crashed} bloques no terminaron` : ''}`);
  process.exit(bads || crashed ? 1 : 0);
});
