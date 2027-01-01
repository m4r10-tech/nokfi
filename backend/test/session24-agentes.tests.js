/**
 * test/session24-agentes.tests.js — S24, bloque 4: lo que un agente de IA deja puesto y Nokfi hace después por su cuenta.
 * Primero, lo que Nokfi envía solo: a un email que escribió una IA no sale nada hasta que el dueño lo da por bueno.
 * Después, cuántos emails puede mandar cada cuenta al día, los webhooks que deja puestos una clave y el máximo al día de los agentes.
 */
'use strict';

module.exports = async function session24AgentesTests({ call, check, getDB }) {
  const crypto = require('crypto');
  const db = require('../db/database');
  const F = require('../db/finance'), DB = require('../db/automations'), D = require('../db/invoicing'), P = require('../db/billing-plans');
  const Auto = require('../services/automations'), Appr = require('../services/approvals'), Coll = require('../services/collections'), Away = require('../services/away');
  const S = require('../services/invoicing'), Quotes = require('../services/invoicing/quotes'), Rec = require('../services/invoicing/recurring'), Plan = require('../services/goals/plan');
  const M = require('../services/invoicing/model');
  const { daysBetween } = require('../utils/fiscalCalendar');
  const today = M.todayMadrid(), now = new Date(`${today}T10:00:00Z`), ago = (n) => M.addDays(today, -n), later = (min) => new Date(now.getTime() + min * 60000), inDays = (n) => new Date(now.getTime() + n * 86400000);
  let n = 0;
  const ISSUER = { legal_name: 'Taller Prueba SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid', province: 'Madrid', email: 'yo@taller.es', iban: 'ES9121000418450200051332', payment_terms_days: 15 };
  const account = (profile = {}) => {
    n++;
    const id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'pro', 'active', 'x')").run(`S24A-BBBB-CCCC-${1000 + n}`, `s24a-${n}@example.com`).lastInsertRowid);
    db.upsertCompanyProfile(id, { company_name: 'Taller', lang: 'es', legal_form: 'sociedad', cash_balance: 1000, cash_balance_date: today, ...profile });
    const r = D.saveBillingProfile(id, ISSUER);
    if (r.error) throw new Error(JSON.stringify(r));
    return { id, license: db.getLicenseById(id), tok: db.createSession(id, crypto.randomBytes(8).toString('hex')).token };
  };
  const api = (a, method, path, body) => call(method, `/api${path}`, { body, headers: { Authorization: `Bearer ${a.tok}` } });

  /** Una factura. `who`: 'ia' la hizo un agente; 'clave', un programa con su clave de API; 'web', el dueño. */
  const issue = (a, email, { who = 'ia', name = 'Compra SL', tax_id = 'B76543214', ...o } = {}) => {
    const r = S.issue({ license: a.license, source: who === 'web' ? 'web' : 'api', ai: who === 'ia', body: { customer: { name, tax_id, address: 'C/ Dos 2', postal_code: '28002', city: 'Madrid', email }, lines: [{ description: 'Trabajo', quantity: 1, unit_price: 100, vat_rate: 21 }], ...o } });
    if (r.status !== 201) throw new Error(JSON.stringify(r.body));
    return r.body;
  };
  const OTHER = { name: 'Otra SL', tax_id: 'A58818501' };
  /** Su cobro, vencido hace `days` días. */
  const overdue = (a, inv, days = 15) => getDB().prepare('UPDATE ledger_entries SET due_date = ?, invoice_date = ? WHERE license_id = ? AND invoice_id = ?').run(ago(days), ago(days + 30), a.id, inv.id);
  const entryOf = (a, inv) => F.allEntries(a.id).find(e => e.invoice_id === inv.id);
  const issuedAt = (inv, d) => getDB().prepare('UPDATE invoices SET created_at = ? WHERE id = ?').run(d.toISOString().slice(0, 19).replace('T', ' '), inv.id);

  const turn = (a, recipe, o) => { const r = Auto.save(a.license, recipe, { enabled: true, ...o }, null, now); if (r.error) throw new Error(r.error); return r; };
  const run = (a, recipe, at = now) => { DB.sweep(at); return Auto.runOne(a.license, DB.get(a.id, recipe), at); };
  const pend = (a, at = now) => DB.listPending(a.id, at);
  const decide = (a, p, yes = true) => Appr.decide(a.license, 'automation', p.id, yes, {});
  const flagged = (kind, a, id) => D.emailUnconfirmed(kind, a.id, id);
  /* Facturas que se repiten */
  const invoices = (a) => D.listInvoices(a.id), due = (id, date = today) => getDB().prepare('UPDATE recurring_invoices SET next_date = ?, day = ? WHERE id = ?').run(date, Number(date.slice(8, 10)), id);
  const repeat = (a, inv, o = {}) => { const r = Rec.create({ license: a.license, body: { from_invoice_id: inv.id, every_months: 1, next_date: M.addDays(today, 1), ...o } }); if (r.status !== 201) throw new Error(JSON.stringify(r.body)); due(r.body.id); return r.body; };

  const saved = { fetch: global.fetch, key: process.env.RESEND_API_KEY }, mails = [];
  let broken = false, full = false, hits = 0, gate = null; // full: el proveedor dice que hoy no caben más; gate: mientras no se abre, los emails se quedan saliendo
  process.env.RESEND_API_KEY = 're_test';
  global.fetch = async (u, o) => { if (!/api\.resend\.com/.test(String(u))) return saved.fetch(u, o); hits++; await gate; if (full) return { ok: false, status: 429, text: async () => '{"statusCode":429,"name":"daily_quota_exceeded","message":"You have reached your daily email sending quota."}' }; if (broken) return { ok: false, status: 500, text: async () => 'x' }; mails.push(JSON.parse(o.body)); return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; };
  const to = (x) => mails.filter(m => [].concat(m.to)[0] === (typeof x === 'string' ? x : x.license.email));
  const BAD = 'raro@otro-sitio.es', GOOD = 'compras@cliente.es';
  try {
    /* ── 1. Reclamar cobros, «hazlo solo» ── */
    {
      const a = account(), f = issue(a, BAD), own = issue(a, GOOD, { who: 'web', ...OTHER });
      overdue(a, f); overdue(a, own); mails.length = 0;
      turn(a, 'collect', { mode: 'auto' });
      let out = await run(a, 'collect');
      const [p] = pend(a);
      check('S24 agentes: «hazlo solo» escribe al cliente que puso el dueño, y al email que puso una IA no: pregunta', () => out.done === 1 && out.asked === 1 && to(GOOD).length === 1 && to(BAD).length === 0 && pend(a).length === 1 && p.summary.to === BAD && p.summary.number === f.number);
      check('S24 agentes: el permiso y su email dicen que esa dirección la puso una IA', () => p.summary.unconfirmed_email === true && to(a).length === 1 && to(a)[0].html.includes('Este email lo ha puesto tu IA. Compruébalo antes de aprobar') && to(a)[0].html.includes(BAD));
      out = await run(a, 'collect', later(5));
      check('S24 agentes: no lo pregunta dos veces', () => out.asked === 0 && out.done === 0 && to(a).length === 1 && to(BAD).length === 0);
      const r = await decide(a, p);
      check('S24 agentes: al aprobar sale, y esa dirección ya vale', () => r.body.executed && to(BAD).length === 1 && !flagged('invoice', a, f.id) && !flagged('customer', a, f.customer_id));
      out = await run(a, 'collect', inDays(20));
      check('S24 agentes: el siguiente recordatorio va solo', () => out.asked === 0 && out.done === 2 && to(BAD).length === 2 && pend(a, inDays(20)).length === 0);

      // Decir que no a una dirección mala y corregirla.
      const b = account(), fb = issue(b, BAD); overdue(b, fb); mails.length = 0;
      turn(b, 'collect', { mode: 'auto' }); await run(b, 'collect'); await decide(b, pend(b)[0], false);
      out = await run(b, 'collect', later(5));
      check('S24 agentes: un «no» no se vuelve a preguntar, ni en el aviso de siempre', () => out.asked === 0 && out.done === 0 && pend(b).length === 0 && to(BAD).length === 0);
      F.updateEntry(b.id, entryOf(b, fb).id, { party_email: GOOD });
      out = await run(b, 'collect', later(10));
      check('S24 agentes: si el dueño corrige la dirección, el recordatorio sale a la buena sin preguntar', () => out.done === 1 && to(GOOD).length === 1 && to(BAD).length === 0);

      // Corregirla mientras esperaba, sin contestar.
      const c = account(), fc = issue(c, BAD); overdue(c, fc); mails.length = 0;
      turn(c, 'collect', { mode: 'auto' }); await run(c, 'collect'); const [old] = pend(c);
      F.updateEntry(c.id, entryOf(c, fc).id, { party_email: GOOD });
      const late = await Auto.approvals.decide(c.license, old.id, true, {});
      check('S24 agentes: aprobar un permiso viejo no escribe a una dirección distinta de la que enseñaba', () => !late.body.executed && mails.filter(m => [BAD, GOOD].includes([].concat(m.to)[0])).length === 0);
      out = await run(c, 'collect', later(5));
      check('S24 agentes: y el recordatorio sale a la de ahora', () => out.done === 1 && to(GOOD).length === 1 && to(BAD).length === 0 && pend(c).length === 0);

      // El dueño guarda esa misma dirección en la ficha del cliente: la da por buena sin pasar por el permiso.
      const d = account(), fd = issue(d, BAD); overdue(d, fd); mails.length = 0;
      turn(d, 'collect', { mode: 'auto' }); await run(d, 'collect'); const had = pend(d).length;
      await api(d, 'PATCH', `/invoicing/customers/${fd.customer_id}`, { ...D.getCustomer(d.id, fd.customer_id) });
      out = await run(d, 'collect', later(5));
      check('S24 agentes: si el dueño guarda esa dirección en la ficha del cliente, lo que esperaba se hace solo', () => had === 1 && out.done === 1 && to(BAD).length === 1 && pend(d).length === 0 && DB.listRuns(d.id).filter(x => x.recipe === 'collect').length === 1);

      // Preguntando siempre: igual que antes, con el aviso.
      const e = account(), fe = issue(e, BAD); overdue(e, fe); overdue(e, issue(e, GOOD, { who: 'clave', ...OTHER })); mails.length = 0;
      turn(e, 'collect', { mode: 'ask' }); out = await run(e, 'collect');
      check('S24 agentes: en «pregúntame» pregunta los dos, y el aviso solo va en el de la IA', () => out.asked === 2 && pend(e).map(x => `${x.summary.to}:${!!x.summary.unconfirmed_email}`).sort().join() === [`${GOOD}:false`, `${BAD}:true`].sort().join());
      check('S24 agentes: el ensayo cuenta los que te preguntaría aunque lo pongas en «hazlo solo»', () => { const x = Auto.preview(e.license, 'collect', { mode: 'auto' }, later(1)).now; return x.count === 2 && x.ask === 1; });

      // Un programa con su clave de API no es una IA: todo como siempre.
      const g = account(), fg = issue(g, GOOD, { who: 'clave' }); overdue(g, fg); mails.length = 0;
      turn(g, 'collect', { mode: 'auto' }); out = await run(g, 'collect');
      check('S24 agentes: lo que mete un programa con su clave de API sale solo, como siempre', () => out.done === 1 && out.asked === 0 && to(GOOD).length === 1);
      // Y el tope de importe sigue mandando.
      const h = account(), fh = issue(h, GOOD, { who: 'web' }); overdue(h, fh); mails.length = 0;
      turn(h, 'collect', { mode: 'auto', max_amount: 50 }); out = await run(h, 'collect');
      check('S24 agentes: el tope de importe de la automatización sigue preguntando', () => out.asked === 1 && out.done === 0 && !pend(h)[0].summary.unconfirmed_email);
      turn(h, 'collect', { mode: 'auto', max_amount: 5000 }); out = await run(h, 'collect', later(5));
      check('S24 agentes: y lo que ya se preguntó por el tope sigue esperando, aunque luego se suba', () => out.done === 0 && pend(h).length === 1 && to(GOOD).length === 0);
      // Lo preguntado con la versión de antes (sin la dirección en la clave) no se pregunta otra vez.
      const k = account(), fk = issue(k, BAD); overdue(k, fk); mails.length = 0; turn(k, 'collect', { mode: 'auto' });
      DB.openRun(k.id, 'collect', { key: `${entryOf(k, fk).id}:1`, tool: 'auto_collect', amount: 121, args: { entry_id: entryOf(k, fk).id, stage: 1 }, summary: { to: BAD } }, 'pending', now, inDays(7));
      out = await run(k, 'collect'); const was = out.asked === 0 && pend(k).length === 1, r0 = await decide(k, pend(k)[0]);
      check('S24 agentes: un permiso pedido antes de este cambio sigue valiendo y no se duplica', () => was && r0.body.executed && to(BAD).length === 1);
    }

    /* ── 2. Enviar cada factura al emitirla ── */
    {
      const a = account(); turn(a, 'send_invoice', { mode: 'auto' });
      const f1 = issue(a, BAD), f2 = issue(a, BAD), f3 = issue(a, GOOD, { who: 'web', ...OTHER });
      for (const f of [f1, f2, f3]) issuedAt(f, later(1));
      mails.length = 0;
      let out = await run(a, 'send_invoice', later(12));
      check('S24 agentes: enviar cada factura: sola a quien puso el dueño, preguntando a quien puso una IA', () => out.done === 1 && out.asked === 2 && to(GOOD).length === 1 && to(BAD).length === 0 && pend(a).every(p => p.summary.unconfirmed_email && p.summary.to === BAD));
      const r = await decide(a, pend(a)[0]);
      out = await run(a, 'send_invoice', later(20));
      check('S24 agentes: aprobar una da por buena la dirección, y la otra que esperaba por lo mismo sale sola', () => r.body.executed && out.done === 1 && out.asked === 0 && to(BAD).length === 2 && pend(a).length === 0 && new Set(to(BAD).map(m => m.attachments[0].filename)).size === 2);
      const f4 = issue(a, BAD); issuedAt(f4, later(21)); out = await run(a, 'send_invoice', later(40));
      check('S24 agentes: y las siguientes de ese cliente, sin preguntar', () => out.done === 1 && out.asked === 0 && to(BAD).length === 3);
      const f5 = issue(a, 'nuevo@otro-sitio.es', { name: 'Tercera SL', tax_id: 'A08001851' }); issuedAt(f5, later(41)); out = await run(a, 'send_invoice', later(60));
      check('S24 agentes: otro cliente con otra dirección de la IA se vuelve a preguntar', () => out.asked === 1 && out.done === 0 && to('nuevo@otro-sitio.es').length === 0);
      await decide(a, pend(a, later(60))[0], false); out = await run(a, 'send_invoice', later(65));
      check('S24 agentes: y si dices que no, no sale ni se repite', () => out.asked === 0 && to('nuevo@otro-sitio.es').length === 0 && flagged('invoice', a, f5.id));

      // Si falla el email al aprobar, no se da nada por bueno y se puede volver a pulsar.
      const b = account(); turn(b, 'send_invoice', { mode: 'auto' }); const fb = issue(b, BAD); issuedAt(fb, later(1)); mails.length = 0;
      await run(b, 'send_invoice', later(12)); broken = true; const bad = await decide(b, pend(b)[0]); broken = false;
      check('S24 agentes: si al aprobar el email no sale, sigue esperando y la dirección sigue sin darse por buena', () => !bad.body.executed && pend(b).length === 1 && flagged('invoice', b, fb.id) && to(BAD).length === 0);
      const ok = await decide(b, pend(b)[0]);
      check('S24 agentes: y al volver a aprobar, sale una vez', () => ok.body.executed && to(BAD).length === 1 && !flagged('invoice', b, fb.id));
    }

    /* ── 3. La reclamación automática de siempre (Cobros) ── */
    {
      const a = account({ auto_collections: true }), f = issue(a, BAD), own = issue(a, GOOD, { who: 'web', ...OTHER });
      overdue(a, f, 8); overdue(a, own, 8); mails.length = 0;
      await Coll.runAutoCollections(now);
      const [p] = pend(a);
      check('S24 agentes: la reclamación de Cobros también pregunta antes de escribir a un email de una IA', () => to(GOOD).length === 1 && to(BAD).length === 0 && pend(a).length === 1 && p.recipe === 'collect' && p.summary.unconfirmed_email && p.summary.to === BAD && to(a).length === 1 && to(a)[0].html.includes('Este email lo ha puesto tu IA'));
      const home = await api(a, 'GET', '/dashboard');
      check('S24 agentes: y lo que espera sale en Inicio', () => home.data.approvals.length === 1 && home.data.approvals[0].summary.unconfirmed_email === true);
      await Coll.runAutoCollections(inDays(1));
      check('S24 agentes: al día siguiente no lo repite', () => to(a).length === 1 && pend(a).length === 1 && to(BAD).length === 0 && to(GOOD).length === 1);
      const r = await decide(a, p);
      check('S24 agentes: al aprobar sale y queda apuntado como enviado', () => r.body.executed && to(BAD).length === 1 && Coll.sentStages(a.id)[entryOf(a, f).id] === 1);
      await Coll.runAutoCollections(inDays(25));
      check('S24 agentes: el siguiente aviso va solo', () => to(BAD).length === 2 && to(GOOD).length === 2 && pend(a, inDays(25)).length === 0);

      const b = account({ auto_collections: true }), fb = issue(b, BAD), fb2 = issue(b, BAD); overdue(b, fb, 8); overdue(b, fb2, 8); mails.length = 0;
      await Coll.runAutoCollections(now); const two = pend(b).length;
      F.updateEntry(b.id, entryOf(b, fb).id, { paid: true }); await decide(b, pend(b).find(x => x.summary.number === fb2.number), false);
      await Coll.runAutoCollections(inDays(1));
      check('S24 agentes: si se cobra mientras esperaba desaparece, y un «no» no se repite', () => two === 2 && pend(b).length === 0 && to(BAD).length === 0);
      await api(b, 'PATCH', `/invoicing/customers/${fb2.customer_id}`, { email: BAD }); await Coll.runAutoCollections(inDays(2));
      check('S24 agentes: el «no» a ese aviso se respeta aunque después se dé por buena la dirección', () => pend(b, inDays(2)).length === 0 && to(BAD).length === 0);
      F.updateEntry(b.id, entryOf(b, fb2).id, { party_email: GOOD }); await Coll.runAutoCollections(inDays(3));
      check('S24 agentes: corregida la dirección, el aviso sale a la buena', () => to(GOOD).length === 1 && to(BAD).length === 0);
    }

    /* ── 4. Facturas que se repiten ── */
    {
      const clear = (a) => getDB().prepare("DELETE FROM automation_runs WHERE license_id = ? AND recipe = 'recurring' AND case_key NOT LIKE 'mail:%'").run(a.id); // otro mes

      const a = account(), rec = repeat(a, issue(a, BAD), { auto: true }); mails.length = 0;
      let out = await run(a, 'recurring');
      const made = invoices(a)[0];
      check('S24 agentes: la que se repite se emite en su fecha aunque el email lo pusiera una IA, sin enviarla', () => out.done === 1 && invoices(a).length === 2 && made.source === 'recurring' && made.issue_date === today && to(BAD).length === 0 && P.getRecurring(a.id, rec.id).next_date > today && Auto.summary(a.license, now).issues.length === 0);
      out = await run(a, 'recurring', later(5)); await run(a, 'recurring', later(10));
      const [p] = pend(a);
      check('S24 agentes: solo pregunta el envío, una vez y con el aviso', () => out.asked === 1 && pend(a).length === 1 && p.tool === 'auto_send_invoice' && p.summary.number === made.number && p.summary.unconfirmed_email && to(a).length === 1 && invoices(a).length === 2);
      const r = await decide(a, p);
      check('S24 agentes: al aprobar sale esa factura, sin emitir otra', () => r.body.executed && to(BAD).length === 1 && invoices(a).length === 2 && D.listEvents(a.id, made.id).some(x => x.type === 'emailed'));
      due(rec.id); clear(a); out = await run(a, 'recurring', later(15));
      check('S24 agentes: el mes siguiente se emite y se envía sola', () => out.done === 1 && invoices(a).length === 3 && to(BAD).length === 2 && pend(a).length === 0);

      // «No» no pierde la factura, y con «enviar cada factura» encendida no se pregunta por los dos lados.
      const b = account(); turn(b, 'send_invoice', { mode: 'auto' }); const rb = repeat(b, issue(b, BAD), { auto: true });
      getDB().prepare("UPDATE invoices SET created_at = '2020-01-01 00:00:00' WHERE license_id = ?").run(b.id); mails.length = 0;
      await run(b, 'recurring'); issuedAt(invoices(b)[0], later(1));
      const both = async (at) => { await run(b, 'recurring', at); await run(b, 'send_invoice', at); };
      await both(later(15)); await both(later(20)); const asks = pend(b).length;
      await decide(b, pend(b)[0], false); await both(later(25)); await both(later(30));
      check('S24 agentes: con «enviar cada factura» encendida se pregunta una sola vez, también después de un «no»', () => asks === 1 && pend(b).length === 0 && to(b).length === 1 && to(BAD).length === 0);
      check('S24 agentes: decir que no al envío no quita la factura ni para las siguientes', () => invoices(b).length === 2 && invoices(b)[0].status === 'issued' && P.getRecurring(b.id, rb.id).active);

      // La última: el motor no se apaga hasta que se decide el envío.
      const c = account(), rc = repeat(c, issue(c, BAD), { auto: true }); getDB().prepare('UPDATE recurring_invoices SET end_date = ? WHERE id = ?').run(M.addDays(today, 5), rc.id); mails.length = 0;
      await run(c, 'recurring'); const still = DB.isOn(c.id, 'recurring') && !P.getRecurring(c.id, rc.id).active;
      await run(c, 'recurring', later(5)); const asked = pend(c).length; await decide(c, pend(c)[0]); await run(c, 'recurring', later(10));
      check('S24 agentes: también se pregunta por la última, y luego el motor se apaga', () => still && asked === 1 && to(BAD).length === 1 && !DB.isOn(c.id, 'recurring'));
      const c2 = account(), rc2 = repeat(c2, issue(c2, BAD), { auto: true }); mails.length = 0;
      await run(c2, 'recurring'); await run(c2, 'recurring', later(5)); Rec.update({ license: c2.license, id: rc2.id, body: { active: false } });
      const kept = pend(c2).length === 1 && DB.isOn(c2.id, 'recurring'); await decide(c2, pend(c2)[0], false); await run(c2, 'recurring', later(10));
      check('S24 agentes: ponerla en pausa no quita la pregunta de la que ya está emitida; tras el «no», el motor se apaga', () => kept && !DB.isOn(c2.id, 'recurring') && to(BAD).length === 0);

      // Dada por buena mientras esperaba, enviada a mano o anulada.
      const d = account(), rd = repeat(d, issue(d, BAD), { auto: true }); mails.length = 0;
      await run(d, 'recurring'); await run(d, 'recurring', later(5)); const wait = pend(d).length;
      await api(d, 'PATCH', `/invoicing/customers/${rd.customer_id}`, { ...D.getCustomer(d.id, rd.customer_id) }); out = await run(d, 'recurring', later(10));
      check('S24 agentes: si el dueño guarda esa dirección en la ficha, la factura que esperaba sale sola', () => wait === 1 && out.done === 1 && to(BAD).length === 1 && pend(d).length === 0);
      const d2 = account(), rd2 = repeat(d2, issue(d2, BAD), { auto: true }); mails.length = 0;
      await run(d2, 'recurring'); await api(d2, 'PATCH', `/invoicing/customers/${rd2.customer_id}`, { email: BAD }); broken = true; await run(d2, 'recurring', later(5)); broken = false;
      const failed = pend(d2).length === 0 && to(d2).length === 0; await run(d2, 'recurring', later(30)); await run(d2, 'recurring', later(60));
      check('S24 agentes: si ese envío falla se reintenta solo, sin preguntar ni emitir otra', () => failed && to(BAD).length === 1 && invoices(d2).length === 2 && pend(d2).length === 0);
      const e = account(); repeat(e, issue(e, BAD), { auto: true }); mails.length = 0;
      await run(e, 'recurring'); await run(e, 'recurring', later(5)); D.cancelInvoice(e.id, invoices(e)[0].id, 'x', null); await run(e, 'recurring', later(10));
      check('S24 agentes: anulada mientras esperaba, el permiso desaparece y no sale nada', () => pend(e).length === 0 && to(BAD).length === 0);

      // Preguntando antes de emitir: un solo sí para todo, con el aviso.
      const g = account(); repeat(g, issue(g, BAD)); mails.length = 0;
      out = await run(g, 'recurring'); const [q] = pend(g);
      check('S24 agentes: si pregunta antes de emitir, el permiso enseña el aviso', () => out.asked === 1 && q.tool === 'auto_issue_send' && q.summary.unconfirmed_email && to(g)[0].html.includes('Este email lo ha puesto tu IA') && invoices(g).length === 1);
      const yes = await decide(g, q); await run(g, 'recurring', later(5));
      check('S24 agentes: y con ese sí se emite, se envía y la dirección queda por buena', () => yes.body.executed && yes.body.result.sent === true && invoices(g).length === 2 && to(BAD).length === 1 && !flagged('customer', g, invoices(g)[0].customer_id) && pend(g).length === 0);

      // Sin ficha de cliente: vale lo que diga el apunte.
      const h = account(), base = issue(h, BAD, { save_customer: false }); repeat(h, base, { auto: true }); mails.length = 0;
      await run(h, 'recurring'); await run(h, 'recurring', later(5));
      check('S24 agentes: también cuando el cliente no está en la libreta', () => base.customer_id === null && to(BAD).length === 0 && pend(h).length === 1 && pend(h)[0].summary.unconfirmed_email);

      // Sin enviarla: la dirección tampoco queda por buena, así que su recordatorio pregunta.
      const k = account(); repeat(k, issue(k, BAD, { save_customer: false }), { auto: true, send: false }); mails.length = 0;
      await run(k, 'recurring'); overdue(k, invoices(k)[0]); getDB().prepare('UPDATE ledger_entries SET paid = 1 WHERE license_id = ? AND invoice_id != ?').run(k.id, invoices(k)[0].id);
      turn(k, 'collect', { mode: 'auto' }); out = await run(k, 'collect');
      check('S24 agentes: una que se repite sin enviarse no da por bueno el email para reclamarla', () => invoices(k).length === 2 && out.asked === 1 && out.done === 0 && to(BAD).length === 0);

      const l = account(), rl = repeat(l, issue(l, GOOD, { who: 'web' }), { auto: true }); mails.length = 0;
      out = await run(l, 'recurring');
      check('S24 agentes: con el email que puso el dueño, se emite y se envía como siempre', () => out.done === 1 && to(GOOD).length === 1 && pend(l).length === 0 && P.getRecurring(l.id, rl.id).next_date > today);
    }

    /* ── 5. La meta ── */
    {
      const month = Plan.months(today).find(m => daysBetween(today, m.date) >= 60).month;
      const goal = async (a) => { const r = await api(a, 'POST', '/goals', { amount: 1e6, month }); if (r.status !== 201) throw new Error(JSON.stringify(r.data)); return r.data; };
      const step = (g, kind) => g.plan.steps.find(s => s.kind === kind);
      const a = account(), f = issue(a, BAD); overdue(a, f, 20); mails.length = 0;
      const g = await goal(a), s = step(g, 'claim'), r = await api(a, 'POST', `/goals/${g.goal.id}/steps/${s.id}/do`);
      check('S24 agentes: la meta enseña a quién va y que la dirección la puso una IA; «Hazlo» la da por buena', () => s.can_do && s.to === BAD && s.unconfirmed_email === true && r.status === 200 && to(BAD).length === 1 && !flagged('invoice', a, f.id));
      const b = account(), fb = issue(b, GOOD, { who: 'web' }); overdue(b, fb, 20);
      const sb = step(await goal(b), 'claim');
      check('S24 agentes: con el email que puso el dueño, el paso no avisa de nada', () => sb.can_do && sb.to === GOOD && sb.unconfirmed_email === undefined);

      const c = account(), q = Quotes.save({ license: c.license, from: { byOwner: false, ai: true }, body: { customer: { name: 'Ana Gil', email: BAD, tax_id: '' }, save_customer: false, lines: [{ description: 'Pintar', quantity: 1, unit_price: 500, vat_rate: 21 }], irpf_rate: 0, payment_method: 'transfer' } }).body;
      getDB().prepare('UPDATE quotes SET sent_at = ? WHERE id = ?').run(`${ago(10)} 10:00:00`, q.id); mails.length = 0;
      const gc = await goal(c), sc = step(gc, 'quote'), was = flagged('quote', c, q.id), rc = await api(c, 'POST', `/goals/${gc.goal.id}/steps/${sc.id}/do`);
      check('S24 agentes: lo mismo al recordar un presupuesto', () => was && sc.can_do && sc.to === BAD && sc.unconfirmed_email === true && rc.status === 200 && to(BAD).length === 1 && !flagged('quote', c, q.id));
      const pay = await api(c, 'GET', '/goals');
      check('S24 agentes: el permiso de la meta también lleva el aviso', () => pay.status === 200 && DB.listRuns(c.id).find(x => x.recipe === 'goal_step').summary.unconfirmed_email === true);
    }

    /* ── 6. De vacaciones, la persona de confianza no decide sobre una dirección que puso una IA ── */
    {
      const a = account(), f = issue(a, BAD), own = issue(a, GOOD, { who: 'web', ...OTHER }); overdue(a, f); overdue(a, own);
      turn(a, 'collect', { mode: 'ask' }); await run(a, 'collect');
      const p = { license_id: a.id, confirmed_at: 'x', declined_at: null, delegate_email: 'ana@amiga.es', cap: 500 }, can = (email) => Away.mayDecide(p, Appr.listPending(a.id).find(x => x.summary.to === email));
      check('S24 agentes: de vacaciones, la persona de confianza decide un cobro normal pero no uno a un email de una IA', () => can(GOOD) === true && can(BAD) === false);
      const x = pend(a).find(y => y.summary.to === BAD); mails.length = 0;
      await Auto.approvals.decide(a.license, x.id, true, { delegate: true });
      check('S24 agentes: y si lo decidiera otra persona, la dirección no quedaría por buena', () => to(BAD).length === 1 && flagged('invoice', a, f.id));
    }

    /* ── 7. El tope de emails del día ── */
    const clock = Date.now, limitWas = process.env.EMAIL_DAILY_LIMIT; let ahead = 0;
    try {
      const E = require('../db/emails'), Quota = require('../services/emailQuota'), Mailer = require('../utils/mailer');
      Date.now = () => clock() + ahead;
      getDB().exec('DELETE FROM email_sends'); // en la batería seguida, otra prueba que adelanta la fecha ya ha contado un email en el día siguiente
      const day = (limit = 10) => { ahead += 86400000; process.env.EMAIL_DAILY_LIMIT = String(limit); mails.length = 0; hits = 0; }; // con 10: 5 por cuenta y 8 entre todas
      const web = { who: 'web' }, many = (a, k, o = {}) => Array.from({ length: k }, () => issue(a, GOOD, { ...web, ...o })), send = (a, f) => api(a, 'POST', `/invoicing/invoices/${f.id}/send`, {});
      const files = () => new Set(mails.filter(m => m.attachments).map(m => m.attachments[0].filename)).size, runs = (a, recipe) => DB.listRuns(a.id).filter(x => x.recipe === recipe);

      { // Por cuenta, entre todas, y lo que no se corta
        day(); const a = account(), b = account(), fa = many(a, 7), fb = many(b, 5), ra = [], rb = [];
        for (const f of fa) ra.push(await send(a, f));
        check('S24 agentes: una cuenta manda al día la mitad de los que caben; después, 429 y lo dice', () => ra.map(r => r.status).join() === '200,200,200,200,200,429,429' && ra[5].data.error === 'send_rate_limited' && /5 envíos al día/.test(ra[5].data.message) && mails.length === 5);
        for (const f of fb) rb.push(await send(b, f));
        check('S24 agentes: a las demás les queda sitio, hasta el 80 % entre todas', () => rb.map(r => r.status).join() === '200,200,200,429,429' && /ya no caben/.test(rb[3].data.message) && mails.length === 8 && E.get(E.ALL) === 8 && E.get(a.id) === 5 && E.get(b.id) === 3);
        await Mailer.sendPasswordResetEmail({ to: a.license.email, token: 'x', expires_at: new Date() }); const f = issue(a, BAD); overdue(a, f); turn(a, 'collect', { mode: 'auto' }); const out = await run(a, 'collect');
        check('S24 agentes: lo de entrar en la cuenta y los avisos al dueño salen igual, y cuentan', () => out.asked === 1 && to(a).length === 2 && E.get(E.ALL) === 10 && E.get(a.id) === 5);
        day(); const r = await send(a, fa[5]);
        check('S24 agentes: al día siguiente se puede otra vez', () => r.status === 200 && E.get(a.id) === 1);
      }
      { // Los que fallan no gastan, y a la vez tampoco se pasa
        day(); const a = account(), fs = many(a, 8), bad = [], good = [];
        broken = true; for (const f of fs.slice(0, 3)) bad.push((await send(a, f)).status); broken = false; ahead += 61000;
        for (const f of fs.slice(0, 6)) good.push((await send(a, f)).status);
        check('S24 agentes: un email que falla no gasta el tope del día', () => bad.join() === '502,502,502' && good.join() === '200,200,200,200,200,429');
        day(); const b = account(), fb = many(b, 5); let open, back = 0; gate = new Promise(r => { open = r; });
        const go = (x, l) => l.map(async f => { const r = await send(x, f); back++; return r.status; }), all = async (k) => { for (let i = 0; i < 2000 && hits + back < k; i++) await new Promise(r => setTimeout(r, 5)); };
        const pa = go(a, fs); await all(8); const pb = go(b, fb); await all(13); open(); gate = null; const count = (l, s) => l.filter(x => x === s).length, sa = await Promise.all(pa), sb = await Promise.all(pb);
        check('S24 agentes: muchos a la vez tampoco se saltan el tope de su cuenta ni el de todas', () => count(sa, 200) === 5 && count(sa, 429) === 3 && count(sb, 200) === 3 && count(sb, 429) === 2 && mails.length === 8);
        day(1000); const lots = many(a, 32), hour = []; for (const f of lots) hour.push((await send(a, f)).status);
        check('S24 agentes: sigue el tope de 30 por hora', () => hour.filter(s => s === 200).length === 30 && hour.slice(30).join() === '429,429');
      }
      { // Enviar cada factura: lo que no cabe espera
        day(); const a = account(); turn(a, 'send_invoice', { mode: 'auto' }); for (const f of many(a, 7)) issuedAt(f, later(1));
        const one = await run(a, 'send_invoice', later(12)), again = await run(a, 'send_invoice', later(17)), view = Auto.list(a.license, later(17)).automations.find(x => x.recipe === 'send_invoice').issue;
        check('S24 agentes: «enviar cada factura» manda las que caben; las otras esperan sin darse por fallidas', () => one.done === 5 && again.done === 0 && mails.length === 5 && runs(a, 'send_invoice').length === 5 && runs(a, 'send_invoice').every(x => x.status === 'done'));
        check('S24 agentes: Automatizaciones dice que hoy no caben más; Inicio no alarma', () => view?.code === 'email_limit' && Auto.summary(a.license, later(17)).issues.length === 0);
        day(); const next = await run(a, 'send_invoice', inDays(1));
        check('S24 agentes: y al día siguiente salen solas, cada una una vez', () => next.done === 2 && mails.length === 2 && files() === 2 && runs(a, 'send_invoice').length === 7 && Auto.list(a.license, inDays(1)).automations.find(x => x.recipe === 'send_invoice').issue === null);

        // Una que falló no gasta sus reintentos mientras no hay sitio.
        const b = account(); turn(b, 'send_invoice', { mode: 'auto' }); const [fb] = many(b, 1); issuedAt(fb, later(1)); const row = () => getDB().prepare("SELECT status, attempts FROM automation_runs WHERE license_id = ? AND recipe = 'send_invoice'").get(b.id);
        broken = true; await run(b, 'send_invoice', later(12)); broken = false; const first = row(); E.atLeast(Quota.limit());
        for (const m of [60, 120, 240, 480, 960]) await run(b, 'send_invoice', later(m)); const waited = row();
        day(); await run(b, 'send_invoice', later(1000));
        check('S24 agentes: una que falló no gasta sus reintentos mientras no caben más', () => first.status === 'failed' && first.attempts === 1 && waited.status === 'failed' && waited.attempts === 1 && row().status === 'done' && mails.length === 1);

        // Si es el proveedor quien dice que no caben más, no se insiste hasta mañana.
        day(); const c = account(); turn(c, 'send_invoice', { mode: 'auto' }); for (const f of many(c, 3)) issuedAt(f, later(1));
        full = true; await run(c, 'send_invoice', later(12)); await run(c, 'send_invoice', later(60)); await run(c, 'send_invoice', later(300)); full = false; const calls = hits;
        day(); await run(c, 'send_invoice', inDays(1));
        check('S24 agentes: si el proveedor dice que hoy no caben más, no se insiste y salen al día siguiente', () => calls === 1 && mails.length === 3 && files() === 3);
      }
      { // Los recordatorios de cobro, que no tenían ningún tope
        const debts = (a, k, days = 15) => many(a, k).forEach(f => overdue(a, f, days));
        day(); const a = account(); debts(a, 7); turn(a, 'collect', { mode: 'auto' });
        const one = await run(a, 'collect'), again = await run(a, 'collect', later(5)), first = mails.length; day(); const next = await run(a, 'collect', inDays(1));
        check('S24 agentes: los recordatorios de cobro también tienen tope, y los que no caben salen al día siguiente', () => one.done === 5 && again.done === 0 && first === 5 && next.done === 2 && mails.length === 2 && runs(a, 'collect').every(x => x.status === 'done') && Object.keys(Coll.sentStages(a.id)).length === 7);
        day(1000); const b = account(); debts(b, 33); turn(b, 'collect', { mode: 'auto' });
        const got = []; for (const m of [0, 5, 10]) got.push((await run(b, 'collect', later(m))).done); const quiet = Auto.list(b.license, later(10)).automations.find(x => x.recipe === 'collect').issue; ahead += 3600000; got.push((await run(b, 'collect', later(70))).done);
        check('S24 agentes: y 30 por hora como mucho, sin que falle ninguno', () => got.join() === '25,5,0,3' && quiet === null && runs(b, 'collect').every(x => x.status === 'done'));

        day(20); const c = account({ auto_collections: true }); debts(c, 12, 8); const mine = () => Object.keys(Coll.sentStages(c.id)).length;
        await Coll.runAutoCollections(now); const d1 = mine(); await Coll.runAutoCollections(later(60)); const d2 = mine(); day(20); await Coll.runAutoCollections(inDays(1));
        check('S24 agentes: la reclamación de Cobros, igual', () => d1 === 10 && d2 === 10 && mine() === 12);
        getDB().prepare('UPDATE company_profiles SET auto_collections = 0 WHERE license_id = ?').run(c.id);

        day(); const d = account(); debts(d, 6); turn(d, 'collect', { mode: 'ask' }); await run(d, 'collect'); const res = []; for (const p of pend(d)) res.push((await decide(d, p)).body);
        check('S24 agentes: si al aprobar no cabe, lo dice y sigue esperando', () => res.filter(x => x.executed).length === 5 && res[5].error.error === 'send_rate_limited' && pend(d).length === 1 && mails.filter(m => [].concat(m.to)[0] === GOOD).length === 5);
      }
      { // Las que se repiten: se emiten en su fecha y el email sale cuando cabe
        day(); const a = account(); repeat(a, issue(a, GOOD, web), { auto: true }); E.atLeast(Quota.limit());
        const out = await run(a, 'recurring'); await run(a, 'recurring', later(5)); const before = mails.length, issues = Auto.summary(a.license, later(6)).issues.length; day(); await run(a, 'recurring', inDays(1)); await run(a, 'recurring', inDays(1));
        check('S24 agentes: una que se repite se emite en su fecha aunque no quepan más emails, y el suyo sale al día siguiente', () => out.done === 1 && invoices(a).length === 2 && before === 0 && issues === 0 && pend(a, inDays(1)).length === 0 && to(GOOD).length === 1);
        day(); const b = account(); repeat(b, issue(b, BAD)); await run(b, 'recurring'); E.atLeast(Quota.limit()); const yes = await decide(b, pend(b)[0]); mails.length = 0;
        day(); await run(b, 'recurring', inDays(1));
        check('S24 agentes: con tu sí se emite, dice que el email sale después, y no vuelve a preguntar', () => yes.body.executed && yes.body.result.sent === false && yes.body.result.wait === true && invoices(b).length === 2 && to(BAD).length === 1 && to(b).length === 0 && pend(b, inDays(1)).length === 0);
      }
      { // Por todos los caminos cuenta uno, y solo los que van a otras personas
        day(1000); const a = account(), used = {}, track = async (name, fn) => { const x = E.get(a.id), y = E.get(E.ALL), r = await fn(); used[name] = `${E.get(a.id) - x}/${E.get(E.ALL) - y}`; if (r?.status >= 300) used[name] += ` ${r.status} ${JSON.stringify(r.data || r.body)}`; return r; };
        const f = issue(a, GOOD, web); overdue(a, f); const quote = (o = {}) => Quotes.save({ license: a.license, body: { customer: { name: 'Compra SL', tax_id: 'B76543214', email: GOOD, address: 'C/ Dos 2', postal_code: '28002', city: 'Madrid' }, lines: [{ description: 'Pintar', quantity: 1, unit_price: 500, vat_rate: 21 }], ...o } }).body;
        await track('factura', () => send(a, f));
        await track('presupuesto', () => api(a, 'POST', `/invoicing/quotes/${quote().id}/send`, {}));
        const key = require('../db/apikeys').createApiKey(a.id, 'n8n').key;
        const asked = await call('POST', `/api/v1/receivables/${entryOf(a, f).id}/remind`, { body: {}, headers: { Authorization: `Bearer ${key}` } });
        await track('recordatorio de un agente', () => Appr.decide(a.license, 'agent', asked.data.approval_id, true, {}));
        require('../services/bank').importRows(a.id, [{ date: today, amount: -88.4, concept: 'COMPRA FERRETERIA' }], null);
        const o = (await api(a, 'GET', `/quarter?q=${today.slice(0, 4)}-Q${Math.floor((Number(today.slice(5, 7)) - 1) / 3) + 1}`)).data;
        await track('proveedor', () => api(a, 'POST', '/quarter/requests', { movement_id: o.missing[0].id, email: 'prov@prov.es' }));
        await api(a, 'PUT', '/quarter/advisor', { email: 'gestoria@gestoria.es' }); await track('gestoría', () => api(a, 'POST', '/quarter/send', { quarter: o.quarter.id }));
        await track('persona de confianza', () => api(a, 'POST', '/away', { starts_on: M.addDays(today, 3), ends_on: M.addDays(today, 8), owner_name: 'Mario', delegate: { name: 'Ana', email: 'ana@amiga.es', cap: 100 } }));
        const linkOf = async (x) => { await api(a, 'POST', `/invoicing/quotes/${x.id}/deal`, { customer_type: 'business' }); return (await api(a, 'POST', `/invoicing/quotes/${x.id}/deal/link`)).data.token; };
        const q = quote(), link = await linkOf(q), accept = (token, total) => call('POST', '/api/deals/accept', { body: { token, option: 0, total, name: 'Ana Pérez', email: GOOD } });
        await track('presupuesto aceptado: al cliente y al dueño', () => accept(link, q.total));
        check('S24 agentes: cada email a otra persona cuenta uno, por cualquier camino; los del dueño, solo en el total', () => { const ok = Object.entries(used).every(([k, v]) => v === (k.startsWith('presupuesto aceptado') ? '1/2' : '1/1')); if (!ok) console.log(used); return ok && Object.keys(used).length === 7; });

        // El del dueño sale aunque no quepa el del cliente, y el del cliente espera.
        const q2 = quote(), l2 = await linkOf(q2);
        day(); E.atLeast(Quota.limit()); const r2 = await accept(l2, q2.total), now2 = () => mails.map(m => [].concat(m.to)[0]).join(); const at1 = now2(); await run(a, 'quote_deal', new Date(clock() + 10 * 60000)); const at2 = now2(); day(); await run(a, 'quote_deal', new Date(clock() + 20 * 60000));
        check('S24 agentes: al aceptar un presupuesto sin sitio, tu aviso sale y la copia del cliente espera', () => r2.status === 200 && at1 === a.license.email && at2 === at1 && now2() === GOOD && DB.listRuns(a.id).filter(x => x.recipe === 'quote_deal').every(x => x.status === 'done'));
        const q3 = quote(), l3 = await linkOf(q3), tried = () => DB.listRuns(a.id).filter(x => x.recipe === 'quote_deal' && x.summary.number === q3.number).map(x => `${x.summary.to} ${x.status}`).join();
        day(); E.atLeast(Quota.limit()); broken = true; await accept(l3, q3.total); broken = false; await run(a, 'quote_deal', new Date(clock() + 10 * 60000)); const at3 = now2(), runs3 = tried(); day(); await run(a, 'quote_deal', new Date(clock() + 20 * 60000));
        check('S24 agentes: si tu aviso falla se reintenta aunque no quepan más; la copia del cliente espera sin gastar sus intentos', () => at3 === a.license.email && runs3 === `${a.license.email} done` && now2() === GOOD);
      }
      { // El informe diario y lo que se guarda
        const { buildOpsReport } = require('../services/opsReport'), yesterday = E.dayOf(clock() - 86400000);
        process.env.EMAIL_DAILY_LIMIT = '100'; E.atLeast(79, yesterday); const calm = buildOpsReport(new Date(clock())); E.atLeast(85, yesterday); const busy = buildOpsReport(new Date(clock()));
        check('S24 agentes: el informe diario dice cuántos salieron, y avisa si se llegó al tope', () => calm.mail.sent === 79 && calm.mail.limit === 100 && !calm.alerts.some(x => /emails de los/.test(x)) && busy.alerts.some(x => /85 emails de los 100/.test(x)));
        E.add(1, '2026-01-01'); E.add(1, '2026-01-09');
        check('S24 agentes: se guarda solo el número, y una semana', () => getDB().prepare("SELECT group_concat(day) d FROM email_sends WHERE license_id = 1 AND day < '2026-02-01'").get().d === '2026-01-09' && getDB().prepare('PRAGMA table_info(email_sends)').all().map(c => c.name).join() === 'day,license_id,n');
        const limits = ['', '0', '-5', 'x', '1.5', '250'].map(v => { process.env.EMAIL_DAILY_LIMIT = v; return Quota.limit(); }); delete process.env.EMAIL_DAILY_LIMIT;
        check('S24 agentes: sin EMAIL_DAILY_LIMIT, o mal puesto, son 100: 50 por cuenta y 80 entre todas', () => limits.join() === '100,100,100,100,100,250' && Quota.limit() === 100 && Quota.perDay() === 50 && Quota.forAll() === 80);
      }
    } finally { Date.now = clock; if (limitWas === undefined) delete process.env.EMAIL_DAILY_LIMIT; else process.env.EMAIL_DAILY_LIMIT = limitWas; }

    /* ── 8. Los webhooks que deja puestos una clave ── */
    {
      const { securityNotice, LANGS } = require('../utils/securityEmails'), K = require('../db/apikeys'), W = require('../db/webhooks'), Hooks = require('../services/webhooks');
      const N8N = 'https://n8n.taller.es/webhook/abc/nokfi', newKey = (a, name = 'n8n', mode = 'live') => K.createApiKey(a.id, name, { mode });
      const v1 = (k, method, path, body) => call(method, `/api/v1${path}`, { body, headers: { Authorization: `Bearer ${k.key}` } }), put = async (k, url, events = '*') => (await v1(k, 'POST', '/webhooks', { url, events })).data;
      const told = async (a) => { await new Promise(r => setTimeout(r, 15)); return to(a).filter(m => /clave de API manda datos/.test(m.subject)); };
      const list = async (a) => (await api(a, 'GET', '/dev/webhooks')).data.webhooks, find = async (a, id) => (await list(a)).find(w => w.id === id);

      { // Quién se entera y de qué
        const a = account(), k = newKey(a); mails.length = 0;
        const made = await v1(k, 'POST', '/webhooks', { url: N8N, events: '*' }), [m, ...more] = await told(a), row = await find(a, made.data.id), seen = (await v1(k, 'GET', '/webhooks')).data.webhooks[0];
        check('S24 agentes: si una clave pone un webhook, un email dice qué clave y a dónde manda tus datos', () => made.status === 201 && more.length === 0 && m.html.includes('«n8n»') && m.html.includes('n8n.taller.es') && m.html.includes('revoca esa clave') && !m.html.includes('/recuperar'));
        check('S24 agentes: el panel dice qué clave lo puso; la API v1 contesta lo de siempre', () => row.key.id === k.id && row.key.name === 'n8n' && row.key.revoked === false && [made.data, seen].every(x => !('key' in x) && !('key_id' in x)));
        const b = account(), kb = newKey(b), test = N8N.replace('/webhook/', '/webhook-test/'); mails.length = 0;
        for (const url of [test, N8N, N8N]) await v1(kb, 'DELETE', `/webhooks/${(await put(kb, url)).id}`);
        const w = await put(kb, N8N, ['invoice.paid']); await v1(kb, 'PATCH', `/webhooks/${w.id}`, { enabled: true, url: N8N, events: '*' });
        const one = (await told(b)).length;
        check('S24 agentes: n8n lo quita y lo pone cada vez, y al probar usa otra dirección: un solo email', () => one === 1);
        await put(kb, 'https://n8n.taller.es/webhook/otro/nokfi'); const two = (await told(b)).length; await put(newKey(b, 'otra'), N8N); const three = (await told(b)).length; await put(kb, 'https://raro.es/a'); const four = (await told(b)).length;
        const clock = Date.now; let next; try { Date.now = () => clock() + 86400000; await put(kb, 'https://raro.es/b'); next = (await told(b)).length; } finally { Date.now = clock; }
        check('S24 agentes: otra dirección u otra clave, otro email; tres al día como mucho', () => two === 2 && three === 3 && four === 3 && next === 4);
        const c = account(), kc = newKey(c, 'probar', 'test'); mails.length = 0;
        const t = await put(kc, N8N), own = (await api(c, 'POST', '/dev/webhooks', { url: 'https://mio.es/x', events: '*' })).data, none = await told(c), ownRow = await find(c, own.id);
        check('S24 agentes: ni una clave de prueba ni tú desde el panel dais aviso', () => t.livemode === false && own.livemode === true && none.length === 0 && ownRow.key === null);
        const ag = newKey(c, 'agencia'); await v1(ag, 'PATCH', `/webhooks/${own.id}`, { events: ['invoice.paid'], enabled: true }); const quiet = (await told(c)).length, same = await find(c, own.id);
        await v1(ag, 'PATCH', `/webhooks/${own.id}`, { url: 'https://otro.es/x' }); const moved = await told(c), after = await find(c, own.id);
        check('S24 agentes: si una clave cambia la dirección de uno tuyo, se te dice; si solo cambia los eventos, no', () => quiet === 0 && same.key === null && moved.length === 1 && moved[0].html.includes('otro.es') && after.key.name === 'agencia');
        await api(c, 'PATCH', `/dev/webhooks/${own.id}`, { enabled: false }); const off = await find(c, own.id); await v1(newKey(c, ''), 'PATCH', `/webhooks/${own.id}`, { enabled: true }); const back = await told(c), backRow = await find(c, own.id);
        check('S24 agentes: y si lo apagas y otra clave lo enciende, también', () => off.key.name === 'agencia' && back.length === 2 && /^nk_live_.{4}…$/.test(backRow.key.name) && back[1].html.includes(backRow.key.name));
        const d = account(), kd = newKey(d); mails.length = 0; const wd = await put(kd, N8N); await api(d, 'PATCH', `/dev/webhooks/${wd.id}`, { enabled: false }); await v1(kd, 'PATCH', `/webhooks/${wd.id}`, { enabled: true }); const lit = (await told(d)).length;
        await api(d, 'DELETE', `/dev/webhooks/${wd.id}`); await put(kd, N8N); const again = (await told(d)).length;
        check('S24 agentes: si lo apagas o lo borras y la misma clave lo vuelve a poner, se te dice otra vez', () => lit === 2 && again === 3);
        const p = account(); mails.length = 0; for (const lang of LANGS) { db.upsertCompanyProfile(p.id, { lang }); securityNotice(p.license, 'webhook', { name: '<b>x</b>', host: 'raro.es' }); } await told(p);
        check('S24 agentes: ese email está en los seis idiomas, sin enlaces y sin huecos', () => to(p).length === 6 && new Set(to(p).map(x => x.subject)).size === 6 && to(p).every(x => !/\{\w+\}|undefined|<a\b|<b>/.test(x.html) && x.html.includes('raro.es') && x.html.includes('&lt;b&gt;x') && x.html.includes('soporte@nokfi.app')));
      }
      { // Al revocar la clave
        const a = account(), k1 = newKey(a, 'una'), k2 = newKey(a, 'dos'), w1 = await put(k1, 'https://uno.es/a'), w1b = await put(k1, 'https://uno.es/b'), w2 = await put(k2, 'https://dos.es/a'), own = (await api(a, 'POST', '/dev/webhooks', { url: 'https://mio.es/x', events: '*' })).data;
        const other = account(), ko = newKey(other), wo = await put(ko, 'https://uno.es/a'), sends = (x) => W.endpointsFor(x.id, 'invoice.paid').map(w => w.id).join();
        const keys = (await api(a, 'GET', '/keys')).data.keys, hosts = (k) => keys.find(x => x.id === k.id).webhooks.join();
        const pending = W.insertDelivery({ endpoint_id: w2.id, license_id: a.id, event: { id: 'evt_1', type: 'invoice.paid', livemode: true, data: {} } });
        const r1 = await api(a, 'DELETE', `/keys/${k1.id}`), left = sends(a), row = await find(a, w1.id);
        check('S24 agentes: antes de revocar, la clave dice a dónde manda datos; revocarla sin más no los apaga, y el panel lo dice', () => hosts(k1) === 'uno.es' && hosts(k2) === 'dos.es' && r1.status === 200 && r1.data.webhooks_off === 0 && left === [w1.id, w1b.id, w2.id, own.id].join() && row.enabled && row.key.revoked === true);
        const r2 = await api(a, 'DELETE', `/keys/${k2.id}?webhooks=off`), row2 = await find(a, w2.id), tried = await Hooks.attempt(pending);
        check('S24 agentes: revocarla y apagar sus webhooks apaga los suyos y nada más; lo que estaba por salir no sale', () => r2.data.webhooks_off === 1 && sends(a) === [w1.id, w1b.id, own.id].join() && row2.enabled === false && row2.disabled_reason === 'key_revoked' && tried.error === 'endpoint_disabled' && sends(other) === String(wo.id));
        newKey(a, 'tres'); const before = (await api(a, 'GET', '/security')).data, cut = (await api(a, 'DELETE', '/security/access')).data, now2 = (await api(a, 'GET', '/security')).data;
        check('S24 agentes: «Cortar todas» apaga también los que pusieron las claves, y deja los tuyos', () => before.webhooks === 2 && cut.webhooks === 2 && now2.webhooks === 0 && sends(a) === String(own.id) && sends(other) === String(wo.id));
        const on = await api(a, 'PATCH', `/dev/webhooks/${w1.id}`, { enabled: true }), lit = await find(a, w1.id);
        check('S24 agentes: puedes volver a encenderlo, y sigue diciendo qué clave lo puso', () => lit.key.name === 'una' && on.data.enabled === true && on.data.disabled_reason === null && sends(a) === [w1.id, own.id].join());
      }
      { // Los que ya había: se saca del registro de llamadas qué clave los puso
        const a = account(), k = newKey(a, 'vieja'), w = await put(k, N8N), own = (await api(a, 'POST', '/dev/webhooks', { url: 'https://mio.es/x', events: '*' })).data; await new Promise(r => setTimeout(r, 15));
        getDB().prepare("UPDATE webhook_endpoints SET created_at = datetime('now', '-1 hour') WHERE id = ?").run(own.id); getDB().exec('ALTER TABLE webhook_endpoints DROP COLUMN key_id'); require('../db/schema4').runSession4Schema(getDB()); const rows = [await find(a, w.id), await find(a, own.id)];
        check('S24 agentes: en los que ya había se sabe qué clave los puso, por el registro de llamadas', () => rows[0].key.name === 'vieja' && rows[1].key === null);
      }
    }

    /* ── 9. El máximo al día de los agentes ── */
    {
      const A = require('../db/agents'), K = require('../db/apikeys'), Daily = require('../services/agents/daily'), Permit = require('../services/agents/permit'), { buildApprovalEmail } = require('../utils/ownerEmails');
      const L = (x, o = {}) => ({ collections: x, expenses: x, invoices: x, taxes: x, ...o }), flat = (x) => String(x).replace(/\s/g, ' '); let num = 0;
      const agent = (a, o = {}, name = 'Claude', mode = 'live') => { const k = K.createApiKey(a.id, name, { mode }); A.saveProfile(a.id, k.id, { name, levels: L(3), max_amount: 100, ...o }); return k; };
      const tool = (k, name, body = {}) => call('POST', `/api/v1/agent/${name}`, { body, headers: { Authorization: `Bearer ${k.key}` } });
      const bill = (total) => { const base = M.r2(total / 1.21); return { entries: [{ type: 'expense', party_name: 'Luz SA', party_nif: 'A58818501', invoice_number: `D-${++num}`, invoice_date: ago(1), base, vat_rate: 21, vat_amount: M.r2(total - base), total }] }; };
      const add = (k, total, b = bill(total)) => tool(k, 'add_ledger_entries', b), panel = async (a) => (await api(a, 'GET', '/dev/agents')).data, book = (a) => F.allEntries(a.id).length;
      const said = (...rs) => rs.map(r => (r.status < 300 ? 'sí' : r.data.error === 'owner_approval_required' ? 'pregunta' : r.data.error || r.status)).join(), yes = (a, r, approve = true) => api(a, 'POST', `/dev/agents/approvals/${r.data.approval_id}`, { approve });
      const yesterday = (a) => getDB().prepare("UPDATE agent_actions SET created_at = datetime(created_at, '-1 day') WHERE license_id = ?").run(a.id), todayOf = async (a, k) => (await panel(a)).keys.find(x => x.id === k.id).today;

      { // Vacío de fábrica: nada cambia
        const a = account(), k = agent(a), rs = [await add(k, 60), await add(k, 60), await add(k, 60)], p = await panel(a), own = (await tool(k, 'get_owner_rules')).data;
        check('S24 agentes: sin máximo al día, todo igual: hace solo las que quepan en el máximo por acción', () => said(...rs) === 'sí,sí,sí' && p.keys[0].profile.max_per_day === null && p.rules.max_per_day === null && !('today' in p) && !('today' in p.keys[0]) && !('max_per_day' in own.rules) && !('max_per_day' in own.agent));
      }
      { // El caso: 60 y 60 con 100 al día
        const a = account(), k = agent(a, { max_per_day: 100 }); mails.length = 0;
        const r1 = await add(k, 60), was = book(a), r2 = await add(k, 60), [p] = A.listApprovals(a.id, { pending: true }), mail = to(a);
        check('S24 agentes: dos gastos de 60 € con 100 € al día: el primero lo hace solo y el segundo te pregunta', () => said(r1, r2) === 'sí,pregunta' && book(a) === was && p.amount === 60 && p.summary.day_limit === 100);
        check('S24 agentes: el email del permiso dice que es por el máximo al día', () => mail.length === 1 && flat(mail[0].html).includes('Con esto pasa de tu máximo al día: 100,00 €'));
        const r3 = await add(k, 40), full = await todayOf(a, k), r4 = await add(k, 1);
        check('S24 agentes: lo que aún cabe lo hace solo, justo hasta el máximo; después, pregunta', () => said(r3, r4) === 'sí,pregunta' && full === 100);
        const done = await yes(a, r2), last = A.listActions(a.id, { limit: 1 })[0].receipt;
        check('S24 agentes: lo que apruebas se hace y no gasta el máximo del día', () => done.data.executed === true && book(a) === was + 2 && last.verdict === 'done' && last.reasons[0] === 'approved_by_owner' && !('day_limit' in last.summary) && Daily.spent({ license_id: a.id, key_id: k.id, livemode: true }) === 100);
        yesterday(a); const r5 = await add(k, 60);
        check('S24 agentes: al día siguiente empieza de cero', () => said(r5) === 'sí' && Daily.spent({ license_id: a.id, key_id: k.id, livemode: true }) === 60);
        const c = account(), kc = agent(c, { max_per_day: 100 }), f = issue(c, '', { who: 'web' }); let r = 0;
        const refund = () => call('POST', `/api/v1/invoices/${f.id}/rectify`, { body: { rectification_reason: 'De más', lines: [{ description: 'Abono', quantity: -1, unit_price: 50, vat_rate: 21 }] }, headers: { Authorization: `Bearer ${kc.key}`, 'Idempotency-Key': `s24-abono-${++r}` } });
        const minus = [await refund(), await refund(), await add(kc, 60), await add(kc, 39)];
        check('S24 agentes: una rectificativa en negativo cuenta igual, sin signo', () => said(...minus) === 'sí,pregunta,pregunta,sí' && Daily.spent({ license_id: c.id, key_id: kc.id, livemode: true }) === 99.5);
      }
      { // Lo que se preguntó ayer no se hace solo hoy
        const a = account(), k = agent(a, { max_per_day: 100 }), b1 = bill(60), b2 = bill(70); await add(k, 60);
        const r1 = await add(k, 60, b1), no = await add(k, 70, b2); await yes(a, no, false); yesterday(a); const was = book(a), again = await add(k, 60, b1), still = await add(k, 70, b2);
        check('S24 agentes: lo que ayer se te preguntó sigue esperando tu sí, y lo que rechazaste sigue rechazado', () => said(again, still) === 'pregunta,owner_rejected' && again.data.approval_id === r1.data.approval_id && book(a) === was);
        const done = await yes(a, r1), got = await add(k, 60, b1);
        check('S24 agentes: si lo apruebas al día siguiente se hace una vez y tampoco gasta el máximo', () => done.data.executed === true && said(got) === 'sí' && book(a) === was + 1 && Daily.spent({ license_id: a.id, livemode: true }) === 0);
      }
      { // El de todos juntos, y los dos a la vez
        const a = account(), k1 = agent(a), k2 = agent(a, {}, 'Otra'), rules = (o) => api(a, 'PUT', '/dev/agents/rules', { max_amount: null, min_cash: null, blocked_parties: [], notes: [], ...o }); await rules({ max_per_day: 100 });
        const rs = [await add(k1, 60), await add(k2, 60)], p = await panel(a), own = (await tool(k1, 'get_owner_rules')).data;
        check('S24 agentes: el máximo al día de las normas es entre todos tus agentes', () => said(...rs) === 'sí,pregunta' && p.approvals[0].summary.day_limit === 100 && p.today === 60 && p.keys.every(x => !('today' in x)) && own.rules.max_per_day === 100 && !('max_per_day' in own.agent));
        const set = (k, max_per_day) => A.saveProfile(a.id, k.id, { name: 'x', levels: L(3), max_amount: 100, max_per_day }); set(k1, 90); set(k2, 500); const more = [await add(k1, 35), await add(k1, 30), await add(k2, 15)], sums = (await panel(a)).approvals.map(x => x.summary.day_limit), mine = (await tool(k1, 'get_owner_rules')).data.agent.max_per_day;
        check('S24 agentes: con los dos puestos manda el que antes se acaba', () => said(...more) === 'pregunta,sí,pregunta' && sums.join() === '100,90,100' && mine === 90);
        const b = account(), kb = agent(b), other = [await add(kb, 60), await add(kb, 60)], c = account(), c1 = agent(c, { max_per_day: 100 }), c2 = agent(c, { max_per_day: 100 }, 'Otra'), each = [await add(c1, 60), await add(c2, 60), await add(c1, 60)];
        check('S24 agentes: el de una cuenta no toca a las demás, ni el de un agente a los otros', () => said(...other) === 'sí,sí' && said(...each) === 'sí,sí,pregunta');
      }
      { // Dos a la vez, y los que fallan
        const a = account(), k = agent(a, { max_amount: 150, max_per_day: 200 }), fs = [issue(a, GOOD, { who: 'web' }), issue(a, GOOD, { who: 'web', ...OTHER }), issue(a, GOOD, { who: 'web', name: 'Tres SL', tax_id: 'B12345674' })]; fs.forEach(f => overdue(a, f));
        const remind = (f) => tool(k, 'send_reminder', { ledger_entry_id: entryOf(a, f).id }), at = hits; broken = true; const bad = await remind(fs[0]); broken = false; const free = await todayOf(a, k);
        check('S24 agentes: lo que falla no gasta el máximo del día', () => bad.status >= 500 && free === 0);
        const hold = () => { let open; gate = new Promise(r => { open = r; }); return () => { gate = null; open(); }; }, sent = async (n, p) => { let back = false; p.then(() => { back = true; }); for (let i = 0; i < 400 && hits < n && !back; i++) await new Promise(r => setTimeout(r, 5)); };
        let go = hold(); const p1 = remind(fs[0]); await sent(at + 2, p1); const mid = await todayOf(a, k), p2 = remind(fs[1]); await sent(at + 3, p2); go(); const r1 = await p1, r2 = await p2, end = await todayOf(a, k);
        check('S24 agentes: dos a la vez no pasan las dos: la que está en marcha ya cuenta', () => said(r1, r2) === 'sí,pregunta' && mid === 121 && end === 121);
        const before = hits; go = hold(); const p3 = yes(a, r2); await sent(before + 1, p3); const doing = await todayOf(a, k); go(); const r3 = await p3;
        check('S24 agentes: lo que has aprobado no cuenta ni mientras se hace', () => doing === 121 && r3.data.executed === true);
        const who = { license_id: a.id, key_id: k.id, livemode: true }, was = Daily.spent(who), off = Daily.hold(who, -50), now2 = [Daily.spent(who), Daily.spent({ license_id: a.id, livemode: true }), Daily.spent({ ...who, key_id: 1e6 }), Daily.spent({ ...who, license_id: 1e6 }), Daily.spent({ ...who, livemode: false })]; off();
        check('S24 agentes: lo que está en marcha cuenta sin signo y solo para su agente y su cuenta', () => was === 121 && now2.join() === '171,171,0,0,0' && Daily.spent(who) === 121);
      }
      { // Lo que no mueve dinero, la consulta previa y las claves de prueba
        const a = account(), k = agent(a, { max_per_day: 0 }), quote = { customer: { name: 'Compra SL', tax_id: 'B76543214', address: 'C/ Dos 2', postal_code: '28002', city: 'Madrid' }, lines: [{ description: 'Pintar', quantity: 1, unit_price: 50, vat_rate: 21 }] };
        const rs = [await tool(k, 'save_customer', { name: 'Nueva SL' }), await tool(k, 'create_quote', quote)];
        check('S24 agentes: lo que no mueve dinero (fichas, presupuestos sin enviar) ni gasta ni se frena', () => said(...rs) === 'sí,sí' && Daily.spent({ license_id: a.id, livemode: true }) === 0);
        const b = account(), kb = agent(b, { max_per_day: 100 }), ask = (amount) => tool(kb, 'check_action', { type: 'record_expense', amount, party_name: 'Luz SA' }), before = await ask(60); await add(kb, 60); const after = await ask(60), fits = await ask(40);
        check('S24 agentes: check_action ya avisa de que hará falta tu sí', () => [before, after, fits].map(r => r.data.needs_owner_confirmation).join() === 'false,true,false');
        const c = account(), kt = agent(c, { max_per_day: 100 }, 'Prueba', 'test'), kl = agent(c); A.saveRules(c.id, { ...A.getRules(c.id), max_per_day: 100 }); const t = [await add(kt, 60), await add(kt, 60)], real = await add(kl, 60), pc = await panel(c);
        check('S24 agentes: con una clave de prueba se nota igual, y no gasta el de verdad', () => said(...t, real) === 'sí,pregunta,sí' && pc.today === 60 && pc.keys.find(x => x.id === kt.id).today === 60);
      }
      { // El panel y el carnet
        const a = account(), k = agent(a), put = (o) => api(a, 'PUT', `/dev/agents/keys/${k.id}`, { name: 'Claude', levels: L(3), max_amount: 100, ...o }), rules = (o) => api(a, 'PUT', '/dev/agents/rules', { max_amount: null, min_cash: null, blocked_parties: [], notes: [], ...o });
        const one = [await put({ max_per_day: 250.5 }), await put({}), await put({ max_per_day: 'mil' }), await put({ max_per_day: -1 })], kept = A.getProfile(k.id).max_per_day, off = await put({ max_per_day: null });
        const all = [await rules({ max_per_day: 300 }), await rules({}), await rules({ max_per_day: 'x' })], keptAll = A.getRules(a.id).max_per_day, offAll = await rules({ max_per_day: null });
        check('S24 agentes: se guarda y se quita desde el panel; un valor malo no lo quita, y la web de antes, que no lo manda, tampoco', () => one.map(r => r.status).join() === '200,200,400,400' && one[2].data.field === 'max_per_day' && kept === 250.5 && one[1].data.max_per_day === 250.5 && off.data.max_per_day === null && all.map(r => r.status).join() === '200,200,400' && keptAll === 300 && offAll.data.max_per_day === null);
        const b = account(), kb = K.createApiKey(b.id, 'Claude'), permit = (on) => api(b, 'PUT', `/dev/agents/keys/${kb.id}/permit`, { enabled: on }); await permit(true); await api(b, 'PUT', `/dev/agents/keys/${kb.id}`, { name: 'Claude', levels: L(2), max_amount: null, max_per_day: 50 }); await permit(false);
        check('S24 agentes: al quitar el carnet no se pierde el máximo al día que pusiste', () => A.getProfile(kb.id)?.max_per_day === 50);
        const c = account(), kc = agent(c, { max_per_day: 100 }), P = require('../db/agent-permits'); Permit.setEnabled(c.license, kc.id, true); P.setState(kc.id, { state: 'licensed', points: 12, streak: 0 }); const rs = [await add(kc, 60), await add(kc, 60)]; const y = await yes(c, rs[1]);
        check('S24 agentes: con el carnet, igual', () => said(...rs) === 'sí,pregunta' && y.data.executed === true && Daily.spent({ license_id: c.id, livemode: true }) === 60);
        check('S24 agentes: sale en «descargar mis datos»', () => A.exportAgents(b.id).profiles[0].max_per_day === 50 && 'max_per_day' in A.exportAgents(b.id).rules);
      }
      { // Subir el máximo por acción con una petición a la espera: no se hace dos veces
        const a = account(), k = agent(a), b = bill(150), bad = bill(170), max = (max_amount) => A.saveProfile(a.id, k.id, { name: 'Claude', levels: L(3), max_amount });
        delete b.entries[0].invoice_number; // un tique: sin número, el Libro no nota que está repetido
        const state = (r) => A.getApproval(a.id, r.data.approval_id).status, open = () => A.listApprovals(a.id, { pending: true }).length;
        const r1 = await add(k, 0, b), rBad = await add(k, 0, bad); max(500);
        const r2 = await add(k, 0, b), once = book(a), left = open(), late = await yes(a, r1);
        check('S24 agentes: si subes el máximo con una petición a la espera y el agente la repite, se hace y la petición se cierra', () => said(r1, r2) === 'pregunta,sí' && once === 1 && left === 1 && state(r1) === 'used');
        check('S24 agentes: y aprobar la vieja ya no lo hace otra vez', () => !late.data.executed && book(a) === 1);
        const Ctl = require('../services/agents/control'), same = { license: a.license, apiKey: K.listApiKeys(a.id)[0], livemode: true, tool: 'x', area: 'expenses', payload: { n: 1 } }, go = (out) => () => { if (!out) throw new Error('x'); return { status: out, body: {} }; };
        max(100); const ask = await Ctl.guarded({ ...same, amount: 150 }, go(200)); max(500); const st = () => A.getApproval(a.id, ask.body.approval_id).status;
        const e1 = await Ctl.guarded({ ...same, amount: 150 }, go(409)), s1 = st(), e2 = await Ctl.guarded({ ...same, amount: 150 }, go(0)).catch((e) => e.message), s2 = st(), e3 = await Ctl.guarded({ ...same, amount: 150 }, go(200));
        check('S24 agentes: si al hacerlo falla, la petición sigue a la espera', () => ask.status === 403 && e1.status === 409 && s1 === 'pending' && e2 === 'x' && s2 === 'pending' && e3.status === 200 && st() === 'used');
        max(100); const ok = await Ctl.guarded({ ...same, payload: { n: 2 }, amount: 150 }, go(200)); A.decideApproval(a.id, ok.body.approval_id, true); max(500);
        const e4 = await Ctl.guarded({ ...same, payload: { n: 2 }, amount: 150 }, go(200)), last = A.listActions(a.id, { limit: 1 })[0].receipt;
        check('S24 agentes: lo que ya habías aprobado sigue gastando ese permiso', () => e4.status === 200 && last.reasons[0] === 'approved_by_owner' && A.getApproval(a.id, ok.body.approval_id).status === 'used' && state(rBad) === 'pending');
      }
      { // El día es el de España, los seis idiomas y una base de datos de antes
        const at = (iso) => Daily.since(new Date(iso));
        check('S24 agentes: el día empieza a las 0:00 de España, en invierno, en verano y cuando cambia la hora', () => at('2026-12-30T22:59:59Z') === '2026-12-29 23:00:00' && at('2026-12-30T23:00:00Z') === '2026-12-30 23:00:00' && at('2026-07-01T21:59:59Z') === '2026-06-30 22:00:00' && at('2026-07-01T22:00:00Z') === '2026-07-01 22:00:00' && at('2027-03-28T12:00:00Z') === '2027-03-27 23:00:00' && at('2026-10-25T12:00:00Z') === '2026-10-24 22:00:00');
        const html = ['es', 'en', 'fr', 'de', 'it', 'pl'].map(lang => flat(buildApprovalEmail({ lang, approval: { id: 1, kind: 'agent', agent: 'Claude', tool: 'add_ledger_entries', amount: 60, summary: { day_limit: 1234.5 }, expires_at: '2027-01-05 10:00:00' }, token: 'x', others: 0 }).html));
        check('S24 agentes: el motivo está en los seis idiomas, con el importe', () => new Set(html).size === 6 && html.every(x => /1[.,  ]?234[.,]50/.test(x) && !/day_limit|\{x\}|undefined/.test(x)));
        const a = account(), k = agent(a, { max_per_day: 70 }); A.saveRules(a.id, { ...A.getRules(a.id), max_amount: 80, max_per_day: 90 });
        for (const t of ['agent_profiles', 'owner_rules']) getDB().exec(`ALTER TABLE ${t} DROP COLUMN max_per_day`); A.runAgentsSchema(getDB()); A.runAgentsSchema(getDB()); const p = A.getProfile(k.id), r = A.getRules(a.id);
        check('S24 agentes: en una base de datos de antes, empieza vacío y lo demás sigue', () => p.max_per_day === null && p.max_amount === 100 && r.max_per_day === null && r.max_amount === 80);
      }
    }
  } finally { global.fetch = saved.fetch; if (saved.key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = saved.key; }
};
