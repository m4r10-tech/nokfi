/**
 * services/agents/events.js — sesión 19: avisos para agentes por webhook.
 * cash.low (una vez al día), invoice.overdue y leak.detected (una vez por caso).
 * El plazo fiscal ya existía (fiscal.deadline). Como mucho 20 por pasada y cuenta.
 * S23: también se apuntan en la lista de la cuenta (db/events.js), con marcas (log:…) y tope propios.
 */

'use strict';

const C = require('./context');
const W = require('../../db/webhooks');
const E = require('../../db/events');
const { getDB } = require('../../db/database');
const { API_PLANS } = require('../../middleware/requireApiKey');
const { receivables, leaks } = require('../../utils/finance');

function runAgentEvents() {
  const { emit } = require('../webhooks');
  const types = ['cash.low', 'invoice.overdue', 'leak.detected'];
  const subs = new Map();
  for (const t of types) for (const id of W.licensesSubscribedTo(t)) subs.set(id, [...(subs.get(id) || []), t]);
  const logged = new Set(E.licensesThatLog());
  for (const id of logged) if (!subs.has(id)) subs.set(id, []);
  let sent = 0;
  for (const [id, wants] of subs) {
    try {
      const lic = getDB().prepare('SELECT id, plan, status FROM licenses WHERE id = ?').get(id);
      if (!lic || lic.status !== 'active' || !API_PLANS.includes(lic.plan)) continue;
      const d = C.load(lic, true);
      let left = 20, room = logged.has(id) ? 20 : 0;
      const once = (mark, type, data) => {
        const hooks = left > 0 && wants.includes(type) && W.markOnce(id, mark), log = room > 0 && W.markOnce(id, `log:${mark}`);
        if (hooks) { left--; sent++; }
        if (log) room--;
        if (hooks || log) emit(id, type, data, { hooks, log, by: null });
      };
      if (d.profile.cash_balance != null) {
        const f = C.baseForecast(d).first_below;
        if (f) once(`cash:${d.ref}`, 'cash.low', { date: f.date, balance: f.balance, cushion: C.cushionOf(d) });
      }
      for (const p of receivables(d.entries, d.ref).pending) if (p.is_overdue) once(`overdue:${p.id}`, 'invoice.overdue', { ledger_entry_id: p.id, client: p.party_name, total: p.total, due_date: p.effective_due_date, days_overdue: p.days_overdue });
      const lk = leaks(d.entries, d.ref, { dismissed: d.dismissed });
      for (const x of lk.duplicates) if (x.this_month) once(`leakdup:${x.id}`, 'leak.detected', { kind: 'duplicate', supplier: x.party_name, total: x.total, ledger_entry_id: x.id });
      for (const x of lk.increases) if (x.this_month) once(`leakinc:${x.party_key}:${x.last_date.slice(0, 7)}`, 'leak.detected', { kind: 'price_increase', supplier: x.party_name, pct: x.pct, from: x.from, to: x.to });
    } catch (e) { console.error('[AGENTS] avisos:', e.message); }
  }
  return sent;
}

module.exports = { runAgentEvents };
