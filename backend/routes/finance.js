/**
 * routes/finance.js — núcleo de valor (sesión 4): V1 libro, V2 impuestos,
 * V4 cobros, V5 fugas, V3 previsión de caja, C4 calendario fiscal y el
 * resumen del panel de inicio.
 *
 *   GET    /api/ledger?from&to&type        libro (V1)
 *   POST   /api/ledger  { entries, force } alta en bloque (409 si hay duplicadas y !force)
 *   PATCH  /api/ledger/:id                 editar (la IA se equivoca: el usuario corrige)
 *   DELETE /api/ledger/:id
 *   GET    /api/finance/taxes?year&quarter 303 + 130 estimados (V2)
 *   PUT    /api/finance/reserve            { year, quarter, amount } lo apartado
 *   GET    /api/finance/receivables        cobros pendientes (V4)
 *   POST   /api/finance/collection-email   { entry_id, tone, lang } borrador de reclamación (IA gratuita)
 *   GET    /api/finance/leaks              fugas (V5)
 *   POST   /api/finance/leaks/dismiss      { party_key, party_name } "No es una fuga"
 *   DELETE /api/finance/leaks/dismiss      { party_key } deshacer el descarte
 *   GET    /api/finance/forecast?days&hire&delay&extra   previsión (V3)
 *   PUT    /api/finance/tax-paid           { year, quarter, paid, deduct } S24: «ya lo he pagado» (y deshacerlo)
 *   GET    /api/finance/calendar?year      plazos fiscales (C4)
 *   GET    /api/dashboard                  resumen para /app/home
 *
 * Todo scopeado por req.license.id (requireLicense).
 */

'use strict';

const express = require('express');
const { requireLicense } = require('../middleware/requireLicense');
const { deferrable } = require('../services/deferred');
const { getCompanyProfile, getLatestAnalysisOfKind, audit, countAiAnalysesToday } = require('../db/database');
const { creditBalance } = require('../db/credits');
const F = require('../db/finance');
const { sentStages, lastSentDays, noteClaim } = require('../services/collections');
const { taxSummary, taxKey, receivables, leaks, forecast, quarterOf, formatEur, lateVatPeriod } = require('../utils/finance');
const { deadlinesFor, upcoming, iso } = require('../utils/fiscalCalendar');
const { listActions, actionStats } = require('../db/actions');
const { freeText, allowMessage } = require('../services/ai/chat');
const { langDirective, profileContext } = require('../services/ai/prompts');
const benchmark = require('../utils/benchmark');

const ledger = express.Router();
const finance = express.Router();
const dashboard = express.Router();
const LEDGER_MAX = 5000; // apuntes que caben en la pantalla del Libro

/* ── V1: libro ── */
ledger.get('/', requireLicense, (req, res) => {
  const entries = F.listLedger(req.license.id, req.query, LEDGER_MAX + 1), truncated = entries.length > LEDGER_MAX; // S24: si no caben todos, se dice
  if (truncated) entries.pop();
  // S15b T4: has_any = el libro tiene apuntes aunque este periodo no tenga ninguno.
  // S20: IVA de gastos de otras fechas que se desgravan en este periodo (solo con from y to).
  res.json({ entries, truncated, has_any: entries.length > 0 || F.hasEntries(req.license.id), vat_moved_in: F.vatMovedIn(req.license.id, req.query.from, req.query.to) });
});

ledger.post('/', requireLicense, (req, res) => {
  const raw = Array.isArray(req.body?.entries) ? req.body.entries.slice(0, 500) : [];
  if (!raw.length) return res.status(400).json({ error: 'invalid_input', message: 'No hay apuntes que guardar.' });
  const entries = [];
  for (const [i, r] of raw.entries()) {
    const { entry, error } = normalizeOrError(r);
    if (error) return res.status(400).json({ error: 'invalid_input', field: error, index: i, message: `Apunte ${i + 1}: dato no válido (${error}).` });
    entries.push(entry);
  }
  // Duplicadas: mismo NIF (o nombre) + nº de factura + tipo, ya en el libro o repetidas en el lote.
  const seen = new Set();
  const duplicates = [];
  entries.forEach((e, i) => {
    const key = `${e.type}|${e.party_nif || e.party_name.toLowerCase()}|${e.invoice_number}`;
    if ((e.invoice_number && seen.has(key)) || F.findDuplicate(req.license.id, e)) duplicates.push(i);
    if (e.invoice_number) seen.add(key);
  });
  if (duplicates.length && !req.body?.force) {
    return res.status(409).json({ error: 'duplicates', duplicates, message: 'Algunas facturas ya están en el libro.' });
  }
  const ids = F.insertEntries(req.license.id, entries);
  audit('LEDGER_ENTRIES_CREATED', { license_id: req.license.id, ip: req.ip, detail: `n=${ids.length}` });
  // Gastos de un trimestre ya cerrado sin trimestre elegido: el IVA se puede desgravar en el actual.
  const late_vat = entries.map((e, index) => ({ index, suggested_vat_period: e.type === 'expense' && !e.vat_period ? lateVatPeriod(e.invoice_date) : null })).filter(x => x.suggested_vat_period);
  res.status(201).json({ ids, late_vat });
});

function normalizeOrError(r) {
  return F.normalizeEntry(r && typeof r === 'object' ? r : {});
}

ledger.patch('/:id', requireLicense, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'invalid_id' });
  const out = require('../services/invoicing').updateLedgerEntry({ license: req.license, id, patch: req.body || {} });
  if (!out) return res.status(404).json({ error: 'not_found', message: 'Apunte no encontrado.' });
  if (out.error === 'invoice_locked') return res.status(409).json({ error: 'invoice_locked', message: 'Este apunte es de una factura emitida en Nokfi: para cambiarlo, rectifica la factura.' });
  if (out.error) return res.status(400).json({ error: 'invalid_input', field: out.error });
  res.json({ entry: out });
});

ledger.delete('/:id', requireLicense, (req, res) => {
  const id = Number(req.params.id);
  const out = Number.isInteger(id) ? F.deleteEntry(req.license.id, id) : false;
  if (out?.error) return res.status(409).json({ error: 'invoice_locked', message: 'Este apunte es de una factura emitida en Nokfi: para quitarlo, anula la factura.' });
  if (!out) return res.status(404).json({ error: 'not_found' });
  res.json({ success: true });
});

/* ── V2: impuestos ── */
function currentQuarter() { return quarterOf(iso(new Date())); }

finance.get('/taxes', requireLicense, (req, res) => {
  const cq = currentQuarter();
  const year = Number(req.query.year) || cq.year;
  const quarter = Math.min(Math.max(Number(req.query.quarter) || cq.quarter, 1), 4);
  const profile = getCompanyProfile(req.license.id) || {};
  const entries = F.allEntries(req.license.id);
  res.json({
    legal_form: profile.legal_form || '',
    summary: taxSummary(entries, { year, quarter, legalForm: profile.legal_form, reserve: F.getReserve(req.license.id, year, quarter) }),
    paid: F.paidTaxesSet(req.license.id).has(taxKey({ year, quarter })) // S24
  });
});

finance.put('/reserve', requireLicense, (req, res) => {
  const year = Number(req.body?.year), quarter = Number(req.body?.quarter), amount = Number(req.body?.amount);
  if (!Number.isInteger(year) || quarter < 1 || quarter > 4 || !Number.isFinite(amount) || amount < 0) {
    return res.status(400).json({ error: 'invalid_input' });
  }
  res.json({ reserved: F.setReserve(req.license.id, year, quarter, amount) });
});

/* ── V4: cobros ── */
finance.get('/receivables', requireLicense, (req, res) => {
  const out = receivables(F.allEntries(req.license.id));
  // Recordatorios automáticos ya enviados (etapa 1-3) por factura.
  const sent = sentStages(req.license.id), last = lastSentDays(req.license.id);
  for (const p of out.pending) { p.auto_stage = sent[p.id] || 0; p.last_claim = last[p.id] || null; }
  out.automation = require('../db/automations').isOn(req.license.id, 'collect'); // S21: la lleva la automatización
  res.json(out);
});

/** S24: «sí, lo he enviado». Queda apuntado donde lo mira la reclamación automática, para que no escriba otra vez al mismo cliente. */
finance.post('/receivables/:id/claimed', requireLicense, (req, res) => {
  const entry = F.getEntry(req.license.id, Number(req.params.id));
  if (!entry || entry.type !== 'income') return res.status(404).json({ error: 'not_found' });
  if (entry.paid) return res.status(409).json({ error: 'already_paid' });
  noteClaim(req.license.id, entry);
  res.json({ success: true });
});

const TONES = {
  friendly: 'recordatorio amable y cercano, dando por hecho que es un olvido',
  firm: 'recordatorio firme pero educado, pidiendo una fecha concreta de pago',
  formal: 'aviso formal: menciona que, de no recibir el pago en 7 días, se valorarán otras medidas (sin amenazas concretas ni lenguaje legal inventado)'
};

/** S15b T4: la IA sabe si es el primer aviso (amable, sin dar a entender que ya se reclamó). */
function previousNotice(sent, last) {
  return sent > 0
    ? `Ya se le ${sent === 1 ? 'ha' : 'han'} enviado ${sent} recordatorio${sent === 1 ? '' : 's'} por esta factura.`
    : last ? 'Ya se le ha reclamado antes por esta factura.'
    : 'Es el primer aviso que recibe el cliente por esta factura: no digas ni des a entender que ya se le ha reclamado antes.';
}

finance.post('/collection-email', requireLicense, deferrable(async (req, res) => {
  const entry = F.getEntry(req.license.id, Number(req.body?.entry_id));
  if (!entry || entry.type !== 'income') return res.status(404).json({ error: 'not_found' });
  if (!allowMessage(req.license.id)) return res.status(429).json({ error: 'chat_rate_limited' });
  const tone = TONES[req.body?.tone] ? req.body.tone : 'friendly';
  const profile = getCompanyProfile(req.license.id) || {};
  const pend = receivables([entry]).pending[0];
  const days = pend ? pend.days_overdue : 0;
  const system = [
    'Redactas emails de reclamación de facturas impagadas para autónomos y pymes. Solo el email, nada más.',
    'Formato EXACTO: primera línea "ASUNTO: <asunto>", una línea en blanco y después el cuerpo en texto plano (sin Markdown). Firma con el nombre de la empresa del remitente.',
    profileContext(profile),
    langDirective(req.body?.lang)
  ].join('\n\n');
  const prompt = `Tono: ${TONES[tone]}.
Cliente: ${entry.party_name || 'cliente'}.
Factura nº ${entry.invoice_number || '(sin número)'} del ${entry.invoice_date}${pend ? `, con vencimiento el ${pend.effective_due_date}` : ''}.
Importe: ${formatEur(entry.total, req.body?.lang)}. ${days > 0 ? `Días desde el vencimiento: ${days}.` : 'Todavía no ha vencido: es un recordatorio previo al vencimiento.'}
Concepto: ${entry.concept || '—'}.
${previousNotice(sentStages(req.license.id)[entry.id] || 0, lastSentDays(req.license.id)[entry.id])}`;
  try {
    const { text, provider } = await freeText({ system, prompt, signal: req.aiSignal }); // S15b T4 (D4)
    // S15b D5: la línea del asunto puede no ser la primera (p. ej. «Aquí tienes el email:»
    // antes) o venir en negrita: se busca en cualquier línea y lo de antes se descarta.
    const m = text.match(/^[ \t>*_#-]*(?:ASUNTO|SUBJECT|OBJET|OGGETTO|BETREFF|TEMAT)[ \t*_]*:[ \t*_]*(.+?)[ \t*_]*$/im);
    const subject = m ? m[1].trim() : '';
    const body = m ? text.slice(m.index + m[0].length) : text;
    // provider: la web avisa cuando ha respondido la IA de respaldo ("local").
    res.json({ subject, body: body.trim(), tone, provider });
  } catch (e) {
    if (e.code === 'ai_cancelled') return res.status(499).json({ error: 'ai_cancelled' });
    if (e.code === 'chat_unavailable') return res.status(503).json({ error: 'chat_unavailable' });
    res.status(500).json({ error: 'internal_error' });
  }
}));

/* ── V5: fugas ── */
finance.get('/leaks', requireLicense, (req, res) => {
  const id = req.license.id;
  res.json({ ...leaks(F.allEntries(id), undefined, { dismissed: F.dismissedSet(id) }), dismissed: F.listDismissals(id) });
});

finance.post('/leaks/dismiss', requireLicense, (req, res) => {
  const key = typeof req.body?.party_key === 'string' ? req.body.party_key.trim() : '';
  if (!key || key.length > 180) return res.status(400).json({ error: 'invalid_input' });
  F.addDismissal(req.license.id, key, typeof req.body?.party_name === 'string' ? req.body.party_name : '');
  res.json({ success: true });
});

finance.delete('/leaks/dismiss', requireLicense, (req, res) => {
  const key = typeof req.body?.party_key === 'string' ? req.body.party_key.trim() : '';
  if (!key) return res.status(400).json({ error: 'invalid_input' });
  res.json({ success: F.removeDismissal(req.license.id, key) });
});

/* ── V3: previsión ── */
finance.get('/forecast', requireLicense, (req, res) => {
  const profile = getCompanyProfile(req.license.id) || {};
  if (profile.cash_balance == null) {
    return res.json({ needs_balance: true });
  }
  const entries = F.allEntries(req.license.id), open = payableTax(entries, profile.legal_form), paid = open && F.paidTaxesSet(req.license.id).has(taxKey(open));
  const out = forecast({
    entries,
    balance: profile.cash_balance,
    days: Number(req.query.days) || 90,
    threshold: profile.cash_alert_threshold || 0,
    legalForm: profile.legal_form,
    dismissed: F.dismissedSet(req.license.id), paidTaxes: F.paidTaxesSet(req.license.id),
    scenario: { hire_monthly: req.query.hire, payment_delay_days: req.query.delay, extra_monthly_income: req.query.extra }
  });
  res.json({ ...out, balance_date: profile.cash_balance_date, tax_to_pay: open ? { ...open, paid } : null });
});

/** El trimestre que se puede haber pagado ya: el anterior, mientras no venza su plazo. El de ahora aún no ha acabado. */
function payableTax(entries, legalForm) {
  const cq = currentQuarter(), q = cq.quarter === 1 ? { year: cq.year - 1, quarter: 4 } : { year: cq.year, quarter: cq.quarter - 1 };
  const t = taxSummary(entries, { ...q, legalForm });
  return t.due_date >= F.todayIso() && t.total_estimated > 0 ? { ...q, due_date: t.due_date, amount: t.total_estimated } : null;
}

/** S24: «ya lo he pagado». La previsión deja de restarlo; con `deduct`, sale del saldo guardado porque aún no lo contaba. */
finance.put('/tax-paid', requireLicense, (req, res) => {
  const { year, quarter, paid, deduct = false } = req.body || {}, id = req.license.id;
  if (!Number.isInteger(year) || ![1, 2, 3, 4].includes(quarter) || typeof paid !== 'boolean' || typeof deduct !== 'boolean') return res.status(400).json({ error: 'invalid_input' });
  if (paid) {
    const open = payableTax(F.allEntries(id), getCompanyProfile(id)?.legal_form);
    if (!open || open.year !== year || open.quarter !== quarter) return res.status(409).json({ error: 'not_payable' });
    F.markTaxPaid(id, open, deduct ? open.amount : 0);
  } else F.unmarkTaxPaid(id, { year, quarter });
  res.json({ success: true, cash_balance: getCompanyProfile(id)?.cash_balance ?? null });
});

/* ── V7: comparación con tu sector (INE) ── */
finance.get('/benchmark', requireLicense, (req, res) => {
  res.json(benchmark.compare(getCompanyProfile(req.license.id), F.allEntries(req.license.id)));
});

/* ── C4: calendario fiscal ── */
finance.get('/calendar', requireLicense, (req, res) => {
  const profile = getCompanyProfile(req.license.id) || {};
  const year = Number(req.query.year) || new Date().getUTCFullYear();
  res.json({
    legal_form: profile.legal_form || '',
    reminders: !!profile.fiscal_reminders,
    year,
    deadlines: deadlinesFor(year, profile.legal_form || undefined),
    upcoming: upcoming(profile.legal_form || undefined)
  });
});

/* ── Panel de inicio ── */
dashboard.get('/', requireLicense, (req, res) => {
  const id = req.license.id;
  const profile = getCompanyProfile(id) || {};
  const entries = F.allEntries(id);
  const cq = currentQuarter();
  const health = getLatestAnalysisOfKind(id, 'cuestionario');
  // Plan de Inicio: solo las pendientes del informe más reciente, en su orden (ya va por plazo).
  const open = listActions(id, { limit: 50 }).filter(a => !a.done);
  const openActions = open.filter(a => a.analysis_id === open[0]?.analysis_id).slice(0, 4);
  const out = {
    health: health?.meta?.health ? { ...health.meta.health, analysis_id: health.id, created_at: health.created_at } : null,
    actions: { ...actionStats(id), next: openActions },
    ledger_count: entries.length,
    approvals: require('../services/approvals').listPending(id), // S21: lo que espera el sí del dueño
    automations: require('../services/automations').summary(req.license), // S21
    // Cuota REAL gastada hoy (incluye lecturas de facturas y llamadas por API, que no van al historial).
    ai_used_today: countAiAnalysesToday(id),
    ai_pack_credits: creditBalance(id), // S15b (U1): saldo de paquetes de créditos
    next_deadline: upcoming(profile.legal_form || undefined, iso(new Date()), 1)[0] || null
  };
  if (entries.length) {
    const tax = taxSummary(entries, { ...cq, legalForm: profile.legal_form, reserve: F.getReserve(id, cq.year, cq.quarter) });
    const rec = receivables(entries);
    const dismissed = F.dismissedSet(id);
    const lk = leaks(entries, undefined, { dismissed });
    out.taxes = { year: tax.year, quarter: tax.quarter, due_date: tax.due_date, total_estimated: tax.total_estimated, reserved: tax.reserved, missing: tax.missing, vat_refund: tax.vat_refund };
    const top = rec.pending.find(p => p.is_overdue);
    out.receivables = {
      count: rec.pending.length, total: rec.total, overdue_total: rec.overdue_total, overdue_60: rec.overdue_60,
      top_overdue: top ? { party_name: top.party_name, total: top.total, days_overdue: top.days_overdue } : null
    };
    out.leaks = { detected_this_month: lk.detected_this_month, recurring_monthly_total: lk.recurring_monthly_total, alerts: lk.increases.length + lk.duplicates.length };
    if (profile.cash_balance != null) {
      const fc = forecast({ entries, balance: profile.cash_balance, days: 90, threshold: profile.cash_alert_threshold || 0, legalForm: profile.legal_form, dismissed, paidTaxes: F.paidTaxesSet(id) });
      out.forecast = { at30: fc.at30, at90: fc.at90, min: fc.min, first_below: fc.first_below, threshold: fc.threshold };
    }
  }
  res.json(out);
});

module.exports = { ledger, finance, dashboard };
