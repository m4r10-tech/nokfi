/**
 * test/seguridad-tipos.tests.js — un campo del cuerpo que no es texto no tumba el servidor.
 *
 * Con `{"email": 123}` (o un objeto, una lista, un booleano), `(req.body?.email || '').trim()`
 * lanzaba un TypeError. En las rutas async de Express 4 ese error no llega al manejador de
 * errores y Node cerraba el proceso: una sola petición anónima a request-password-reset
 * tumbaba el backend. Ahora esos campos pasan por `bodyStr()` y la validación responde 4xx.
 */

'use strict';

const http = require('http');

module.exports = async function seguridadTiposTests({ get, check }) {
  let n = 0;
  // Cada petición con su propia IP (trust proxy 1) para no chocar con los limitadores de otros tests.
  function send(method, path, body, auth) {
    return new Promise((resolve) => {
      const data = JSON.stringify(body);
      const headers = { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data), 'X-Forwarded-For': `10.77.${Math.floor(n / 250)}.${(n++ % 250) + 1}` };
      if (auth) headers.Authorization = `Bearer ${auth}`;
      const r = http.request({ host: 'localhost', port: process.env.PORT, path, method, headers }, (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode));
      });
      r.on('error', () => resolve('ERR'));
      r.setTimeout(5000, () => { r.destroy(); resolve('TIMEOUT'); });
      r.write(data);
      r.end();
    });
  }

  const { getDB, createSession } = require('../db/database');
  const id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES ('T1P0-BBBB-CCCC-1000', 'tipos@example.com', 'mini', 'active', 'x')").run().lastInsertRowid);
  const session = createSession(id).token;

  const values = [123, { a: 1 }, ['x@ejemplo.com'], true, { toString: 1 }];
  const fields = (v) => ({ email: v, license_key: v, password: v, token: v, recovery_token: v, code: v, new_password: v, plan: v, device_name: v, current_password: v });
  const routes = [
    ['POST', '/api/auth/activate'],
    ['POST', '/api/auth/reveal-key', session],
    ['POST', '/api/auth/change-password', session],
    ['POST', '/api/auth/request-password-reset'],
    ['POST', '/api/auth/request-recovery'],
    ['POST', '/api/auth/resend-recovered-keys'],
    ['POST', '/api/auth/login'],
    ['POST', '/api/auth/confirm-password-reset'],
    ['POST', '/api/auth/verify-recovery-otp'],
    ['POST', '/api/auth/confirm-recovery'],
    ['POST', '/api/admin/licenses', process.env.ADMIN_SECRET],
    ['PUT', '/api/admin/licenses/1', process.env.ADMIN_SECRET],
    ['POST', '/api/payments/stripe/create-checkout'],
    // S24
    ['POST', '/api/security/confirm', session],
    ['POST', '/api/security/two-factor/setup', session],
    ['POST', '/api/security/two-factor/enable', session],
    ['POST', '/api/security/two-factor/codes', session],
    ['POST', '/api/security/two-factor/disable', session]
  ];

  for (const [method, path, auth] of routes) {
    const codes = [];
    for (const v of values) codes.push(await send(method, path, fields(v), auth));
    const health = await get('/api/health');
    check(`Tipos: ${method} ${path} con valores que no son texto → 4xx (no 500 ni caída) y el servidor sigue vivo [${codes.join(',')}]`,
      () => codes.every(c => typeof c === 'number' && c >= 400 && c < 500) && health.status === 200);
  }
};
