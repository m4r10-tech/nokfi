/**
 * services/emailQuota.js — S24: cuántos emails puede mandar cada cuenta a otras personas (clientes, proveedores, gestoría…).
 *
 * Todo Nokfi comparte el tope diario del proveedor: EMAIL_DAILY_LIMIT, 100 si no está (el del plan gratis de Resend, que empieza de
 * cero a medianoche UTC). Para que una cuenta no deje sin emails a las demás, cada una puede mandar 30 por hora y la mitad de ese
 * tope al día. Y cuando entre todas se llega al 80 %, se para lo que va a otras personas: lo que queda es para entrar en la cuenta y
 * para los avisos al dueño, que no se cortan nunca. Lo que las automatizaciones no han podido mandar sale cuando vuelve a haber sitio.
 */

'use strict';

const E = require('../db/emails');

const PER_HOUR = 30, HOUR_MS = 3600_000;
const FLYING_MS = 60_000; // lo que tarda un envío como mucho: mientras, ocupa su sitio
const tries = new Map(), flying = new Map(); // cuenta → horas de sus intentos · de los que están saliendo

const limit = () => { const n = Number(process.env.EMAIL_DAILY_LIMIT); return Number.isInteger(n) && n > 0 ? n : 100; };
const perDay = () => Math.floor(limit() * 0.5), forAll = () => Math.floor(limit() * 0.8);

function recent(map, id, ms, now) {
  const l = (map.get(id) || []).filter(t => now - t < ms);
  if (l.length) map.set(id, l); else map.delete(id);
  return l.length;
}
const push = (map, id, now) => map.set(id, [...(map.get(id) || []), now]);

/** Por qué no puede enviar ahora: 'hour' o 'day' (los topes de esa cuenta), 'all' (el de todas) o null si puede. */
function why(license_id, now = Date.now()) {
  if (recent(tries, license_id, HOUR_MS, now) >= PER_HOUR) return 'hour';
  const day = E.dayOf(now);
  if (E.get(license_id, day) + recent(flying, license_id, FLYING_MS, now) >= perDay()) return 'day';
  return E.get(E.ALL, day) + [...flying.keys()].reduce((n, id) => n + recent(flying, id, FLYING_MS, now), 0) >= forAll() ? 'all' : null;
}
const room = (license_id, now) => !why(license_id, now);

/** Antes de cada envío a otra persona: true y le guarda el sitio, o false. Si sale, después countSend. */
function allowSend(license_id, now = Date.now()) {
  if (why(license_id, now)) return false;
  push(tries, license_id, now); push(flying, license_id, now);
  return true;
}
/** Ha salido. Los que fallan no gastan el tope del día. */
function countSend(license_id, now = Date.now()) {
  flying.get(license_id)?.shift();
  try { E.add(license_id, E.dayOf(now)); } catch (e) { console.error('[EMAILS]', e.message); } // ya ha salido: no se puede dar por fallido
}

const MESSAGE = {
  hour: () => `Máximo ${PER_HOUR} envíos por hora. Prueba más tarde.`,
  day: () => `Máximo ${perDay()} envíos al día. Mañana podrás seguir.`,
  all: () => 'Hoy ya no caben más envíos. Mañana podrás seguir.'
};
/** La respuesta cuando allowSend dice que no. */
const tooMany = (license_id) => ({ status: 429, body: { error: 'send_rate_limited', message: MESSAGE[why(license_id) || 'hour']() } });

module.exports = { why, room, allowSend, countSend, tooMany, limit, perDay, forAll, PER_HOUR };
