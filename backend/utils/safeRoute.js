/**
 * utils/safeRoute.js — S19: en Express 4, un error dentro de una ruta async no
 * llega al manejador de errores (deja la petición colgada y puede parar Node).
 */

'use strict';

module.exports = (fn) => async (req, res, next) => { try { await fn(req, res, next); } catch (e) { next(e); } };
