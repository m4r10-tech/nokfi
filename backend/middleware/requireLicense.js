/**
 * middleware/requireLicense.js
 *
 * Protege rutas que requieren una sesión activa y válida.
 * Inyecta en `req`:
 *   req.session  → fila de la tabla sessions
 *   req.license  → fila de la tabla licenses asociada
 *
 * Verifica, en este orden:
 *   1. Existe token Bearer
 *   2. La sesión existe y no ha expirado
 *   3. La licencia asociada existe
 *   4. La licencia está 'active' (no suspendida ni revokada)
 *   5. La contraseña no se cambió ni restableció mientras esta sesión estaba
 *      viva: cambiar la contraseña (change-password) cierra las DEMÁS sesiones
 *      de la cuenta (deleteOtherSessions; la pestaña desde la que se cambia
 *      sigue abierta), y restablecerla por email, por recuperación o desde el
 *      admin las cierra TODAS (deleteSessionsForLicense /
 *      clearPasswordAndSessions). Aquí no hay nada extra que comprobar: la
 *      sesión borrada ya no existe y el paso 2 la rechaza.
 *
 * (Fase 2: el viejo check de device-fingerprint vs session.fingerprint ya
 *  no aplica — el fingerprint se eliminó de la BD.)
 */

'use strict';

const { getSession, getLicenseById, audit } = require('../db/database');

function requireLicense(req, res, next) {
  const authHeader = req.headers['authorization'] || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  if (!token) {
    return res.status(401).json({ error: 'auth_required', message: 'Se requiere autenticación.' });
  }

  const expired = () => res.status(401).json({
    error: 'session_invalid',
    message: 'Tu sesión no es válida o ha expirado. Vuelve a iniciar sesión.'
  });
  const session = getSession(token, { resume: true });
  if (!session) return expired();

  const license = getLicenseById(session.license_id);
  if (!license) {
    return res.status(401).json({ error: 'license_not_found', message: 'Licencia no encontrada.' });
  }

  if (license.status !== 'active') {
    audit('BLOCKED_INACTIVE_LICENSE', {
      license_id: license.id,
      ip: req.ip,
      detail: `status=${license.status}`
    });
    const message =
      license.status === 'revoked'   ? 'Esta licencia ha sido revocada. Contacta con soporte si crees que es un error.'
      : license.status === 'expired' ? 'Tu suscripción ha finalizado. Reactiva tu plan para volver a usar Nokfi.'
      : license.status === 'suspended' ? 'Esta licencia está suspendida temporalmente. Contacta con soporte.'
      : 'Esta licencia no está activa. Contacta con soporte.';
    return res.status(403).json({ error: 'license_inactive', message });
  }
  // S24: la que se da a una cuenta bloqueada solo sirve para pagar. Con la cuenta activa otra vez, hay que entrar.
  if (session.scope !== 'full') return expired();

  req.session = session;
  req.license = license;
  next();
}

module.exports = { requireLicense };
