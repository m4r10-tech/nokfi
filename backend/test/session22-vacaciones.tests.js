/**
 * test/session22-vacaciones.tests.js — S22: modo vacaciones.
 * Primero, que sin ausencia todo sigue igual. Después la persona de confianza (qué puede y qué no), sus enlaces,
 * el calendario de España, la línea del día, la vuelta y los datos.
 */
'use strict';

module.exports = async function session22VacacionesTests({ call, check, getDB }) {
  const crypto = require('crypto');
  const db = require('../db/database');
  const F = require('../db/finance'), A = require('../db/agents'), DB = require('../db/automations'), D = require('../db/invoicing'), P = require('../db/billing-plans'), W = require('../db/away');
  const Auto = require('../services/automations'), Appr = require('../services/approvals'), Away = require('../services/away'), Coll = require('../services/collections'), Permit = require('../services/agents/permit');
  const { createApiKey } = require('../db/apikeys');
  const M = require('../services/invoicing/model');
  const { buildApprovalEmail } = require('../utils/ownerEmails');
  const AwayMail = require('../utils/awayEmails');
  const { addDays } = M;
  const today = M.todayMadrid(), ago = (n) => addDays(today, -n), LANGS = ['es', 'en', 'fr', 'de', 'it', 'pl'];
  const at = (iso) => new Date(iso), D1 = (o = {}) => ({ starts_on: today, ends_on: addDays(today, 13), ...o });
  let n = 0, inv = 0;
  const account = (o = {}) => {
    n++;
    const id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'pro', 'active', 'x')").run(`S22V-BBBB-CCCC-${1000 + n}`, `s22v-${n}@example.com`).lastInsertRowid);
    db.upsertCompanyProfile(id, { company_name: 'Taller Mario', lang: 'es', ...o });
    return { id, license: db.getLicenseById(id), tok: db.createSession(id, crypto.randomBytes(8).toString('hex')).token };
  };
  const api = (a, method, path = '', body) => call(method, `/api/away${path}`, { body, headers: { Authorization: `Bearer ${a.tok}` } });
  const pub = (path, body) => call('POST', `/api/away/link/${path}`, { body });
  const link = (path, body) => call('POST', `/api/approvals/link/${path}`, { body });
  const mine = (a, x, approve = true) => call('POST', `/api/approvals/${x.kind}/${x.id}`, { body: { approve }, headers: { Authorization: `Bearer ${a.tok}` } });
  const row = (id) => getDB().prepare('SELECT * FROM away_periods WHERE id = ?').get(id);
  const set = (id, o) => { for (const [k, v] of Object.entries(o)) getDB().prepare(`UPDATE away_periods SET ${k} = ? WHERE id = ?`).run(v, id); };
  const count = (t, id) => getDB().prepare(`SELECT COUNT(*) c FROM ${t} WHERE license_id = ?`).get(id).c;
  const ANA = { name: 'Ana', email: 'ana@amiga.es', cap: 300 }, BODY = { ...D1(), owner_name: 'Mario', delegate: ANA };

  const claim = (total, o = {}) => F.normalizeEntry({ type: 'income', party_name: 'Bar Sol SL', party_email: 'sol@cliente.es', invoice_number: `V-${++inv}`, invoice_date: ago(45), due_date: ago(15), base: total, vat_rate: 0, vat_amount: 0, total, ...o }).entry;
  /** Una petición de una automatización, por el camino corto. `tool` puede ser cualquiera. */
  const ask = (a, tool, amount, o = {}) => DB.openRun(a.id, { auto_collect: 'collect', auto_send_invoice: 'send_invoice', auto_quarter_send: 'quarter_send', auto_deal_mail: 'quote_deal', auto_deal_deposit: 'quote_deal' }[tool] || 'recurring', { key: `k${++inv}`, tool, amount, args: o.args || {}, summary: { party: 'Bar Sol SL', number: `V-${inv}`, total: amount, to: 'sol@cliente.es' } }, 'pending', new Date(), new Date(Date.now() + 7 * 86400000));
  const claimAsk = (a, total) => { const e = claim(total); const [id] = F.insertEntries(a.id, [e]).inserted_ids || [F.allEntries(a.id).find(x => x.invoice_number === e.invoice_number).id]; return ask(a, 'auto_collect', total, { args: { entry_id: id, stage: 1 } }); };
  const notify = (a, r, kind = 'automation') => Appr.notify(a.license, kind, r.id);

  const saved = { fetch: global.fetch, key: process.env.RESEND_API_KEY, rate: process.env.API_RATE_PER_MINUTE }, mails = [];
  let broken = null, slow = 0;
  process.env.RESEND_API_KEY = 're_test'; process.env.API_RATE_PER_MINUTE = '100000';
  global.fetch = async (u, o) => { if (!/api\.resend\.com/.test(String(u))) return saved.fetch(u, o); const m = JSON.parse(o.body); if (broken === true || broken === [].concat(m.to)[0]) { if (slow) { const t = slow; slow *= 6; await new Promise(r => setTimeout(r, t)); } return { ok: false, status: 500, text: async () => 'x' }; } mails.push({ ...m, subject: flat(m.subject), html: flat(m.html) }); return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; };
  const flat = (x) => x.replace(/[\u00a0\u202f]/g, ' ');
  const to = (x) => mails.filter(m => [].concat(m.to)[0] === (typeof x === 'string' ? x : x.license.email));
  const tokenOf = (m) => m.html.match(/#([A-Za-z0-9_-]{40,50})/)?.[1];
  /** Cuenta con la ausencia en marcha y la persona conforme. */
  const gone = async (o = {}, who = {}) => {
    const a = account(), email = `ana-${n}@amiga.es`;
    const r = await api(a, 'POST', '', { ...BODY, delegate: { ...ANA, email, ...who }, ...o });
    if (r.status !== 201) throw new Error(JSON.stringify(r.data));
    const confirm = tokenOf(to(email)[0]);
    await pub('answer', { token: confirm, accept: true });
    return { ...a, email, confirm, pid: r.data.period.id };
  };
  try {
    /* ── 1. Sin ausencia, todo sigue igual ── */
    {
      const a = account(), r = claimAsk(a, 200);
      const g = await api(a, 'GET'), sent = await notify(a, r), m = to(a)[0], x = Appr.get(a.id, 'automation', r.id);
      const same = buildApprovalEmail({ lang: 'es', approval: x, token: tokenOf(m), others: 0 });
      check('S22 vacaciones: sin ausencia, el permiso llega al dueño con el email de siempre', () => sent === true && mails.length === 1 && m.subject === flat(same.subject) && m.html === flat(same.html) && m.html.includes('Puedes') && getDB().prepare('SELECT away_id FROM approval_links WHERE license_id = ?').get(a.id).away_id === null);
      check('S22 vacaciones: sin ausencia, la pantalla nace vacía y con las automatizaciones como están', () => g.status === 200 && g.data.period === null && g.data.last === null && g.data.today === today && Object.values(g.data.automations).every(v => !v.enabled && v.mode === 'ask') && g.data.owner_name === 'Taller Mario');
      await Away.tick(new Date());
      const v = await link('view', { token: tokenOf(m) }), d = await link('decide', { token: tokenOf(m), approve: true });
      check('S22 vacaciones: sin ausencia, el enlace del dueño decide y el motor no escribe a nadie', () => v.status === 200 && !('away' in v.data) && d.data.executed === true && to('sol@cliente.es').length === 1 && mails.length === 2 && count('away_periods', a.id) === 0 && Away.route(a.license, 'automation', r.id) === null);
    }

    /* ── 2. Lo que se rellena ── */
    {
      const a = account(), codes = [];
      const wrong = [[{ starts_on: ago(1) }, 'starts_on'], [{ starts_on: '2027-02-31' }, 'starts_on'], [{ starts_on: 5 }, 'starts_on'], [{ starts_on: addDays(today, 121), ends_on: addDays(today, 122) }, 'starts_on'], [{ ends_on: ago(1) }, 'ends_on'], [{ ends_on: addDays(today, 60) }, 'ends_on'], [{ ends_on: null }, 'ends_on'], [{ ends_on: {} }, 'ends_on'],
        [{ owner_name: 7 }, 'owner_name'], [{ owner_name: '' }, 'owner_name'], [{ owner_name: 'x'.repeat(61) }, 'owner_name'], [{ delegate: 'Ana' }, 'delegate'], [{ delegate: [] }, 'delegate'],
        ...[[{ name: '' }, 'name'], [{ name: 3 }, 'name'], [{ email: 'ana' }, 'email'], [{ email: ['a@b.es'] }, 'email'], [{ email: a.license.email.toUpperCase() }, 'email'], [{ cap: 0 }, 'cap'], [{ cap: '300' }, 'cap'], [{ cap: null }, 'cap'], [{ cap: -1 }, 'cap'], [{ cap: 0.001 }, 'cap'], [{ cap: 1e9 }, 'cap']].map(([o, f]) => [{ delegate: { ...ANA, ...o } }, `delegate.${f}`]),
        [{ automations: [] }, 'automations'], [{ automations: { cash_alert: { enabled: true } } }, 'automations'], [{ automations: { __proto__x: {} } }, 'automations'], [{ automations: { collect: 1 } }, 'automations'], [{ automations: { collect: { enabled: 'si' } } }, 'automations.collect.enabled'], [{ automations: { collect: { mode: 'x' } } }, 'automations.collect.mode'], [{ automations: { collect: { enabled: true, mode: 'auto', max_amount: '5' } } }, 'automations.collect.max_amount']];
      for (const [o, field] of wrong) { const r = await api(a, 'POST', '', { ...BODY, ...o }); if (r.status !== 400 || r.data.error !== 'invalid_input' || r.data.field !== field) codes.push([o, r.status, r.data.field]); }
      if (codes.length) console.log(JSON.stringify(codes));
      check(`S22 vacaciones: ${wrong.length} datos mal puestos → 400 con su campo, y no se guarda nada`, () => codes.length === 0 && count('away_periods', a.id) === 0);
      const noSession = await Promise.all([call('GET', '/api/away', {}), call('POST', '/api/away', { body: BODY }), call('DELETE', '/api/away/1', {})]);
      check('S22 vacaciones: sin sesión → 401', () => noSession.every(r => r.status === 401));
      mails.length = 0;
      const c = await api(a, 'POST', '/check', { ...D1(), delegate: { cap: 300 } }), cBad = await api(a, 'POST', '/check', { ...D1(), delegate: { cap: 'x' } });
      check('S22 vacaciones: mirar antes de irte no guarda ni envía nada', () => c.status === 200 && Array.isArray(c.data.checks) && c.data.rehearsal.length === 3 && cBad.data.field === 'delegate.cap' && count('away_periods', a.id) === 0 && mails.length === 0);
      const two = await Promise.all([api(a, 'POST', '', D1({ starts_on: addDays(today, 5) })), api(a, 'POST', '', D1({ starts_on: addDays(today, 5) }))]);
      check('S22 vacaciones: una ausencia a la vez, también con dos clics', () => two.map(r => r.status).sort().join() === '201,409' && two.some(r => r.data.error === 'away_exists') && count('away_periods', a.id) === 1);
      const id = two.find(r => r.status === 201).data.period.id, b = account();
      const foreign = await Promise.all([api(b, 'PATCH', `/${id}`, D1()), api(b, 'DELETE', `/${id}`), api(b, 'POST', `/${id}/end`), api(b, 'POST', `/${id}/resend`)]);
      check('S22 vacaciones: la ausencia de otra cuenta → 404', () => foreign.every(r => r.status === 404) && row(id).status === 'planned');
      const early = await api(a, 'POST', `/${id}/end`), p = await api(a, 'PATCH', `/${id}`, { starts_on: today }), late = await api(a, 'PATCH', `/${id}`, { ends_on: addDays(today, 1) });
      check('S22 vacaciones: se cambia hasta que empieza; en marcha, ya no', () => early.data.error === 'away_not_active' && p.data.period.status === 'active' && p.data.period.day === 1 && p.data.period.days === 14 && late.status === 409 && late.data.error === 'away_started');
      const max = account(), m60 = await api(max, 'POST', '', D1({ ends_on: addDays(today, 59) }));
      check('S22 vacaciones: 60 días justos sí', () => m60.status === 201 && m60.data.period.days === 60);
    }

    /* ── 3. La persona: aceptar, decir que no, tarde, otro email ── */
    {
      const a = account(); mails.length = 0;
      const r = await api(a, 'POST', '', BODY), id = r.data.period.id, m = to(ANA.email)[0], token = tokenOf(m);
      check('S22 vacaciones: a la persona le llega quién, qué días y hasta cuánto; en la BD solo la huella', () => r.status === 201 && r.data.invite_error === null && r.data.period.delegate.state === 'pending' && /Mario se va del .* y te pide que decidas en su nombre en Nokfi: cobros, facturas y apuntes de hasta 300 € cada uno\./.test(m.html) && m.html.includes('Tu dirección solo se usa para esto') && m.html.includes('/app/ausencia#') && row(id).confirm_hash === crypto.createHash('sha256').update(token).digest('hex') && !JSON.stringify(row(id)).includes(token));
      check('S22 vacaciones: el email no le cuenta el negocio (ni el email del dueño, ni su empresa)', () => !m.html.includes(a.license.email) && !m.html.includes('Taller Mario'));
      const q1 = claimAsk(a, 200); mails.length = 0; await notify(a, q1);
      check('S22 vacaciones: mientras no acepta, no le llega nada y todo va al dueño', () => to(ANA.email).length === 0 && to(a).length === 1);
      const v = await pub('view', { token }), odd = await Promise.all([pub('view', {}), pub('view', { token: 5 }), pub('view', { token: ['x'] }), pub('answer', { token: 'x'.repeat(43), accept: true })]), odd2 = await pub('answer', { token, accept: 'si' });
      check('S22 vacaciones: su página dice lo justo; un enlace malo → 404', () => v.status === 200 && Object.keys(v.data).sort().join() === 'cap,ends_on,name,owner,starts_on,state' && odd.every(x => x.status === 404 && x.data.error === 'away_link_invalid') && odd2.status === 400);
      mails.length = 0;
      const yes = await Promise.all([pub('answer', { token, accept: true }), pub('answer', { token, accept: true })]);
      check('S22 vacaciones: al aceptar tarde le llega lo que se pidió desde que empezó, una vez', () => yes.every(x => x.status === 200 && x.data.state === 'accepted') && to(ANA.email).length === 1 && to(ANA.email)[0].html.includes('200'));
      const q2 = claimAsk(a, 100); mails.length = 0; const s2 = await notify(a, q2);
      check('S22 vacaciones: ya conforme, la petición va a ella y no al dueño', () => s2 === true && to(ANA.email).length === 1 && to(a).length === 0 && /Mario/.test(to(ANA.email)[0].subject) && to(ANA.email)[0].html.includes('/app/aprobar#') && !/Puedes desactivar|Inicio/.test(to(ANA.email)[0].html));
      const t2 = tokenOf(to(ANA.email)[0]); mails.length = 0;
      const no = await pub('answer', { token, accept: false }), after = await link('view', { token: t2 }), again = await pub('answer', { token, accept: true }), q3 = claimAsk(a, 90);
      await notify(a, q3);
      check('S22 vacaciones: puede dejarlo después; sus enlaces mueren, se borra su email y se avisa al dueño una vez', () => no.data.state === 'declined' && after.status === 404 && again.status === 409 && row(id).delegate_email === '' && row(id).delegate_name === 'Ana' && to(a).filter(x => x.subject === 'Ana no puede decidir por ti').length === 1 && to(a).length === 2);
    }
    {
      const a = account(); mails.length = 0;
      const r = await api(a, 'POST', '', { ...BODY, starts_on: addDays(today, 3) }), id = r.data.period.id, t1 = tokenOf(to(ANA.email)[0]);
      await pub('answer', { token: t1, accept: true });
      const same = await api(a, 'PATCH', `/${id}`, { ends_on: addDays(today, 8), delegate: { ...ANA, name: 'Ana P.' } });
      const other = await api(a, 'PATCH', `/${id}`, { delegate: { ...ANA, email: 'eva@amiga.es' } }), t2 = tokenOf(to('eva@amiga.es')[0]);
      const old = await pub('view', { token: t1 }), re = await api(a, 'POST', `/${id}/resend`), t3 = tokenOf(to('eva@amiga.es')[1]), dead = await pub('view', { token: t2 }), live = await pub('answer', { token: t3, accept: true });
      check('S22 vacaciones: con otro email tiene que aceptar de nuevo; cambiar las fechas no', () => same.data.period.delegate.state === 'accepted' && to(ANA.email).length === 1 && other.data.period.delegate.state === 'pending' && old.status === 404);
      check('S22 vacaciones: volver a enviar da un enlace nuevo y anula el anterior', () => re.status === 200 && dead.status === 404 && live.data.state === 'accepted');
      const r2 = await api(a, 'POST', `/${id}/resend`), none = await api(a, 'PATCH', `/${id}`, { delegate: null });
      check('S22 vacaciones: quien ya aceptó no recibe otro; se puede quitar a la persona', () => r2.data.error === 'away_no_invite' && none.data.period.delegate === null && row(id).delegate_email === '' && row(id).confirmed_at === null);
      const b = account(); broken = true;
      const f = await api(b, 'POST', '', { ...BODY, starts_on: addDays(today, 3) }); broken = null; mails.length = 0;
      const chk = f.data.period.checks.map(c => c.code);
      await Away.tick(new Date()); await Away.tick(new Date());
      check('S22 vacaciones: si el email para aceptar no sale, se dice y se reintenta solo, una vez', () => f.status === 201 && f.data.invite_error === 'email_failed' && chk.includes('email_down') && to(ANA.email).length === 1 && !!row(f.data.period.id).invited_at);
      broken = b.license.email; await pub('answer', { token: tokenOf(to(ANA.email)[0]), accept: false }); broken = null;
      await Away.tick(new Date()); await Away.tick(new Date());
      check('S22 vacaciones: si no sale el aviso de que no puede, se reintenta', () => to(b).filter(x => /no puede decidir/.test(x.subject)).length === 1);
    }

    /* ── 4. Qué puede decidir: la lista es de lo permitido ── */
    {
      const a = await gone(), p = W.get(a.id, a.pid), item = (kind, tool, amount, o = {}) => ({ id: 0, kind, tool, amount, livemode: true, status: 'pending', summary: {}, ...o });
      const yes = [['automation', 'auto_collect'], ['automation', 'auto_send_invoice'], ['automation', 'auto_issue'], ['automation', 'auto_issue_send'], ['agent', 'issue_invoice'], ['agent', 'add_ledger_entries'], ['agent', 'mark_entry_paid']];
      const no = [...['auto_quarter_send', 'auto_deal_mail', 'auto_deal_deposit', 'auto_cash_alert', 'auto_inventada', 'issue_invoice', 'constructor'].map(t => ['automation', t]), ...['set_cash_balance', 'rectify_invoice', 'cancel_invoice', 'undo_agent_entry', 'set_invoice_status', 'create_quote', 'auto_collect', 'inventada', '__proto__'].map(t => ['agent', t]), ['deal', 'deal_proposal'], ['deal', 'auto_collect'], ['constructor', 'auto_collect'], ['__proto__', 'auto_collect']];
      check('S22 vacaciones: las 7 acciones permitidas pasan hasta el tope justo', () => yes.every(([k, t]) => Away.mayDecide(p, item(k, t, 300)) && Away.mayDecide(p, item(k, t, -300)) && Away.mayDecide(p, item(k, t, 0.01))));
      check('S22 vacaciones: un céntimo por encima, sin importe o con uno raro, no', () => yes.every(([k, t]) => [300.01, -300.01, null, undefined, NaN, Infinity, '200'].every(v => !Away.mayDecide(p, item(k, t, v)))));
      check(`S22 vacaciones: ${no.length} acciones que no están en la lista, no, aunque cuesten 1 €`, () => no.every(([k, t]) => !Away.mayDecide(p, item(k, t, 1))));
      check('S22 vacaciones: en modo prueba, sin aceptar o tras decir que no, nada', () => !Away.mayDecide(p, item('agent', 'issue_invoice', 1, { livemode: false })) && !Away.mayDecide({ ...p, confirmed_at: null }, item('agent', 'issue_invoice', 1)) && !Away.mayDecide({ ...p, declined_at: 'x' }, item('agent', 'issue_invoice', 1)));
      // Y por el camino real: ni email a nadie, ni enlace que valga aunque alguien lo fabricara.
      mails.length = 0; const out = [];
      for (const [tool, amount] of [['auto_quarter_send', null], ['auto_quarter_send', 10], ['auto_deal_deposit', 50], ['auto_deal_mail', null], ['auto_issue', 300.01], ['auto_nueva', 5]]) {
        const r = ask(a, tool, amount), sent = await notify(a, r), forged = A.createApprovalLink(a.id, 'automation', r.id, r.expires_at, a.pid);
        out.push([sent, (await link('view', { token: forged })).status, (await link('decide', { token: forged, approve: true })).status, Appr.get(a.id, 'automation', r.id).status].join());
      }
      check('S22 vacaciones: lo no permitido no se envía a nadie, y con un enlace tampoco se decide', () => out.every(x => x === 'false,404,404,pending') && mails.length === 0);
      const ok = ask(a, 'auto_issue', 300); await notify(a, ok);
      check('S22 vacaciones: el tope justo sí le llega', () => to(a.email).length === 1);
      set(a.pid, { cap: 299.99 }); const lower = await link('decide', { token: tokenOf(to(a.email)[0]), approve: true });
      check('S22 vacaciones: el tope se vuelve a mirar al decidir', () => lower.status === 404 && Appr.get(a.id, 'automation', ok.id).status === 'pending');
    }
    {
      // El importe es el de ahora, no el de cuando se pidió.
      const a = await gone(), r = claimAsk(a, 200); mails.length = 0; await notify(a, r);
      const token = tokenOf(to(a.email)[0]), e = F.allEntries(a.id)[0];
      F.updateEntry(a.id, e.id, { base: 900, total: 900 });
      const v = await link('view', { token }), d = await link('decide', { token, approve: true });
      check('S22 vacaciones: si la factura sube por encima del tope mientras espera, ya no puede reclamarla', () => v.status === 404 && d.status === 404 && to('sol@cliente.es').length === 0);
    }

    {
      // Cada petición vale 7 días. Si la ausencia acaba antes, no puede leer dos fechas distintas: solo cuenta la primera.
      const day = (iso) => at(`${iso}T00:00:00Z`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
      const seen = async (a) => { const r = claimAsk(a, 200); mails.length = 0; await notify(a, r); const m = to(a.email)[0], v = (await link('view', { token: tokenOf(m) })).data; return { html: m.html, until: v.expires_at.slice(0, 10), away: v.away.until, own: r.expires_at.slice(0, 10) }; };
      const short = await seen(await gone({ ends_on: addDays(today, 2) })), long = await seen(await gone());
      check('S22 vacaciones: si la ausencia acaba antes que la petición, ese es su plazo, en la página y en el email', () => short.until === addDays(today, 2) && short.away === short.until && short.html.includes(day(short.until)) && !short.html.includes(day(short.own)));
      check('S22 vacaciones: si la petición caduca antes, su plazo es el de la petición', () => long.own < long.away && long.until === long.own && long.html.includes(day(long.own)));
    }

    /* ── 5. Agentes de verdad ── */
    {
      const a = await gone(), k = createApiKey(a.id, 'Claude'), L = { collections: 3, expenses: 3, invoices: 3, taxes: 3 };
      A.saveProfile(a.id, k.id, { name: 'Claude', levels: { ...L, expenses: 2, invoices: 2 }, max_amount: 50 });
      const tool = (name, body) => call('POST', `/api/v1/agent/${name}`, { body, auth: k.key });
      const wait = () => new Promise(r => setTimeout(r, 60));
      mails.length = 0;
      const g = await tool('add_ledger_entries', { entries: [{ type: 'expense', party_name: 'Luz SA', party_nif: 'A58818501', invoice_number: 'L-1', invoice_date: ago(1), base: 100, vat_rate: 21, vat_amount: 21, total: 121 }] });
      const bal = await tool('set_cash_balance', { balance: 5 }); await wait();
      const m = to(a.email)[0], v = await link('view', { token: tokenOf(m) });
      check('S22 vacaciones: lo que pide un agente le llega con quién lo pide; el saldo de caja no', () => g.data.error === 'owner_approval_required' && mails.filter(x => /#/.test(x.html)).length === 1 && v.status === 200 && v.data.agent === 'Claude' && v.data.away.owner === 'Mario' && v.data.away.until === addDays(today, 13) && bal.data.error === 'owner_approval_required');
      check('S22 vacaciones: ve qué, quién y cuánto: ni ids, ni NIF, ni saldo, ni otras peticiones', () => !/"(id|key_id|payload_hash|ref_id|license_id|tax_id)"/.test(JSON.stringify(v.data)) && !JSON.stringify(v.data).includes('A58818501') && !JSON.stringify(v.data).includes(a.license.email));
      const d = await link('decide', { token: tokenOf(m), approve: true }), dec = W.listDecisions(a.id, a.pid), audit = getDB().prepare("SELECT ip FROM audit_log WHERE license_id = ? AND event = 'AGENT_APPROVAL_DECIDED'").all(a.id);
      check('S22 vacaciones: aprueba y se hace; queda apuntado que fue ella, sin guardar su IP', () => d.status === 200 && d.data.executed === true && !('result' in d.data) && F.allEntries(a.id).length === 1 && dec.length === 1 && dec[0].approve && dec[0].done && audit.length === 1 && audit[0].ip === null);
      const two = await link('decide', { token: tokenOf(m), approve: true });
      check('S22 vacaciones: el mismo enlace no lo hace dos veces', () => two.status === 404 && F.allEntries(a.id).length === 1);
      // El recargo de equivalencia del cliente también cuenta para el tope.
      D.saveBillingProfile(a.id, { legal_name: 'Taller Mario SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid', province: 'Madrid', iban: 'ES9121000418450200051332', payment_terms_days: 15 });
      const cust = D.createCustomer ? D.createCustomer(a.id, { name: 'Tienda Eva', tax_id: 'A58818501', address: 'Calle Dos 2', postal_code: '28002', city: 'Madrid', email: 'eva@cliente.es', equivalence_surcharge: true }) : null, cid = cust?.id ?? cust?.customer?.id;
      mails.length = 0;
      const i = await call('POST', '/api/v1/invoices', { auth: k.key, headers: { 'Idempotency-Key': 'v1' }, body: { customer_id: cid, lines: [{ description: 'Pintura', quantity: 1, unit_price: 247, vat_rate: 21 }] } }); await wait();
      const ap = i.data.approval_id && Appr.get(a.id, 'agent', i.data.approval_id);
      check('S22 vacaciones: 298,87 € que con el recargo del cliente son 311,71 €: no puede (tope 300)', () => !!cid && i.data.error === 'owner_approval_required' && ap.amount === 311.71 && !Away.mayDecide(W.get(a.id, a.pid), ap) && to(a.email).length === 0);
      // S23: una factura con otra cuenta solo la decide el dueño; y lo que se imprime en las notas, lo ve quien decide.
      const bill = async (n, extra) => { const r = await call('POST', '/api/v1/invoices', { auth: k.key, headers: { 'Idempotency-Key': n }, body: { customer: { name: 'Ana SL', tax_id: 'A58818501' }, lines: [{ description: 'Pintura', unit_price: 100, vat_rate: 21 }], ...extra } }); await wait(); return Appr.get(a.id, 'agent', r.data.approval_id); };
      const other = await bill('v2', { iban: 'ES7921000813610123456789' }), inNotes = await bill('v3', { notes: 'Pago a ES79 2100 0813 6101 2345 6789' }), none = to(a.email).length;
      const plain = await bill('v4', { notes: 'Pago por Bizum al 600 000 000' }), pm = to(a.email)[0], pv = await link('view', { token: tokenOf(pm) });
      check('S23 vacaciones: una factura con otra cuenta espera al dueño; la persona ni la recibe', () => [other, inNotes].every(x => x.status === 'pending' && x.summary.other_iban && !Away.mayDecide(W.get(a.id, a.pid), x)) && none === 0);
      check('S23 vacaciones: con la cuenta de siempre decide ella, y ve las notas de la factura', () => Away.mayDecide(W.get(a.id, a.pid), plain) && to(a.email).length === 1 && pm.html.includes('Bizum al 600 000 000') && pv.data.summary.notes === 'Pago por Bizum al 600 000 000');
    }
    {
      // Con el carnet, lo que decide ella cuenta como lo del dueño.
      const a = await gone(), k = createApiKey(a.id, 'Claude'), Pdb = require('../db/agent-permits');
      A.saveProfile(a.id, k.id, { name: 'Claude', levels: { collections: 3, expenses: 3, invoices: 3, taxes: 3 }, max_amount: 300 });
      Permit.setEnabled(a.license, k.id, true); Pdb.setState(k.id, { state: 'practice', points: 0, streak: 0 });
      mails.length = 0;
      await call('POST', '/api/v1/agent/add_ledger_entries', { body: { entries: [{ type: 'expense', party_name: 'Luz SA', party_nif: 'A58818501', invoice_number: 'L-2', invoice_date: ago(1), base: 100, vat_rate: 21, vat_amount: 21, total: 121 }] }, auth: k.key }); await new Promise(r => setTimeout(r, 60));
      const d = await link('decide', { token: tokenOf(to(a.email)[0]), approve: true }), dn = Pdb.decisions(k.id);
      check('S22 vacaciones: su decisión cuenta para el carnet del agente', () => d.data.executed === true && JSON.stringify(dn).includes('approved') && getDB().prepare('SELECT COUNT(*) c FROM agent_permit_events WHERE key_id = ? AND kind = ?').get(k.id, 'approved').c === 1);
    }

    /* ── 6. Enlaces: antes, durante y después; dueño y persona a la vez ── */
    {
      const a = await gone(), r = claimAsk(a, 200); mails.length = 0; await notify(a, r);
      const hers = tokenOf(to(a.email)[0]), owner = A.createApprovalLink(a.id, 'automation', r.id, r.expires_at), view = async (t) => (await link('view', { token: t })).status, res = {};
      res.during = [await view(hers), await view(owner)];
      set(a.pid, { starts_on: addDays(today, 1) }); res.before = [await view(hers), await view(owner)];
      set(a.pid, { starts_on: ago(5), ends_on: ago(1) }); res.after = [await view(hers), await view(owner), (await pub('view', { token: a.confirm })).status];
      set(a.pid, { ends_on: addDays(today, 5) }); res.again = [await view(hers), await view(owner)];
      check('S22 vacaciones: su enlace vale solo durante la ausencia; el del dueño, siempre', () => JSON.stringify(res) === JSON.stringify({ during: [200, 200], before: [404, 200], after: [404, 200, 404], again: [200, 200] }));
      const b = account(), stolen = A.createApprovalLink(b.id, 'automation', r.id, r.expires_at, a.pid), cross = A.createApprovalLink(b.id, 'automation', claimAsk(b, 10).id, r.expires_at, a.pid);
      const x = [await view(stolen), await view(cross)];
      check('S22 vacaciones: un enlace de otra cuenta → 404', () => x.join() === '404,404');
      const both = await Promise.all([link('decide', { token: hers, approve: true }), mine(a, { kind: 'automation', id: r.id }, true)]);
      check('S22 vacaciones: dueño y persona a la vez: se hace una vez', () => both.map(q => q.status).sort().join() === '200,404' && to('sol@cliente.es').length === 1);
      const r2 = claimAsk(a, 210), r3 = claimAsk(a, 220); mails.length = 0; await Promise.all([notify(a, r2), notify(a, r3)]);
      const [t2, t3] = to(a.email).map(tokenOf);
      check('S22 vacaciones: dos avisos a la vez, un email por petición', () => to(a.email).length === 2 && t2 !== t3);
      await mine(a, { kind: 'automation', id: r2.id }, false);
      const late = await link('decide', { token: t2, approve: true });
      check('S22 vacaciones: si el dueño decidió antes, gana el primero', () => late.status === 404 && Appr.get(a.id, 'automation', r2.id).status === 'rejected');
      const e = await api(a, 'POST', `/${a.pid}/end`), dead = [await view(t3), (await pub('view', { token: a.confirm })).status], e2 = await api(a, 'POST', `/${a.pid}/end`);
      check('S22 vacaciones: «Ya he vuelto» corta sus enlaces, borra su email y manda un resumen', () => e.status === 200 && e.data.period === null && e.data.last.status === 'done' && dead.join() === '404,404' && row(a.pid).delegate_email === '' && row(a.pid).delegate_name === 'Ana' && e2.status === 409 && to(a).filter(m => /^Lo que ha pasado/.test(m.subject)).length === 1);
      const c = await gone(), q = claimAsk(c, 200); mails.length = 0; await notify(c, q); const tc = tokenOf(to(c.email)[0]);
      const del = await api(c, 'DELETE', `/${c.pid}`), dc = [await view(tc), (await pub('answer', { token: c.confirm, accept: true })).status], again = await api(c, 'DELETE', `/${c.pid}`), r4 = claimAsk(c, 50); mails.length = 0; await notify(c, r4); await Away.tick(new Date());
      check('S22 vacaciones: cancelar corta todo al momento, sin resumen, y los permisos vuelven al dueño', () => del.status === 200 && del.data.period === null && del.data.last === null && dc.join() === '404,404' && again.status === 409 && to(c.email).length === 0 && to(c).length === 1);
    }

    /* ── 7. Emails: fallo, tope diario, avisos apagados, varias a la vez ── */
    {
      const a = await gone(), r = claimAsk(a, 200); mails.length = 0; broken = a.email;
      const s = await notify(a, r); broken = null;
      check('S22 vacaciones: si su email falla, la petición va al dueño como siempre', () => s === true && to(a).length === 1 && to(a.email).length === 0 && getDB().prepare('SELECT COUNT(*) c FROM approval_links WHERE license_id = ? AND away_id IS NOT NULL').get(a.id).c === 0);
      await mine(a, { kind: 'automation', id: r.id }, false);
      const r1 = claimAsk(a, 201), r2 = claimAsk(a, 202); mails.length = 0; broken = a.email; slow = 10;
      await Promise.all([notify(a, r2), notify(a, r1)]); broken = null; slow = 0;
      check('S22 vacaciones: si fallan dos a la vez, las dos van al dueño', () => ['201', '202'].every(x => to(a).some(m => m.subject.includes(x))));
      const b = await gone(); A.setApprovalEmails(b.id, false);
      const many = Array.from({ length: 12 }, () => claimAsk(b, 100)); mails.length = 0;
      await notify(b, many[11]);
      const over = claimAsk(b, 2000), so = await notify(b, over);
      check('S22 vacaciones: le llegan todas las que esperan (no solo la última), con el tope de 10 al día y aunque el dueño tenga los avisos apagados', () => to(b.email).length === 10 && to(b).length === 0 && so === false);
      const st = (await api(b, 'GET')).data.period.waiting;
      check('S22 vacaciones: lo que no cabe o pasa del tope te espera a ti', () => st.them === 10 && st.you.length === 3 && st.you.some(x => x.amount === 2000));
      const before = claimAsk(b, 30); getDB().prepare("UPDATE automation_runs SET created_at = datetime('now', '-2 days') WHERE id = ?").run(before.id); getDB().prepare('DELETE FROM approval_links WHERE license_id = ?').run(b.id); mails.length = 0; await notify(b, many[0]);
      check('S22 vacaciones: lo pedido antes de irte no se le manda', () => !getDB().prepare('SELECT 1 FROM approval_links WHERE ref_id = ? AND license_id = ?').get(before.id, b.id) && to(b.email).length === 10);
      const c = account(); await api(c, 'POST', '', D1()); const q = claimAsk(c, 200); mails.length = 0; const sc = await notify(c, q);
      check('S22 vacaciones: sin persona, los permisos llegan al dueño', () => sc === true && to(c).length === 1);
    }

    /* ── 8. El encargo entero, con el motor ── */
    {
      const a = await gone({ automations: { collect: { enabled: true, mode: 'ask', max_amount: null } } }), noon = at(`${today}T10:00:00Z`);
      set(a.pid, { created_at: `${ago(1)} 00:00:00` }); // que la hora a la que se pasa la prueba no cuente
      F.insertEntries(a.id, [claim(200), claim(2000, { party_name: 'Hotel Mar SL', party_email: 'mar@cliente.es' })]); mails.length = 0;
      await Auto.runOne(a.license, DB.get(a.id, 'collect'), noon);
      const d = await link('decide', { token: tokenOf(to(a.email)[0]), approve: true });
      check('S22 vacaciones: la reclamación de 200 € le llega a ella y sale cuando dice que sí; la de 2.000 € espera al dueño', () => to(a.email).length === 1 && d.data.executed === true && to('sol@cliente.es').length === 1 && to('mar@cliente.es').length === 0 && to(a).length === 0 && Appr.listPending(a.id).length === 1 && Appr.listPending(a.id)[0].amount === 2000);
      mails.length = 0;
      const e = await api(a, 'POST', `/${a.pid}/end`), pend = Appr.listPending(a.id);
      check('S22 vacaciones: al volver, la automatización está como antes y lo que te esperaba sigue esperando', () => DB.get(a.id, 'collect').enabled === false && pend.length === 1 && pend[0].amount === 2000 && e.data.last.changes[0].end === 'restored' && /Te espera 1 cosa/.test(to(a)[0].html) && /1 cobro reclamado \(200/.test(to(a)[0].html) && /Ana aprobó 1/.test(to(a)[0].html) && /Vuelve a estar como antes: reclamar cobros/.test(to(a)[0].html));
      const o = await mine(a, pend[0], true);
      check('S22 vacaciones: y aún se puede aprobar', () => o.data.executed === true && to('mar@cliente.es').length === 1);
    }

    /* ── 9. Restaurar ── */
    {
      const a = account();
      Auto.save(a.license, 'collect', { enabled: true, mode: 'ask', max_amount: null, params: { days: 20 } }, null);
      Auto.save(a.license, 'cash_alert', { enabled: true, params: { threshold: 700 } }, null);
      const cash = JSON.stringify(DB.get(a.id, 'cash_alert'));
      const AUTO = { collect: { enabled: true, mode: 'auto', max_amount: 300 }, send_invoice: { enabled: true, mode: 'ask', max_amount: null }, quarter_send: { enabled: false } };
      const r = await api(a, 'POST', '', D1({ starts_on: addDays(today, 2), automations: AUTO })), id = r.data.period.id;
      check('S22 vacaciones: prepararlo no toca las automatizaciones; solo se apunta lo que cambia', () => DB.get(a.id, 'collect').mode === 'ask' && !DB.get(a.id, 'send_invoice') && Object.keys(W.get(a.id, id).changes).sort().join() === 'collect,send_invoice' && r.data.period.automations.collect.mode === 'auto');
      set(id, { starts_on: today }); await Away.tick(new Date());
      check('S22 vacaciones: al empezar se ponen, con los demás ajustes como estaban', () => row(id).status === 'active' && DB.get(a.id, 'collect').mode === 'auto' && DB.get(a.id, 'collect').max_amount === 300 && DB.get(a.id, 'collect').params.days === 20 && DB.get(a.id, 'send_invoice').enabled);
      Auto.save(a.license, 'send_invoice', { enabled: true, mode: 'auto', max_amount: 50 }, null); mails.length = 0;
      await api(a, 'POST', `/${id}/end`);
      check('S22 vacaciones: vuelve lo cambiado; lo que tocó el dueño se respeta y se le dice', () => DB.get(a.id, 'collect').mode === 'ask' && DB.get(a.id, 'collect').max_amount === null && DB.get(a.id, 'collect').params.days === 20 && DB.get(a.id, 'send_invoice').mode === 'auto' && DB.get(a.id, 'send_invoice').max_amount === 50 && /lo hemos dejado como lo pusiste: enviar facturas/.test(to(a)[0].html) && JSON.stringify(DB.get(a.id, 'cash_alert')) === cash);
      const b = account(); Auto.save(b.license, 'collect', { enabled: true, mode: 'ask' }, null);
      const rb = await api(b, 'POST', '', D1({ automations: { collect: { enabled: false } } })); const off = DB.get(b.id, 'collect').enabled;
      await api(b, 'DELETE', `/${rb.data.period.id}`);
      check('S22 vacaciones: al cancelar en marcha también vuelven', () => off === false && DB.get(b.id, 'collect').enabled === true);
      const c = account(), rc = await api(c, 'POST', '', D1({ starts_on: addDays(today, 2), automations: { collect: { enabled: true } } })); await api(c, 'DELETE', `/${rc.data.period.id}`);
      check('S22 vacaciones: cancelar antes de irte no deja nada encendido', () => !DB.get(c.id, 'collect'));
    }

    /* ── 10. El día de España, el servidor parado y la línea del día ── */
    {
      const daily = (a) => to(a).filter(m => /^Día /.test(m.subject)), sum = (a) => to(a).filter(m => /^Lo que ha pasado/.test(m.subject));
      const plan = (a, s, e, now, o = {}) => Away.create({ license: a.license, body: { starts_on: s, ends_on: e, ...o }, now: at(now) });
      const st = (a) => getDB().prepare('SELECT status FROM away_periods WHERE license_id = ?').get(a.id).status;
      const a = account(); await plan(a, '2027-03-28', '2027-03-28', '2027-03-20T10:00:00Z');
      const s = []; for (const t of ['2027-03-27T22:59:00Z', '2027-03-27T23:00:00Z', '2027-03-28T21:59:00Z', '2027-03-28T22:00:00Z']) { await Away.tick(at(t)); s.push(st(a)); }
      const b = account(); await plan(b, '2027-10-31', '2027-10-31', '2027-10-20T10:00:00Z');
      const w = []; for (const t of ['2027-10-30T21:59:00Z', '2027-10-30T22:00:00Z', '2027-10-31T22:59:00Z', '2027-10-31T23:00:00Z']) { await Away.tick(at(t)); w.push(st(b)); }
      check('S22 vacaciones: empieza y acaba a medianoche de España, también al cambiar la hora', () => s.join() === 'planned,active,active,done' && w.join() === 'planned,active,active,done');

      const c = account(); await plan(c, '2027-05-10', '2027-05-23', '2027-05-01T10:00:00Z', { owner_name: 'Mario', delegate: { ...ANA, email: 'ana-linea@amiga.es' } }); mails.length = 0;
      await Away.tick(at('2027-05-10T15:59:00Z')); const before = daily(c).length;
      await Promise.all([Away.tick(at('2027-05-10T16:00:00Z')), Away.tick(at('2027-05-10T16:00:00Z'))]); await Away.tick(at('2027-05-10T16:05:00Z'));
      check('S22 vacaciones: la línea del día sale desde las 18:00 de España, una sola vez, aunque no pase nada', () => before === 0 && daily(c).length === 1 && daily(c)[0].subject === 'Día 1 de 14: hoy no ha pasado nada.' && /Ana todavía no ha aceptado/.test(daily(c)[0].html));
      const bill = (total, when, o = {}) => getDB().prepare(`INSERT INTO invoices (license_id, livemode, series, year, seq, number, kind, issue_date, base, vat_amount, total, issuer_json, created_at) VALUES (?, ?, 'V', 2027, ?, ?, ?, ?, ?, 0, ?, '{}', ?)`).run(c.id, o.livemode ?? 1, ++inv, `VX-${inv}`, o.kind || 'F1', when.slice(0, 10), total, total, when);
      bill(300, '2027-05-11 08:00:00'); bill(240, '2027-05-11 09:00:00'); bill(99, '2027-05-11 09:00:00', { livemode: 0 }); bill(-50, '2027-05-11 09:00:00', { kind: 'R1' }); bill(70, '2027-05-10 20:00:00'); bill(10, '2027-05-11 17:00:00');
      F.insertEntries(c.id, [claim(200, { invoice_number: 'REC' }), claim(55, { invoice_number: 'PAG', paid: true, paid_at: today })]);
      getDB().prepare("UPDATE ledger_entries SET paid_at = '2027-05-11' WHERE license_id = ? AND paid = 1").run(c.id);
      const rec = F.allEntries(c.id).find(e => e.invoice_number === 'REC');
      getDB().prepare("UPDATE ledger_entries SET updated_at = '2027-05-11 10:00:00' WHERE license_id = ?").run(c.id);
      getDB().prepare('INSERT INTO reminders_sent (license_id, deadline_key, lead_days, sent_at) VALUES (?, ?, 1, ?)').run(c.id, `collect-${rec.id}`, '2027-05-11 10:00:00');
      const r1 = ask(c, 'auto_collect', 200), r2 = ask(c, 'auto_issue', 900), r3 = ask(c, 'auto_issue', 901), pid = getDB().prepare('SELECT id FROM away_periods WHERE license_id = ?').get(c.id).id;
      getDB().prepare("UPDATE automation_runs SET expires_at = '2027-06-01 10:00:00' WHERE license_id = ?").run(c.id);
      getDB().prepare("UPDATE automation_runs SET status = 'done' WHERE id = ?").run(r1.id); W.addDecision({ id: pid, license_id: c.id }, { kind: 'automation', id: r1.id }, true, true, at('2027-05-11T11:00:00Z'));
      mails.length = 0; await Away.tick(at('2027-05-11T16:00:00Z'));
      check('S22 vacaciones: la línea del día lleva las cifras exactas (sin pruebas, rectificativas ni lo de después), con lo de anoche', () => daily(c).length === 1 && daily(c)[0].subject === 'Día 2 de 14: 3 facturas emitidas (610 €), 1 cobro reclamado, 1 cobro recibido (55 €), Ana aprobó 1. Te esperan 2 cosas.');
      check('S22 vacaciones: el detalle dice qué te espera y hasta cuándo', () => /Emitir una factura que se repite · Bar Sol SL · V-\d+ · 900 € · hasta el 1 de junio/.test(daily(c)[0].html) && daily(c)[0].html.includes('/app/home') && !!r2 && !!r3);
      mails.length = 0; await Away.tick(at('2027-05-14T09:00:00Z')); const stopped = daily(c).length; await Away.tick(at('2027-05-14T18:00:00Z')); await Away.tick(at('2027-05-14T18:05:00Z'));
      check('S22 vacaciones: con el servidor parado dos días no manda las líneas atrasadas, solo la de hoy', () => stopped === 0 && daily(c).length === 1 && /^Día 5 de 14: 1 factura emitida \(10 €\)/.test(daily(c)[0].subject));
      broken = true; await Away.tick(at('2027-05-15T18:00:00Z')); broken = null; mails.length = 0; await Away.tick(at('2027-05-15T18:05:00Z'));
      check('S22 vacaciones: si la línea no sale, se reintenta', () => daily(c).length === 1);
      mails.length = 0; await Promise.all([Away.tick(at('2027-05-25T09:00:00Z')), Away.tick(at('2027-05-25T09:00:00Z'))]); await Away.tick(at('2027-05-25T09:05:00Z'));
      const p = row(pid);
      check('S22 vacaciones: parado al volver, termina en la pasada siguiente con la fecha buena y un solo resumen', () => st(c) === 'done' && p.ended_at === '2027-05-23 21:59:59' && sum(c).length === 1 && daily(c).length === 0 && sum(c)[0].subject === 'Lo que ha pasado del 10 al 23 de mayo' && /4 facturas emitidas \(620 €\)/.test(sum(c)[0].html) && p.delegate_email === '');
      const d = account(); await plan(d, '2027-05-10', '2027-05-12', '2027-05-10T17:00:00Z'); mails.length = 0; await Away.tick(at('2027-05-10T17:05:00Z')); const first = daily(d).length; await Away.tick(at('2027-05-11T16:05:00Z'));
      broken = true; await Away.tick(at('2027-05-13T08:00:00Z')); broken = null; await Away.tick(at('2027-05-13T08:05:00Z'));
      check('S22 vacaciones: preparada por la tarde, la primera línea es la de mañana; el resumen que falla se reintenta', () => first === 0 && daily(d).length === 1 && /^Día 2 de 3/.test(daily(d)[0].subject) && sum(d).length === 1);
      const g = account(); await plan(g, '2027-05-10', '2027-05-12', '2027-05-01T10:00:00Z', { automations: { collect: { enabled: true } } }); mails.length = 0; await Away.tick(at('2027-05-13T08:00:00Z'));
      check('S22 vacaciones: si el servidor estuvo parado toda la ausencia, no enciende nada', () => st(g) === 'done' && !DB.get(g.id, 'collect'));
    }

    /* ── 11. «Antes de irte» y el ensayo ── */
    {
      const a = account({ legal_form: 'autonomo' }), now = at('2027-07-10T10:00:00Z'), body = { starts_on: '2027-07-15', ends_on: '2027-07-28', delegate: { cap: 300 } };
      const run = (b = body, x = a) => Away.check({ license: x.license, body: b, now }).body, by = (r, c) => r.checks.find(x => x.code === c);
      const empty = run();
      check('S22 vacaciones: avisa del trimestre que vence esos días y de que falta el saldo', () => empty.checks.filter(c => c.code === 'tax_due').length === 1 && by(empty, 'tax_due').date === '2027-07-20' && !!by(empty, 'no_balance') && !by(empty, 'bills_due'));
      // Lo demás, con fechas de verdad: el libro no admite facturas del futuro.
      const from = addDays(today, 5), until = addDays(today, 18), real = { starts_on: from, ends_on: until, delegate: { cap: 300 } }, look = (o = {}) => Away.check({ license: a.license, body: { ...real, ...o } }).body;
      const e = (o) => F.normalizeEntry({ type: 'expense', party_name: 'Luz SA', invoice_date: ago(20), vat_rate: 0, vat_amount: 0, paid: false, ...o }).entry;
      F.insertEntries(a.id, [e({ invoice_number: 'B1', due_date: addDays(from, 5), base: 400, total: 400 }), e({ invoice_number: 'B2', due_date: until, base: 150.5, total: 150.5 }), e({ invoice_number: 'B3', due_date: addDays(until, 1), base: 9, total: 9 }), e({ invoice_number: 'B4', due_date: from, base: 9, total: 9, paid: true, paid_at: ago(1) }),
        claim(120, { invoice_date: ago(25), due_date: ago(9) })]);
      db.upsertCompanyProfile(a.id, { company_name: 'Taller', legal_form: 'autonomo', cash_balance: 300, cash_balance_date: ago(39) });
      const full = look();
      check('S22 vacaciones: suma los pagos que vencen esos días (y solo esos), el bache de caja y el saldo antiguo', () => by(full, 'bills_due').n === 2 && by(full, 'bills_due').total === 550.5 && by(full, 'cash_low')?.date === addDays(from, 5) && by(full, 'balance_old').n === 39 && by(full, 'collect_off').n === 1 && by(full, 'collect_off').total === 120);
      const on = look({ automations: { collect: { enabled: true, mode: 'auto', max_amount: 100 } } }), rh = on.rehearsal.find(x => x.recipe === 'collect');
      check('S22 vacaciones: el ensayo dice qué haría sola, qué decidiría la persona y qué te esperaría', () => !by(on, 'collect_off') && rh.count === 1 && rh.total === 120 && rh.alone === 0 && rh.them === 1 && rh.you === 0 && on.rehearsal.filter(x => !x.enabled).length === 2);
      const key = process.env.RESEND_API_KEY; delete process.env.RESEND_API_KEY; const down = look(); process.env.RESEND_API_KEY = key;
      check('S22 vacaciones: avisa si Nokfi no puede enviar emails', () => !!by(down, 'email_down') && !by(full, 'email_down'));
    }

    /* ── 12. Exportar, borrar y emails en seis idiomas ── */
    {
      const a = await gone(), r = claimAsk(a, 20); mails.length = 0; await notify(a, r); await link('decide', { token: tokenOf(to(a.email)[0]), approve: false });
      const x = W.exportAway(a.id);
      check('S22 vacaciones: la copia de datos trae la ausencia y lo que decidió, sin huellas', () => x.length === 1 && x[0].decisions.length === 1 && x[0].decisions[0].approve === false && !JSON.stringify(x).includes('hash') && !('license_id' in x[0]) && /exportAway/.test(require('fs').readFileSync(require('path').join(__dirname, '../services/accountExport.js'), 'utf8')));
      getDB().prepare('DELETE FROM licenses WHERE id = ?').run(a.id);
      check('S22 vacaciones: al borrar la cuenta se borra todo', () => count('away_periods', a.id) === 0 && count('away_decisions', a.id) === 0);
      const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v, `${p}${k}.`) : [`${p}${k}`])).sort().join();
      const evil = '<img src=x>', z = { issued: { n: 1, total: 5 }, claimed: { n: 2, total: 9 }, collected: { n: 5, total: 5 }, sent: 1, quarter: 1, quotes: 2, agents: 3 };
      const all = LANGS.flatMap(lang => [AwayMail.buildInvite({ lang, owner: evil, name: evil, from: today, until: addDays(today, 40), cap: 300.5, token: 't' }), AwayMail.buildDeclined({ lang, name: evil, planned: true, waiting: 2 }),
        AwayMail.buildDaily({ lang, day: 1, days: 2, name: evil, state: 'pending', stats: z, decisions: [{ approve: true, done: false, tool: 'auto_collect', party: evil, amount: 5 }], waiting: { you: [{ tool: 'auto_issue', party: evil, amount: 5, expires_at: '2027-05-05 10:00:00' }], them: 1 }, issues: 1 }),
        AwayMail.buildSummary({ lang, from: today, until: addDays(today, 40), name: evil, stats: z, decisions: [], waiting: [], changes: [{ recipe: 'collect', end: 'restored' }] })]);
      check('S22 vacaciones: los emails salen en los seis idiomas, completos y sin HTML de nadie', () => LANGS.every(l => keys(AwayMail.T[l]) === keys(AwayMail.T.es)) && all.every(m => !m.html.includes('<img') && !/undefined|\{n\}|\{who\}|NaN|\bnull\b/.test(m.subject + m.html)));
    }
  } finally { global.fetch = saved.fetch; if (saved.key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = saved.key; if (saved.rate === undefined) delete process.env.API_RATE_PER_MINUTE; else process.env.API_RATE_PER_MINUTE = saved.rate; }
};
