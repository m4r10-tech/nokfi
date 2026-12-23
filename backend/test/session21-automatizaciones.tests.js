/**
 * test/session21-automatizaciones.tests.js — S21: recetas con interruptor, ensayo,
 * permiso o tope, una sola vez por caso y aviso si algo deja de funcionar.
 */
'use strict';

module.exports = async function session21AutoTests({ call, check, getDB }) {
  const crypto = require('crypto');
  const db = require('../db/database');
  const F = require('../db/finance'), A = require('../db/agents'), DB = require('../db/automations'), D = require('../db/invoicing');
  const Auto = require('../services/automations'), Appr = require('../services/approvals'), Coll = require('../services/collections');
  const { collectStage } = require('../services/automations/recipes');
  const { NOTICE, ACTIONS, buildNoticeEmail } = require('../utils/ownerEmails');
  const { addDays } = require('../utils/finance');
  const now = new Date(`${new Date().toISOString().slice(0, 10)}T10:00:00Z`), today = now.toISOString().slice(0, 10);
  const ago = (n) => addDays(today, -n), later = (min) => new Date(now.getTime() + min * 60000), inDays = (n) => new Date(now.getTime() + n * 86400000);
  let n = 0;
  const account = () => {
    n++;
    const id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'mini', 'active', 'x')").run(`S21T-BBBB-CCCC-${1000 + n}`, `s21t-${n}@example.com`).lastInsertRowid);
    db.upsertCompanyProfile(id, { company_name: 'Yo SL', lang: 'es' });
    return { id, license: db.getLicenseById(id), tok: db.createSession(id, crypto.randomBytes(8).toString('hex')).token };
  };
  const entry = (o) => F.normalizeEntry({ type: 'income', party_name: 'Cliente Uno SL', party_email: 'uno@cliente.es', invoice_number: 'N1', invoice_date: ago(45), due_date: ago(15), base: 100, vat_rate: 21, vat_amount: 21, total: 121, ...o }).entry;
  const api = (a, method, path = '', body) => call(method, `/api/automations${path}`, { body, headers: { Authorization: `Bearer ${a.tok}` } });
  const turn = (a, recipe, o) => { const r = Auto.save(a.license, recipe, { enabled: true, ...o }, null, now); if (r.error) throw new Error(r.error); return r; };
  // Solo la cuenta de la prueba (runAll recorrería las de otros bloques).
  const run = (a, recipe, at = now) => { DB.sweep(at); return Auto.runOne(a.license, DB.get(a.id, recipe), at); };

  const saved = { fetch: global.fetch, key: process.env.RESEND_API_KEY }, mails = [];
  let broken = false;
  process.env.RESEND_API_KEY = 're_test';
  global.fetch = async (u, o) => { if (!/api\.resend\.com/.test(String(u))) return saved.fetch(u, o); if (broken) return { ok: false, status: 500, text: async () => 'x' }; mails.push(JSON.parse(o.body)); return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; };
  try {
    check('S21 auto: el aviso que toca (nunca «más de 60 días» antes de los 60, ni dos seguidos)', () => collectStage('2026-01-01', '2026-01-08', 7, 0) === 1 && collectStage('2026-01-01', '2026-01-07', 7, 0) === 0
      && collectStage('2026-01-01', '2026-01-20', 7, 1, '2026-01-08') === 0 && collectStage('2026-01-01', '2026-01-23', 7, 1, '2026-01-08') === 2 && collectStage('2026-01-01', '2026-02-20', 7, 2, '2026-01-23') === 0
      && collectStage('2026-01-01', '2026-03-03', 7, 2, '2026-01-23') === 3 && collectStage('2026-01-01', '2026-04-03', 7, 3, '2026-03-03') === 0 && collectStage('2026-01-01', '2026-12-03', 7, 0) === 0);

    /* Catálogo y validación */
    const a = account();
    let r = await api(a, 'GET');
    check('S21 auto: el catálogo sale apagado y preguntando', () => r.status === 200 && r.data.automations.length >= 4 && r.data.automations.every(x => !x.enabled && x.mode === 'ask' && !x.issue) && r.data.history.length === 0);
    const bad = [];
    for (const b of [{ mode: 'x' }, { max_amount: -1 }, { max_amount: '5' }, { enabled: 1 }, { params: { days: 0 } }, { params: { days: 1.5 } }, { params: { days: '7' } }]) bad.push((await api(a, 'PUT', '/collect', b)).status);
    const missing = [(await api(a, 'PUT', '/nada', {})).status, (await api(a, 'PUT', '/__proto__', {})).status, (await call('GET', '/api/automations', {})).status];
    check('S21 auto: datos no válidos → 400, receta que no existe → 404, sin sesión → 401', () => bad.every(s => s === 400) && missing.join() === '404,404,401' && !DB.get(a.id, 'collect'));

    /* Ensayo */
    F.insertEntries(a.id, [entry(), entry({ invoice_number: 'N2', due_date: ago(40), invoice_date: ago(60), total: 500, base: 500, vat_amount: 0 }), entry({ invoice_number: 'N3', party_email: '' }),
      entry({ invoice_number: 'N4', due_date: ago(20), paid: true, paid_at: ago(16) }), entry({ invoice_number: 'N5', due_date: ago(20), paid: true, paid_at: ago(5) })]);
    r = await api(a, 'POST', '/collect/preview', { params: { days: 7 } });
    check('S21 auto: el ensayo dice qué habría enviado el último mes y a quién le falta el email', () => {
      const by = (x) => r.data.items.filter(i => i.number === x);
      return by('N1').length === 1 && by('N1')[0].date === ago(8) && by('N2').length >= 2 && by('N4').length === 0 && by('N5').length === 1 && r.data.notes.some(x => x.code === 'no_email' && x.n === 1) && r.data.now.count === 2 && r.data.now.ask === 2;
    });
    check('S21 auto: el ensayo no envía ni guarda nada', () => mails.length === 0 && DB.listRuns(a.id).length === 0 && !DB.get(a.id, 'collect'));

    /* Modo «pregúntame» */
    await api(a, 'PUT', '/collect', { enabled: true, params: { days: 7 } });
    let out = await run(a, 'collect');
    check('S21 auto: pregunta sin enviar nada al cliente, con un solo email al dueño', () => out.asked === 2 && out.done === 0 && mails.length === 1 && mails[0].to[0] === a.license.email && mails[0].html.includes('/app/aprobar#'));
    out = await run(a, 'collect', later(5));
    check('S21 auto: no vuelve a preguntar lo mismo', () => out.asked === 0 && mails.length === 1);
    const pend = Appr.listPending(a.id);
    r = await call('GET', '/api/dashboard', { headers: { Authorization: `Bearer ${a.tok}` } });
    check('S21 auto: lo pendiente sale en Inicio', () => pend.length === 2 && r.data.approvals.length === 2 && r.data.approvals[0].tool === 'auto_collect' && r.data.automations.on === 1);
    const n1 = pend.find(p => p.summary.number === 'N1'), n2 = pend.find(p => p.summary.number === 'N2');
    const two = await Promise.all([1, 2].map(() => Appr.decide(a.license, 'automation', n1.id, true, {})));
    check('S21 auto: al aprobar se envía al cliente, una sola vez aunque se pulse dos', () => two.map(x => x.status).sort().join() === '200,404' && two.some(x => x.body.executed) && mails.filter(m => m.to[0] === 'uno@cliente.es').length === 1);
    F.updateEntry(a.id, F.allEntries(a.id).find(e => e.invoice_number === 'N2').id, { paid: true });
    await run(a, 'collect', later(10));
    const late = await Appr.decide(a.license, 'automation', n2.id, true, {});
    check('S21 auto: si se cobra mientras esperaba, desaparece y no se reclama', () => late.status === 404 && Appr.listPending(a.id).length === 0 && mails.filter(m => m.to[0] === 'uno@cliente.es').length === 1);
    const other = account();
    check('S21 auto: otra cuenta no puede decidir', () => Appr.get(other.id, 'automation', n1.id) === null);

    /* Modo «hazlo solo» con tope */
    const b = account();
    F.insertEntries(b.id, [entry({ invoice_number: 'B1' }), entry({ invoice_number: 'B2', total: 900, base: 900, vat_amount: 0 }), entry({ invoice_number: 'B3', party_name: 'Vetada SL' })]);
    A.saveRules(b.id, { max_amount: null, min_cash: null, blocked_parties: ['Vetada SL'], notes: [] });
    db.upsertCompanyProfile(b.id, { auto_collections: true });
    turn(b, 'collect', { mode: 'auto', max_amount: 500 });
    mails.length = 0;
    out = await run(b, 'collect');
    check('S21 auto: hace solo lo que no pasa del tope, pregunta lo demás y respeta las empresas bloqueadas', () => out.done === 1 && out.asked === 1 && mails.filter(m => m.to[0] === 'uno@cliente.es').length === 1 && !JSON.stringify(DB.listRuns(b.id)).includes('Vetada'));
    mails.length = 0;
    await Coll.runAutoCollections(now);
    check('S21 auto: la reclamación automática de Cobros no actúa a la vez', () => !mails.some(m => m.to[0] === 'uno@cliente.es' && /B2/.test(m.subject)));
    await run(b, 'collect', new Date(`${addDays(today, 1)}T03:00:00Z`));
    check('S21 auto: de madrugada no escribe a nadie', () => mails.filter(m => /B[12]/.test(m.subject)).length === 0);
    DB.sweep(inDays(8));
    check('S21 auto: sin respuesta en 7 días caduca', () => DB.listPending(b.id, inDays(8)).length === 0 && DB.listRuns(b.id).some(x => x.status === 'expired'));
    out = await run(b, 'collect', inDays(8));
    check('S21 auto: lo caducado se vuelve a proponer si sigue sin cobrar', () => out.asked === 1);
    Auto.save(b.license, 'collect', { enabled: false }, null, inDays(8));
    check('S21 auto: al apagarla, lo que esperaba deja de esperar', () => DB.listPending(b.id, inDays(8)).length === 0 && !DB.get(b.id, 'collect').enabled);

    /* Rechazar */
    const c = account();
    F.insertEntries(c.id, [entry({ invoice_number: 'C1' })]);
    turn(c, 'collect', {}); await run(c, 'collect');
    await Appr.decide(c.license, 'automation', Appr.listPending(c.id)[0].id, false, {});
    out = await run(c, 'collect', inDays(10));
    check('S21 auto: un «no» no se vuelve a preguntar', () => out.asked === 0 && !mails.some(m => /C1/.test(m.subject) && m.to[0] === 'uno@cliente.es'));

    /* Fallo del email */
    const d = account();
    F.insertEntries(d.id, [entry({ invoice_number: 'D1' })]);
    turn(d, 'collect', { mode: 'auto' }); broken = true; mails.length = 0;
    out = await run(d, 'collect');
    check('S21 auto: si el email falla no se da por hecho y la pantalla lo dice', () => out.done === 0 && DB.listRuns(d.id)[0].status === 'failed' && Auto.issueOf(d.license, DB.get(d.id, 'collect'), later(1)).code === 'email_failed' && !Coll.sentStages(d.id)[F.allEntries(d.id)[0].id]);
    broken = false;
    await run(d, 'collect', later(5)); const early = mails.length;
    await run(d, 'collect', later(20)); await run(d, 'collect', later(60));
    check('S21 auto: lo reintenta más tarde y se envía una sola vez', () => early === 0 && mails.length === 1 && DB.listRuns(d.id)[0].status === 'done');
    DB.openRun(d.id, 'collect', { key: 'corte', tool: 'auto_collect' }, 'running', now);
    DB.sweep(later(30));
    check('S21 auto: si el servidor se cae a medias no se repite, se avisa', () => { const x = DB.listRuns(d.id).find(q => q.result?.error === 'interrupted'); return x?.status === 'failed' && DB.listRetry(d.id, 'collect', inDays(5)).length === 0; });

    /* Enviar al emitir */
    const e = account();
    D.saveBillingProfile(e.id, { legal_name: 'Yo SL', tax_id: 'B12345674', address: 'C/ Uno 1', postal_code: '28001', city: 'Madrid', email: 'yo@yo.es' });
    const issue = (o = {}) => { const x = require('../services/invoicing').issue({ license: e.license, body: { customer: { name: 'Compra SL', tax_id: 'B76543214', address: 'C/ Dos 2', postal_code: '28002', city: 'Madrid', email: 'compra@cliente.es' }, lines: [{ description: 'Trabajo', quantity: 1, unit_price: 100, vat_rate: 21 }], ...o } }); if (x.status !== 201) throw new Error(JSON.stringify(x.body)); return x.body; };
    const at = (id, d2) => getDB().prepare('UPDATE invoices SET created_at = ? WHERE id = ?').run(d2.toISOString().slice(0, 19).replace('T', ' '), id);
    const old = issue(); at(old.id, new Date(now.getTime() - 3600000));
    turn(e, 'send_invoice', { mode: 'auto' });
    const f1 = issue(), f2 = issue(), f3 = issue(), f4 = issue({ customer: { name: 'Sin email SL', tax_id: 'B76543214', address: 'C/ Dos 2', postal_code: '28002', city: 'Madrid' } });
    for (const x of [f1, f2, f3, f4]) at(x.id, later(1));
    D.addEvent(e.id, f2.id, 'emailed', 'a mano'); D.cancelInvoice(e.id, f3.id, 'error', null);
    mails.length = 0;
    out = await run(e, 'send_invoice', later(5)); const soon = mails.length;
    out = await run(e, 'send_invoice', later(12));
    check('S21 auto: envía cada factura nueva a los 10 minutos con su PDF; ni las de antes, ni las enviadas a mano, ni las anuladas', () => soon === 0 && out.done === 1 && mails.length === 1 && mails[0].to[0] === 'compra@cliente.es' && mails[0].attachments[0].filename.endsWith('.pdf') && D.listEvents(e.id, f1.id).some(x => x.type === 'emailed'));
    await run(e, 'send_invoice', later(20));
    check('S21 auto: ninguna se envía dos veces', () => mails.length === 1);
    r = Auto.preview(e.license, 'send_invoice', {}, later(30));
    check('S21 auto: ensayo de envíos', () => r.count === 3 && r.notes.some(x => x.code === 'no_email' && x.n === 1) && r.notes.some(x => x.code === 'by_hand') && r.now.count === 0, );

    /* Avisos al dueño */
    const g = account();
    r = Auto.preview(g.license, 'cash_alert', {}, now);
    const noBal = r.notes[0].code;
    turn(g, 'cash_alert', { params: { threshold: 1000, days: 30 } });
    check('S21 auto: el aviso de caja sin saldo lo dice', () => noBal === 'no_balance' && Auto.issueOf(g.license, DB.get(g.id, 'cash_alert'), now).code === 'no_balance');
    db.upsertCompanyProfile(g.id, { cash_balance: 1500, cash_balance_date: today });
    F.insertEntries(g.id, [entry({ type: 'expense', party_name: 'Proveedor SL', invoice_number: 'P1', invoice_date: ago(5), due_date: addDays(today, 4), total: 800, base: 800, vat_amount: 0, paid: false })]);
    mails.length = 0;
    await run(g, 'cash_alert'); await run(g, 'cash_alert', later(5)); await run(g, 'cash_alert', inDays(1));
    check('S21 auto: avisa una vez de que la caja bajará', () => mails.length === 1 && mails[0].to[0] === g.license.email && /1000,00|1\.000,00/.test(mails[0].subject) && /700,00/.test(mails[0].html));
    turn(g, 'bills_due', { params: { days: 5 } }); mails.length = 0;
    await run(g, 'bills_due'); await run(g, 'bills_due', later(5));
    check('S21 auto: avisa una vez de cada pago que vence', () => mails.length === 1 && /Proveedor SL/.test(mails[0].html) && /800,00/.test(mails[0].html));
    broken = true; F.insertEntries(g.id, [entry({ type: 'expense', party_name: 'Otro SL', invoice_number: 'P2', invoice_date: ago(5), due_date: addDays(today, 3), total: 80, base: 80, vat_amount: 0, paid: false })]);
    await run(g, 'bills_due', later(10)); broken = false; await run(g, 'bills_due', later(15));
    check('S21 auto: un aviso que no salió se vuelve a intentar', () => mails.length === 2 && /Otro SL/.test(mails[1].html) && !/Proveedor SL/.test(mails[1].html));
    db.upsertCompanyProfile(g.id, { cash_balance: 90000, cash_balance_date: ago(45) });
    check('S21 auto: un saldo de hace más de 30 días se avisa', () => { const i = Auto.issueOf(g.license, DB.get(g.id, 'cash_alert'), now); return i.code === 'balance_old' && i.n === 45; });
    check('S21 auto: si lleva dos horas sin pasar, se ve', () => Auto.issueOf(g.license, DB.get(g.id, 'bills_due'), later(15 + 121)).code === 'not_running');
    check('S21 auto: al volver a encenderla no dice que lleva horas sin pasar', () => {
      const row = { ...DB.get(g.id, 'bills_due'), last_run_at: '2026-01-10 08:00:00', enabled_at: '2026-01-10 13:00:00' }, at = (h) => Auto.issueOf(g.license, row, new Date(`2026-01-10T${h}:00Z`))?.code;
      return at('13:04') !== 'not_running' && at('14:59') !== 'not_running' && at('15:01') === 'not_running';
    });
    // Pasada completa: una cuenta bloqueada no hace nada.
    getDB().prepare("UPDATE licenses SET status = 'suspended' WHERE id = ?").run(g.id);
    check('S21 auto: una cuenta que no está activa no ejecuta nada', () => !DB.listEnabled().some(x => x.license_id === g.id));
    getDB().prepare("UPDATE licenses SET status = 'active' WHERE id = ?").run(g.id);

    check('S21 auto: los emails están en los 6 idiomas y sin huecos', () => Object.keys(ACTIONS).every(l => ACTIONS[l].auto_collect && ACTIONS[l].auto_send_invoice && ['cash_alert', 'bills_due', 'balance_old'].every(k => {
      const m = buildNoticeEmail({ lang: l, kind: k, days: 5, items: [{ party: '<b>X</b>', number: 'N', total: 5, date: today, min_date: today, min: -3, threshold: 100 }] });
      return m.subject && !/undefined|NaN|Invalid|<b>X/.test(m.subject + m.html);
    })) && Object.keys(NOTICE).length === 6);
    const exp = await call('GET', '/api/me/export', { headers: { Authorization: `Bearer ${a.tok}` } });
    check('S21 auto: van en «descargar mis datos»', () => exp.data.automations.settings.length === 1 && exp.data.automations.runs.length === 2);
    const rec = await call('GET', '/api/finance/receivables', { headers: { Authorization: `Bearer ${a.tok}` } });
    check('S21 auto: Cobros sabe que la lleva una automatización', () => rec.data.automation === true);
  } finally {
    getDB().prepare("UPDATE company_profiles SET auto_collections = 0 WHERE license_id IN (SELECT id FROM licenses WHERE key LIKE 'S21T-%')").run(); // que no escriban a clientes en los bloques siguientes
    global.fetch = saved.fetch;
    if (saved.key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = saved.key;
  }
};
