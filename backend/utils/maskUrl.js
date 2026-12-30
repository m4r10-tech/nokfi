/**
 * utils/maskUrl.js — tapa los enlaces secretos en lo que se guarda o se escribe en un registro.
 *
 * S15b (sub7 A5): el token de un enlace de gestoría (/api/shared/<token>, /compartido/<token>) es la credencial; en la BD solo está
 * su hash, así que en un registro no puede ir en claro. S23: igual los enlaces para subir y bajar un documento
 * (/api/v1/files/upload|download/<token>). S24: también en los errores que manda el navegador (mensaje y pila incluidos), y los
 * datos ?token= (nueva contraseña) y ?session_id= (ver la clave tras pagar).
 */
'use strict';

const maskUrl = (text) => String(text || '')
  .replace(/(\/api\/shared\/|\/compartido\/|\/files\/(?:upload|download)\/)[^/?#\s"')]+/gi, '$1***')
  .replace(/([?&](?:token|session_id)=)[^&#\s"')]+/gi, '$1***');

module.exports = { maskUrl };
