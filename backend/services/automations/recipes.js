/**
 * services/automations/recipes.js — S21: catálogo cerrado de automatizaciones.
 * Cada receta:
 *   notify     true = solo avisa al dueño (no pide permiso ni tiene tope)
 *   hours      franja UTC en la que puede escribir a alguien
 *   params     { nombre: { min, max, def } } (números)
 *   find       casos de ahora: { key, tool, amount, summary, args }
 *   check      vuelve a mirar un caso justo antes de hacerlo → null o el código de por qué ya no
 *   run        lo hace → { ok } o { error, retry? }
 *   quiet      pide permiso sin mandar su propio email (S22: ya va en el de la meta)
 *   hidden     no sale en el catálogo · fallbackAsk: si falla sola, pregunta · onReject: al decir que no
 *   simulate   el ensayo: qué habría hecho en los últimos 30 días con los datos de la cuenta
 */
'use strict';

const { getDB, getCompanyProfile } = require('../../db/database');
const A = require('../../db/agents');
const F = require('../../db/finance');
const Coll = require('../collections');
const { addDays, forecast, r2 } = require('../../utils/finance');
const { daysBetween } = require('../../utils/fiscalCalendar');
const { sendInvoice, EMAIL } = require('../invoicing/send');

const day = (now) => now.toISOString().slice(0, 10);
const sql = (now) => now.toISOString().slice(0, 19).replace('T', ' ');
const WINDOW = 30;
const DAYTIME = [7, 19];

/* ── Reclamar cobros ── */
/** Aviso que toca (1 a 3) o 0. El tercero dice «más de 60 días vencida»: antes no se envía. */
function collectStage(due, today, first, sent, last) {
  const over = daysBetween(due, today);
  if (over > Coll.MAX_OVERDUE || sent >= 3 || over < first) return 0;
  if (sent && last && daysBetween(last, today) < Coll.MIN_GAP_DAYS) return 0;
  return sent === 2 && over <= 60 ? 0 : sent + 1;
}
const collect = {
  hours: DAYTIME,
  params: { days: { min: 1, max: 90, def: 7 } },
  find({ license, params, now }) {
    const sent = Coll.sentStages(license.id), last = Coll.lastSentDays(license.id), today = day(now);
    return Coll.claimable(license.id).flatMap(e => {
      const stage = collectStage(Coll.dueOf(e), today, params.days, sent[e.id] || 0, last[e.id]);
      return stage ? [{ key: `${e.id}:${stage}`, tool: 'auto_collect', amount: e.total, args: { entry_id: e.id, stage }, summary: { party: e.party_name, number: e.invoice_number, total: e.total, to: e.party_email } }] : [];
    });
  },
  check(license, { entry_id, stage }) {
    const e = F.getEntry(license.id, entry_id);
    if (!e) return 'not_found';
    if (e.paid) return 'already_paid';
    if (!Coll.claimable(license.id).some(x => x.id === entry_id)) return 'not_applicable';
    return (Coll.sentStages(license.id)[entry_id] || 0) >= stage ? 'already_done' : null;
  },
  async run(license, { entry_id, stage }, { now }) {
    const e = Coll.claimable(license.id).find(x => x.id === entry_id);
    try {
      const r = await Coll.sendStage(license, e, stage, sql(now));
      if (r === 'skipped') { getDB().prepare('DELETE FROM reminders_sent WHERE license_id = ? AND deadline_key = ? AND lead_days = ?').run(license.id, `collect-${entry_id}`, stage); return { error: 'email_unavailable', retry: true }; }
      return r ? { ok: true } : { error: 'already_done' };
    } catch (err) { console.error('[AUTOMATIONS] cobro:', err.message); return { error: 'email_failed', retry: true }; }
  },
  simulate({ license, params, now }) {
    const today = day(now), from = addDays(today, -WINDOW), rules = A.getRules(license.id);
    const items = []; let noEmail = 0;
    for (const e of F.allEntries(license.id)) {
      const total = r2(e.total + (e.rectified_total || 0)), due = Coll.dueOf(e);
      if (e.type !== 'income' || e.is_rectification || e.invoice_rejected || total <= 0 || A.isBlocked(rules, e)) continue;
      const paid = e.paid ? String(e.paid_at || e.invoice_date).slice(0, 10) : null;
      let sent = 0, last = null;
      for (let d = from; d <= today && !(paid && paid <= d); d = addDays(d, 1)) {
        const stage = e.invoice_date <= d ? collectStage(due, d, params.days, sent, last) : 0;
        if (!stage) continue;
        if (!e.party_email) { noEmail++; break; }
        items.push({ date: d, party: e.party_name, number: e.invoice_number, total, stage });
        sent = stage; last = d;
      }
    }
    return { items, notes: noEmail ? [{ code: 'no_email', n: noEmail }] : [] };
  }
};

/* ── Enviar cada factura al emitirla ── */
const WAIT_MIN = 10; // por si se envía a mano o hay que anularla
const invoiceRows = (license_id, since) => getDB().prepare(`SELECT i.id, i.number, i.issue_date, i.total, i.customer_json, i.created_at,
    (SELECT MIN(e.created_at) FROM invoice_events e WHERE e.invoice_id = i.id AND e.type = 'emailed') AS emailed_at
  FROM invoices i WHERE i.license_id = ? AND i.livemode = 1 AND i.status = 'issued' AND i.created_at >= ? ORDER BY i.id`).all(license_id, since)
  .map(i => { let c = {}; try { c = JSON.parse(i.customer_json) || {}; } catch { /* sin cliente */ } return { ...i, party: c.name || '', party_nif: c.tax_id || '', email: String(c.email || '').trim().toLowerCase() }; });
const sendInvoiceRecipe = {
  hours: [0, 24],
  params: {},
  find({ license, now, enabledAt }) {
    const min = sql(new Date(now.getTime() - 3 * 86400000)), ready = sql(new Date(now.getTime() - WAIT_MIN * 60000)), rules = A.getRules(license.id);
    return invoiceRows(license.id, enabledAt > min ? enabledAt : min)
      .filter(i => i.created_at <= ready && !i.emailed_at && EMAIL.test(i.email) && !A.isBlocked(rules, { party_name: i.party, party_nif: i.party_nif }))
      .map(i => ({ key: String(i.id), tool: 'auto_send_invoice', amount: i.total, args: { invoice_id: i.id }, summary: { party: i.party, number: i.number, total: i.total, to: i.email } }));
  },
  check(license, { invoice_id }) {
    const inv = require('../../db/invoicing').getInvoice(license.id, invoice_id);
    if (!inv) return 'not_found';
    if (inv.status !== 'issued') return 'invoice_cancelled';
    return getDB().prepare("SELECT 1 FROM invoice_events WHERE invoice_id = ? AND type = 'emailed'").get(invoice_id) ? 'already_done' : null;
  },
  async run(license, { invoice_id }, { ip }) {
    const r = await sendInvoice({ license, id: invoice_id, ip });
    return r.status < 300 ? { ok: true } : { error: r.body.error, retry: ['send_rate_limited', 'email_unavailable', 'email_failed'].includes(r.body.error) };
  },
  simulate({ license, now }) {
    const rules = A.getRules(license.id);
    const all = invoiceRows(license.id, sql(new Date(now.getTime() - WINDOW * 86400000))).filter(i => !A.isBlocked(rules, { party_name: i.party, party_nif: i.party_nif }));
    const ok = all.filter(i => EMAIL.test(i.email)), notes = [];
    if (ok.length < all.length) notes.push({ code: 'no_email', n: all.length - ok.length });
    const byHand = ok.filter(i => i.emailed_at).length;
    if (byHand) notes.push({ code: 'by_hand', n: byHand });
    return { items: ok.map(i => ({ date: i.created_at.slice(0, 10), party: i.party, number: i.number, total: i.total })), notes };
  }
};

/* ── Aviso de caja baja ── */
function lowCash(license, params, now) {
  const p = getCompanyProfile(license.id) || {};
  if (p.cash_balance == null) return { needs_balance: true };
  const fc = forecast({ entries: F.allEntries(license.id), balance: p.cash_balance, days: params.days, threshold: params.threshold, legalForm: p.legal_form, dismissed: F.dismissedSet(license.id), refDate: day(now) });
  return { first: fc.first_below, min: fc.min, balance_age: p.cash_balance_date ? daysBetween(p.cash_balance_date, day(now)) : null };
}
const cashAlert = {
  notify: true, hours: DAYTIME,
  params: { threshold: { min: 0, max: 10000000, def: 1000 }, days: { min: 15, max: 90, def: 30 } },
  find({ license, params, now }) {
    const c = lowCash(license, params, now);
    // Un aviso por bache (mes en que ocurre), no uno cada día.
    return c.first ? [{ key: `low:${c.first.date.slice(0, 7)}:${params.threshold}`, tool: 'auto_cash_alert', amount: null, args: {}, summary: { date: c.first.date, min_date: c.min.date, min: c.min.balance, threshold: params.threshold } }] : [];
  },
  check: () => null,
  simulate({ license, params, now }) {
    const c = lowCash(license, params, now);
    if (c.needs_balance) return { items: [], notes: [{ code: 'no_balance' }] };
    const notes = c.balance_age > 30 ? [{ code: 'balance_old', n: c.balance_age }] : [];
    return { items: [], notes: [...notes, c.first ? { code: 'would_alert', date: c.first.date, min: c.min.balance, min_date: c.min.date } : { code: 'would_not_alert', min: c.min.balance, min_date: c.min.date }] };
  },
  issue({ license, now }) {
    const p = getCompanyProfile(license.id) || {};
    if (p.cash_balance == null) return { code: 'no_balance' };
    const n = p.cash_balance_date ? daysBetween(p.cash_balance_date, day(now)) : 0;
    return n > 30 ? { code: 'balance_old', n } : null;
  }
};

/* ── Pagos que vencen pronto ── */
const billsDue = {
  notify: true, hours: DAYTIME,
  params: { days: { min: 1, max: 30, def: 5 } },
  find({ license, params, now }) {
    const today = day(now), until = addDays(today, params.days);
    return F.allEntries(license.id).filter(e => e.type === 'expense' && !e.paid && e.total > 0).map(e => ({ ...e, due: Coll.dueOf(e) })).filter(e => e.due >= today && e.due <= until)
      .sort((a, b) => a.due.localeCompare(b.due))
      .map(e => ({ key: `${e.id}:${e.due}`, tool: 'auto_bills_due', amount: e.total, args: {}, summary: { party: e.party_name, number: e.invoice_number, total: e.total, date: e.due } }));
  },
  check: () => null,
  simulate({ license, params, now }) {
    const today = day(now), from = addDays(today, -WINDOW);
    const items = F.allEntries(license.id).filter(e => e.type === 'expense' && e.total > 0).flatMap(e => {
      const at = addDays(Coll.dueOf(e), -params.days), paid = e.paid ? String(e.paid_at || e.invoice_date).slice(0, 10) : null;
      const d = at < e.invoice_date ? e.invoice_date : at;
      return d >= from && d <= today && (!paid || paid > d) ? [{ date: d, party: e.party_name, number: e.invoice_number, total: e.total }] : [];
    });
    return { items, notes: [] };
  }
};

const Quarter = require('../quarter');
module.exports = { collect, send_invoice: sendInvoiceRecipe, cash_alert: cashAlert, bills_due: billsDue, recurring: require('../invoicing/recurring').recipe, quote_deal: require('../invoicing/deals').recipe, decision_result: require('../decisions').recipe, goal_weekly: require('../goals').weekly, goal_step: require('../goals').stepRecipe,
  quarter_missing: Quarter.quarterMissing, quarter_send: Quarter.quarterSend, ask_supplier: Quarter.askSupplier, collectStage, WINDOW };
