/**
 * test/session24-agentes.tests.js — S24, bloque 4: lo que un agente de IA deja puesto y Nokfi hace después por su cuenta.
 * Primero, lo que Nokfi envía solo: a un email que escribió una IA no sale nada hasta que el dueño lo da por bueno.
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

  const saved = { fetch: global.fetch, key: process.env.RESEND_API_KEY }, mails = [];
  let broken = false;
  process.env.RESEND_API_KEY = 're_test';
  global.fetch = async (u, o) => { if (!/api\.resend\.com/.test(String(u))) return saved.fetch(u, o); if (broken) return { ok: false, status: 500, text: async () => 'x' }; mails.push(JSON.parse(o.body)); return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; };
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
      const invoices = (a) => D.listInvoices(a.id), due = (id, date = today) => getDB().prepare('UPDATE recurring_invoices SET next_date = ?, day = ? WHERE id = ?').run(date, Number(date.slice(8, 10)), id);
      const repeat = (a, inv, o = {}) => { const r = Rec.create({ license: a.license, body: { from_invoice_id: inv.id, every_months: 1, next_date: M.addDays(today, 1), ...o } }); if (r.status !== 201) throw new Error(JSON.stringify(r.body)); due(r.body.id); return r.body; };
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
  } finally { global.fetch = saved.fetch; if (saved.key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = saved.key; }
};
