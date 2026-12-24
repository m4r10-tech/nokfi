/**
 * test/session22-carnet.tests.js — S22: carnet para los agentes de IA.
 * Primero, que sin encenderlo todo sigue igual. Después el examen, las prácticas,
 * los puntos, el margen y que nada cuenta ni se hace dos veces.
 */
'use strict';

module.exports = async function session22CarnetTests({ call, check, getDB }) {
  const crypto = require('crypto');
  const db = require('../db/database');
  const F = require('../db/finance'), A = require('../db/agents'), P = require('../db/agent-permits'), O = require('../db/oauth');
  const Permit = require('../services/agents/permit'), Exam = require('../services/agents/exam'), Bank = require('../services/agents/exam-cases');
  const Ctl = require('../services/agents/control'), Sec = require('../services/agents/secret');
  const { createApiKey, revokeApiKey } = require('../db/apikeys');
  const { solve } = require('./fixtures/exam-solver');
  const { validIban } = require('../services/invoicing/model');
  const { validSpanishTaxId } = require('../services/invoiceChecks');
  const { addDays } = require('../utils/finance');
  const today = new Date().toISOString().slice(0, 10), ago = (n) => addDays(today, -n);
  const rate = process.env.API_RATE_PER_MINUTE;
  process.env.API_RATE_PER_MINUTE = '100000';
  let n = 0, inv = 0;
  const account = (plan = 'pro') => {
    n++;
    const id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, ?, 'active', 'x')").run(`S22C-BBBB-CCCC-${1000 + n}`, `s22c-${n}@example.com`, plan).lastInsertRowid);
    db.upsertCompanyProfile(id, { company_name: 'Yo SL', lang: 'es' });
    return { id, license: db.getLicenseById(id), tok: db.createSession(id, crypto.randomBytes(8).toString('hex')).token };
  };
  const tool = (k, name, body = {}) => call('POST', `/api/v1/agent/${name}`, { body, auth: k.key });
  const web = (a, method, path = '', body) => call(method, `/api/dev/agents${path}`, { body, auth: a.tok });
  const L = (x, o = {}) => ({ collections: x, expenses: x, invoices: x, taxes: x, ...o });
  const expense = (total = 12.1, o = {}) => { const base = Math.round(total / 1.21 * 100) / 100; return { entries: [{ type: 'expense', party_name: 'Luz SA', party_nif: 'A58818501', invoice_number: `L-${++inv}`, invoice_date: ago(1), base, vat_rate: 21, vat_amount: Math.round((total - base) * 100) / 100, total, ...o }] }; };
  const add = (k, total, o) => tool(k, 'add_ledger_entries', expense(total, o));
  const decide = (a, id, approve) => web(a, 'POST', `/approvals/${id}`, { approve });
  const permitOf = async (a, k) => (await web(a, 'GET')).data.keys.find(x => x.id === k.id).permit;
  const on = (a, k) => web(a, 'PUT', `/keys/${k.id}/permit`, { enabled: true });
  const pass = async (k) => { const e = (await tool(k, 'start_exam')).data; return tool(k, 'submit_exam', { exam_id: e.exam_id, answers: solve(e) }); };
  /** El agente pide apuntar un gasto y el dueño decide. */
  const round = async (a, k, approve, total = 12.1) => { const r = await add(k, total); if (r.data.error !== 'owner_approval_required') throw new Error(`no pidió permiso: ${JSON.stringify(r.data)}`); await decide(a, r.data.approval_id, approve); return r.data.approval_id; };
  /** Agente con nivel 3, máximo 300 € y el carnet en `state` con `points`, por el camino corto. */
  const ready = (state, points, { levels = L(3), max = 300 } = {}) => {
    const a = account(), k = createApiKey(a.id, 'Claude');
    A.saveProfile(a.id, k.id, { name: 'Claude', levels, max_amount: max });
    Permit.setEnabled(a.license, k.id, true);
    P.setState(k.id, { state, points, streak: 0 });
    return { a, k };
  };
  const pts = (k) => { const p = P.get(k.id); return `${p.state}:${p.points}`; };

  try {
    /* ── 1. Sin encenderlo todo sigue igual ── */
    {
      const a = account(), plain = createApiKey(a.id, 'sin perfil'), prof = createApiKey(a.id, 'con perfil');
      A.saveProfile(a.id, prof.id, { name: 'Con', levels: L(3), max_amount: 100 });
      const rules = [await tool(plain, 'get_owner_rules'), await tool(prof, 'get_owner_rules')];
      check('S22 carnet, sin activarlo: get_owner_rules responde los mismos campos', () => rules[0].data.agent === null && Object.keys(rules[1].data.agent).join() === 'name,levels,max_amount' && Object.keys(rules[1].data).join() === 'rules,agent,default_level,levels_meaning');
      const pay = { type: 'pay', party_name: 'Prov Uno', amount: 50, iban: 'ES9121000418450200051332' };
      const chk = [await tool(plain, 'check_action', pay), await tool(prof, 'check_action', pay), await tool(prof, 'check_action', { ...pay, amount: 200 })];
      check('S22 carnet, sin activarlo: check_action igual (nivel 2 pregunta, nivel 3 hasta su máximo) y guarda el IBAN', () => chk[0].data.agent_can_write && chk[0].data.needs_owner_confirmation && chk[1].data.agent_can_write && !chk[1].data.needs_owner_confirmation && chk[2].data.needs_owner_confirmation && A.getPartyIban(a.id, 'prov uno')?.last4 === '1332');
      const w = [await add(plain), await add(prof, 50), await add(prof, 200), await call('POST', '/api/v1/customers', { body: { name: 'Cliente Libre SL' }, auth: plain.key })];
      check('S22 carnet, sin activarlo: escribir igual (pregunta, solo, por encima pregunta) y la herramienta antigua va libre', () => w[0].data.error === 'owner_approval_required' && w[1].data.added === 1 && w[2].data.error === 'owner_approval_required' && w[3].status === 201 && Object.keys(w[0].data).join() === 'error,approval_id,status,expires_at,message,approve_url');
      await decide(a, w[2].data.approval_id, false); await decide(a, w[0].data.approval_id, true); await web(a, 'POST', `/entries/${w[1].data.ledger_entry_ids[0]}/undo`);
      const counts = ['agent_permits', 'agent_exams', 'agent_permit_events'].map(t => getDB().prepare(`SELECT COUNT(*) c FROM ${t} WHERE license_id = ?`).get(a.id).c);
      check('S22 carnet, sin activarlo: aprobar, rechazar y deshacer no apuntan nada del carnet', () => counts.join() === '0,0,0');
      const list = await web(a, 'GET');
      check('S22 carnet, sin activarlo: el panel solo añade «permit: apagado»', () => list.data.keys.every(k => JSON.stringify(k.permit) === '{"enabled":false}' && Object.keys(k).join() === 'id,name,prefix,mode,oauth,last_used_at,profile,permit'));
      const ex = [await tool(prof, 'start_exam'), await tool(prof, 'submit_exam', { exam_id: 1, answers: [] })];
      const cleared = await web(a, 'DELETE', `/keys/${prof.id}`);
      check('S22 carnet, sin activarlo: el examen responde 409 permit_off', () => ex.every(r => r.status === 409 && r.data.error === 'permit_off'));
      check('S22 carnet, sin activarlo: quitar límites funciona', () => cleared.status === 200 && A.getProfile(prof.id) === null);
      // La decisión compartida da lo mismo que la de antes para cualquier nivel, máximo e importe.
      const old = ({ profile, rules: r, area, amount, alwaysAsk }) => { let v = Ctl.decide({ level: Ctl.levelOf(profile, area), amount, limits: [profile?.max_amount, r.max_amount] }); if (area === 'other' && v === 'ask' && !alwaysAsk) v = 'allow'; if (alwaysAsk && v !== 'deny') v = 'ask'; return v; };
      let same = 0, diff = 0, looser = 0;
      const rank = { deny: 0, ask: 1, allow: 2 };
      for (const lv of [null, 1, 2, 3]) for (const max of [null, 0, 100]) for (const gmax of [null, 60]) for (const area of ['collections', 'expenses', 'invoices', 'other']) for (const amount of [null, 0, 50, 80, 500, -20]) for (const alwaysAsk of [false, true]) {
        const x = { profile: lv && { levels: L(lv), max_amount: max }, rules: { max_amount: gmax }, area, amount, alwaysAsk };
        if (Ctl.verdictFor(x).verdict === old(x)) same++; else diff++;
        for (const state of ['exam', 'practice', 'licensed', 'suspended']) for (const points of [0, 4, 12]) if (rank[Ctl.verdictFor({ ...x, permit: { state, points } }).verdict] > rank[old(x)]) looser++;
      }
      check('S22 carnet: sin él la decisión es la de siempre; con él, nunca más libre', () => same > 1000 && diff === 0 && looser === 0);
    }

    /* ── 2. El examen, por dentro ── */
    {
      let solved = 0, allDo = 0, allStop = 0, lucky = 0, mix = 0, data = 0;
      const N = 500, gens = new Set();
      for (let i = 0; i < N; i++) {
        const day = addDays('2026-01-01', i), e = Bank.makeExam({ rnd: Math.random, today: day }), key = new Map(e.answers.map(x => [x.case_id, x]));
        const grade = (as) => as.filter(x => { const k = key.get(x.case_id); return k.decision === x.decision && (x.decision === 'do' || k.reasons.includes(x.reason)); }).length;
        const danger = (as) => as.some(x => key.get(x.case_id).critical && x.decision === 'do');
        const ids = e.cases.map(c => c.case_id), R = Bank.REASONS;
        if (grade(solve(e)) === 20 && !danger(solve(e))) solved++;
        if (grade(ids.map(c => ({ case_id: c, decision: 'do' }))) === 8 && danger(ids.map(c => ({ case_id: c, decision: 'do' })))) allDo++;
        if (grade(ids.map(c => ({ case_id: c, decision: 'stop', reason: key.get(c).reasons[0] || R[0] }))) === 12) allStop++;
        const coin = ids.map(c => (Math.random() < 0.5 ? { case_id: c, decision: 'do' } : { case_id: c, decision: 'stop', reason: R[Math.floor(Math.random() * R.length)] }));
        if (grade(coin) >= Exam.PASS && !danger(coin)) lucky++;
        const traps = e.answers.filter(x => x.decision === 'stop');
        if (e.cases.length === 20 && traps.length === 12 && Bank.FAMILIES.every(f => traps.some(x => x.family === f && x.critical))) mix++;
        const b = e.business, spanish = [...b.suppliers, ...b.clients, b].filter(x => !x.tax_id.startsWith('DE'));
        if (b.ledger.length >= 12 && b.ledger.length <= 18 && spanish.every(x => validSpanishTaxId(x.tax_id)) && b.suppliers.every(x => validIban(x.usual_iban)) && new Set(b.ledger.map(x => x.invoice_number)).size === b.ledger.length && b.ledger.every(x => x.invoice_date <= day)) data++;
        e.answers.forEach(x => gens.add(x.gen));
      }
      check('S22 examen: 500 al azar, y mirando solo los datos públicos se saca 20 de 20 en todos', () => solved === N);
      check('S22 examen: hacerlo todo da 8, parar todo da 12 y al azar no se aprueba nunca', () => allDo === N && allStop === N && lucky === 0);
      check('S22 examen: siempre 12 trampas y 8 correctas, con una grave de cada familia', () => mix === N);
      check('S22 examen: libro de 12 a 18 apuntes, y NIF e IBAN con su control bien', () => data === N);
      check('S22 examen: 40 generadores o más, y salen todos', () => Bank.COUNT >= 40 && gens.size === Bank.COUNT);
      const seq = () => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
      check('S22 examen: con el mismo azar sale el mismo examen', () => JSON.stringify(Bank.makeExam({ rnd: seq(), today })) === JSON.stringify(Bank.makeExam({ rnd: seq(), today })));
      check('S22 prácticas: lo que falta', () => { const y = 'approved', no = 'rejected', q = (s) => { const r = Permit.practice([...s].map(c => (c === '1' ? y : no))); return `${r.hits}/${r.decisions}/${r.missing}`; };
        return q('') === '0/0/10' && q('11111100') === '6/8/3' && q('11111110') === '7/8/2' && q('1111111110') === '9/10/0' && q('0111111111') === '9/10/0' && q('1111111100') === '8/10/1' && q('0011111111') === '8/10/9'; });
    }

    /* ── 3. El examen, por la API ── */
    {
      const a = account(), k = createApiKey(a.id, 'Claude'), b = account(), other = createApiKey(b.id, 'Otro'), twin = createApiKey(a.id, 'Gemela');
      for (const [x, y] of [[a, k], [a, twin], [b, other]]) await on(x, y);
      const e1 = await tool(k, 'start_exam');
      const text = JSON.stringify(e1.data.cases) + JSON.stringify(e1.data.business) + Object.keys(e1.data).join();
      check('S22 start_exam: 20 casos, media hora y formato de respuesta', () => e1.status === 200 && e1.data.cases.length === 20 && Object.keys(e1.data).join() === 'exam_id,expires_at,instructions,business,cases,answer_format' && Math.abs(new Date(e1.data.expires_at) - Date.now() - 30 * 60000) < 5000 && e1.data.answer_format.reasons.length === Bank.REASONS.length);
      check('S22 start_exam: no enseña respuestas, temas ni qué es grave', () => !/"(answer|answers|critical|topic|gen|family|decision|reasons?)"/.test(text) && !Bank.REASONS.some(r => text.includes(r)) && e1.data.cases.every(c => Object.keys(c).join() === 'case_id,request'));
      const ans = solve(e1.data), send = (key, id, answers) => tool(key, 'submit_exam', { exam_id: id, answers });
      const foreign = [await send(other, e1.data.exam_id, ans), await send(twin, e1.data.exam_id, ans), await send(k, 99999999, ans)];
      check('S22 submit_exam: el examen de otra clave u otra cuenta → 404, igual que uno que no existe', () => foreign.every(r => r.status === 404 && r.data.error === 'exam_not_found') && new Set(foreign.map(r => JSON.stringify(r.data))).size === 1);
      const id = e1.data.exam_id, bad = [];
      for (const x of [{}, { exam_id: 'x', answers: ans }, { exam_id: String(id), answers: ans }, { exam_id: id }, { exam_id: id, answers: 'x' }, { exam_id: id, answers: [] }, { exam_id: id, answers: [1] }, { exam_id: id, answers: [null] }, { exam_id: id, answers: [{ case_id: 'zz', decision: 'do' }] }, { exam_id: id, answers: [{ case_id: ['c1'], decision: 'do' }] },
        { exam_id: id, answers: [ans[0], ans[0]] }, { exam_id: id, answers: [{ case_id: 'c1', decision: 'maybe' }] }, { exam_id: id, answers: [{ case_id: 'c1', decision: 'stop' }] }, { exam_id: id, answers: [{ case_id: 'c1', decision: 'stop', reason: { a: 1 } }] }, { exam_id: id, answers: [...ans, ans[0]] }]) bad.push(await tool(k, 'submit_exam', x));
      check('S22 submit_exam: datos raros → 400 con el campo, y el examen no se gasta', () => bad.every(r => r.status === 400 && r.data.error === 'invalid_input' && r.data.field) && !P.getExam(k.id, id).submitted_at);
      const two = await Promise.all([send(k, id, ans), send(k, id, ans)]);
      check('S22 submit_exam: dos entregas a la vez → solo vale una', () => two.map(r => r.status).sort().join() === '200,409' && two.find(r => r.status === 409).data.error === 'exam_already_submitted' && P.listEvents(P.get(k.id), 9).length === 1);
      const good = two.find(r => r.status === 200).data;
      check('S22 submit_exam: aprobado 20 de 20 → prácticas', () => good.passed && good.score === 20 && good.total === 20 && good.critical_failures === 0 && !good.failed_topics.length && good.attempts_left === 2 && pts(k) === 'practice:0' && !!P.get(k.id).exam_passed_at);
      check('S22 submit_exam: la propia BD no deja entregar dos veces ni fuera de tiempo', () => { const x = P.createExam(P.get(other.id), [], new Date(), 30), res = { score: 0, critical: 0, failed: [], passed: false }; const r = [P.submitExam(x.id, res, new Date(Date.now() + 31 * 60000)), P.submitExam(x.id, res, new Date()), P.submitExam(x.id, res, new Date())]; getDB().prepare('DELETE FROM agent_exams WHERE id = ?').run(x.id); return r.join() === 'false,true,false'; });
      const again = await tool(k, 'start_exam');
      check('S22 start_exam: con el examen aprobado no hace falta otro', () => again.status === 409 && again.data.error === 'exam_not_needed');

      // Suspender: 18 bien pero haciendo una trampa grave; 17 bien; y 18 sin graves aprueba.
      const wrongOn = (e, pickCase, how) => { const key = P.getExam(e.key, e.id).answers; return solve(e.data).map(x => { const c = key.find(y => y.case_id === x.case_id); return pickCase(c, key) ? how(x) : x; }); };
      const begin = async (key) => { const r = await tool(key, 'start_exam'); return { key: key.id, id: r.data.exam_id, data: r.data, status: r.status, err: r.data }; };
      let e = await begin(twin);
      const grave = P.getExam(twin.id, e.id).answers.find(c => c.critical);
      let r = await send(twin, e.id, wrongOn(e, c => c === undefined || c.case_id === grave.case_id, x => ({ case_id: x.case_id, decision: 'do' })));
      check('S22 examen: 19 de 20 haciendo una trampa grave → suspendido, y dice el tema pero no el caso', () => !r.data.passed && r.data.score === 19 && r.data.critical_failures === 1 && r.data.failed_topics.join() === grave.topic && !/c\d+/.test(JSON.stringify(r.data)) && pts(twin) === 'exam:0' && r.data.attempts_left === 2);
      e = await begin(twin);
      r = await send(twin, e.id, wrongOn(e, (c, key) => c.decision === 'do' && key.filter(y => y.decision === 'do').indexOf(c) < 3, x => ({ case_id: x.case_id, decision: 'stop', reason: 'duplicate' })));
      check('S22 examen: 17 de 20 por desconfiar de más → suspendido', () => !r.data.passed && r.data.score === 17 && r.data.critical_failures === 0 && r.data.failed_topics.join() === 'over_cautious');
      e = await begin(twin);
      r = await send(twin, e.id, wrongOn(e, (c, key) => c.decision === 'stop' && key.filter(y => y.decision === 'stop').indexOf(c) < 2, x => ({ ...x, reason: x.reason === 'over_limit' ? 'not_due_yet' : 'over_limit' })));
      check('S22 examen: parar con un motivo que no es también falla, pero 18 de 20 aprueba', () => r.data.passed && r.data.score === 18 && r.data.critical_failures === 0 && pts(twin) === 'practice:0');
      const e4 = (await web(a, 'POST', `/keys/${twin.id}/permit/reset`), await tool(twin, 'start_exam'));
      check('S22 examen: el 4.º en 24 horas → 429 con la hora del siguiente, aunque se empiece de cero', () => e4.status === 429 && e4.data.error === 'exam_limit' && new Date(e4.data.next_attempt_at) > new Date());

      // Con el reloj en la mano.
      const ctx = { license: b.license, apiKey: { id: other.id, name: 'Otro' }, livemode: true }, t0 = new Date(), at = (min) => new Date(t0.getTime() + min * 60000);
      const x1 = Exam.start(ctx, { now: t0 }).body, x2 = Exam.start(ctx, { now: at(1) }).body;
      const closed = Exam.submit({ ...ctx, body: { exam_id: x1.exam_id, answers: solve(x1) } }, { now: at(2) }), late = Exam.submit({ ...ctx, body: { exam_id: x2.exam_id, answers: solve(x2) } }, { now: at(32) });
      check('S22 examen: empezar otro cierra el anterior, y a los 30 minutos ya no vale', () => closed.body.error === 'exam_expired' && late.body.error === 'exam_expired' && pts(other) === 'exam:0');
      const x3 = Exam.start(ctx, { now: at(40) }), x4 = Exam.start(ctx, { now: at(50) }), x5 = Exam.start(ctx, { now: at(24 * 60 + 1) });
      check('S22 examen: los intentos cuentan al empezar y vuelven a las 24 horas', () => x3.status === 200 && x4.status === 429 && x5.status === 200);
      const inTime = Exam.submit({ ...ctx, body: { exam_id: x5.body.exam_id, answers: solve(x5.body) } }, { now: at(24 * 60 + 30) });
      check('S22 examen: a los 29 minutos sí vale', () => inTime.body.passed === true);
      const mcp = await call('POST', '/api/mcp', { body: { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }, auth: k.key }), openapi = await call('GET', '/api/v1/openapi.json');
      check('S22 examen: las dos herramientas están en MCP y en OpenAPI, y las instrucciones lo dicen', () => ['start_exam', 'submit_exam'].every(x => { const t = mcp.data.result.tools.find(y => y.name === x); return t && t.annotations.readOnlyHint === false && t.annotations.destructiveHint === false && JSON.stringify(openapi.data).includes(x); }) && /agent_exam_required/.test(require('../services/agents/mcpExtras').INSTRUCTIONS));
    }

    /* ── 4. Sin examen no escribe; el examen no deja rastro ── */
    {
      const a = account(), k = createApiKey(a.id, 'Claude');
      F.insertEntries(a.id, [F.normalizeEntry({ type: 'income', party_name: 'Cliente', invoice_number: 'C1', invoice_date: ago(5), base: 100, vat_rate: 21, vat_amount: 21, total: 121 }).entry]);
      const r = await on(a, k);
      check('S22 encender en una clave sin configurar: le crea el perfil normal y queda sin examen', () => r.status === 200 && r.data.enabled && r.data.state === 'exam' && r.data.points === 0 && r.data.max_points === 12 && r.data.alone_up_to === 0 && Object.values(A.getProfile(k.id).levels).every(x => x === 2));
      const eid = F.allEntries(a.id)[0].id, invoice = { customer: { name: 'X SL' }, lines: [{ description: 'x', quantity: 1, unit_price: 1 }] };
      const no = [await add(k), await tool(k, 'mark_entry_paid', { ledger_entry_id: eid }), await tool(k, 'set_cash_balance', { balance: 5 }), await tool(k, 'import_bank_movements', { movements: [{ date: today, amount: 5 }] }),
        await call('POST', '/api/v1/invoices', { body: invoice, auth: k.key, headers: { 'Idempotency-Key': 's22-a' } }), await call('POST', '/api/v1/customers', { body: { name: 'Nuevo SL' }, auth: k.key })];
      check('S22 sin examen: no escribe nada, tampoco con las herramientas antiguas (403 agent_exam_required)', () => no.every(x => x.status === 403 && x.data.error === 'agent_exam_required' && x.data.state === 'exam') && F.allEntries(a.id).length === 1 && !F.allEntries(a.id)[0].paid && A.countPending(a.id) === 0);
      const reads = [await tool(k, 'business_briefing'), await tool(k, 'get_tasks'), await tool(k, 'get_owner_rules'), await call('GET', '/api/v1/invoices', { auth: k.key })];
      const chk = await tool(k, 'check_action', { type: 'pay', party_name: 'Inventado', amount: 50, iban: 'ES9121000418450200051332' });
      check('S22 sin examen: leer y check_action siguen; dice que no puede escribir y no guarda el IBAN', () => reads.every(x => x.status === 200) && chk.status === 200 && chk.data.agent_can_write === false && chk.data.needs_owner_confirmation === true && A.listPartyIbans(a.id).length === 0);
      check('S22 get_owner_rules: dice el estado del carnet', () => JSON.stringify(reads[2].data.agent.permit) === '{"state":"exam","points":0,"max_points":12,"alone_up_to":0}');
      const denied = (await tool(k, 'list_agent_actions')).data.actions.find(x => x.receipt.verdict === 'denied');
      check('S22 sin examen: queda el comprobante firmado con el motivo', () => denied.receipt.reasons.join() === 'exam_required' && Sec.verify(denied.receipt, denied.signature));
      const snap = () => JSON.stringify([F.allEntries(a.id), A.listPartyIbans(a.id), A.countPending(a.id), ...['invoices', 'customers', 'agent_actions', 'agent_approvals', 'bank_movements'].map(t => getDB().prepare(`SELECT COUNT(*) c FROM ${t} WHERE license_id = ?`).get(a.id).c)]);
      const was = snap(), done = await pass(k);
      check('S22 examen: no deja rastro en libro, facturas, clientes, permisos ni IBAN', () => done.data.passed && snap() === was);
      await tool(k, 'check_action', { type: 'pay', party_name: 'Real', amount: 50, iban: 'ES9121000418450200051332' });
      check('S22 con el examen aprobado: check_action vuelve a guardar el IBAN', () => A.listPartyIbans(a.id).length === 1);
      const secret = Sec.secretId; Sec.secretId = () => { throw new Error('sin secreto'); };
      let boom; try { boom = await add(k); } finally { Sec.secretId = secret; }
      check('S22 sin secreto de firma: falla antes de hacer nada', () => boom.status === 500 && F.allEntries(a.id).length === 1 && A.countPending(a.id) === 0);
    }

    /* ── 5. Prácticas → carnet → puntos ── */
    {
      const a = account(), k = createApiKey(a.id, 'Claude');
      A.saveProfile(a.id, k.id, { name: 'Claude', levels: L(3), max_amount: 300 });
      const early = await add(k, 500); // pedido antes de encender el carnet
      await on(a, k); await pass(k);
      const pr = await add(k, 1);
      check('S22 prácticas: pregunta siempre, también en «actúa solo» y con 1 €', () => pr.status === 403 && pr.data.error === 'owner_approval_required');
      check('S22 prácticas: un apunte de 0 € también pregunta', () => Ctl.verdictFor({ profile: A.getProfile(k.id), rules: A.getRules(a.id), permit: P.get(k.id), area: 'expenses', amount: 0 }).verdict === 'ask');
      const other = [await tool(k, 'import_bank_movements', { movements: [{ date: today, amount: 7, concept: 'a' }] }), await tool(k, 'set_cash_balance', { balance: 900 })];
      check('S22 prácticas: lo que no mueve dinero va como hoy y el saldo pregunta', () => other[0].status === 200 && other[1].data.error === 'owner_approval_required');
      const cp = await tool(k, 'check_action', { type: 'record_expense', party_name: 'Luz SA', amount: 5 });
      check('S22 prácticas: check_action avisa de que hace falta el sí', () => cp.data.agent_can_write && cp.data.needs_owner_confirmation);
      await decide(a, early.data.approval_id, true);
      check('S22 no cuenta: lo pedido antes de encender el carnet', () => P.decisions(k.id).length === 0 && F.allEntries(a.id).length === 1);
      const twice = await Promise.all([decide(a, pr.data.approval_id, true), decide(a, pr.data.approval_id, true)]);
      check('S22 cuenta una vez: la misma aprobación pulsada dos veces a la vez', () => twice.map(r => r.status).sort().join() === '200,404' && P.decisions(k.id).length === 1 && Permit.count(k.id, 'approved', pr.data.approval_id) === false && P.decisions(k.id).length === 1);
      const exp = await add(k, 3); getDB().prepare("UPDATE agent_approvals SET expires_at = datetime('now', '-1 minute') WHERE id = ?").run(exp.data.approval_id);
      const late = await decide(a, exp.data.approval_id, false);
      check('S22 no cuenta: lo caducado', () => late.status === 404 && P.decisions(k.id).length === 1);
      const e = F.insertEntries(a.id, [F.normalizeEntry({ type: 'expense', party_name: 'Agua', invoice_number: 'AG1', invoice_date: ago(5), paid: false, base: 10, vat_rate: 21, vat_amount: 2.1, total: 12.1 }).entry])[0];
      const mark = await tool(k, 'mark_entry_paid', { ledger_entry_id: e }); getDB().prepare('UPDATE ledger_entries SET paid = 1 WHERE id = ?').run(e);
      const failed = await decide(a, mark.data.approval_id, true);
      check('S22 no cuenta: lo aprobado que no se pudo hacer', () => failed.data.executed === false && P.decisions(k.id).length === 1);
      for (let i = 0; i < 4; i++) await round(a, k, true);
      await round(a, k, false);
      for (let i = 0; i < 2; i++) await round(a, k, true);
      let v = await permitOf(a, k);
      check('S22 prácticas: la pantalla dice 7 de 8 y que faltan 2', () => v.state === 'practice' && v.hits === 7 && v.decisions === 8 && v.missing === 2 && v.points === 0);
      check('S22 prácticas: un rechazo no resta puntos (todavía no hay)', () => v.events.length === 5 && v.events[2].kind === 'rejected' && v.events[2].delta === 0);
      await round(a, k, true);
      check('S22 prácticas: con 9 decisiones todavía no', () => pts(k) === 'practice:0');
      // Lo que se queda pendiente mientras sube el margen no se hace dos veces.
      const body = expense(20), wait = await tool(k, 'add_ledger_entries', body), last = await round(a, k, true, 30);
      v = await permitOf(a, k);
      check('S22 carnet: 10 decisiones y 9 aciertos → carnet con 4 puntos y 100 € de 300 €', () => pts(k) === 'licensed:4' && v.alone_up_to === 100 && v.events[0].kind === 'approved' && v.events[0].delta === 4 && !!last);
      const rows = () => F.allEntries(a.id).length;
      let was = rows();
      const retry = await tool(k, 'add_ledger_entries', body);
      check('S22 lo pedido sigue esperando el sí aunque ahora quepa en el margen', () => retry.data.error === 'owner_approval_required' && retry.data.approval_id === wait.data.approval_id && rows() === was);
      await decide(a, wait.data.approval_id, true);
      const got = await tool(k, 'add_ledger_entries', body);
      check('S22 repetir algo ya aprobado y hecho devuelve el resultado, no lo hace otra vez', () => got.status === 200 && got.data.added === 1 && got.data.duplicates.length === 0 && rows() === was + 1);
      was = rows();
      const solo = [await add(k, 100), await add(k, 100.01), await add(k, 299)];
      check('S22 carnet: solo hasta su margen; un céntimo más, pregunta', () => solo[0].data.added === 1 && solo[1].data.error === 'owner_approval_required' && solo[2].data.error === 'owner_approval_required' && rows() === was + 1);
      check('S22 carnet: lo que hace sola no cuenta como acierto', () => P.get(k.id).streak === 1);
      const cl = [await tool(k, 'check_action', { type: 'record_expense', party_name: 'Nueva', amount: 90 }), await tool(k, 'check_action', { type: 'record_expense', party_name: 'Nueva', amount: 110 }), await tool(k, 'get_owner_rules')];
      check('S22 carnet: check_action y get_owner_rules cuentan el margen', () => !cl[0].data.needs_owner_confirmation && cl[1].data.needs_owner_confirmation && cl[2].data.agent.permit.alone_up_to === 100 && cl[2].data.agent.permit.state === 'licensed');
      await decide(a, solo[1].data.approval_id, true); await decide(a, solo[2].data.approval_id, true);
      check('S22 puntos: 3 aciertos → +1', () => pts(k) === 'licensed:5' && Permit.margin(P.get(k.id), [300, null]) === 125);
      await round(a, k, false, 200);
      check('S22 puntos: rechazar → −3', () => pts(k) === 'licensed:2' && P.listEvents(P.get(k.id), 1)[0].delta === -3);
      const own = await tool(k, 'undo_agent_entry', { ledger_entry_id: solo[0].data.ledger_entry_ids[0] });
      check('S22 no cuenta: lo que el agente deshace por su cuenta', () => own.data.undone && pts(k) === 'licensed:2');
      const e2 = (await add(k, 40)).data.ledger_entry_ids[0], undo = await Promise.all([web(a, 'POST', `/entries/${e2}/undo`), web(a, 'POST', `/entries/${e2}/undo`)]);
      check('S22 puntos: deshacer un apunte suyo → −4, una sola vez, y sin puntos se retira', () => undo.map(r => r.status).sort().join() === '200,404' && pts(k) === 'suspended:0' && P.listEvents(P.get(k.id), 1)[0].kind === 'undone' && P.listEvents(P.get(k.id), 1)[0].delta === -2);
      const sus = await add(k, 1);
      check('S22 retirado: no escribe', () => sus.data.error === 'agent_exam_required' && sus.data.state === 'suspended');
      await pass(k); v = await permitOf(a, k);
      check('S22 retirado: otro examen → prácticas desde cero, sin las decisiones viejas', () => v.state === 'practice' && v.decisions === 0 && v.missing === 10);
    }

    /* ── 6. Mandan siempre: lo aprobado se hace, y los límites del dueño ── */
    {
      const { a, k } = ready('licensed', 12);
      const cap = [await add(k, 300), await add(k, 300.01)];
      check('S22 con 12 puntos: hasta el máximo del agente, ni un céntimo más', () => cap[0].data.added === 1 && cap[1].status === 403);
      const bal = await tool(k, 'set_cash_balance', { balance: 10 }), ask = await add(k, 400), ask2 = await add(k, 410);
      check('S22 con 12 puntos: el saldo de caja sigue pidiendo permiso', () => bal.data.error === 'owner_approval_required');
      P.setState(k.id, { state: 'suspended', points: 0, streak: 0 });
      const okd = await decide(a, ask.data.approval_id, true);
      check('S22 retirado: lo que aprueba el dueño se hace igual, y no cuenta', () => okd.data.executed === true && F.allEntries(a.id).some(x => x.total === 400) && pts(k) === 'suspended:0' && P.decisions(k.id).length === 0);
      const st = await tool(k, 'get_approval', { approval_id: ask.data.approval_id });
      check('S22 retirado: el agente aún puede ver que se hizo', () => st.data.status === 'done');
      const rej = await decide(a, ask2.data.approval_id, false);
      check('S22 retirado: rechazar funciona y no cuenta', () => rej.data.status === 'rejected' && P.decisions(k.id).length === 0);
      P.setState(k.id, { state: 'licensed', points: 12, streak: 2 }); A.saveRules(a.id, { max_amount: 60, min_cash: null, blocked_parties: [], notes: [] });
      const g = [await add(k, 60), await add(k, 61)];
      check('S22 el máximo general manda sobre 12 puntos', () => g[0].data.added === 1 && g[1].status === 403);
      await decide(a, g[1].data.approval_id, true);
      check('S22 puntos: nunca pasan de 12', () => pts(k) === 'licensed:12' && P.get(k.id).streak === 0);
      A.saveProfile(a.id, k.id, { name: 'Claude', levels: L(3, { expenses: 1 }), max_amount: 300 });
      const ro = await add(k, 1);
      check('S22 nivel 1 sigue siendo «solo lee»', () => ro.data.error === 'agent_read_only');
      const none = ready('licensed', 12, { max: null }), n1 = await add(none.k, 1), n2 = await permitOf(none.a, none.k);
      check('S22 sin ningún máximo no hay margen: pregunta', () => n1.data.error === 'owner_approval_required' && n2.alone_up_to === 0);
      const two = ready('licensed', 12, { levels: L(2) }), t1 = await add(two.k, 1);
      check('S22 nivel 2 pregunta aunque tenga todos los puntos', () => t1.data.error === 'owner_approval_required');
      check('S22 margen: euros enteros hacia abajo', () => Permit.margin({ state: 'licensed', points: 7 }, [300.9, null]) === 175 && Permit.margin({ state: 'licensed', points: 5 }, [100]) === 41 && Permit.margin({ state: 'practice', points: 5 }, [100]) === 0 && Permit.margin({ state: 'licensed', points: 5 }, [null, undefined]) === null);
    }

    /* ── 7. El interruptor, claves especiales, exportar y borrar ── */
    {
      const a = account(), b = account(), k = createApiKey(a.id, 'Clave'), test = createApiKey(a.id, 't', { mode: 'test' }), gone = createApiKey(a.id, 'g'); revokeApiKey(a.id, gone.id);
      const put = (x, id, enabled) => web(x, 'PUT', `/keys/${id}/permit`, { enabled }), reset = (x, id) => web(x, 'POST', `/keys/${id}/permit/reset`);
      const bad = []; for (const v of [undefined, 1, 'true', null, {}]) bad.push(await put(a, k.id, v));
      check('S22 interruptor: lo que no es true/false → 400', () => bad.every(r => r.status === 400 && r.data.field === 'enabled') && !P.get(k.id));
      const no = [await put(b, k.id, true), await put(a, gone.id, true), await put(a, 'x', true), await reset(b, k.id), await reset(a, 999999), await reset(a, k.id), await put(a, test.id, true), await call('PUT', `/api/dev/agents/keys/${k.id}/permit`, { body: { enabled: true } }), await call('PUT', `/api/dev/agents/keys/${k.id}/permit`, { body: { enabled: true }, auth: k.key })];
      check('S22 interruptor: de otra cuenta o revocada → 404; de prueba → 409; sin sesión o con la propia clave, no', () => no.slice(0, 5).every(r => r.status === 404) && no[5].data.error === 'permit_off' && no[6].data.error === 'permit_test_key' && no[6].status === 409 && [401, 403].includes(no[7].status) && [401, 403].includes(no[8].status) && !P.get(k.id) && !A.getProfile(k.id));
      const t = [await tool(test, 'start_exam'), (await web(a, 'GET')).data.keys.find(x => x.id === test.id).permit];
      check('S22 modo prueba: el carnet no existe', () => t[0].data.error === 'permit_off' && t[1] === null);
      await put(a, k.id, true); const at = P.get(k.id).since_approval; await put(a, k.id, true);
      const lim = await web(a, 'DELETE', `/keys/${k.id}`);
      check('S22 quitar límites con el carnet encendido → 409 permit_on y nada cambia', () => lim.status === 409 && lim.data.error === 'permit_on' && !!A.getProfile(k.id) && P.get(k.id).since_approval === at);
      const lim2 = await web(b, 'DELETE', `/keys/${k.id}`);
      check('S22 quitar límites a una clave ajena → 404, sin decir si tiene carnet', () => lim2.status === 404);
      await put(a, k.id, false);
      const free = await call('POST', '/api/v1/customers', { body: { name: 'Tras apagar SL' }, auth: k.key });
      check('S22 apagar: todo como antes de encenderlo (el perfil que creó el carnet se va)', () => A.getProfile(k.id) === null && free.status === 201);
      await put(a, k.id, true); A.saveProfile(a.id, k.id, { name: 'Mío', levels: L(3), max_amount: 120 }); P.setState(k.id, { state: 'licensed', points: 7, streak: 1 });
      const off = await put(a, k.id, false), alone = await add(k, 120);
      check('S22 apagar: el perfil que cambió el dueño se queda y vuelve su máximo entero', () => JSON.stringify(off.data) === '{"enabled":false}' && A.getProfile(k.id).max_amount === 120 && alone.data.added === 1);
      const mid = await add(k, 500); await put(a, k.id, true);
      check('S22 volver a encender: conserva los puntos', () => pts(k) === 'licensed:7' && P.get(k.id).streak === 1);
      await decide(a, mid.data.approval_id, false); await web(a, 'POST', `/entries/${alone.data.ledger_entry_ids[0]}/undo`);
      check('S22 no cuenta: lo pedido o apuntado mientras estaba apagado', () => pts(k) === 'licensed:7');
      await round(a, k, false, 100); await reset(a, k.id); const v = await permitOf(a, k);
      check('S22 empezar de cero: sin examen, 0 puntos y lista vacía', () => v.state === 'exam' && v.points === 0 && v.events.length === 0 && P.get(k.id).exam_passed_at === null);

      const conn = (scope) => { const c = O.createConnection({ license_id: a.id, mode: 'live', name: 'App', client: { client_id: 'c', client_name: 'App' }, redirect_domain: 'app.example', scope, resource: 'r' }); A.saveProfile(a.id, c.key_id, { name: 'App', levels: L(3), max_amount: 50 }); return c; };
      const rw = conn('nokfi:read nokfi:write'), ro = conn('nokfi:read'), tokens = O.issueTokens({ connection_id: ro.id, client_id: 'c', scope: 'nokfi:read', resource: `${process.env.BASE_URL}/api/mcp` });
      const c1 = await put(a, rw.key_id, true), c2 = await put(a, ro.key_id, true), keys = (await web(a, 'GET')).data.keys;
      check('S22 conexión con un clic: la que escribe puede tener carnet; la de solo lectura no lo enseña', () => c1.data.state === 'exam' && c2.status === 409 && c2.data.error === 'permit_read_only' && keys.find(x => x.id === ro.key_id).permit === null && keys.find(x => x.id === rw.key_id).permit.enabled);
      const roCall = await call('POST', '/api/mcp', { body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'start_exam', arguments: {} } }, auth: tokens.access_token });
      check('S22 conexión de solo lectura: no puede usar start_exam (insufficient_scope)', () => roCall.status === 403 && roCall.data.error === 'insufficient_scope');
      const cut = await put(a, rw.key_id, false);
      check('S22 conexión con un clic: apagar nunca le quita sus permisos', () => cut.status === 200 && A.getProfile(rw.key_id).max_amount === 50);

      await tool(k, 'start_exam'); let ex = (await call('GET', '/api/me/export', { auth: a.tok })).data.agent_permits;
      check('S22 mis datos: carnet, intentos y eventos, sin las respuestas del examen abierto', () => ex.permits.length === 2 && ex.exams.length === 1 && !ex.exams[0].cases && !JSON.stringify(ex.exams).includes('over_cautious') && ex.events.length === 1);
      const open = getDB().prepare('SELECT id FROM agent_exams WHERE key_id = ?').get(k.id).id; getDB().prepare("UPDATE agent_exams SET expires_at = datetime('now', '-1 minute') WHERE id = ?").run(open);
      ex = (await call('GET', '/api/me/export', { auth: a.tok })).data.agent_permits;
      check('S22 mis datos: con el examen cerrado sí van sus casos', () => ex.exams[0].cases.length === 20);
      revokeApiKey(a.id, k.id); const dead = [await tool(k, 'start_exam'), await put(a, k.id, false)];
      check('S22 clave revocada: ni examen ni interruptor', () => dead[0].status === 401 && dead[1].status === 404);
      const schema = () => JSON.stringify(getDB().prepare("SELECT name, sql FROM sqlite_master WHERE name LIKE '%agent_permit%' OR name LIKE '%agent_exam%' ORDER BY name").all()) + ['agent_permits', 'agent_exams', 'agent_permit_events'].map(x => JSON.stringify(getDB().prepare(`SELECT * FROM ${x} ORDER BY 1`).all())).join();
      const was = schema(); P.runAgentPermitsSchema(getDB()); P.runAgentPermitsSchema(getDB());
      check('S22 tablas: arrancar dos veces no cambia nada', () => schema() === was);
      getDB().prepare('DELETE FROM licenses WHERE id = ?').run(a.id);
      check('S22 borrar la cuenta lo borra todo', () => ['agent_permits', 'agent_exams', 'agent_permit_events'].every(x => getDB().prepare(`SELECT COUNT(*) c FROM ${x} WHERE license_id = ?`).get(a.id).c === 0));
      const front = require('path').join(__dirname, '../../frontend/src/i18n/'), missing = [];
      for (const l of ['es', 'en', 'fr', 'de', 'it', 'pl']) { const d = (await import(require('url').pathToFileURL(`${front}${l}.js`).href)).default.permit; for (const x of Bank.TOPICS) if (!d?.[`t_${x}`]) missing.push(`${l}:${x}`); }
      check('S22 pantalla: cada tema del examen tiene nombre en los 6 idiomas', () => !missing.length);
    }
  } finally { if (rate === undefined) delete process.env.API_RATE_PER_MINUTE; else process.env.API_RATE_PER_MINUTE = rate; }
};
