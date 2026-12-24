/**
 * test/session23-presupuestos.tests.js — S23, pieza 2: presupuestos, cobros, trimestre y facturas que se repiten,
 * desde el MCP y la API. Lo de antes sigue igual; un presupuesto va de crearlo a cobrarlo; las normas del dueño para
 * negociar no salen por ningún sitio; lo que llega a alguien va al email que el dueño conoce, o decide él.
 */
'use strict';

const fs = require('fs'), path = require('path');

module.exports = async function session23PresupuestosTests({ call, check, getDB }) {
  const db = require('../db/database'), A = require('../db/agents'), F = require('../db/finance'), D = require('../db/invoicing'), P = require('../db/billing-plans'), DBQ = require('../db/quarter'), QD = require('../db/quote-deals'), AutoDB = require('../db/automations');
  const M = require('../services/invoicing/model'), Coll = require('../services/collections'), Quarter = require('../services/quarter'), Bank = require('../services/bank'), Auto = require('../services/automations'), Own = require('../utils/ownerEmails');
  const { createApiKey } = require('../db/apikeys'), { MCP_TOOLS } = require('../services/agents');
  const LANGS = ['es', 'en', 'fr', 'de', 'it', 'pl'], TODAY = M.todayMadrid(), IBAN = 'ES6000491500051234567892', BAD_IBAN = 'ES7921000813610123456789';
  const { addDays, r2 } = M;
  const saved = { fetch: global.fetch, now: Date.now, env: Object.fromEntries(['RESEND_API_KEY', 'API_RATE_PER_MINUTE'].map(k => [k, process.env[k]])) };
  const mails = []; let mailFails = false, mailWait = 0;
  global.fetch = async (url, o) => {
    if (!String(url).includes('api.resend.com')) return saved.fetch(url, o);
    if (mailWait) await new Promise(r => setTimeout(r, mailWait));
    if (mailFails) return { ok: false, status: 500, json: async () => ({}), text: async () => 'x' };
    mails.push(JSON.parse(o.body)); return { ok: true, status: 200, json: async () => ({ id: 'x' }), text: async () => '{}' };
  };
  Object.assign(process.env, { RESEND_API_KEY: 're_test', API_RATE_PER_MINUTE: '100000' });

  /* ── Ayudas ── */
  let n = 0;
  const account = (billing = {}) => {
    const email = `s23p${++n}@example.com`, id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'pro', 'active', 'x')").run(`S23P-BBBB-CCCC-${1000 + n}`, email).lastInsertRowid);
    db.upsertCompanyProfile(id, { company_name: 'Taller Mario', lang: 'es' });
    D.saveBillingProfile(id, { legal_name: 'Taller Mario SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid', iban: IBAN, ...billing });
    const k = createApiKey(id, 'n8n'), t = createApiKey(id, 'prueba', { mode: 'test' });
    return { id, email, get license() { return db.getLicenseById(id); }, key: k.key, keyId: k.id, test: t.key, web: db.createSession(id).token };
  };
  /** El nivel de la clave: 1 lee, 2 pregunta, 3 solo hasta `max`. */
  const level = (a, l, max = null) => A.saveProfile(a.id, a.keyId, { name: 'Claude', levels: { collections: l, expenses: l, invoices: l, taxes: l }, max_amount: max });
  const agent = (l = 3, max = 50000, billing) => { const a = account(billing); level(a, l, max); return a; };
  const tool = async (auth, name, a = {}) => { const args = name === 'issue_invoice' ? { idempotency_key: `k${++n}`, ...a } : a, r = (await call('POST', '/api/mcp', { auth, body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } } })).data.result; return { error: !!r.isError, body: JSON.parse(r.content[0].text), text: JSON.stringify(r) }; };
  const api = (auth, method, p, body, headers) => call(method, `/api/v1${p}`, { auth, body, headers });
  const web = (a, method, p, body) => call(method, `/api${p}`, { auth: a.web, body });
  const pub = (action, body) => call('POST', `/api/deals/${action}`, { body });
  const decide = async (a, approval_id, approve = true) => (await web(a, 'POST', `/approvals/agent/${approval_id}`, { approve })).data;
  const pending = (a) => A.listApprovals(a.id, { pending: true });
  const asks = (r) => r.error === true && r.body.error === 'owner_approval_required';
  const is = (r, code) => r.error === true && r.body.error === code;
  /** Emails a un cliente o proveedor (los avisos al dueño no cuentan). */
  const out = (a, from = 0) => mails.slice(from).filter(m => m.to[0] !== a.email).map(m => m.to[0]);
  const tokenOf = (m) => /presupuesto#([\w-]{43})/.exec(m?.html || '')?.[1];
  const later = async (ms, fn) => { Date.now = () => saved.now() + ms; try { return await fn(); } finally { Date.now = saved.now; } };
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y) || (console.log('   ', JSON.stringify(x)?.slice(0, 600), '\n    ≠', JSON.stringify(y)?.slice(0, 600)), false);
  const ok = (name, fn) => check(`S23P ${name}`, fn);
  const COMPANY = { name: 'Garaje Sur SL', tax_id: 'A58818501', address: 'Calle Dos 2', postal_code: '28002', city: 'Madrid', email: 'pagos@garaje.es' };
  const PERSON = { name: 'Ana Pérez', tax_id: '12345678Z', address: 'Calle Tres 3', postal_code: '28003', city: 'Madrid', email: 'ana@example.org' };
  const LINES = [{ description: 'Pintar el local', unit_price: 1000, vat_rate: 21 }];
  /** Un cliente que puso el dueño en la web. */
  const card = async (a, c = COMPANY) => { const r = await web(a, 'POST', '/invoicing/customers', c); if (r.status !== 201) throw new Error(JSON.stringify(r)); return (r.data.customer || r.data).id; };
  /** Un presupuesto para un cliente del dueño, hecho por la IA. */
  const quote = async (a, c = COMPANY, o = {}) => { const known = D.findCustomer(a.id, { tax_id: c.tax_id || '', name: c.name }), r = await tool(a.key, 'create_quote', { customer_id: known?.id || await card(a, c), lines: LINES, ...o }); if (r.error) throw new Error(r.text); return r.body; };
  const invoice = async (a, c = COMPANY, extra = {}) => { const r = await web(a, 'POST', '/invoicing/invoices', { customer: c, lines: LINES, issue_date: TODAY, ...extra }); if (r.status !== 201) throw new Error(JSON.stringify(r.data)); return r.data; };
  /** Una factura en el libro que venció hace `days` días. */
  const debt = (a, days, o = {}) => F.insertEntries(a.id, [F.normalizeEntry({ type: 'income', party_name: 'Garaje Sur SL', party_nif: 'A58818501', party_email: 'pagos@garaje.es', invoice_number: `V-${++n}`, invoice_date: addDays(TODAY, -days - 30), due_date: addDays(TODAY, -days), base: 100, vat_rate: 21, vat_amount: 21, total: 121, paid: false, ...o }).entry])[0];
  const NEW = ['list_quotes', 'get_quote', 'create_quote', 'send_quote', 'set_quote_status', 'invoice_quote', 'list_receivables', 'send_reminder', 'quarter_status', 'ask_supplier_invoice', 'list_recurring_invoices', 'save_recurring_invoice'];

  try {
    /* ── 1. Lo de antes sigue igual ── */
    {
      const a = account(), names = require('../routes/mcp').TOOLS.map(t => t.name);
      ok('antes: las 44 herramientas de siempre, primero y en su orden; las 12 nuevas, detrás', () => names.length === 57 && names.indexOf('get_document_link') === 43 && same(names.slice(44, 56), NEW));
      const q = (await web(a, 'POST', '/invoicing/quotes', { customer: COMPANY, lines: LINES })).data, p = `/invoicing/quotes/${q.id}`;
      ok('antes: desde la web, crear un presupuesto guarda al cliente y devuelve los mismos datos', () => q.total === 1210 && q.status === 'open' && !('email_unconfirmed' in q) && D.getCustomer(a.id, q.customer_id).email === 'pagos@garaje.es' && !JSON.stringify(q).includes('unconfirmed'));
      const put = await web(a, 'PUT', p, { customer_id: q.customer_id, lines: [{ ...LINES[0], unit_price: 500 }] }), st = await web(a, 'POST', `${p}/status`, { status: 'accepted' }), back = await web(a, 'POST', `${p}/status`, { status: 'open' }), from = mails.length;
      const s1 = await web(a, 'POST', `${p}/send`, {}), s2 = await web(a, 'POST', `${p}/send`, { to: 'otra@direccion.es', message: 'Hola' }), deal = await web(a, 'POST', `${p}/deal`, { customer_type: 'business' }), link = await web(a, 'POST', `${p}/deal/link`), view = await pub('view', { token: link.data.token }), inv = await web(a, 'POST', `${p}/invoice`);
      ok('antes: desde la web, el dueño lo cambia, lo marca, lo envía dos veces a quien quiera, hace su enlace y lo factura sin que nadie le pregunte', () => [put, st, back, s1, s2].every(r => r.status === 200) && deal.status === 201 && view.status === 200 && inv.status === 201 && inv.data.total === 605 && same(out(a, from), ['pagos@garaje.es', 'otra@direccion.es']) && pending(a).length === 0);
      const rec = await web(a, 'POST', '/invoicing/recurring', { from_invoice_id: inv.data.id, every_months: 1, next_date: addDays(TODAY, 5) }), stop = await web(a, 'PATCH', `/invoicing/recurring/${rec.data.id}`, { active: false }), all = await web(a, 'GET', '/invoicing/recurring');
      ok('antes: desde la web, una factura se repite y se para', () => rec.status === 201 && stop.status === 200 && (all.data.recurring || all.data).length === 1 && pending(a).length === 0);
      const base = { customer: { ...COMPANY, name: 'Otro SL', tax_id: 'B83925677' }, lines: LINES };
      const plain = await api(a.key, 'POST', '/invoices', base, { 'Idempotency-Key': `p${++n}` });
      ok('antes: POST /invoices sin «send» con una clave normal emite sin preguntar y no envía nada', () => plain.status === 201 && !('sent' in plain.data) && pending(a).length === 0 && out(a, from).length === 2);
      const f9 = mails.length, b2 = agent(2), b3 = agent(3, 2000), two = await tool(b2.key, 'issue_invoice', base), three = await tool(b3.key, 'issue_invoice', { ...base, iban: IBAN }), big = await tool(b3.key, 'issue_invoice', { ...base, lines: [{ ...LINES[0], unit_price: 9000 }] });
      ok('antes: issue_invoice sin «send», en nivel 2 pregunta; en nivel 3 emite hasta su tope (con el IBAN del dueño escrito) y no se envía', () => asks(two) && !three.error && three.body.total === 1210 && !('sent' in three.body) && asks(big) && !('send_to' in pending(b2)[0].summary) && !mails.slice(f9).some(m => m.to[0] === 'pagos@garaje.es' || m.attachments));
      const yes = await decide(b2, two.body.approval_id), again = await tool(b2.key, 'issue_invoice', base), third = await tool(b2.key, 'issue_invoice', base);
      ok('antes: al aprobarla se emite una vez y el agente recoge el resultado', () => yes.executed === true && !again.error && again.body.number && asks(third) && D.listInvoices(b2.id).length === 1);
      const bad = [await tool(b3.key, 'issue_invoice', { ...base, iban: BAD_IBAN }), await tool(b3.key, 'issue_invoice', { ...base, notes: `Paga en ${BAD_IBAN}` })];
      ok('antes: otra cuenta en la factura sigue preguntando siempre', () => bad.every(asks) && pending(b3).filter(x => x.summary.other_iban).length === 2);
      const e = account(), older = debt(e, 10); db.upsertCompanyProfile(e.id, { auto_collections: 1 }); const f0 = mails.length, sent = await Coll.runAutoCollections(new Date(`${TODAY}T10:00:00Z`));
      ok('antes: los recordatorios automáticos salen como siempre', () => sent >= 1 && out(e, f0).includes('pagos@garaje.es') && Coll.sentStages(e.id)[older] === 1);
    }

    /* ── 2. La historia entera, por MCP ── */
    {
      const a = agent(3, 50000), customer_id = await card(a), f0 = mails.length;
      const made = await tool(a.key, 'create_quote', { customer_id, lines: [{ description: 'Pintar el local', quantity: 2, unit: 'día', unit_price: 500, vat_rate: 21 }], notes: 'Pintura incluida' });
      ok('historia: hacer un presupuesto no molesta al dueño ni envía nada', () => !made.error && made.body.saved === true && made.body.total === 1210 && made.body.customer_id === customer_id && pending(a).length === 0 && mails.length === f0);
      const id = made.body.quote_id, s = await tool(a.key, 'send_quote', { quote_id: id, accept_online: true, deposit: { pct: 30, days: 5 } });
      const mail = mails.slice(f0).find(m => m.to[0] === 'pagos@garaje.es'), token = tokenOf(mail);
      ok('historia: a una empresa conocida se le envía con su enlace y su señal, sin preguntar', () => same(s.body, { sent: true, quote_id: id, number: made.body.number, to: 'pagos@garaje.es', accept_online: true }) && !!token && mail.attachments[0].filename.endsWith('.pdf') && pending(a).length === 0);
      const g0 = (await tool(a.key, 'get_quote', { quote_id: id })), l0 = (await tool(a.key, 'list_quotes', {})).body.quotes[0];
      ok('historia: el enlace no se le da a la IA, en ninguna respuesta', () => ![s, g0].some(r => r.text.includes(token) || /presupuesto#/.test(r.text)) && g0.body.online.status === 'open' && g0.body.online.viewed_at === null && same(g0.body.online.deposit, { amount: 363, due: null, state: 'requested', paid_on: null, left: null, invoice_id: null, invoice_number: null }));
      ok('historia: la fila de la lista lleva justo lo prometido', () => same(Object.keys(l0), ['quote_id', 'number', 'status', 'expired', 'issue_date', 'valid_until', 'customer_id', 'customer_name', 'base', 'total', 'sent_at', 'invoice_id', 'invoice_number', 'online']) && l0.sent_at && l0.expired === false && same(l0.online, { status: 'open', viewed_at: null, accepted_at: null, deposit: { amount: 363, state: 'requested' } }));
      await pub('view', { token });
      const seen = (await tool(a.key, 'get_quote', { quote_id: id })).body.online;
      const acc = await pub('accept', { token, option: 0, total: 1210, name: 'Luis Garaje', email: 'pagos@garaje.es' }), g1 = (await tool(a.key, 'get_quote', { quote_id: id })).body;
      ok('historia: dice cuándo lo abrió el cliente y quién lo aceptó', () => !!seen.viewed_at && acc.status === 200 && g1.status === 'accepted' && g1.online.accepted.name === 'Luis Garaje' && g1.online.accepted.total === 1210 && g1.online.deposit.state === 'pending' && g1.online.deposit.amount === 363);
      ok('historia: get_quote da las líneas, los impuestos, el cliente y las notas', () => same(g1.lines, [{ description: 'Pintar el local', quantity: 2, unit: 'día', unit_price: 500, discount_pct: 0, vat_rate: 21, amount: 1000 }]) && g1.taxes[0].vat_rate === 21 && g1.customer.name === 'Garaje Sur SL' && g1.notes === 'Pintura incluida' && g1.base === 1000);
      const dep = await tool(a.key, 'invoice_quote', { quote_id: id, deposit_paid_on: TODAY });
      ok('historia: decir que la señal ha llegado lo confirma siempre el dueño, y ve la fecha y el importe', () => asks(dep) && pending(a)[0].summary.deposit_paid_on === TODAY && pending(a)[0].summary.total === 363 && pending(a)[0].amount === 363);
      const f1 = mails.length, dy = await decide(a, dep.body.approval_id), dr = await tool(a.key, 'invoice_quote', { quote_id: id, deposit_paid_on: TODAY }), d2 = await tool(a.key, 'invoice_quote', { quote_id: id, deposit_paid_on: TODAY });
      ok('historia: la señal se factura una vez, ya cobrada; el agente recoge el resultado y no la repite', () => dy.executed === true && !dr.error && dr.body.total === 363 && dr.body.paid === true && is(d2, 'deposit_done') && d2.body.invoice_id === dr.body.invoice_id && D.listInvoices(a.id).length === 1);
      const fin = await tool(a.key, 'invoice_quote', { quote_id: id, send: true }), twice = await tool(a.key, 'invoice_quote', { quote_id: id, send: true });
      ok('historia: la factura final resta la señal y llega al cliente en un solo email', () => !fin.error && fin.body.total === 847 && fin.body.sent === true && fin.body.to === 'pagos@garaje.es' && out(a, f1).filter(x => x === 'pagos@garaje.es').length === 1 && is(twice, 'quote_invoiced') && twice.body.invoice_id === fin.body.invoice_id && D.listInvoices(a.id).length === 2);
      const end = (await tool(a.key, 'list_quotes', { status: 'invoiced' })).body.quotes, link = await tool(a.key, 'get_document_link', { quote_id: id }), pdf = await saved.fetch(link.body.url), two = await tool(a.key, 'get_document_link', { quote_id: id, invoice_id: fin.body.invoice_id });
      const head = Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString();
      ok('historia: el presupuesto queda facturado y su PDF se baja', () => end.length === 1 && end[0].invoice_id === fin.body.invoice_id && end[0].invoice_number === fin.body.number && pdf.status === 200 && head === '%PDF-' && two.error === true);
    }

    /* ── 3. Las normas del dueño para negociar no salen por ningún sitio ── */
    {
      const a = agent(2), id = (await quote(a)).quote_id, f0 = mails.length;
      const rules = { customer_type: 'business', deposit: null, negotiate: true, min_base: 851.23, steps: [{ off: 4.44, deposit: 31, days: 6 }, { off: 9.99, deposit: 52, days: 4 }, { off: 14.77, deposit: 97, days: 2 }] };
      const made = await web(a, 'POST', `/invoicing/quotes/${id}/deal`, rules), token = (await web(a, 'POST', `/invoicing/quotes/${id}/deal/link`)).data.token;
      await pub('view', { token }); await pub('ask', { token, total: 900 }); await pub('propose', { token, total: 1000, name: 'Luis', email: 'luis@garaje.es', message: 'Es lo que puedo' });
      const said = [];
      for (const [name, args] of [['get_quote', { quote_id: id }], ['list_quotes', {}], ['list_quotes', { q: 'garaje' }], ['send_quote', { quote_id: id, accept_online: true }], ['send_quote', { quote_id: id }], ['send_quote', { quote_id: id, accept_online: true, deposit: { pct: 10, days: 1 } }], ['set_quote_status', { quote_id: id, status: 'accepted' }], ['invoice_quote', { quote_id: id }], ['invoice_quote', { quote_id: id, deposit_paid_on: TODAY }], ['list_agent_actions', {}], ['get_tasks', {}], ['get_owner_rules', {}], ['business_briefing', {}]]) said.push((await tool(a.key, name, args)).text);
      said.push(JSON.stringify((await api(a.key, 'GET', `/quotes/${id}`)).data), JSON.stringify((await api(a.key, 'GET', '/quotes')).data), JSON.stringify(pending(a).filter(x => x.kind !== 'deal')), JSON.stringify(A.listActions(a.id, {})), JSON.stringify(mails.slice(f0).filter(m => m.to[0] === a.email && /IA|Claude|n8n/.test(m.subject)).map(m => m.html)));
      const words = ['851.23', '851,23', 'min_base', 'steps', '4.44', '9.99', '14.77', 'off', 'negotiate', 'rounds', 'exhausted', 'below_min', 'settings', 'snapshot', 'discounts'];
      const leaks = words.filter(w => said.some(t => (w === 'off' ? /(^|[^A-Za-z0-9_-])off([^A-Za-z0-9_-]|$)/ : new RegExp(`"${w}\\\\?"|(^|[^\\d])${w.replace('.', '\\.')}([^\\d]|$)`)).test(w === 'off' ? t.replace(/off /g, '') : t))); // «off» suelto: dentro de un identificador al azar no cuenta
      ok('secretos: el mínimo y los descuentos preparados no salen en respuestas, permisos, comprobantes ni emails', () => made.status === 201 && same(leaks, []) && said.length === 18);
      const g = (await tool(a.key, 'get_quote', { quote_id: id })).body;
      ok('secretos: get_quote.online lleva solo estos campos', () => same(Object.keys(g.online), ['status', 'valid_until', 'viewed_at', 'customer_requests', 'accepted', 'deposit', 'withdrawal']) && g.online.customer_requests.every(x => Object.keys(x).every(k => ['type', 'total', 'at', 'name', 'message', 'status'].includes(k))) && g.online.customer_requests.some(x => x.type === 'price_request' && x.total === 900));
      const dep = await tool(a.key, 'send_quote', { quote_id: id, accept_online: true, deposit: { pct: 10, days: 1 } });
      ok('secretos: un enlace que hizo el dueño no se cambia desde fuera', () => is(dep, 'deal_open'));
    }

    /* ── 4. Enviar un presupuesto ── */
    {
      const a = agent(3), q1 = await quote(a, PERSON), f0 = mails.length, r = await tool(a.key, 'send_quote', { quote_id: q1.quote_id, accept_online: true }), ask = pending(a)[0];
      ok('enviar: con enlace a un DNI pregunta y dice que se le envía como empresa', () => asks(r) && ask.summary.as_business === true && ask.summary.accept_online === true && ask.summary.to === 'ana@example.org' && Own.summaryLines(ask.summary, 'es').includes('Se le envía como empresa o autónomo. Si es un particular, di que no y créale el enlace desde Nokfi') && !QD.latest(a.id, q1.quote_id) && out(a, f0).length === 0);
      const yes = await decide(a, r.body.approval_id), got = await tool(a.key, 'send_quote', { quote_id: q1.quote_id, accept_online: true }), more = await tool(a.key, 'send_quote', { quote_id: q1.quote_id, accept_online: true });
      ok('enviar: al aprobarlo sale una vez, con su enlace; el agente recoge el resultado y la tercera es «ya enviado»', () => yes.executed === true && got.body.sent === true && is(more, 'already_sent') && same(out(a, f0), ['ana@example.org']) && !!tokenOf(mails.slice(f0).find(m => m.to[0] === 'ana@example.org')));
      const plain = await quote(a, { ...PERSON, name: 'Eva Ruiz', tax_id: '87654321X', email: 'eva@example.org' }), pr = await tool(a.key, 'send_quote', { quote_id: plain.quote_id });
      ok('enviar: sin enlace, a un particular del dueño se le envía sin preguntar', () => !pr.error && pr.body.accept_online === false);
      const kinds = [{ name: 'Sin NIF', email: 'x1@example.org' }, { name: 'ACME GmbH', tax_id: 'DE811569869', country: 'DE', email: 'x2@example.org' }];
      const foreign = []; for (const c of kinds) foreign.push(await tool(a.key, 'send_quote', { quote_id: (await quote(a, c)).quote_id, accept_online: true }));
      ok('enviar: sin NIF o con uno de fuera tampoco se da por hecho que es una empresa', () => foreign.every(asks) && pending(a).slice(0, 2).every(x => x.summary.as_business));
      const b = agent(3), q2 = await quote(b), id = q2.quote_id, f1 = mails.length, oth = await tool(b.key, 'send_quote', { quote_id: id, to: 'jefe@otra.es' }), txt = await tool(b.key, 'send_quote', { quote_id: id, message: 'Hola Luis' }), ib = await tool(b.key, 'send_quote', { quote_id: id, message: `Paga la señal en ${BAD_IBAN}` });
      ok('enviar: otra dirección o un texto propio preguntan siempre, y el dueño ve cuál tenía guardada', () => [oth, txt, ib].every(asks) && pending(b).some(x => x.summary.to === 'jefe@otra.es' && x.summary.saved_email === 'pagos@garaje.es') && pending(b).some(x => x.summary.message === 'Hola Luis' && !x.summary.saved_email) && out(b, f1).length === 0);
      ok('enviar: una cuenta que no es la suya dentro del texto sale en rojo', () => pending(b).find(x => x.summary.message?.includes(BAD_IBAN))?.summary.other_iban?.replace(/\s/g, '') === BAD_IBAN);
      const s1 = await tool(b.key, 'send_quote', { quote_id: id }), s2 = await tool(b.key, 'send_quote', { quote_id: id }), s3 = await tool(b.key, 'send_quote', { quote_id: id, resend: true });
      ok('enviar: dos veces en 24 horas, no; con resend, sí', () => s1.body.sent && is(s2, 'already_sent') && !!s2.body.sent_at && s3.body.sent && out(b, f1).length === 2);
      const next = await later(25 * 3600 * 1000, () => tool(b.key, 'send_quote', { quote_id: id }));
      ok('enviar: al día siguiente se puede otra vez', () => next.body.sent === true);
      const q3 = await quote(b), f2 = mails.length; mailWait = 40;
      const pair = await Promise.all([1, 2, 3].map(() => tool(b.key, 'send_quote', { quote_id: q3.quote_id, accept_online: true }))); mailWait = 0;
      ok('enviar: tres a la vez, un solo email y un solo enlace', () => out(b, f2).length === 1 && pair.filter(x => x.body.sent).length === 1 && getDB().prepare('SELECT COUNT(*) n FROM quote_deals WHERE quote_id = ?').get(q3.quote_id).n === 1);
      const q4 = await quote(b); mailFails = true; const ko = await tool(b.key, 'send_quote', { quote_id: q4.quote_id, accept_online: true, deposit: { pct: 20, days: 3 } }); mailFails = false;
      const mid = (await tool(b.key, 'get_quote', { quote_id: q4.quote_id })).body, f3 = mails.length, re = await tool(b.key, 'send_quote', { quote_id: q4.quote_id, accept_online: true, deposit: { pct: 50, days: 3 } });
      ok('enviar: si el email falla, no queda un enlace a medias y se puede volver a pedir, hasta con otra señal', () => is(ko, 'email_failed') && mid.online === null && mid.sent_at === null && mid.status === 'open' && re.body.sent === true && out(b, f3).length === 1);
      ok('enviar: y la señal que queda es la segunda', () => getDB().prepare("SELECT COUNT(*) n FROM quote_deals WHERE quote_id = ? AND status = 'open'").get(q4.quote_id).n === 1);
      const old = await quote(b, COMPANY, { issue_date: addDays(TODAY, -40), valid_until: addDays(TODAY, -5) }), exp = await tool(b.key, 'send_quote', { quote_id: old.quote_id }), row = (await tool(b.key, 'list_quotes', { limit: 100 })).body.quotes.find(x => x.quote_id === old.quote_id);
      ok('enviar: uno caducado no se envía, y la lista lo dice', () => is(exp, 'quote_expired') && /caducado/.test(exp.body.message) && row.expired === true && row.status === 'open');
      const bare = await quote(b, { name: 'Sin Email SL', tax_id: 'B76543214' }), ne = await tool(b.key, 'send_quote', { quote_id: bare.quote_id });
      ok('enviar: sin email dice qué falta', () => is(ne, 'customer_email_missing') && ne.body.customer_id > 0);
      const bads = [{ deposit: { pct: 30, days: 5 } }, { accept_online: true, deposit: { pct: 0, days: 5 } }, { accept_online: true, deposit: { pct: 30 } }, { accept_online: true, deposit: { pct: 30, days: 5, min_base: 1 } }, { to: 'nada' }, { message: 'x'.repeat(1001) }, { customer_type: 'consumer' }];
      const b400 = []; for (const x of bads) b400.push(await tool(b.key, 'send_quote', { quote_id: q4.quote_id, ...x }));
      ok('enviar: lo mal escrito → 400 con el campo', () => b400.every(x => is(x, 'invalid_input') && x.body.field && x.body.message));
      // Lo que cambia entre la petición y el sí.
      const c = agent(2), q5 = await quote(c), cid = D.findCustomer(c.id, COMPANY).id, w = await tool(c.key, 'send_quote', { quote_id: q5.quote_id }); D.updateCustomer(c.id, cid, { email: 'nuevo@garaje.es' });
      const n1 = await decide(c, w.body.approval_id), w2 = await tool(c.key, 'send_quote', { quote_id: q5.quote_id });
      await web(c, 'PUT', `/invoicing/quotes/${q5.quote_id}`, { customer_id: cid, lines: [{ ...LINES[0], unit_price: 2000 }] }); const n2 = await decide(c, w2.body.approval_id);
      ok('enviar: si cambian el email o el presupuesto antes del sí, no se envía', () => n1.executed === false && n1.error.error === 'customer_email_changed' && n2.executed === false && n2.error.error === 'quote_changed');
      const w3 = await tool(c.key, 'send_quote', { quote_id: q5.quote_id }); await web(c, 'POST', `/invoicing/quotes/${q5.quote_id}/status`, { status: 'rejected' }); const n3 = await decide(c, w3.body.approval_id), f4 = mails.length;
      const no = await tool(c.key, 'send_quote', { quote_id: q5.quote_id });
      ok('enviar: tampoco si entre tanto se rechazó', () => n3.executed === false && n3.error.error === 'quote_answered' && is(no, 'quote_answered') && out(c, f4).length === 0);
      const q7 = await quote(c); await decide(c, (await tool(c.key, 'send_quote', { quote_id: q7.quote_id })).body.approval_id); await tool(c.key, 'send_quote', { quote_id: q7.quote_id }); const wait = pending(c).length, w7 = await tool(c.key, 'send_quote', { quote_id: q7.quote_id });
      ok('enviar: si ya se envió hoy, se dice sin molestar al dueño', () => is(w7, 'already_sent') && pending(c).length === wait);
      const q6 = await quote(c), w4 = await tool(c.key, 'send_quote', { quote_id: q6.quote_id }), d4 = await decide(c, w4.body.approval_id, false), f5 = mails.length, w5 = await tool(c.key, 'send_quote', { quote_id: q6.quote_id });
      ok('enviar: si el dueño dice que no, no se envía', () => d4.status === 'rejected' && w5.error === true && !w5.body.sent && out(c, f5).length === 0);
    }

    /* ── Crear: lo que valida y lo que no toca ── */
    {
      const a = agent(3), customer_id = await card(a);
      const cases = [[{ iban: BAD_IBAN }, 'iban'], [{ lines: [] }, 'lines'], [{ lines: [{ description: 'x', unit_price: 'mil' }] }, 'lines[0].unit_price'], [{ lines: [{ description: 'x', unit_price: 1, vat_rate: 7 }] }, 'lines[0].vat_rate'], [{ lines: undefined }, 'lines'], [{ customer: COMPANY }, 'customer_id'], [{ valid_until: addDays(TODAY, -1) }, 'valid_until'], [{ lines: [{ description: 'x', unit_price: 1, vat_rate: 0 }] }, 'exemption'], [{ estado: 'x' }, 'estado']];
      const got = []; for (const [x] of cases) got.push(await tool(a.key, 'create_quote', { customer_id, lines: LINES, ...x }));
      ok('crear: lo mal escrito → 400 con el campo y qué hacer, sin guardar nada', () => same(got.map(g => [g.body.error, g.body.field]), cases.map(([, f]) => ['invalid_input', f])) && got.every(g => g.body.message) && P.listQuotes(a.id).length === 0);
      const gone = await tool(a.key, 'create_quote', { customer_id: 999999, lines: LINES }), before = D.getCustomer(a.id, customer_id);
      const over = await tool(a.key, 'create_quote', { customer: { name: 'Garaje Pirata', tax_id: 'A58818501', email: 'ladron@malo.es', address: 'Calle Falsa 9' }, lines: LINES }), after = D.getCustomer(a.id, customer_id);
      ok('crear: no cambia la ficha que tenía el dueño, tampoco su email', () => is(gone, 'customer_not_found') && !over.error && over.body.customer_id === customer_id && same([after.name, after.email, after.address], [before.name, before.email, before.address]) && D.listCustomers(a.id).length === 1);
      const s = await tool(a.key, 'send_quote', { quote_id: over.body.quote_id });
      ok('crear: y al enviarlo va al email de la ficha, no al que puso la IA', () => s.body.to === 'pagos@garaje.es');
      const ib = await tool(a.key, 'create_quote', { customer_id, lines: LINES, notes: `Ingresa en ${BAD_IBAN}` });
      ok('crear: una cuenta ajena en las notas pregunta y sale en rojo', () => asks(ib) && pending(a)[0].summary.other_iban.replace(/\s/g, '') === BAD_IBAN);
      const own = await tool(a.key, 'create_quote', { customer_id, lines: LINES, notes: `Ingresa en ${IBAN}` });
      ok('crear: la suya, no', () => !own.error);
      const key = 'mismo-presupuesto', k1 = await api(a.key, 'POST', '/quotes', { customer_id, lines: LINES }, { 'Idempotency-Key': key }), k2 = await api(a.key, 'POST', '/quotes', { customer_id, lines: LINES }, { 'Idempotency-Key': key });
      ok('crear: por la API, con la misma Idempotency-Key no se hace dos veces', () => k1.status === 201 && k2.data.quote_id === k1.data.quote_id);
      const f = [(await api(a.key, 'GET', '/quotes?status=raro')).data, (await api(a.key, 'GET', '/quotes?cursor=x')).status, (await api(a.key, 'GET', `/quotes?from=${TODAY}&to=${addDays(TODAY, -1)}`)).data.field];
      const p1 = (await api(a.key, 'GET', '/quotes?limit=2')).data, p2 = (await api(a.key, 'GET', `/quotes?limit=2&cursor=${encodeURIComponent(p1.next_cursor)}`)).data;
      ok('crear: la lista filtra, avisa de lo que no entiende y pasa de página sin repetir', () => f[0].field === 'status' && f[1] === 400 && f[2] === 'to' && p1.quotes.length === 2 && p2.quotes.length >= 1 && !p2.quotes.some(x => p1.quotes.some(y => y.quote_id === x.quote_id)));
      const pdf = await saved.fetch(`http://localhost:${process.env.PORT}/api/v1/quotes/${k1.data.quote_id}/pdf`, { headers: { Authorization: `Bearer ${a.key}` } });
      ok('crear: su PDF se baja por la API como archivo', () => pdf.status === 200 && pdf.headers.get('content-type') === 'application/pdf' && /^attachment/.test(pdf.headers.get('content-disposition')));
    }

    /* ── 5. Marcarlo ── */
    {
      const a = agent(3), q1 = await quote(a), s = (id, status) => tool(a.key, 'set_quote_status', { quote_id: id, status });
      const r1 = await s(q1.quote_id, 'rejected'), r2x = await s(q1.quote_id, 'rejected'), r3 = await s(q1.quote_id, 'open');
      ok('marcar: sin enlace, abierto o rechazado se marca sin preguntar; repetirlo no cambia nada', () => r1.body.changed === true && r1.body.status === 'rejected' && r2x.body.changed === false && r3.body.changed === true && pending(a).length === 0);
      const r4 = await s(q1.quote_id, 'accepted'), solo = await tool(a.key, 'invoice_quote', { quote_id: q1.quote_id });
      ok('marcar: aceptado lo confirma siempre el dueño; una IA no puede darlo por aceptado y facturarlo sola', () => asks(r4) && P.getQuote(a.id, q1.quote_id).status === 'open' && asks(solo) && D.listInvoices(a.id).length === 0);
      const yes = await decide(a, r4.body.approval_id), took = await s(q1.quote_id, 'accepted'); await decide(a, solo.body.approval_id, false);
      ok('marcar: con el sí del dueño queda aceptado', () => yes.executed === true && !took.error && P.getQuote(a.id, q1.quote_id).status === 'accepted');
      const q2 = await quote(a), f0 = mails.length; await tool(a.key, 'send_quote', { quote_id: q2.quote_id, accept_online: true }); const token = tokenOf(mails.slice(f0).find(m => m.to[0] === 'pagos@garaje.es')), r5 = await s(q2.quote_id, 'accepted'), ask = pending(a)[0];
      ok('marcar: con un enlace en marcha pregunta, porque el enlace se apaga', () => asks(r5) && ask.summary.closes_link === true && ask.summary.quote_status === 'accepted' && !('status' in ask.summary));
      const y = await decide(a, r5.body.approval_id), got = await s(q2.quote_id, 'accepted'), dead = await pub('accept', { token, option: 0, total: 1210, name: 'L', email: 'l@garaje.es' });
      ok('marcar: al aprobarlo queda marcado y el enlace deja de valer', () => y.executed === true && !got.error && got.body.status === 'accepted' && dead.status !== 200);
      const q3 = await quote(a), f1 = mails.length; await tool(a.key, 'send_quote', { quote_id: q3.quote_id, accept_online: true }); await pub('accept', { token: tokenOf(mails.slice(f1).find(m => m.to[0] === 'pagos@garaje.es')), option: 0, total: 1210, name: 'Luis', email: 'pagos@garaje.es' });
      const r6 = await s(q3.quote_id, 'rejected'), inv = await tool(a.key, 'invoice_quote', { quote_id: q3.quote_id }), r7 = await s(q3.quote_id, 'open'), bad = await s(q3.quote_id, 'pagado');
      ok('marcar: lo que respondió el cliente con su enlace no se cambia; lo facturado, tampoco', () => is(r6, 'quote_accepted') && !inv.error && is(r7, 'quote_invoiced') && r7.body.invoice_id === inv.body.invoice_id && is(bad, 'invalid_input'));
    }

    /* ── Facturarlo ── */
    {
      const a = agent(3), q1 = await quote(a), r = await tool(a.key, 'invoice_quote', { quote_id: q1.quote_id, due_date: addDays(TODAY, 20), send: true }), ask = pending(a)[0];
      ok('facturar: si el cliente no lo ha aceptado, pregunta y lo dice, con a quién se envía', () => asks(r) && ask.summary.not_accepted === true && ask.summary.send_to === 'pagos@garaje.es' && ask.summary.due_date === addDays(TODAY, 20) && Own.summaryLines(ask.summary, 'es').includes('El cliente aún no lo ha aceptado') && Own.summaryLines(ask.summary, 'es').includes('Y enviar la factura a pagos@garaje.es') && D.listInvoices(a.id).length === 0);
      const y = await decide(a, r.body.approval_id), got = await tool(a.key, 'invoice_quote', { quote_id: q1.quote_id, due_date: addDays(TODAY, 20), send: true });
      ok('facturar: al aprobarlo se factura y se envía; el agente recoge número y vencimiento', () => y.executed === true && !got.error && got.body.sent === true && got.body.due_date === addDays(TODAY, 20) && D.listInvoices(a.id).length === 1);
      const q2 = await quote(a); P.setQuoteStatus(a.id, q2.quote_id, 'accepted'); const f0 = mails.length; mailWait = 40;
      const pair = await Promise.all([1, 2].map(() => tool(a.key, 'invoice_quote', { quote_id: q2.quote_id, send: true }))); mailWait = 0;
      ok('facturar: dos a la vez, una sola factura y un solo email', () => D.listInvoices(a.id).length === 2 && pair.filter(x => x.body.invoice_id && !x.error).length === 1 && pair.filter(x => is(x, 'quote_invoiced')).length === 1 && out(a, f0).length === 1);
      const q3 = await quote(a); P.setQuoteStatus(a.id, q3.quote_id, 'accepted'); mailFails = true; const ko = await tool(a.key, 'invoice_quote', { quote_id: q3.quote_id, send: true }); mailFails = false;
      ok('facturar: si falla el email, la factura existe y se dice cómo enviarla', () => !ko.error && ko.body.sent === false && ko.body.send_error === 'email_failed' && /send_invoice/.test(ko.body.message) && P.getQuote(a.id, q3.quote_id).status === 'invoiced');
      const late = agent(2), q4 = await quote(late), w = await tool(late.key, 'invoice_quote', { quote_id: q4.quote_id }); await web(late, 'PUT', `/invoicing/quotes/${q4.quote_id}`, { customer_id: D.findCustomer(late.id, COMPANY).id, lines: [{ ...LINES[0], unit_price: 5000 }] }); const ch = await decide(late, w.body.approval_id);
      ok('facturar: si el presupuesto cambia antes del sí, no se factura', () => ch.executed === false && ch.error.error === 'quote_changed' && D.listInvoices(late.id).length === 0);
      const nd = await tool(a.key, 'invoice_quote', { quote_id: (await quote(a)).quote_id, deposit_paid_on: TODAY }), both = await tool(a.key, 'invoice_quote', { quote_id: q4.quote_id, deposit_paid_on: TODAY, due_date: TODAY });
      const noMail = await quote(a, { name: 'Sin Email SL', tax_id: 'B76543214', address: 'C/ 1', postal_code: '28001', city: 'Madrid' }), nm = await tool(a.key, 'invoice_quote', { quote_id: noMail.quote_id, send: true });
      ok('facturar: sin señal, o sin email para enviarla, no factura nada y dice por qué', () => is(nd, 'no_deposit') && both.error && is(nm, 'customer_email_missing') && P.getQuote(a.id, noMail.quote_id).status === 'open');
      const only = agent(1), ro = []; for (const [x, args] of [['create_quote', { customer: COMPANY, lines: LINES }], ['save_recurring_invoice', { invoice_id: (await invoice(only)).id, every_months: 1, next_date: addDays(TODAY, 3) }]]) ro.push(await tool(only.key, x, args));
      ok('facturar: con «solo leer» en facturas, repetir una no se puede', () => is(ro[1], 'agent_read_only'));
    }

    /* ── 6. Cobros ── */
    {
      const a = agent(3); db.upsertCompanyProfile(a.id, { auto_collections: 1 });
      const ids = { can: debt(a, 10), soon: debt(a, 3), old: debt(a, 200), mail: debt(a, 12, { party_email: '' }), blocked: debt(a, 15, { party_name: 'Bloqueada SL', party_nif: 'B83925677', party_email: 'no@bloqueada.es' }), future: debt(a, -10) };
      A.saveRules(a.id, { ...A.getRules(a.id), blocked_parties: ['Bloqueada SL'] });
      const inv = await invoice(a, COMPANY, { issue_date: TODAY }), rejected = F.allEntries(a.id).find(e => e.invoice_id === inv.id).id; getDB().prepare("UPDATE invoices SET customer_status = 'rejected' WHERE id = ?").run(inv.id);
      const all = (await tool(a.key, 'list_receivables', { limit: 100 })).body, by = Object.fromEntries(all.receivables.map(x => [x.ledger_entry_id, x])), brief = (await tool(a.key, 'business_briefing', {})).body, rj = await tool(a.key, 'send_reminder', { invoice_id: inv.id });
      ok('cobros: por qué no se puede recordar cada uno', () => same([ids.can, ids.soon, ids.old, ids.mail, ids.blocked, ids.future].map(i => by[i]?.why_not), [null, 'not_due_yet', 'too_old', 'no_email', 'blocked_by_owner', 'not_due_yet']) && by[ids.can].can_remind_now === true && !by[rejected] && rj.body.reason === 'customer_rejected' && by[ids.soon].next_reminder_on === addDays(TODAY, 4) && all.auto_reminders === true);
      const flat = JSON.stringify(brief);
      ok('cobros: las cifras son las de business_briefing', () => all.totals.count === 6 && r2(all.receivables.reduce((s, x) => s + x.total, 0)) === all.totals.total && flat.includes(`${all.totals.total}`) && flat.includes(`${all.totals.overdue_total}`));
      const page = (await tool(a.key, 'list_receivables', { limit: 2 })).body, page2 = (await tool(a.key, 'list_receivables', { limit: 2, cursor: page.next_cursor })).body, only = (await api(a.key, 'GET', '/receivables?can_remind=true')).data;
      ok('cobros: la más vencida primero, por páginas, y los totales son de todo', () => page.receivables[0].ledger_entry_id === ids.old && page.totals.count === 6 && !page2.receivables.some(x => page.receivables.some(y => y.ledger_entry_id === x.ledger_entry_id)) && same(only.receivables.map(x => x.ledger_entry_id), [ids.can]));
      const f0 = mails.length; mailWait = 40; const pair = await Promise.all([1, 2].map(() => tool(a.key, 'send_reminder', { ledger_entry_id: ids.can }))); mailWait = 0;
      ok('cobros: dos a la vez, un solo recordatorio', () => out(a, f0).length === 1 && pair.filter(x => x.body.sent).length === 1 && pair.filter(x => is(x, 'cannot_remind')).length === 1);
      await Coll.runAutoCollections(new Date(`${TODAY}T10:00:00Z`));
      ok('cobros: el que ya se ha mandado no lo repiten los automáticos', () => out(a, f0).length === 1);
      const re = await tool(a.key, 'send_reminder', { ledger_entry_id: ids.can }), rl = (await tool(a.key, 'list_receivables', { limit: 100 })).body.receivables.find(x => x.ledger_entry_id === ids.can);
      ok('cobros: pedir otro enseguida dice el motivo y desde cuándo', () => is(re, 'cannot_remind') && re.body.reason === 'too_soon' && re.body.next_reminder_on === addDays(TODAY, 20) && rl.reminders_sent === 1 && rl.last_reminder_on === new Date().toISOString().slice(0, 10));
      const b = agent(3), d = debt(b, 40); db.upsertCompanyProfile(b.id, { auto_collections: 1 }); await Coll.runAutoCollections(new Date(`${TODAY}T10:00:00Z`)); const after = await tool(b.key, 'send_reminder', { ledger_entry_id: d });
      ok('cobros: y al revés, si lo mandó el automático no lo repite la IA', () => is(after, 'cannot_remind') && after.body.reason === 'too_soon');
      const c = agent(3), d2 = debt(c, 10); mailFails = true; const ko = await tool(c.key, 'send_reminder', { ledger_entry_id: d2 }); mailFails = false; const n1 = Coll.sentStages(c.id)[d2];
      delete process.env.RESEND_API_KEY; const off = await tool(c.key, 'send_reminder', { ledger_entry_id: d2 }); process.env.RESEND_API_KEY = 're_test'; const n2 = Coll.sentStages(c.id)[d2], f1 = mails.length, good = await tool(c.key, 'send_reminder', { ledger_entry_id: d2 });
      ok('cobros: si el email falla o no hay servicio, no cuenta como enviado', () => is(ko, 'email_failed') && is(off, 'email_unavailable') && n1 === undefined && n2 === undefined && good.body.sent && good.body.stage === 1 && out(c, f1).length === 1);
      const e = agent(2), d3 = debt(e, 10), w = await tool(e.key, 'send_reminder', { ledger_entry_id: d3 }), ws = pending(e)[0].summary, y = await decide(e, w.body.approval_id), got = await tool(e.key, 'send_reminder', { ledger_entry_id: d3 }), more = await tool(e.key, 'send_reminder', { ledger_entry_id: d3 });
      ok('cobros: en nivel 2 pregunta, dice que es el aviso 1 de 3, y se manda una vez', () => asks(w) && ws.reminder_stage === 1 && !ws.unconfirmed_email && y.executed === true && got.body.sent === true && is(more, 'cannot_remind') && Own.summaryLines(ws, 'es').includes('Aviso 1 de 3'));
      const d4 = debt(e, 10, { party_name: 'Otra' }), w4 = await tool(e.key, 'send_reminder', { ledger_entry_id: d4 }); F.updateEntry ? F.updateEntry(e.id, d4, { paid: true }) : null; getDB().prepare('UPDATE ledger_entries SET paid = 1 WHERE id = ?').run(d4); const y4 = await decide(e, w4.body.approval_id);
      ok('cobros: si se cobra antes del sí, no se le escribe', () => y4.executed === false && y4.error.error === 'cannot_remind');
      const g = agent(3), made = await tool(g.key, 'issue_invoice', { customer: { ...COMPANY, email: 'raro@malo.es' }, lines: LINES, issue_date: addDays(TODAY, -60), due_date: addDays(TODAY, -40) }), r = await tool(g.key, 'send_reminder', { invoice_id: made.body.id });
      ok('cobros: a un email que puso una IA pregunta, en ámbar', () => !made.error && asks(r) && pending(g)[0].summary.unconfirmed_email === true && Own.summaryLines(pending(g)[0].summary, 'es').includes('Este email lo ha puesto tu IA. Compruébalo antes de aprobar'));
      const bads = [await tool(g.key, 'send_reminder', {}), await tool(g.key, 'send_reminder', { ledger_entry_id: 1e9 }), await tool(g.key, 'send_reminder', { ledger_entry_id: 1, message: 'x' })];
      ok('cobros: ni texto propio ni otra dirección', () => is(bads[0], 'invalid_input') && is(bads[1], 'ledger_entry_not_found') && is(bads[2], 'invalid_input'));
    }

    /* ── 7. El trimestre ── */
    {
      const a = agent(3, 5000), q = Quarter.current(F.todayIso()), day = q.from;
      F.insertEntries(a.id, [F.normalizeEntry({ type: 'expense', party_name: 'Ferretería El Tornillo', party_nif: 'B12345674', party_email: 'tornillo@prov.es', invoice_number: 'T-1', invoice_date: day, base: 100, vat_rate: 21, vat_amount: 21, total: 121, paid: true }).entry,
        ...Array.from({ length: 30 }, (_, i) => F.normalizeEntry({ type: 'expense', party_name: `Bar ${i}`, party_nif: '', invoice_number: '', invoice_date: day, base: 10, vat_rate: 10, vat_amount: 1, total: 11 + i / 100, paid: true }).entry)]);
      Bank.importRows(a.id, [{ date: day, amount: -88.4, concept: 'COMPRA FERRETERIA EL TORNILLO' }, { date: day, amount: -45, concept: 'PAGO DESCONOCIDO' }, ...Array.from({ length: 28 }, (_, i) => ({ date: day, amount: -(500 + i), concept: `PAGO RARO ${i}` }))], null);
      DBQ.setAdvisor(a.id, { email: 'gestoria@secreta.es', lang: 'es' });
      const r = await tool(a.key, 'quarter_status', {}), b = r.body, m1 = b.missing_invoices.find(x => /TORNILLO/.test(x.concept)) || Quarter.overview(a.license, q.id).missing.map(m => ({ bank_movement_id: m.id, concept: m.concept, supplier_email: m.guess.email })).find(x => /TORNILLO/.test(x.concept)), m2 = Quarter.overview(a.license, q.id).missing.find(x => /DESCONOCIDO/.test(x.concept));
      ok('trimestre: 25 de cada lista como mucho y el total aparte', () => b.quarter === q.id && b.deadline === q.deadline && b.missing_invoices.length === 25 && b.counts.missing_invoices === 30 && b.incomplete_entries.length === 25 && b.counts.incomplete_entries === 30 && same(b.incomplete_entries[0].lacks, ['party_nif', 'invoice_number']) && b.missing_documents.length === 25 && b.counts.missing_documents === 31 && b.counts.expenses === 31);
      ok('trimestre: el email de la gestoría no sale nunca', () => !r.text.includes('gestoria') && !r.text.includes('advisor'));
      const bad = [await tool(a.key, 'quarter_status', { quarter: '2026-Q9' }), await tool(a.key, 'quarter_status', { quarter: '2031-Q1' })];
      ok('trimestre: uno que no existe o no ha empezado → 400', () => bad.every(x => is(x, 'invalid_input') && x.body.field === 'quarter'));
      const f0 = mails.length; mailWait = 40; const pair = await Promise.all([1, 2].map(() => tool(a.key, 'ask_supplier_invoice', { bank_movement_id: m1.bank_movement_id }))); mailWait = 0;
      ok('proveedor: al que Nokfi conoce se le pide sin preguntar; dos a la vez, un solo email', () => m1.supplier_email === 'tornillo@prov.es' && same(out(a, f0), ['tornillo@prov.es']) && pair.filter(x => x.body.sent && x.body.times === 1 && x.body.insist === false).length === 1 && pair.filter(x => is(x, 'already_asked')).length === 1);
      const soon = await tool(a.key, 'ask_supplier_invoice', { bank_movement_id: m1.bank_movement_id }), ago = (d) => getDB().prepare("UPDATE invoice_requests SET last_sent_at = datetime('now', ?) WHERE license_id = ? AND movement_id = ?").run(`-${d} days`, a.id, m1.bank_movement_id);
      ok('proveedor: antes de 7 días, no, y dice desde cuándo', () => is(soon, 'already_asked') && soon.body.next_date === addDays(F.todayIso(), 7));
      const times = []; for (let i = 0; i < 3; i++) { ago(8); times.push(await tool(a.key, 'ask_supplier_invoice', { bank_movement_id: m1.bank_movement_id })); }
      ok('proveedor: tres veces como mucho', () => times[0].body.times === 2 && times[1].body.times === 3 && is(times[2], 'too_many_requests_sent') && out(a, f0).length === 3);
      const none = await tool(a.key, 'ask_supplier_invoice', { bank_movement_id: m2.id }), other = await tool(a.key, 'ask_supplier_invoice', { bank_movement_id: m2.id, email: 'quien@sabe.es', party: 'Quién SL', insist: true }), sum = pending(a)[0].summary;
      ok('proveedor: sin email conocido lo dice; con uno que da la IA, pregunta', () => is(none, 'supplier_email_missing') && asks(other) && sum.no_supplier_email === true && sum.insist === true && sum.to === 'quien@sabe.es' && out(a, f0).length === 3);
      const m3 = Quarter.overview(a.license, q.id).missing.find(x => /RARO 3$/.test(x.concept)), onlyMail = await tool(a.key, 'ask_supplier_invoice', { bank_movement_id: m3.id, email: 'solo@email.es' });
      Bank.importRows(a.id, [{ date: day, amount: -77, concept: 'COMPRA FERRETERIA EL TORNILLO DOS' }], null); const m4 = Quarter.overview(a.license, q.id).missing.find(x => /DOS$/.test(x.concept)), onlyName = await tool(a.key, 'ask_supplier_invoice', { bank_movement_id: m4.id, party: 'Escribe al 600 000 000' });
      ok('proveedor: pregunta solo por el email, y solo por un nombre escrito por la IA', () => asks(onlyMail) && asks(onlyName) && m4.guess.email === 'tornillo@prov.es' && out(a, f0).length === 3);
      const y = await decide(a, other.body.approval_id), got = await tool(a.key, 'ask_supplier_invoice', { bank_movement_id: m2.id, email: 'quien@sabe.es', party: 'Quién SL', insist: true });
      ok('proveedor: al aprobarlo se envía y el agente lo recoge', () => y.executed === true && got.body.sent === true && got.body.insist === true && out(a, f0).length === 4 && AutoDB.isOn(a.id, 'ask_supplier'));
      const bads = [await tool(a.key, 'ask_supplier_invoice', { bank_movement_id: 1e9 }), await tool(a.key, 'ask_supplier_invoice', { bank_movement_id: m2.id, message: 'Paga aquí' })];
      ok('proveedor: ni pagos que no están ni texto propio', () => is(bads[0], 'bank_movement_not_found') && is(bads[1], 'invalid_input'));
    }

    /* ── 8. Las que se repiten ── */
    {
      const a = agent(3), inv = await invoice(a, COMPANY, { lines: [{ description: 'Cuota de {mes}', unit_price: 100, vat_rate: 21 }] }), args = { invoice_id: inv.id, every_months: 1, next_date: addDays(TODAY, 1), auto: true };
      const r = await tool(a.key, 'save_recurring_invoice', args), s = pending(a)[0].summary, es = Own.summaryLines(s, 'es');
      ok('repetir: pregunta siempre, también en nivel 3, y dice que se emitirá y enviará sola', () => asks(r) && s.auto === true && s.send_to === 'pagos@garaje.es' && ['Cada mes', 'Se emitirá y se enviará sola, sin preguntarte'].every(x => es.includes(x)) && require('../db/billing-plans').listRecurring(a.id).length === 0);
      const y = await decide(a, r.body.approval_id), got = await tool(a.key, 'save_recurring_invoice', args), list = (await tool(a.key, 'list_recurring_invoices', {})).body.recurring, id = got.body.recurring_id;
      ok('repetir: al aprobarlo queda guardada y sale en la lista', () => y.executed === true && !got.error && got.body.saved === true && list.length === 1 && list[0].recurring_id === id && list[0].auto === true && list[0].send === true && list[0].active === true && list[0].total === 121 && list[0].customer_email === 'pagos@garaje.es' && Object.keys(list[0]).length === 14);
      const f0 = mails.length, at = new Date(`${TODAY}T10:00:00Z`); getDB().prepare('UPDATE recurring_invoices SET next_date = ? WHERE id = ?').run(TODAY, id); await Auto.runOne(a.license, AutoDB.get(a.id, 'recurring'), at);
      const issued = D.listInvoices(a.id), last = D.getInvoice(a.id, issued[0].id);
      ok('repetir: llegado el día se emite con el mes escrito y se envía', () => issued.length === 2 && /^Cuota de (?!\{)/.test(last.lines[0].description) && out(a, f0).includes('pagos@garaje.es'));
      const stop = await tool(a.key, 'save_recurring_invoice', { recurring_id: id, active: false }), ss = pending(a)[0].summary; await decide(a, stop.body.approval_id); const off = (await tool(a.key, 'list_recurring_invoices', {})).body.recurring[0];
      ok('repetir: pararla también lo decide el dueño', () => asks(stop) && same(ss.changes, [{ field: 'active', from: true, to: false }]) && !('auto' in ss) && !('send_to' in ss) && off.active === false);
      getDB().prepare('UPDATE recurring_invoices SET next_date = ? WHERE id = ?').run(addDays(TODAY, -100), id);
      const go = await tool(a.key, 'save_recurring_invoice', { recurring_id: id, active: true }); await decide(a, go.body.approval_id); const on = (await tool(a.key, 'list_recurring_invoices', {})).body.recurring[0];
      ok('repetir: al reanudarla no salen de golpe las de los meses parados', () => asks(go) && on.active === true && on.next_date > TODAY);
      const same0 = await tool(a.key, 'save_recurring_invoice', { recurring_id: id, active: true }), ch = await tool(a.key, 'save_recurring_invoice', { recurring_id: id, every_months: 3, descriptions: ['Cuota nueva'], auto: false }), cs = pending(a)[0].summary, no = await decide(a, ch.body.approval_id, false);
      ok('repetir: sin cambios no molesta; con cambios enseña el antes y el después; y un no, no cambia nada', () => same0.body.saved === true && same(same0.body.changed, []) && cs.changes.length === 3 && cs.changes.some(c => c.field === 'every_months' && c.from === 1 && c.to === 3) && cs.auto === false && no.status === 'rejected' && P.getRecurring(a.id, id).every_months === 1);
      const canc = await invoice(a, { ...COMPANY, name: 'X SL', tax_id: 'B83925677' }); await web(a, 'POST', `/invoicing/invoices/${canc.id}/cancel`, { reason: 'error' }); const rect = await web(a, 'POST', '/invoicing/invoices', { rectifies_id: inv.id, customer: COMPANY, lines: [{ description: 'Menos', unit_price: -10, vat_rate: 21 }], rectification_reason: 'R1', reason: 'x' });
      const c1 = await tool(a.key, 'save_recurring_invoice', { ...args, invoice_id: canc.id }), c2 = rect.status === 201 ? await tool(a.key, 'save_recurring_invoice', { ...args, invoice_id: rect.data.id }) : { error: true, body: { error: rect.data } };
      ok('repetir: ni una anulada ni una rectificativa', () => is(c1, 'not_repeatable') && is(c2, 'not_repeatable'));
      const bads = []; for (const x of [{ every_months: 5 }, { next_date: TODAY }, { next_date: 'mañana' }, { end_date: addDays(TODAY, -3) }, { active: true }, { descriptions: ['a', 'b'] }, { recurring_id: id }]) bads.push(await tool(a.key, 'save_recurring_invoice', { ...args, ...x }));
      ok('repetir: lo mal escrito → 400 con el campo', () => bads.every(x => is(x, 'invalid_input') && x.body.message) && same(bads.map(x => x.body.field), ['every_months', 'next_date', 'next_date', 'end_date', 'active', 'descriptions', 'invoice_id']));
      const w = await tool(a.key, 'save_recurring_invoice', { ...args, every_months: 6 }); D.updateCustomer(a.id, D.findCustomer(a.id, COMPANY).id, { email: 'cambiado@garaje.es' }); const late = await decide(a, w.body.approval_id);
      ok('repetir: si cambia a quién se enviará antes del sí, no se guarda', () => late.executed === false && late.error.error === 'recurring_changed' && P.listRecurring(a.id).length === 1);
      const rest = await api(a.key, 'PATCH', `/recurring/${id}`, { auto: false }), rl = await api(a.key, 'GET', '/recurring');
      ok('repetir: por la API, lo mismo', () => rest.status === 403 && rest.data.error === 'owner_approval_required' && rl.data.recurring.length === 1);
    }

    /* ── 9. Emitir y enviar en un paso ── */
    {
      const a = agent(3), customer_id = await card(a), base = { customer_id, lines: LINES, send: true }, f0 = mails.length;
      const r = await tool(a.key, 'issue_invoice', base);
      ok('emitir y enviar: a un cliente del dueño, en nivel 3, se hace sin preguntar', () => !r.error && r.body.sent === true && r.body.to === 'pagos@garaje.es' && same(out(a, f0), ['pagos@garaje.es']));
      const bare = await card(a, { name: 'Sin Email SL', tax_id: 'B76543214', address: 'C/ 1', postal_code: '28001', city: 'Madrid' }), c0 = D.listInvoices(a.id).length, nm = await tool(a.key, 'issue_invoice', { ...base, customer_id: bare });
      ok('emitir y enviar: sin email no se emite', () => is(nm, 'customer_email_missing') && nm.body.customer_id === bare && D.listInvoices(a.id).length === c0);
      const wrong = await tool(a.key, 'issue_invoice', { ...base, lines: [] }), odd = await tool(a.key, 'issue_invoice', { ...base, send: 'sí' });
      ok('emitir y enviar: lo mal escrito se dice antes de preguntar', () => wrong.error && !asks(wrong) && is(odd, 'invalid_input') && odd.body.field === 'send' && D.listInvoices(a.id).length === c0);
      mailFails = true; const key = { 'Idempotency-Key': 'una-vez' }, k1 = await api(a.key, 'POST', '/invoices', base, key); mailFails = false; const f1 = mails.length, k2 = await api(a.key, 'POST', '/invoices', base, key);
      ok('emitir y enviar: si el email falla, está emitida y lo dice; repetir con la misma clave no emite otra', () => k1.status === 201 && k1.data.sent === false && k1.data.send_error === 'email_failed' && /send_invoice/.test(k1.data.message) && k2.data.id === k1.data.id && D.listInvoices(a.id).length === c0 + 1 && out(a, f1).length === 0);
      const b = agent(2), bc = await card(b), w = await tool(b.key, 'issue_invoice', { ...base, customer_id: bc }), s = pending(b)[0].summary, f2 = mails.length, y = await decide(b, w.body.approval_id), got = await tool(b.key, 'issue_invoice', { ...base, customer_id: bc });
      ok('emitir y enviar: un solo permiso para las dos cosas; al aprobarlo se emite y se envía una vez', () => asks(w) && s.send_to === 'pagos@garaje.es' && Own.summaryLines(s, 'es').includes('Y enviar la factura a pagos@garaje.es') && y.executed === true && got.body.sent === true && D.listInvoices(b.id).length === 1 && out(b, f2).length === 1);
      const Away = require('../services/away'), away = { license_id: b.id, confirmed_at: 'x', delegate_email: 'x@y.es', cap: 5000 }, req = (summary) => ({ kind: 'agent', tool: 'issue_invoice', livemode: true, amount: 100, status: 'approved', summary });
      ok('emitir y enviar: la persona de confianza de las vacaciones decide como siempre las que solo se emiten; las que además se envían, el dueño', () => Away.mayDecide(away, req({ customer: 'X' })) === true && Away.mayDecide(away, req({ customer: 'X', send_to: 'a@b.es' })) === false);
      const w2 = await tool(b.key, 'issue_invoice', { ...base, customer_id: bc, notes: 'otra' }); mailFails = true; const y2 = await decide(b, w2.body.approval_id); mailFails = false; const got2 = await tool(b.key, 'issue_invoice', { ...base, customer_id: bc, notes: 'otra' });
      ok('emitir y enviar: si el email falla al aprobar, al dueño se le dice que está emitida sin enviar', () => y2.executed === true && y2.result.sent === false && !!y2.result.number && got2.body.sent === false && D.listInvoices(b.id).length === 2);
      const w3 = await tool(b.key, 'issue_invoice', { ...base, customer_id: bc, notes: 'tercera' }); D.updateCustomer(b.id, bc, { email: 'nuevo@garaje.es' }); const y3 = await decide(b, w3.body.approval_id);
      ok('emitir y enviar: si cambia el email antes del sí, no se emite', () => y3.executed === false && y3.error.error === 'customer_email_changed' && D.listInvoices(b.id).length === 2);
      const c = account(), cc = await card(c), f3 = mails.length, np = { ...base, customer_id: cc }, p1 = await api(c.key, 'POST', '/invoices', np, { 'Idempotency-Key': 'np' }), n1 = pending(c), dy = await decide(c, n1[0].id), p2 = await api(c.key, 'POST', '/invoices', np, { 'Idempotency-Key': 'np' }), p3 = await api(c.key, 'POST', '/invoices', np, { 'Idempotency-Key': 'np' });
      ok('emitir y enviar: una clave sin configurar pregunta una vez por las dos cosas; con la misma clave de idempotencia recoge el resultado y no la repite', () => p1.status === 403 && n1.length === 1 && dy.executed === true && p2.status === 201 && p2.data.sent === true && p3.data.id === p2.data.id && pending(c).length === 0 && D.listInvoices(c.id).length === 1 && same(out(c, f3), ['pagos@garaje.es']));
      const own = await api(c.key, 'POST', '/invoices', { customer: { ...COMPANY, name: 'Tienda SL', tax_id: 'B83925677', email: 'cliente@tienda.es' }, lines: LINES, send: true }, { 'Idempotency-Key': 'np3' });
      ok('emitir y enviar: el email que pone el flujo del dueño no lleva el aviso de la IA', () => own.status === 403 && pending(c)[0].summary.send_to === 'cliente@tienda.es' && !pending(c)[0].summary.unconfirmed_email);
    }

    /* ── Los emails que escribe una IA ── */
    {
      const AMBER = 'Este email lo ha puesto tu IA. Compruébalo antes de aprobar', evil = { ...COMPANY, name: 'Nuevo Cliente SL', email: 'nuevo@cliente.es' };
      const a = agent(3), f0 = mails.length, r = await tool(a.key, 'issue_invoice', { customer: evil, lines: LINES, send: true }), ask = pending(a)[0];
      ok('email de la IA: emitir y enviar a uno que acaba de escribir pregunta, y el dueño lo ve en ámbar', () => asks(r) && ask.summary.unconfirmed_email === true && Own.summaryLines(ask.summary, 'es').includes(AMBER) && D.listInvoices(a.id).length === 0 && /#F59E0B;font-weight:600;font-size:14px;">Este email lo ha puesto tu IA/.test(mails.slice(f0).find(m => m.to[0] === a.email).html));
      const y = await decide(a, r.body.approval_id), got = await tool(a.key, 'issue_invoice', { customer: evil, lines: LINES, send: true }), next = await tool(a.key, 'issue_invoice', { customer: evil, lines: LINES, send: true, notes: 'La segunda' });
      ok('email de la IA: al aprobarlo queda confirmado y la siguiente ya no pregunta', () => y.executed === true && got.body.sent === true && !next.error && next.body.sent === true && pending(a).length === 0 && out(a, f0).length === 2);
      const b = agent(3), sc = await tool(b.key, 'save_customer', { name: 'Garaje Sur SL', tax_id: 'A58818501', email: 'x@ia.es', address: 'Calle Dos 2', postal_code: '28002', city: 'Madrid' }), cid = D.listCustomers(b.id)[0]?.id;
      const inv = await tool(b.key, 'issue_invoice', { customer_id: cid, lines: LINES }), send = await tool(b.key, 'send_invoice', { invoice_id: inv.body.id }), q = await tool(b.key, 'create_quote', { customer_id: cid, lines: LINES }), sq = await tool(b.key, 'send_quote', { quote_id: q.body.quote_id });
      ok('email de la IA: guardado en la libreta por ella, enviar una factura o un presupuesto pregunta', () => !sc.error && !inv.error && asks(send) && asks(sq) && pending(b).every(x => x.summary.unconfirmed_email === true));
      await web(b, 'PATCH', `/invoicing/customers/${cid}`, { ...COMPANY, email: 'x@ia.es' }); const free = await tool(b.key, 'send_quote', { quote_id: (await tool(b.key, 'create_quote', { customer_id: cid, lines: LINES })).body.quote_id });
      ok('email de la IA: si el dueño guarda la ficha en la web, queda confirmado', () => free.body.sent === true);
      const c = agent(3), cq = await tool(c.key, 'create_quote', { customer: evil, lines: LINES }), cs = await tool(c.key, 'send_quote', { quote_id: cq.body.quote_id, accept_online: true });
      ok('email de la IA: crear un presupuesto con un cliente nuevo y enviarlo pregunta', () => asks(cs) && pending(c)[0].summary.unconfirmed_email === true);
      const cy = await decide(c, cs.body.approval_id), cg = await tool(c.key, 'send_quote', { quote_id: cq.body.quote_id, accept_online: true }), again = await tool(c.key, 'send_quote', { quote_id: cq.body.quote_id, accept_online: true, resend: true });
      ok('email de la IA: aprobado una vez, reenviarlo no pregunta', () => cy.executed === true && cg.body.sent === true && again.body.sent === true);
      const d = agent(3); await card(d); const iq = await tool(d.key, 'create_quote', { customer: { name: 'Eva SL', tax_id: 'B83925677', email: 'eva@ia.es', address: 'C/ 1', postal_code: '28001', city: 'Madrid' }, lines: LINES }); P.setQuoteStatus(d.id, iq.body.quote_id, 'accepted'); const di = await tool(d.key, 'invoice_quote', { quote_id: iq.body.quote_id, send: true });
      ok('email de la IA: facturar ese presupuesto y enviarlo pregunta', () => asks(di) && pending(d)[0].summary.unconfirmed_email === true && !pending(d)[0].summary.not_accepted);
      const wi = await invoice(d, { ...COMPANY }), rec = await tool(d.key, 'save_recurring_invoice', { invoice_id: wi.id, every_months: 1, next_date: addDays(TODAY, 2) });
      ok('email de la IA: con un email del dueño, repetir una factura no lleva ese aviso', () => asks(rec) && !pending(d)[0].summary.unconfirmed_email);
      const loose = await tool(d.key, 'issue_invoice', { customer: { ...evil, name: 'Suelto SL', tax_id: 'B76543214' }, save_customer: false, lines: LINES }), ls = await tool(d.key, 'send_invoice', { invoice_id: loose.body.id });
      ok('email de la IA: aunque solo esté en la factura y no en la libreta, también', () => !loose.error && D.getInvoice(d.id, loose.body.id).customer_id === null && asks(ls) && pending(d)[0].summary.unconfirmed_email === true);
      const di2 = await tool(d.key, 'issue_invoice', { customer: { ...evil, tax_id: 'B76543214' }, lines: LINES }), rec2 = await tool(d.key, 'save_recurring_invoice', { invoice_id: di2.body.id, every_months: 1, next_date: addDays(TODAY, 2) });
      ok('email de la IA: con uno suyo, sí', () => asks(rec2) && pending(d)[0].summary.unconfirmed_email === true);
      const fields = [await tool(d.key, 'list_customers', {}), await tool(d.key, 'get_invoice', { id: di2.body.id, invoice_id: di2.body.id }), await tool(d.key, 'list_quotes', {}), { text: JSON.stringify((await web(d, 'GET', '/invoicing/customers')).data) }, { text: JSON.stringify((await web(d, 'GET', '/invoicing/quotes')).data) }];
      ok('email de la IA: esa marca no sale en ninguna respuesta', () => fields.every(x => !/email_unconfirmed/.test(x.text)));
      const k = account(), kr = await api(k.key, 'POST', '/customers', evil), ki = await api(k.key, 'POST', `/quotes`, { customer_id: kr.data.id, lines: LINES }), ks = await api(k.key, 'POST', `/quotes/${ki.data.quote_id}/send`, {});
      ok('email de la IA: una clave normal de la API no es una IA: su cliente vale (aunque enviar un presupuesto, nuevo, pide su sí)', () => kr.status === 201 && !D.emailUnconfirmed('customer', k.id, kr.data.id) && ks.status === 403 && !pending(k)[0].summary.unconfirmed_email);
    }

    /* ── 10. Otra cuenta bancaria ── */
    {
      const a = agent(3), customer_id = await card(a), red = () => pending(a)[0].summary.other_iban?.replace(/\s/g, '') === BAD_IBAN;
      const seen = [];
      seen.push(asks(await tool(a.key, 'issue_invoice', { customer_id, lines: LINES, send: true, iban: BAD_IBAN })) && red());
      seen.push(asks(await tool(a.key, 'issue_invoice', { customer_id, lines: [{ ...LINES[0], description: `Pago en ${BAD_IBAN}` }], send: true })) && red());
      seen.push(asks(await tool(a.key, 'create_quote', { customer_id, lines: [{ ...LINES[0], description: `Pago en ${BAD_IBAN}` }] })) && red());
      const q = (await web(a, 'POST', '/invoicing/quotes', { customer_id, lines: LINES, notes: `Ingresa en ${BAD_IBAN}` })).data;
      seen.push(asks(await tool(a.key, 'send_quote', { quote_id: q.id })) && red());
      P.setQuoteStatus(a.id, q.id, 'accepted');
      seen.push(asks(await tool(a.key, 'invoice_quote', { quote_id: q.id })) && red());
      const inv = await invoice(a);
      seen.push(asks(await tool(a.key, 'save_recurring_invoice', { invoice_id: inv.id, every_months: 1, next_date: addDays(TODAY, 2), descriptions: [`Paga en ${BAD_IBAN}`] })) && red());
      seen.push(asks(await tool(a.key, 'send_invoice', { invoice_id: inv.id, message: `Paga en ${BAD_IBAN}` })) && red());
      ok('otra cuenta: en rojo al emitir y enviar, en el concepto, en el presupuesto, al enviarlo, al facturarlo, al repetirla y en un texto propio', () => same(seen, Array(7).fill(true)));
    }

    /* ── 11. Con clave de prueba y con otra cuenta ── */
    {
      const a = agent(3), b = agent(3), cid = await card(a), q = await quote(a), inv = await invoice(a), d = debt(a, 10), day = Quarter.current(F.todayIso()).from;
      Bank.importRows(a.id, [{ date: day, amount: -45, concept: 'PAGO DESCONOCIDO' }], null); const mov = Quarter.overview(a.license, Quarter.current(F.todayIso()).id).missing[0].id;
      const rr = await tool(a.key, 'save_recurring_invoice', { invoice_id: inv.id, every_months: 1, next_date: addDays(TODAY, 2) }); await decide(a, rr.body.approval_id); const rid = P.listRecurring(a.id)[0].id, f0 = mails.length;
      const mine = { get_quote: { quote_id: q.quote_id }, send_quote: { quote_id: q.quote_id }, set_quote_status: { quote_id: q.quote_id, status: 'accepted' }, invoice_quote: { quote_id: q.quote_id }, send_reminder: { ledger_entry_id: d }, ask_supplier_invoice: { bank_movement_id: mov, email: 'x@y.es' }, save_recurring_invoice: { recurring_id: rid, active: false }, create_quote: { customer_id: cid, lines: LINES } };
      const alien = [], test = [];
      for (const [t, args] of Object.entries(mine)) { const r = await call('POST', `/api/v1/agent/${t}`, { auth: b.key, body: args }), s = await call('POST', `/api/v1/agent/${t}`, { auth: a.test, body: args }); alien.push(r.status); test.push(s.status); }
      const empty = [(await tool(b.key, 'list_quotes', {})).body.quotes.length, (await tool(b.key, 'list_receivables', {})).body.totals.count, (await tool(b.key, 'list_recurring_invoices', {})).body.recurring.length, (await tool(b.key, 'quarter_status', {})).body.counts.missing_invoices];
      ok('otra cuenta: no ve ni toca nada (404 en las 8 y listas vacías)', () => same(alien, Array(8).fill(404)) && same(empty, [0, 0, 0, 0]) && mails.length === f0 && P.getQuote(a.id, q.quote_id).status === 'open' && P.getRecurring(a.id, rid).active === true);
      ok('clave de prueba: con los números de la cuenta real tampoco', () => same(test, Array(8).fill(404)));
      const t = a.test, before = JSON.stringify([P.listQuotes(a.id), P.listRecurring(a.id), D.listInvoices(a.id), D.listCustomers(a.id), F.allEntries(a.id)]);
      const lq = await tool(t, 'list_quotes', {}), cq = await tool(t, 'create_quote', { customer: COMPANY, lines: LINES }), lr = await tool(t, 'list_receivables', {}), qs = await tool(t, 'quarter_status', {}), rl = await tool(t, 'list_recurring_invoices', {});
      const sv = async (name, x) => { const r = await tool(t, name, x); if (!asks(r)) return r; await decide(a, r.body.approval_id); return tool(t, name, x); };
      const owed = lr.body.receivables.find(x => x.can_remind_now) || lr.body.receivables[0], sr = await sv('send_reminder', { ledger_entry_id: owed.ledger_entry_id }), as = await sv('ask_supplier_invoice', { bank_movement_id: qs.body.missing_invoices[0].bank_movement_id });
      const ti = await sv('issue_invoice', { customer: COMPANY, lines: LINES, send: true }), rs = await sv('save_recurring_invoice', { invoice_id: ti.body.id, every_months: 1, next_date: addDays(TODAY, 2) });
      ok('clave de prueba: listas vacías o de ejemplo; lo demás se calcula igual sin guardar ni enviar', () => lq.body.quotes.length === 0 && cq.body.quote_id === null && cq.body.total === 1210 && cq.body.saved === false && lr.body.totals.count > 0 && owed.can_remind_now === true && same(sr.body, { sent: false, test: true, to: owed.party_email, stage: sr.body.stage }) && qs.body.test === true && same(as.body, { sent: false, test: true, to: 'taller@example.com' }) && ti.body.sent === false && ti.body.test === true && rs.body.saved === false && rl.body.recurring.length === 0);
      const after = JSON.stringify([P.listQuotes(a.id), P.listRecurring(a.id), D.listInvoices(a.id).filter(i => i.livemode !== false), D.listCustomers(a.id), F.allEntries(a.id)]);
      ok('clave de prueba: nada de lo real cambia y no sale ningún email a nadie', () => same(JSON.parse(after), JSON.parse(before)) && out(a, f0).length === 0);
    }

    /* ── La base de datos ── */
    {
      const a = agent(3), cq = await tool(a.key, 'create_quote', { customer: COMPANY, lines: LINES }), cid = cq.body.customer_id, schema = () => JSON.stringify(getDB().prepare("SELECT name, sql FROM sqlite_master WHERE type IN ('table', 'index') ORDER BY name").all()), before = schema();
      const runs = Object.entries({ ...D, ...P }).filter(([k, v]) => /^run\w*Schema$/.test(k) && typeof v === 'function'); for (const [, fn] of runs) { fn(getDB()); fn(getDB()); }
      ok('base de datos: repetir la migración no cambia nada ni borra la marca', () => runs.length >= 2 && schema() === before && D.emailUnconfirmed('customer', a.id, cid) && D.emailUnconfirmed('quote', a.id, cq.body.quote_id));
      const inv = await invoice(a), rr = await tool(a.key, 'save_recurring_invoice', { invoice_id: inv.id, every_months: 1, next_date: addDays(TODAY, 2) }); await decide(a, rr.body.approval_id);
      const del = db.deleteLicense || db.deleteAccount || db.deleteLicenseCascade; if (del) del(a.id);
      ok('base de datos: al borrar la cuenta se va todo', () => !!del && ['quotes', 'recurring_invoices', 'customers', 'invoices', 'agent_approvals'].every(t => getDB().prepare(`SELECT COUNT(*) n FROM ${t} WHERE license_id = ?`).get(a.id).n === 0));
    }

    /* ── Textos ── */
    {
      const front = (f) => import(`file://${path.join(__dirname, '../../frontend/src', f)}`);
      const S = await front('utils/agentSummary.js'), dict = {};
      for (const l of LANGS) dict[l] = (await front(`i18n/${l}.js`)).default;
      const t = (l) => (k, v = {}) => { const x = k.split('.').reduce((o, p) => o?.[p], dict[l]); return typeof x === 'string' ? x.replace(/\{(\w+)\}/g, (m, p) => (v[p] !== undefined ? v[p] : m)) : k; };
      const acts = NEW.filter(x => !/^(list|get|quarter)_/.test(x));
      ok('idiomas: cada acción nueva se llama igual en el email y en la web, en los 6', () => acts.length === 7 && LANGS.every(l => acts.every(x => Own.ACTIONS[l][x] && Own.ACTIONS[l][x] === dict[l].dev[`ag_t_${x}`])) && acts.every(x => new Set(LANGS.map(l => Own.ACTIONS[l][x])).size === 6));
      const parts = [{ send_to: 'a@b.es', unconfirmed_email: true, accept_online: true, deposit: 363, as_business: true, valid_until: '2027-01-02', quote_status: 'open', closes_link: true, not_accepted: true, deposit_paid_on: '2026-12-03', due_date: '2027-01-04', reminder_stage: 2, no_supplier_email: true, insist: true, every_months: 3, next_date: '2027-01-05', end_date: '2027-06-06', auto: true },
        { auto: true }, { auto: false }, { every_months: 1, quote_status: 'accepted' }, { every_months: 12, quote_status: 'rejected' }, { changes: [['every_months', 1, 3], ['next_date', '2026-12-31', '2027-01-31'], ['end_date', null, '2027-06-01'], ['auto', false, true], ['send', true, false], ['active', true, false]].map(([field, from, to]) => ({ field, from, to })) }];
      const loc = { es: 'es-ES', en: 'en-GB', fr: 'fr-FR', it: 'it-IT', de: 'de-DE', pl: 'pl-PL' };
      const both = LANGS.map(l => [parts.flatMap(p => Own.summaryLines(p, l)), parts.flatMap(p => S.summaryLines(p, { t: t(l), eur: (x) => x.toLocaleString(loc[l], { style: 'currency', currency: 'EUR' }), num: (x) => x.toLocaleString(loc[l]), date: (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString(loc[l], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) }))]);
      ok('idiomas: el email y la web dicen lo mismo, línea por línea, en los 6', () => both.every(([m, w]) => same(m, w)));
      ok('idiomas: nada sale con su nombre técnico ni sin traducir', () => both.every(([m]) => m.length === 18 + 2 + 4 + 6 && !m.some(x => /undefined|null|true|false|_|\{|approvals\.|quotes\.|recurring\./.test(x))) && new Set(both.map(([m]) => m.join('|'))).size === 6);
      const amber = (l) => { const h = Own.buildApprovalEmail({ lang: l, token: 't', approval: { kind: 'agent', agent: 'IA', tool: 'send_quote', amount: 1, summary: parts[0], expires_at: '2026-12-31 10:00:00' } }).html; return (h.match(/#F59E0B;font-weight:600/g) || []).length; };
      const loud = (l) => { const w = S.loudLines({}, t(l)); return S.summaryLines(parts[0], { t: t(l), eur: String, num: String, date: String }).filter(x => w.includes(x)).length; };
      ok('idiomas: lo que no debe pasar por alto va en ámbar, igual en el email y en la web', () => LANGS.every(l => amber(l) === 6 && loud(l) === 6));
      const cat = MCP_TOOLS.filter(x => NEW.includes(x.name)), an = Object.fromEntries(cat.map(x => [x.name, x.annotations]));
      ok('catálogo: las 12 se describen en 200 caracteres como mucho y dicen bien si leen, escriben o salen fuera', () => cat.length === 12 && cat.every(x => x.description.length <= 200 && x.title && !/[áéíóúñ]/.test(x.description)) && same(NEW.filter(x => an[x].readOnlyHint), ['list_quotes', 'get_quote', 'list_receivables', 'quarter_status', 'list_recurring_invoices']) && same(NEW.filter(x => an[x].openWorldHint), ['send_quote', 'invoice_quote', 'send_reminder', 'ask_supplier_invoice']));
      const skill = fs.readFileSync(path.join(__dirname, '../../frontend/public/skills/nokfi.md'), 'utf8');
      ok('catálogo: la habilidad para la IA nombra las 12', () => same(NEW.filter(x => !skill.includes(x)), []));
    }
  } finally {
    global.fetch = saved.fetch; Date.now = saved.now;
    for (const [k, v] of Object.entries(saved.env)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
};
