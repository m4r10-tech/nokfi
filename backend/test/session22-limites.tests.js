/**
 * test/session22-limites.tests.js — S22: a quién se le cuenta cada petición (límites de server.js).
 *
 * Antes toda /api contaba junta y por IP (200 cada 15 min en producción): una oficina, o una persona con su
 * agente en la misma red, agotaba el cupo y la app decía «Demasiados intentos» durante un cuarto de hora.
 *   · Con sesión, cuenta para la cuenta, entre desde donde entre.
 *   · Sin sesión, o con una que no vale, cuenta para la IP y con el límite de siempre.
 *   · La API y el MCP tienen el suyo por IP y no gastan el de la web.
 */
'use strict';

const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const { spawn } = require('child_process');

module.exports = async function session22LimitesTests({ check, getDB }) {
  const { createSession } = require('../db/database'), { createApiKey } = require('../db/apikeys');
  const agent = new http.Agent({ keepAlive: true, maxSockets: 25 });
  const port = Number(process.env.PORT);

  // Con trust proxy 1, X-Forwarded-For es la IP del visitante (en producción la pone Nginx).
  function req(method, p, { ip = '198.51.100.1', auth, body, to = port } = {}) {
    return new Promise((resolve, reject) => {
      const data = body ? JSON.stringify(body) : '';
      const headers = { 'Content-Type': 'application/json', 'X-Forwarded-For': ip, 'Content-Length': Buffer.byteLength(data), Accept: 'application/json, text/event-stream' };
      if (auth) headers.Authorization = `Bearer ${auth}`;
      const r = http.request({ host: '127.0.0.1', port: to, path: p, method, headers, agent }, (res) => {
        let b = '';
        res.on('data', d => { b += d; });
        res.on('end', () => { let json; try { json = JSON.parse(b); } catch { json = null; } resolve({ status: res.statusCode, limit: Number(res.headers['ratelimit-limit']), left: Number(res.headers['ratelimit-remaining']), json }); });
      });
      r.on('error', reject);
      r.setTimeout(10000, () => r.destroy(new Error('timeout')));
      r.end(data);
    });
  }
  const account = (n) => Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'pro', 'active', 'x')").run(`S22L-BBBB-CCCC-100${n}`, `s22l${n}@example.com`).lastInsertRowid);
  const web = (o) => req('GET', '/api/profile', o);
  const mcp = { jsonrpc: '2.0', id: 1, method: 'tools/list' };

  /* ── En qué cuenta cae cada petición ── */
  const A = account(1), B = account(2), sA = createSession(A).token, sB = createSession(B).token, sA2 = createSession(A).token;
  const office = '198.51.100.10', phone = '198.51.100.11';
  let a;
  for (let i = 0; i < 5; i++) a = await web({ ip: office, auth: sA });
  const b = await web({ ip: office, auth: sB });
  check('S22 límites: dos cuentas en la misma oficina no se gastan el cupo la una a la otra', () => a.status === 200 && b.status === 200 && a.left === a.limit - 5 && b.left === b.limit - 1);
  const out = await web({ ip: phone, auth: sA }), second = await web({ ip: phone, auth: sA2 });
  check('S22 límites: la misma cuenta suma aunque cambie de IP o de sesión', () => out.left === a.left - 1 && second.left === a.left - 2);
  const anon = await web({ ip: office });
  check('S22 límites: sin sesión cuenta la IP, con un cupo menor y sin lo que gastaron las cuentas', () => anon.status === 401 && anon.limit < a.limit && anon.left === anon.limit - 1);

  const old = createSession(A).token, closed = createSession(A).token, inDb = require('crypto').createHash('sha256').update(old).digest('hex');
  const expired = getDB().prepare("UPDATE sessions SET expires_at = '2020-01-01T00:00:00.000Z' WHERE token = ?").run(inDb).changes;
  await req('POST', '/api/auth/logout', { ip: office, auth: closed });
  const key = createApiKey(A, 'n8n').key;
  const bad = [];
  for (const auth of ['inventada', old, closed, key]) bad.push(await web({ ip: office, auth }));
  check('S22 límites: una sesión inventada, caducada o cerrada, o una clave de API, no da el cupo de una cuenta', () => expired === 1 && bad.every((r, i) => r.status === 401 && r.limit === anon.limit && r.left === anon.left - 1 - i));

  /* ── La API y el MCP, aparte ── */
  const api = [
    await req('POST', '/api/mcp', { ip: office, auth: key, body: mcp }),
    await req('GET', '/api/v1/usage', { ip: office, auth: key }),
    await req('GET', '/api/v1/openapi.json', { ip: office }),
    await req('POST', '/api/mcp', { ip: office, body: mcp })
  ];
  check('S22 límites: la API y el MCP responden como siempre (con clave 200, sin clave 401)', () => api.map(r => r.status).join() === '200,200,200,401');
  // S23: con clave, las cabeceras dicen el límite de la clave; el de la IP se ve en las peticiones sin clave.
  check('S22 límites: la API y el MCP cuentan juntos, en un límite por IP que no es el de la web', () => api[2].left === api[2].limit - 3 && api[3].left === api[3].limit - 4 && api[3].limit === api[2].limit && api[2].limit > a.limit
    && api[0].limit === api[1].limit && api[0].limit !== api[2].limit);
  const a2 = await web({ ip: office, auth: sA }), anon2 = await web({ ip: office });
  check('S22 límites: usar la API o el MCP no gasta el cupo de la web, ni el de la cuenta ni el de la IP', () => a2.left === second.left - 1 && anon2.left === bad[3].left - 1);
  const like = await req('GET', '/api/mcpx', { ip: office }), like2 = await req('GET', '/api/v10/usage', { ip: office });
  check('S22 límites: una ruta que solo se parece sigue en el general', () => like.left === anon2.left - 1 && like2.left === anon2.left - 2 && like2.limit === anon.limit);

  /* ── Los números de producción: un servidor aparte en ese modo, con base propia y sin ninguna clave de fuera
        (se arranca en una carpeta sin .env y con el entorno justo; sus tareas periódicas tardan 30 s en empezar) ── */
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nokfi-limites-')), to = port + 100, admin = 'a1b2c3d4'.repeat(8);
  const child = spawn(process.execPath, [path.join(__dirname, '../server.js')], {
    cwd: dir, stdio: 'ignore',
    env: { PATH: process.env.PATH, NODE_ENV: 'production', HOST: '127.0.0.1', PORT: String(to), DB_PATH: path.join(dir, 'p.db'), ADMIN_SECRET: admin, ALLOWED_ORIGINS: 'http://localhost:5173', BASE_URL: `http://localhost:${to}` }
  });
  const stop = () => child.kill('SIGKILL');
  process.once('exit', stop);
  try {
    let up = false;
    for (let i = 0; i < 100 && !up; i++) { up = await req('GET', '/health', { to }).then(r => r.status === 200, () => false); if (!up) await new Promise(r => setTimeout(r, 100)); }
    check('S22 límites, en producción: el servidor de prueba arranca', () => up);
    if (!up) return;
    const user = async (n) => {
      const email = `p${n}@example.com`, password = 'Limites-S22!x';
      const lic = await req('POST', '/api/admin/licenses', { to, ip: '198.51.100.30', auth: admin, body: { email, plan: 'pro', password } });
      return (await req('POST', '/api/auth/login', { to, ip: '198.51.100.30', body: { email, license_key: lic.json?.key, password } })).json?.token;
    };
    const p1 = await user(1), p2 = await user(2), ip = office;
    const many = async (n, fn) => { const r = []; for (let i = 0; i < n; i += 25) r.push(...await Promise.all(Array.from({ length: Math.min(25, n - i) }, fn))); return r; };
    const count = (r, s) => r.filter(x => x.status === s).length;

    const mine = await many(600, () => web({ to, ip, auth: p1 })), more = await web({ to, ip, auth: p1 });
    check('S22 límites, en producción: una cuenta tiene 600 peticiones cada 15 min y la 601 es 429', () => !!p1 && count(mine, 200) === 600 && more.status === 429 && more.json.error === 'rate_limited');
    const other = await web({ to, ip, auth: p2 });
    check('S22 límites, en producción: el de al lado, en la misma red, sigue entrando', () => other.status === 200 && other.limit === 600 && other.left === 599);
    const nobody = await many(200, () => web({ to, ip })), last = await web({ to, ip });
    check('S22 límites, en producción: sin sesión siguen siendo 200 por IP', () => count(nobody, 401) === 200 && last.status === 429);
    const mcpNow = await req('POST', '/api/mcp', { to, ip, body: mcp }), v1Now = await req('GET', '/api/v1/openapi.json', { to, ip });
    check('S22 límites, en producción: la API y el MCP responden aunque la web esté al límite (3000 por IP)', () => mcpNow.status === 401 && v1Now.status === 200 && mcpNow.limit === 3000 && v1Now.left === 2998);
  } finally {
    process.removeListener('exit', stop);
    stop();
    await new Promise(r => (child.exitCode !== null || child.signalCode ? r() : child.once('exit', r)));
    fs.rmSync(dir, { recursive: true, force: true });
    agent.destroy();
  }
};
