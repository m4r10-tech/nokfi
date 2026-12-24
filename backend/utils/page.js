/**
 * utils/page.js — S23: listas por páginas en la API y el MCP.
 *
 * Se piden `limit + 1` filas: si sobra una, hay más y `next_cursor` dice desde dónde seguir (null en la
 * última página). El cursor es opaco (base64url de [lista, …claves de la última fila]) y lleva el nombre
 * de su lista: el de una no vale en otra. No esconde nada ni da acceso a nada: solo es una posición.
 */

'use strict';

const encode = (list, keys) => Buffer.from(JSON.stringify([list, ...keys])).toString('base64url');

/** Cursor de esta lista → sus claves; ausente → undefined; uno que no vale → null. */
function decode(list, cursor) {
  if (cursor === undefined || cursor === null || cursor === '') return undefined;
  try {
    const [name, ...keys] = JSON.parse(Buffer.from(String(cursor), 'base64url').toString('utf8'));
    return name === list && keys.length && keys.every(k => typeof k === 'string' || Number.isInteger(k)) ? keys : null;
  } catch { return null; }
}

/** Filas pedidas con `limit + 1` → { rows, next_cursor }. `keyOf` da las claves de orden de una fila. */
function page(list, rows, limit, keyOf) {
  if (rows.length <= limit) return { rows, next_cursor: null };
  const out = rows.slice(0, limit);
  return { rows: out, next_cursor: encode(list, keyOf(out[limit - 1])) };
}

const clampLimit = (raw, dflt, max) => Math.min(Math.max(Math.trunc(Number(raw)) || dflt, 1), max);

const badCursor = () => ({ status: 400, body: { error: 'invalid_cursor', field: 'cursor', message: 'Ese cursor no vale: usa el next_cursor de la respuesta anterior de esta misma lista.' } });

module.exports = { encode, decode, page, clampLimit, badCursor };
