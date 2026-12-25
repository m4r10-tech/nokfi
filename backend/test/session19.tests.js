/**
 * test/session19.tests.js — S19: Nokfi, ayudante de los agentes de IA.
 * Cubre ver, revisar, niveles y permisos, escribir, avisos, gemelo, MCP y,
 * sobre todo, que una clave sin perfil de agente funciona como siempre.
 */

'use strict';

module.exports = async function session19Tests({ post, put, get, call, check, checkAsync, getDB }) {
  const db = require('../db/database');
  const F = require('../db/finance');
  const A = require('../db/agents');
  const Sec = require('../services/agents/secret');
  const Ctl = require('../services/agents/control');
  const Sim = require('../utils/simulate');
  const { addDays, forecast } = require('../utils/finance');
  const { createApiKey } = require('../db/apikeys');
  const crypto = require('crypto');
  const rate = process.env.API_RATE_PER_MINUTE;
  process.env.API_RATE_PER_MINUTE = '100000';
  const today = require('../db/finance').todayIso();
  const ago = (n) => addDays(today, -n);

  let n = 0;
  function account(plan = 'pro') {
    n++;
    const key = `S19A-BBBB-CCCC-${String(1000 + n)}`;
    const lic = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, ?, 'active', 'x')").run(key, `s19-${n}@example.com`, plan).lastInsertRowid);
    return lic;
  }
  const tool = (key, name, body = {}) => post(`/api/v1/agent/${name}`, body, key);
  const rpc = (key, method, params = {}) => post('/api/mcp', { jsonrpc: '2.0', id: 1, method, params }, key);
  const mcp = async (key, name, args = {}) => (await rpc(key, 'tools/call', { name, arguments: args })).data.result;
  const entry = (o) => F.normalizeEntry({ type: 'income', party_name: 'Cliente Uno SL', party_nif: 'B12345674', invoice_date: ago(10), base: 100, vat_rate: 21, vat_amount: 21, total: 121, ...o }).entry;
  const add = (lic, ...es) => F.insertEntries(lic, es.map(entry));
  const balance = (lic, b, extra = {}) => db.upsertCompanyProfile(lic, { cash_balance: b, cash_balance_date: today, legal_form: 'autonomo', ...extra });
  const L = (x) => ({ collections: x, expenses: x, invoices: x, taxes: x });
  const codes = (r) => r.data.reasons.map(x => x.code);

  const lic = account(), key = createApiKey(lic, 'k').key;
  const other = account(), otherKey = createApiKey(other, 'k').key;

  /* Fase 1 */
  await checkAsync('S19 briefing: sin saldo lo dice (needs_balance) y no se inventa la caja', tool(key, 'business_briefing'), r => r.status === 200 && r.data.cash.needs_balance === true && r.data.spendable_30_days === null && r.data.today.some(t => t.code === 'needs_balance'));
  await checkAsync('S19 spendable_now: sin saldo, needs_balance', tool(key, 'spendable_now'), r => r.data.needs_balance === true);
  balance(lic, 5000, { cash_alert_threshold: 300 });
  const [idLate] = add(lic, { invoice_number: 'C-1', invoice_date: ago(80), due_date: ago(50) });
  add(lic, { type: 'expense', party_name: 'Prov SA', party_nif: 'A58818501', invoice_number: 'P-1', paid: false, invoice_date: ago(5), due_date: addDays(today, 5) });
  await checkAsync('S19 briefing: cifras del libro con origen, fecha y método', tool(key, 'business_briefing'), r => r.data.cash.balance.value === 5000 && r.data.cash.balance.source === 'owner_balance' && r.data.cash.balance.as_of === today && !!r.data.cash.in_90_days.method && r.data.receivables.total.value === 121 && r.data.receivables.overdue === 121);
  await checkAsync('S19 briefing: la previsión es la misma que la de la app (forecast)', tool(key, 'business_briefing'), r => { const p = db.getCompanyProfile(lic); const f = forecast({ entries: F.allEntries(lic), balance: 5000, threshold: 300, legalForm: p.legal_form, refDate: today, dismissed: new Set() }); return r.data.cash.in_90_days.value === f.at90 && r.data.cash.lowest.balance === f.min.balance; });
  await checkAsync('S19 spendable_now: caja − impuestos − pagos − fijos − colchón cuadra', tool(key, 'spendable_now', { days: 30 }), r => { const v = (k) => r.data[k].value; return v('payables') === 121 && v('cushion') === 300 && Math.abs(v('spendable') - (v('cash') - v('taxes') - v('payables') - v('recurring') - v('cushion'))) < 0.01; });
  await checkAsync('S19 spendable_now: days fuera de rango → 400', tool(key, 'spendable_now', { days: 'x' }), r => r.status === 400);
  await checkAsync('S19 get_client: por NIF, con deuda y tono firme (50 días vencida)', tool(key, 'get_client', { query: 'b-12345674' }), r => r.status === 200 && r.data.overdue === 121 && r.data.max_days_overdue === 50 && r.data.tone === 'firm');
  await checkAsync('S19 get_client: otra cuenta no ve mis clientes', tool(otherKey, 'get_client', { query: 'B12345674' }), r => r.status === 404);
  add(lic, { party_name: 'Cliente Dos SL', party_nif: 'B76543214', invoice_number: 'C-2', paid: true, paid_at: ago(2) });
  await checkAsync('S19 get_client: nombre ambiguo → 409 con la lista', tool(key, 'get_client', { query: 'cliente' }), r => r.status === 409 && r.data.clients.length === 2);
  const testKey = createApiKey(account('mini'), 't', { mode: 'test' }).key;
  await checkAsync('S19 clave de prueba (también en Mini): datos de ejemplo', tool(testKey, 'business_briefing'), r => r.status === 200 && r.data.livemode === false && r.data.cash.balance.value === 8000);
  const testSame = createApiKey(lic, 't', { mode: 'test' }).key;
  await checkAsync('S19 clave de prueba: no ve el libro real', tool(testSame, 'get_client', { query: 'Cliente Dos SL' }), r => r.status === 404);
  await checkAsync('S19: sin clave → 401; herramienta desconocida → 404', Promise.all([tool(undefined, 'business_briefing'), tool(key, 'constructor')]), ([a, b]) => a.status === 401 && b.status === 404);
  await checkAsync('S19: no gastan créditos', get('/api/v1/usage', key), r => r.data.daily_credits_used === 0);

  /* Fase 2 */
  const chk = (b, k = key) => tool(k, 'check_action', b);
  const pay = { type: 'pay', party_name: 'Nuevo SL', party_nif: 'B83925677', amount: 50 };
  await checkAsync('S19 check: pago normal → allow, pero pide permiso (nivel 2)', chk(pay), r => r.data.verdict === 'allow' && r.data.needs_owner_confirmation === true);
  await checkAsync('S19 check: NIF inválido → block', chk({ ...pay, party_nif: 'B12345678' }), r => r.data.verdict === 'block' && codes(r).includes('tax_id_invalid'));
  await checkAsync('S19 check: NIF extranjero → warn, no block', chk({ ...pay, party_nif: 'FR12345678901' }), r => r.data.verdict === 'warn' && codes(r).includes('tax_id_not_spanish'));
  await checkAsync('S19 check: factura duplicada → block; otra empresa con el mismo número, no', Promise.all([chk({ type: 'record_expense', party_name: 'Prov SA', party_nif: 'A58818501', invoice_number: 'P-1', amount: 121 }), chk({ type: 'record_expense', party_name: 'X', party_nif: 'B83925677', invoice_number: 'P-1', amount: 121 })]), ([a, b]) => codes(a).includes('duplicate') && a.data.verdict === 'block' && !codes(b).includes('duplicate'));
  await checkAsync('S19 check: pagar una factura apuntada y pendiente NO es duplicado', chk({ type: 'pay', party_name: 'Prov SA', party_nif: 'A58818501', invoice_number: 'P-1', amount: 121 }), r => r.data.verdict === 'allow');
  await checkAsync('S19 check: importe distinto al de la factura → block', chk({ type: 'pay', party_name: 'Prov SA', party_nif: 'A58818501', invoice_number: 'P-1', amount: 1210 }), r => codes(r).includes('amount_differs') && r.data.verdict === 'block');
  await checkAsync('S19 check: totales que no cuadran → block; los que cuadran, no', Promise.all([chk({ type: 'record_expense', party_name: 'X', amount: 130, base: 100, vat_rate: 21, vat_amount: 21 }), chk({ type: 'record_expense', party_name: 'X', amount: 121, base: 100, vat_rate: 21, vat_amount: 21 })]), ([a, b]) => codes(a).includes('totals_mismatch') && !codes(b).includes('totals_mismatch'));
  await checkAsync('S19 check: caja por debajo del colchón → block', chk({ ...pay, amount: 4800 }), r => r.data.verdict === 'block' && codes(r).includes('cash_below_cushion'));
  await checkAsync('S19 check: fecha futura → warn', chk({ type: 'record_expense', party_name: 'X', amount: 10, invoice_date: addDays(today, 3) }), r => codes(r).includes('date_in_future'));
  await checkAsync('S19 check: reclamar sin vencer → warn; cobrada → block; vencida → sin avisos', (async () => {
    const [a, b] = add(lic, { party_name: 'Tres', party_nif: '', invoice_number: 'T-1', due_date: addDays(today, 9) }, { party_name: 'Tres', party_nif: '', invoice_number: 'T-2', base: 50, vat_amount: 10.5, total: 60.5, paid: true, paid_at: ago(1) });
    return Promise.all([a, b, idLate].map(i => chk({ type: 'claim_payment', ledger_entry_id: i })));
  })(), ([a, b, c]) => codes(a).includes('not_due_yet') && codes(b).includes('already_collected') && c.data.verdict === 'allow');
  const I1 = 'ES9121000418450200051332', I2 = 'DE89370400440532013000';
  await checkAsync('S19 check IBAN: 1.ª vez warn, igual nada, distinto block, inválido block', (async () => [await chk({ ...pay, iban: I1 }), await chk({ ...pay, iban: 'es91 2100 0418 4502 0005 1332' }), await chk({ ...pay, iban: I2 }), await chk({ ...pay, iban: 'ES00' }), await chk({ ...pay, iban: I1 })])(),
    ([a, b, c, d, e]) => codes(a).includes('iban_new') && b.data.verdict === 'allow' && codes(c).includes('iban_changed') && codes(d).includes('iban_invalid') && e.data.verdict === 'allow');
  check('S19 IBAN: en la BD no está entero en ninguna tabla, solo huella y 4 últimos', () => { const r = A.getPartyIban(lic, 'B83925677'); const dump = JSON.stringify(getDB().prepare('SELECT * FROM party_ibans').all()) + JSON.stringify(getDB().prepare('SELECT * FROM agent_actions').all()); return r.last4 === '1332' && r.iban_hash.length === 64 && !dump.includes(I1) && !dump.includes(I2); });
  await checkAsync('S19 check: tipos raros → 400, nunca 500', Promise.all([chk({ type: 'constructor' }), chk({ type: ['pay'], amount: 1 }), chk({ ...pay, amount: '50' }), chk({ ...pay, amount: { a: 1 } }), chk({ ...pay, party_name: { a: 1 }, party_nif: [] }), chk({ ...pay, invoice_date: '2026-02-30' }), post('/api/v1/agent/check_action', [], key)]), rs => rs.every(r => r.status === 400));
  check('S19 check: no escribe en el libro', () => F.allEntries(lic).length === 5);

  /* Fase 3 */
  check('S19 decide: 1 deniega, 2 pregunta, 3 hasta el límite más bajo; sin límite o importe, pregunta', () => Ctl.decide({ level: 1 }) === 'deny' && Ctl.decide({ level: 2, amount: 1, limits: [9] }) === 'ask' && Ctl.decide({ level: 3, amount: 50, limits: [100, 60] }) === 'allow' && Ctl.decide({ level: 3, amount: 70, limits: [100, 60] }) === 'ask' && Ctl.decide({ level: 3, amount: -70, limits: [60] }) === 'ask' && Ctl.decide({ level: 3, amount: 1, limits: [null] }) === 'ask' && Ctl.decide({ level: 3, amount: NaN, limits: [5] }) === 'ask');
  db.upsertCompanyProfile(lic, { tax_id: 'B12345674', company_name: 'Emisor SL' });
  require('../db/invoicing').saveBillingProfile?.(lic, { legal_name: 'Emisor SL', tax_id: 'B12345674', address: 'C 1', postal_code: '28001', city: 'Madrid' });
  const inv = { customer: { name: 'Cli', tax_id: 'A58818501', address: 'C 2', postal_code: '28001', city: 'Madrid' }, lines: [{ description: 'Trabajo', unit_price: 100, vat_rate: 21 }] };
  const tk = createApiKey(lic, 'agente', { mode: 'test' });
  const issue = (k, idem, body = inv) => call('POST', '/api/v1/invoices', { body, auth: k, headers: { 'Idempotency-Key': idem } });
  const base = await issue(tk.key, 's19-a');
  check('S19 sin perfil: emitir funciona como siempre (no pide permiso)', () => base.status === 201 || (console.log(base), false));
  A.saveProfile(lic, tk.id, { name: 'Claude', levels: L(2), max_amount: null });
  const ask = await issue(tk.key, 's19-b');
  check('S19 nivel 2: emitir por la API pide permiso', () => ask.status === 403 && ask.data.error === 'owner_approval_required');
  const ask2 = await issue(tk.key, 's19-b');
  check('S19: repetir no crea otro permiso', () => ask2.data.approval_id === ask.data.approval_id && A.listApprovals(lic, { pending: true }).length === 1);
  check('S19: el permiso enseña cliente, total con IVA y conceptos', () => { const a = A.getApproval(lic, ask.data.approval_id); return a.summary.customer === 'Cli' && a.summary.total_with_vat === 121 && a.summary.items[0].includes('Trabajo') && a.amount === 121; });
  check('S19: otra cuenta no puede aprobar; la dueña sí, y solo una vez', () => !A.decideApproval(other, ask.data.approval_id, true) && A.decideApproval(lic, ask.data.approval_id, true) && !A.decideApproval(lic, ask.data.approval_id, false));
  const changed = await issue(tk.key, 's19-c', { ...inv, lines: [{ description: 'Trabajo', unit_price: 900, vat_rate: 21 }] });
  check('S19: lo aprobado no vale para otro importe', () => changed.status === 403 && changed.data.approval_id !== ask.data.approval_id);
  const done = await issue(tk.key, 's19-b'), replay = await issue(tk.key, 's19-b'), again = await issue(tk.key, 's19-d');
  check('S19: aprobada se emite; el reintento devuelve la misma; con otra clave pide permiso de nuevo', () => done.status === 201 && replay.status === 201 && replay.data.id === done.data.id && again.status === 403);
  check('S19: un permiso se gasta una sola vez y solo si está aprobado (dos llamadas a la vez)', () => {
    const mk = () => A.createApproval({ license_id: lic, key_id: tk.id, tool: 't', area: 'invoices', amount: 1, hash: `h${Math.random()}`, summary: {}, livemode: false });
    const p = mk(), q = mk(); A.decideApproval(lic, p.id, true);
    const old = mk(); A.decideApproval(lic, old.id, true); getDB().prepare("UPDATE agent_approvals SET expires_at = datetime('now', '-1 minute') WHERE id = ?").run(old.id);
    return A.useApproval(p.id) && !A.useApproval(p.id) && !A.useApproval(q.id) && !A.useApproval(old.id);
  });
  A.decideApproval(lic, changed.data.approval_id, false);
  await checkAsync('S19: rechazada → owner_rejected', issue(tk.key, 's19-c', { ...inv, lines: [{ description: 'Trabajo', unit_price: 900, vat_rate: 21 }] }), r => r.data.error === 'owner_rejected');
  await checkAsync('S19 nivel 2 por MCP: issue_invoice, cancel y estado piden permiso', Promise.all([mcp(tk.key, 'issue_invoice', { ...inv, idempotency_key: 's19-m' }), mcp(tk.key, 'cancel_invoice', { id: done.data.id, reason: 'x' }), mcp(tk.key, 'set_invoice_status', { id: done.data.id, status: 'rejected' })]), rs => rs.every(r => r.isError && r.structuredContent === undefined && /owner_approval_required/.test(r.content[0].text)));
  A.saveProfile(lic, tk.id, { name: 'Claude', levels: L(1), max_amount: null });
  await checkAsync('S19 nivel 1: no emite, no cancela, no crea webhooks ni clientes, pero lee', Promise.all([issue(tk.key, 's19-e'), post(`/api/v1/invoices/${done.data.id}/cancel`, { reason: 'x' }, tk.key), post('/api/v1/webhooks', { url: 'https://example.com/x', events: '*' }, tk.key), post('/api/v1/customers', inv.customer, tk.key), get('/api/v1/invoices', tk.key), tool(tk.key, 'business_briefing')]), rs => rs.slice(0, 4).every(r => r.status === 403 && r.data.error === 'agent_read_only') && rs[4].status === 200 && rs[5].status === 200);
  A.saveProfile(lic, tk.id, { name: 'Claude', levels: L(3), max_amount: 121 });
  const lim = await issue(tk.key, 's19-f'), over = await issue(tk.key, 's19-g', { ...inv, lines: [{ description: 'T', unit_price: 100.01, vat_rate: 21 }] });
  check('S19 nivel 3: hasta el límite (con IVA) solo; por encima pregunta', () => lim.status === 201 && over.status === 403);
  A.saveRules(lic, { max_amount: 50, min_cash: null, blocked_parties: [], notes: [] });
  await checkAsync('S19 nivel 3: manda el límite más bajo (normas del dueño)', issue(tk.key, 's19-h'), r => r.status === 403);
  A.saveRules(lic, { max_amount: null, min_cash: 4990, blocked_parties: ['b83925677'], notes: ['De usted'] });
  await checkAsync('S19 normas: empresa bloqueada y caja mínima → block', chk(pay), r => codes(r).includes('party_blocked') && codes(r).includes('cash_below_cushion'));
  await checkAsync('S19 get_owner_rules: normas y nivel por defecto', tool(key, 'get_owner_rules'), r => r.data.rules.min_cash === 4990 && r.data.rules.notes[0] === 'De usted' && r.data.agent === null && r.data.default_level === 2);
  A.saveRules(lic, { max_amount: null, min_cash: null, blocked_parties: [], notes: [] });
  check('S19: no se puede poner perfil a una clave de otra cuenta', () => A.saveProfile(other, tk.id, { name: 'x', levels: L(3), max_amount: 1 }) === null);
  const acts = (await tool(key, 'list_agent_actions')).data.actions;
  await checkAsync('S19 comprobante: lo verifica la API pública; si se toca, no; basura → false', Promise.all([post('/api/v1/agent/verify-receipt', { receipt: acts[0].receipt, signature: acts[0].signature }), post('/api/v1/agent/verify-receipt', { receipt: { ...acts[0].receipt, amount: 1 }, signature: acts[0].signature }), post('/api/v1/agent/verify-receipt', { receipt: 5, signature: {} })]), ([a, b, c]) => a.data.valid === true && b.data.valid === false && c.data.valid === false);
  await checkAsync('S19 comprobante: un tercero lo comprueba con la clave pública', get('/api/v1/agent/public-key'), r => crypto.verify(null, Buffer.from(Sec.canonical(acts[0].receipt)), r.data.public_key_pem, Buffer.from(acts[0].signature, 'base64url')));
  await checkAsync('S19 list_agent_actions: cada clave ve solo lo suyo', tool(otherKey, 'list_agent_actions'), r => r.data.actions.length === 0);
  await checkAsync('S19 panel: sin sesión web (o con clave de API) → no entra', Promise.all([get('/api/dev/agents'), get('/api/dev/agents', key), post('/api/dev/agents/approvals/1', { approve: true }, key)]), rs => rs.every(r => r.status === 401 || r.status === 403));

  /* Fase 4 */
  const lk = createApiKey(lic, 'escritor');
  const exp = { type: 'expense', party_name: 'Luz SA', party_nif: 'A58818501', invoice_number: 'L-9', invoice_date: ago(1), base: 10, vat_rate: 21, vat_amount: 2.1, total: 12.1 };
  const before = F.allEntries(lic).length;
  await checkAsync('S19 escribir sin perfil: las herramientas nuevas preguntan (nivel 2)', tool(lk.key, 'add_ledger_entries', { entries: [exp] }), r => r.status === 403 && r.data.error === 'owner_approval_required');
  check('S19: mientras no se aprueba, el libro no cambia', () => F.allEntries(lic).length === before);
  A.saveProfile(lic, lk.id, { name: 'Escritor', levels: L(3), max_amount: 500 });
  const added = await tool(lk.key, 'add_ledger_entries', { entries: [exp, exp] });
  check('S19 add: añade uno, salta el repetido y queda marcado con el agente', () => added.data.added === 1 && added.data.duplicates.length === 1 && A.getAgentEntry(lic, added.data.ledger_entry_ids[0]).agent_name === 'Escritor');
  await checkAsync('S19 add: otra vez → duplicado', tool(lk.key, 'add_ledger_entries', { entries: [exp] }), r => r.data.added === 0);
  const nonum = { ...exp, invoice_number: '' };
  await checkAsync('S19 add: sin número también detecta el repetido', (async () => { await tool(lk.key, 'add_ledger_entries', { entries: [nonum] }); return tool(lk.key, 'add_ledger_entries', { entries: [nonum] }); })(), r => r.data.added === 0 && r.data.duplicates.length === 1);
  await checkAsync('S19 add: entradas raras → 400', Promise.all([[], [1], [{ ...exp, total: 'x' }], [{ ...exp, type: 'z' }], [{ ...exp, invoice_date: '2026-13-01' }], [exp, { ...exp, type: 'income' }], [{ ...exp, party_name: {} }], Array(21).fill(exp)].map(e => tool(lk.key, 'add_ledger_entries', { entries: e }))), rs => rs.every(r => r.status === 400));
  await checkAsync('S19 undo: otro agente no puede; el suyo sí; dos veces no', (async () => { const id = { ledger_entry_id: added.data.ledger_entry_ids[0] }; return [await tool(key, 'undo_agent_entry', id), await tool(lk.key, 'undo_agent_entry', id), await tool(lk.key, 'undo_agent_entry', id), await tool(lk.key, 'undo_agent_entry', { ledger_entry_id: idLate })]; })(), ([a, b, c, d]) => a.status === 404 && b.status === 200 && c.status === 404 && d.status === 404 && F.getEntry(lic, idLate) !== null);
  await checkAsync('S19 clave de prueba: valida pero no guarda', (async () => { const k = createApiKey(other, 't', { mode: 'test' }); A.saveProfile(other, k.id, { name: '', levels: L(3), max_amount: 500 }); return tool(k.key, 'add_ledger_entries', { entries: [exp] }); })(), r => r.data.saved === false && F.allEntries(other).length === 0);
  await checkAsync('S19 saldo: pide permiso siempre, aunque el agente actúe solo y quepa en su máximo', (async () => [await tool(lk.key, 'set_cash_balance', { balance: 6000 }), await tool(lk.key, 'set_cash_balance', { balance: 100 })])(), ([a, b]) => a.status === 403 && a.data.error === 'owner_approval_required' && b.status === 403 && b.data.error === 'owner_approval_required' && db.getCompanyProfile(lic).cash_balance !== 6000);
  await checkAsync('S19 saldo: con «solo leer» en todo → no se puede', (async () => { const k = createApiKey(lic, 'saldo-l1'); A.saveProfile(lic, k.id, { name: 'L1', levels: L(1), max_amount: null }); return tool(k.key, 'set_cash_balance', { balance: 1 }); })(), r => r.status === 403 && r.data.error === 'agent_read_only');
  await checkAsync('S19 saldo: un agente lo pone y Nokfi lo dice (y avisa al revisar un pago)', (async () => { for (const a of A.listApprovals(lic, { pending: true }).filter(x => x.tool === 'set_cash_balance')) A.decideApproval(lic, a.id, a.summary.balance === 6000); await tool(lk.key, 'set_cash_balance', { balance: 6000 }); return [await tool(key, 'business_briefing'), await chk(pay)]; })(), ([b, c]) => b.data.cash.balance.value === 6000 && b.data.cash.balance.source === 'agent_balance' && codes(c).includes('balance_set_by_agent'));
  check('S19 saldo: el resto del perfil no cambia', () => { const p = db.getCompanyProfile(lic); return p.legal_form === 'autonomo' && p.cash_alert_threshold === 300 && p.company_name === 'Emisor SL'; });
  const movs = [{ date: today, amount: 121, concept: 'TRANSF' }, { date: today, amount: -1.5, concept: 'CAFE' }, { date: today, amount: -1.5, concept: 'CAFE' }];
  await checkAsync('S19 banco: guarda, propone la factura, no duplica y no marca nada', (async () => [await tool(lk.key, 'import_bank_movements', { movements: movs }), await tool(lk.key, 'import_bank_movements', { movements: movs })])(), ([a, b]) => a.data.added === 3 && a.data.matches[0].candidates.some(c => c.ledger_entry_id === idLate) && b.data.added === 0 && b.data.already_known === 3 && !F.getEntry(lic, idLate).paid);
  await checkAsync('S19 cobrado: fecha imposible → 400; correcta → cobrada; repetida → 409', (async () => [await tool(lk.key, 'mark_entry_paid', { ledger_entry_id: idLate, paid_at: addDays(today, 5) }), await tool(lk.key, 'mark_entry_paid', { ledger_entry_id: idLate }), await tool(lk.key, 'mark_entry_paid', { ledger_entry_id: idLate })])(), ([a, b, c]) => a.status === 400 && b.status === 200 && F.getEntry(lic, idLate).paid && c.status === 409);

  /* Panel del dueño, con sesión web de verdad */
  {
    const adm = await call('POST', '/api/admin/licenses', { body: { email: 's19-panel@example.com', plan: 'pro', password: 'Panel-Agentes-2026!' }, auth: 'admin' });
    const login = await post('/api/auth/login', { email: 's19-panel@example.com', license_key: adm.data.key, password: 'Panel-Agentes-2026!' });
    const tkn = login.data.token, pl = adm.data.id;
    const pk = createApiKey(pl, 'panel');
    const web = (m, p, body) => call(m, `/api/dev/agents${p}`, { body, auth: tkn });
    const wait = await tool(pk.key, 'add_ledger_entries', { entries: [exp] });
    await checkAsync('S19 panel: se ve el permiso pendiente con su detalle', web('GET', ''), r => r.status === 200 && r.data.approvals.length === 1 && r.data.approvals[0].summary.items[0].includes('Luz SA'));
    await checkAsync('S19 panel: aprobar con algo que no es true/false → 400', web('POST', `/approvals/${wait.data.approval_id}`, { approve: 'true' }), r => r.status === 400);
    await checkAsync('S19 panel: aprobar → el agente repite y se guarda', (async () => [await web('POST', `/approvals/${wait.data.approval_id}`, { approve: true }), await tool(pk.key, 'add_ledger_entries', { entries: [exp] })])(), ([a, b]) => a.status === 200 && b.data.added === 1 && F.allEntries(pl).length === 1);
    const eid = F.allEntries(pl)[0].id;
    await checkAsync('S19 panel: deshacer borra el apunte del libro y lo marca', web('POST', `/entries/${eid}/undo`), r => r.status === 200 && F.allEntries(pl).length === 0 && !!A.getAgentEntry(pl, eid).undone_at);
    await checkAsync('S19 panel: deshacer lo de otra cuenta → 404', web('POST', `/entries/${added.data.ledger_entry_ids[0]}/undo`), r => r.status === 404);
    await checkAsync('S19 panel: nivel y normas; valores malos → 400 y no quitan el límite', (async () => [await web('PUT', `/keys/${pk.id}`, { name: 'Claude', levels: L(3), max_amount: 100 }), await web('PUT', `/keys/${pk.id}`, { name: 'Claude', levels: L(3), max_amount: 'abc' }), await web('PUT', `/keys/${pk.id}`, { levels: { collections: 9 } }), await web('PUT', '/rules', { max_amount: -1 }), await web('PUT', '/rules', { max_amount: 80, min_cash: 10, blocked_parties: ['X'], notes: [] }), await web('PUT', `/keys/${lk.id}`, { levels: L(3), max_amount: 1 })])(), ([a, b, c, d, e, f]) => a.status === 200 && b.status === 400 && c.status === 400 && d.status === 400 && e.status === 200 && f.status === 404 && A.getProfile(pk.id).max_amount === 100 && A.getRules(pl).max_amount === 80);
    await tool(pk.key, 'check_action', { type: 'pay', party_name: 'Prov', amount: 1, iban: I1 });
    await checkAsync('S19 panel: olvidar un IBAN', web('DELETE', '/ibans', { party_key: 'prov' }), r => r.status === 200 && A.listPartyIbans(pl).length === 0);
    await checkAsync('S19 descargar mis datos incluye lo de agentes', call('GET', '/api/me/export', { auth: tkn }), r => r.data.agents?.actions.length > 0 && r.data.agents.rules.max_amount === 80);
    await checkAsync('S19 panel: quitar el perfil', web('DELETE', `/keys/${pk.id}`), r => r.status === 200 && A.getProfile(pk.id) === null);
  }

  /* Fase 5 */
  const W = require('../db/webhooks');
  const { runAgentEvents } = require('../services/agents/events');
  const evLic = account();
  balance(evLic, 100, { cash_alert_threshold: 500 });
  add(evLic, { invoice_number: 'E-1', invoice_date: ago(60), due_date: ago(30) });
  const sentTo = () => getDB().prepare('SELECT event_type FROM webhook_deliveries WHERE license_id = ?').all(evLic).map(r => r.event_type);
  runAgentEvents();
  check('S19 avisos: sin webhook no se envía ni se gasta la marca', () => sentTo().length === 0);
  W.createEndpoint(evLic, { url: 'https://127.0.0.1:9/x', events: ['cash.low', 'invoice.overdue'], description: '', livemode: true });
  runAgentEvents(); runAgentEvents();
  check('S19 avisos: caja baja y factura vencida, una sola vez cada una', () => sentTo().sort().join() === 'cash.low,invoice.overdue');
  const evKey = createApiKey(evLic, 'k');
  require('../db/actions').createActionsForAnalysis(evLic, null, [{ title: 'Llamar' }]);
  const tk1 = await tool(evKey.key, 'get_tasks');
  check('S19 tareas: ordenadas por prioridad, con cobro vencido y plan', () => tk1.data.tasks.some(t => t.kind === 'claim_payment') && tk1.data.tasks.some(t => t.can_complete) && tk1.data.tasks.every((t, i, a) => !i || a[i - 1].priority <= t.priority));
  const actId = tk1.data.tasks.find(t => t.can_complete).id;
  await checkAsync('S19 tareas: otra cuenta no la marca; la suya sí; las calculadas no', (async () => [await tool(otherKey, 'complete_task', { task_id: actId }), await tool(evKey.key, 'complete_task', { task_id: actId }), await tool(evKey.key, 'complete_task', { task_id: 'balance' }), await tool(evKey.key, 'get_tasks')])(), ([a, b, c, d]) => a.status === 404 && b.status === 200 && c.status === 400 && !d.data.tasks.some(t => t.id === actId));

  /* Fase 6 */
  const keyOf = (e) => e.party_nif || e.party_name.toLowerCase();
  const ref = '2026-05-10';
  const simE = ['2026-02-05', '2026-03-05', '2026-04-05'].flatMap((d, i) => [{ id: i, type: 'income', party_nif: 'A', party_name: 'Ana', invoice_date: d, base: 600, total: 600, vat_amount: 0, irpf_amount: 0, paid: true, paid_at: d }, { id: 9 + i, type: 'income', party_nif: 'B', party_name: 'Beto', invoice_date: d, base: 300, total: 300, vat_amount: 0, irpf_amount: 0, paid: true, paid_at: d }]);
  const sim = (decisions) => Sim.run({ entries: simE, balance: 1000, cushion: 0, legalForm: 'sociedad', dismissed: new Set(), ref, keyOf, decisions });
  check('S19 gemelo: sin hacer nada, 900 €/mes cobrados a 30 días (61 días de 30 €)', () => { const s = sim([{ kind: 'one_off_expense', amount: 1 }]); return s.assumed_monthly_income === 900 && s.baseline.at30 === 1030 && s.baseline.at90 === 2830; });
  check('S19 gemelo: gasto único resta exacto; antes de su fecha, no', () => { const s = sim([{ kind: 'one_off_expense', amount: 500, in_days: 40 }]); return s.difference.at30 === 0 && s.difference.at60 === -500 && s.difference.at90 === -500; });
  check('S19 gemelo: perder al cliente A quita 2/3 de lo nuevo; subir precios 10 % suma 10 %', () => sim([{ kind: 'lose_client', client: 'ana' }]).difference.at90 === -1220 && sim([{ kind: 'price_change', pct: 10 }]).difference.at90 === 183);
  check('S19 gemelo: mes sin trabajo quita 30 días de 30 €', () => sim([{ kind: 'no_work_month' }]).difference.at90 === -900);
  check('S19 gemelo: gasto fijo y contratar restan lo mismo (3 primeros de mes)', () => sim([{ kind: 'recurring_expense', amount: 100 }]).difference.at90 === -300 && sim([{ kind: 'hire', amount: 100 }]).difference.at90 === -300);
  check('S19 gemelo: combina varias', () => sim([{ kind: 'one_off_expense', amount: 500 }, { kind: 'lose_client', client: 'A' }]).difference.at90 === -1720);
  check('S19 gemelo: retraso de 30 días retrasa el cobro', () => sim([{ kind: 'payment_delay', days: 30 }]).difference.at90 === -900);
  const simBefore = JSON.stringify(F.allEntries(lic));
  await checkAsync('S19 simulate: no cambia el libro; cliente desconocido 404; basura 400', Promise.all([tool(key, 'simulate', { decisions: [{ kind: 'lose_client', client: 'Cliente Dos SL' }, { kind: 'hire', amount: 100 }] }), tool(key, 'simulate', { decisions: [{ kind: 'lose_client', client: 'nadie' }] }), ...[undefined, [], [null], [{ kind: 'x' }], [{ kind: 'hire' }], [{ kind: 'price_change', pct: '5' }]].map(d => tool(key, 'simulate', { decisions: d }))]), ([a, b, ...bads]) => a.status === 200 && a.data.simulated.series.length < 20 && b.status === 404 && bads.every(r => r.status === 400) && JSON.stringify(F.allEntries(lic)) === simBefore);

  /* Fases 7 y 8 */
  await checkAsync('S19 MCP: initialize anuncia recursos, atajos y vistas, y conserva las instrucciones de antes', rpc(key, 'initialize', {}), r => { const x = r.data.result; return x.capabilities.resources && x.capabilities.prompts && x.capabilities.extensions['io.modelcontextprotocol/ui'] && x.instructions.startsWith('Nokfi is an AI for small-business') && x.instructions.includes('business_briefing'); });
  const list = (await rpc(key, 'tools/list')).data.result.tools;
  check('S19 MCP: las 17 de siempre siguen primero y en el mismo orden', () => list.slice(0, 17).map(t => t.name).join() === 'extract_invoices,analyze,validate_tax_id,calculate_vat,calculate_withholding,estimate_model_130,fiscal_calendar,get_usage,issue_invoice,list_invoices,get_invoice,cancel_invoice,set_invoice_status,list_analyses,get_analysis,rename_analysis,delete_analysis');
  check('S19 MCP: todas las nuevas tienen título, esquema y marca de lectura', () => list.slice(17).every(t => t.title && t.description && t.inputSchema?.type === 'object' && typeof t.annotations.readOnlyHint === 'boolean'));
  const res = await rpc(key, 'resources/read', { uri: 'nokfi://business/briefing' });
  check('S19 MCP: recurso del negocio = herramienta', () => JSON.parse(res.data.result.contents[0].text).currency === 'EUR');
  const ui = await rpc(key, 'resources/read', { uri: 'ui://nokfi/view.html' });
  check('S19 MCP Apps: la vista es HTML de su tipo, sin nada de fuera ni innerHTML', () => { const c = ui.data.result.contents[0]; return c.mimeType === 'text/html;profile=mcp-app' && !/https?:\/\/(?!www\.w3\.org)/.test(c.text) && !/innerHTML/.test(c.text) && list.find(t => t.name === 'simulate')._meta.ui.resourceUri === c.uri; });
  await checkAsync('S19 MCP: recurso y atajo desconocidos → error, no 500', Promise.all([rpc(key, 'resources/read', { uri: 'file:///etc/passwd' }), rpc(key, 'prompts/get', { name: 'constructor' }), rpc(key, 'prompts/get', { name: 'before_paying' })]), ([a, b, c]) => a.data.error && b.data.error && c.data.result.messages.length === 1);
  check('S19: borrar la licencia borra todo lo de agentes', () => { const id = account(); const k = createApiKey(id, 'x'); A.saveProfile(id, k.id, { name: 'x', levels: L(2), max_amount: null }); A.saveRules(id, { max_amount: 1, min_cash: 1, blocked_parties: [], notes: [] }); A.savePartyIban(id, 'k', 'n', 's', 'h', '1234'); db.deleteLicense(id); return ['agent_profiles', 'owner_rules', 'party_ibans'].every(t => getDB().prepare(`SELECT COUNT(*) c FROM ${t} WHERE license_id = ?`).get(id).c === 0); });

  /* Pestaña Agentes: textos claros */
  const path = require('path'), { pathToFileURL } = require('url');
  const front = (f) => import(pathToFileURL(path.join(__dirname, '../../frontend/src', f)).href);
  const U = await front('utils/agentSummary.js');
  const fmt = { eur: (x) => `E${x}`, date: (x) => `D${x}` };
  check('S19 pestaña: importes y fechas con formato; el texto del cliente no se toca', () =>
    U.summaryLines({ type: 'expense', count: 1, total: 5, items: ['−50.82 € · Bar 1.000 € · 2026-12-02', '2 × Pack 1.000 € · 99.5 €'] }, fmt).join('|') === 'E-50.82 · Bar 1.000 € · D2026-12-02|2 × Pack 1.000 € · E99.5'
    && U.summaryLines({ party: 'X', total: 2286.9, paid_at: '2026-12-03' }, fmt).join('|') === 'X|E2286.9|D2026-12-03'
    && U.summaryLines({ balance: 0 }, fmt)[0] === 'E0' && U.summaryLines({ task_id: 'action:7' }, fmt)[0] === '#7' && U.summaryLines(null, fmt).length === 0);
  check('S19 pestaña: manda el máximo más bajo; sin ninguno, null', () => U.effectiveLimit({ max_amount: 200 }, { max_amount: 50 }) === 50 && U.effectiveLimit({ max_amount: 200 }, { max_amount: null }) === 200 && U.effectiveLimit({ max_amount: 0 }, {}) === 0 && U.effectiveLimit({ max_amount: null }, { max_amount: null }) === null);
  {
    const fs = require('fs'), read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    const names = [...read('services/agents/write.js').matchAll(/tool: '(\w+)'/g), ...read('services/agents/legacy.js').matchAll(/'(\w+_invoice\w*)'/g), ...(read('routes/v1.js') + read('routes/mcp.js')).matchAll(/Legacy\.other\([^,]+, '(\w+)'/g)].map(x => x[1])
      .concat(['pay', 'issue_invoice', 'record_expense', 'claim_payment'].map(x => `check_action:${x}`));
    const missing = [];
    for (const l of ['es', 'en', 'fr', 'de', 'it', 'pl']) { const m = await front(`i18n/${l}.js`); const d = (m.default || m[l]).dev; for (const x of names) if (U.toolLabel(x, (k) => d[k.slice(4)] ?? k) === x) missing.push(`${l}:${x}`); }
    check('S19 pestaña: toda acción tiene nombre claro en los 6 idiomas', () => (names.length > 18 && !missing.length) || (console.log(names.length, missing), false));
    check('S19 pestaña: una acción desconocida enseña su nombre técnico', () => U.toolLabel('nueva', (k) => k) === 'nueva');
  }

  /* Arreglos antes de publicar */
  {
    const keep = Sec.secretId, bl = account(), bk = createApiKey(bl, 'b');
    let unhandled = 0; const onU = () => { unhandled++; };
    process.on('unhandledRejection', onU);
    const timed = (p) => Promise.race([p, new Promise(r => setTimeout(() => r({ status: 'colgado' }), 3000))]);
    let rs;
    const boom = Sec.sign; Sec.sign = () => { throw new Error('secreto roto'); };
    require('../db/invoicing').saveBillingProfile(bl, { legal_name: 'B SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid' });
    A.saveProfile(bl, bk.id, { name: 'b', levels: L(2), max_amount: null });
    try {
      rs = [await timed(tool(bk.key, 'set_cash_balance', { balance: 5 })), await timed(tool(bk.key, 'check_action', pay)), await timed(rpc(bk.key, 'tools/call', { name: 'check_action', arguments: pay })), await timed(call('POST', '/api/v1/invoices', { body: inv, auth: bk.key, headers: { 'Idempotency-Key': 's19-boom' } }))];
    } finally { Sec.sign = boom; }
    await new Promise(r => setTimeout(r, 50));
    process.off('unhandledRejection', onU);
    check('S19: si la firma falla → 500 controlado, sin tumbar el servidor ni colgarse', () => (rs.every(r => r.status === 500) && unhandled === 0) || (console.log(rs.map(r => r.status), unhandled), false));
    const bad = Sec.secretId; Sec.secretId = () => { throw new Error('secreto roto'); };
    let r2s; A.saveProfile(bl, bk.id, { name: 'b', levels: L(3), max_amount: 100 });
    try { r2s = await timed(tool(bk.key, 'add_ledger_entries', { entries: [exp] })); } finally { Sec.secretId = bad; }
    check('S19: sin secreto válido no se escribe nada en el libro', () => r2s.status === 500 && F.allEntries(bl).length === 0);
    check('S19: se han dejado las funciones como estaban', () => Sec.secretId === keep);
  }
  {
    const ml = account(), mk = createApiKey(ml, 'm');
    balance(ml, 1000);
    const [mid] = add(ml, { invoice_number: 'M-1', invoice_date: ago(5) });
    const w1 = await tool(mk.key, 'mark_entry_paid', { ledger_entry_id: mid });
    A.decideApproval(ml, w1.data.approval_id, true);
    const RealDate = Date; const shift = 86400000;
    global.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + shift); } static now() { return RealDate.now() + shift; } };
    let w2; try { w2 = await tool(mk.key, 'mark_entry_paid', { ledger_entry_id: mid }); } finally { global.Date = RealDate; }
    check('S19 cobrado sin fecha: el permiso vale aunque se apruebe al día siguiente', () => w2.status === 200 || (console.log(w2), false));
    A.saveRules(ml, { max_amount: null, min_cash: null, blocked_parties: ['B-83925677'], notes: [] });
    await checkAsync('S19 normas: el NIF bloqueado se reconoce con guiones', chk(pay, mk.key), r => codes(r).includes('party_blocked'));
    await checkAsync('S19 check: pagar 0 o un importe negativo → 400', Promise.all([chk({ ...pay, amount: -900 }, mk.key), chk({ ...pay, amount: 0 }, mk.key)]), rs => rs.every(r => r.status === 400));
  }

  if (rate === undefined) delete process.env.API_RATE_PER_MINUTE; else process.env.API_RATE_PER_MINUTE = rate;
};
