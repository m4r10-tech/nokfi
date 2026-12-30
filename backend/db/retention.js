/**
 * db/retention.js — S24: lo que se guarda solo un tiempo. Pasa cada hora (services/webhooks.js); antes, los informes de error y las
 * llamadas a la API se borraban al azar cuando llegaba otra nueva, y con poco movimiento duraban más de lo que dice la privacidad.
 *
 *   client_errors   30 días · api_calls 90 días · otp_codes (email de quien pide un código) al caducar
 *   audit_log       2 años: da de sobra para una reclamación al banco (como mucho, 540 días). Los intentos con un email
 *                   que no se sabe de qué cuenta es (`email=…`, sin cuenta), 90 días.
 *   email_changes   8 días (el enlace para parar el cambio vale 7)
 *   deleted_accounts 400 días · deleted_files 90 días (db/erased.js)
 */
'use strict';

const { getDB } = require('./database');

const RULES = [
  ['client_errors', "created_at < datetime('now', '-30 days')"],
  ['api_calls', "created_at < datetime('now', '-90 days')"],
  ['otp_codes', "datetime(expires_at) < datetime('now', '-1 hour')"],
  ['audit_log', "ts < datetime('now', '-2 years')"],
  ['audit_log', "ts < datetime('now', '-90 days') AND license_id IS NULL AND detail LIKE 'email=%'"],
  ['email_changes', "created_at < datetime('now', '-8 days')"], // el enlace para pararlo vale 7
  ['deleted_accounts', "deleted_at < datetime('now', '-400 days')"],
  ['deleted_files', "deleted_at < datetime('now', '-90 days')"]
];

function purgeOld() {
  for (const [table, where] of RULES) {
    try { getDB().prepare(`DELETE FROM ${table} WHERE ${where}`).run(); } catch (e) { console.error(`[RETENTION] ${table}:`, e.message); }
  }
}

module.exports = { purgeOld };
