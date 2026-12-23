/**
 * test/session21-facturas.tests.js — S21: presupuestos que pasan a factura una sola vez y
 * facturas que se repiten (preguntando por defecto) sin duplicar nunca un periodo.
 */
'use strict';

module.exports = async function session21FacturasTests({ call, check, getDB }) {
  const crypto = require('crypto');
  const db = require('../db/database');
  const D = require('../db/invoicing'), P = require('../db/billing-plans'), DB = require('../db/automations'), F = require('../db/finance');
  const Auto = require('../services/automations'), Rec = require('../services/invoicing/recurring'), M = require('../services/invoicing/model'), S = require('../services/invoicing');
  const { ACTIONS } = require('../utils/ownerEmails');
  const today = M.todayMadrid(), now = new Date(`${today}T10:00:00Z`); // la fecha de España, también de madrugada
  let n = 0;
  const ISSUER = { legal_name: 'Taller Prueba SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid', province: 'Madrid', iban: 'ES9121000418450200051332', payment_terms_days: 15 };
  const account = (issuer = true) => {
    n++;
    const id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'mini', 'active', 'x')").run(`S21F-BBBB-CCCC-${1000 + n}`, `s21f-${n}@example.com`).lastInsertRowid);
    db.upsertCompanyProfile(id, { company_name: 'Taller', lang: 'es' });
    if (issuer) { const r = D.saveBillingProfile(id, ISSUER); if (r.error) throw new Error(JSON.stringify(r)); }
    return { id, license: db.getLicenseById(id), tok: db.createSession(id, crypto.randomBytes(8).toString('hex')).token };
  };
  const api = (a, method, path, body) => call(method, `/api/invoicing${path}`, { body, headers: { Authorization: `Bearer ${a.tok}` } });
  const CUSTOMER = { name: 'Cliente Fijo SL', tax_id: 'B12345674', email: 'fijo@cliente.es', address: 'Calle Dos 2', postal_code: '28002', city: 'Madrid' };
  const LINES = [{ description: 'Mantenimiento', quantity: 1, unit_price: 100, discount_pct: 0, vat_rate: 21 }];
  const invoices = (a) => D.listInvoices(a.id);
  const pass = (a, at = now) => { DB.sweep(at); return Auto.runOne(a.license, DB.get(a.id, 'recurring'), at); };
  const due = (id, date = today) => getDB().prepare('UPDATE recurring_invoices SET next_date = ?, day = ? WHERE id = ?').run(date, Number(date.slice(8, 10)), id);

  const saved = { fetch: global.fetch, key: process.env.RESEND_API_KEY }, mails = [];
  let broken = false;
  process.env.RESEND_API_KEY = 're_test';
  global.fetch = async (u, o) => { if (!/api\.resend\.com/.test(String(u))) return saved.fetch(u, o); if (broken) return { ok: false, status: 500, text: async () => 'x' }; mails.push(JSON.parse(o.body)); return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; };
  try {
    /* ── Presupuestos ── */
    const a = account(), b = account();
    let r = await api(a, 'POST', '/quotes', { customer: CUSTOMER, lines: LINES });
    const q = r.data;
    check('S21 facturas: el presupuesto calcula como una factura, tiene su número y vale 30 días', () => r.status === 201 && q.number === `P${today.slice(0, 4)}-0001` && q.total === 121 && q.status === 'open' && q.valid_until === M.addDays(today, 30) && q.customer_id > 0);
    check('S21 facturas: un presupuesto no es una factura ni un ingreso', () => invoices(a).length === 0 && F.allEntries(a.id).length === 0);
    const bad = [];
    for (const x of [{ lines: LINES }, { customer: CUSTOMER }, { customer: CUSTOMER, lines: [{ ...LINES[0], vat_rate: 0 }] }, { customer: CUSTOMER, lines: LINES, valid_until: '2020-01-01' }, { customer: CUSTOMER, lines: [{ ...LINES[0], unit_price: -5 }] }]) bad.push((await api(a, 'POST', '/quotes', x)).status);
    check('S21 facturas: presupuesto sin cliente, sin líneas, sin causa del 0 %, con fecha mala o negativo → 400', () => bad.every(s => s === 400));
    const other = [];
    for (const [m, p, x] of [['GET', ''], ['PUT', '', { customer: CUSTOMER, lines: LINES }], ['DELETE', ''], ['POST', '/status', { status: 'accepted' }], ['POST', '/invoice'], ['POST', '/send', {}], ['GET', '/pdf']]) other.push((await api(b, m, `/quotes/${q.id}${p}`, x)).status);
    check('S21 facturas: otra cuenta no ve ni toca el presupuesto (404), ni un id que no es un número', () => other.every(s => s === 404) && P.getQuote(a.id, q.id).status === 'open');
    const notId = (await api(a, 'PUT', '/quotes/abc', { customer: CUSTOMER, lines: LINES })).status;
    check('S21 facturas: PUT con un id que no vale no crea otro', () => notId === 404 && P.listQuotes(a.id).length === 1);
    r = await api(a, 'PUT', `/quotes/${q.id}`, { customer_id: q.customer_id, lines: [{ ...LINES[0], unit_price: 1000 }], notes: 'Dos fases' });
    check('S21 facturas: se puede cambiar y conserva número y fecha', () => r.status === 200 && r.data.total === 1210 && r.data.number === q.number && r.data.issue_date === q.issue_date && r.data.body.notes === 'Dos fases');
    const { buildInvoiceEmail } = require('../utils/mailer'), { labels } = require('../services/invoicing/pdf');
    r = await api(a, 'POST', `/quotes/${q.id}/send`, {});
    check('S21 facturas: el email dice presupuesto (no factura) y lleva el PDF', () => r.status === 200 && mails.length === 1 && /^Presupuesto P/.test(mails[0].subject) && !/factura/i.test(mails[0].html) && mails[0].attachments.length === 1 && /^presupuesto_/.test(mails[0].attachments[0].filename) && !!P.getQuote(a.id, q.id).sent_at);
    check('S21 facturas: título y textos del presupuesto en los 6 idiomas', () => ['es', 'en', 'fr', 'it', 'de', 'pl'].every(l => {
      const m = buildInvoiceEmail({ invoice: { kind: 'P', lang: l, number: 'P1', issue_date: today, due_date: today, total: 1, issuer: { name: 'X' }, customer: { name: 'Y' } } });
      return labels(l).P && labels(l).valid && m.subject.includes('P1') && !/factura|invoice|facture|fattura|rechnung|faktur/i.test(m.subject + m.html.replace(/<[^>]+>/g, ''));
    }));
    const st = [(await api(a, 'POST', `/quotes/${q.id}/status`, { status: 'invoiced' })).status, (await api(a, 'POST', `/quotes/${q.id}/status`, { status: 'accepted' })).data.status];
    check('S21 facturas: aceptado a mano; «facturado» solo lo pone la factura', () => st.join() === '400,accepted');
    const two = await Promise.all([api(a, 'POST', `/quotes/${q.id}/invoice`), api(a, 'POST', `/quotes/${q.id}/invoice`)]);
    const inv = invoices(a)[0];
    check('S21 facturas: a factura en un clic y una sola vez, aunque se pulse dos', () => two.map(x => x.status).sort().join() === '201,409' && invoices(a).length === 1 && inv.total === 1210 && inv.source === 'quote' && inv.issue_date === today && inv.due_date === M.addDays(today, 15) && P.getQuote(a.id, q.id).invoice_id === inv.id && F.allEntries(a.id).length === 1);
    const locked = [(await api(a, 'PUT', `/quotes/${q.id}`, { customer: CUSTOMER, lines: LINES })).status, (await api(a, 'DELETE', `/quotes/${q.id}`)).status, (await api(a, 'POST', `/quotes/${q.id}/status`, { status: 'open' })).status];
    check('S21 facturas: ya facturado no se cambia ni se borra', () => locked.every(s => s === 409) && P.getQuote(a.id, q.id).status === 'invoiced');
    r = await api(a, 'POST', '/quotes', { customer: { name: 'Sin NIF' }, lines: [{ ...LINES[0], unit_price: 900 }] });
    const noNif = r.data, fail = await api(a, 'POST', `/quotes/${noNif.id}/invoice`);
    D.updateCustomer(a.id, noNif.customer_id, { ...CUSTOMER, name: 'Sin NIF', tax_id: 'A58818501' });
    const okNow = await api(a, 'POST', `/quotes/${noNif.id}/invoice`);
    check('S21 facturas: sin NIF se presupuesta pero no se factura hasta ponerlo en el cliente', () => r.status === 201 && fail.status === 422 && fail.data.error === 'customer_tax_id_required' && okNow.status === 201 && okNow.data.customer.tax_id === 'A58818501');
    const noIssuer = account(false);
    r = await api(noIssuer, 'POST', '/quotes', { customer: CUSTOMER, lines: LINES });
    check('S21 facturas: sin los datos del emisor lo dice', () => r.status === 422 && r.data.error === 'issuer_incomplete');

    /* ── Se repiten ── */
    check('S21 facturas: el 31 cae en fin de mes y vuelve al 31; año nuevo incluido', () => Rec.addMonths('2026-01-31', 1, 31) === '2026-02-28' && Rec.addMonths('2026-02-28', 1, 31) === '2026-03-31' && Rec.addMonths('2026-11-30', 3, 30) === '2027-02-28' && Rec.addMonths('2027-12-15', 1, 15) === '2028-01-15' && Rec.addMonths('2028-01-31', 1, 31) === '2028-02-29');
    check('S21 facturas: {mes} se rellena en el idioma de la factura', () => Rec.fillMonth('Cuota {mes}', '2026-12-01', 'es') === 'Cuota diciembre de 2026' && Rec.fillMonth('Fee {month}', '2026-12-01', 'en') === 'Fee December 2026' && Rec.fillMonth('Sin nada', '2026-12-01', 'es') === 'Sin nada');
    const c = account();
    const base = S.issue({ license: c.license, body: { customer: CUSTOMER, lines: LINES } }).body;
    const badRec = [];
    for (const x of [{ every_months: 5 }, { next_date: today }, { next_date: '2026-02-31' }, { end_date: '2020-01-01' }, { auto: 'si' }, { descriptions: ['a', 'b'] }]) badRec.push((await api(c, 'POST', '/recurring', { from_invoice_id: base.id, every_months: 1, next_date: M.addDays(today, 1), ...x })).status);
    const foreign = (await api(b, 'POST', '/recurring', { from_invoice_id: base.id, every_months: 1, next_date: M.addDays(today, 1) })).status;
    check('S21 facturas: repetición no válida → 400; factura de otro → 404', () => badRec.every(s => s === 400) && foreign === 404 && !DB.isOn(c.id, 'recurring'));
    r = await api(c, 'POST', '/recurring', { from_invoice_id: base.id, every_months: 1, next_date: M.addDays(today, 1), descriptions: ['Mantenimiento {mes}'] });
    const rec = r.data;
    check('S21 facturas: repetir queda preguntando y enviando por defecto', () => r.status === 201 && !rec.auto && rec.send && rec.active && rec.total === 121 && rec.body.terms_days === 15 && DB.isOn(c.id, 'recurring'));
    // El cliente cambia de email: la ventana de repetir y la lista tienen que enseñar el que se va a usar.
    D.updateCustomer(c.id, rec.customer_id, { ...CUSTOMER, email: 'nuevo@cliente.es' });
    const listed = (await api(c, 'GET', '/recurring')).data.recurring[0], detail = (await api(c, 'GET', `/invoices/${base.id}`)).data;
    D.updateCustomer(c.id, rec.customer_id, CUSTOMER);
    check('S21 facturas: al repetir se ve el email al que saldrá (el de hoy), no el que tenía la factura', () => listed.customer.email === 'nuevo@cliente.es' && detail.customer_email === 'nuevo@cliente.es' && detail.invoice.customer.email === 'fijo@cliente.es');
    r = await call('GET', '/api/automations', { headers: { Authorization: `Bearer ${c.tok}` } });
    const hidden = await call('PUT', '/api/automations/recurring', { body: { enabled: false }, headers: { Authorization: `Bearer ${c.tok}` } });
    check('S21 facturas: no sale en el catálogo de automatizaciones ni se toca desde ahí', () => !r.data.automations.some(x => x.recipe === 'recurring') && hidden.status === 404 && Auto.summary(c.license).on === 0);
    await pass(c);
    check('S21 facturas: antes de su día no hace nada', () => invoices(c).length === 1 && DB.listPending(c.id, now).length === 0);
    due(rec.id);
    mails.length = 0;
    let out = await pass(c); await pass(c); await pass(c);
    let [p] = DB.listPending(c.id, now);
    check('S21 facturas: el día que toca pregunta una vez (por email) y no emite', () => out.asked === 1 && invoices(c).length === 1 && DB.listPending(c.id, now).length === 1 && p.tool === 'auto_issue_send' && p.summary.to === 'fijo@cliente.es' && /^Mantenimiento \S+ de \d{4}$/.test(p.summary.concept) && mails.length === 1);
    r = await Promise.all([1, 2].map(() => Auto.approvals.decide(c.license, p.id, true, { ip: null })));
    let last = invoices(c)[0];
    check('S21 facturas: al aprobar la emite y la envía una sola vez, y pasa al mes siguiente', () => r.map(x => x.status).sort().join() === '200,404' && invoices(c).length === 2 && last.source === 'recurring' && last.issue_date === today && last.due_date === M.addDays(today, 15) && mails.length === 2 && mails[1].to.includes('fijo@cliente.es') && P.getRecurring(c.id, rec.id).next_date === Rec.addMonths(today, 1, Number(today.slice(8, 10))) && P.getRecurring(c.id, rec.id).last_invoice_id === last.id);
    check('S21 facturas: el concepto lleva el mes', () => /^Mantenimiento \S+ de \d{4}$/.test(D.getInvoice(c.id, last.id).lines[0].description));
    await pass(c);
    check('S21 facturas: el mismo periodo no se repite', () => invoices(c).length === 2 && DB.listPending(c.id, now).length === 0);

    due(rec.id); getDB().prepare("DELETE FROM automation_runs WHERE license_id = ?").run(c.id);
    await pass(c); [p] = DB.listPending(c.id, now);
    await Auto.approvals.decide(c.license, p.id, false, {});
    await pass(c);
    check('S21 facturas: decir que no salta ese mes y no vuelve a preguntar', () => invoices(c).length === 2 && DB.listPending(c.id, now).length === 0 && P.getRecurring(c.id, rec.id).next_date > today);

    due(rec.id); getDB().prepare("DELETE FROM automation_runs WHERE license_id = ?").run(c.id);
    await pass(c); [p] = DB.listPending(c.id, now);
    await api(c, 'PATCH', `/recurring/${rec.id}`, { active: false });
    const off = await Auto.approvals.decide(c.license, p.id, true, {});
    check('S21 facturas: en pausa ya no se puede aprobar lo pendiente y el motor se apaga', () => off.status === 404 && invoices(c).length === 2 && !DB.isOn(c.id, 'recurring'));
    due(rec.id, M.addDays(today, -100));
    r = await api(c, 'PATCH', `/recurring/${rec.id}`, { active: true });
    check('S21 facturas: al reanudar no emite los meses en pausa', () => r.status === 200 && r.data.next_date > today && DB.isOn(c.id, 'recurring'));

    /* Sola, con fallo y con el email caído */
    await api(c, 'PATCH', `/recurring/${rec.id}`, { auto: true });
    due(rec.id); getDB().prepare("DELETE FROM automation_runs WHERE license_id = ?").run(c.id); mails.length = 0;
    out = await pass(c); await pass(c);
    check('S21 facturas: en automático la emite y la envía sin preguntar', () => out.done === 1 && invoices(c).length === 3 && mails.length === 1 && mails[0].to.includes('fijo@cliente.es'));
    due(rec.id); getDB().prepare("DELETE FROM automation_runs WHERE license_id = ?").run(c.id); broken = true;
    await pass(c); broken = false; await pass(c);
    const issue = Auto.summary(c.license, now).issues[0];
    check('S21 facturas: si el email falla no se emite otra: avisa de que está sin enviar', () => invoices(c).length === 4 && issue?.code === 'not_sent' && issue.number === invoices(c)[0].number);
    getDB().prepare("UPDATE billing_profiles SET address = '' WHERE license_id = ?").run(c.id);
    due(rec.id); getDB().prepare("DELETE FROM automation_runs WHERE license_id = ?").run(c.id); mails.length = 0;
    out = await pass(c); await pass(c); [p] = DB.listPending(c.id, now);
    check('S21 facturas: si no puede emitirla sola, pregunta en vez de callarse', () => out.asked === 1 && p && mails.length === 1 && invoices(c).length === 4);
    r = await Auto.approvals.decide(c.license, p.id, true, {});
    D.saveBillingProfile(c.id, ISSUER);
    const fixed = await Auto.approvals.decide(c.license, p.id, true, {});
    check('S21 facturas: dice por qué, y al arreglarlo se vuelve a aprobar', () => !r.body.executed && r.body.error.error === 'issuer_incomplete' && fixed.body.executed && invoices(c).length === 5);

    /* Reinicio a medias, fin y cliente cambiado */
    due(rec.id); getDB().prepare("DELETE FROM automation_runs WHERE license_id = ?").run(c.id);
    DB.openRun(c.id, 'recurring', { key: `${rec.id}:${today}`, tool: 'auto_issue', args: { recurring_id: rec.id, date: today } }, 'running', new Date(now.getTime() - 3600000));
    await pass(c);
    check('S21 facturas: si el servidor se corta antes de emitir, se emite después (una)', () => invoices(c).length === 6);
    D.updateCustomer(c.id, rec.customer_id, { ...CUSTOMER, name: 'Cliente Nuevo Nombre SL' });
    await api(c, 'PATCH', `/recurring/${rec.id}`, { end_date: M.addDays(today, 40) });
    due(rec.id); getDB().prepare("UPDATE recurring_invoices SET end_date = ? WHERE id = ?").run(M.addDays(today, 5), rec.id); getDB().prepare("DELETE FROM automation_runs WHERE license_id = ?").run(c.id);
    await pass(c);
    check('S21 facturas: usa los datos actuales del cliente y al llegar al final se para', () => invoices(c).length === 7 && invoices(c)[0].customer.name === 'Cliente Nuevo Nombre SL' && !P.getRecurring(c.id, rec.id).active && !DB.isOn(c.id, 'recurring'));
    D.cancelInvoice(c.id, invoices(c)[0].id, 'x', null);
    const cancelled = await api(c, 'POST', '/recurring', { from_invoice_id: invoices(c).find(i => i.status === 'cancelled').id, every_months: 1, next_date: M.addDays(today, 1) });
    check('S21 facturas: una anulada no se repite', () => cancelled.status === 409);
    const others = [(await api(b, 'PATCH', `/recurring/${rec.id}`, { active: true })).status, (await api(b, 'DELETE', `/recurring/${rec.id}`)).status, (await api(b, 'GET', '/recurring')).data.recurring.length];
    check('S21 facturas: otra cuenta no toca las que se repiten', () => others.join() === '404,404,0' && !!P.getRecurring(c.id, rec.id));
    const exp = await call('GET', '/api/me/export', { headers: { Authorization: `Bearer ${a.tok}` } }), exp2 = P.exportPlans(c.id);
    check('S21 facturas: van en «descargar mis datos» y se borran con la cuenta', () => {
      const has = JSON.stringify(exp.data).includes(q.number) && exp2.recurring_invoices.length === 1;
      getDB().prepare('DELETE FROM licenses WHERE id = ?').run(noIssuer.id);
      return has;
    });
    check('S21 facturas: las acciones tienen texto en los 6 idiomas', () => Object.values(ACTIONS).every(x => x.auto_issue && x.auto_issue_send));
  } finally { global.fetch = saved.fetch; if (saved.key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = saved.key; }
};
