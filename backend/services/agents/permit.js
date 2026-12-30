/**
 * services/agents/permit.js — S22: el carnet de un agente. Apagado por defecto.
 *
 * Es un freno que se va soltando: el techo sigue siendo lo que el dueño puso
 * (nivel por área y máximo); el carnet dice cuánto de ese techo tiene hoy.
 *   exam       no escribe nada hasta aprobar el examen (exam.js)
 *   practice   todo lo que mueve dinero o libro pregunta, también en nivel 3
 *   licensed   como siempre, pero solo hasta su margen: máximo × puntos / 12
 *   suspended  se quedó sin puntos: como exam
 * Cuentan las decisiones del dueño sobre lo que pidió el agente, una vez cada una.
 * control.js frena con esto; aquí no se escribe en el libro ni en las facturas.
 */

'use strict';

const A = require('../../db/agents');
const P = require('../../db/agent-permits');
const { audit } = require('../../db/database');

const MAX_POINTS = 12;
const START_POINTS = 4;     // al sacar el carnet: un tercio de su máximo
const HITS_PER_POINT = 3;   // aciertos seguidos que dan 1 punto
const REJECT_COST = 3;
const UNDO_COST = 4;
const PRACTICE_WINDOW = 10; // decisiones del dueño que se miran en prácticas…
const PRACTICE_HITS = 9;    // …y aciertos que hacen falta entre ellas

const out = (status, error, message) => ({ status, body: { error, ...(message ? { message } : {}) } });
const locked = (permit) => permit.state === 'exam' || permit.state === 'suspended';

/** Hasta dónde llega solo, en euros enteros. null: nadie ha puesto un máximo. */
function margin(permit, limits) {
  const known = limits.filter(n => typeof n === 'number');
  if (!known.length) return null;
  return permit.state === 'licensed' ? Math.floor(Math.min(...known) * permit.points / MAX_POINTS) : 0;
}

/** Lo que falta para salir de prácticas si el dueño acepta todo lo que viene. */
function practice(kinds) {
  const last = kinds.slice(0, PRACTICE_WINDOW).map(k => k === 'approved');
  const hits = (w) => w.filter(Boolean).length;
  let missing = 0;
  for (let w = last; w.length < PRACTICE_WINDOW || hits(w) < PRACTICE_HITS; missing++) w = [true, ...w].slice(0, PRACTICE_WINDOW);
  return { hits: hits(last), decisions: last.length, missing };
}

/** Apunta una decisión del dueño (approved, rejected, undone). Lo que ya contó, o no cuenta, no hace nada. */
function count(key_id, kind, ref) {
  return P.tx(() => {
    const p = P.active(key_id);
    if (!p || locked(p) || ref <= (kind === 'undone' ? p.since_entry : p.since_approval)) return false;
    const event = P.addEvent(p, kind, ref);
    if (!event) return false;
    let { state, points, streak } = p;
    if (state === 'practice') {
      if (practice(P.decisions(key_id)).missing === 0) { state = 'licensed'; points = START_POINTS; streak = 0; }
    } else if (kind === 'approved') {
      if (++streak >= HITS_PER_POINT) { streak = 0; points = Math.min(MAX_POINTS, points + 1); }
    } else {
      streak = 0;
      points = Math.max(0, points - (kind === 'undone' ? UNDO_COST : REJECT_COST));
      if (!points) state = 'suspended';
    }
    P.setState(key_id, { state, points, streak });
    P.setEvent(event, points - p.points, points);
    return true;
  });
}
/** Contar nunca estropea lo que el dueño acaba de decidir. */
const safeCount = (...args) => { try { return count(...args); } catch (e) { console.error('[PERMIT]', e.message); return false; } };

/* ── Lo que ve el agente y lo que ve el dueño ── */
/** Para get_owner_rules: null si está apagado. */
function forAgent(apiKey, livemode, rules, profile) {
  const p = livemode ? P.active(apiKey.id) : null;
  if (!p) return null;
  const alone = profile && Object.values(profile.levels).includes(3) ? margin(p, [profile.max_amount, rules.max_amount]) || 0 : 0;
  return { state: p.state, points: p.points, max_points: MAX_POINTS, alone_up_to: alone };
}
/** Para el panel: null si esta clave no puede tener carnet (de prueba o de solo lectura). */
function forOwner(license_id, key_id, rules, profile) {
  const k = P.getKey(license_id, key_id);
  if (!k || k.mode === 'test' || k.read_only) return null;
  const p = P.active(key_id);
  if (!p) return { enabled: false };
  return {
    enabled: true, ...forAgent({ id: key_id }, true, rules, profile),
    ...(p.state === 'practice' ? practice(P.decisions(key_id)) : {}), events: P.listEvents(p, 5)
  };
}

/* ── Encender, apagar y empezar de cero (el dueño, con su sesión) ── */
const view = (license_id, key_id) => ({ status: 200, body: forOwner(license_id, key_id, A.getRules(license_id), A.getProfile(key_id)) });
const normal = (p, name) => !!p && p.name === name && p.max_amount === null && p.max_per_day === null && Object.values(p.levels).every(l => l === A.DEFAULT_LEVEL);

function setEnabled(license, key_id, enabled, { ip } = {}) {
  const k = P.getKey(license.id, key_id);
  if (!k) return out(404, 'not_found');
  if (k.mode === 'test') return out(409, 'permit_test_key', 'Una clave de prueba no toca nada real: no necesita carnet.');
  if (k.read_only) return out(409, 'permit_read_only', 'Esta conexión solo puede leer: no necesita carnet.');
  if (enabled === !!P.active(key_id)) return view(license.id, key_id);
  const name = k.name.slice(0, 60);
  P.tx(() => {
    const profile = A.getProfile(key_id);
    if (enabled) {
      // Sin perfil, las herramientas de antes de la S19 no pasan por el control.
      if (!profile) A.saveProfile(license.id, key_id, { name, levels: {}, max_amount: null });
      P.enable(license.id, key_id, !profile);
    } else {
      // Todo queda como antes de encenderlo: el perfil que creó el carnet se va, salvo que el dueño lo haya cambiado.
      if (P.get(key_id).made_profile && normal(profile, name)) A.removeProfile(license.id, key_id);
      P.disable(key_id);
    }
  });
  audit(enabled ? 'AGENT_PERMIT_ON' : 'AGENT_PERMIT_OFF', { license_id: license.id, ip, detail: `key=${key_id}` });
  return view(license.id, key_id);
}

function reset(license, key_id, { ip } = {}) {
  if (!P.getKey(license.id, key_id)) return out(404, 'not_found');
  if (!P.active(key_id)) return out(409, 'permit_off', 'El carnet no está encendido.');
  P.tx(() => { P.closeOpenExams(key_id, new Date()); P.reset(key_id); });
  audit('AGENT_PERMIT_RESET', { license_id: license.id, ip, detail: `key=${key_id}` });
  return view(license.id, key_id);
}

module.exports = { MAX_POINTS, START_POINTS, HITS_PER_POINT, REJECT_COST, UNDO_COST, PRACTICE_WINDOW, PRACTICE_HITS, active: P.active, locked, margin, practice, count: safeCount, forAgent, forOwner, setEnabled, reset };
