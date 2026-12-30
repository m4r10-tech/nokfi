/**
 * services/collections.js — reclamación automática de cobros (sesión 4).
 *
 * Para las licencias con `auto_collections` activado, cada factura EMITIDA sin
 * cobrar que tenga email del cliente recibe un recordatorio a los 7 días del
 * vencimiento (amable), a los 30 (firme) y a los 60 (formal). Sin fecha de
 * vencimiento se asume emisión + 30 días. Se envía solo la etapa que toca
 * (nunca varias de golpe) y nada si lleva más de 180 días vencida: esas se
 * reclaman a mano. S15b: la PRIMERA comunicación siempre es la amable (aunque la
 * factura ya lleve 40 días vencida al activar la reclamación) y luego se sube de
 * una en una, con al menos MIN_GAP_DAYS entre avisos. Plantillas fijas (utils/mailer.js), sin IA. El cliente
 * responde directamente al usuario (Reply-To). `reminders_sent` con clave
 * `collect-<id>` y la etapa como `lead_days` evita duplicados.
 */

'use strict';

const { getDB, getCompanyProfile } = require('../db/database');
const { sendCollectionEmail } = require('../utils/mailer');
const A = require('../db/agents');
const Quota = require('./emailQuota');

const STAGES = [[60, 3], [30, 2], [7, 1]];
const MAX_OVERDUE = 180;
const MAX_PER_RUN = 25;
const MIN_GAP_DAYS = 14;
const ASK_DAYS = 7; // S24: lo que espera el sí del dueño, como en las automatizaciones
const DAY = 86400000;

const addDays = (isoDate, n) => new Date(Date.parse(`${isoDate}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
/** Vencimiento de una factura; sin fecha, emisión + 30 días. */
const dueOf = (e) => e.due_date || addDays(e.invoice_date, 30);
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);

/** Etapa que corresponde hoy a una factura (0 = ninguna). */
function stageFor(entry, today) {
  const overdue = daysBetween(dueOf(entry), today);
  if (overdue > MAX_OVERDUE) return 0;
  const hit = STAGES.find(([d]) => overdue >= d);
  return hit ? hit[1] : 0;
}

/**
 * S15b: etapa que se envía hoy a una factura, sabiendo la última enviada y
 * cuándo (`lastSentDay` AAAA-MM-DD). 0 = nada. Nunca salta etapas: sin avisos
 * previos va la amable (1); después, la siguiente cuando ya toca por días y han
 * pasado MIN_GAP_DAYS desde el último aviso.
 */
function nextStage(entry, today, sentStage = 0, lastSentDay = null) {
  const due = stageFor(entry, today);
  if (!due || due <= sentStage) return 0;
  if (lastSentDay && daysBetween(lastSentDay, today) < MIN_GAP_DAYS) return 0;
  return sentStage + 1;
}

/** Fecha (AAAA-MM-DD) del último aviso enviado por factura: { [entryId]: día }. */
function lastSentDays(licenseId) {
  const out = {};
  for (const r of getDB().prepare(`SELECT deadline_key k, MAX(sent_at) d FROM reminders_sent
      WHERE license_id = ? AND deadline_key LIKE 'collect-%' GROUP BY deadline_key`).all(licenseId)) {
    out[Number(r.k.slice(8))] = String(r.d || '').slice(0, 10);
  }
  return out;
}

/** Etapas ya enviadas por factura: { [entryId]: etapa máxima }. */
function sentStages(licenseId) {
  const out = {};
  for (const r of getDB().prepare(`SELECT deadline_key k, MAX(lead_days) s FROM reminders_sent
      WHERE license_id = ? AND deadline_key LIKE 'collect-%' GROUP BY deadline_key`).all(licenseId)) {
    out[Number(r.k.slice(8))] = r.s;
  }
  return out;
}

/**
 * S23: si se puede recordar hoy este cobro (un apunte de F.allEntries) → { can, stage, why_not, next_reminder_on }.
 * Las mismas reglas que claimable() y nextStage(), diciendo el motivo.
 */
function reminderState(e, today, { sent = 0, last = null, rules }) {
  const no = (why_not, next_reminder_on = null) => ({ can: false, stage: null, why_not, next_reminder_on }), due = dueOf(e), latest = addDays(due, MAX_OVERDUE);
  if (e.paid) return no('paid');
  if (e.invoice_rejected) return no('customer_rejected');
  if (e.is_rectification || e.total + (e.rectified_total || 0) <= 0.005) return no('nothing_owed');
  if (A.isBlocked(rules, e)) return no('blocked_by_owner');
  if (!e.party_email) return no('no_email');
  if (today > latest) return no('too_old');
  if (sent >= STAGES.length) return no('all_sent');
  const stage = nextStage(e, today, sent, last);
  if (stage) return { can: true, stage, why_not: null, next_reminder_on: null };
  const next = [addDays(due, STAGES.find(([, s]) => s === sent + 1)[0]), ...(last ? [addDays(last, MIN_GAP_DAYS)] : [])].sort().pop();
  return no(last ? 'too_soon' : 'not_due_yet', next <= latest ? next : null);
}

/** Facturas que se pueden reclamar: sin cobrar, con email, no rechazadas ni de empresas bloqueadas por el dueño.
 *  S24: `unconfirmed_email`, si ese email lo puso una IA y el dueño aún no lo ha dado por bueno. */
function claimable(licenseId) {
  const rules = A.getRules(licenseId), To = require('./agents/delivery');
  // Sesión 11: nunca se reclama una factura que el cliente ha rechazado.
  // Lo que se reclama es lo que queda tras las rectificativas; ni estas ni lo ya saldado se reclaman.
  return getDB().prepare(`SELECT l.*, l.total + COALESCE((SELECT SUM(r.total) FROM invoices r WHERE r.rectifies_id = l.invoice_id AND r.status = 'issued'), 0) AS due_total,
    EXISTS (SELECT 1 FROM invoices i WHERE i.id = l.invoice_id AND i.email_unconfirmed = 1) AS by_ai
    FROM ledger_entries l WHERE l.license_id = ? AND l.type = 'income' AND l.paid = 0 AND l.party_email != ''
    AND (l.invoice_id IS NULL OR l.invoice_id NOT IN (SELECT id FROM invoices WHERE customer_status = 'rejected' OR rectifies_id IS NOT NULL))`)
    .all(licenseId).filter(e => e.due_total > 0.005 && !A.isBlocked(rules, e))
    .map(({ by_ai, ...e }) => ({ ...e, total: Math.round(e.due_total * 100) / 100, ...(by_ai && !To.known({ id: licenseId }, e.party_email) ? { unconfirmed_email: true } : {}) }));
}

/** Envía un aviso y lo apunta; antes, Quota.allowSend. false = ese aviso ya se había enviado; 'skipped' = no hay servicio de email. Lanza si falla. */
async function sendStage(lic, e, stage, sentAt) {
  const db = getDB(), key = `collect-${e.id}`, profile = getCompanyProfile(lic.id) || {};
  // sent_at con la hora del propio run (no la del reloj) para que el hueco entre avisos se mida igual en los tests.
  if (db.prepare('INSERT OR IGNORE INTO reminders_sent (license_id, deadline_key, lead_days, sent_at) VALUES (?, ?, ?, ?)').run(lic.id, key, stage, sentAt).changes === 0) return false;
  try {
    const r = await sendCollectionEmail({
      to: e.party_email, replyTo: lic.email, lang: profile.lang || 'es', stage,
      company: profile.company_name || lic.email, entry: { ...e, due_date: dueOf(e) }
    });
    if (r?.skipped) return 'skipped';
    Quota.countSend(lic.id);
    require('./webhooks').emit(lic.id, 'invoice.reminder_sent', { ledger_entry_id: e.id, invoice_id: e.invoice_id || null, number: e.invoice_number || '', customer: e.party_name || '', total: e.total, to: e.party_email, stage, days_overdue: daysBetween(dueOf(e), sentAt.slice(0, 10)) });
    return true;
  } catch (err) {
    db.prepare('DELETE FROM reminders_sent WHERE license_id = ? AND deadline_key = ? AND lead_days = ?').run(lic.id, key, stage);
    throw err;
  }
}

/** S23: el aviso no llegó a salir (no hay servicio de email): como si no se hubiera enviado. */
const forgetStage = (license_id, entry_id, stage) => getDB().prepare('DELETE FROM reminders_sent WHERE license_id = ? AND deadline_key = ? AND lead_days = ?').run(license_id, `collect-${entry_id}`, stage);

/**
 * S24: el dueño ha reclamado a mano y lo dice. Cuenta como el aviso que tocaba ya; si no tocaba ninguno (o ya se escribió hoy), se
 * guarda solo el día, como etapa 0: no gasta ninguna, pero nadie más le escribe en MIN_GAP_DAYS.
 */
function noteClaim(license_id, e, now = new Date()) {
  const today = now.toISOString().slice(0, 10), sent = sentStages(license_id)[e.id] || 0;
  const stage = stageFor(e, today) > sent && lastSentDays(license_id)[e.id] !== today ? sent + 1 : 0;
  getDB().prepare('INSERT INTO reminders_sent (license_id, deadline_key, lead_days, sent_at) VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET sent_at = excluded.sent_at')
    .run(license_id, `collect-${e.id}`, stage, now.toISOString().slice(0, 19).replace('T', ' '));
  return stage;
}

async function runAutoCollections(now = new Date()) {
  // Programador horario: solo de día, como las automatizaciones (7 a 19 UTC ≈ 9 a 21 en España).
  if (now.getUTCHours() < 7 || now.getUTCHours() >= 19) return 0;
  const today = now.toISOString().slice(0, 10);
  // S21: si la lleva la automatización «Reclamar cobros» (que puede pedir permiso), aquí no se envía nada.
  const licenses = getDB().prepare(`
    SELECT l.id, l.email FROM licenses l JOIN company_profiles p ON p.license_id = l.id
    WHERE l.status = 'active' AND p.auto_collections = 1
      AND NOT EXISTS (SELECT 1 FROM automations a WHERE a.license_id = l.id AND a.recipe = 'collect' AND a.enabled = 1)
  `).all();
  const sentAt = now.toISOString().slice(0, 19).replace('T', ' ');
  const { collect, claimCase } = require('./automations/recipes'), Auto = require('../db/automations'); // se piden entre ellos
  let sent = 0;
  for (const lic of licenses) {
    const done = sentStages(lic.id);
    const lastDay = lastSentDays(lic.id);
    let n = 0, ask = null;
    const asked = Auto.askedKeys(lic.id, 'collect');
    for (const e of claimable(lic.id)) {
      if (n >= MAX_PER_RUN) break;
      const stage = nextStage(e, today, done[e.id] || 0, lastDay[e.id]), c = stage && claimCase(e, stage, asked);
      if (!c) continue;
      if (e.unconfirmed_email) { // S24: ahí no se escribe sin el sí del dueño: es la misma pregunta que hace la automatización
        const run = Auto.openRun(lic.id, 'collect', c, 'pending', now, new Date(now.getTime() + ASK_DAYS * DAY));
        if (run) { ask = run; n++; }
        continue;
      }
      if (!Quota.allowSend(lic.id)) continue; // S24: no caben más: en otra pasada
      try {
        const out = await require('./events').as({ source: 'automation' }, () => sendStage(lic, e, stage, sentAt));
        if (out === 'skipped') forgetStage(lic.id, e.id, stage); // no hay servicio de email: no ha salido
        else if (out) { sent++; n++; }
      } catch (err) { console.error('[COLLECTIONS] Fallo enviando recordatorio de cobro:', err.message); }
    }
    // Lo que esperaba el sí y ya no hace falta (se cobró, se corrigió la dirección…) desaparece de Inicio.
    for (const p of Auto.listPending(lic.id, now)) if (p.recipe === 'collect' && collect.check(lic, p.args)) Auto.move(lic.id, p.id, 'pending', 'gone', { now });
    if (ask) await require('./approvals').notify(lic, 'automation', ask.id);
  }
  if (sent) console.log(`[COLLECTIONS] ${sent} recordatorios de cobro enviados`);
  return sent;
}

module.exports = { runAutoCollections, stageFor, nextStage, sentStages, lastSentDays, claimable, sendStage, forgetStage, noteClaim, reminderState, dueOf, MAX_OVERDUE, MIN_GAP_DAYS };
