// node --test deploy/vigilante/worker.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { run, next, daysToPay, check } from './worker.js';

const MIN = 60000, T0 = Date.UTC(2026, 11, 30, 10, 0);
const world = ({ copies = [T0], emailFails = false } = {}) => {
  const w = { up: true, mails: [], writes: 0, kv: null, emailFails };
  w.env = {
    URL_SALUD: 'https://ejemplo.test/api/health', DE: 'a@ejemplo.test', PARA: 'b@ejemplo.test', DIA_PAGO: '22',
    ESTADO: { get: async () => (w.kv ? JSON.parse(w.kv) : null), put: async (_, v) => { w.kv = v; w.writes++; } },
    EMAIL: { send: async (m) => { if (w.emailFails) throw new Error('correo'); w.mails.push(m); } },
    COPIAS: { list: async ({ cursor }) => { const i = Number(cursor || 0); return { objects: copies.slice(i, i + 1).map(t => ({ uploaded: new Date(t) })), truncated: i + 1 < copies.length, cursor: String(i + 1) }; } }
  };
  w.tick = (now) => run(w.env, now, async () => (w.up ? new Response('{"status":"ok"}') : new Response('x', { status: 502 })));
  return w;
};

test('si va bien, ni correos ni escrituras', async () => { const w = world(); for (let i = 0; i < 20; i++) await w.tick(T0 + i * 5 * MIN); assert.equal(w.mails.length + w.writes, 0); });
test('un fallo suelto no avisa; dos seguidos, sí, y al volver también', async () => {
  const w = world();
  w.up = false; await w.tick(T0); w.up = true; await w.tick(T0 + 5 * MIN); assert.equal(w.mails.length, 0);
  w.up = false; await w.tick(T0 + 10 * MIN); await w.tick(T0 + 15 * MIN);
  assert.match(w.mails[0].subject, /no responde/); assert.match(w.mails[0].text, /error 502/); assert.match(w.mails[0].text, /11:10/);
  w.up = true; await w.tick(T0 + 20 * MIN); await w.tick(T0 + 25 * MIN);
  assert.equal(w.mails.length, 2); assert.match(w.mails[1].subject, /ha vuelto/);
});
test('caído 10 horas: un aviso, otro a las 6 horas, y casi sin escribir', async () => {
  const w = world(); w.up = false;
  for (let i = 0; i < 120; i++) await w.tick(T0 + i * 5 * MIN);
  assert.equal(w.mails.length, 2); assert.match(w.mails[1].subject, /sigue caído/); assert.equal(w.writes, 3);
});
test('si el correo falla, se intenta otra vez', async () => {
  const w = world({ emailFails: true }); w.up = false;
  await w.tick(T0); await assert.rejects(w.tick(T0 + 5 * MIN)); w.emailFails = false; await w.tick(T0 + 10 * MIN);
  assert.equal(w.mails.length, 1);
});
test('copia de la noche: mira todas las páginas, una vez al día', async () => {
  const six = Date.UTC(2026, 11, 30, 6, 0), old = six - 30 * 60 * MIN;
  const ok = world({ copies: [old, six - 3 * 60 * MIN] }); await ok.tick(six); assert.equal(ok.mails.length, 0);
  const bad = world({ copies: [old] }); await bad.tick(six); await bad.tick(six + 5 * MIN); assert.equal(bad.mails.length, 1); assert.match(bad.mails[0].subject, /falta la copia/);
  const none = world({ copies: [] }); await none.tick(six); assert.match(none.mails[0].text, /No hay ninguna/);
});
test('pago del servidor: 5 días antes y la víspera', async () => {
  const w = world({ copies: [Date.UTC(2100, 0, 1)] });
  for (let d = 1; d <= 31; d++) await w.tick(Date.UTC(2027, 0, d, 6, 0));
  assert.deepEqual(w.mails.map(m => m.subject), ['Nokfi: el servidor se paga en 5 días', 'Nokfi: el servidor se paga mañana']);
  assert.equal(daysToPay(Date.UTC(2026, 11, 30, 6), 22), 23);
  assert.equal(daysToPay(Date.UTC(2027, 0, 22, 6), 22), 0);
});
test('check: caído, tarda o contesta otra cosa', async () => {
  assert.equal(await check('x', async () => { throw new TypeError('x'); }), 'no se puede conectar');
  assert.match(await check('x', async () => { throw new DOMException('x', 'TimeoutError'); }), /15 segundos/);
  assert.match(await check('x', async () => new Response('{"status":"mal"}')), /no está bien/);
  assert.equal(next({ fails: 0 }, null, 1).mail, undefined);
});
