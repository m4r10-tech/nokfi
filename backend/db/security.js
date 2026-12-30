/**
 * db/security.js — S24: lo que protege la entrada a una cuenta.
 *
 * Esquema (idempotente, se ejecuta en initDB):
 *   sessions.scope         'full', o 'resume': la de una cuenta bloqueada por impago, que solo sirve para pagar un plan.
 *   sessions.confirmed_at  última vez que se puso la contraseña en esa sesión; entrar cuenta (middleware/requireConfirmed.js).
 *   auth_failures          fallos seguidos de cada cuenta. `kind`: 'login', 'session' (con la sesión abierta), y los del código de
 *                          la verificación: 'code_login', 'code_email' (enlace o código del correo) y 'code_session'.
 *   two_factor             verificación en dos pasos (services/twoFactor.js). `secret`, cifrado. `enabled_at` NULL = alta a medias:
 *                          no protege nada y caduca a los 10 minutos. `last_step`: último intervalo de 30 segundos aceptado, para
 *                          que un código no valga dos veces.
 *   email_changes          cambio del email de la cuenta (services/accountEmail.js). De los dos enlaces, solo su hash.
 *   two_factor_codes       códigos de recuperación, solo su hash. No dependen del secreto del servidor.
 */

'use strict';

const { getDB } = require('./database');
const { ensureColumn, hasColumn } = require('./schema4');

const SETUP_MINUTES = 10;
const FREE_FAILS = 5; // fallos seguidos sin esperar

function runSecuritySchema(db) {
  if (!hasColumn(db, 'sessions', 'scope')) {
    ensureColumn(db, 'sessions', 'scope', "TEXT NOT NULL DEFAULT 'full'");
    // Hasta ahora, la de una cuenta bloqueada era una sesión normal. Se cierran: para pagar hay que volver a poner la contraseña.
    db.prepare("DELETE FROM sessions WHERE license_id IN (SELECT id FROM licenses WHERE status <> 'active')").run();
  }
  ensureColumn(db, 'sessions', 'confirmed_at', 'TEXT DEFAULT NULL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS auth_failures (
      license_id INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      kind       TEXT    NOT NULL,
      fails      INTEGER NOT NULL,
      last_at    INTEGER NOT NULL,          -- milisegundos
      PRIMARY KEY (license_id, kind)
    );
    CREATE TABLE IF NOT EXISTS two_factor (
      license_id INTEGER PRIMARY KEY REFERENCES licenses(id) ON DELETE CASCADE,
      secret     TEXT    NOT NULL,
      last_step  INTEGER NOT NULL DEFAULT 0,
      created_at TEXT    NOT NULL DEFAULT (datetime('now')),
      enabled_at TEXT    DEFAULT NULL
    );
    CREATE TABLE IF NOT EXISTS two_factor_codes (
      license_id INTEGER NOT NULL REFERENCES two_factor(license_id) ON DELETE CASCADE,
      code_hash  TEXT    NOT NULL,
      used_at    TEXT    DEFAULT NULL,
      PRIMARY KEY (license_id, code_hash)
    );
    CREATE TABLE IF NOT EXISTS email_changes (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id   INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      old_email    TEXT    NOT NULL,
      new_email    TEXT    NOT NULL,
      confirm_hash TEXT    NOT NULL UNIQUE,   -- enlace al email nuevo
      stop_hash    TEXT    NOT NULL UNIQUE,   -- enlace al de antes
      created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
      confirmed_at TEXT    DEFAULT NULL,
      stopped_at   TEXT    DEFAULT NULL,
      stripe_due   INTEGER NOT NULL DEFAULT 0 -- 1: falta decírselo a Stripe
    );
    CREATE INDEX IF NOT EXISTS idx_email_changes_license ON email_changes (license_id);
  `);
}

/* ── Fallos seguidos ── */

/** Segundos que faltan para poder probar otra vez (0 = ya): 30 al quinto fallo y el doble con cada uno más, hasta 15 minutos, o
 *  una hora si lo que se falla es el código. Espera, no bloqueo: quien sabe un correo y su clave no puede dejar fuera al dueño. */
function waitLeft(license_id, kind) {
  const r = getDB().prepare('SELECT fails, last_at FROM auth_failures WHERE license_id = ? AND kind = ?').get(license_id, kind);
  if (!r || r.fails < FREE_FAILS) return 0;
  const wait = Math.min(30 * 2 ** (r.fails - FREE_FAILS), kind.startsWith('code_') ? 3600 : 900);
  return Math.max(0, Math.ceil((r.last_at + wait * 1000 - Date.now()) / 1000));
}

/** Apunta un fallo → cuántos seguidos lleva. Un día sin fallar y se empieza de cero. */
function addFailure(license_id, kind) {
  const now = Date.now();
  return getDB().prepare(`INSERT INTO auth_failures (license_id, kind, fails, last_at) VALUES (@license_id, @kind, 1, @now)
    ON CONFLICT (license_id, kind) DO UPDATE SET fails = CASE WHEN last_at < @now - 86400000 THEN 1 ELSE fails + 1 END, last_at = @now
    RETURNING fails`).get({ license_id, kind, now }).fails;
}

const clearFailures = (license_id, kind) => getDB().prepare('DELETE FROM auth_failures WHERE license_id = ? AND kind = ?').run(license_id, kind);

/** Lo que entra en la cuenta sin contraseña ni código: claves de API y apps conectadas (las de prueba no, que solo ven ejemplos). */
const accessCounts = (license_id) => getDB().prepare("SELECT COALESCE(SUM(oauth = 0), 0) keys, COALESCE(SUM(oauth = 1), 0) apps FROM api_keys WHERE license_id = ? AND mode = 'live' AND revoked_at IS NULL").get(license_id);

/* ── Verificación en dos pasos ── */

const twoFactorOf = (license_id) => getDB().prepare('SELECT * FROM two_factor WHERE license_id = ? AND enabled_at IS NOT NULL').get(license_id) || null;

/** Alta a medias; pedirla otra vez cambia el secreto. false = ya está activada y no se toca. */
function startTwoFactor(license_id, secret) {
  return getDB().prepare(`INSERT INTO two_factor (license_id, secret) VALUES (?, ?)
    ON CONFLICT (license_id) DO UPDATE SET secret = excluded.secret, created_at = excluded.created_at WHERE enabled_at IS NULL`).run(license_id, secret).changes === 1;
}
const pendingTwoFactor = (license_id) => getDB().prepare(`SELECT * FROM two_factor
  WHERE license_id = ? AND enabled_at IS NULL AND created_at > datetime('now', '-${SETUP_MINUTES} minutes')`).get(license_id) || null;
const cleanPendingTwoFactor = () => getDB().prepare(`DELETE FROM two_factor WHERE enabled_at IS NULL AND created_at <= datetime('now', '-${SETUP_MINUTES} minutes')`).run().changes;

/** Los códigos de antes dejan de valer. */
function replaceCodes(license_id, hashes) {
  const db = getDB();
  db.transaction(() => {
    db.prepare('DELETE FROM two_factor_codes WHERE license_id = ?').run(license_id);
    const add = db.prepare('INSERT INTO two_factor_codes (license_id, code_hash) VALUES (?, ?)');
    for (const h of hashes) add.run(license_id, h);
  })();
}

function enableTwoFactor(license_id, step, hashes) {
  const db = getDB();
  db.transaction(() => {
    db.prepare("UPDATE two_factor SET enabled_at = datetime('now'), last_step = ? WHERE license_id = ?").run(step, license_id);
    replaceCodes(license_id, hashes);
  })();
}

/** Gastan el código en una sola operación: dos peticiones a la vez no pueden usar el mismo. */
const useStep = (license_id, step) => getDB().prepare('UPDATE two_factor SET last_step = ? WHERE license_id = ? AND last_step < ?').run(step, license_id, step).changes === 1;
const useCode = (license_id, hash) => getDB().prepare("UPDATE two_factor_codes SET used_at = datetime('now') WHERE license_id = ? AND code_hash = ? AND used_at IS NULL").run(license_id, hash).changes === 1;

const codesLeft = (license_id) => getDB().prepare('SELECT COUNT(*) c FROM two_factor_codes WHERE license_id = ? AND used_at IS NULL').get(license_id).c;
const removeTwoFactor = (license_id) => getDB().prepare('DELETE FROM two_factor WHERE license_id = ?').run(license_id).changes === 1;

/** Para «descargar mis datos» y para administración: si la tiene y desde cuándo, nada más. */
function twoFactorStatus(license_id) {
  const r = twoFactorOf(license_id);
  return { enabled: !!r, since: r ? `${r.enabled_at.replace(' ', 'T')}Z` : null };
}

module.exports = {
  runSecuritySchema, FREE_FAILS, waitLeft, addFailure, clearFailures, accessCounts,
  twoFactorOf, startTwoFactor, pendingTwoFactor, cleanPendingTwoFactor, enableTwoFactor, replaceCodes, useStep, useCode, codesLeft, removeTwoFactor, twoFactorStatus
};
