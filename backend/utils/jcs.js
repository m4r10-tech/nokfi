/**
 * utils/jcs.js — S20 (pasaporte): JSON canónico JCS (RFC 8785), sin dependencias.
 *
 * JCS = claves ordenadas por unidades UTF-16 (el sort() por defecto de JS),
 * sin espacios, cadenas escapadas como JSON.stringify y números con la
 * serialización de ECMAScript (la de JSON.stringify: 4.50 → 4.5, 1E30 → 1e+30).
 *
 * Limitaciones (a propósito, para no aceptar nada ambiguo):
 *  - Números no finitos (NaN, Infinity), undefined, funciones, símbolos y BigInt → error.
 *  - Enteros por encima de 2^53 pierden precisión en JS (como en cualquier JSON de JS).
 *    El pasaporte solo lleva enteros pequeños (umbrales, meses, días), así que cualquier
 *    implementación de JCS en otro lenguaje da exactamente el mismo texto.
 *  - Cadenas con surrogates sueltos: JSON.stringify los escapa (\udxxx); RFC 8785 los
 *    declara inválidos. El pasaporte no los produce (nombre saneado).
 */

'use strict';

function canonicalize(v) {
  if (v === null || typeof v === 'boolean' || typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new TypeError('JCS: número no finito');
    return JSON.stringify(v);
  }
  if (Array.isArray(v)) return `[${v.map(canonicalize).join(',')}]`;
  if (typeof v === 'object') {
    return `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${canonicalize(v[k])}`).join(',')}}`;
  }
  throw new TypeError(`JCS: tipo no admitido (${typeof v})`);
}

module.exports = { canonicalize };
