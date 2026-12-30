/**
 * services/accounts.js — borrar una cuenta (S24, B5): lo mismo la borre su dueño desde Configuración o el administrador. Antes, el
 * panel de administración borraba solo las filas: la suscripción seguía cobrando y se quedaban sus documentos y su email.
 *
 * Primero Stripe (se para la suscripción y se borra el cliente, con su nombre y su email). Si Stripe falla se lanza y no se borra
 * nada, para poder repetirlo. Después, los documentos del disco, las filas de la base de datos y el email en los registros.
 */

'use strict';

const crypto = require('crypto');
const { getDB, deleteLicense, audit } = require('../db/database');
const { forgetPerson } = require('../db/billing');
const { stripeApi, isGone, stopSubscription } = require('../utils/stripe');

/** `event` y `detail` son los del registro (sin el email). Si Stripe no contesta lanza un error con `stripe: true`: la cuenta sigue. */
async function deleteAccount(l, { ip, event, detail }) {
  if (l.billing_model === 'subscription' && (l.stripe_subscription_id || l.stripe_customer_id)) {
    if (!process.env.STRIPE_SECRET_KEY) {
      console.warn('[ACCOUNT] sin STRIPE_SECRET_KEY: no se borra el cliente de Stripe de la licencia %s', l.id);
    } else {
      try {
        if (l.stripe_subscription_id) await stopSubscription(l.stripe_subscription_id);
        if (l.stripe_customer_id) {
          const c = await stripeApi('DELETE', `customers/${encodeURIComponent(l.stripe_customer_id)}`);
          if (!c.ok && !isGone(c)) throw new Error(`cliente: ${c.status}`);
        }
      } catch (e) {
        console.error('[ACCOUNT] Stripe no respondió al borrar la cuenta %s: %s', l.id, e.message);
        throw Object.assign(e, { stripe: true });
      }
    }
  }
  audit(event, { license_id: l.id, ip, detail });
  eraseLocal(l);
}

/** Lo que hay en el servidor. También al restaurar una copia antigua, con las cuentas que se borraron después (scripts/offsite-backup.js). */
function eraseLocal(l) {
  getDB().prepare('DELETE FROM ai_usage WHERE license_id = ?').run(l.id);
  require('./files').removeAll(l.id); // S21: documentos guardados en disco
  forgetPerson(l.id); // S24: de un desistimiento queda la fila (puede faltar la devolución), sin su nombre ni su correo
  deleteLicense(l.id); // CASCADE: sesiones, perfil, historial, tareas, libro, claves…
  anonymizeLogs(l);
}

/** P8 (Q5): en los registros que sobreviven a la cuenta (audit_log es el
 *  histórico forense, sin FK a propósito; auth_request_log cuenta peticiones de
 *  recuperación) el email se sustituye por un hash. Si otra licencia usa el
 *  mismo email, solo se tocan las filas de esta. */
function anonymizeLogs(l) {
  const email = String(l.email || '').toLowerCase();
  if (!email) return;
  const hash = 'sha256:' + crypto.createHash('sha256').update(email).digest('hex');
  const db = getDB();
  db.prepare('DELETE FROM otp_codes WHERE email = ?').run(email); // S24: los códigos de recuperación llevan el email
  const shared = db.prepare('SELECT 1 FROM licenses WHERE email = ? AND id <> ?').get(email, l.id);
  db.prepare(`UPDATE audit_log SET detail = REPLACE(detail, ?, ?) WHERE instr(detail, ?) > 0 AND (license_id = ?${shared ? '' : ' OR license_id IS NULL'})`)
    .run(email, hash, email, l.id);
  if (!shared) db.prepare('UPDATE auth_request_log SET email = ? WHERE email = ?').run(hash, email);
}

module.exports = { deleteAccount, eraseLocal };
