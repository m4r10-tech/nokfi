/**
 * middleware/requireConfirmed.js — S24: para lo que no se debe poder hacer solo con encontrar una sesión abierta (descargar todos los
 * datos, crear una clave de API). Va detrás de requireLicense.
 *
 * Si hace más de 10 minutos que se puso la contraseña en esa sesión → 403 `confirm_required`; la web la pide, llama a
 * POST /api/security/confirm y repite. Entrar cuenta como ponerla: quien acaba de entrar no nota nada.
 */

'use strict';

const CONFIRM_MS = 10 * 60 * 1000;

function requireConfirmed(req, res, next) {
  if (Date.now() - Date.parse(req.session.confirmed_at) < CONFIRM_MS) return next();
  res.status(403).json({ error: 'confirm_required', message: 'Escribe tu contraseña para seguir.' });
}

module.exports = { requireConfirmed };
