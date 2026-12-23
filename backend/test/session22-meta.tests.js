/**
 * test/session22-meta.tests.js — S22 «Ponle una meta»: cuánto quieres tener en el banco el último día de un mes.
 * Primero, que sin una meta todo sigue igual. Después la cifra (y que no salta de un día a otro), los pasos,
 * hacerlos una sola vez y con permiso, el email del lunes, el final y los datos.
 */
'use strict';

module.exports = async function session22MetaTests({ call, check, getDB }) {
  const crypto = require('crypto');
  const db = require('../db/database');
  const F = require('../db/finance'), DB = require('../db/goals'), AutoDB = require('../db/automations'), P = require('../db/billing-plans'), D = require('../db/invoicing');
  const G = require('../services/goals'), Plan = require('../services/goals/plan'), Auto = require('../services/automations'), Appr = require('../services/approvals'), Away = require('../services/away'), Coll = require('../services/collections');
  const Quotes = require('../services/invoicing/quotes'), Deals = require('../services/invoicing/deals'), Sim = require('../utils/simulate');
  const { clientKeys } = require('../services/decisions');
  const { buildNoticeEmail, buildApprovalEmail, ACTIONS } = require('../utils/ownerEmails');
  const { addDays, r2, forecast, leaks, irpf130ForQuarter } = require('../utils/finance');
  const { daysBetween } = require('../utils/fiscalCalendar');
  const { todayMadrid } = require('../services/invoicing/model');
  const LANGS = ['es', 'en', 'fr', 'de', 'it', 'pl'], at = (d, h = 10) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00Z`), today = todayMadrid();
  let n = 0, num = 0;
  const account = (o = {}) => {
    n++;
    const id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'pro', 'active', 'x')").run(`S22M-BBBB-CCCC-${1000 + n}`, `s22m-${n}@example.com`).lastInsertRowid);
    db.upsertCompanyProfile(id, { company_name: 'Yo SL', lang: 'es', legal_form: 'sociedad', cash_balance: 1000, cash_balance_date: today, ...o });
    return { id, license: db.getLicenseById(id), tok: db.createSession(id, crypto.randomBytes(8).toString('hex')).token };
  };
  const raw = (type, invoice_date, base, o = {}) => ({ type, party_name: 'Ana SL', party_nif: 'B12345674', party_email: '', invoice_number: `N${++num}`, invoice_date, base, vat_rate: 0, vat_amount: 0, irpf_amount: 0, total: base, paid: true, paid_at: invoice_date, ...o });
  const e = (...a) => F.normalizeEntry(raw(...a)).entry, add = (a, ...l) => F.insertEntries(a.id, l);
  const owed = (total, late, o = {}) => e('income', addDays(today, -late - 30), total, { due_date: addDays(today, -late), paid: false, paid_at: undefined, party_email: `cliente${++num}@cliente.es`, party_name: `Cliente ${num}`, party_nif: '', ...o });
  const api = (a, method, path = '', body) => call(method, `/api/goals${path}`, { body, headers: { Authorization: `Bearer ${a.tok}` } });
  const auth = (a) => ({ headers: { Authorization: `Bearer ${a.tok}` } });
  const far = (min = 60) => Plan.months(today).find(m => daysBetween(today, m.date) >= min).month;
  const goal = async (a, amount = 1e6, month = far()) => { const r = await api(a, 'POST', '', { amount, month }); if (r.status !== 201) throw new Error(JSON.stringify(r.data)); return r.data; };
  const recipe = (a, id, now) => { AutoDB.sweep(now); return Auto.runOne(a.license, AutoDB.get(a.id, id), now); };
  const pass = async (a, now) => { for (const id of ['goal_step', 'goal_weekly']) if (AutoDB.isOn(a.id, id)) await recipe(a, id, now); };
  const pend = (a) => Appr.listPending(a.id).filter(x => /^auto_goal/.test(x.tool));
  const set = (a, o) => db.upsertCompanyProfile(a.id, o);

  /* Plan puro, sin BD */
  const plan = (entries, o = {}) => { const { day = '2026-09-01', balance = 1000, legalForm = 'sociedad', dismissed = new Set(), balance_date = null, ...x } = o; return Plan.plan(Plan.prepare({ entries, balance, balance_date, legalForm, dismissed, today: day }), { amount: 1e6, date: '2026-11-30', ...x }); };
  const line = (p, code) => p.lines.find(l => l.code === code)?.amount || 0, total = (p) => r2(p.lines.reduce((s, l) => s + l.amount, 0)), kinds = (p) => p.steps.map(s => s.kind).join();
  const bills = (base = 6000, o = {}) => ['2026-06-10', '2026-07-10', '2026-08-10'].map(d => raw('income', d, base, o));
  const buys = (...v) => ['2026-06-12', '2026-07-12', '2026-08-12'].map((d, i) => raw('expense', d, v[i] ?? v[0], { party_name: `Tienda ${i}`, party_nif: '' }));

  const saved = { fetch: global.fetch, key: process.env.RESEND_API_KEY, rate: process.env.API_RATE_PER_MINUTE }, mails = [];
  let broken = false;
  process.env.RESEND_API_KEY = 're_test'; process.env.API_RATE_PER_MINUTE = '100000';
  global.fetch = async (u, o) => { if (!/api\.resend\.com/.test(String(u))) return saved.fetch(u, o); await new Promise(r => setTimeout(r, 5)); if (broken) return { ok: false, status: 500, text: async () => 'x' }; const m = JSON.parse(o.body); mails.push({ ...m, html: m.html.replace(/[\u00a0\u202f]/g, ' '), subject: m.subject.replace(/[\u00a0\u202f]/g, ' ') }); return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; };
  const to = (x) => mails.filter(m => [].concat(m.to)[0] === (typeof x === 'string' ? x : x.license.email));
  try {
    /* ── 1. Sin meta, todo sigue igual ── */
    {
      const a = account(), b = account();
      for (const x of [a, b]) add(x, e('income', addDays(today, -40), 500, { invoice_number: 'IGUAL', paid: false, paid_at: undefined, due_date: addDays(today, -10), party_email: 'c@c.es' }));
      const g = await api(a, 'GET');
      const both = async (p) => { const [x, y] = [(await call('GET', p, auth(a))).data, (await call('GET', p, auth(b))).data].map(o => JSON.stringify(o).replace(/"id":\d+/g, '')); return x === y; };
      const same = [await both('/api/finance/forecast?days=90'), await both('/api/dashboard'), await both('/api/automations')], auto = await call('GET', '/api/automations', auth(a)), put = await call('PUT', '/api/automations/goal_step', { body: { enabled: true }, ...auth(a) });
      check('S22 meta: mirar la página sin meta no cambia la previsión, Inicio ni Automatizaciones', () => g.status === 200 && g.data.goal === null && g.data.plan === null && g.data.last === null && same.every(Boolean));
      check('S22 meta: las recetas ni aparecen ni se encienden, ni se pueden encender desde fuera', () => !auto.data.automations.some(x => /^goal_/.test(x.recipe)) && !AutoDB.get(a.id, 'goal_weekly') && !AutoDB.get(a.id, 'goal_step') && put.status === 404);
      const run = AutoDB.openRun(a.id, 'collect', { key: 'k1', tool: 'auto_collect', amount: 5, summary: { party: 'X' }, args: {} }, 'pending', new Date(), new Date(Date.now() + 9e8));
      const sent = await Appr.notify(a.license, 'automation', run.id), m = to(a)[0], x = Appr.get(a.id, 'automation', run.id);
      check('S22 meta: el email de permiso de siempre sale igual', () => sent === true && m.html === buildApprovalEmail({ lang: 'es', approval: x, token: /#([\w-]{40,50})/.exec(m.html)[1], others: 0 }).html.replace(/[\u00a0\u202f]/g, ' '));
      add(b, owed(300, 20)); AutoDB.save(b.id, 'collect', { enabled: true, mode: 'ask', max_amount: null, params: { days: 7 } }, new Date());
      await recipe(b, 'collect', at(today));
      check('S22 meta: las demás recetas siguen mandando su email al pedir permiso', () => to(b).length === 1 && Appr.listPending(b.id).length === 2);
      const count = () => ['goals', 'goal_steps', 'goal_weeks'].map(t => getDB().prepare(`SELECT COUNT(*) n FROM ${t}`).get().n).join(), was = count();
      DB.runGoalsSchema(getDB()); DB.runGoalsSchema(getDB());
      check('S22 meta: crear las tablas otra vez no cambia nada', () => count() === was);
    }

    /* ── 2. La cifra ── */
    {
      const ex = [...bills(), ...buys(2000, 3000, 4000)], p = plan(ex);
      check('S22 meta: el ejemplo del encargo: 1.000 + 12.200 − 9.000 = 4.200 €', () => p.days === 90 && p.projection === 4200 && line(p, 'balance') === 1000 && line(p, 'usual_income') === 12200 && line(p, 'usual_spend') === -9000 && p.lines.length === 3);
      check('S22 meta: se dice qué líneas son una estimación', () => p.lines.filter(l => l.est).map(l => l.code).join() === 'usual_income,usual_spend');
      const sim = (entries, balance, day) => Sim.run({ entries, balance, cushion: 0, legalForm: 'sociedad', dismissed: new Set(), ref: day, keyOf: clientKeys(entries), decisions: [{ kind: 'one_off_expense', amount: 1 }] }).baseline;
      const only = [...bills(), raw('income', '2026-08-20', 700, { paid: false, due_date: '2026-09-25' }), ...['2026-06-05', '2026-07-05', '2026-08-05'].map(d => raw('expense', d, 400, { party_name: 'Nave', category: 'Alquiler' }))];
      check('S22 meta: sin compras variables ni retenciones, el día 1 dice lo mismo que simulate', () => plan(only, { date: '2026-11-30' }).projection === sim(only, 1000, '2026-09-01').at90 && sim(ex, 1000, '2026-09-01').at90 === 13200);
      const mix = [...bills(5000, { irpf_amount: 750, total: 5300, vat_amount: 1050 }), ...buys(1000, 1300, 900), raw('income', '2026-08-25', 800, { paid: false }), raw('income', '2026-07-01', 600, { paid: false, due_date: '2026-08-01' }), raw('expense', '2026-08-28', 350, { paid: false, party_name: 'Suelto' }),
        ...['2026-06-05', '2026-07-05', '2026-08-05'].map(d => raw('expense', d, 400, { party_name: 'Nave', category: 'Alquiler' }))];
      const all = [];
      for (const day of ['2026-09-01', '2026-09-25', '2026-10-31', '2026-11-30', '2026-12-26']) for (const legalForm of ['sociedad', 'autonomo', '']) for (const m of Plan.months(day)) { const x = plan(mix, { day, legalForm, date: m.date }), fc = forecast({ entries: mix, balance: 1000, days: 180, legalForm, refDate: day }).series[x.days].balance; all.push(total(x) === x.projection && r2(line(x, 'balance') + line(x, 'owed') + line(x, 'fixed') + line(x, 'taxes')) === fc); }
      check('S22 meta: las líneas suman la cifra al céntimo y lo ya sabido es el de la previsión, en cualquier fecha', () => all.length > 70 && all.every(Boolean));
      const at29 = plan(ex, { date: '2026-09-30' }), at5 = plan(ex, { day: '2026-09-25', date: '2026-09-30' }), at30 = plan([...bills(), raw('income', '2026-08-01', 900)], { day: '2026-10-01', date: '2026-10-31' }), at180 = plan(ex, { day: '2026-09-02', date: '2027-02-28' });
      check('S22 meta: a 5 y a 29 días no se cuenta ningún trabajo nuevo; a 30, solo lo que se factura el día 1', () => at29.days === 29 && line(at29, 'usual_income') === 0 && at5.days === 5 && line(at5, 'usual_income') === 0 && at30.days === 30 && line(at30, 'usual_income') === 300);
      check('S22 meta: a 179 días sigue contando mes a mes', () => at180.days === 179 && line(at180, 'usual_income') === r2(6000 / 30 * 122 + 6000 * 0) + (6000));
      check('S22 meta: las retenciones no llegan al banco', () => line(plan(bills(5000, { irpf_amount: 750 })), 'usual_income') === r2(5000 * 0.85 / 30 * 61));
      const self = plan([...bills(), ...buys(2000, 3000, 4000)], { legalForm: 'autonomo', day: '2026-09-01', date: '2026-11-30' });
      // T3: en julio y agosto, 12.000 − 7.000 (y junio, 6.000 − 2.000, en el T2). Falta septiembre: 6.000 − 3.000 → 20 % = 600 €.
      check('S22 meta: autónomo: además, el IRPF de lo que aún no ha facturado; una sociedad, no', () => line(self, 'future_irpf') === -600 && self.projection === r2(4200 - 600 + line(self, 'taxes')) && line(plan(ex), 'future_irpf') === 0);
      check('S22 meta: si no hay forma jurídica se cuenta el IRPF, como en la previsión', () => plan(ex, { legalForm: '' }).projection === self.projection);
      const vat = [...bills(6000, { vat_amount: 1260, total: 7260 }), raw('income', '2026-10-05', 1000, { vat_amount: 210, total: 1210, paid: false })], later = plan(vat, { day: '2026-10-10', date: '2026-11-30' });
      check('S22 meta: el IVA de un trimestre empezado que se paga después se avisa, no se descuenta', () => later.later_tax.amount === 210 && later.later_tax.date === '2027-02-01' && line(later, 'owed') === 1210);
      check('S22 meta: un proveedor marcado «no es una fuga» se sigue contando como gasto', () => { const l = [...bills(), ...['2026-06-05', '2026-07-05', '2026-08-05'].map(d => raw('expense', d, 300, { party_name: 'Nave', party_nif: 'NAVE' }))]; return line(plan(l), 'fixed') === -900 && line(plan(l), 'usual_spend') === 0 && line(plan(l, { dismissed: new Set(['NAVE']) }), 'usual_spend') === -900; });
    }

    /* ── 2 bis. No salta de un día a otro ni cuenta dos veces ── */
    {
      const last = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), iso = (m, d) => new Date(Date.UTC(2025, m, Math.min(d, last(2025, m)))).toISOString().slice(0, 10);
      /** Una factura fija al mes, cobrada a los 30 días, alquiler fijo y compras que cambian; el saldo, el de verdad cada día. */
      const world = (day, buyDay) => {
        const L = [];
        for (let m = 0; m < 30; m++) L.push({ ...raw('income', iso(m, day), 6000), party_name: 'Ana', c: addDays(iso(m, day), 30) }, raw('expense', iso(m, buyDay), [2400, 3000, 3600][m % 3], { party_name: 'Compras', party_nif: 'C' }), raw('expense', iso(m, 5), 1000, { party_name: 'Nave', party_nif: 'NV' }));
        return { cash: (d) => 20000 + L.reduce((s, x) => s + (x.type === 'income' ? (x.c <= d ? x.total : 0) : x.invoice_date <= d ? -x.total : 0), 0), seen: (d) => L.filter(x => x.invoice_date <= d).map(x => (x.type === 'income' ? { ...x, paid: x.c <= d, paid_at: x.c <= d ? x.c : null } : x)) };
      };
      const run = (day, buyDay, frozen = false) => {
        const w = world(day, buyDay), prev = new Map(); let jump = 0, off = 0, from = '2026-01-01';
        for (let d = from; d <= '2026-12-31'; d = addDays(d, 1)) {
          if (frozen && d.slice(8) === '01') from = d; // el saldo solo se pone al día el 1 de cada mes
          const p = Plan.prepare({ entries: w.seen(d), balance: w.cash(frozen ? from : d), balance_date: frozen ? from : d, legalForm: 'sociedad', today: d });
          for (const { date } of Plan.months(d)) { const v = Plan.project(p, date).amount; if (prev.has(date)) jump = Math.max(jump, Math.abs(v - prev.get(date))); prev.set(date, v); off = Math.max(off, Math.abs(v - w.cash(date))); }
        }
        return { jump, off };
      };
      const runs = [1, 10, 15, 28, 31].map(d => run(d, 12)).concat(run(15, 28), run(15, 1));
      check('S22 meta: con una factura fija al mes, empezando cada día del año, la cifra nunca salta una factura entera ni la cuenta dos veces', () => runs.every(x => x.jump <= 1000 && x.off <= 1300), JSON.stringify(runs));
      const lazy = [1, 15, 28].map(d => run(d, 12, true));
      check('S22 meta: y lo mismo si el saldo solo se actualiza una vez al mes', () => lazy.every(x => x.jump <= 1000 && x.off <= 1300), JSON.stringify(lazy));
      const paid = [...bills(), raw('income', '2026-08-15', 850, { paid: true, paid_at: '2026-09-10', created_at: '2026-08-15 10:00:00' })], open = paid.map(x => (x.base === 850 ? { ...x, paid: false, paid_at: null } : x)), o = { day: '2026-09-12', balance_date: '2026-09-01' };
      check('S22 meta: marcar un cobro como cobrado sin tocar el saldo no baja la meta', () => plan(paid, o).projection === plan(open, o).projection && line(plan(paid, o), 'since') === 850);
      const old = [...bills(), raw('income', '2026-05-15', 850, { paid: true, paid_at: '2026-09-10', created_at: '2026-09-10 10:00:00' })];
      check('S22 meta: añadir una factura vieja ya cobrada no suma dinero', () => line(plan(old, o), 'since') === 0);
      const irpf = []; const L = []; for (let m = 0; m < 30; m++) L.push(raw('income', iso(m, 20), 6000));
      for (let d = '2026-02-01'; d <= '2026-03-31'; d = addDays(d, 1)) { const seen = L.filter(x => x.invoice_date <= d), x = Plan.project(Plan.prepare({ entries: seen, balance: 0, legalForm: 'autonomo', today: d }), '2026-05-31'); irpf.push(r2(line(x, 'taxes') + line(x, 'future_irpf'))); }
      check('S22 meta: tampoco el IRPF: antes y después de emitir la factura del mes suma lo mismo', () => irpf.every(x => x <= -3560 && x >= -3640), JSON.stringify([Math.min(...irpf), Math.max(...irpf), irpf130ForQuarter(L.filter(x => x.invoice_date <= '2026-03-31'), 2026, 1).result]));
    }

    /* ── 3. Los pasos ── */
    {
      const C = (id, amount, o = {}) => ({ ref: `${id}:1`, entry_id: id, stage: 1, amount, party: 'Taller Ruiz', number: 'F1', to: 'r@r.es', ...o });
      const late = { ...raw('income', '2026-07-20', 850, { paid: false, due_date: '2026-08-19' }), id: 7 }, base = [...bills(), ...buys(2000, 3000, 4000), late];
      const p = plan(base, { amount: 6000, claims: [C(7, 850)] }), c = p.steps[0];
      check('S22 meta: reclamar: ya está contado, y dice en cuánto te quedas si no paga', () => c.kind === 'claim' && c.counted && c.then === r2(p.projection - 850) && line(p, 'owed') === 850 && c.due_on === '2026-09-01');
      const near = plan(base, { day: '2026-09-20', date: '2026-09-30', amount: 6000, claims: [C(7, 850)] }), nc = near.steps[0];
      check('S22 meta: a menos de 14 días no está contado, y suma', () => near.days === 10 && !nc.counted && nc.then === r2(near.projection + 850) && line(near, 'owed') === 0);
      const Q = (id, b, o = {}) => ({ ref: `${id}:1`, need: null, id, number: `P${id}`, party: 'Ana Gil', total: r2(b * 1.21), base: b, irpf_rate: 0, until: '2026-09-20', to: 'a@a.es', message: 'x', ...o });
      const q = plan(base, { amount: 6000, quotes: [Q(3, 1200), Q(4, 100)] }), gap = q.gap;
      check('S22 meta: recordar un presupuesto: dice si con él llegas, sin contar el IVA', () => gap > 100 && gap < 1200 && q.steps[0].reaches && q.steps[0].then === r2(q.projection + 1200) && q.steps[0].amount === 1452 && !q.steps[1].reaches && q.steps[0].due_on === '2026-09-20');
      check('S22 meta: a menos de 30 días no se propone: ya no se cobraría', () => !kinds(plan(base, { day: '2026-09-20', date: '2026-09-30', amount: 6000, quotes: [Q(3, 1200)] })).includes('quote'));
      const s = q.steps.find(x => x.kind === 'sell');
      check('S22 meta: «lo que falta»: trabajos como los suyos, facturados 30 días antes', () => s.amount === gap && s.count === 1 && s.typical === 6000 && s.due_on === '2026-10-31' && s.per_month === null);
      const small = [...['2026-06', '2026-07', '2026-08'].flatMap(m => [5, 9, 14, 18, 22, 26].map(d => raw('income', `${m}-${String(d).padStart(2, '0')}`, 1000))), ...buys(5000, 5500, 5600)], sm = (amount) => plan(small, { amount }).steps.find(x => x.kind === 'sell'), pr = plan(small).projection;
      check('S22 meta: 2 trabajos de 1.000 € para 1.016 €; con más de 10, en euros al mes', () => sm(pr + 1016).count === 2 && sm(pr + 1016).typical === 1000 && sm(pr + 10000).count === 10 && sm(pr + 11000).count === null && sm(pr + 11000).per_month === r2(11000 / (61 / 30)));
      const price = (x) => plan(small, { amount: pr + x }).steps.find(y => y.kind === 'price');
      check('S22 meta: subir precios, solo si basta con un 10 %, y con ese porcentaje llega', () => price(700).pct === 6 && 12200 * 0.06 >= 700 && 12200 * 0.05 < 700 && price(1220).pct === 10 && price(1221) === undefined);
      const dup = [...small, raw('expense', '2026-08-20', 250, { id: 90, party_name: 'Papel', party_nif: 'P', invoice_number: 'X1' }), raw('expense', '2026-08-22', 250, { id: 91, party_name: 'Papel', party_nif: 'P', invoice_number: 'X1' }), raw('expense', '2026-02-20', 99, { id: 80, party_name: 'Viejo', party_nif: 'V', invoice_number: 'Z' }), raw('expense', '2026-02-20', 99, { id: 81, party_name: 'Viejo', party_nif: 'V', invoice_number: 'Z' })]
        .concat(['2026-04-03', '2026-05-03', '2026-06-03', '2026-07-03', '2026-08-03'].map((d, i) => raw('expense', d, i === 4 ? 64 : 50, { party_name: 'Movistar', party_nif: 'M', category: 'Suministros' })));
      const d0 = plan(dup), dp = plan(dup, { amount: d0.projection + 1000 }), cuts = dp.steps.filter(x => x.kind === 'cut'), up = cuts.find(x => x.reason === 'increase');
      check('S22 meta: recortes: el cargo repetido de estos meses y la subida, por los recibos que faltan', () => cuts.length === 2 && cuts.find(x => x.reason === 'duplicate').amount === 250 && up.extra === 14 && up.amount === 42 && up.due_on === '2026-09-03');
      check('S22 meta: recortes + «lo que falta» = lo que falta', () => dp.gap === 1000 && dp.cuts === 292 && dp.steps.find(x => x.kind === 'sell').amount === 708);
      const over = plan(dup, { amount: d0.projection + 200 });
      check('S22 meta: si los recortes ya lo cubren, no hace falta vender más', () => over.gap === 200 && kinds(over) === 'cut,cut' && over.status === 'possible');
      const key = `cut|${up.ref}`, x1 = plan(dup, { amount: d0.projection + 1000, closed: new Map([[key, { status: 'done', day: '2026-09-01' }]]) }), x2 = plan(dup, { amount: d0.projection + 1000, closed: new Map([[key, { status: 'skipped', day: '2026-09-01' }]]) }), x3 = plan(dup, { amount: d0.projection + 1000, closed: new Map([[key, { status: 'done', day: '2026-08-01' }]]) });
      const sell = (x) => x.steps.find(y => y.kind === 'sell').amount;
      check('S22 meta: un recorte hecho sigue contando hasta que se vea en la factura siguiente; uno que no interesa, no', () => sell(x1) === 708 && x1.steps.filter(x => x.kind === 'cut').length === 1 && sell(x2) === 750 && sell(x3) === 750);
      const both = plan([...dup, late], { amount: plan([...dup, late]).projection + 1000, claims: [C(7, 850)], quotes: [Q(3, 400)] });
      check('S22 meta: nada se cuenta dos veces: ni el cobro ni el presupuesto rebajan lo que falta', () => both.gap === 1000 && sell(both) === 708);
      const auto = plan([...dup, late], { amount: d0.projection + 1850, claims: [C(7, 850, { handled: true }), C(7, 90, { ref: '7:email', need: 'email' })] });
      check('S22 meta: Nokfi solo hace lo que puede hacer', () => auto.steps.filter(Plan.doable).length === 0 && both.steps.filter(Plan.doable).length === 2);
      const self = plan(small, { legalForm: 'autonomo', day: '2026-09-01', date: '2026-11-30', amount: plan(small, { legalForm: 'autonomo' }).projection + 1000 }).steps.find(x => x.kind === 'sell');
      check('S22 meta: un autónomo tiene que facturar más, porque parte es IRPF', () => self.amount === 1000 && self.bill === 1250 && self.count === 2);
      // A quién llamar primero.
      const reg = (name, dates, o = {}) => dates.map(d => raw('income', d, 1000, { party_name: name, party_nif: '', ...o })), clients = [...small.map(x => (x.type === 'income' ? { ...x, party_name: 'Fijo' } : x)), ...reg('Callado', ['2026-03-01', '2026-04-01', '2026-05-01']), ...reg('Al día', ['2026-06-20', '2026-07-20', '2026-08-20']), ...reg('Dos', ['2026-01-01', '2026-02-01']), ...reg('Debe', ['2026-03-01', '2026-04-01']), ...reg('Debe', ['2026-05-01'], { paid: false }), ...reg('Trimestral', ['2025-12-10', '2026-03-10', '2026-06-10'])].map((x, i) => ({ id: 1000 + i, ...x }));
      const call3 = plan(clients, { amount: plan(clients).projection + 500 }).steps.find(x => x.kind === 'sell').call;
      check('S22 meta: a quién llamar primero: con ritmo, callado y sin deudas', () => call3.map(x => x.name).join() === 'Callado' && call3[0].last === '2026-05-01' && call3[0].every === 31 && plan(clients, { amount: plan(clients).projection + 500, skip: (x) => x.party_name === 'Callado' }).steps.find(x => x.kind === 'sell').call.length === 0);
    }

    /* ── 4. Cuando ya llega, no llega o no se sabe ── */
    {
      const ex = [...bills(), ...buys(2000, 3000, 4000)], late = { ...raw('income', '2026-07-20', 850, { paid: false, due_date: '2026-08-19' }), id: 7 }, claims = [{ ref: '7:1', entry_id: 7, stage: 1, amount: 850, party: 'R', number: '1', to: 'r@r.es' }];
      const yes = plan([...ex, late], { amount: 4000, claims });
      check('S22 meta: si ya llega, solo quedan los cobros que lo protegen', () => yes.status === 'on_track' && yes.gap === 0 && kinds(yes) === 'claim' && yes.steps[0].then === r2(yes.projection - 850));
      const much = plan(ex, { amount: 4200 + 12200 }), too = plan(ex, { amount: 4200 + 12201 });
      check('S22 meta: hasta el doble de lo normal es posible; más, no es realista y se dice', () => much.status === 'possible' && too.status === 'unrealistic' && too.reason === 'too_much' && !/sell|price/.test(kinds(too)));
      const grow = [...bills(), ...buys(1000, 1100, 1200)], g = plan(grow, { amount: 24000 });
      check('S22 meta: propone la cifra a la que sí llega y el primer mes en que llegaría a la suya', () => g.status === 'unrealistic' && g.suggestion.amount === Math.floor(g.projection / 100) * 100 && g.suggestion.month === '2027-02' && plan(grow, { date: '2027-01-31' }).projection < 24000 && plan(grow, { date: '2027-02-28' }).projection >= 24000);
      check('S22 meta: si no llega en 180 días, solo la cifra', () => { const x = plan(grow, { amount: 1e6 }).suggestion; return x.month === null && x.amount > 0; });
      const soon = plan(ex, { day: '2026-09-10', date: '2026-09-30', amount: 5000 });
      check('S22 meta: si ya no da tiempo a facturar y cobrar, lo dice', () => soon.status === 'unrealistic' && soon.reason === 'no_time');
      const claimNear = plan([...ex, late], { day: '2026-09-20', date: '2026-09-30', amount: plan([...ex, late], { day: '2026-09-20', date: '2026-09-30' }).projection + 800, claims });
      check('S22 meta: salvo que baste con cobrar lo que te deben', () => claimNear.status === 'possible' && kinds(claimNear) === 'claim');
      const bad = plan([...bills(2000), ...buys(2500, 3000, 3500)], { amount: 3000 });
      check('S22 meta: si cada mes gastas más de lo que ingresas, va lo primero', () => bad.losing.in === 2000 && bad.losing.out === 3000 && plan(ex).losing === null);
      const none = plan([raw('income', '2026-04-10', 500), ...buys(100, 110, 150)], { amount: 2000 });
      check('S22 meta: sin facturas en tres meses no se conoce el ritmo: los pasos van en euros', () => none.no_rhythm && none.status === 'possible' && none.steps.length === 1 && none.steps[0].count === null && none.steps[0].typical === null && none.steps[0].amount === none.gap);
      const months = Plan.months('2026-09-30').map(m => m.month);
      check('S22 meta: el mes que acaba hoy no se ofrece, ni uno a más de 180 días', () => months.join() === '2026-10,2026-11,2026-12,2027-01,2027-02' && Plan.months('2026-09-29')[0].month === '2026-09' && Plan.months('2026-09-01').every(m => daysBetween('2026-09-01', m.date) <= 180) && Plan.months('2027-01-01').some(m => m.date === '2027-06-30'));
    }

    /* ── 5. La API: ponerla, cambiarla, dejarla ── */
    {
      const a = account({ cash_balance: null, cash_balance_date: null }), other = account(), month = far();
      const nb = [await api(a, 'POST', '/check', { amount: 100, month }), await api(a, 'POST', '', { amount: 100, month })];
      check('S22 meta: sin saldo lo pide, sin inventárselo', () => nb.every(r => r.status === 409 && r.data.error === 'no_balance') && DB.active(a.id) === null);
      set(a, { cash_balance: 1000, cash_balance_date: addDays(today, -31) });
      const ck = await api(a, 'POST', '/check', { amount: 5000, month });
      check('S22 meta: ver el resultado no guarda nada', () => ck.status === 200 && ck.data.projection === 1000 && ck.data.gap === 4000 && DB.active(a.id) === null && !AutoDB.isOn(a.id, 'goal_weekly') && getDB().prepare('SELECT COUNT(*) n FROM goal_steps WHERE license_id = ?').get(a.id).n === 0);
      const wrong = [];
      for (const b of [{}, { amount: '5' }, { amount: 0 }, { amount: -1 }, { amount: 1e8 }, { amount: null }, { amount: [5] }, { amount: 5, month: 5 }, { amount: 5, month: '2020-01' }, { amount: 5, month: '2099-01' }, { amount: 5, month: ['x'] }, { amount: 5, month: null }, [1]]) for (const path of ['', '/check']) wrong.push(await api(a, 'POST', path, b));
      check('S22 meta: tipos raros → 400 con su campo', () => wrong.every(r => r.status === 400 && r.data.error === 'invalid_input' && ['amount', 'month'].includes(r.data.field)) && DB.active(a.id) === null);
      const two = await Promise.all([api(a, 'POST', '', { amount: 5000, month }), api(a, 'POST', '', { amount: 6000, month })]), g = two.find(r => r.status === 201)?.data;
      check('S22 meta: dos metas a la vez → una, y la otra 409', () => two.map(r => r.status).sort().join() === '201,409' && two.find(r => r.status === 409).data.error === 'goal_active' && g.goal.month === month && g.balance.age === 31 && AutoDB.isOn(a.id, 'goal_weekly') && AutoDB.isOn(a.id, 'goal_step'));
      const id = g.goal.id, out = [await api(other, 'PATCH', `/${id}`, { amount: 1 }), await api(other, 'DELETE', `/${id}`), await api(other, 'POST', `/${id}/close`, { balance: 1 }), await api(other, 'POST', `/${id}/steps/1/do`), await api(other, 'POST', `/${id}/steps/1/skip`), await api(a, 'PATCH', '/999999', { amount: 1 }), await api(a, 'PATCH', '/x', { amount: 1 }), await api(a, 'POST', `/${id}/steps/999999/do`), await api(a, 'POST', `/${id}/steps/1e3/done`)];
      const no = await call('GET', '/api/goals', {}), og = await api(other, 'GET');
      check('S22 meta: la de otra cuenta responde igual que una que no existe; sin sesión, 401', () => out.every(r => r.status === 404 && JSON.stringify(r.data) === '{"error":"not_found"}') && no.status === 401 && og.data.goal === null && DB.active(a.id).amount === g.goal.amount);
      const ed = await api(a, 'PATCH', `/${id}`, { amount: 900 }), bad = [await api(a, 'PATCH', `/${id}`, { amount: 'x' }), await api(a, 'PATCH', `/${id}`, { month: '2020-01' })], early = await api(a, 'POST', `/${id}/close`, { balance: 5 });
      check('S22 meta: se cambia el importe y el plan cambia con él; cerrarla antes de tiempo no', () => ed.status === 200 && ed.data.goal.amount === 900 && ed.data.goal.month === month && ed.data.plan.status === 'on_track' && bad.every(r => r.status === 400) && early.status === 409 && early.data.error === 'goal_not_ended');
      const exp = (await call('GET', '/api/me/export', auth(a))).data, exp2 = (await call('GET', '/api/me/export', auth(other))).data;
      check('S22 meta: va en «descargar mis datos», solo la propia', () => exp.goals.length === 1 && exp.goals[0].amount === 900 && Array.isArray(exp.goals[0].steps) && Array.isArray(exp.goals[0].weeks) && exp2.goals.length === 0);
      const del = await api(a, 'DELETE', `/${id}`), again = await api(a, 'DELETE', `/${id}`);
      check('S22 meta: dejarla apaga el motor, y se puede poner otra', () => del.status === 200 && del.data.goal === null && del.data.last === null && again.status === 409 && !AutoDB.isOn(a.id, 'goal_weekly') && !AutoDB.isOn(a.id, 'goal_step'));
      await goal(a); getDB().prepare('DELETE FROM licenses WHERE id = ?').run(a.id);
      check('S22 meta: borrar la cuenta lo borra todo', () => ['goals', 'goal_steps', 'goal_weeks'].every(t => getDB().prepare(`SELECT COUNT(*) n FROM ${t} WHERE license_id = ?`).get(a.id).n === 0));
    }

    /* ── 6. Hazlo ── */
    const issuer = (a) => D.saveBillingProfile(a.id, { name: 'Yo SL', tax_id: 'B12345674', address: 'Calle 1', postal_code: '28001', city: 'Madrid', country: 'ES', iban: 'ES9121000418450200051332', phone: '600000000', email: 'yo@yo.es' });
    const quote = (a, base = 500, o = {}, sent = 10) => {
      const r = Quotes.save({ license: a.license, body: { customer: { name: 'Ana Gil', email: `gil${++num}@cliente.es`, tax_id: '' }, save_customer: false, lines: [{ description: 'Pintar', quantity: 1, unit_price: base, vat_rate: 21 }], irpf_rate: 0, payment_method: 'transfer', ...o } });
      if (r.status !== 201) throw new Error(JSON.stringify(r.body));
      if (sent !== null) getDB().prepare('UPDATE quotes SET sent_at = ? WHERE id = ?').run(`${addDays(today, -sent)} 10:00:00`, r.body.id);
      return P.getQuote(a.id, r.body.id);
    };
    const step = (d, kind, i = 0) => d.plan.steps.filter(s => s.kind === kind)[i];
    {
      const a = account(); add(a, owed(850, 20, { party_email: 'ruiz@cliente.es' }));
      const g = await goal(a), s = step(g, 'claim'), go = () => api(a, 'POST', `/${g.goal.id}/steps/${s.id}/do`);
      const two = await Promise.all([go(), go()]), third = await go();
      check('S22 meta: «Hazlo» dos veces a la vez → un solo envío', () => s.can_do && two.map(r => r.status).sort().join() === '200,409' && third.status === 409 && to('ruiz@cliente.es').length === 1 && Object.values(Coll.sentStages(a.id)).join() === '1');
      check('S22 meta: el paso queda hecho y no se vuelve a proponer', () => !step(two.find(r => r.status === 200).data, 'claim') && DB.steps(a.id, g.goal.id)[0].status === 'done');
      const ex = step(await goal((() => { const b = account(); add(b, owed(300, 20, { party_email: '' }), owed(200, 3), owed(100, 200)); return b; })()), 'claim');
      check('S22 meta: una vencida sin email pide su email; ni las recientes ni las de hace más de 180 días', () => ex.need === 'email' && ex.amount === 300 && !ex.can_do);
      const b = account(); add(b, owed(850, 20, { party_email: 'pago@cliente.es' }));
      const gb = await goal(b); getDB().prepare('UPDATE ledger_entries SET paid = 1, paid_at = ? WHERE license_id = ?').run(today, b.id);
      const late = await api(b, 'POST', `/${gb.goal.id}/steps/${step(gb, 'claim').id}/do`);
      check('S22 meta: con la factura ya cobrada no se envía nada', () => late.status === 409 && late.data.error === 'step_closed' && to('pago@cliente.es').length === 0);
      const c = account(); add(c, owed(850, 20, { party_email: 'falla@cliente.es' })); const gc = await goal(c), sc = step(gc, 'claim');
      broken = true; const f = await api(c, 'POST', `/${gc.goal.id}/steps/${sc.id}/do`); broken = false; const f2 = await api(c, 'POST', `/${gc.goal.id}/steps/${sc.id}/do`);
      check('S22 meta: si el email falla lo dice, y se puede volver a pulsar', () => f.status === 502 && f.data.error === 'email_failed' && f2.status === 200 && to('falla@cliente.es').length === 1);

      const q = account(); issuer(q); const q1 = quote(q, 500, { lang: 'en' }), gq = await goal(q), sq = step(gq, 'quote');
      const r = await api(q, 'POST', `/${gq.goal.id}/steps/${sq.id}/do`), m = to(q1.customer.email);
      check('S22 meta: recordar un presupuesto manda su PDF y el mensaje que se enseña, en el idioma del cliente', () => sq.message === G.MESSAGE.en && r.status === 200 && m.length === 1 && m[0].html.includes(G.MESSAGE.en) && m[0].attachments.length === 1 && !/app\/presupuesto/.test(m[0].html));
      const sentAt = (days) => { getDB().prepare('UPDATE quotes SET sent_at = ? WHERE id = ?').run(`${addDays(today, -days)} 10:00:00`, q1.id); getDB().prepare("UPDATE goal_steps SET decided_at = ? WHERE license_id = ? AND status = 'done'").run(`${addDays(today, -days)} 10:00:00`, q.id); };
      const has = async () => step((await api(q, 'GET')).data, 'quote');
      const n0 = await has(); sentAt(6); const n1 = await has(); sentAt(7); const n2 = await has();
      const r2nd = await api(q, 'POST', `/${gq.goal.id}/steps/${n2.id}/do`); sentAt(30); const n3 = await has(); await api(q, 'DELETE', `/${gq.goal.id}`); await goal(q); const n4 = await has();
      check('S22 meta: 7 días entre recordatorios y 2 como mucho, aunque se ponga otra meta', () => !n0 && !n1 && n2 && r2nd.status === 200 && !n3 && !n4);

      const w = account(); issuer(w); quote(w, 100, {}, null); quote(w, 110, {}, 3); const dead = quote(w, 120); getDB().prepare('UPDATE quotes SET valid_until = ? WHERE id = ?').run(addDays(today, -1), dead.id);
      const no = quote(w, 130); Quotes.setStatus({ license: w.license, id: no.id, status: 'rejected' }); const yes = quote(w, 140); Quotes.setStatus({ license: w.license, id: yes.id, status: 'accepted' });
      const link = quote(w, 150); Deals.save({ license: w.license, id: link.id, body: { customer_type: 'business', deposit: { pct: 10, days: 5 } } });
      const ask = quote(w, 160); Deals.save({ license: w.license, id: ask.id, body: { customer_type: 'business', deposit: { pct: 10, days: 5 }, negotiate: true, min_base: 150, steps: [{ off: 2, deposit: 20, days: 5 }] } });
      const deal = require('../db/quote-deals').latest(w.id, ask.id); require('../db/quote-deals').addProposal(w.id, deal.id, { asked: 100, off: 30, total: 100, message: '', name: 'Ana', email: 'x@x.es', expires_at: DB.sql(new Date(Date.now() + 5 * 86400000)) }, new Date());
      const gw = await goal(w), qs = gw.plan.steps.filter(s => s.kind === 'quote');
      check('S22 meta: ni sin enviar, ni recién enviado, ni caducado, ni rechazado; el aceptado se factura y al que espera respuesta se le contesta', () => qs.map(s => `${s.number}:${s.need}`).sort().join() === [`${yes.number}:invoice`, `${link.number}:null`, `${ask.number}:answer`].sort().join() && qs.filter(s => s.can_do).length === 1);
      const lk = await api(w, 'POST', `/${gw.goal.id}/steps/${qs.find(s => s.can_do).id}/do`), lm = to(link.customer.email)[0];
      check('S22 meta: con el enlace abierto, el recordatorio lo lleva', () => lk.status === 200 && /#[\w-]{40,50}/.test(lm.html));

      const z = account(); issuer(z); const zq = quote(z, 160); Deals.save({ license: z.license, id: zq.id, body: { customer_type: 'business', deposit: { pct: 10, days: 5 }, negotiate: true, min_base: 150, steps: [{ off: 2, deposit: 20, days: 5 }] } });
      const gz = await goal(z), zs = step(gz, 'quote'); require('../db/quote-deals').addProposal(z.id, require('../db/quote-deals').latest(z.id, zq.id).id, { asked: 100, off: 30, total: 100, message: '', name: 'Ana', email: 'x@x.es', expires_at: DB.sql(new Date(Date.now() + 5 * 86400000)) }, new Date());
      const wait = await api(z, 'POST', `/${gz.goal.id}/steps/${zs.id}/do`);
      check('S22 meta: si el cliente pide otro precio con la página abierta, el recordatorio ya no sale', () => zs.can_do && wait.status === 409 && to(zq.customer.email).length === 0);

      const k = account(); add(k, owed(850, 20), e('expense', addDays(today, -9), 250, { invoice_number: 'D1', party_name: 'Papel' }), e('expense', addDays(today, -8), 250, { invoice_number: 'D1', party_name: 'Papel' }));
      const gk = await goal(k), cut = step(gk, 'cut'), cl = step(gk, 'claim'), P1 = (s, x) => api(k, 'POST', `/${gk.goal.id}/steps/${s.id}/${x}`);
      const doCut = await P1(cut, 'do'), dn = await P1(cl, 'done'), mk = await P1(cut, 'done'), sk = await P1(cl, 'skip'), re = await P1(cl, 'skip');
      check('S22 meta: «Hecho» es para lo que hace el dueño y «No me interesa» para cualquiera, una vez', () => doCut.status === 409 && dn.status === 409 && dn.data.error === 'not_yours' && mk.status === 200 && mk.data.plan.cuts_done === 250 && !step(mk.data, 'cut') && sk.status === 200 && !step(sk.data, 'claim') && re.status === 409);
    }

    /* ── 7. Los permisos de cada semana ── */
    const monday = (iso) => G.weekOf(iso).monday, next = addDays(monday(today), 7), H = (d, h, m = 0) => new Date(at(d, h).getTime() + m * 60000);
    {
      const a = account(); add(a, ...[900, 800, 700, 600].map(v => owed(v, 40)));
      const g = await goal(a); await pass(a, H(addDays(next, -1), 20)); await pass(a, H(next, 5));
      check('S22 meta: ni antes del lunes ni antes de las 8:00 de España pide ni escribe nada', () => pend(a).length === 0 && to(a).length === 0);
      await pass(a, H(next, 7)); await pass(a, H(next, 7, 5)); await pass(a, H(addDays(next, 3), 12));
      check('S22 meta: el lunes, un solo email y 3 permisos como mucho, los de más importe', () => to(a).length === 1 && pend(a).map(x => x.amount).sort((x, y) => y - x).join() === '900,800,700' && pend(a).every(x => x.tool === 'auto_goal_claim') && /3 cosas esperan tu sí/.test(to(a)[0].html) && /\/app\/finanzas\/prevision\/meta/.test(to(a)[0].html));
      check('S22 meta: la primera semana no compara con la anterior', () => !/La semana pasada/.test(to(a)[0].html));
      const dash = (await call('GET', '/api/dashboard', auth(a))).data, top = pend(a).find(x => x.amount === 900);
      check('S22 meta: esperan en Inicio, y la persona de confianza no puede decidirlos', () => dash.approvals.length === 3 && !Object.values(Away.ALLOWED).flat().some(x => /goal/.test(x)));
      const s9 = DB.steps(a.id, g.goal.id).find(s => s.amount === 900), r = await api(a, 'POST', `/${g.goal.id}/steps/${s9.id}/do`), twice = await call('POST', `/api/approvals/automation/${top.id}`, { body: { approve: true }, ...auth(a) });
      check('S22 meta: «Hazlo» en un paso que ya espera es ese mismo sí', () => r.status === 200 && twice.status === 404 && pend(a).length === 2 && Object.keys(Coll.sentStages(a.id)).length === 1);
      const x8 = pend(a).find(x => x.amount === 800), no = await call('POST', `/api/approvals/automation/${x8.id}`, { body: { approve: false }, ...auth(a) });
      check('S22 meta: decir que no en Inicio es «No me interesa»', () => no.status === 200 && DB.steps(a.id, g.goal.id).find(s => s.amount === 800).status === 'skipped');
      await pass(a, H(addDays(next, 4), 12));
      check('S22 meta: esa semana no pide ningún paso más', () => pend(a).length === 1 && to(a).length === 1);
      getDB().prepare('UPDATE reminders_sent SET sent_at = ? WHERE license_id = ?').run(`${next} 10:00:00`, a.id); // se aprobó ese lunes, no hoy: a los 14 días tocaría la segunda
      await pass(a, H(addDays(next, 7), 7));
      check('S22 meta: la siguiente, otro email con la cifra de la anterior y sin repetir lo decidido', () => to(a).length === 2 && /La semana pasada, /.test(to(a)[1].html) && pend(a).map(x => x.amount).sort().join() === '600,700' && /2 cosas/.test(to(a)[1].html));
      // Servidor parado el lunes, el martes y casi toda la semana.
      const b = account(); await goal(b); await pass(b, H(addDays(next, 5), 23)); await pass(b, H(addDays(next, 6), 9)); await pass(b, H(addDays(next, 7), 9));
      check('S22 meta: con el servidor parado sale en cuanto vuelve, y el lunes siguiente también', () => to(b).length === 2);
      const c = account(); await goal(c); broken = true; await pass(c, H(next, 8)); broken = false; const none = to(c).length; await pass(c, H(next, 8, 5));
      check('S22 meta: si el email falla se reintenta, con la misma cifra', () => none === 0 && to(c).length === 1);
      const w = ['2026-12-28', '2027-01-03', '2027-01-04', '2024-12-30', '2023-01-01'].map(d => G.weekOf(d).id);
      check('S22 meta: la semana es la ISO también en el cambio de año', () => w.join() === '2026-W53,2026-W53,2027-W01,2025-W01,2022-W52');
      const y = account(), T0 = '2026-12-16'; set(y, { cash_balance_date: T0 }); G.create({ license: y.license, body: { amount: 5000, month: '2027-03' }, now: at(T0) });
      for (let d = T0; d <= '2027-01-13'; d = addDays(d, 1)) for (const h of [3, 9, 15]) await pass(y, at(d, h));
      check('S22 meta: un email por semana al cruzar el año', () => to(y).length === 4 && getDB().prepare('SELECT GROUP_CONCAT(week) w FROM goal_weeks WHERE license_id = ?').get(y.id).w === '2026-W52,2026-W53,2027-W01,2027-W02');
      const ch = account(); const gh = await goal(ch); await pass(ch, H(next, 8)); await api(ch, 'PATCH', `/${gh.goal.id}`, { month: Plan.months(today).at(-1).month }); await pass(ch, H(addDays(next, 7), 8));
      check('S22 meta: si se cambia de mes, la semana siguiente no compara fechas distintas', () => to(ch).length === 2 && !/La semana pasada/.test(to(ch)[1].html));
      const d = account(); add(d, owed(850, 40)); const gd = await goal(d); await pass(d, H(next, 8)); const p0 = pend(d).length; await api(d, 'DELETE', `/${gd.goal.id}`);
      check('S22 meta: al dejar la meta, lo que esperaba el sí desaparece', () => p0 === 1 && pend(d).length === 0);
      const old = account(); add(old, owed(300, 40)); await goal(old); await pass(old, H(addDays(next, 3), 8)); const had = pend(old).map(x => x.amount).join(); add(old, ...[900, 800, 700].map(v => owed(v, 40))); await pass(old, H(addDays(next, 7), 8));
      const nowAsk = AutoDB.listPending(old.id, H(addDays(next, 7), 8)).map(x => x.amount).sort().join();
      check('S22 meta: lo de la semana pasada que ya no se elige deja de esperar: nunca más de 3', () => had === '300' && nowAsk === '700,800,900');
      const auto = await call('GET', '/api/automations', auth(a));
      check('S22 meta: en el historial de Automatizaciones, sin interruptor nuevo', () => auto.data.history.some(x => x.tool === 'auto_goal_weekly') && !auto.data.automations.some(x => /^goal/.test(x.recipe)));
    }

    /* ── 8. Con «Reclamar cobros» en marcha ── */
    {
      const on = (a, mode) => AutoDB.save(a.id, 'collect', { enabled: true, mode, max_amount: null, params: { days: 7 } }, new Date());
      for (const mode of ['ask', 'auto']) {
        const a = account(), mail = `lleva-${mode}@cliente.es`; add(a, owed(850, 40, { party_email: mail })); on(a, mode);
        const g = await goal(a), s = step(g, 'claim'), r = await api(a, 'POST', `/${g.goal.id}/steps/${s.id}/do`);
        await recipe(a, 'collect', H(next, 8)); await pass(a, H(next, 8));
        for (const x of Appr.listPending(a.id)) await call('POST', `/api/approvals/${x.kind}/${x.id}`, { body: { approve: true }, ...auth(a) });
        check(`S22 meta: con «Reclamar cobros» (${mode === 'ask' ? 'preguntando' : 'sola'}), lo lleva ella: ni se pide aparte ni se reclama dos veces`, () => s.handled && !s.can_do && r.status === 409 && !AutoDB.listRuns(a.id).some(x => x.tool === 'auto_goal_claim') && to(mail).length === 1);
      }
      const b = account({ auto_collections: true }); add(b, owed(850, 40)); const gb = await goal(b);
      check('S22 meta: con los recordatorios automáticos de siempre, también', () => step(gb, 'claim').handled === true);
      const c = account(); add(c, owed(850, 40, { party_email: 'luego@cliente.es' })); await goal(c); await pass(c, H(next, 8)); const waiting = pend(c)[0]; on(c, 'auto');
      const late = await call('POST', `/api/approvals/automation/${waiting.id}`, { body: { approve: true }, ...auth(c) }); await recipe(c, 'collect', H(next, 9)); await pass(c, H(next, 9));
      check('S22 meta: si se enciende con un permiso esperando, solo sale una reclamación', () => late.data.executed === false && to('luego@cliente.es').length === 1 && pend(c).length === 0);
      const d = account(); add(d, owed(850, 40, { party_email: 'dos@cliente.es' })); const gd = await goal(d); await api(d, 'POST', `/${gd.goal.id}/steps/${step(gd, 'claim').id}/do`); const soon = step((await api(d, 'GET')).data, 'claim');
      getDB().prepare('UPDATE reminders_sent SET sent_at = ? WHERE license_id = ?').run(`${addDays(today, -13)} 10:00:00`, d.id); const at13 = step((await api(d, 'GET')).data, 'claim');
      getDB().prepare('UPDATE reminders_sent SET sent_at = ? WHERE license_id = ?').run(`${addDays(today, -14)} 10:00:00`, d.id); const at14 = step((await api(d, 'GET')).data, 'claim');
      check('S22 meta: apagada, nunca dos reclamaciones en 14 días', () => !soon && !at13 && at14.stage === 2);
    }

    /* ── 9. El final ── */
    {
      const T = '2026-09-02', END = '2026-10-31', mk = (balance = 1000, o = {}) => { const a = account({ cash_balance: balance, cash_balance_date: T, ...o }); const r = G.create({ license: a.license, body: { amount: 6000, month: '2026-10' }, now: at(T) }); return { ...a, gid: r.body.goal.id }; };
      const see = (a, d) => G.overview({ license: a.license, now: at(d) }).body, close = (a, balance, d) => G.finish({ license: a.license, id: a.gid, body: { balance }, now: at(d) });
      const a = mk(), eve = close(a, 7000, '2026-10-30'), day = see(a, END), yes = close(a, 6150, END), l = see(a, END).last;
      check('S22 meta: al llegar el día pide el saldo, y dice que lo has conseguido', () => eve.status === 409 && day.goal.ended && day.plan === null && yes.status === 200 && l.status === 'reached' && l.closed_balance === 6150 && db.getCompanyProfile(a.id).cash_balance === 6150 && db.getCompanyProfile(a.id).cash_balance_date === END);
      mails.length = 0; await pass(a, at('2026-11-02'));
      check('S22 meta: si lo ha dicho en la página, no hace falta otro email', () => mails.length === 0 && !AutoDB.isOn(a.id, 'goal_weekly') && close(a, 1, END).status === 409);
      const b = mk(); check('S22 meta: el importe justo cuenta como conseguido y un céntimo menos no', () => close(b, 6000, END).body.last.status === 'reached' && close(mk(), 5999.99, '2026-11-03').body.last.status === 'missed');
      const c = mk(); set(c, { cash_balance: 5700, cash_balance_date: '2026-10-28' }); await pass(c, at(END)); const before = to(c).filter(m => /quedado/.test(m.subject)).length; await pass(c, at('2026-11-01', 12)); await pass(c, at('2026-11-01', 13)); await pass(c, at('2026-11-05'));
      check('S22 meta: con un saldo de 3 días antes se cierra sola al día siguiente, con un email', () => before === 0 && see(c, '2026-11-05').last.status === 'missed' && to(c).filter(m => m.subject === 'Te has quedado en 5.700 €').length === 1 && !AutoDB.isOn(c.id, 'goal_weekly'));
      const d = mk(); set(d, { cash_balance: 9000, cash_balance_date: '2026-10-27' }); mails.length = 0; for (let i = '2026-11-01'; i <= '2026-11-14'; i = addDays(i, 1)) await pass(d, at(i));
      check('S22 meta: con uno de 4 días antes no: pregunta una vez, y nada más', () => see(d, '2026-11-14').goal.ended && to(d).length === 1 && /¿cuánto tienes en el banco\?/.test(to(d)[0].subject));
      await pass(d, at('2026-11-15'));
      check('S22 meta: a los 14 días sin respuesta queda sin saber, sin inventar el resultado', () => { const x = see(d, '2026-11-15').last; return x.status === 'unknown' && x.closed_balance === null && to(d).length === 1 && !AutoDB.isOn(d.id, 'goal_weekly') && !AutoDB.isOn(d.id, 'goal_step'); });
      const f = mk(); await pass(f, at('2026-11-02')); set(f, { cash_balance: 6500, cash_balance_date: '2026-11-04' }); broken = true; await pass(f, at('2026-11-04')); broken = false; await pass(f, at('2026-11-04', 11)); await pass(f, at('2026-11-04', 12));
      check('S22 meta: si pone el saldo después, se cierra con él; el email que falla se reintenta', () => see(f, '2026-11-04').last.status === 'reached' && to(f).filter(m => m.subject === 'Lo has conseguido: 6.500 €').length === 1);
      const typ = [await api(account(), 'POST', '/1/close', { balance: '5' }), await api(account(), 'POST', '/1/close', {})];
      check('S22 meta: el saldo del final tiene que ser un número', () => typ.every(r => r.status === 400 && r.data.field === 'balance') && G.update({ license: d.license, id: d.gid, body: { amount: 5 } }).status === 409);
      const g = mk(); check('S22 meta: llegado el día ya no se cambia la meta', () => G.update({ license: g.license, id: g.gid, body: { amount: 5 }, now: at(END) }).body.error === 'goal_ended' && G.create({ license: a.license, body: { amount: 5, month: '2026-12' }, now: at('2026-11-02') }).status === 201);
      check('S22 meta: los emails existen en los 6 idiomas', () => LANGS.every(lang => { const m = [{ type: 'week', projection: 5200, before: 4900, waiting: 2 }, { type: 'week', projection: 5200, before: null, waiting: 0 }, { type: 'ask' }, { type: 'result', status: 'reached', balance: 6150 }, { type: 'result', status: 'missed', balance: -10 }].map(i => buildNoticeEmail({ lang, kind: 'goal_weekly', items: [{ amount: 6000, date: '2027-06-30', ...i }] })); return new Set(m.map(x => x.html)).size === 5 && m.every(x => !/\b(undefined|NaN|null|false)\b/.test(x.subject + x.html)); }) && LANGS.every(l => ACTIONS[l].auto_goal_claim && ACTIONS[l].auto_goal_quote));
    }
  } finally {
    global.fetch = saved.fetch;
    for (const [k, v] of [['RESEND_API_KEY', saved.key], ['API_RATE_PER_MINUTE', saved.rate]]) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
};
