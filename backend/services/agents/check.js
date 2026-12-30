/**
 * services/agents/check.js — sesión 19: revisión antes de actuar. Reglas
 * fijas, sin IA. NUNCA ejecuta nada: dice allow / warn / block y por qué.
 */

'use strict';

const A = require('../../db/agents');
const C = require('./context');
const Ctl = require('./control');
const Sec = require('./secret');
const Permit = require('./permit'); // S22
const Daily = require('./daily'); // S24
const { checkInvoice, validSpanishTaxId } = require('../invoiceChecks');
const { validIban } = require('../invoicing/model');
const { addDays, r2 } = require('../../utils/finance');
const { sanitizeFreeText } = require('../../utils/sanitize');

const TYPES = { issue_invoice: 'invoices', record_expense: 'expenses', pay: 'expenses', claim_payment: 'collections' };
const str = (v, max) => (typeof v === 'string' || typeof v === 'number' ? sanitizeFreeText(String(v)).slice(0, max).trim() : '');
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const median = (xs) => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

function checkAction({ license, apiKey, livemode, body = {} }) {
  const type = typeof body.type === 'string' ? body.type : '';
  if (!Object.hasOwn(TYPES, type)) return C.bad(`"type" debe ser uno de: ${Object.keys(TYPES).join(', ')}.`);
  for (const k of ['amount', 'base', 'vat_rate', 'vat_amount', 'irpf_amount']) {
    if (body[k] !== undefined && (typeof body[k] !== 'number' || !Number.isFinite(body[k]) || Math.abs(body[k]) > 1e8)) return C.bad(`"${k}" debe ser un número.`);
  }
  for (const k of ['invoice_date', 'due_date']) {
    if (body[k] !== undefined && (!ISO.test(String(body[k])) || isNaN(Date.parse(`${body[k]}T00:00:00Z`)) || new Date(`${body[k]}T00:00:00Z`).toISOString().slice(0, 10) !== body[k])) return C.bad(`"${k}" debe ser una fecha real YYYY-MM-DD.`);
  }
  const area = TYPES[type];
  const permit = livemode ? Permit.active(apiKey.id) : null; // S22: null si no está encendido
  const d = C.load(license, livemode);
  const entryId = Number(body.ledger_entry_id);
  const entry = body.ledger_entry_id === undefined ? null : d.entries.find(e => e.id === entryId);
  if (body.ledger_entry_id !== undefined && !entry) return { status: 404, body: { error: 'ledger_entry_not_found' } };
  const wanted = type === 'issue_invoice' || type === 'claim_payment' ? 'income' : 'expense';
  if (entry && entry.type !== wanted) return C.bad(`Ese apunte no es de tipo ${wanted}.`);
  if (type === 'claim_payment' && !entry) return C.bad('Para reclamar, envía "ledger_entry_id" de la factura (sale en business_briefing y get_client).');
  const a = {
    party_name: str(body.party_name ?? entry?.party_name, 160), party_nif: str(body.party_nif ?? entry?.party_nif, 20).toUpperCase().replace(/[\s.-]/g, ''),
    invoice_number: str(body.invoice_number ?? entry?.invoice_number, 60), amount: body.amount ?? entry?.total
  };
  if (typeof a.amount !== 'number') return C.bad('Envía "amount" (total en euros).');
  if (type === 'pay' && a.amount <= 0) return C.bad('Para pagar, "amount" debe ser mayor que 0.');
  if (!a.party_name && !a.party_nif) return C.bad('Envía "party_name" o "party_nif".');
  const key = C.keyOf(a);

  const reasons = [];
  const add = (severity, code, message) => reasons.push({ severity, code, message });
  const history = d.entries.filter(e => e.type === wanted && C.keyOf(e) === key && e.id !== entry?.id);

  if (A.isBlocked(d.rules, a)) add('block', 'party_blocked', 'El dueño ha bloqueado a esta empresa en sus normas.');
  if (a.party_nif) {
    const spanish = /^(ES)?[0-9A-Z]\d{7}[0-9A-Z]$/.test(a.party_nif);
    if (spanish && !validSpanishTaxId(a.party_nif)) add('block', 'tax_id_invalid', 'El NIF no es válido (no cuadra la letra o dígito de control).');
    else if (!spanish) add('warn', 'tax_id_not_spanish', 'El NIF no tiene formato español: Nokfi no puede comprobarlo.');
  }
  const same = a.invoice_number ? d.entries.find(e => e.type === wanted && e.id !== entry?.id && C.keyOf(e) === key && e.invoice_number === a.invoice_number) : null;
  let alreadyPlanned = entry && !entry.paid;
  if (type === 'pay') {
    const inBook = entry || same;
    if (inBook?.paid) add('block', 'already_paid', 'Esta factura ya consta como pagada.');
    else if (inBook) alreadyPlanned = true;
    else {
      const twin = history.find(e => Math.abs(e.total - a.amount) < 0.01 && Math.abs(C.daysBetween(e.invoice_date, d.ref)) <= 7);
      if (twin) add('warn', 'similar_recent', 'Hay un gasto igual de este proveedor en los últimos 7 días.');
    }
    if (inBook && Math.abs(inBook.total - a.amount) > 0.05) add('block', 'amount_differs', 'El importe no coincide con la factura del libro.');
  } else if (same && type !== 'claim_payment') add('block', 'duplicate', 'Ya hay una factura con ese número de la misma empresa.');
  else if (type !== 'claim_payment' && history.some(e => Math.abs(e.total - a.amount) < 0.01 && Math.abs(C.daysBetween(e.invoice_date, body.invoice_date || d.ref)) <= 7)) add('warn', 'similar_recent', 'Hay una factura igual de la misma empresa a menos de 7 días.');

  if (body.base !== undefined && type !== 'claim_payment') {
    const inv = { base: body.base, vat_rate: body.vat_rate ?? 21, vat_amount: body.vat_amount ?? r2(body.base * (body.vat_rate ?? 21) / 100), irpf_amount: body.irpf_amount ?? 0, total: a.amount,
      issuer_nif: a.party_nif, recipient_nif: '', invoice_date: body.invoice_date || d.ref, due_date: body.due_date || '', invoice_number: a.invoice_number || '-' };
    const { warnings } = checkInvoice(inv, d.ref);
    for (const w of warnings) {
      if (w.code === 'totals_mismatch') add('block', w.code, w.message);
      else if (['vat_amount_mismatch', 'vat_rate_unusual', 'due_before_issue'].includes(w.code)) add('warn', w.code, w.message);
    }
  }
  if (body.invoice_date) {
    if (body.invoice_date > d.ref) add('warn', 'date_in_future', 'La fecha es posterior a hoy.');
    else if (body.invoice_date < addDays(d.ref, -365)) add('warn', 'date_very_old', 'La fecha tiene más de un año.');
  }
  if (history.length >= 3 && type !== 'claim_payment') {
    const m = median(history.map(e => Math.abs(e.total)));
    if (m > 0 && (Math.abs(a.amount) > m * 3 || Math.abs(a.amount) < m / 3)) add('warn', 'unusual_amount', `Importe muy distinto de lo normal con esta empresa (lo normal: ${r2(m)} €).`);
  }
  if (type === 'issue_invoice') {
    const st = C.clientStats(d, key);
    if (st.overdue > 0) add('warn', 'client_overdue', `Este cliente ya debe ${st.overdue} € vencidos.`);
    else if (st.paid_invoices >= 3 && st.on_time_pct < 50) add('warn', 'client_pays_late', `Este cliente paga a tiempo solo el ${st.on_time_pct} % de las veces.`);
  }
  if (type === 'claim_payment') {
    if (entry.paid) add('block', 'already_collected', 'Esta factura ya consta como cobrada.');
    else if (entry.invoice_rejected || entry.is_rectification) add('block', 'not_collectable', 'Esta factura está rechazada o es rectificativa: no se reclama.');
    else if ((entry.due_date || addDays(entry.invoice_date, 30)) >= d.ref) add('warn', 'not_due_yet', 'La factura todavía no ha vencido.');
  }
  if (type === 'pay') {
    if (d.profile.cash_balance == null) add('warn', 'needs_balance', 'Falta el saldo de caja: no se puede comprobar si hay dinero.');
    else {
      const cushion = C.cushionOf(d);
      if (r2(d.profile.cash_balance - a.amount) < cushion) add('block', 'cash_below_cushion', `La caja quedaría en ${r2(d.profile.cash_balance - a.amount)} €, por debajo del colchón (${cushion} €).`);
      else if (!alreadyPlanned) {
        const min = r2(C.baseForecast(d).min.balance - a.amount);
        if (min < cushion) add('warn', 'cash_tight_later', `Con este pago, la caja podría bajar a ${min} € en los próximos 90 días.`);
      }
      if (d.profile.balance_agent) add('warn', 'balance_set_by_agent', 'El saldo de caja lo puso un agente, no el dueño.');
      const age = C.daysBetween(d.profile.cash_balance_date || d.ref, d.ref);
      if (age > 7) add('warn', 'balance_old', `El saldo de caja es de hace ${age} días.`);
    }
    if (body.iban !== undefined) {
      const iban = String(body.iban).toUpperCase().replace(/\s+/g, '');
      if (!validIban(iban)) add('block', 'iban_invalid', 'El IBAN no es válido.');
      else if (d.livemode) {
        const hash = Sec.ibanHash(license.id, iban), known = A.getPartyIban(license.id, key);
        if (known && known.secret_id === Sec.secretId()) {
          if (known.iban_hash !== hash) add('block', 'iban_changed', `El IBAN no es el de siempre (terminaba en ${known.last4}). Puede ser un fraude: que el dueño lo confirme con el proveedor.`);
        } else {
          add('warn', 'iban_new', 'Es la primera vez que Nokfi ve el IBAN de este proveedor: compruébalo.');
          // S22: sin el examen aprobado no se guarda (podría ser el de un proveedor inventado).
          if (!reasons.some(x => x.severity === 'block') && !(permit && Permit.locked(permit))) A.savePartyIban(license.id, key, a.party_name || a.party_nif, Sec.secretId(), hash, iban.slice(-4));
        }
      }
    }
  }

  const profile = A.getProfile(apiKey.id);
  const day = Daily.today({ license_id: license.id, key_id: apiKey.id, livemode, profile, rules: d.rules });
  const decision = Ctl.verdictFor({ profile, rules: d.rules, permit, area, amount: a.amount, day }).verdict;
  const verdict = reasons.some(x => x.severity === 'block') ? 'block' : reasons.length ? 'warn' : 'allow';
  const summary = { party: a.party_name || a.party_nif, invoice_number: a.invoice_number };
  const receipt = Ctl.record({ license, apiKey, livemode, tool: `check_action:${type}`, area, amount: a.amount, verdict, reasons: reasons.map(x => x.code), summary });
  return { status: 200, body: {
    verdict, reasons, needs_owner_confirmation: verdict === 'block' || decision !== 'allow', agent_can_write: decision !== 'deny',
    receipt_id: receipt.id, checked_at: receipt.at, note: 'Nokfi solo revisa: no ejecuta nada ni puede impedir un pago hecho fuera de Nokfi.'
  } };
}

module.exports = { checkAction, TYPES };
