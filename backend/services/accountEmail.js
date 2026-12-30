/**
 * services/accountEmail.js — S24: cambiar el email de la cuenta desde Configuración › Seguridad.
 *
 *   request   con la contraseña (y el código, si hay verificación en dos pasos) ya comprobados: enlace al email nuevo, que vale una hora,
 *             y aviso al de ahora con otro para pararlo, que vale 7 días aunque el cambio ya esté hecho.
 *   view, use lo que hace cada enlace. Abrirlo no hace nada: hay que pulsar el botón.
 *             Confirmar: la cuenta pasa al nuevo. Parar: vuelve al de antes, se cierran las sesiones y se da un enlace para poner otra
 *             contraseña, porque quien lo pidió sabía la de ahora.
 *   syncStripe  el mismo email en Stripe, que es a donde manda los recibos. Si falla, se repite cada hora.
 *
 * Dos cuentas pueden tener el mismo email, así que no se mira si el nuevo ya existe ni se dice.
 */

'use strict';

const crypto = require('crypto');
const { getDB, getLicenseById, updateLicense, invalidatePendingPasswordTokens, deleteSessionsForLicense, createResetToken, audit } = require('../db/database');
const { stripeApi, isGone } = require('../utils/stripe');
const { isEmail } = require('../utils/email');
const { bodyStr } = require('../utils/sanitize');
const { sendConfirm, sendStop } = require('../utils/accountEmailMails');

const CONFIRM = '-1 hour', STOP = '-7 days', MAX_PER_DAY = 5;
const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');
const newToken = () => crypto.randomBytes(32).toString('base64url');
const one = (sql, ...a) => getDB().prepare(sql).get(...a);
const run = (sql, ...a) => getDB().prepare(sql).run(...a);
const fail = (status, error, message) => ({ status, body: { error, message } });

/** El cambio pedido y sin confirmar, para enseñarlo en Seguridad. */
const pending = (l) => one('SELECT new_email AS email FROM email_changes WHERE license_id = ? AND old_email = ? AND confirmed_at IS NULL AND stopped_at IS NULL AND created_at > datetime(\'now\', ?) ORDER BY id DESC', l.id, l.email, CONFIRM) || null;

async function request(license, raw, ip) {
  const email = bodyStr(raw).trim().toLowerCase();
  if (!isEmail(email) || email.length > 200) return fail(400, 'invalid_email', 'Ese email no es válido.');
  if (email === license.email) return fail(400, 'same_email', 'Ese ya es el email de tu cuenta.');
  if (one("SELECT COUNT(*) c FROM email_changes WHERE license_id = ? AND created_at > datetime('now', '-1 day')", license.id).c >= MAX_PER_DAY) return fail(429, 'email_change_limit', 'Has pedido demasiados cambios hoy. Prueba mañana.');
  const go = newToken(), stop = newToken();
  run("UPDATE email_changes SET stopped_at = datetime('now') WHERE license_id = ? AND confirmed_at IS NULL AND stopped_at IS NULL", license.id); // solo vale el último
  const id = run('INSERT INTO email_changes (license_id, old_email, new_email, confirm_hash, stop_hash) VALUES (?, ?, ?, ?, ?)', license.id, license.email, email, hash(go), hash(stop)).lastInsertRowid;
  let error = null;
  try { // primero el aviso al de ahora: sin él no se manda el otro
    if ((await sendStop(license, email, stop))?.skipped || (await sendConfirm(license, email, go))?.skipped) error = 'email_unavailable';
  } catch (e) { console.error('[EMAIL-CUENTA]', e.message); error = 'email_failed'; }
  if (error) {
    run("UPDATE email_changes SET stopped_at = datetime('now') WHERE id = ? AND confirmed_at IS NULL", id);
    return fail(error === 'email_failed' ? 502 : 503, error, 'El email no ha salido. Tu cuenta sigue con el de ahora.');
  }
  audit('EMAIL_CHANGE_REQUESTED', { license_id: license.id, ip });
  return { body: { success: true, email_change: { email } } };
}

/** → { c, stop, license } del enlace, o null si no vale. */
function find(token) {
  const h = hash(bodyStr(token));
  const c = one("SELECT * FROM email_changes WHERE (confirm_hash = @h AND confirmed_at IS NULL AND created_at > datetime('now', @go) OR stop_hash = @h AND created_at > datetime('now', @stop)) AND stopped_at IS NULL", { h, go: CONFIRM, stop: STOP });
  const license = c && getLicenseById(c.license_id), stop = c?.stop_hash === h;
  if (!license || license.status === 'revoked' || (!c.confirmed_at && license.email !== c.old_email)) return null;
  return { c, stop, license };
}
const shown = ({ c, stop }) => ({ action: stop ? 'stop' : 'confirm', from: c.old_email, to: c.new_email, changed: !!c.confirmed_at });
const view = (token) => { const l = find(token); return l && shown(l); };

/** Los enlaces y códigos para recuperar la cuenta se buscan por el email que tiene: se anulan antes de cambiarlo. */
function setEmail(license, email) {
  invalidatePendingPasswordTokens(license.id);
  updateLicense(license.id, { email });
}
async function use(token, ip) {
  const done = getDB().transaction(() => {
    const l = find(token);
    if (!l) return null;
    const { c, stop, license } = l, out = shown(l), due = license.stripe_customer_id ? 1 : 0;
    if (!stop) {
      setEmail(license, c.new_email);
      run("UPDATE email_changes SET confirmed_at = datetime('now'), stripe_due = ? WHERE id = ?", due, c.id);
      audit('EMAIL_CHANGED', { license_id: license.id, ip });
      return out;
    }
    if (c.confirmed_at) { setEmail(license, c.old_email); deleteSessionsForLicense(license.id); }
    // Este y los que se pidieran después: el dueño los para todos.
    run("UPDATE email_changes SET stopped_at = datetime('now'), stripe_due = CASE WHEN id = ? AND confirmed_at IS NOT NULL THEN ? ELSE 0 END WHERE license_id = ? AND id >= ?", c.id, due, license.id, c.id);
    audit('EMAIL_CHANGE_STOPPED', { license_id: license.id, ip, detail: c.confirmed_at ? 'ya cambiado' : 'sin confirmar' });
    return { ...out, reset_token: license.password_hash ? createResetToken(license.id, 'password_reset', 30).token : undefined };
  })();
  if (done) await syncStripe().catch((e) => console.error('[EMAIL-CUENTA] Stripe:', e.message));
  return done;
}

async function syncStripe() {
  if (!process.env.STRIPE_SECRET_KEY) return;
  for (const { id } of getDB().prepare('SELECT DISTINCT license_id AS id FROM email_changes WHERE stripe_due = 1').all()) {
    const l = getLicenseById(id);
    const r = l?.stripe_customer_id ? await stripeApi('POST', `customers/${encodeURIComponent(l.stripe_customer_id)}`, { email: l.email }) : { ok: true };
    if (!r.ok && !isGone(r)) { console.error('[EMAIL-CUENTA] Stripe no ha cambiado el email de la cuenta %s: %s', id, r.status); continue; }
    if (getLicenseById(id)?.email === l.email) run('UPDATE email_changes SET stripe_due = 0 WHERE license_id = ?', id); // si cambió mientras tanto, otra vez
  }
}

module.exports = { pending, request, view, use, syncStripe };
