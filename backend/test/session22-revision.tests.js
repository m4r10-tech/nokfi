/**
 * test/session22-revision.tests.js — S22, revisión final: los fallos que salieron al repasar las cinco ideas.
 */
'use strict';

module.exports = async function session22RevisionTests({ call, check, getDB }) {
  const db = require('../db/database'), A = require('../db/agents'), D = require('../db/invoicing');
  const Sim = require('../utils/simulate'), Mail = require('../utils/mailer'), Own = require('../utils/ownerEmails'), Away = require('../utils/awayEmails');
  const Appr = require('../services/approvals'), M = require('../services/invoicing/model');
  const { createApiKey } = require('../db/apikeys');
  const LANGS = ['es', 'en', 'fr', 'de', 'it', 'pl'];

  /* ── El simulador cuenta lo que se suele gastar y la retención ── */
  const months = ['2026-06', '2026-07', '2026-08'], ref = '2026-09-01';
  const e = (type, name, date, base, o = {}) => ({ id: `${type}${name}${date}`, type, party_nif: '', party_name: name, invoice_number: `${name}${date}`, invoice_date: date, base, vat_amount: 0, irpf_amount: 0, total: base, paid: true, paid_at: date, ...o });
  const sales = months.map(m => e('income', 'Ana', `${m}-05`, 6000));
  // Compras a proveedores distintos y de importes distintos: 3.000 € al mes de media, sin ser gastos fijos.
  const buys = months.flatMap((m, i) => [e('expense', `Prov ${i}a`, `${m}-07`, [1000, 1700, 1300][i]), e('expense', `Prov ${i}b`, `${m}-19`, [2200, 900, 1900][i])]);
  const sim = (entries, decisions = [{ kind: 'one_off_expense', amount: 1 }]) => Sim.run({ entries, balance: 1000, cushion: 0, legalForm: 'sociedad', dismissed: new Set(), ref, keyOf: x => x.party_name.toLowerCase(), decisions });
  check('S22 revisión simulate: 1.000 € + 6.000 €/mes − 3.000 €/mes de compras → 4.200 € a 90 días', () => { const s = sim([...sales, ...buys]); return s.baseline.at90 === 4200 && s.assumed_monthly_income === 6000 && s.assumed_monthly_spending === 3000; });
  check('S22 revisión simulate: sin compras, como siempre', () => { const s = sim(sales); return s.baseline.at90 === 13200 && s.assumed_monthly_spending === 0; });
  check('S22 revisión simulate: las compras van en los dos lados; la diferencia no cambia', () => sim([...sales, ...buys], [{ kind: 'price_change', pct: 10 }]).difference.at90 === sim(sales, [{ kind: 'price_change', pct: 10 }]).difference.at90);
  check('S22 revisión simulate: un gasto fijo no cuenta dos veces', () => { const rent = months.map(m => e('expense', 'Local', `${m}-03`, 500)), s = sim([...sales, ...rent]); return s.assumed_monthly_spending === 0 && s.baseline.at90 === 13200 - 1500; });
  check('S22 revisión simulate: la retención no llega al banco', () => { const s = sim(sales.map(x => ({ ...x, irpf_amount: 900 }))); return s.assumed_monthly_income === 6000 && s.baseline.at90 === 1000 + 5100 / 30 * 61; });
  check('S22 revisión simulate: la nota dice que cuenta las compras', () => sim(sales).notes.some(x => /compras/.test(x)));

  /* ── El pie de los emails, en su idioma ── */
  const foot = { es: 'Este es un email automático', en: 'This is an automated email', fr: 'Ceci est un email automatique', de: 'Dies ist eine automatische E-Mail', it: 'Questa è un’email automatica', pl: 'To jest automatyczna wiadomość' };
  const right = (html, l) => html.includes(foot[l]) && html.includes(`<html lang="${l}">`) && LANGS.every(x => x === l || !html.includes(foot[x]));
  check('S22 revisión emails: el pie sale en los 6 idiomas; sin idioma o con uno raro, en español', () => LANGS.every(l => right(Mail.baseTemplate({ title: 'x', bodyHtml: '', lang: l }), l)) && right(Mail.baseTemplate({ title: 'x', bodyHtml: '' }), 'es') && right(Mail.baseTemplate({ title: 'x', bodyHtml: '', lang: 'constructor' }), 'es'));
  check('S22 revisión emails: permiso, aviso y vacaciones llevan el pie del dueño', () => LANGS.every(l => right(Own.buildApprovalEmail({ lang: l, approval: { kind: 'agent', agent: 'Claude', tool: 'issue_invoice', amount: 10, summary: {}, expires_at: '2026-12-30 10:00:00' }, token: 'x' }).html, l)
    && right(Own.buildNoticeEmail({ lang: l, kind: 'bills_due', items: [{ party: 'Luz', number: '1', total: 10, due_date: '2026-12-30' }] }).html, l)
    && right(Away.buildInvite({ lang: l, owner: 'Mario', name: 'Ana', from: '2026-12-24', until: '2026-12-30', cap: 300, token: 'x' }).html, l)));

  /* ── Agentes: el recargo del cliente y quién lo aprobó ── */
  const id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES ('S22R-BBBB-CCCC-1001', 's22r@example.com', 'pro', 'active', 'x')").run().lastInsertRowid);
  db.upsertCompanyProfile(id, { company_name: 'Taller Mario', lang: 'es' });
  const license = db.getLicenseById(id), k = createApiKey(id, 'Claude');
  D.saveBillingProfile(id, { legal_name: 'Taller Mario SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid', province: 'Madrid', iban: 'ES9121000418450200051332', payment_terms_days: 15 });
  A.saveProfile(id, k.id, { name: 'Claude', levels: { collections: 3, expenses: 3, invoices: 3, taxes: 3 }, max_amount: 300 });
  const cust = D.createCustomer(id, { name: 'Tienda Eva', tax_id: 'A58818501', address: 'Calle Dos 2', postal_code: '28002', city: 'Madrid', equivalence_surcharge: true }), cid = cust.id ?? cust.customer.id;
  const issue = (key, o = {}) => call('POST', '/api/v1/invoices', { auth: k.key, headers: { 'Idempotency-Key': key }, body: { customer_id: cid, lines: [{ description: 'Pintura', quantity: 1, unit_price: 247, vat_rate: 21 }], ...o } });
  const a1 = await issue('r1'), ap = Appr.get(id, 'agent', a1.data.approval_id);
  check('S22 revisión agentes: con el recargo del cliente son 311,71 €: pasa del tope de 300 € y pide permiso por ese importe', () => a1.data.error === 'owner_approval_required' && ap.amount === 311.71 && ap.summary.total_with_vat === 311.71);
  const done = await Appr.decide(license, 'agent', ap.id, true, { ip: null });
  check('S22 revisión agentes: al aprobarla, la factura sale por el importe que se enseñó', () => done.body.executed === true && getDB().prepare('SELECT total FROM invoices WHERE license_id = ?').get(id).total === 311.71);
  const a2 = await issue('r2', { equivalence_surcharge: false });
  check('S22 revisión agentes: si dice que no lleva recargo, 298,87 € y la hace sola', () => a2.status === 201 && a2.data.total === 298.87 || (console.log(a2), false));
  const last = () => A.listActions(id, { limit: 5 }).find(x => x.receipt.verdict === 'done' && x.receipt.reasons.some(r => r.startsWith('approved_by')))?.receipt.reasons.join();
  check('S22 revisión comprobante: si aprueba el dueño, lo dice', () => last() === 'approved_by_owner');
  const b = await issue('r3', { lines: [{ description: 'Más pintura', quantity: 2, unit_price: 247, vat_rate: 21 }] });
  await Appr.decide(license, 'agent', b.data.approval_id, true, { ip: null, delegate: true });
  check('S22 revisión comprobante: si aprueba la persona de confianza, también', () => last() === 'approved_by_delegate');

  /* ── La política de privacidad explica las vacaciones y los presupuestos con enlace, en los 6 idiomas ── */
  {
    const fs = require('fs'), path = require('path');
    const privacy = (lang) => { const s = fs.readFileSync(path.join(__dirname, '../../frontend/src/i18n', `${lang}.js`), 'utf8'), a = s.indexOf('\n  privacy: {'); return s.slice(a, s.indexOf('\n  },', a)); };
    const quote = { es: 'un presupuesto con un enlace', en: 'a quote with a link', fr: 'un devis avec un lien', de: 'ein Angebot mit einem Link', it: 'un preventivo con un link', pl: 'ofertę z linkiem' };
    const away = { es: 'modo vacaciones', en: 'holiday mode', fr: 'mode vacances', de: 'Urlaubsmodus', it: 'modalità vacanze', pl: 'tryb urlopowy' };
    check('S22 revisión privacidad: la persona de confianza y los presupuestos con enlace, en 6 idiomas', () => LANGS.every(l => privacy(l).includes(quote[l]) && privacy(l).includes(away[l])));
  }

  /* ── Una cuenta con las cinco ideas a la vez: exportar y borrar ── */
  {
    const { hashPassword } = require('../utils/password'), F = require('../db/finance'), Permit = require('../services/agents/permit');
    const uid = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES ('S22R-BBBB-CCCC-1002', 's22r2@example.com', 'pro', 'active', ?)").run(hashPassword('clave-larga-1')).lastInsertRowid);
    db.upsertCompanyProfile(uid, { company_name: 'Taller Cinco', lang: 'es', cash_balance: 1000, cash_balance_date: M.todayMadrid() });
    const lic = db.getLicenseById(uid), tok = db.createSession(uid, 'cinco-ideas').token, today = M.todayMadrid(), key = createApiKey(uid, 'Claude');
    const api = (method, path, body) => call(method, path, { body, headers: { Authorization: `Bearer ${tok}` } });
    D.saveBillingProfile(uid, { legal_name: 'Taller Cinco SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid', province: 'Madrid', iban: 'ES9121000418450200051332', payment_terms_days: 15 });
    F.insertEntries(uid, [1, 2, 3].map(n => F.normalizeEntry({ type: 'income', party_name: 'Bar Sol SL', party_email: 'sol@cliente.es', invoice_number: `C-${n}`, invoice_date: M.addDays(today, -30 * n), base: 1000, vat_rate: 0, vat_amount: 0, total: 1000, paid: n > 1 }).entry));
    A.saveProfile(uid, key.id, { name: 'Claude', levels: { collections: 3, expenses: 3, invoices: 3, taxes: 3 }, max_amount: 300 }); Permit.setEnabled(lic, key.id, true);
    await call('POST', '/api/v1/agent/start_exam', { auth: key.key, body: {} });
    const q = await api('POST', '/api/invoicing/quotes', { customer: { name: 'Eva SL', tax_id: 'A58818501', address: 'Calle 2', postal_code: '28002', city: 'Madrid', email: 'eva@cliente.es' }, lines: [{ description: 'Pintura', quantity: 1, unit_price: 200, vat_rate: 21 }] }), qid = q.data.id ?? q.data.quote?.id;
    const next = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) + 1, 1)).toISOString().slice(0, 7);
    const made = [await api('POST', `/api/invoicing/quotes/${qid}/deal`, { customer_type: 'business' }), await api('POST', `/api/invoicing/quotes/${qid}/deal/link`), await api('POST', '/api/decisions', { kind: 'price_change', pct: 5, label: 'Subir precios' }),
      await api('POST', '/api/goals', { amount: 9000, month: next }), await api('POST', '/api/away', { starts_on: today, ends_on: M.addDays(today, 5), owner_name: 'Mario', delegate: { name: 'Ana', email: 'ana@amiga.es', cap: 300 } })];
    check('S22 revisión juntas: las cinco se usan a la vez en una cuenta', () => made.every(r => r.status < 300) || (console.log(made.map(r => [r.status, JSON.stringify(r.data).slice(0, 200)])), false));
    const seen = Appr.listPending(uid).length, home = [await api('GET', '/api/dashboard'), await api('GET', '/api/finance/forecast?days=90'), await api('GET', '/api/goals'), await api('GET', '/api/decisions'), await api('GET', '/api/away'), await api('GET', '/api/automations')];
    check('S22 revisión juntas: las pantallas responden y nada pide permiso solo por encenderlas', () => home.every(r => r.status === 200) && seen === 0);
    const x = await api('GET', '/api/me/export'), txt = JSON.stringify(x.data);
    check('S22 revisión juntas: la exportación las trae todas, sin huellas ni enlaces', () => ['quote_deals', 'agent_permits', 'decisions', 'goals', 'away'].every(n => JSON.stringify(x.data[n]).length > 20) && !/token_hash|confirm_hash|password_hash/.test(txt));
    const tables = getDB().prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map(r => r.name).filter(n => getDB().prepare(`PRAGMA table_info("${n}")`).all().some(c => c.name === 'license_id'));
    const rows = () => Object.fromEntries(tables.map(n => [n, getDB().prepare(`SELECT COUNT(*) c FROM "${n}" WHERE license_id = ?`).get(uid).c]).filter(([, c]) => c)), before = rows();
    const del = await api('DELETE', '/api/me', { password: 'clave-larga-1' }), left = rows();
    check('S22 revisión juntas: al borrar la cuenta no queda nada suyo en ninguna tabla', () => del.status === 200 && ['goals', 'decisions', 'away_periods', 'quote_deals', 'quote_deal_links', 'agent_permits', 'agent_exams'].every(n => before[n] > 0) && Object.keys(left).every(n => n === 'audit_log' || n === 'deleted_accounts') || (console.log(del.status, before, left), false));
  }
};
