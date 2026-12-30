/**
 * services/agents/daily.js — S24: el máximo al día de los agentes. Opcional: vacío, todo sigue igual.
 *
 * El máximo por acción no impide muchas acciones pequeñas. Este suma lo que un agente hace solo desde las 0:00 de España, en euros y sin
 * signo, y si la siguiente se pasa, pregunta al dueño: frena, nunca da más libertad. Lo que aprueba el dueño no cuenta. Hay uno por
 * agente y otro en las normas para todos juntos; manda el que antes se acaba.
 */
'use strict';

const A = require('../../db/agents');
const { todayMadrid, addDays, r2 } = require('../invoicing/model');

const flying = new Set(); // lo que se está haciendo ahora mismo: aún no tiene su comprobante

/** Las 0:00 de hoy en España, en UTC y como las guarda la base de datos. */
function since(now = new Date()) {
  const day = todayMadrid(now), at = (h) => new Date(Date.parse(`${addDays(day, -1)}T${h}:00:00Z`));
  const t = [at(22), at(23)].find(x => todayMadrid(x) === day);
  return t.toISOString().slice(0, 19).replace('T', ' ');
}

/** Euros que han movido solos hoy: esa clave o, sin `key_id`, todas las de la cuenta. Lo real y lo de prueba no se mezclan. */
function spent({ license_id, key_id = null, livemode }, now) {
  let n = A.aloneSince(license_id, since(now), !!livemode, key_id);
  for (const f of flying) if (f.license_id === license_id && f.livemode === !!livemode && (key_id === null || f.key_id === key_id)) n += f.amount;
  return r2(n);
}

/** El máximo al día que antes se acaba: { cap, left }, o null si no hay ninguno. */
function today({ license_id, key_id, livemode, profile, rules }, now) {
  const own = typeof profile?.max_per_day === 'number' ? { cap: profile.max_per_day, left: r2(profile.max_per_day - spent({ license_id, key_id, livemode }, now)) } : null;
  const all = typeof rules?.max_per_day === 'number' ? { cap: rules.max_per_day, left: r2(rules.max_per_day - spent({ license_id, livemode }, now)) } : null;
  return own && all ? (own.left <= all.left ? own : all) : own || all;
}

/** Ocupa su sitio mientras se hace, para que dos a la vez no pasen las dos. → cómo soltarlo. */
function hold({ license_id, key_id, livemode }, amount) {
  const f = { license_id, key_id, livemode: !!livemode, amount: Math.abs(amount) };
  flying.add(f);
  return () => flying.delete(f);
}

module.exports = { since, spent, today, hold };
