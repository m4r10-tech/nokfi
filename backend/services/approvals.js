/**
 * services/approvals.js — S21: lo que espera el sí del dueño, y hacerlo.
 *
 * El dueño decide desde Inicio, desde Agentes o desde el enlace del email. Al
 * aprobar, Nokfi repite la petición guardada con la clave del agente: pasa otra
 * vez por todos los controles y solo se hace una vez.
 * El enlace del email solo ABRE la página (los antivirus visitan los enlaces):
 * nada se aprueba sin pulsar el botón. Va en el # de la URL, que no llega al
 * servidor ni a sus registros, y en la BD solo está su huella.
 *
 * S23: lo que ve la IA es approveUrl (/app/permiso): no abre nada sin la sesión del
 * dueño. waitFor espera su respuesta; notifyDue manda el email de lo preguntado en el
 * chat que a los 3 minutos sigue sin decidir.
 */

'use strict';

const A = require('../db/agents');
const { getDB, getCompanyProfile, getLicenseById, audit } = require('../db/database');
const { API_PLANS } = require('../middleware/requireApiKey');
const { sendApprovalEmail } = require('../utils/ownerEmails');
const { APP_URL } = require('../utils/mailer');

const MAX_EMAILS_DAY = 10;
const CHAT_EMAIL_MS = 3 * 60 * 1000; // S23
const WAIT = { max: 45000, poll: 2000, perKey: 3, total: 50 }; // S23: Nginx y los clientes cortan a los 60 s
const waits = new Set();   // { id, key_id, wake }
const running = new Set(); // aprobados que Nokfi está haciendo ahora mismo
const notFound = { status: 404, body: { error: 'not_found', message: 'Ya no está pendiente.' } };

/** Clave (o conexión) del agente si aún puede trabajar, o null. */
function activeKey(license, a) {
  const k = getDB().prepare('SELECT id, name, mode, oauth FROM api_keys WHERE id = ? AND license_id = ? AND revoked_at IS NULL').get(a.key_id, license.id);
  if (!k || license.status !== 'active' || (a.livemode && !API_PLANS.includes(license.plan))) return null;
  return { id: k.id, name: k.name, mode: k.mode === 'test' ? 'test' : 'live', ...(k.oauth ? { oauth: true } : {}) };
}

/** S23: la página donde el dueño decide, con su sesión. */
const approveUrl = (id) => `${APP_URL}/app/permiso?id=${id}`;
const expired = (a) => a.status === 'pending' && new Date(`${a.expires_at.replace(' ', 'T')}Z`) <= new Date();
/** ¿Puede seguir trabajando el agente que lo pidió? Mira la BD: tras esperar, puede haber cambiado. */
function keyWorks(license_id, id) {
  const a = A.getApproval(license_id, id), license = getLicenseById(license_id);
  return !!a && !!license && !!activeKey(license, a);
}
const revoked = { status: 401, body: { error: 'api_key_revoked', message: 'Esta clave de API ha sido revocada.' } };
/** ¿Ya no hay nada que esperar? Decidido (y hecho), caducado, borrado o agente desconectado. */
function settled(license_id, id) {
  if (running.has(id)) return false;
  const a = A.getApproval(license_id, id);
  return !a || a.status !== 'pending' || expired(a) || !keyWorks(license_id, id);
}

/**
 * S23: espera a que el dueño decida. → 'settled' | 'timeout' | 'busy' (ya hay demasiadas) | 'closed' (el cliente ha colgado).
 * Avisa `decide` dentro del proceso y, por si acaso, se mira la BD cada 2 s. `res`: la respuesta que espera; entre todas las
 * esperas de una misma petición (un lote), nunca más de WAIT.max.
 */
function waitFor(license_id, id, ms, { key_id, res = null } = {}) {
  const now = Date.now();
  if (settled(license_id, id)) return Promise.resolve('settled');
  let until = now + Math.min(ms, WAIT.max);
  if (res) { res.locals.waitUntil ||= now + WAIT.max; until = Math.min(until, res.locals.waitUntil); }
  if (until <= now) return Promise.resolve('timeout');
  if (waits.size >= WAIT.total || [...waits].filter(w => w.key_id === key_id).length >= WAIT.perKey) return Promise.resolve('busy');
  if (res && (res.closed || res.req?.socket?.destroyed)) return Promise.resolve('closed');
  return new Promise((resolve, reject) => {
    let timer = null;
    const end = (out, error) => { if (res) res.locals.waited = (res.locals.waited || 0) + Date.now() - now; clearTimeout(timer); waits.delete(me); res?.off('close', gone); if (error) reject(error); else resolve(out); };
    const gone = () => end('closed');
    const look = () => {
      if (!waits.has(me)) return;
      clearTimeout(timer);
      try {
        if (settled(license_id, id)) return end('settled');
        const left = until - Date.now();
        if (left <= 0) return end('timeout');
        timer = setTimeout(look, Math.min(left, WAIT.poll));
      } catch (e) { end(null, e); }
    };
    const me = { id, key_id, wake: look };
    waits.add(me);
    res?.on('close', gone);
    look();
  });
}

/** Repite la petición del agente, igual que si la mandara él. */
const replay = (license, a, args, o) => require('./events').as({ source: 'agent', key_id: a.key_id }, () => repeat(license, a, args, o)); // S23: lo pidió esa clave, aunque diga que sí el dueño
async function repeat(license, a, args, { ip, delegate = false }) {
  const apiKey = activeKey(license, a);
  const ctx = { license, apiKey, livemode: a.livemode, ip, replay: true, delegate };
  const L = require('./agents/legacy'), S = require('./invoicing');
  const { handlers: H } = require('../routes/v1');
  const c = { license, livemode: a.livemode, ip };
  switch (a.tool) {
    case 'issue_invoice': return L.issue(ctx, args, (o) => H.issueInvoice({ ...c, body: args, ...o }));
    case 'rectify_invoice': return L.issue(ctx, args, (o) => H.rectifyInvoice({ ...c, id: args.rectifies_id, body: args, ...o }));
    case 'cancel_invoice': return L.cancel(ctx, args.id, args.reason, () => S.cancel({ ...c, id: args.id, reason: args.reason }));
    case 'set_invoice_status': return L.status(ctx, args.id, args, () => H.setInvoiceStatus({ ...c, id: args.id, body: args }));
    default: return require('./agents').call(a.tool, { ...ctx, body: args });
  }
}

/** S22: si el agente tiene el carnet encendido, la decisión del dueño cuenta. */
const countForPermit = (a, kind) => a.livemode && require('./agents/permit').count(a.key_id, kind, a.id);

const agentName = (a) => {
  const r = getDB().prepare('SELECT k.name, p.name AS agent FROM api_keys k LEFT JOIN agent_profiles p ON p.key_id = k.id WHERE k.id = ?').get(a.key_id);
  return r?.agent || r?.name || '';
};

const KINDS = {
  agent: {
    get: (license_id, id) => { const a = A.getApproval(license_id, id); return a && { ...a, kind: 'agent', agent: agentName(a) }; },
    pending: (license_id) => A.listApprovals(license_id, { pending: true }).map(a => ({ ...a, kind: 'agent', agent: agentName(a) })),
    async decide(license, id, approve, { ip, delegate }) {
      const a = A.getApproval(license.id, id);
      if (!a) return notFound;
      // Desconectado: aprobar no serviría de nada. Rechazar sí se puede.
      if (approve && !activeKey(license, a)) return { status: 409, body: { error: 'agent_disconnected', message: 'Este agente ya no está conectado.' } };
      const args = A.approvalArgs(license.id, id);
      if (!A.decideApproval(license.id, id, approve)) return notFound;
      running.add(id); // S23: quien espera, despierta cuando esté hecho, no antes
      try { return await KINDS.agent.carryOut(license, a, args, approve, { ip, delegate }); }
      finally { running.delete(id); for (const w of [...waits]) if (w.id === id) w.wake(); }
    },
    async carryOut(license, a, args, approve, { ip, delegate }) {
      const id = a.id;
      let error = null, executed = false, unsent = null;
      if (approve && args !== undefined) {
        let out;
        try { out = await replay(license, a, args, { ip, delegate }); } catch (e) { console.error('[APPROVALS]', a.tool, e.message); out = null; }
        executed = !!out && out.status < 300;
        if (executed) { unsent = out.body?.send_error ? { result: { sent: false, number: out.body.number } } : null; A.saveExecuted(id, out); countForPermit(a, 'approved'); }
        else { error = { error: out?.body?.error || 'internal_error', field: out?.body?.field, message: out?.body?.message || 'No se ha podido hacer.' }; A.saveExecError(id, error); }
      }
      if (!approve) countForPermit(a, 'rejected');
      const status = approve ? 'approved' : 'rejected';
      audit('AGENT_APPROVAL_DECIDED', { license_id: license.id, ip, detail: `id=${id} ${status}${executed ? ' hecho' : error ? ` error=${error.error}` : ''}` });
      require('./webhooks').emit(license.id, 'agent.approval_decided', { approval_id: id, tool: a.tool, status, executed, ...(error ? { error: error.error } : {}) }, { livemode: a.livemode });
      return { status: 200, body: { ...A.getApproval(license.id, id), status, executed, error, ...unsent } }; // S23: emitida, pero el email no ha salido
    }
  },
  get deal() { return require('./invoicing/deals').approvals; }, // S22: el precio que propone un cliente (solo decide el dueño)
  get automation() { return require('./automations').approvals; } // S21: lo que las automatizaciones preguntan antes de hacer
};

const listPending = (license_id) => Object.values(KINDS).flatMap(k => k.pending(license_id)).sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id);
const get = (license_id, kind, id) => (Object.hasOwn(KINDS, kind) ? KINDS[kind].get(license_id, id) : null);
const decide = async (license, kind, id, approve, opts = {}) => (Object.hasOwn(KINDS, kind) ? KINDS[kind].decide(license, id, approve, opts) : notFound);

/** Email al dueño con el enlace. Nunca lanza: si falla, sigue en Inicio y en Agentes. */
async function notify(license, kind, id) {
  try {
    // S22: de vacaciones, puede ir a la persona de confianza (true) o esperar al resumen del día (false). Sin ausencia, null: como siempre.
    const away = require('./away').route(license, kind, id), handled = away && await away;
    if (typeof handled === 'boolean') return handled;
    if (!A.getApprovalEmails(license.id) || A.approvalLinksToday(license.id) >= MAX_EMAILS_DAY) return false;
    const a = get(license.id, kind, id);
    if (!a) return false;
    const { email } = getDB().prepare('SELECT email FROM licenses WHERE id = ?').get(license.id);
    const token = A.createApprovalLink(license.id, kind, id, a.expires_at);
    const r = await sendApprovalEmail({ to: email, lang: getCompanyProfile(license.id)?.lang || 'es', approval: a, token, others: listPending(license.id).length - 1 });
    return !r?.skipped;
  } catch (e) { console.error('[APPROVALS] email:', e.message); return false; }
}

/** S23: preguntado en el chat → cuándo sale el email. De vacaciones no espera: decide away.js, como siempre. null: ahora mismo. */
const emailLater = (license, now = Date.now()) => (require('./away').current(license) ? null : new Date(now + CHAT_EMAIL_MS).toISOString());
/** S23: cada 30 s (services/webhooks.js). La hora está en la BD: también tras reiniciar. */
async function notifyDue(now = new Date()) {
  let n = 0;
  for (const a of A.dueNotices(now.toISOString())) {
    const license = getLicenseById(a.license_id);
    if (!A.takeNotice(a.id) || !license || !activeKey(license, { ...a, livemode: !!a.livemode })) continue;
    await notify(license, 'agent', a.id);
    n++;
  }
  return n;
}

module.exports = { KINDS, listPending, get, decide, notify, activeKey, MAX_EMAILS_DAY, approveUrl, keyWorks, revoked, expired, settled, waitFor, WAIT, waits, emailLater, notifyDue };
