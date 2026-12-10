/**
 * test/session20-ataque.tests.js — S20 (tanda 3, atacante): fallos encontrados al
 * intentar romper OAuth/CIMD/logo y pasaporte, cada uno con su test.
 */

'use strict';

module.exports = async function session20AttackTests({ check }) {
  const http = require('http');
  const https = require('https');
  const Cl = require('../services/oauth/clients');

  /* ── 1. Descarga lenta (CIMD y logo): 1 byte cada 100 ms ──
   * El `timeout` de https.request solo cuenta el tiempo sin datos, así que antes una web
   * que goteaba bytes mantenía la descarga (y la petición /oauth/authorize) abierta horas.
   * Para no salir a la red, https.request se cambia un momento por un http.request a un
   * servidor local que gotea (mismo socket de Node: mismo comportamiento del timeout). */
  const sockets = new Set();
  const drip = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    const t = setInterval(() => res.write(' '), 100);
    res.on('close', () => clearInterval(t));
  });
  drip.on('connection', (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); });
  await new Promise(r => drip.listen(0, '127.0.0.1', r));
  const port = drip.address().port;
  const realRequest = https.request;
  https.request = (u, opts, cb) => http.request({ host: '127.0.0.1', port, path: u.pathname, method: 'GET', timeout: opts.timeout, headers: opts.headers }, cb);
  const started = Date.now();
  let outcome;
  try {
    outcome = await Promise.race([
      Cl.httpsFetch('https://drip.example/meta', { timeoutMs: 600 }).then(() => 'resolved', (e) => `rejected:${e.message}`),
      new Promise(r => setTimeout(() => r('hang'), 3000))
    ]);
  } finally {
    https.request = realRequest;
    for (const s of sockets) s.destroy();
    drip.close();
  }
  const ms = Date.now() - started;
  check('S20 ataque: una descarga que gotea bytes se corta al plazo total (no solo sin datos)', () => outcome === 'rejected:timeout' && ms < 2000);

  /* ── 2. IPv6 escritas de otra manera ── */
  check('S20 ataque: IPv6 no canónicas, IPv4 compatible y 6to4 también se bloquean', () =>
    ['0:0:0:0:0:0:0:1', '0000::1', '::127.0.0.1', '::7f00:1', '0:0:0:0:0:ffff:7f00:1', '::a00:1', '2002:7f00:1::', 'FE80::1%eth0'].every(Cl.isBlockedIp) &&
    !Cl.isBlockedIp('2606:4700::1111') && !Cl.isBlockedIp('2a00:1450:4003:80e::200e') && !Cl.isBlockedIp('1.1.1.1'));
};
