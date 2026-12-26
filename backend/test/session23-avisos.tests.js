/**
 * test/session23-avisos.tests.js — S23, pieza 3: los avisos nuevos, la lista de lo que ha pasado, GET /api/v1/events y whats_new.
 *   · Los 19 avisos de antes salen igual; un webhook con tipos concretos no recibe ninguno nuevo.
 *   · Cada uno de los 17 nuevos sale una vez, con quién lo ha hecho; si algo falla o se deshace, ninguno.
 *   · En la lista no entra ningún nombre, importe, email ni texto. 30 días, un máximo por cuenta y se va con ella.
 */
'use strict';

const http = require('http'), fs = require('fs'), path = require('path');

module.exports = async function session23AvisosTests({ call, check, getDB }) {
  const db = require('../db/database'), A = require('../db/agents'), F = require('../db/finance'), D = require('../db/invoicing'), P = require('../db/billing-plans'), W = require('../db/webhooks'), E = require('../db/events'), AutoDB = require('../db/automations');
  const hooks = require('../services/webhooks'), Ev = require('../services/events'), Auto = require('../services/automations'), Coll = require('../services/collections'), M = require('../services/invoicing/model');
  const { createApiKey, revokeApiKey } = require('../db/apikeys');
  const saved = { fetch: global.fetch, error: console.error, env: Object.fromEntries(['RESEND_API_KEY', 'API_RATE_PER_MINUTE', 'WEBHOOKS_ALLOW_HTTP', 'WEBHOOKS_ALLOW_PRIVATE'].map(k => [k, process.env[k]])) };
  const mails = []; let mailFails = false;
  global.fetch = async (url, o) => { if (!String(url).includes('api.resend.com')) throw new Error(`petición no esperada: ${url}`); if (mailFails) return { ok: false, status: 500, json: async () => ({}), text: async () => 'x' }; mails.push(JSON.parse(o.body)); return { ok: true, status: 200, json: async () => ({ id: 'x' }), text: async () => '{}' }; };
  Object.assign(process.env, { RESEND_API_KEY: 're_test', API_RATE_PER_MINUTE: '100000', WEBHOOKS_ALLOW_HTTP: '1', WEBHOOKS_ALLOW_PRIVATE: '1' });
  // Un receptor de verdad: cada cuenta tiene su dirección.
  const got = {}; let answer = 200;
  const srv = http.createServer((q, r) => { let b = ''; q.on('data', d => { b += d; }); q.on('end', () => { (got[q.url] ||= []).push({ raw: b, sign: q.headers['nokfi-signature'], ...JSON.parse(b) }); r.writeHead(answer); r.end(); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const host = `http://127.0.0.1:${srv.address().port}`;

  const TODAY = M.todayMadrid(), { addDays } = M, NOON = new Date(`${TODAY}T11:00:00Z`), IBAN = 'ES6000491500051234567892';
  const NEW = W.NEW_TYPES, OLD = W.EVENT_TYPES.filter(t => !NEW.includes(t));
  let n = 0;
  const account = (plan = 'pro') => {
    const email = `s23a${++n}@example.com`, id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, ?, 'active', 'x')").run(`S23A-BBBB-CCCC-${1000 + n}`, email, plan).lastInsertRowid);
    db.upsertCompanyProfile(id, { company_name: 'Taller Mario', lang: 'es' });
    D.saveBillingProfile(id, { legal_name: 'Taller Mario SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid', phone: '600000000', iban: IBAN });
    return { id, email, get license() { return db.getLicenseById(id); }, web: db.createSession(id).token };
  };
  const withKey = (a, mode, level = 3) => { const k = createApiKey(a.id, 'n8n', { mode }); A.saveProfile(a.id, k.id, { name: 'Claude', levels: { collections: level, expenses: level, invoices: level, taxes: level }, max_amount: 50000 }); return { ...k, auth: k.key }; };
  const hook = (a, events = ['*'], livemode = true) => { const url = `/${a.id}-${++n}`; const e = W.createEndpoint(a.id, { url: host + url, events, livemode }).endpoint; return { ...e, get list() { return got[url] || []; }, get types() { return (got[url] || []).map(x => x.type); } }; };
  /** Cuenta con una clave de nivel 3 y un webhook que lo recibe todo. */
  const full = () => { const a = account(); a.k = withKey(a); a.key = a.k.auth; a.hook = hook(a); return a; };
  const web = (a, method, p, body) => call(method, `/api${p}`, { auth: a.web, body });
  const api = (auth, method, p, body, headers) => call(method, `/api/v1${p}`, { auth, body, headers });
  const tool = async (auth, name, args = {}) => { const r = (await call('POST', '/api/mcp', { auth, body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } } })).data.result; return { error: !!r.isError, body: JSON.parse(r.content[0].text) }; };
  const pub = (action, body) => call('POST', `/api/deals/${action}`, { body });
  const decide = (a, id, approve = true) => web(a, 'POST', `/approvals/agent/${id}`, { approve });
  const json = (x) => JSON.stringify(x);
  const same = (x, y) => json(x) === json(y) || (console.log('   ', json(x)?.slice(0, 900), '\n    ≠', json(y)?.slice(0, 900)), false);
  const ok = (name, fn) => check(`S23A ${name}`, fn);
  const rows = (a) => getDB().prepare('SELECT * FROM event_log WHERE license_id = ? ORDER BY id').all(a.id);
  /** Lo que llega al webhook mientras se hace `fn`. */
  const during = async (a, fn) => { await hooks.idle(); const from = a.hook.list.length; const out = await fn(); await hooks.idle(); return { out, events: a.hook.list.slice(from).sort((x, y) => rank(a, x.id) - rank(a, y.id)) }; };
  // Los envíos van a la vez y pueden llegar cambiados de orden: el orden es el de salida.
  const rank = (a, evt) => getDB().prepare('SELECT MIN(id) i FROM webhook_deliveries WHERE license_id = ? AND event_id = ?').get(a.id, evt).i;
  const brief = (l) => l.map(e => `${e.type}${e.data.source ? `:${e.data.source}` : ''}`);
  const COMPANY = { name: 'Garaje Sur SL', tax_id: 'A58818501', address: 'Calle Dos 2', postal_code: '28002', city: 'Madrid', email: 'pagos@garaje.es' };
  const LINES = [{ description: 'Pintar el local', unit_price: 1000, vat_rate: 21 }];
  const entry = (o = {}) => ({ type: 'expense', party_name: 'Ferretería Sol', invoice_number: `G-${++n}`, invoice_date: TODAY, base: 100, vat_rate: 21, vat_amount: 21, total: 121, ...o });
  const card = async (a, c = COMPANY) => { const r = await web(a, 'POST', '/invoicing/customers', c); return (r.data.customer || r.data).id; };
  const linkOf = async (a, id, deal = { customer_type: 'business' }) => { await web(a, 'POST', `/invoicing/quotes/${id}/deal`, deal); return (await web(a, 'POST', `/invoicing/quotes/${id}/deal/link`)).data.token; };
  const newQuote = async (a, o = {}) => (await web(a, 'POST', '/invoicing/quotes', { customer: COMPANY, lines: LINES, ...o })).data;
  const CONSUMER = { customer_type: 'consumer', consumer: { kind: 'service', by_date: addDays(TODAY, 30), right: 'yes' } };

  try {
    /* ── 1. Lo de antes sigue igual ── */
    {
      ok('antes: los 19 tipos de siempre van primero y en su orden; los 17 nuevos, detrás', () => same(OLD, ['analysis.completed', 'job.completed', 'job.failed', 'quota.threshold', 'fiscal.deadline', 'invoice.issued', 'invoice.cancelled', 'invoice.rejected', 'invoice.accepted', 'invoice.paid', 'invoice.unpaid', 'verifactu.accepted', 'verifactu.rejected', 'cash.low', 'invoice.overdue', 'leak.detected', 'agent.entry_added', 'agent.approval_requested', 'agent.approval_decided'])
        && NEW.length === 17 && same(W.EVENT_TYPES, [...OLD, ...NEW]));
      const a = account(), one = hook(a, ['invoice.issued', 'invoice.paid']), all = hook(a);
      const inv = (await web(a, 'POST', '/invoicing/invoices', { customer: COMPANY, lines: LINES, issue_date: TODAY })).data;
      await web(a, 'POST', `/invoicing/invoices/${inv.id}/send`, {}); await web(a, 'POST', `/invoicing/invoices/${inv.id}/status`, { status: 'paid' }); await web(a, 'POST', '/ledger', { entries: [entry()] }); await hooks.idle();
      ok('antes: un webhook con tipos concretos no recibe ninguno nuevo; el de «todos», sí', () => same(one.types.sort(), ['invoice.issued', 'invoice.paid']) && ['customer.created', 'invoice.sent', 'ledger.entries_created'].every(t => all.types.includes(t)));
      const e = one.list.find(x => x.type === 'invoice.issued');
      ok('antes: el cuerpo de invoice.issued es el mismo, campo a campo y sin `source`', () => same([Object.keys(e).slice(2), Object.keys(e.data)], [['id', 'type', 'created_at', 'livemode', 'data'], ['id', 'number', 'kind', 'status', 'issue_date', 'due_date', 'base', 'vat_amount', 'total', 'currency', 'customer', 'customer_status', 'paid', 'paid_at', 'rectifies_id']]) && e.data.id === inv.id && e.data.total === 1210);
      const secret = W.getEndpoint(a.id, one.id, { withSecret: true }).secret;
      ok('antes: la firma se comprueba igual', () => one.list.every(x => hooks.verifySignature(secret, x.sign, x.raw)) && !hooks.verifySignature('otro', e.sign, e.raw));
      for (const t of OLD) hooks.emit(a.id, t, { cosa: 1, agent: 'X' }); await hooks.idle();
      ok('antes: ninguno de los 19 cambia lo que lleva', () => OLD.every(t => all.list.filter(x => x.type === t).some(x => json(x.data) === '{"cosa":1,"agent":"X"}')));
      answer = 500; const bad = hook(a, ['customer.updated']); hooks.emit(a.id, 'customer.updated', {}); await hooks.idle();
      const d = () => getDB().prepare('SELECT status, attempts FROM webhook_deliveries WHERE endpoint_id = ? ORDER BY id DESC').get(bad.id), first = d();
      getDB().prepare('UPDATE webhook_endpoints SET failure_streak = 19 WHERE id = ?').run(bad.id); getDB().prepare("UPDATE webhook_deliveries SET attempts = ?, next_attempt_at = datetime('now', '-1 second') WHERE endpoint_id = ?").run(hooks.MAX_ATTEMPTS - 1, bad.id);
      await hooks.processDue(); await hooks.idle(); answer = 200;
      ok('antes: un aviso nuevo también se reintenta y, tras 20 perdidos, el webhook se desactiva', () => first.status === 'pending' && first.attempts === 1 && d().status === 'failed' && W.getEndpoint(a.id, bad.id).disabled_reason === 'too_many_failures');

      const quiet = account(), mini = account('mini'), revoked = account(); createApiKey(mini.id, 'x'); revokeApiKey(revoked.id, createApiKey(revoked.id, 'x').id);
      for (const x of [quiet, mini, revoked]) await web(x, 'POST', '/ledger', { entries: [entry()] });
      ok('la lista: sin clave ni webhook, en el plan Mini o con la clave revocada no se apunta nada', () => [quiet, mini, revoked].every(x => F.allEntries(x.id).length === 1 && rows(x).length === 0));
      ok('la lista: con un webhook activo, sí, y con el mismo número que el aviso', () => { const l = rows(a), sent = new Set(all.list.map(x => x.id)); return l.length > 5 && l.filter(r => r.type !== 'customer.updated').every(r => sent.has(r.event_id)); });
    }

    /* ── 2. Cada aviso, con quien lo hace, una vez ── */
    {
      const a = full(), p = '/invoicing';
      const step = async (name, fn, want, more = () => true) => { const { out, events } = await during(a, fn); ok(`${name} → ${want.join(', ') || 'nada'}`, () => (same(brief(events), want) && more(events, out)) || (console.log(json(out)?.slice(0, 400)), false)); return out; };
      const cust = (await step('web: cliente nuevo', () => web(a, 'POST', `${p}/customers`, COMPANY), ['customer.created:owner'], ([e], r) => same(e.data, { customer_id: (r.data.customer || r.data).id, name: 'Garaje Sur SL', tax_id: 'A58818501', email: 'pagos@garaje.es', source: 'owner' }))).data, cid = (cust.customer || cust).id;
      await step('web: cambiar un cliente', () => web(a, 'PATCH', `${p}/customers/${cid}`, { city: 'Getafe', name: COMPANY.name }), ['customer.updated:owner'], ([e]) => same(e.data, { customer_id: cid, name: 'Garaje Sur SL', changed: ['city'], source: 'owner' }));
      await step('web: guardar un cliente sin cambios', () => web(a, 'PATCH', `${p}/customers/${cid}`, { city: 'Getafe' }), []);
      await step('API: cliente nuevo', () => api(a.key, 'POST', '/customers', { name: 'Ana Pérez' }), ['customer.created:agent'], ([e]) => e.data.agent === 'Claude');
      await step('MCP: cambiar un cliente', () => tool(a.key, 'save_customer', { customer_id: cid, address: 'Calle Tres 3' }), ['customer.updated:agent'], ([e]) => same(e.data.changed, ['address']));
      const gone = await card(a, { name: 'Para borrar' }); await hooks.idle();
      await step('web: borrar un cliente', () => web(a, 'DELETE', `${p}/customers/${gone}`), ['customer.deleted:owner'], ([e]) => same(e.data, { customer_id: gone, source: 'owner' }));
      await step('web: borrar uno que no existe', () => web(a, 'DELETE', `${p}/customers/999999`), []);

      const ids = (await step('web: tres apuntes de una vez', () => web(a, 'POST', '/ledger', { entries: [entry(), entry({ type: 'income', total: 242, base: 200, vat_amount: 42 }), entry()] }), ['ledger.entries_created:owner'], ([e], r) => same(e.data, { ledger_entry_ids: r.data.ids, count: 3, type: 'mixed', total: 0, source: 'owner' }))).data.ids;
      const added = (await step('MCP: apuntar un gasto; el aviso de antes sale también', () => tool(a.key, 'add_ledger_entries', { entries: [entry()] }), ['ledger.entries_created:agent', 'agent.entry_added'], ([e, old]) => same(e.data.ledger_entry_ids, old.data.ledger_entry_ids) && e.data.type === 'expense' && e.data.total === 121)).body.ledger_entry_ids[0];
      await step('web: corregir un apunte', () => web(a, 'PATCH', `/ledger/${ids[0]}`, { concept: 'Pintura', category: '' }), ['ledger.entry_updated:owner'], ([e]) => same(e.data, { ledger_entry_id: ids[0], type: 'expense', party_name: 'Ferretería Sol', total: 121, paid: true, changed: ['concept'], source: 'owner' }));
      await step('web: guardar un apunte sin cambios', () => web(a, 'PATCH', `/ledger/${ids[0]}`, { concept: 'Pintura' }), []);
      await step('web: un cambio que no vale', () => web(a, 'PATCH', `/ledger/${ids[0]}`, { invoice_date: '2026-02-30' }), []);
      await step('MCP: marcar como cobrado un apunte del libro', () => tool(a.key, 'mark_entry_paid', { ledger_entry_id: ids[1] }), ['ledger.entry_updated:agent'], ([e]) => same(e.data.changed, ['paid', 'paid_at']) && e.data.paid === true);
      const fix = await step('MCP: pedir permiso para corregir un apunte', () => tool(a.key, 'update_ledger_entry', { ledger_entry_id: ids[0], concept: 'Pintura blanca' }), ['agent.approval_requested']);
      await step('web: el dueño dice que sí; lo pidió la clave', () => decide(a, fix.body.approval_id), ['ledger.entry_updated:agent', 'agent.approval_decided'], ([e]) => e.data.agent === 'Claude' && same(e.data.changed, ['concept']));
      await step('MCP: deshacer su apunte', () => tool(a.key, 'undo_agent_entry', { ledger_entry_id: added }), ['ledger.entry_deleted:agent']);
      await step('web: borrar un apunte', () => web(a, 'DELETE', `/ledger/${ids[2]}`), ['ledger.entry_deleted:owner'], ([e]) => e.data.ledger_entry_id === ids[2] && e.data.party_name === 'Ferretería Sol' && e.data.total === 121 && /^G-/.test(e.data.invoice_number));

      const inv = (await step('web: emitir una factura no avisa además como apunte nuevo', () => web(a, 'POST', `${p}/invoices`, { customer_id: cid, lines: LINES, issue_date: TODAY }), ['invoice.issued'])).data;
      await step('web: enviarla', () => web(a, 'POST', `${p}/invoices/${inv.id}/send`, {}), ['invoice.sent:owner'], ([e]) => same(e.data, { invoice_id: inv.id, number: inv.number, customer: 'Garaje Sur SL', total: 1210, to: 'pagos@garaje.es', format: null, source: 'owner' }));
      await step('MCP: enviarla otra vez, con la factura electrónica', () => tool(a.key, 'send_invoice', { invoice_id: inv.id, resend: true, format: 'ubl' }), ['invoice.sent:agent'], ([e]) => e.data.format === 'ubl');
      mailFails = true; console.error = () => {};
      await step('web: el email falla', () => web(a, 'POST', `${p}/invoices/${inv.id}/send`, {}), []);
      mailFails = false; console.error = saved.error;
      const lid = D.getInvoice(a.id, inv.id).ledger_entry_id;
      await step('web: cobrarla desde el libro avisa como factura, no como apunte cambiado', () => web(a, 'PATCH', `/ledger/${lid}`, { paid: true }), ['invoice.paid']);
      await step('web: y si a la vez cambia la categoría, de eso sí', () => web(a, 'PATCH', `/ledger/${lid}`, { paid: false, category: 'Obras' }), ['invoice.unpaid', 'ledger.entry_updated:owner'], ([, e]) => same(e.data.changed, ['category']));
      await step('web: borrar el apunte de una factura no se puede', () => web(a, 'DELETE', `/ledger/${lid}`), []);
      await step('web: anularla', () => web(a, 'POST', `${p}/invoices/${inv.id}/cancel`, { reason: 'Error' }), ['invoice.cancelled']);

      const q = await step('web: presupuesto nuevo', () => newQuote(a, { customer: undefined, customer_id: cid }), ['quote.created:owner'], ([e], r) => same(e.data, { quote_id: r.id, number: r.number, customer_id: cid, customer: 'Garaje Sur SL', base: 1000, total: 1210, valid_until: r.valid_until, source: 'owner' }));
      await step('web: cambiarlo no es crear otro', () => web(a, 'PUT', `${p}/quotes/${q.id}`, { customer_id: cid, lines: LINES, notes: 'Hola' }), []);
      await step('web: aceptado a mano', () => web(a, 'POST', `${p}/quotes/${q.id}/status`, { status: 'accepted' }), ['quote.accepted:owner'], ([e]) => same(e.data, { quote_id: q.id, number: q.number, customer_id: cid, customer: 'Garaje Sur SL', base: 1000, total: 1210, online: false, deposit: null, source: 'owner' }));
      await step('web: aceptado otra vez', () => web(a, 'POST', `${p}/quotes/${q.id}/status`, { status: 'accepted' }), []);
      await step('web: vuelve a estar abierto', () => web(a, 'POST', `${p}/quotes/${q.id}/status`, { status: 'open' }), []);
      await step('MCP: rechazado', () => tool(a.key, 'set_quote_status', { quote_id: q.id, status: 'rejected' }), ['quote.declined:agent'], ([e]) => same(e.data, { quote_id: q.id, number: q.number, customer: 'Garaje Sur SL', total: 1210, online: false, source: 'agent', agent: 'Claude' }));
      const cq = await step('MCP: presupuesto nuevo', () => tool(a.key, 'create_quote', { customer_id: cid, lines: LINES }), ['quote.created:agent']);
      await step('MCP: enviarlo', () => tool(a.key, 'send_quote', { quote_id: cq.body.quote_id }), ['quote.sent:agent'], ([e]) => e.data.to === 'pagos@garaje.es' && e.data.accept_online === false && e.data.base === 1000);
      const yes = await step('MCP: marcarlo como aceptado lo decide siempre el dueño', () => tool(a.key, 'set_quote_status', { quote_id: cq.body.quote_id, status: 'accepted' }), ['agent.approval_requested']);
      await step('web: al aprobarlo sale el aviso, y lo pidió la clave', () => decide(a, yes.body.approval_id), ['quote.accepted:agent', 'agent.approval_decided'], ([e]) => e.data.agent === 'Claude' && e.data.online === false);
      await step('MCP: facturarlo', () => tool(a.key, 'invoice_quote', { quote_id: cq.body.quote_id }), ['invoice.issued', 'quote.invoiced:agent'], ([i, e]) => same(e.data, { quote_id: cq.body.quote_id, number: cq.body.number, invoice_id: i.data.id, invoice_number: i.data.number, total: 1210, source: 'agent', agent: 'Claude' }));
      await step('MCP: facturarlo otra vez', () => tool(a.key, 'invoice_quote', { quote_id: cq.body.quote_id }), []);
      ok('en la lista queda qué clave lo hizo', () => rows(a).filter(r => r.source === 'agent').every(r => r.key_id === a.k.id) && rows(a).filter(r => r.source === 'owner').every(r => r.key_id === null) && rows(a).filter(r => r.source === 'agent').length > 8);

      // El cliente, con su enlace.
      const q2 = await newQuote(a), token = await linkOf(a, q2.id, { ...CONSUMER, deposit: { pct: 30, days: 5 } });
      await step('cliente: abre su enlace', () => pub('view', { token }), ['quote.viewed:customer'], ([e]) => e.data.valid_until === q2.valid_until && e.data.total === 1210);
      await step('cliente: lo abre otra vez', () => pub('view', { token }), []);
      await step('cliente: acepta un total que no es', () => pub('accept', { token, option: 0, total: 1, name: 'Luis', email: 'luis@garaje.es' }), []);
      await step('cliente: acepta', () => pub('accept', { token, option: 0, total: 1210, name: 'Luis', email: 'luis@garaje.es' }), ['quote.accepted:customer'], ([e]) => e.data.online === true && same(e.data.deposit, { amount: 363, due: addDays(TODAY, 5) }) && !json(e).includes('luis@'));
      await step('cliente: se echa atrás', () => pub('withdraw', { token, name: 'Luis', email: 'luis@garaje.es' }), ['quote.withdrawn:customer'], ([e]) => same(e.data, { quote_id: q2.id, number: q2.number, customer: 'Garaje Sur SL', total: 1210, refund_by: addDays(TODAY, 14), source: 'customer' }));
      const q3 = await newQuote(a), t3 = await linkOf(a, q3.id); await hooks.idle();
      await step('cliente: dice que no', () => pub('decline', { token: t3 }), ['quote.declined:customer'], ([e]) => e.data.online === true);
      await web(a, 'PATCH', `${p}/customers/${cid}`, { email: '' }); const q5 = await newQuote(a, { customer: undefined, customer_id: cid }), t5 = await linkOf(a, q5.id);
      await step('cliente: al aceptar completa el email que faltaba en su ficha', () => pub('accept', { token: t5, option: 0, total: 1210, name: 'Luis', email: 'luis@garaje.es' }), ['customer.updated:customer', 'quote.accepted:customer'], ([e]) => same(e.data.changed, ['email']));

      // Las automatizaciones.
      const base = await web(a, 'POST', `${p}/invoices`, { customer: { ...COMPANY, email: 'pagos@garaje.es' }, lines: LINES, issue_date: TODAY }), rec = (await web(a, 'POST', `${p}/recurring`, { from_invoice_id: base.data.id, every_months: 1, next_date: addDays(TODAY, 5), auto: true, send: true })).data;
      getDB().prepare('UPDATE recurring_invoices SET next_date = ? WHERE id = ?').run(TODAY, rec.id);
      const run = () => Auto.runOne(a.license, AutoDB.get(a.id, 'recurring'), NOON);
      await step('automatización: la factura que se repite se emite y se envía', run, ['invoice.issued', 'invoice.sent:automation'], ([i, s]) => s.data.invoice_id === i.data.id);
      F.insertEntries(a.id, [F.normalizeEntry({ ...entry({ type: 'income', party_name: 'Garaje Sur SL', party_email: 'pagos@garaje.es' }), paid: false, invoice_date: addDays(TODAY, -40), due_date: addDays(TODAY, -10) }).entry]);
      db.upsertCompanyProfile(a.id, { auto_collections: true });
      await step('automatización: el recordatorio de cobro de siempre', () => Coll.runAutoCollections(NOON), ['invoice.reminder_sent:automation'], ([e]) => e.data.stage === 1 && e.data.days_overdue === 10 && e.data.invoice_id === null && e.data.to === 'pagos@garaje.es' && e.data.total === 121 && e.data.ledger_entry_id > 0);
      await step('automatización: no se repite', () => Coll.runAutoCollections(NOON), []);
      db.upsertCompanyProfile(a.id, { auto_collections: false });
      const late = F.insertEntries(a.id, [F.normalizeEntry({ ...entry({ type: 'income', party_name: 'Garaje Sur SL', party_email: 'pagos@garaje.es' }), paid: false, invoice_date: addDays(TODAY, -40), due_date: addDays(TODAY, -10) }).entry])[0]; await hooks.idle();
      let r = await tool(a.key, 'send_reminder', { ledger_entry_id: late });
      if (r.body.approval_id) { await decide(a, r.body.approval_id); }
      await hooks.idle();
      ok('MCP: el recordatorio que pide una clave', () => a.hook.list.filter(e => e.type === 'invoice.reminder_sent' && e.data.ledger_entry_id === late).map(e => e.data.source).join() === 'agent');
      ok('han salido los 17 menos los dos que cuenta la historia de abajo', () => same(NEW.filter(t => !a.hook.types.includes(t)), ['quote.proposal', 'quote.deposit_paid']));
      ok('ninguno se repite', () => new Set(a.hook.list.map(e => e.id)).size === a.hook.list.length);
    }

    /* ── 3. La historia de un presupuesto ── */
    const STORY = ['customer.created', 'quote.created', 'quote.sent', 'quote.viewed', 'quote.proposal', 'quote.accepted', 'invoice.issued', 'invoice.paid', 'quote.deposit_paid', 'invoice.issued', 'quote.invoiced', 'invoice.sent', 'invoice.paid'];
    {
      const a = full(), p = '/invoicing', from = mails.length;
      const q = await newQuote(a);
      await web(a, 'POST', `${p}/quotes/${q.id}/deal`, { customer_type: 'business', deposit: { pct: 30, days: 5 }, negotiate: true, min_base: 777.77, steps: [{ off: 5, deposit: 50, days: 3 }] });
      await web(a, 'POST', `${p}/quotes/${q.id}/send`, { link: true });
      const token = /presupuesto#([\w-]{43})/.exec(mails.slice(from).find(m => m.to[0] === 'pagos@garaje.es')?.html || '')?.[1], TEXT = 'Es lo que puedo, de verdad';
      await pub('view', { token }); await pub('ask', { token, total: 900 }); await pub('ask', { token, total: 800 });
      const pr = await pub('propose', { token, total: 900, name: 'Luisa Fernanda', email: 'luisa@garaje.es', message: TEXT });
      const deal = await web(a, 'GET', `${p}/quotes/${q.id}/deal`);
      const acc = await pub('accept', { token, option: 0, total: 1210, name: 'Luisa Fernanda', email: 'luisa@garaje.es' });
      const dep = await web(a, 'POST', `${p}/quotes/${q.id}/deal/deposit`, { date: TODAY }), inv = await web(a, 'POST', `${p}/quotes/${q.id}/invoice`), sent = await web(a, 'POST', `${p}/invoices/${inv.data.id}/send`, {}), paid = await web(a, 'POST', `${p}/invoices/${inv.data.id}/status`, { status: 'paid' });
      await hooks.idle(); a.hook.list.sort((x, y) => rank(a, x.id) - rank(a, y.id));
      const feed = (await api(a.key, 'GET', '/events')).data, news = (await tool(a.key, 'whats_new')).body;
      ok('historia: todos los pasos han ido bien', () => !!token && pr.status === 201 && acc.status === 200 && dep.status === 201 && inv.status === 201 && sent.status === 200 && paid.status === 200 || (console.log(pr.data, acc.data, dep.data, inv.data, json(deal.data).slice(0, 300)), false));
      ok('historia: por webhook, en orden', () => same(a.hook.types, STORY));
      ok('historia: por GET /events, los mismos números y en el mismo orden', () => same(feed.events.map(e => [e.id, e.type]), a.hook.list.map(e => [e.id, e.type])) && feed.has_more === false);
      ok('historia: por whats_new, igual', () => same(news.events, feed.events));
      const ev = Object.fromEntries(a.hook.list.map(e => [e.type, e.data])), first = a.hook.list.find(e => e.type === 'invoice.issued').data;
      ok('historia: la propuesta dice el precio que hay y el que propone', () => same(ev['quote.proposal'], { quote_id: q.id, number: q.number, customer: 'Garaje Sur SL', total: 1210, proposed_total: 900, source: 'customer' }));
      ok('historia: la señal, con su factura', () => same(ev['quote.deposit_paid'], { quote_id: q.id, number: q.number, amount: 363, invoice_id: first.id, invoice_number: first.number, source: 'owner' }) && ev['quote.invoiced'].total === 847);
      ok('historia: ningún aviso lleva el mínimo del dueño, su IBAN, el enlace ni lo que escribe el cliente', () => { const t = a.hook.list.filter(e => NEW.includes(e.type)).map(e => e.raw).join() + json(feed) + json(news); return !['777.77', 'min_base', IBAN, token, TEXT, 'steps', 'luisa@'].some(x => t.includes(x)); });
      ok('historia: cada aviso trae el presupuesto como está ahora', () => feed.events.filter(e => e.type.startsWith('quote.')).every(e => same(e.object, { type: 'quote', id: q.id, number: q.number, customer: 'Garaje Sur SL', total: 1210, status: 'invoiced' })));

      // Si algo falla a medias, no se ha avisado de nada.
      const q2 = await newQuote(a, { customer: undefined, customer_id: q.customer_id }), t2 = await linkOf(a, q2.id, { customer_type: 'business', deposit: { pct: 30, days: 5 } }); await pub('accept', { token: t2, option: 0, total: 1210, name: 'Luisa', email: 'luisa@garaje.es' });
      const QD = require('../db/quote-deals'), real = QD.saveDeposit; QD.saveDeposit = () => { throw new Error('disco lleno'); }; console.error = () => {};
      const before = rows(a).length, broken = await during(a, () => web(a, 'POST', `${p}/quotes/${q2.id}/deal/deposit`, { date: TODAY })); QD.saveDeposit = real; console.error = saved.error;
      ok('si la señal se deshace a medias, no sale ningún aviso ni queda en la lista', () => broken.out.status === 500 && broken.events.length === 0 && rows(a).length === before && P.getQuote(a.id, q2.id).status === 'accepted');
      const again = await during(a, () => web(a, 'POST', `${p}/quotes/${q2.id}/deal/deposit`, { date: TODAY }));
      ok('y al repetirlo salen los tres', () => same(again.events.map(e => e.type), ['invoice.issued', 'invoice.paid', 'quote.deposit_paid']));
      // Un aviso dado dentro de una transacción suelta tampoco se adelanta.
      const loose = await during(a, () => { try { getDB().transaction(() => { hooks.emit(a.id, 'invoice.sent', { invoice_id: 1 }); throw new Error('x'); })(); } catch { /* se deshace */ } });
      ok('dentro de una transacción que se deshace no se envía nada', () => loose.events.length === 0 && rows(a).at(-1).type === 'quote.deposit_paid');

      // together(): esperan a que todo acabe bien, haya transacción o no.
      const seenIn = [], wait = await during(a, () => { const n0 = rows(a).length; Ev.together(() => { hooks.emit(a.id, 'customer.deleted', { customer_id: 1 }); seenIn.push(rows(a).length - n0); }); seenIn.push(rows(a).length - n0); try { Ev.together(() => { hooks.emit(a.id, 'customer.deleted', { customer_id: 2 }); throw new Error('x'); }); } catch { /* se deshace */ } });
      ok('los avisos de una operación esperan a que acabe; si falla, no salen', () => same(seenIn, [0, 1]) && wait.events.length === 1 && wait.events[0].data.customer_id === 1);

      /* ── 9. Un aviso que falla no tumba nada ── */
      console.error = () => {};
      getDB().exec("CREATE TRIGGER roto1 BEFORE INSERT ON event_log BEGIN SELECT RAISE(ABORT, 'roto'); END; CREATE TRIGGER roto2 BEFORE INSERT ON webhook_deliveries BEGIN SELECT RAISE(ABORT, 'roto'); END;");
      const q3 = await newQuote(a, { customer: undefined, customer_id: q.customer_id }), t3 = await linkOf(a, q3.id, { customer_type: 'business', deposit: { pct: 30, days: 5 } });
      const y = await pub('accept', { token: t3, option: 0, total: 1210, name: 'Luisa', email: 'luisa@garaje.es' }), dp = await web(a, 'POST', `${p}/quotes/${q3.id}/deal/deposit`, { date: TODAY }), pay = await web(a, 'POST', `${p}/invoices/${dp.data.invoice?.id}/status`, { status: 'unpaid' });
      getDB().exec('DROP TRIGGER roto1');
      const half = await web(a, 'POST', '/ledger', { entries: [entry()] }), kept = rows(a).at(-1);
      getDB().exec('DROP TRIGGER roto2');
      const odd = { get total() { throw new Error('dato raro'); } }, circular = {}; circular.x = circular;
      const outs = [hooks.emit(a.id, 'invoice.sent', odd), hooks.emit(a.id, 'quote.created', circular), hooks.emit(a.id, 'ledger.entries_created', null), hooks.emit(a.id, 'customer.updated', { changed: 'x', customer_id: 'DROP' }), hooks.emit(999999, 'invoice.sent', {})]; await hooks.idle();
      console.error = saved.error;
      ok('con la lista y los envíos rotos, el presupuesto se acepta y la señal se cobra', () => y.status === 200 && dp.status === 201 && pay.status === 200 && P.getQuote(a.id, q3.id).status === 'accepted');
      ok('con los envíos rotos, la lista sigue', () => half.status === 201 && kept.type === 'ledger.entries_created');
      ok('un aviso con datos raros no lanza nunca', () => outs.length === 5 && rows(a).at(-1).ref_json === '{}');
    }

    /* ── 4. Lo que no puede entrar en la lista ── */
    {
      const a = full(), LOUD = { name: 'Nombre Secreto SL', customer: { name: 'Nombre Secreto SL', email: 'secreto@correo.es', tax_id: 'A58818501' }, party_name: 'Nombre Secreto SL', client: 'Nombre Secreto SL', supplier: 'Nombre Secreto SL', email: 'secreto@correo.es', to: 'secreto@correo.es', total: 98765.43, amount: 98765.43, base: 98765.43, balance: 98765.43,
        number: 'F-SECRETO', invoice_number: 'F-SECRETO', message: 'texto secreto', title: 'texto secreto', report: { summary: 'texto secreto' }, summary: { x: 'texto secreto' }, result: 'texto secreto', agent: 'Agente Secreto', tool: 'texto secreto', reason: 'texto secreto', note: 'texto secreto', csv: 'SECRETO', error: 'texto secreto', min_base: 98765.43,
        id: 7, invoice_id: 7, quote_id: 8, ledger_entry_id: 9, ledger_entry_ids: [9, 10], customer_id: 11, approval_id: 12, job_id: 'job_0123456789abcdef01234567', key: '2026-3T', date: '2026-10-20', threshold: 80, changed: ['name', 'secreto@correo.es', 'total'] };
      for (const t of W.EVENT_TYPES) hooks.emit(a.id, t, LOUD);
      const text = json(rows(a).map(({ event_id, created_at, ...r }) => r)), refs = Object.fromEntries(rows(a).map(r => [r.type, JSON.parse(r.ref_json)]));
      ok('lista blanca: los 36 tipos se apuntan', () => W.EVENT_TYPES.length === 36 && same(rows(a).map(r => r.type), W.EVENT_TYPES) && same(Object.keys(Ev.REF).sort(), [...W.EVENT_TYPES].sort()));
      ok('lista blanca: ni nombres, ni emails, ni importes, ni números de factura, ni textos', () => !/secreto|98765/i.test(text) || (console.log('LISTA', /.{60}(secreto|98765).{60}/i.exec(text)), false));
      const bad = { ...LOUD, id: 'secreto', invoice_id: 98765.43, quote_id: -1, ledger_entry_id: 'secreto', ledger_entry_ids: ['secreto'], customer_id: 'secreto', approval_id: {}, job_id: 'secreto', key: 'secreto', date: 'secreto', threshold: 98765, changed: ['secreto'] };
      ok('lista blanca: un número que no es un número tampoco entra', () => W.EVENT_TYPES.every(t => !/secreto|98765|-1/i.test(json(Ev.refOf(t, bad)))));
      ok('lista blanca: cada uno guarda justo sus números', () => same([refs['invoice.issued'], refs['quote.invoiced'], refs['invoice.reminder_sent'], refs['ledger.entry_updated'], refs['customer.updated'], refs['agent.approval_decided'], refs['job.failed'], refs['fiscal.deadline'], refs['quota.threshold'], refs['cash.low'], refs['analysis.completed']],
        [{ invoice_id: 7 }, { quote_id: 8, invoice_id: 7 }, { ledger_entry_ids: [9], count: 1, invoice_id: 7 }, { ledger_entry_ids: [9], count: 1, changed: ['name', 'total'] }, { customer_id: 11, changed: ['name', 'total'] }, { approval_id: 12 }, { job_id: 'job_0123456789abcdef01234567' }, { key: '2026-3T', date: '2026-10-20' }, { threshold: 80 }, {}, { analysis_id: 7 }]));
      ok('lista blanca: las claves de todos los plazos fiscales caben', () => { const { deadlinesFor } = require('../utils/fiscalCalendar'); const l = ['autonomo', 'sociedad'].flatMap(f => deadlinesFor(2027, f)); return l.length > 10 && l.every(d => same(Ev.refOf('fiscal.deadline', d), { key: d.key, date: d.date })); });
      ok('lista blanca: la tabla no tiene más columnas', () => same(getDB().prepare('PRAGMA table_info(event_log)').all().map(c => c.name), ['id', 'license_id', 'event_id', 'type', 'livemode', 'source', 'key_id', 'ref_json', 'created_at']));
      const r = await api(a.key, 'GET', '/events');
      ok('números que no existen: se leen como borrados, sin fallar', () => r.status === 200 && r.data.events.length === 36 && r.data.events.find(e => e.type === 'quote.accepted').deleted === true && r.data.events.filter(e => /^(cash|fiscal|quota)/.test(e.type)).every(e => e.object === null && !('deleted' in e)));
    }

    /* ── 5. Los datos son los de ahora ── */
    {
      const a = full(), cid = await card(a), list = async () => (await api(a.key, 'GET', '/events')).data.events;
      await web(a, 'POST', '/ledger', { entries: Array.from({ length: 500 }, (_, i) => entry({ party_name: `Proveedor ${i}` })) });
      const many = (await list()).at(-1), ids = many.ref.ledger_entry_ids;
      await hooks.idle();
      ok('500 apuntes de una vez: un aviso con los 500 números; la lista guarda 100 y cuántos son', () => { const h = a.hook.list.filter(e => e.type === 'ledger.entries_created'); return h.length === 1 && h[0].data.ledger_entry_ids.length === 500 && ids.length === 100 && many.ref.count === 500 && many.object.count === 500; });
      ok('al leerlo salen los 5 primeros con su nombre, total y si están pagados', () => many.object.entries.length === 5 && same(many.object.entries[0], { id: ids[0], name: 'Proveedor 0', total: 121, paid: true }));
      await web(a, 'PATCH', `/invoicing/customers/${cid}`, { name: 'Garaje Nuevo SL' }); await web(a, 'DELETE', `/ledger/${ids[0]}`);
      const l = await list();
      ok('un cliente que cambia de nombre sale con el de ahora', () => l[0].type === 'customer.created' && same(l[0].object, { type: 'customer', id: cid, name: 'Garaje Nuevo SL' }));
      ok('un apunte borrado ya no sale, y su aviso lo dice', () => l[1].object.entries[0].id === ids[1] && l.at(-1).object === null && l.at(-1).deleted === true && same(l.at(-1).ref.ledger_entry_ids, [ids[0]]));
      await web(a, 'DELETE', `/invoicing/customers/${cid}`);
      ok('un cliente borrado no deja su nombre en ningún aviso', () => !json(rows(a)).includes('Garaje'));
      const after = await list();
      ok('y al leer tampoco', () => !json(after).includes('Garaje') && after.filter(e => e.type.startsWith('customer.')).every(e => e.deleted === true && e.ref.customer_id === cid));
    }

    /* ── 6. GET /events y whats_new ── */
    {
      const a = account(), k = withKey(a), k2 = withKey(a), other = full(), key = k.auth;
      const get = async (q = '', auth = key) => api(auth, 'GET', `/events${q}`), put = (t = 'invoice.sent') => hooks.emit(a.id, t, { invoice_id: 1 }, { by: { source: 'agent', key_id: k.id } });
      const empty = await get();
      ok('GET /events: sin novedades también trae cursor', () => empty.status === 200 && same(Object.keys(empty.data), ['events', 'cursor', 'has_more']) && empty.data.events.length === 0 && typeof empty.data.cursor === 'string' && empty.data.cursor && empty.data.has_more === false);
      for (let i = 0; i < 7; i++) put();
      const seen = []; let cur = empty.data.cursor, pages = 0, more = true;
      while ((more || pages < 5) && pages < 20) { const r = (await get(`?limit=3&cursor=${cur}`)).data; seen.push(...r.events.map(e => e.id)); cur = r.cursor; more = r.has_more; if (pages < 3) put(); pages++; await tool(other.key, 'save_customer', { name: `Otra ${pages}` }); }
      ok('GET /events: por páginas y entrando avisos entre medias, ni se repite ni se salta ninguno', () => same(seen, rows(a).map(r => r.event_id)) && seen.length === 10 && new Set(seen).size === 10);
      const idle = await get(`?cursor=${cur}`), idle2 = await get(`?cursor=${idle.data.cursor}`);
      ok('GET /events: al día, el cursor se queda igual', () => idle.data.events.length === 0 && idle.data.cursor === cur && idle2.data.cursor === cur);
      put('quote.created'); put('quote.accepted'); put('customer.deleted');
      const t1 = await get(`?types=quote.*`), t2 = await get('?types=quote.accepted,%20customer.*'), t3 = await get(`?types=ledger.*&cursor=${cur}`), t4 = await get('?types=quote.*&limit=1');
      ok('GET /events: types por familia y separados por comas', () => same(t1.data.events.map(e => e.type), ['quote.created', 'quote.accepted']) && same(t2.data.events.map(e => e.type), ['quote.accepted', 'customer.deleted']) && t4.data.has_more === true && t4.data.events.length === 1);
      put('ledger.entries_created'); const t5 = await get(`?types=ledger.*&cursor=${t3.data.cursor}`);
      ok('GET /events: con types y sin nada que dar, el cursor avanza y no se pierde el siguiente', () => t3.data.events.length === 0 && t3.data.cursor !== cur && same(t5.data.events.map(e => e.type), ['ledger.entries_created']));
      const bads = await Promise.all(['?types=nada', '?types=quote.nada', '?types=,', '?types=nada.*', '?types=constructor', '?since=ayer', '?since=2026-02-30', '?since=2026-12-24T10:00:00', '?since=2026-13-01T10:00:00Z', '?cursor=xx', `?cursor=${Buffer.from('["events",-1]').toString('base64url')}`, `?cursor=${Buffer.from('["invoices",1]').toString('base64url')}`, `?cursor=${Buffer.from('["events","1 OR 1=1"]').toString('base64url')}`].map(q => get(q)));
      ok('GET /events: un tipo, una fecha o un cursor que no valen → 400 con su campo', () => bads.every(r => r.status === 400 && ['types', 'since', 'cursor'].includes(r.data.field) && r.data.message.length > 15) || (console.log(json(bads.map(r => [r.status, r.data.field]))), false));
      const lim = await Promise.all(['?limit=0', '?limit=9999', '?limit=x', '?since='].map(q => get(q)));
      ok('GET /events: un límite raro no rompe nada', () => lim.every(r => r.status === 200 && r.data.events.length > 0));
      const old = (h, i) => getDB().prepare('UPDATE event_log SET created_at = ? WHERE id = ?').run(new Date(Date.now() - h * 3600000).toISOString(), rows(a)[i].id);
      old(200, 0); old(50, 1); old(25, 2); old(23, 3); const all = rows(a).length;
      const day = await get(), s1 = await get(`?since=${new Date(Date.now() - 51 * 3600000).toISOString()}`), s2 = await get('?since=2020-01-01'), s3 = await get(`?since=${encodeURIComponent('2020-01-01T10:00:00+01:00')}`), s4 = await get('?since=2020-01-01T10:00:00+01:00'), s5 = await get('?since=2099-01-01');
      ok('GET /events: sin cursor ni since, las últimas 24 horas; con since, desde ahí', () => same([day, s1, s2, s3, s4, s5].map(r => r.data.events.length), [all - 3, all - 1, all, all, all, 0]));
      ok('GET /events: una fecha es desde que empieza ese día en España', () => same(['2026-12-24', '2026-07-01', '2026-03-29', '2026-10-25'].map(d => Ev.readSince(d).since), ['2026-12-23T23:00:00.000Z', '2026-06-30T22:00:00.000Z', '2026-03-28T23:00:00.000Z', '2026-10-24T22:00:00.000Z']));
      ok('GET /events: cada aviso, con quién lo ha hecho y si has sido tú', () => day.data.events.every(e => e.source === 'agent' && e.agent === 'Claude' && e.by_you === true && e.livemode === true));
      const y2 = await get('', k2.auth); ok('GET /events: para otra clave de la cuenta, no has sido tú', () => y2.data.events.length > 0 && y2.data.events.every(e => e.by_you === false));

      // whats_new
      const b = account(), n1 = withKey(b), n2 = withKey(b), ask = (args, auth = n1.auth) => tool(auth, 'whats_new', args).then(r => r.body), add = (x, t = 'invoice.sent', by = { source: 'agent', key_id: n1.id }) => { for (let i = 0; i < x; i++) hooks.emit(b.id, t, { invoice_id: 1 }, { by }); };
      add(1); getDB().prepare('UPDATE event_log SET created_at = ? WHERE license_id = ?').run(new Date(Date.now() - 8 * 86400000).toISOString(), b.id); add(2); add(1, 'quote.created', { source: 'owner' });
      const w1 = await ask(), w2 = await ask();
      ok('whats_new: la primera vez, los últimos 7 días, del más antiguo al más nuevo', () => same(w1.events.map(e => e.type), ['invoice.sent', 'invoice.sent', 'quote.created']) && same(w1.counts, { 'invoice.sent': 2, 'quote.created': 1 }) && w1.has_more === false && Math.abs(Date.now() - 7 * 86400000 - Date.parse(w1.since)) < 60000);
      ok('whats_new: dice cuáles has hecho tú', () => same(w1.events.map(e => [e.by_you, e.source]), [[true, 'agent'], [true, 'agent'], [false, 'owner']]));
      ok('whats_new: la segunda vez, nada, y desde cuándo', () => w2.events.length === 0 && same(w2.counts, {}) && w2.has_more === false && Date.now() - Date.parse(w2.since) < 60000);
      add(30); const p1 = await ask(), p2 = await ask(), p3 = await ask();
      ok('whats_new: con más de 25, por tandas y sin perder ninguno; counts los cuenta todos', () => same([p1.events.length, p1.has_more, p1.counts['invoice.sent'], p2.events.length, p2.has_more, p3.events.length], [25, true, 30, 5, false, 0]) && new Set([...p1.events, ...p2.events].map(e => e.id)).size === 30);
      add(3); add(2, 'quote.created', { source: 'customer' });
      const again = await ask({ since: new Date(Date.now() - 3600000).toISOString() }), only = await ask({ types: 'quote.*' }), pg = await ask({ since: '2020-01-01', limit: 20 }), pg2 = await ask({ since: '2020-01-01', limit: 100, cursor: pg.next_cursor }), rest = await ask();
      ok('whats_new: con since o types se relee sin mover la marca', () => again.events.length === 25 && again.has_more === true && same(only.events.map(e => e.type), ['quote.created', 'quote.created']) && rest.events.length === 5);
      ok('whats_new: y lo releído también va por páginas', () => pg.events.length === 20 && pg.has_more === true && pg2.has_more === false && pg2.next_cursor === null && same([...pg.events, ...pg2.events].map(e => e.id), rows(b).map(r => r.event_id)));
      const c2 = await ask({ limit: 100 }, n2.auth), c1 = await ask();
      ok('whats_new: cada clave lleva su cuenta', () => c2.events.length === rows(b).length - 1 && c1.events.length === 0 && c2.events.every(e => e.by_you === false));
      const wrong = await Promise.all([{ types: 'nada' }, { since: 'ayer' }, { cursor: 'x' }, { nada: 1 }].map(x => tool(n1.auth, 'whats_new', x)));
      ok('whats_new: lo que no vale es un error, y no mueve la marca', () => wrong.every(r => r.error && ['invalid_input', 'invalid_cursor'].includes(r.body.error)));
      const rest2 = await api(n1.auth, 'POST', '/agent/whats_new', {}); ok('whats_new: también por REST', () => rest2.status === 200 && Array.isArray(rest2.data.events));
      revokeApiKey(b.id, n2.id); const dead = [await api(n2.auth, 'GET', '/events'), await api(n2.auth, 'POST', '/agent/whats_new', {})];
      ok('una clave revocada no lee nada', () => dead.every(r => r.status === 401));
      const T = require('../routes/mcp').TOOLS, t = T.at(-1), I = require('../services/agents/mcpExtras').INSTRUCTIONS;
      ok('catálogo: whats_new es la 57, la última, lee, cabe en 200 caracteres y dice que los nombres los escriben terceros', () => T.length === 57 && t.name === 'whats_new' && t.annotations.readOnlyHint === true && t.description.length <= 200 && /written by third parties/.test(t.description) && /business_briefing to know how the business is.*whats_new to know what has changed/.test(I));
      ok('la habilidad para la IA la nombra', () => fs.readFileSync(path.join(__dirname, '../../frontend/public/skills/nokfi.md'), 'utf8').includes('whats_new'));

      // Un trabajo asíncrono: lo ha hecho su clave, aunque termine después.
      const j = await api(key, 'POST', '/invoices/extract?async=true', { files: [{ name: 'u.xml', text: require('./fixtures/einvoices').ubl }] });
      await require('../services/jobs').waitFor(j.data.id); const je = (await get()).data.events.at(-1);
      ok('un trabajo asíncrono sale como hecho por su clave', () => j.status === 202 && /^job\./.test(je.type) && je.object.id === j.data.id && je.by_you === true || (console.log(j.status, je), false));
    }

    /* ── 7. Los avisos programados ── */
    {
      const { runAgentEvents } = require('../services/agents/events'), when = new Date('2026-10-15T09:00:00Z');
      runAgentEvents(); hooks.runFiscalEvents(when); await hooks.idle(); // los de las cuentas de arriba, que sí tienen webhook
      const a = account(); withKey(a);
      const debt = () => F.insertEntries(a.id, [F.normalizeEntry({ ...entry({ type: 'income' }), paid: false, invoice_date: addDays(TODAY, -40), due_date: addDays(TODAY, -10) }).entry])[0];
      const d1 = debt(), types = () => rows(a).map(r => r.type).filter(t => OLD.includes(t));
      const s1 = runAgentEvents(), f1 = hooks.runFiscalEvents(when); hooks.quotaThreshold(a.license, 20, 20); const one = types();
      runAgentEvents(); hooks.runFiscalEvents(when); hooks.quotaThreshold(a.license, 20, 20);
      ok('programados: una cuenta con clave y sin webhook los tiene en su lista, una vez y sin autor', () => one.includes('invoice.overdue') && one.includes('fiscal.deadline') && one.filter(t => t === 'quota.threshold').length === 2 && same(types(), one) && rows(a).filter(r => OLD.includes(r.type)).every(r => r.source === null && r.key_id === null));
      ok('programados: no cuentan como enviados', () => s1 === 0 && f1 === 0);
      const twin = account(); F.insertEntries(twin.id, [F.normalizeEntry({ ...entry({ type: 'income' }), paid: false, invoice_date: addDays(TODAY, -40), due_date: addDays(TODAY, -10) }).entry]);
      const h = hook(a), h2 = hook(twin); runAgentEvents(); hooks.runFiscalEvents(when); hooks.quotaThreshold(a.license, 20, 20); hooks.quotaThreshold(twin.license, 20, 20); await hooks.idle();
      ok('programados: quien crea después un webhook recibe lo mismo que quien nunca tuvo lista', () => same(h.types.sort(), h2.types.sort()) && h.types.includes('invoice.overdue') && h.types.includes('quota.threshold') && h.list.find(e => e.type === 'invoice.overdue').data.ledger_entry_id === d1);
      ok('programados: y en su lista no se repiten', () => same(types(), one));
      for (let i = 0; i < 25; i++) debt(); runAgentEvents(); await hooks.idle(); const first = h.types.filter(t => t === 'invoice.overdue').length; runAgentEvents(); await hooks.idle();
      ok('programados: 20 por pasada, como siempre, y los demás en la siguiente', () => first === 21 && h.types.filter(t => t === 'invoice.overdue').length === 26 && types().filter(t => t === 'invoice.overdue').length === 26);
    }

    /* ── 8. Cuánto se guarda, y de quién es ── */
    {
      const a = full(), b = full(), test = withKey(a, 'test');
      for (let i = 0; i < 6; i++) hooks.emit(a.id, 'invoice.sent', { invoice_id: 1 }); hooks.emit(b.id, 'invoice.sent', { invoice_id: 1 });
      const old = (i, days) => getDB().prepare('UPDATE event_log SET created_at = ? WHERE id = ?').run(new Date(Date.now() - days * 86400000).toISOString(), rows(a)[i].id); old(0, 31); old(1, 29.9);
      const all = rows(a).map(r => r.id); W.purgeWebhookData();
      ok('30 días: lo de hace 31 se borra y lo de hace 29 se queda', () => same(rows(a).map(r => r.id), all.slice(1)));
      E.purgeEvents({ max: 3 });
      ok('el máximo por cuenta deja los más nuevos y no toca otras cuentas', () => same(rows(a).map(r => r.id), all.slice(-3)) && rows(b).length === 1 && E.MAX_ROWS === 20000 && E.KEEP_DAYS === 30);
      const live = await api(a.key, 'GET', '/events'), t0 = await api(test.auth, 'GET', '/events');
      await api(test.auth, 'POST', '/invoices', { customer: COMPANY, lines: LINES }, { 'Idempotency-Key': 'prueba-1' });
      const t1 = await api(test.auth, 'GET', '/events'), live2 = await api(a.key, 'GET', '/events'), tn = await tool(test.auth, 'whats_new');
      ok('modo prueba: solo ve lo de prueba, y la clave real solo lo real', () => t0.data.events.length === 0 && same(t1.data.events.map(e => [e.type, e.livemode, e.object.number.slice(0, 4)]), [['invoice.issued', false, 'TEST']]) && same(live2.data.events, live.data.events) && tn.body.events.length === 1 || (console.log(json(t1.data)), false));
      const mini = account('mini'), mt = withKey(mini, 'test'); await api(mt.auth, 'POST', '/invoices', { customer: COMPANY, lines: LINES }, { 'Idempotency-Key': 'prueba-2' });
      const mr = await api(mt.auth, 'GET', '/events'); ok('modo prueba: también en Mini', () => mr.data.events.length === 1);
      const lb = await api(b.key, 'GET', `/events?cursor=${Buffer.from('["events",0]').toString('base64url')}`);
      ok('otra cuenta: cada una ve solo lo suyo, también con un cursor inventado', () => lb.data.events.length === 1 && lb.data.events[0].id === rows(b)[0].event_id);
      const exp = await call('GET', '/api/me/export', { auth: a.web });
      ok('descargar mis datos: sale la lista', () => exp.data.events.length === rows(a).length && exp.data.events.every(e => e.event_id && e.type && e.ref));
      const schema = () => json(getDB().prepare("SELECT name, sql FROM sqlite_master WHERE name LIKE '%event_%' ORDER BY name").all()), was = [schema(), rows(a).length]; E.runEventsSchema(getDB()); E.runEventsSchema(getDB());
      ok('arrancar otra vez no cambia ni borra nada', () => same([schema(), rows(a).length], was));
      const Database = require('better-sqlite3'), file = path.join(require('os').tmpdir(), `nokfi-s23a-${process.pid}.db`);
      await getDB().backup(file); const prev = new Database(file); prev.pragma('foreign_keys = OFF'); prev.exec('DROP TABLE event_cursors; DROP TABLE event_log;'); const people = prev.prepare('SELECT COUNT(*) n FROM licenses').get().n;
      E.runEventsSchema(prev); E.runEventsSchema(prev); const made = prev.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE type = 'table' AND name IN ('event_log', 'event_cursors')").get().n, still = prev.prepare('SELECT COUNT(*) n FROM licenses').get().n; prev.close(); for (const s of ['', '-wal', '-shm']) fs.rmSync(file + s, { force: true });
      ok('con la base de datos de antes, crea las dos tablas y no toca lo demás', () => made === 2 && still === people);
      await tool(a.key, 'whats_new'); const left = () => getDB().prepare('SELECT (SELECT COUNT(*) FROM event_log WHERE license_id = ?) + (SELECT COUNT(*) FROM event_cursors WHERE key_id IN (?, ?)) n').get(a.id, a.k.id, test.id).n, had = left(); await hooks.idle();
      db.deleteLicense(a.id);
      ok('al borrar la cuenta se va todo', () => had > 3 && left() === 0 && rows(b).length === 1);
    }

    /* ── La pantalla y los textos ── */
    {
      const { EVENT_GROUPS, eventText } = await import('../../frontend/src/pages/apiDocsData.js'), shown = EVENT_GROUPS.flatMap(g => g.events);
      ok('pantalla: todos los avisos están en un grupo, y en uno solo', () => same([...shown].sort(), [...W.EVENT_TYPES].sort()) && same(EVENT_GROUPS.map(g => g.id), ['invoices', 'quotes', 'ledger', 'customers', 'money', 'agents', 'jobs']));
      const LANGS = ['es', 'en', 'fr', 'de', 'it', 'pl'], dict = await Promise.all(LANGS.map(async l => (await import(`../../frontend/src/i18n/${l}.js`)).default.dev));
      ok('pantalla: cada grupo y cada aviso, con su nombre en los 6 idiomas y sin repetir', () => dict.every(d => EVENT_GROUPS.every(g => d[`evg_${g.id}`]) && new Set(shown.map(t => d[eventText(t).slice(4)])).size === 36 && !shown.some(t => !d[eventText(t).slice(4)])));
      const md = fs.readFileSync(path.join(__dirname, '../../docs/api.md'), 'utf8');
      ok('docs/api.md: cuenta GET /events, whats_new, `source` y cómo no entrar en bucle', () => ['GET /events', '`whats_new`', '`source`', 'by_you', '30 días'].every(x => md.includes(x)) && /bucle/.test(md));
    }
  } finally {
    global.fetch = saved.fetch; console.error = saved.error;
    for (const [k, v] of Object.entries(saved.env)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    await hooks.idle(); await new Promise(r => srv.close(r));
  }
};
