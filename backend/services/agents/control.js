/**
 * services/agents/control.js — sesión 19: niveles, normas, permisos y comprobantes.
 *
 * Nivel por área: 1 solo lee · 2 prepara y pregunta · 3 actúa solo hasta un importe.
 * - Clave con perfil de agente: el nivel se aplica a todo lo que escribe.
 * - Clave sin perfil: las herramientas de antes de la S19 funcionan igual que
 *   siempre (`legacy: true`); las nuevas que escriben van en nivel 2.
 *
 * El permiso queda atado al contenido exacto (huella del cuerpo) y vale una
 * sola vez. S21: al aprobarlo, Nokfi lo hace (services/approvals.js, que llega
 * aquí con `replay`); si el agente repite la misma llamada, recibe el resultado.
 */

'use strict';

const crypto = require('crypto');
const A = require('../../db/agents');
const Sec = require('./secret');
const Permit = require('./permit'); // S22
const Daily = require('./daily'); // S24

const MAX_PENDING = 50;
const forbid = (body) => ({ status: 403, body });

/** 'allow' | 'ask' | 'deny' */
function decide({ level, amount, limits = [] }) {
  if (level === 1) return 'deny';
  if (level === 2) return 'ask';
  const known = limits.filter(n => typeof n === 'number');
  if (!known.length || typeof amount !== 'number' || !Number.isFinite(amount)) return 'ask';
  return Math.abs(amount) <= Math.min(...known) ? 'allow' : 'ask';
}

const levelOf = (profile, area) => {
  if (!profile) return A.DEFAULT_LEVEL;
  // «other» (borrar análisis, webhooks…): manda el área con más libertad.
  return area === 'other' ? Math.max(...Object.values(profile.levels)) : profile.levels[area];
};

/**
 * Lo que puede hacer un agente en un área: { verdict, reason }. Lo usan guarded() y check_action.
 * S22: con el carnet encendido solo puede quedar igual o más frenado, nunca más libre. Lo que el dueño
 * ya aprobó (`replay`) se hace aunque el agente esté sin examen o retirado.
 * S24: `day`, lo que queda del máximo al día (daily.js), o null. Si se pasa, pregunta y `over` dice qué máximo era.
 */
function verdictFor({ profile, rules, permit = null, area, amount, alwaysAsk = false, replay = false, day = null }) {
  const limits = [profile?.max_amount, rules.max_amount];
  let verdict = decide({ level: levelOf(profile, area), amount, limits });
  if (area === 'other' && verdict === 'ask' && !alwaysAsk) verdict = 'allow'; // no mueve dinero: solo lo impide el nivel 1
  // El saldo de caja cambia todos los cálculos: pide permiso siempre, sin importar el máximo.
  if (alwaysAsk && verdict !== 'deny') verdict = 'ask';
  if (verdict === 'deny') return { verdict, reason: 'level_read_only' };
  if (permit && !replay && Permit.locked(permit)) return { verdict: 'deny', reason: 'exam_required' };
  if (permit && area !== 'other' && verdict === 'allow') verdict = replay ? 'ask' : decide({ level: 3, amount, limits: [Permit.margin(permit, limits)] });
  if (permit && permit.state === 'practice' && area !== 'other') verdict = 'ask';
  if (day && verdict === 'allow' && Math.abs(amount) > day.left) return { verdict: 'ask', reason: null, ...(replay ? {} : { over: day.cap }) };
  return { verdict, reason: null };
}

function record({ license, apiKey, livemode, tool, area, amount = null, verdict, reasons = [], summary = {} }) {
  const profile = A.getProfile(apiKey.id);
  const receipt = {
    v: 1, issued_by: 'nokfi', key: Sec.secretId(), at: new Date().toISOString(), nonce: crypto.randomBytes(8).toString('hex'),
    agent: profile?.name || apiKey.name || '', livemode: !!livemode, tool, area, amount, verdict, reasons, summary
  };
  const id = A.insertAction({ license_id: license.id, key_id: apiKey.id, livemode, receipt: JSON.stringify(receipt), signature: Sec.sign(receipt) });
  return { id, at: receipt.at };
}

/** Huella de lo que se pide: la misma llamada da la misma. */
const hashOf = (tool, livemode, payload) => crypto.createHash('sha256').update(Sec.canonical({ tool, livemode: !!livemode, payload })).digest('hex');
/** S23: ¿esta clave ya pidió esto mismo y sigue abierto, o está hecho y aún no ha recogido el resultado? */
const asked = ({ apiKey, livemode }, tool, payload) => A.hasRequest(apiKey.id, hashOf(tool, livemode, payload));
/** S23: tira un resultado sin recoger que ya no dice la verdad (se deshizo después, o toca hacerlo otra vez). */
const forget = ({ apiKey, livemode }, tool, payload) => { A.takeExecuted(apiKey.id, hashOf(tool, livemode, payload)); };

/** S23: lo que se contesta mientras el dueño no decide, y cuando dice que no. */
const pendingAnswer = (a) => forbid({ error: 'owner_approval_required', approval_id: a.id, status: 'pending', expires_at: a.expires_at,
  message: 'El dueño tiene que aprobarlo (le llega un email y lo ve en Inicio). Enséñale este enlace al dueño (approve_url). Cuando lo apruebe, Nokfi lo hará solo: consulta get_approval. Repetir la misma llamada no lo hace dos veces.',
  approve_url: require('../approvals').approveUrl(a.id) });
const rejectedAnswer = (id) => forbid({ error: 'owner_rejected', approval_id: id, message: 'El dueño ha rechazado esta acción. No la repitas.' });

/**
 * Ejecuta `run` si el agente puede. Sin apiKey (la web: es el dueño) no hay control.
 * `chat` (S23): el cliente puede abrirle la página del permiso al dueño; el email espera 3 minutos por si lo decide ahí.
 * `check` (S23): justo antes de preguntar algo nuevo, el error que daría hacerlo, o null.
 * @returns {Promise<{status, body}>}
 */
async function guarded({ license, apiKey, livemode, tool, area, amount = null, payload = {}, summary = {}, legacy = false, alwaysAsk = false, body, replay = false, delegate = false, follow = false, chat = false, check = null }, run) {
  const profile = apiKey ? A.getProfile(apiKey.id) : null;
  if (!apiKey || (legacy && !profile)) return run();
  Sec.secretId(); // sin secreto válido no habrá comprobante: se para ANTES de hacer nada
  const permit = livemode ? Permit.active(apiKey.id) : null; // S22: null si no está encendido
  const rules = A.getRules(license.id), who = { license_id: license.id, key_id: apiKey.id, livemode };
  const day = area === 'other' ? null : Daily.today({ ...who, profile, rules }); // S24: null si no hay máximo al día
  const v = verdictFor({ profile, rules, permit, area, amount, alwaysAsk, replay, day });
  let verdict = v.verdict;
  if (v.over !== undefined) summary = { ...summary, day_limit: v.over }; // que el dueño sepa por qué se le pregunta
  const base = { license, apiKey, livemode, tool, area, amount, summary };
  if (verdict === 'deny') {
    record({ ...base, verdict: 'denied', reasons: [v.reason] });
    if (v.reason === 'exam_required') return forbid({ error: 'agent_exam_required', state: permit.state, message: 'El dueño pide un examen antes de dejarte escribir. Hazlo tú: llama a start_exam y entrega las respuestas con submit_exam.' });
    return forbid({ error: 'agent_read_only', message: 'El dueño ha puesto este agente en «solo leer» para esta área.', area });
  }
  let approval = null;
  // S22: el margen sube solo. Si esto mismo ya se pidió, sigue por el permiso: así no se hace dos veces.
  // S23: `follow`, lo mismo en lo que envía o emite: al repetirlo ya no haría falta preguntar (el email quedó confirmado), pero está hecho.
  // S24: con máximo al día, también: lo que ayer se preguntó (o el dueño rechazó) hoy volvería a caber. Y lo que aprobó no lo gasta.
  if ((((permit || day) && area !== 'other') || (follow && !replay)) && verdict === 'allow' && asked({ apiKey, livemode }, tool, payload)) verdict = 'ask';
  // S24: el dueño subió el máximo con esto mismo a la espera. Se hace y esa petición se cierra; si la está aprobando ahora o ya dijo que sí, manda el permiso.
  const waiting = verdict === 'allow' && !replay && area !== 'other' ? A.findOpenApproval(apiKey.id, hashOf(tool, livemode, payload)) : null;
  const closed = waiting?.status === 'pending' && A.closePending(waiting.id);
  if (waiting && !closed && waiting.status !== 'rejected') verdict = 'ask';
  if (verdict === 'ask') {
    const hash = hashOf(tool, livemode, payload);
    const made = replay ? null : A.takeExecuted(apiKey.id, hash);
    if (made?.out) return made.out; // ya lo hizo Nokfi al aprobarlo el dueño
    approval = A.findOpenApproval(apiKey.id, hash);
    const Appr = require('../approvals');
    if (approval && livemode && !chat && !replay && A.takeNotice(approval.id)) Appr.notify(license, 'agent', approval.id); // antes en el chat y ahora no: el email ya no espera
    if (!approval) {
      const no = check?.();
      if (no) return no;
      if (A.countPending(license.id) >= MAX_PENDING) return { status: 429, body: { error: 'too_many_pending_approvals', message: 'Hay demasiadas acciones esperando al dueño. Pídele que las revise en Desarrolladores → Agentes.' } };
      const later = livemode && chat ? Appr.emailLater(license) : null;
      approval = A.createApproval({ license_id: license.id, key_id: apiKey.id, tool, area, amount, hash, summary, livemode, args: body ?? payload, notify_at: later });
      record({ ...base, verdict: 'approval_requested' });
      require('../webhooks').emit(license.id, 'agent.approval_requested', { approval_id: approval.id, tool, area, amount, summary, agent: profile?.name || apiKey.name || '' }, { livemode: !!livemode });
      if (livemode && !later) Appr.notify(license, 'agent', approval.id);
    }
    if (approval.status === 'rejected') return rejectedAnswer(approval.id);
    if (approval.status !== 'approved' || !A.useApproval(approval.id)) return pendingAnswer(approval);
  }
  let out;
  const undo = () => { if (approval) A.releaseApproval(approval.id); else if (closed) A.reopenPending(waiting.id); };
  const release = day && !approval ? Daily.hold(who, amount) : null; // S24: cuenta desde ya; luego, por su comprobante
  try {
    try { out = await run(); } catch (e) { undo(); throw e; }
    if (out.status >= 300) { undo(); return out; }
    record({ ...base, verdict: 'done', reasons: approval ? [delegate ? 'approved_by_delegate' : 'approved_by_owner'] : ['within_limits'] });
    return out;
  } finally { release?.(); }
}

module.exports = { decide, levelOf, verdictFor, guarded, record, asked, forget, pendingAnswer, rejectedAnswer };
