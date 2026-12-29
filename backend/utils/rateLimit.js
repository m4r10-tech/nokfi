/**
 * utils/rateLimit.js — S24: express-rate-limit contando juntas las direcciones IPv6 de una misma conexión.
 *
 * Una casa con IPv6 recibe un bloque /64 entero (18 trillones de direcciones) y puede usar una distinta en cada petición: contándolas
 * por separado no hay límite que valga. Todos los límites de la app salen de aquí (lo vigila test/session24-cuentas.tests.js).
 */

'use strict';

const net = require('net');
const { rateLimit } = require('express-rate-limit');

/** Con qué se cuenta una dirección: la IPv4 tal cual y, de una IPv6, su bloque /64. */
function ipKey(ip) {
  const s = String(ip || '').toLowerCase().split('%')[0];
  const v4 = /^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/.exec(s);
  if (v4) return v4[1];
  if (!net.isIPv6(s)) return s;
  const [head, tail] = s.split('::').map((x) => (x ? x.split(':') : []));
  const groups = tail ? [...head, ...Array(8 - head.length - tail.length).fill('0'), ...tail] : head;
  return `${groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':')}::/64`;
}

module.exports = (options) => rateLimit({ keyGenerator: (req) => ipKey(req.ip), ...options });
module.exports.ipKey = ipKey;
