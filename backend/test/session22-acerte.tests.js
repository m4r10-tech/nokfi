/**
 * test/session22-acerte.tests.js — S22 «¿Acerté?»: apuntar un cambio y compararlo a los tres meses.
 * Primero, que sin apuntar nada todo sigue igual. Después las cuentas, las pistas, la puntería,
 * el email (una vez y no antes) y que los datos de una cuenta no salen de ella.
 */
'use strict';

module.exports = async function session22AcerteTests({ call, check, getDB }) {
  const crypto = require('crypto');
  const db = require('../db/database');
  const F = require('../db/finance'), DB = require('../db/decisions'), AutoDB = require('../db/automations');
  const D = require('../services/decisions'), Auto = require('../services/automations'), Sim = require('../utils/simulate');
  const { buildNoticeEmail } = require('../utils/ownerEmails');
  const { addDays } = require('../utils/finance');
  const { todayMadrid } = require('../services/invoicing/model');
  const at = (d, h = 10) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00Z`);
  const START = '2026-09-01', T0 = at(START), END = '2026-12-01'
  let n = 0;
  const account = (o = {}) => {
    n++;
    const id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'mini', 'active', 'x')").run(`S22A-BBBB-CCCC-${1000 + n}`, `s22a-${n}@example.com`).lastInsertRowid);
    db.upsertCompanyProfile(id, { company_name: 'Yo SL', lang: 'es', ...o });
    return { id, license: db.getLicenseById(id), tok: db.createSession(id, crypto.randomBytes(8).toString('hex')).token };
  };
  let num = 0;
  const e = (invoice_date, base, o = {}) => F.normalizeEntry({ type: 'income', party_name: 'Ana SL', party_nif: 'B12345674', invoice_number: `N${++num}`, invoice_date, base, vat_rate: 21, vat_amount: base * 0.21, total: base * 1.21, ...o }).entry;
  const add = (a, ...l) => F.insertEntries(a.id, l);
  const before = (a, base = 6000, o = {}) => add(a, e('2026-06-10', base, o), e('2026-07-10', base, o), e('2026-08-10', base, o));
  const make = (a, body, now = T0) => D.create({ license: a.license, body: { label: 'Mi cambio', ...body }, now });
  const see = (a, d, now) => D.list({ license: a.license, now: typeof now === 'string' ? at(now) : now }).body.decisions.find(x => x.id === (d.body?.id ?? d.id));
  const pre = (a, body, now = T0) => D.preview({ license: a.license, body, now });
  const api = (a, method, path = '', body) => call(method, `/api/decisions${path}`, { body, headers: { Authorization: `Bearer ${a.tok}` } });
  const run = (a, now) => { AutoDB.sweep(now); return Auto.runOne(a.license, AutoDB.get(a.id, 'decision_result'), now); };
  const codes = (x) => x.hints.map(h => h.code).join();

  const saved = { fetch: global.fetch, key: process.env.RESEND_API_KEY }, mails = [];
  let broken = false;
  process.env.RESEND_API_KEY = 're_test';
  global.fetch = async (u, o) => { if (!/api\.resend\.com/.test(String(u))) return saved.fetch(u, o); if (broken) return { ok: false, status: 500, text: async () => 'x' }; mails.push(JSON.parse(o.body)); return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; };
  try {
    /* ── 1. Sin apuntar nada, todo sigue igual ── */
    {
      const a = account({ cash_balance: 5000 }), b = account({ cash_balance: 5000 }), today = todayMadrid(), auth = (x) => ({ headers: { Authorization: `Bearer ${x.tok}` } });
      for (const x of [a, b]) add(x, e(addDays(today, -40), 1000, { invoice_number: 'IGUAL', paid: true }));
      const list = await api(a, 'GET');
      const both = async (p) => { const [x, y] = [(await call('GET', p, auth(a))).data, (await call('GET', p, auth(b))).data].map(o => JSON.stringify(o).replace(/"id":\d+/g, '')); return x === y; };
      const same = [await both('/api/finance/forecast?days=90'), await both('/api/dashboard')], auto = await call('GET', '/api/automations', auth(a)), dash = await call('GET', '/api/dashboard', auth(a));
      check('S22 acerte: mirar la página no cambia ni la previsión ni el panel', () => list.status === 200 && list.data.decisions.length === 0 && list.data.accuracy === null && same.every(Boolean));
      check('S22 acerte: la receta no sale en Automatizaciones ni se enciende', () => !auto.data.automations.some(x => x.recipe === 'decision_result') && auto.data.history.length === 0 && dash.data.automations.on === 0 && dash.data.automations.issues.length === 0 && !AutoDB.get(a.id, 'decision_result'));
      const put = await call('PUT', '/api/automations/decision_result', { body: { enabled: true }, ...auth(a) });
      check('S22 acerte: la receta no se puede encender desde la API de automatizaciones', () => put.status === 404);
      const count = () => getDB().prepare('SELECT COUNT(*) n FROM decisions').get().n, was = count();
      DB.runDecisionsSchema(getDB()); DB.runDecisionsSchema(getDB());
      check('S22 acerte: crear la tabla otra vez no cambia nada', () => count() === was);
      check('S22 acerte: los emails de siempre conservan su pie', () => buildNoticeEmail({ lang: 'es', kind: 'bills_due', items: [{ party: 'X', total: 1, date: '2026-01-01' }], days: 5 }).html.includes('Puedes apagarla en Automatizaciones.'));
    }

    /* ── 2. El ejemplo de Mario ── */
    {
      const a = account();
      before(a);
      const p = pre(a, { kind: 'price_change', pct: 5 }), d = make(a, { kind: 'price_change', pct: 5, label: 'Subir precios un 5 %' });
      check('S22 acerte: media de 6.000 € y +5 % → espera 300 € al mes y 900 € en tres meses', () => p.status === 200 && p.body.baseline_monthly === 6000 && p.body.baseline_from === '2026-06-01' && p.body.baseline_to === '2026-08-31' && p.body.expected_monthly === 300 && p.body.expected_total === 900 && p.body.notes.length === 0);
      check('S22 acerte: sin saldo de caja se apunta igual, sin la parte de caja', () => p.body.cash_90 === null && d.status === 201 && d.body.status === 'tracking');
      add(a, e('2026-09-15', 6200), e('2026-10-15', 6200), e('2026-11-30', 6240), e('2026-12-01', 9999), e('2026-08-31', 1)); // las dos últimas, fuera de los tres meses
      const half = see(a, d, addDays(START, 45));
      check('S22 acerte: a medias enseña el primer mes y lo demás aún no', () => half.status === 'tracking' && half.steps[0].change === 200 && half.steps[0].expected === 300 && !half.steps[1].reached && half.steps[1].change === null && half.verdict === null && !see(a, d, '2026-09-30').steps[0].reached && see(a, d, '2026-10-01').steps[0].reached);
      check('S22 acerte: el día antes de los tres meses aún no hay resultado', () => see(a, d, '2026-11-30').status === 'tracking');
      const end = see(a, d, END), step = end.steps[2];
      check('S22 acerte: 18.640 € en tres meses → esperabas 900 € más, han sido 640 € más', () => end.status === 'done' && step.expected === 900 && step.change === 640 && end.verdict === 'less');
      check('S22 acerte: el email lo dice con las mismas cifras', () => buildNoticeEmail({ lang: 'es', kind: 'decision_result', items: [{ party: 'Subir precios un 5 %', expected: 900, change: 640, metric: 'billed' }] }).html.replace(/\u00a0/g, ' ').includes('Esperabas 900 € más. Han sido 640 € más.'));
      getDB().prepare('DELETE FROM ledger_entries WHERE license_id = ?').run(a.id);
      check('S22 acerte: el resultado guardado no se mueve aunque se borren facturas', () => see(a, d, addDays(END, 20)).steps[2].change === 640);
      const b = account(); before(b); const x = make(b, { kind: 'price_change', pct: 5 });
      getDB().prepare("DELETE FROM ledger_entries WHERE license_id = ? AND invoice_date < '2026-08-01'").run(b.id); add(b, e('2026-09-05', 6300));
      check('S22 acerte: borrar una factura vieja no mueve la media guardada', () => see(b, x, '2026-10-01').steps[0].change === 300);
    }

    /* ── 3. Los seis tipos ── */
    {
      const a = account({ cash_balance: 5000 });
      before(a, 4000); before(a, 2000, { party_name: 'Luis SL', party_nif: 'A58818501' });
      add(a, ...['2026-06-05', '2026-07-05', '2026-08-05'].map(x => e(x, 900, { type: 'expense', party_name: 'Nave SL', party_nif: 'B99887766' })));
      const of = (b) => { const r = pre(a, b).body; return [r.metric, r.baseline_monthly, r.expected_monthly].join(); };
      check('S22 acerte: qué se mira y qué se espera en cada tipo', () => of({ kind: 'price_change', pct: -10 }) === 'billed,6000,-600' && of({ kind: 'extra_income', amount: 500 }) === 'billed,6000,500' && of({ kind: 'lose_client', client: 'A58818501' }) === 'billed,6000,-2000'
        && of({ kind: 'recurring_expense', amount: 200 }) === 'spent,900,200' && of({ kind: 'hire', amount: 1500 }) === 'billed,6000,' && of({ kind: 'one_off_expense', amount: 800 }) === 'billed,6000,');
      const no = make(a, { kind: 'hire', amount: 1500 }), yes = make(a, { kind: 'hire', amount: 1500, expected_monthly: 2000 });
      check('S22 acerte: al contratar, lo que se espera lo pone el dueño', () => no.status === 400 && no.body.field === 'expected_monthly' && yes.status === 201 && yes.body.expected_monthly === 2000);
      const change = make(a, { kind: 'price_change', pct: 5, expected_monthly: 150 });
      check('S22 acerte: lo que propone Nokfi se puede cambiar', () => change.body.expected_monthly === 150);
      const cash = (b) => pre(a, b).body.cash_90, sim = (decisions) => Sim.run({ entries: F.allEntries(a.id), balance: 5000, cushion: 0, legalForm: undefined, dismissed: new Set(), ref: START, keyOf: D.clientKeys(F.allEntries(a.id)), decisions }).difference.at90;
      check('S22 acerte: la caja es la diferencia de simulate a 90 días', () => cash({ kind: 'price_change', pct: 5 }) === sim([{ kind: 'price_change', pct: 5 }]) && cash({ kind: 'price_change', pct: 5 }) > 0
        && cash({ kind: 'lose_client', client: 'A58818501' }) === sim([{ kind: 'lose_client', client: 'A58818501' }]) && cash({ kind: 'recurring_expense', amount: 200 }) === sim([{ kind: 'recurring_expense', amount: 200 }])
        && cash({ kind: 'one_off_expense', amount: 800, expected_monthly: 0 }) === -800 && cash({ kind: 'hire', amount: 1500, expected_monthly: 0 }) === sim([{ kind: 'hire', amount: 1500 }]) && cash({ kind: 'extra_income', amount: 500 }) === sim([{ kind: 'extra_income', amount: 500 }]));
      check('S22 acerte: si el dueño cambia lo que espera, la caja también cambia', () => cash({ kind: 'price_change', pct: 5, expected_monthly: 600 }) === sim([{ kind: 'price_change', pct: 10 }]) && cash({ kind: 'price_change', pct: 5, expected_monthly: 0 }) === 0);
      check('S22 acerte: nunca se enseña el saldo ni los textos de simulate', () => !/simulated|baseline"|El trabajo futuro/.test(JSON.stringify(pre(a, { kind: 'price_change', pct: 5 }).body)));
      // Un gasto fijo mira los gastos: las facturas emitidas no cuentan.
      const b = account(); before(b); add(b, ...['2026-06-05', '2026-07-05', '2026-08-05'].map(x => e(x, 900, { type: 'expense' })));
      const g = make(b, { kind: 'recurring_expense', amount: 200 });
      add(b, e('2026-09-05', 1100, { type: 'expense' }), e('2026-10-05', 1100, { type: 'expense' }), e('2026-11-05', 1100, { type: 'expense' }), e('2026-09-06', 50000));
      const ge = see(b, g, END);
      check('S22 acerte: un gasto fijo se compara con lo que gastas', () => ge.steps[2].change === 600 && ge.steps[2].expected === 600 && ge.verdict === 'hit');
      // Dejar un cliente: lo esperado va en negativo.
      const c = account(); before(c, 4000); before(c, 2000, { party_name: 'Luis SL', party_nif: 'A58818501' });
      const l = make(c, { kind: 'lose_client', client: 'A58818501' });
      add(c, e('2026-09-05', 4000), e('2026-10-05', 4000), e('2026-11-05', 4000));
      const le = see(c, l, END);
      check('S22 acerte: dejar un cliente espera menos, y su marcha no sale como pista', () => le.steps[2].expected === -6000 && le.steps[2].change === -6000 && le.verdict === 'hit' && codes(le) === '');
      check('S22 acerte: el veredicto, con el 20 % justo, en positivo, en negativo y en cero', () => D.verdictOf(720, 900) === 'hit' && D.verdictOf(719, 900) === 'less' && D.verdictOf(1080, 900) === 'hit' && D.verdictOf(1081, 900) === 'more' && D.verdictOf(-720, -900) === 'hit' && D.verdictOf(-1081, -900) === 'less' && D.verdictOf(-700, -900) === 'more' && D.verdictOf(500, 0) === null);
    }

    /* ── 4. Rectificativas, meses y fechas ── */
    {
      const a = account(); before(a); add(a, e('2026-08-20', -3000));
      check('S22 acerte: una rectificativa resta en la media', () => pre(a, { kind: 'price_change', pct: 10 }).body.baseline_monthly === 5000);
      const d = make(a, { kind: 'price_change', pct: 10 }); add(a, e('2026-09-05', 6000), e('2026-09-20', -500));
      check('S22 acerte: y también en lo que ha pasado', () => see(a, d, '2026-10-01').steps[0].change === 500);
      const f = account(); add(f, e('2025-12-01', 100), e('2025-12-31', 200), e('2026-01-31', 300), e('2026-02-28', 600), e('2025-11-30', 9999), e('2026-03-01', 9999));
      const p = pre(f, { kind: 'price_change', pct: 10, start_date: '2026-03-01' }, at('2026-03-01')).body;
      check('S22 acerte: meses de 28 y 31 días: entran del primero al último, y nada más', () => p.baseline_from === '2025-12-01' && p.baseline_to === '2026-02-28' && p.baseline_monthly === 400);
      const g = account(); before(g); add(g, e('2026-05-10', 3000));
      const past = pre(g, { kind: 'price_change', pct: 5, start_date: '2026-08-05' }).body, next = pre(g, { kind: 'price_change', pct: 5, start_date: '2026-11-15' }).body;
      check('S22 acerte: fecha pasada → los 3 meses de antes del cambio', () => past.baseline_from === '2026-05-01' && past.baseline_to === '2026-07-31' && past.baseline_monthly === 5000);
      check('S22 acerte: fecha futura → los 3 últimos meses ya completos', () => next.baseline_from === '2026-06-01' && next.baseline_monthly === 6000);
      const w = make(g, { kind: 'price_change', pct: 5, start_date: '2026-11-15' }), v = see(g, w, '2026-10-01');
      check('S22 acerte: un cambio que aún no ha empezado no compara nada', () => !v.started && v.steps.every(s => !s.reached) && v.end_date === '2027-02-15');
      const lim = (s) => pre(g, { kind: 'price_change', pct: 5, start_date: s }).status;
      check('S22 acerte: hasta 30 días atrás y 90 adelante', () => lim(addDays(START, -30)) === 200 && lim(addDays(START, -31)) === 400 && lim(addDays(START, 90)) === 200 && lim(addDays(START, 91)) === 400);
      check('S22 acerte: «hoy» es el día de España', () => pre(g, { kind: 'price_change', pct: 5 }, new Date('2026-08-31T22:30:00Z')).body.start_date === START);
      const young = account(); add(young, e('2026-08-10', 3000));
      check('S22 acerte: si falta algún mes de facturas, avisa', () => pre(young, { kind: 'price_change', pct: 5 }).body.notes[0].code === 'few_months' && pre(young, { kind: 'price_change', pct: 5 }).body.notes[0].n === 1);
    }

    /* ── 4 bis. Sin ningún cambio, no puede salir un cambio ── */
    {
      const iso = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10), lastDay = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      const starts = (y) => { const out = []; for (let d = `${y}-01-01`; d < `${y + 1}-01-01`; d = addDays(d, 1)) out.push(d); return out; };
      const steps = (start, entries) => D.progress({ start_date: start, metric: 'billed', baseline_monthly: 6000, expected_monthly: 0, params: {}, baseline_from: '2020-01-01', baseline_to: '2020-03-31' }, entries, [], '2040-01-01').steps;
      const fixed = (y, day) => Array.from({ length: 18 }, (_, i) => ({ type: 'income', invoice_date: iso(y, i - 1, Math.min(day, lastDay(y, i - 1))), base: 6000, party_name: 'Ana', party_nif: 'X' }));
      const wrong = [];
      for (const y of [2026, 2028]) for (const day of [1, 15, 28, 30, 31]) { const l = fixed(y, day); for (const s of starts(y)) steps(s, l).forEach(x => { if (x.change !== 0) wrong.push({ s, day, months: x.months, change: x.change, no_data: x.no_data }); }); }
      check('S22 acerte: una factura fija al mes y ningún cambio → 0 € siempre que se empiece entre el día 1 y el 28', () => !wrong.some(x => Number(x.s.slice(8)) <= 28));
      // El 31 de enero más un mes es el 28 de febrero: ese día queda fuera, y con él la factura del 28 o del 30. Alargar el mes lo
      // arreglaría para esas y contaría dos veces la de fin de mes: no hay una regla que valga para las dos.
      check('S22 acerte: empezando el 29, 30 o 31 solo falla si el mes en que acaba no tiene ese día, y por una factura', () => wrong.every(x => Number(steps(x.s, [])[x.months - 1].date.slice(8)) < Number(x.s.slice(8)) && (x.no_data || x.change === -6000)));
      check('S22 acerte: y nunca a quien factura el día 1, el 15 o el último del mes', () => !wrong.some(x => [1, 15, 31].includes(x.day)));
      const daily = [], days = starts(2025).concat(starts(2026), starts(2027)).map(d => ({ type: 'income', invoice_date: d, base: 72000 / 365, party_name: 'Ana', party_nif: 'X' }));
      for (const s of starts(2026)) { const b = D.baseline(days, 'billed', s, '2040-01-01'); daily.push(D.progress({ start_date: s, metric: 'billed', baseline_monthly: b.monthly, expected_monthly: 0, params: {}, baseline_from: b.from, baseline_to: b.to }, days, [], '2040-01-01').steps[2].change); }
      check('S22 acerte: facturando lo mismo cada día, a los tres meses sale menos de un 4 % y sin sesgo', () => Math.max(...daily.map(Math.abs)) < 18000 * 0.04 && Math.abs(daily.reduce((a, b) => a + b, 0) / daily.length) < 20);
    }

    /* ── 5. Sin datos ── */
    {
      const a = account(); add(a, e('2026-08-31', 500, { type: 'expense' }), e('2026-05-31', 5000), e('2026-09-01', 5000));
      const no = make(a, { kind: 'price_change', pct: 5 }), sp = pre(a, { kind: 'recurring_expense', amount: 50 }), l = D.list({ license: a.license, now: T0 }).body;
      check('S22 acerte: sin facturas en los 3 meses de antes no se puede comparar, y se sabe antes de rellenar', () => no.status === 409 && no.body.error === 'not_enough_data' && no.body.metric === 'billed' && sp.status === 200 && l.ready.billed === false && l.ready.spent === true && l.clients.length === 0);
      const b = account(); before(b); const d = make(b, { kind: 'price_change', pct: 5 }), end = see(b, d, END);
      check('S22 acerte: sin facturas desde el cambio lo dice, nunca «−100 %»', () => end.status === 'done' && end.steps.every(s => s.reached && s.no_data && s.change === null) && end.verdict === null && end.hints.length === 0);
      const c = account(); before(c); const z = make(c, { kind: 'one_off_expense', amount: 300, expected_monthly: 0 }); add(c, e('2026-09-05', 18500));
      const ze = see(c, z, END);
      check('S22 acerte: si no esperabas cambio, solo dice cuánto cambió', () => ze.steps[2].expected === 0 && ze.steps[2].change === 500 && ze.verdict === null);
    }

    /* ── 6. Pistas ── */
    {
      const LUIS = { party_name: 'Luis SL', party_nif: 'A58818501' }, NEW = { party_name: 'Nuevo SL', party_nif: 'B99887766' };
      const hints = (setup, o = {}) => { const a = account(); before(a, 8500); setup(a); const d = make(a, { kind: 'price_change', pct: 5, ...o }); return see(a, d, END); };
      const now = (a, base = 8500) => add(a, e('2026-09-05', base), e('2026-10-05', base), e('2026-11-05', base));
      let h = hints(a => { before(a, 1500, LUIS); now(a); });
      check('S22 acerte: pista «ha dejado de facturarse» con un cliente del 15 %', () => codes(h) === 'client_stopped' && h.hints[0].name === 'Luis SL' && h.hints[0].monthly === 1500);
      h = hints(a => { before(a, 1400, LUIS); now(a); }); const h2 = hints(a => { before(a, 1500, LUIS); now(a); add(a, e('2026-11-20', 10, LUIS)); });
      check('S22 acerte: ni por debajo del 15 %, ni si tiene alguna factura', () => codes(h) === '' && codes(h2) === '');
      h = hints(a => { before(a, 1500, { party_name: 'Luis SL', party_nif: '' }); now(a); add(a, e('2026-09-20', 10, LUIS)); });
      check('S22 acerte: el mismo cliente con y sin NIF es uno solo', () => codes(h) === '');
      h = hints(a => { now(a); add(a, e('2026-10-10', 4500, NEW)); });
      check('S22 acerte: pista «cliente nuevo» desde el 15 % de lo facturado', () => codes(h) === 'client_new' && h.hints[0].pct === 15 && h.hints[0].total === 4500);
      h = hints(a => { now(a); add(a, e('2026-10-10', 4400, NEW)); }); const h3 = hints(a => { now(a); add(a, e('2026-10-10', 9000, NEW), e('2025-01-10', 5, NEW)); });
      check('S22 acerte: ni por debajo, ni si ya fue cliente', () => codes(h) === '' && codes(h3) === '');
      const last = (a, x) => add(a, e('2025-06-10', 1000), e('2025-07-10', 1000), e('2025-08-10', 1000), e('2025-09-10', x));
      h = hints(a => { now(a); last(a, 3300); }); const h4 = hints(a => { now(a); last(a, 2700); }), h5 = hints(a => { now(a); last(a, 3270); add(a, e('2025-12-01', 1000)); });
      check('S22 acerte: pista de temporada si el año pasado cambió un 10 % o más, hacia arriba o hacia abajo', () => codes(h) === 'season' && h.hints[0].pct === 10 && codes(h4) === 'season' && h4.hints[0].pct === -10 && codes(h5) === '');
      const a = account(); before(a); now(a, 6000);
      const d1 = make(a, { kind: 'price_change', pct: 5, label: 'Uno' }), d2 = make(a, { kind: 'price_change', pct: 5, label: 'Dos', start_date: '2026-11-30' });
      check('S22 acerte: pista de otra decisión que se solapa, solo cuando ya se solapa', () => codes(see(a, d1, '2026-11-01')) === '' && see(a, d1, END).hints.some(x => x.code === 'other_decision' && x.label === 'Dos') && codes(see(a, d2, '2026-12-05')) === '');
      const b = account(); before(b); now(b, 6000); const e1 = make(b, { kind: 'price_change', pct: 5, label: 'Uno' }); const e3 = make(b, { kind: 'price_change', pct: 5, label: 'Tres', start_date: END }, at('2026-09-20')); // a más de 90 días del 1 de septiembre no se puede apuntar
      add(b, e('2026-12-10', 6000));
      check('S22 acerte: una que empieza al acabar la otra no se solapa', () => e3.status === 201 && codes(see(b, e1, END)) === '' && codes(see(b, e3, '2027-03-01')) === '' && see(b, e3, '2027-03-01').steps[2].change !== null);
      const c = account(); before(c); now(c, 6000); const e2 = make(c, { kind: 'price_change', pct: 5 }); for (let i = 0; i < 5; i++) make(c, { kind: 'price_change', pct: 5 });
      check('S22 acerte: como mucho nombra 3 que se solapan', () => see(c, e2, END).hints.length === 3);
    }

    /* ── 7. Tu puntería ── */
    {
      const done = (change, expected = 900) => ({ status: 'done', result: { verdict: D.verdictOf(change, expected), steps: [{}, {}, { change, expected }] } }), acc = (...l) => D.accuracy(l.map(x => done(...[].concat(x))));
      check('S22 acerte: con 2 terminadas no dice nada', () => acc(900, 900) === null && D.accuracy([done(900), done(900), done(5, 0), { status: 'tracking' }]) === null);
      check('S22 acerte: con 3, cuántas y hacia dónde te equivocas', () => { const r = acc(900, 600, 600); return r.total === 3 && r.hits === 1 && r.bias.code === 'over' && r.bias.pct === 50; });
      check('S22 acerte: con 5 y con 4, la mediana', () => { const r = acc(900, 900, 1200, 1800, 1800), q = acc(900, 900, [-720, -900], 720); return r.hits === 2 && r.bias.code === 'under' && r.bias.pct === 25 && q.total === 4 && q.hits === 4 && q.bias.pct === 11; });
      check('S22 acerte: más del doble, y si pasa lo contrario no inventa un porcentaje', () => acc(90, 90, 90).bias.code === 'over_double' && acc(-90, -90, -90).bias === null && acc(900, 900, 900).bias === null);
    }

    /* ── 8. El email ── */
    {
      const a = account(); before(a); const d = make(a, { kind: 'price_change', pct: 5, label: 'Subir <b>precios</b>' });
      check('S22 acerte: al apuntar una se enciende el motor', () => AutoDB.isOn(a.id, 'decision_result'));
      add(a, e('2026-09-15', 18640)); mails.length = 0;
      await run(a, at('2026-11-30'));
      const early = mails.length; await run(a, at(END, 5));
      check('S22 acerte: ni el día antes ni de madrugada sale el email', () => early === 0 && mails.length === 0);
      see(a, d, at(END, 6)); // el dueño mira la página antes de que salga el email
      broken = true; await run(a, at(END)); broken = false;
      check('S22 acerte: si el envío falla, sigue pendiente y encendido', () => mails.length === 0 && AutoDB.isOn(a.id, 'decision_result') && DB.toNotify(a.id, at(END)).length === 1);
      await run(a, new Date(at(END).getTime() + 5 * 60000));
      check('S22 acerte: a los tres meses sale un email al dueño, con el resultado y sin HTML del nombre', () => mails.length === 1 && [].concat(mails[0].to)[0] === a.license.email && /Han sido 640/.test(mails[0].html) && mails[0].html.includes('/app/finanzas/prevision/decisiones') && !mails[0].html.includes('<b>precios'));
      for (const m of [10, 15, 3000]) if (AutoDB.isOn(a.id, 'decision_result')) await run(a, new Date(at(END).getTime() + m * 60000));
      check('S22 acerte: una sola vez, y el motor se apaga solo', () => mails.length === 1 && !AutoDB.isOn(a.id, 'decision_result'));
      getDB().prepare('DELETE FROM automation_runs WHERE license_id = ?').run(a.id);
      check('S22 acerte: cuando se limpia el historial antiguo no vuelve a salir', () => DB.toNotify(a.id, at(addDays(END, 40))).length === 0);
      const b = account(); before(b); make(b, { kind: 'price_change', pct: 5, label: 'Uno' }); make(b, { kind: 'price_change', pct: 1, label: 'Dos' }); mails.length = 0;
      await run(b, at(END));
      check('S22 acerte: si acaban dos a la vez, un solo email con las dos', () => mails.length === 1 && /Uno: /.test(mails[0].html) && /Dos: /.test(mails[0].html) && /2 cambios/.test(mails[0].subject));
      const c = account(); before(c); const x = make(c, { kind: 'price_change', pct: 5 }); D.remove({ license: c.license, id: x.body.id });
      check('S22 acerte: al borrar la única, el motor se apaga', () => !AutoDB.isOn(c.id, 'decision_result'));
      check('S22 acerte: el email existe en los 6 idiomas, con y sin datos', () => ['es', 'en', 'fr', 'de', 'it', 'pl'].every(lang => { const m = [[900, 640, false], [-900, -5, false], [0, 0, false], [900, null, true]].map(([expected, change, no_data]) => buildNoticeEmail({ lang, kind: 'decision_result', items: [{ party: 'X', expected, change, no_data, metric: 'billed' }] })); return new Set(m.map(y => y.html)).size === 4 && m.every(y => !/\b(undefined|NaN|null)\b/.test(y.html + y.subject)); }));
    }

    /* ── 9. Rutas, tipos raros, otra cuenta, exportar y borrar ── */
    {
      const a = account(), other = account(), today = todayMadrid(), m = (k) => { const x = new Date(`${today.slice(0, 7)}-10T00:00:00Z`); x.setUTCMonth(x.getUTCMonth() - k); return x.toISOString().slice(0, 10); };
      add(a, e(m(1), 6000), e(m(2), 6000), e(m(3), 6000));
      const ok = { kind: 'price_change', pct: 5, label: 'Subir precios' }, field = async (b) => { const r = await api(a, 'POST', '', { ...ok, ...b }); return `${r.status}:${r.data.field}`; };
      const got = [];
      for (const b of [{ kind: 'x' }, { kind: '__proto__' }, { kind: ['hire'] }, { pct: '5' }, { pct: 0 }, { pct: 201 }, { pct: null }, { kind: 'hire' }, { kind: 'hire', amount: -1 }, { kind: 'lose_client' }, { kind: 'lose_client', client: { a: 1 } }, { kind: 'lose_client', client: 'Nadie' }, { start_date: 5 }, { start_date: '2026-02-30' }, { start_date: null }, { expected_monthly: '3' }, { expected_monthly: 1e9 }, { label: '' }, { label: 7 }, { label: 'x'.repeat(81) }]) got.push(await field(b));
      check('S22 acerte: tipos raros → 400 con su campo', () => got.join() === ['kind', 'kind', 'kind', 'pct', 'pct', 'pct', 'pct', 'amount', 'amount', 'client', 'client', 'client', 'start_date', 'start_date', 'start_date', 'expected_monthly', 'expected_monthly', 'label', 'label', 'label'].map(f => `400:${f}`).join(), got.join());
      const weird = [await api(a, 'POST', '', [1]), await api(a, 'POST', '/preview', []), await call('GET', '/api/decisions', {})];
      check('S22 acerte: cuerpo que no es un objeto → 400; sin sesión → 401', () => weird.map(r => r.status).join() === '400,400,401');
      const d = (await api(a, 'POST', '', ok)).data, p = (b, id = d.id, who = a) => api(who, 'PATCH', `/${id}`, b);
      const ed = await p({ label: 'Otro nombre', expected_monthly: 250 }), badEd = [await p({ label: 3 }), await p({ expected_monthly: 'x' }), await p({ kind: 'hire', start_date: '2020-01-01' })];
      check('S22 acerte: se cambian el nombre y lo que esperas, y nada más', () => ed.status === 200 && ed.data.label === 'Otro nombre' && ed.data.expected_monthly === 250 && badEd.map(r => r.status).join() === '400,400,200' && badEd[2].data.kind === 'price_change' && badEd[2].data.start_date === today);
      const out = [await p({ label: 'Y' }, d.id, other), await api(other, 'DELETE', `/${d.id}`), await p({ label: 'Y' }, 999999), await p({ label: 'Y' }, 'abc'), await api(a, 'DELETE', '/1e3')];
      check('S22 acerte: la de otra cuenta responde igual que una que no existe', () => out.every(r => r.status === 404 && JSON.stringify(r.data) === '{"error":"not_found"}') && DB.get(a.id, d.id).label === 'Otro nombre');
      const o = await api(other, 'GET');
      check('S22 acerte: otra cuenta no ve ni las decisiones ni los clientes', () => o.data.decisions.length === 0 && o.data.clients.length === 0);
      const late = D.update({ license: a.license, id: d.id, body: { expected_monthly: 1 }, now: at(addDays(today, 93)) });
      check('S22 acerte: una terminada ya no se cambia', () => late.status === 409 && late.body.error === 'finished' && DB.get(a.id, d.id).expected_monthly === 250);
      for (let i = DB.countTracking(a.id); i < 50; i++) D.create({ license: a.license, body: ok });
      const over = await api(a, 'POST', '', ok);
      check('S22 acerte: 50 en marcha como mucho', () => DB.countTracking(a.id) === 50 && over.status === 409 && over.data.error === 'too_many');
      const exp = (await call('GET', '/api/me/export', { headers: { Authorization: `Bearer ${a.tok}` } })).data, exp2 = (await call('GET', '/api/me/export', { headers: { Authorization: `Bearer ${other.tok}` } })).data;
      check('S22 acerte: van en «descargar mis datos», solo las propias', () => exp.decisions.length === 51 && exp.decisions.some(x => x.label === 'Otro nombre' && x.baseline_monthly === 6000 && x.result) && exp2.decisions.length === 0);
      const del = await api(a, 'DELETE', `/${d.id}`);
      check('S22 acerte: se borra', () => del.status === 200 && DB.get(a.id, d.id) === null);
      getDB().prepare('DELETE FROM licenses WHERE id = ?').run(a.id);
      check('S22 acerte: borrar la cuenta lo borra todo', () => getDB().prepare('SELECT COUNT(*) n FROM decisions WHERE license_id = ?').get(a.id).n === 0);
    }
  } finally {
    global.fetch = saved.fetch;
    if (saved.key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = saved.key;
  }
};
