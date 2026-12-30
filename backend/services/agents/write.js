/**
 * services/agents/write.js — sesión 19: el agente mantiene Nokfi al día.
 * Todo pasa por control.guarded (nivel, normas y permiso del dueño), queda
 * marcado y se puede deshacer. Con clave de prueba se valida y no se guarda.
 */

'use strict';

const F = require('../../db/finance');
const A = require('../../db/agents');
const C = require('./context');
const Ctl = require('./control');
const Docs = require('./documents'); // S23
const { getDB, upsertCompanyProfile } = require('../../db/database');
const { receivables, addDays, r2, leaks, lateVatPeriod } = require('../../utils/finance');
const { upcoming } = require('../../utils/fiscalCalendar');
const { listActions, setActionDone } = require('../../db/actions');
const { sanitizeFreeText } = require('../../utils/sanitize');

const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const ENTRY_FIELDS = ['type', 'party_name', 'party_nif', 'invoice_number', 'invoice_date', 'due_date', 'concept', 'category', 'base', 'vat_rate', 'vat_amount', 'irpf_rate', 'irpf_amount', 'total', 'paid', 'paid_at', 'vat_period'];
const NUMS = ['base', 'vat_rate', 'vat_amount', 'irpf_rate', 'irpf_amount', 'total'];
const realDate = (s) => { const d = new Date(`${s}T00:00:00Z`); return /^\d{4}-\d{2}-\d{2}$/.test(String(s)) && !isNaN(d) && d.toISOString().slice(0, 10) === s; };
const agentName = (apiKey) => A.getProfile(apiKey.id)?.name || apiKey.name || '';
/** El apunte del libro que ya es este mismo (`all`: los de su tipo), o algo falso. */
const twinOf = (license, e, all) => F.findDuplicate(license.id, e) || (!e.invoice_number && all().find(o => C.keyOf(o) === C.keyOf(e) && o.invoice_date === e.invoice_date && Math.abs(o.total - e.total) < 0.01));

async function addEntries(ctx) {
  const { license, apiKey, livemode, body = {} } = ctx;
  const raw = body.entries;
  if (!Array.isArray(raw) || !raw.length || raw.length > 20) return C.bad('"entries" debe ser una lista de 1 a 20 apuntes.');
  const list = [];
  for (const [i, x] of raw.entries()) {
    if (!obj(x)) return C.bad(`Apunte ${i + 1}: no es un objeto.`);
    const clean = {};
    for (const k of ENTRY_FIELDS) if (x[k] !== undefined && x[k] !== null) {
      if (NUMS.includes(k) ? (typeof x[k] !== 'number' || !Number.isFinite(x[k]) || Math.abs(x[k]) > 1e8) : k === 'paid' ? typeof x[k] !== 'boolean' : typeof x[k] !== 'string') return C.bad(`Apunte ${i + 1}: "${k}" no es válido.`);
      clean[k] = x[k];
    }
    if (clean.total === undefined || clean.base === undefined) return C.bad(`Apunte ${i + 1}: faltan "base" y "total".`);
    if (!clean.party_name && !clean.party_nif) return C.bad(`Apunte ${i + 1}: falta "party_name" o "party_nif".`);
    if (x.file_id && typeof x.file_id !== 'string') return C.bad(`Apunte ${i + 1}: "file_id" no es válido.`);
    const { entry, error } = F.normalizeEntry(clean);
    if (error) return C.bad(`Apunte ${i + 1}: "${error}" no es válido.`);
    list.push(entry);
  }
  const type = list[0].type;
  if (list.some(e => e.type !== type)) return C.bad('Envía los gastos y los ingresos en llamadas separadas.');
  const sameType = () => F.allEntries(license.id).filter(e => e.type === type);
  // S23: el documento de cada apunte. Que falte se dice antes de preguntar al dueño, no después.
  const files = Docs.requested(license, livemode, raw);
  const lost = files.findIndex((f, i) => f && !f.up && !(livemode && Docs.holds(license, twinOf(license, list[i], sameType)?.id, f.id)));
  if (lost >= 0 && !ctx.replay && !Ctl.asked(ctx, 'add_ledger_entries', raw)) return { status: 404, body: { ...Docs.fileNotFound.body, index: lost } };
  const documents = files.flatMap((f, i) => (f?.up ? [list.length > 1 ? `${f.up.name} (${list[i].party_name || list[i].party_nif})` : f.up.name] : []));
  const amount = r2(list.reduce((s, e) => s + Math.abs(e.total), 0));
  const summary = { type, count: list.length, total: amount, items: list.slice(0, 20).map(e => `${e.type === 'expense' ? '−' : '+'}${e.total} € · ${e.party_name || e.party_nif} · ${e.invoice_date}`), ...(documents.length ? { documents } : {}) };
  return Ctl.guarded({ ...ctx, tool: 'add_ledger_entries', area: type === 'expense' ? 'expenses' : 'invoices', amount, payload: raw, summary }, () => {
    const sig = (e) => `${e.party_nif || (e.party_name || '').toLowerCase()}|${e.invoice_number}|${e.invoice_number ? '' : `${e.invoice_date}|${e.total}`}`;
    const all = livemode ? sameType() : [];
    const seen = new Set(), fresh = [], duplicates = [], from = []; // from: qué apunte de la petición es cada uno de los nuevos
    for (const [index, e] of list.entries()) {
      const twin = livemode && twinOf(license, e, () => all);
      if (twin || seen.has(sig(e))) { duplicates.push({ index, ledger_entry_id: twin?.id ?? null }); continue; }
      seen.add(sig(e)); fresh.push(e); from.push(index);
    }
    let ids = [], attached = from.map(i => !!files[i]?.up);
    if (livemode && fresh.length) {
      const docs = Docs.forEntries(license, from.map(i => files[i]?.up));
      try {
        require('../events').together(() => getDB().transaction(() => {
          ids = F.insertEntries(license.id, fresh);
          A.markEntries(license.id, apiKey.id, agentName(apiKey), fresh.map((e, i) => ({ id: ids[i], summary: `${e.type === 'expense' ? '−' : '+'}${e.total} € · ${e.party_name || e.party_nif} · ${e.invoice_date}` })));
          attached = docs.save(ids);
        })());
      } catch (e) { docs.undo(); throw e; }
      require('../webhooks').emit(license.id, 'agent.entry_added', { agent: agentName(apiKey), ledger_entry_ids: ids, type, total: r2(fresh.reduce((s, e) => s + e.total, 0)) });
    }
    // Gastos de un trimestre ya cerrado sin trimestre elegido: se avisa (se pueden desgravar en el actual).
    // Los duplicados no se guardan: no se avisa de ellos.
    const skipped = new Set(duplicates.map(d => d.index));
    const late_vat = list.map((e, index) => ({ index, suggested_vat_period: e.type === 'expense' && !e.vat_period && !skipped.has(index) ? lateVatPeriod(e.invoice_date) : null })).filter(x => x.suggested_vat_period);
    const withFile = (index) => (from.includes(index) ? attached[from.indexOf(index)] : Docs.holds(license, duplicates.find(d => d.index === index).ledger_entry_id, files[index].id));
    return { status: 200, body: { added: fresh.length, ledger_entry_ids: ids, duplicates, needs_review: fresh.filter(e => e.needs_review).length, late_vat,
      ...(files.some(Boolean) ? { documents: files.flatMap((f, index) => (f ? [{ index, attached: withFile(index) }] : [])) } : {}), saved: !!livemode } };
  });
}

async function undoEntry(ctx) {
  const { license, apiKey, livemode, body = {} } = ctx;
  const id = Number(body.ledger_entry_id);
  const row = livemode && Number.isInteger(id) ? A.getAgentEntry(license.id, id) : null;
  if (!row || row.undone_at || row.key_id !== apiKey.id) return { status: 404, body: { error: 'agent_entry_not_found', message: 'Ese apunte no lo añadió este agente o ya se deshizo.' } };
  return Ctl.guarded({ ...ctx, tool: 'undo_agent_entry', area: 'other', payload: { id }, summary: { ledger_entry_id: id } }, () => undo(license, id));
}

function undo(license, id) {
  const r = F.deleteEntry(license.id, id);
  if (r && r.error) return { status: 409, body: { error: r.error } };
  // r === false: el dueño ya lo había borrado a mano; queda como deshecho.
  A.markUndone(license.id, id);
  return { status: 200, body: { undone: true, ledger_entry_id: id } };
}

async function markPaid(ctx) {
  const { license, livemode, body = {} } = ctx;
  const d = C.load(license, livemode);
  const e = d.entries.find(x => x.id === Number(body.ledger_entry_id));
  if (!e) return { status: 404, body: { error: 'ledger_entry_not_found' } };
  const paid_at = body.paid_at ?? d.ref;
  if (!realDate(paid_at) || paid_at > d.ref || paid_at < e.invoice_date) return C.bad('"paid_at" debe ser una fecha real entre la de la factura y hoy.');
  if (e.paid) return { status: 409, body: { error: 'already_paid' } };
  return Ctl.guarded({ ...ctx, tool: 'mark_entry_paid', area: e.type === 'income' ? 'collections' : 'expenses', amount: e.total, payload: { id: e.id, paid_at: body.paid_at ?? null }, // sin fecha: la del día en que se ejecute
   
    summary: { party: e.party_name || e.party_nif, invoice_number: e.invoice_number, total: e.total, paid_at } }, () => {
    if (livemode) {
      const r = require('../invoicing').updateLedgerEntry({ license, id: e.id, patch: { paid: true, paid_at } });
      if (!r || r.error) return { status: 409, body: { error: r?.error || 'ledger_entry_not_found' } };
    }
    return { status: 200, body: { ledger_entry_id: e.id, paid: true, paid_at, saved: !!livemode } };
  });
}

async function setBalance(ctx) {
  const { license, livemode, body = {} } = ctx;
  const b = body.balance;
  if (typeof b !== 'number' || !Number.isFinite(b) || Math.abs(b) > 1e9) return C.bad('"balance" debe ser un número (euros).');
  const balance = r2(b);
  return Ctl.guarded({ ...ctx, tool: 'set_cash_balance', area: 'other', alwaysAsk: true, amount: balance, payload: { balance }, summary: { balance } }, () => {
    const date = F.todayIso();
    if (livemode) upsertCompanyProfile(license.id, { cash_balance: balance, cash_balance_date: date });
    return { status: 200, body: { balance, date, saved: !!livemode } };
  });
}

async function importMovements(ctx) {
  const { license, apiKey, livemode, body = {} } = ctx;
  const raw = body.movements, { cleanConcept, maskIban, withFingerprints } = require('../bank');
  if (!Array.isArray(raw) || !raw.length || raw.length > 200) return C.bad('"movements" debe ser una lista de 1 a 200 movimientos.');
  const d = C.load(license, livemode);
  const rows = [];
  for (const [i, m] of raw.entries()) {
    if (!obj(m) || !realDate(m.date) || m.date > addDays(d.ref, 1) || typeof m.amount !== 'number' || !Number.isFinite(m.amount) || !m.amount || Math.abs(m.amount) > 1e8
      || (m.concept !== undefined && typeof m.concept !== 'string') || (m.id !== undefined && typeof m.id !== 'string')) return C.bad(`Movimiento ${i + 1}: "date" (YYYY-MM-DD), "amount" (no 0) o "concept" no es válido.`);
    const concept = cleanConcept(m.concept), amount = r2(m.amount); // S24: el IBAN, tapado como en la web
    rows.push({ date: m.date, amount, concept, ref: m.id });
  }
  const list = withFingerprints(rows); // la misma huella que el extracto subido en la web
  const clean = raw.map(m => (typeof m.concept === 'string' ? { ...m, concept: maskIban(m.concept) } : m)); // si hay que pedir permiso, tampoco se guarda entero ahí
  return Ctl.guarded({ ...ctx, body: { ...body, movements: clean }, tool: 'import_bank_movements', area: 'other', payload: clean, summary: { count: list.length } }, () => {
    const pend = receivables(d.entries, d.ref).pending.map(p => ({ id: p.id, total: p.total, date: p.invoice_date, party: p.party_name, number: p.invoice_number }));
    const owed = d.entries.filter(e => e.type === 'expense' && !e.paid).map(e => ({ id: e.id, total: e.total, date: e.invoice_date, party: e.party_name, number: e.invoice_number }));
    let added = 0;
    const matches = [];
    getDB().transaction(() => {
      for (const m of list) {
        if (livemode) { if (!A.insertMovement(license.id, apiKey.id, m)) continue; }
        added++;
        const c = (m.amount > 0 ? pend : owed).filter(p => Math.abs(p.total - Math.abs(m.amount)) < 0.01 && p.date <= m.date);
        if (c.length) matches.push({ date: m.date, amount: m.amount, concept: m.concept, sure: c.length === 1, candidates: c.slice(0, 5).map(p => ({ ledger_entry_id: p.id, party: p.party, invoice_number: p.number })) });
      }
    })();
    return { status: 200, body: { added, already_known: list.length - added, matches, note: 'Solo son propuestas (mismo importe). Para marcar una como pagada usa mark_entry_paid.', saved: !!livemode } };
  });
}

/* ── Tareas ── */
function tasks({ license, livemode }) {
  const d = C.load(license, livemode);
  const out = [];
  for (const p of receivables(d.entries, d.ref).pending.filter(x => x.is_overdue).slice(0, 10)) out.push({ id: `claim:${p.id}`, kind: 'claim_payment', priority: p.days_overdue > 30 ? 1 : 2, text: `Reclamar ${p.total} € a ${p.party_name || p.party_nif}`, ledger_entry_id: p.id, days_overdue: p.days_overdue });
  for (const x of upcoming(d.profile.legal_form || undefined, d.ref, 3)) if (x.days_left <= 20) out.push({ id: `tax:${x.key}`, kind: 'tax_deadline', priority: x.days_left <= 7 ? 1 : 2, text: `Presentar ${x.models.join(', ')}`, due_date: x.date });
  for (const t of C.openTaxes(d)) if (t.missing > 0) out.push({ id: `reserve:${t.quarter}`, kind: 'reserve_tax', priority: 2, text: `Apartar ${t.missing} € para impuestos (${t.quarter})`, due_date: t.due_date });
  const lk = leaks(d.entries, d.ref, { dismissed: d.dismissed });
  for (const x of lk.duplicates.filter(y => y.this_month).slice(0, 5)) out.push({ id: `duplicate:${x.id}`, kind: 'review_leak', priority: 2, text: `Posible cargo repetido de ${x.party_name}: ${x.total} €`, ledger_entry_id: x.id });
  for (const x of lk.increases.filter(y => y.this_month).slice(0, 5)) out.push({ id: `increase:${x.party_key}`, kind: 'review_leak', priority: 3, text: `${x.party_name} ha subido un ${x.pct} %` });
  if (livemode) for (const a of listActions(license.id, { limit: 50 }).filter(x => !x.done).slice(0, 20)) out.push({ id: `action:${a.id}`, kind: 'action_plan', priority: 3, text: a.title, detail: a.detail, can_complete: true });
  if (d.profile.cash_balance == null) out.push({ id: 'balance', kind: 'needs_balance', priority: 1, text: 'Actualizar el saldo de caja' });
  return { status: 200, body: { tasks: out.sort((a, b) => a.priority - b.priority), note: 'Solo se marcan como hechas las del plan de acción (action:…); las demás desaparecen cuando se resuelven.' } };
}

async function completeTask(ctx) {
  const { license, livemode, body = {} } = ctx;
  const m = /^action:(\d+)$/.exec(String(body.task_id ?? ''));
  if (!m) return C.bad('"task_id" debe ser una tarea del plan de acción (action:…).');
  return Ctl.guarded({ ...ctx, tool: 'complete_task', area: 'other', payload: { id: m[1] }, summary: { task_id: m[0] } }, () =>
    (livemode && setActionDone(license.id, Number(m[1]), true) ? { status: 200, body: { task_id: m[0], done: true } } : { status: 404, body: { error: 'task_not_found' } }));
}

module.exports = { addEntries, undoEntry, undo, markPaid, setBalance, importMovements, tasks, completeTask };
