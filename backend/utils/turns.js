/**
 * utils/turns.js — S24: turnos para el trabajo pesado (abrir documentos, preparar el ZIP del trimestre).
 * Como mucho `total` a la vez y uno por cuenta; los demás esperan por orden de llegada, y a quien le ha tocado pasa detrás
 * del resto. Así ni una cuenta deja a las otras esperando ni entre varias se comen la memoria del servidor.
 */
'use strict';

const busy = () => Object.assign(new Error('no ha llegado su turno'), { code: 'busy' });

function turns({ total, waitMs }) {
  const waiting = [], working = new Set();
  function next() {
    for (let i = 0; i < waiting.length && working.size < total;) {
      if (working.has(waiting[i].owner)) { i++; continue; }
      const [w] = waiting.splice(i, 1);
      clearTimeout(w.timer);
      working.add(w.owner);
      w.go();
    }
  }
  /** Espera el turno de esa cuenta, ejecuta `run` y lo deja libre. Si en `waitMs` no le ha tocado, falla con code 'busy'. */
  return async function turn(owner, run) {
    await new Promise((go, fail) => {
      const w = { owner, go };
      w.timer = setTimeout(() => { waiting.splice(waiting.indexOf(w), 1); fail(busy()); }, waitMs);
      waiting.push(w);
      next();
    });
    try { return await run(); }
    finally { working.delete(owner); waiting.sort((a, b) => (a.owner === owner) - (b.owner === owner)); next(); }
  };
}

module.exports = { turns, busy };
