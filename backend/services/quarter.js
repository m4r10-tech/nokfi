/**
 * services/quarter.js — S21: el trimestre se cierra solo.
 * Qué falta (movimientos del banco sin factura, gastos sin NIF o número, documentos), pedir las
 * facturas a los proveedores e insistir, y el paquete para la gestoría: libro, facturas
 * emitidas en PDF y documentos guardados, en un enlace que caduca.
 */
'use strict';

const { getDB, getCompanyProfile, audit } = require('../db/database');
const B = require('../db/bank');
const DB = require('../db/quarter');
const F = require('../db/finance');
const D = require('../db/invoicing');
const Files = require('./files');
const Quota = require('./emailQuota');
const { classify, hasName } = require('./bank');
const { addDays } = require('../utils/finance');
const { deadlinesForYear } = require('../utils/fiscalCalendar');
const { sanitizeFreeText } = require('../utils/sanitize');

const LANGS = ['es', 'en', 'fr', 'de', 'it', 'pl'];
const MAX_SENDS = 3; // la petición y dos recordatorios
const GAP_DAYS = 7;
const LINK_DAYS = 90;
const bad = (field) => ({ status: 400, body: { error: 'invalid_input', field } });
const notFound = { status: 404, body: { error: 'not_found' } };
const sql = (d) => d.toISOString().slice(0, 19).replace('T', ' ');

/** '2026-Q4' → { id, year, n, from, to, deadline, label } o null. */
function parse(id) {
  const m = /^(20\d{2})-Q([1-4])$/.exec(String(id || ''));
  if (!m) return null;
  const year = Number(m[1]), n = Number(m[2]), pad = (x) => String(x).padStart(2, '0');
  const to = new Date(Date.UTC(year, n * 3, 0)).toISOString().slice(0, 10);
  return { id: m[0], year, n, from: `${year}-${pad(n * 3 - 2)}-01`, to, label: `${n}T ${year}`,
    deadline: deadlinesForYear(n === 4 ? year + 1 : year).find(d => d.period === `${n}T ${year}` && d.models.includes('303')).date };
}
const quarterOfDate = (iso) => `${iso.slice(0, 4)}-Q${Math.floor((Number(iso.slice(5, 7)) - 1) / 3) + 1}`;
const previous = (q) => parse(quarterOfDate(addDays(q.from, -1)));
/** El que toca cerrar: el anterior hasta que acaba su plazo; después, el actual. */
function current(today = F.todayIso()) {
  const now = parse(quarterOfDate(today)), prev = previous(now);
  return today <= prev.deadline ? prev : now;
}

const missingAll = (license_id) => classify(B.listMovements(license_id), F.allEntries(license_id), F.todayIso()).filter(m => m.group === 'missing');
const missingIn = (license_id, q) => missingAll(license_id).filter(m => m.date >= q.from && m.date <= q.to);

/** Apuntes del trimestre: por fecha o, si su IVA se pasó a él, también. */
const inQuarter = (e, q) => (e.invoice_date >= q.from && e.invoice_date <= q.to) || e.vat_period === q.id;

function bankCovers(license_id, q, today) {
  const r = getDB().prepare('SELECT MIN(date) a, MAX(date) b FROM bank_movements WHERE license_id = ?').get(license_id);
  const end = q.to < today ? q.to : today;
  return { from: r.a, to: r.b, covers: !!r.a && r.a <= addDays(q.from, 15) && r.b >= addDays(end, -15) };
}

/** Proveedor probable de un pago, por el nombre en el concepto y lo que ya hay en el libro. */
function guessSupplier(m, entries) {
  let name = '', email = '';
  for (const e of entries) if (e.type === 'expense' && e.party_name && hasName(m.concept, e.party_name)) { name = e.party_name; email = e.party_email || email; }
  return { name, email };
}

function overview(license, id) {
  const q = id ? parse(id) : current();
  if (!q) return null;
  const today = F.todayIso(), all = F.allEntries(license.id), entries = all.filter(e => inQuarter(e, q));
  const reqs = new Map(DB.listRequests(license.id).map(r => [r.movement_id, r])), docs = new Map(DB.listFiles(license.id).map(f => [f.ledger_entry_id, f]));
  const expenses = entries.filter(e => e.type === 'expense');
  const pub = (e) => ({ id: e.id, party_name: e.party_name || e.party_nif || '', invoice_number: e.invoice_number || '', invoice_date: e.invoice_date, total: e.total });
  const loose = require('../db/uploads').list(license.id), u = DB.usage(license.id), now = parse(quarterOfDate(today)), options = [now];
  while (options.length < 5) options.push(previous(options[options.length - 1]));
  return {
    quarter: q, today, closed: q.to < today, options: options.map(o => ({ id: o.id, label: o.label, n: o.n, year: o.year })),
    bank: bankCovers(license.id, q, today),
    missing: missingIn(license.id, q).map(m => { const r = reqs.get(m.id); return { id: m.id, date: m.date, amount: m.amount, concept: m.concept, guess: guessSupplier(m, all),
      request: r ? { id: r.id, email: r.email, party: r.party, sent_count: r.sent_count, last_sent_at: r.last_sent_at, insist: r.insist && r.sent_count < MAX_SENDS } : null }; }),
    // Sin NIF o sin número, el IVA de un gasto no se puede desgravar.
    incomplete: expenses.filter(e => e.vat_amount > 0 && (!e.party_nif || !e.invoice_number)).map(e => ({ ...pub(e), lacks: [!e.party_nif && 'nif', !e.invoice_number && 'number'].filter(Boolean) })),
    documents: expenses.map(e => { const f = docs.get(e.id); return { ...pub(e), file: f ? { name: f.name, bytes: f.bytes } : null }; }),
    counts: { income: entries.length - expenses.length, expenses: expenses.length, issued: D.listInvoices(license.id, { from: q.from, to: q.to, status: 'issued', limit: 1000 }).length },
    advisor: DB.getAdvisor(license.id), sends: DB.listSends(license.id, q.id).map(({ share_link_id: _s, ...s }) => s),
    storage: { files: u.files, loose: loose.length, loose_files: loose.map(f => ({ id: f.id, name: f.name, bytes: f.bytes, created_at: f.created_at })), bytes: u.bytes, max: Files.QUOTA_BYTES } // S23: loose, los subidos por la API y aún sin apunte
  };
}

/* ── Pedir la factura al proveedor ── */
const emailOk = (v) => typeof v === 'string' && v.length <= 200 && require('./invoicing/send').EMAIL.test(v);

async function mailSupplier(license, r, m) {
  const p = D.getBillingProfile(license.id), c = getCompanyProfile(license.id) || {};
  const from = { name: p.legal_name || c.company_name || '', tax_id: p.tax_id || c.tax_id || '', address: [p.address, [p.postal_code, p.city].filter(Boolean).join(' ')].filter(Boolean).join(', ') };
  const out = await require('../utils/supplierEmails').sendInvoiceRequest({ to: r.email, replyTo: p.email || license.email, lang: r.lang, party: r.party, from, date: m.date, amount: Math.abs(m.amount), message: r.message, stage: r.sent_count });
  return out?.skipped ? 'email_unavailable' : null;
}
/** Manda la petición número sent_count+1. → null o el código del error (y entonces no cuenta). */
async function sendRequest(license, id, now = new Date()) {
  const r = DB.getRequest(license.id, id), m = r && B.getMovement(license.id, r.movement_id);
  if (!m) return 'not_found';
  if (!Quota.allowSend(license.id)) return 'send_rate_limited';
  if (!DB.claimSend(license.id, id, r.sent_count, sql(now))) return 'already_done';
  let error;
  try { error = await mailSupplier(license, r, m); } catch (e) { console.error('[QUARTER] proveedor:', e.message); error = 'email_failed'; }
  if (error) DB.undoSend(license.id, id, r); else Quota.countSend(license.id);
  return error;
}
async function request({ license, body = {}, ip = null }) {
  const m = missingAll(license.id).find(x => x.id === Number(body.movement_id));
  if (!m) return notFound;
  const email = String(body.email || '').trim().toLowerCase();
  if (!emailOk(email)) return bad('email');
  const lang = LANGS.includes(body.lang) ? body.lang : 'es';
  const data = { movement_id: m.id, email, lang, party: sanitizeFreeText(String(body.party || '')).slice(0, 120).trim(), message: String(body.message || '').slice(0, 1000).trim(), insist: body.insist !== false };
  const cur = DB.requestFor(license.id, m.id);
  if (cur && cur.sent_count >= MAX_SENDS) return { status: 409, body: { error: 'too_many_requests_sent' } };
  if (cur) DB.updateRequest(license.id, cur.id, data);
  const id = cur ? cur.id : DB.createRequest(license.id, data).id;
  const error = await sendRequest(license, id);
  if (error) {
    if (!cur) DB.deleteRequest(license.id, id); // no ha salido: como si no se hubiera pedido
    return { status: error === 'send_rate_limited' ? 429 : error === 'email_unavailable' ? 503 : error === 'already_done' ? 409 : 502, body: { error } };
  }
  syncEngine(license.id);
  audit('INVOICE_REQUESTED', { license_id: license.id, ip, detail: `movimiento=${m.id}` });
  return { status: 200, body: { sent: true, to: email } };
}
function stop({ license, id }) {
  if (!DB.stopRequest(license.id, id)) return notFound;
  syncEngine(license.id);
  return { status: 200, body: { success: true } };
}
/** Como las facturas que se repiten: el motor se enciende solo mientras haya algo que insistir. */
function syncEngine(license_id) {
  const A = require('../db/automations'), on = DB.listRequests(license_id).some(r => r.insist && r.sent_count < MAX_SENDS);
  if (on !== A.isOn(license_id, 'ask_supplier')) A.save(license_id, 'ask_supplier', { enabled: on, mode: 'ask', max_amount: null, params: {} });
}

/* ── Paquete para la gestoría ── (en español: es documentación fiscal española) */
const cell = (v) => {
  if (typeof v === 'number') return v.toFixed(2).replace('.', ',');
  const s = String(v ?? '').replace(/[\r\n]+/g, ' ');
  const safe = /^[=+\-@\t]/.test(s) ? `'${s}` : s; // que Excel no lo tome por una fórmula
  return /[;"]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
const csv = (rows) => `\ufeff${rows.map(r => r.map(cell).join(';')).join('\r\n')}\r\n`;
const dmy = (s) => (s ? s.split('-').reverse().join('/') : '');
const HEAD = ['Fecha', 'Número', 'Nombre', 'NIF', 'Concepto', 'Base', 'IVA %', 'Cuota IVA', 'IRPF %', 'Retención', 'Total', 'Pagada', 'Fecha de pago', 'Trimestre del IVA', 'Documento'];

const MAX_PDFS = 1000; // más no da tiempo a hacerlas en una descarga: LEEME dice cuántas faltan
/** El ZIP del trimestre, por trozos: cada documento se lee, se manda y se suelta (S24). LEEME y los libros dicen cómo se llama
 *  cada documento, así que se escriben los últimos, aunque al abrirlo salgan los primeros. */
async function* packageParts(license, q, max = MAX_PDFS) {
  const S = require('./invoicing'), { renderInvoicePdf } = require('./invoicing/pdf'), zip = require('../utils/zip').zipWriter();
  const entries = F.allEntries(license.id).filter(e => inQuarter(e, q)), docs = new Map(DB.listFiles(license.id).map(f => [f.ledger_entry_id, f]));
  const used = new Set(), docName = new Map(); let lost = 0, count = 0;
  const unique = (dir, name) => { let n = `${dir}/${name}`, i = 2; const dot = name.lastIndexOf('.'); while (used.has(n.toLowerCase())) n = `${dir}/${name.slice(0, dot)} (${i++})${name.slice(dot)}`; used.add(n.toLowerCase()); return n; };
  const issued = D.listInvoices(license.id, { from: q.from, to: q.to, limit: 100000 }), good = issued.filter(i => i.status === 'issued'), extra = good.length - max;
  for (const row of good.slice(0, max)) {
    const inv = D.getInvoice(license.id, row.id), name = unique('facturas_emitidas', `${Files.cleanName(inv.number)}.pdf`);
    yield* zip.add({ name, data: await renderInvoicePdf(inv, await S.pdfOptions(license, inv)) }); count++;
    if (inv.ledger_entry_id) docName.set(inv.ledger_entry_id, name);
  }
  for (const e of entries) {
    const f = docs.get(e.id);
    if (!f) continue;
    const data = Files.read(license.id, f);
    if (!data) { lost++; continue; }
    const name = unique(e.type === 'expense' ? 'facturas_recibidas' : 'facturas_emitidas', `${[e.invoice_date, Files.cleanName(e.party_name).slice(0, 40), Files.cleanName(e.invoice_number).slice(0, 30)].filter(Boolean).join('_')}.${Files.EXT[f.mime]}`);
    yield* zip.add({ name, data }); count++; docName.set(e.id, name);
  }
  const rows = (type) => [HEAD, ...entries.filter(e => e.type === type).map(e => [dmy(e.invoice_date), e.invoice_number, e.party_name, e.party_nif, e.concept, e.base, e.vat_rate, e.vat_amount, e.irpf_rate, e.irpf_amount, e.total, e.paid ? 'Sí' : 'No', e.paid ? dmy(String(e.paid_at || '').slice(0, 10)) : '', (() => { const v = parse(e.vat_period || quarterOfDate(e.invoice_date)); return v ? v.label : ''; })(), docName.get(e.id) || ''])];
  const miss = missingIn(license.id, q), noDoc = entries.filter(e => e.type === 'expense' && !docName.has(e.id)), cancelled = issued.filter(i => i.status === 'cancelled');
  const c = getCompanyProfile(license.id) || {}, p = D.getBillingProfile(license.id), eur = (n) => `${cell(n)} €`;
  const text = [`${p.legal_name || c.company_name || ''} ${p.tax_id || c.tax_id || ''}`.trim(), `${q.label} (del ${dmy(q.from)} al ${dmy(q.to)}). Preparado con Nokfi el ${dmy(F.todayIso())}.`, '',
    `libro_ingresos.csv: ${entries.filter(e => e.type === 'income').length} apuntes`, `libro_gastos.csv: ${entries.filter(e => e.type === 'expense').length} apuntes`, `facturas_emitidas y facturas_recibidas: ${count} documentos`, '',
    ...(miss.length ? [`PAGOS DEL BANCO SIN FACTURA (${miss.length}):`, ...miss.map(m => `- ${dmy(m.date)} · ${eur(m.amount)} · ${m.concept}`), ''] : []),
    ...(noDoc.length ? [`GASTOS DEL LIBRO SIN EL DOCUMENTO (${noDoc.length}):`, ...noDoc.map(e => `- ${dmy(e.invoice_date)} · ${eur(e.total)} · ${e.party_name} ${e.invoice_number || ''}`.trimEnd()), ''] : []),
    ...(cancelled.length ? [`FACTURAS ANULADAS: ${cancelled.map(i => i.number).join(', ')}`, ''] : []),
    ...(extra > 0 ? [`FACTURAS EMITIDAS SIN SU PDF AQUÍ: ${extra}. Caben ${max}; las demás están en libro_ingresos.csv y su PDF, en Nokfi.`, ''] : []),
    ...(lost ? [`Documentos que no se han podido leer: ${lost}`, ''] : [])].join('\r\n');
  for (const [name, data] of [['LEEME.txt', `\ufeff${text}`], ['libro_ingresos.csv', csv(rows('income'))], ['libro_gastos.csv', csv(rows('expense'))]]) yield* zip.add({ name, data, first: true });
  yield zip.end();
}

function setAdvisor({ license, body = {} }) {
  const email = String(body.email ?? '').trim().toLowerCase();
  if (email && !emailOk(email)) return bad('email');
  DB.setAdvisor(license.id, { email, lang: LANGS.includes(body.lang) ? body.lang : 'es' });
  return { status: 200, body: DB.getAdvisor(license.id) };
}

const sending = new Set(); // dos clics a la vez no mandan dos emails
/** Crea el enlace del trimestre (anula el anterior del mismo) y lo manda a la gestoría. */
async function sendPackage({ license, quarter, message = '', ip = null }) {
  const q = parse(quarter), a = DB.getAdvisor(license.id);
  if (!q || q.from > F.todayIso()) return bad('quarter');
  if (!a.email) return { status: 409, body: { error: 'no_advisor' } };
  const last = DB.listSends(license.id, q.id)[0];
  if (sending.has(license.id) || (last && Date.now() - Date.parse(`${last.created_at.replace(' ', 'T')}Z`) < 30000)) return { status: 409, body: { error: 'already_done' } };
  if (!Quota.allowSend(license.id)) return Quota.tooMany(license.id);
  sending.add(license.id);
  const Shares = require('../db/shares');
  try {
    const old = DB.listSends(license.id, q.id).map(s => s.share_link_id).filter(Boolean);
    const db = getDB();
    // El enlace nuevo ocupa el sitio del anterior: anular primero, y si no hay hueco, deshacerlo.
    const link = db.transaction(() => { for (const id of old) Shares.revokeShareLink(license.id, id); const l = Shares.createShareLink(license.id, { label: `Trimestre ${q.label}`, days: LINK_DAYS }); if (l.error) for (const id of old) db.prepare('UPDATE share_links SET revoked_at = NULL WHERE id = ?').run(id); return l; })();
    if (link.error) return { status: 409, body: { error: link.error } };
    DB.setPackage(license.id, link.id, q.id);
    const p = D.getBillingProfile(license.id), c = getCompanyProfile(license.id) || {};
    let error = null;
    try {
      const r = await require('../utils/supplierEmails').sendQuarterEmail({ to: a.email, replyTo: p.email || license.email, lang: a.lang, company: p.legal_name || c.company_name || '', quarter: q, token: link.token, expires: link.expires_at, missing: missingIn(license.id, q).length, message: String(message || '').slice(0, 1000).trim() });
      if (r?.skipped) error = 'email_unavailable';
    } catch (e) { console.error('[QUARTER] gestoría:', e.message); error = 'email_failed'; }
    if (error) { Shares.revokeShareLink(license.id, link.id); return { status: error === 'email_failed' ? 502 : 503, body: { error } }; }
    Quota.countSend(license.id);
    DB.addSend(license.id, q.id, a.email, link.id);
    audit('QUARTER_SENT', { license_id: license.id, ip, detail: q.id });
    return { status: 200, body: { sent: true, to: a.email } };
  } finally { sending.delete(license.id); }
}

/* ── Recetas para services/automations ── */
/** Trimestre ya acabado, con el plazo abierto y a `days` días o menos de que termine. */
function closing(now, days) {
  const today = F.todayIso(now), q = previous(parse(quarterOfDate(today)));
  return today <= q.deadline && today >= addDays(q.deadline, -days) ? { q, today } : null;
}
const next = (now) => { const today = F.todayIso(now), cur = parse(quarterOfDate(today)), prev = previous(cur); return today <= prev.deadline ? prev : cur; };

const askSupplier = {
  hidden: true, mails: true, hours: [7, 18], params: {},
  find({ license, now }) {
    const open = new Set(missingAll(license.id).map(m => m.id)), today = F.todayIso(now);
    return DB.listRequests(license.id).filter(r => r.insist && r.sent_count > 0 && r.sent_count < MAX_SENDS && open.has(r.movement_id) && addDays(r.last_sent_at.slice(0, 10), GAP_DAYS) <= today)
      .map(r => { const m = B.getMovement(license.id, r.movement_id); return { key: `${r.id}:${r.sent_count + 1}`, tool: 'auto_ask_supplier', amount: Math.abs(m.amount), ask: false, args: { request_id: r.id, stage: r.sent_count + 1 }, summary: { party: r.party || r.email, total: Math.abs(m.amount), to: r.email } }; });
  },
  check(license, { request_id, stage }) {
    const r = DB.getRequest(license.id, request_id);
    if (!r || !missingAll(license.id).some(m => m.id === r.movement_id)) return 'not_found';
    return !r.insist || r.sent_count >= stage ? 'already_done' : null;
  },
  async run(license, { request_id }, { now }) {
    const error = await sendRequest(license, request_id, now);
    if (!error) syncEngine(license.id);
    return error ? { error, retry: ['email_failed', 'email_unavailable', 'send_rate_limited'].includes(error) } : { ok: true };
  },
  simulate: () => ({ items: [], notes: [] })
};

const quarterMissing = {
  notify: true, hours: [7, 19],
  params: { days: { min: 3, max: 25, def: 15 } },
  find({ license, params, now }) {
    const c = closing(now, params.days);
    if (!c) return [];
    const miss = missingIn(license.id, c.q), covers = bankCovers(license.id, c.q, c.today).covers;
    if (covers && !miss.length) return [];
    return [{ key: c.q.id, tool: 'auto_quarter_missing', amount: null, args: {}, summary: { number: c.q.label, deadline: c.q.deadline, covers, n: miss.length, list: miss.slice(0, 20).map(m => ({ concept: m.concept, amount: Math.abs(m.amount), date: m.date })) } }];
  },
  check: () => null,
  simulate({ license, params, now }) {
    const q = next(now), today = F.todayIso(now), at = addDays(q.deadline, -params.days), notes = [{ code: 'q_when', date: at < today ? today : at, label: q.label }];
    if (!bankCovers(license.id, q, today).covers) notes.push({ code: 'q_no_bank', label: q.label }); else notes.push({ code: 'q_missing', n: missingIn(license.id, q).length, label: q.label });
    return { items: [], notes };
  }
};

const LAST_CALL = 3;
const quarterSend = {
  mails: true, hours: [7, 18],
  params: { days: { min: 3, max: 25, def: 10 } },
  /** Cuando no falta ninguna factura o, si falta, a 3 días del plazo (el paquete dice cuáles). */
  find({ license, params, now }) {
    const c = closing(now, params.days), a = DB.getAdvisor(license.id);
    if (!c || !a.email || DB.listSends(license.id, c.q.id).length) return [];
    const ready = bankCovers(license.id, c.q, c.today).covers && !missingIn(license.id, c.q).length;
    if (!ready && c.today < addDays(c.q.deadline, -LAST_CALL)) return [];
    return [{ key: c.q.id, tool: 'auto_quarter_send', amount: null, args: { quarter: c.q.id }, summary: { number: c.q.label, to: a.email } }];
  },
  check(license, { quarter }) { return DB.listSends(license.id, quarter).length ? 'already_done' : !DB.getAdvisor(license.id).email ? 'no_advisor' : null; },
  async run(license, { quarter }, { ip }) {
    const r = await sendPackage({ license, quarter, ip });
    return r.status < 300 ? { ok: true } : { error: r.body.error, retry: ['email_failed', 'email_unavailable', 'send_rate_limited'].includes(r.body.error) };
  },
  simulate({ license, params, now }) {
    const q = next(now), today = F.todayIso(now), at = addDays(q.deadline, -params.days), a = DB.getAdvisor(license.id);
    return { items: [], notes: [a.email ? { code: 'q_send', date: at < today ? today : at, label: q.label, to: a.email } : { code: 'q_no_advisor' }] };
  },
  issue: ({ license }) => (DB.getAdvisor(license.id).email ? null : { code: 'no_advisor' })
};

module.exports = { parse, current, previous, overview, request, stop, sendRequest, setAdvisor, sendPackage, packageParts, MAX_SENDS, GAP_DAYS, askSupplier, quarterMissing, quarterSend };
