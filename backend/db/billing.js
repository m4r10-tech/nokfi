/**
 * db/billing.js — S24: quién contrata, orden de los avisos de Stripe y desistimientos.
 *
 * Esquema (idempotente, se ejecuta en initDB):
 *   licenses.buyer             'business' (para su actividad), 'consumer' (como particular) o NULL (contrató antes de que
 *                              /pago lo preguntara). Solo un particular puede desistir (services/withdrawals.js).
 *   licenses.contract_at       fecha del último contrato: alta, cambio de plan o reanudar. Desde ahí cuentan los 14 días.
 *   licenses.stripe_event_at   segundo del último aviso de Stripe aplicado al plan: uno más viejo que llegue tarde no lo pisa.
 *                              Con el plan acabado vale ENDED: ningún aviso de esa suscripción vuelve a abrir la cuenta.
 *   licenses.paid_event_at     lo mismo para el cobro guardado en payment_intent_ref.
 *   licenses.trial_check       1 = falta saber si la tarjeta ya tuvo una prueba (Stripe no contestó en el alta).
 *   trial_fingerprints.subscription_id  de qué suscripción es la huella: repetir la misma alta no cuenta como otra prueba.
 *   idx_licenses_payment       un pago, una cuenta (aunque Stripe mande el aviso dos veces a la vez).
 *   withdrawals                los desistimientos: qué se dijo y cuándo, qué hay que devolver y si ya se ha hecho.
 *                              Al borrar la cuenta se queda la fila sin nombre ni correo: puede faltar la devolución.
 */

'use strict';

const { getDB, deleteSessionsForLicense } = require('./database');
const { ensureColumn } = require('./schema4');

const ENDED = 9999999999;

function runBillingSchema(db) {
  ensureColumn(db, 'licenses', 'buyer', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'licenses', 'contract_at', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'licenses', 'stripe_event_at', 'INTEGER DEFAULT NULL');
  ensureColumn(db, 'licenses', 'paid_event_at', 'INTEGER DEFAULT NULL');
  ensureColumn(db, 'licenses', 'trial_check', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'trial_fingerprints', 'subscription_id', 'TEXT DEFAULT NULL');
  // Con filas repetidas de antes el índice no se puede crear: se avisa y se sigue (createLicense mira antes de insertar).
  try {
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_licenses_payment ON licenses(payment_provider, payment_ref) WHERE payment_ref IS NOT NULL');
  } catch (e) { console.error('[DB] hay dos cuentas con la misma referencia de pago; el índice único no se ha creado:', e.message); }
  db.exec(`
    CREATE TABLE IF NOT EXISTS withdrawals (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      reference       TEXT    NOT NULL UNIQUE,
      license_id      INTEGER REFERENCES licenses(id) ON DELETE SET NULL,
      source          TEXT    NOT NULL CHECK(source IN ('account','form')),  -- desde su cuenta, o el formulario sin entrar
      name            TEXT,
      email           TEXT,
      lang            TEXT    NOT NULL DEFAULT 'es',
      contract        TEXT    NOT NULL,                -- 'plan', 'pack' o 'pack-<compra>'
      detail          TEXT    NOT NULL DEFAULT '{}',   -- { plan | credits, since, packs }
      payments        TEXT    DEFAULT NULL,            -- [{ pi, kind, paid, used, total, refund, before, refunded }] en céntimos; NULL = aún sin calcular
      subscription_id TEXT    DEFAULT NULL,            -- la que hay que parar en Stripe
      stopped_at      TEXT    DEFAULT NULL,
      ack_at          TEXT    DEFAULT NULL,            -- acuse enviado a quien desiste
      owner_at        TEXT    DEFAULT NULL,            -- aviso enviado al dueño de Nokfi
      refund_by       TEXT    NOT NULL,                -- último día para devolver (14 días)
      refunded_at     TEXT    DEFAULT NULL,
      created_at      TEXT    NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_withdrawals_license ON withdrawals(license_id, contract);
    CREATE INDEX IF NOT EXISTS idx_withdrawals_email   ON withdrawals(email, created_at);
  `);
}

/** Columnas de licenses que solo toca este módulo. */
const FIELDS = ['buyer', 'contract_at', 'stripe_event_at', 'paid_event_at', 'trial_check'];
function setBilling(license_id, fields) {
  const keys = FIELDS.filter((k) => fields[k] !== undefined);
  if (keys.length) getDB().prepare(`UPDATE licenses SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...keys.map((k) => fields[k]), license_id);
}

/** S24: por qué no puede entrar, si se arregla pagando un plan: 'payment_failed' (una renovación rechazada) o 'plan_ended' (canceló y
 *  se le acabó). null: no se arregla pagando (revocada, suspendida por soporte) o puede entrar. */
const payToReturn = (l) => (!l || l.status === 'active' || l.status === 'revoked' ? null : l.blocked_reason === 'payment_failed' ? 'payment_failed' : l.status === 'expired' ? 'plan_ended' : null);

/** Puede restablecer la contraseña o recuperar la clave: la cuenta está activa o se arregla pagando. */
const canRecover = (l) => !!l && (l.status === 'active' || !!payToReturn(l));

/** El plan se acaba ya (fin de la suscripción, devolución entera o desistimiento) y se cierran las sesiones. Una cuenta revocada
 *  sigue revocada. */
function endPlan(license_id, ends_at = null) {
  getDB().prepare(`UPDATE licenses SET status = CASE status WHEN 'revoked' THEN status ELSE 'expired' END, cancel_at_period_end = 1,
    current_period_ends_at = COALESCE(?, current_period_ends_at), stripe_event_at = ? WHERE id = ?`).run(ends_at, ENDED, license_id);
  deleteSessionsForLicense(license_id);
}

/* ── Desistimientos ── */
const parse = (r) => r && { ...r, detail: JSON.parse(r.detail), payments: r.payments ? JSON.parse(r.payments) : null };
const all = (where, ...a) => getDB().prepare(`SELECT * FROM withdrawals WHERE ${where} ORDER BY id`).all(...a).map(parse);

function insertWithdrawal(w) {
  const row = {
    license_id: null, subscription_id: null, stopped_at: null, refunded_at: null, ...w,
    detail: JSON.stringify(w.detail || {}), payments: w.payments ? JSON.stringify(w.payments) : null
  };
  const cols = ['reference', 'license_id', 'source', 'contract', 'name', 'email', 'lang', 'detail', 'payments', 'subscription_id', 'stopped_at', 'refund_by', 'refunded_at', 'created_at'];
  const id = getDB().prepare(`INSERT INTO withdrawals (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`).run(...cols.map((c) => row[c])).lastInsertRowid;
  return getWithdrawal(id);
}
const getWithdrawal = (id) => all('id = ?', id)[0];
/** El desistimiento ya hecho de ese contrato desde la cuenta, si lo hay. */
// el último: quien desiste, vuelve a contratar y desiste otra vez tiene dos (S24)
const withdrawalOf = (license_id, contract) => all("license_id = ? AND contract = ? AND source = 'account'", license_id, contract).pop();
/** El que tiene pendiente devolver ese cobro de Stripe. */
const withdrawalByPayment = (pi) => all('refunded_at IS NULL AND instr(payments, ?) > 0', JSON.stringify(pi))[0];

const EDIT = ['payments', 'stopped_at', 'ack_at', 'owner_at', 'refunded_at'];
function updateWithdrawal(id, fields) {
  const keys = EDIT.filter((k) => fields[k] !== undefined);
  if (keys.length) getDB().prepare(`UPDATE withdrawals SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...keys.map((k) => (k === 'payments' ? JSON.stringify(fields[k]) : fields[k])), id);
  return getWithdrawal(id);
}

/** Las que tienen algo sin terminar: parar la suscripción, calcular, mandar un email o ver si ya se ha devuelto. */
const openWithdrawals = () => all('stopped_at IS NULL OR payments IS NULL OR ack_at IS NULL OR owner_at IS NULL OR refunded_at IS NULL');
const recentForms = (email, sinceIso) => getDB().prepare("SELECT COUNT(*) c FROM withdrawals WHERE source = 'form' AND created_at >= ? AND (? IS NULL OR email = ?)").get(sinceIso, email, email).c;
const exportWithdrawals = (license_id) => all('license_id = ?', license_id)
  .map((w) => ({ reference: w.reference, contract: w.contract, detail: w.detail, name: w.name, email: w.email, payments: w.payments, refund_by: w.refund_by, refunded_at: w.refunded_at, created_at: w.created_at }));

/** Al borrar la cuenta: fuera el nombre y el correo. */
const forgetPerson = (license_id) => getDB().prepare('UPDATE withdrawals SET name = NULL, email = NULL WHERE license_id = ?').run(license_id);

module.exports = { runBillingSchema, setBilling, endPlan, payToReturn, canRecover, insertWithdrawal, getWithdrawal, withdrawalOf, withdrawalByPayment, updateWithdrawal, openWithdrawals, recentForms, exportWithdrawals, forgetPerson };
