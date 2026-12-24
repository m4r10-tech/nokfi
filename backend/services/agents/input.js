/**
 * services/agents/input.js — S23: comprobar lo que envía un agente antes de hacer nada.
 * Lo que no vale responde 400 con su `field`. Un campo desconocido también: ignorarlo en silencio daría
 * una suma equivocada o dejaría sin hacer lo que el agente cree que ha pedido.
 */
'use strict';

const { isRealDate } = require('../../db/finance');
const { sanitizeFreeText } = require('../../utils/sanitize');

const bad = (field, message) => ({ status: 400, body: { error: 'invalid_input', field, message } });
/** Id entero positivo (también en texto, como llega en una ruta), o 0. */
const idOf = (v) => { const n = typeof v === 'string' && /^\d{1,15}$/.test(v) ? Number(v) : v; return Number.isSafeInteger(n) && n > 0 ? n : 0; };

/** Sin lo que llega vacío (lo mandan así los formularios de n8n y Make): es como si no viniera. */
const given = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== null && v !== undefined));

const rule = (what, ok) => ({ what, ok });
const text = (max) => rule(`un texto de hasta ${max} caracteres`, (v) => typeof v === 'string' && sanitizeFreeText(v).length <= max);
const number = (min, max, what = 'un número') => rule(what, (v) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max);
const oneOf = (...list) => rule(`uno de estos: ${list.join(', ')}`, (v) => list.includes(v));
const bool = rule('true o false', (v) => typeof v === 'boolean');
const date = rule('una fecha que exista (AAAA-MM-DD)', (v) => typeof v === 'string' && isRealDate(v));
const any = rule('', () => true);
/** El mismo dato, o null / '' para dejarlo vacío. */
const orEmpty = (r) => rule(`${r.what}, o vacío para quitarlo`, (v) => v === null || v === '' || r.ok(v));

/** `rules`: { campo: regla }. → respuesta 400, o null si todo vale. */
function check(body, rules) {
  for (const [k, v] of Object.entries(body)) {
    if (v === undefined) continue;
    if (!Object.hasOwn(rules, k)) return bad(k.slice(0, 60), `"${k.slice(0, 60)}" no es un dato de esta herramienta. Vale: ${Object.keys(rules).join(', ')}.`);
    if (!rules[k].ok(v)) return bad(k, `"${k}" debe ser ${rules[k].what}.`);
  }
  return null;
}

module.exports = { bad, idOf, given, check, rule, text, number, oneOf, bool, date, any, orEmpty };
