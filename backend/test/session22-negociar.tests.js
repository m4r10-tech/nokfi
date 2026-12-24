/**
 * test/session22-negociar.tests.js — S22: presupuestos que se aceptan y se negocian con un enlace.
 * Primero, que sin enlace todo sigue igual. Después las normas (al azar), el cliente, la señal,
 * los particulares, las propuestas y los emails que se reintentan.
 */
'use strict';

module.exports = async function session22NegociarTests({ call, check, getDB }) {
  const crypto = require('crypto');
  const db = require('../db/database');
  const D = require('../db/invoicing'), P = require('../db/billing-plans'), Q = require('../db/quote-deals'), AutoDB = require('../db/automations'), F = require('../db/finance'), A = require('../db/agents');
  const N = require('../services/invoicing/negotiate'), M = require('../services/invoicing/model'), Deals = require('../services/invoicing/deals'), S = require('../services/invoicing'), X = require('../services/invoicing/dealTexts');
  const Auto = require('../services/automations'), Sec = require('../services/agents/secret'), Mails = require('../utils/dealEmails'), { ACTIONS, DEAL, buildApprovalEmail } = require('../utils/ownerEmails');
  const { buildInvoiceEmail } = require('../utils/mailer');
  const { r2, addDays } = M;
  const today = M.todayMadrid(), noon = (iso) => new Date(`${iso}T10:00:00Z`), NOW = noon(today);
  const LANGS = ['es', 'en', 'fr', 'de', 'it', 'pl'], IBAN = 'ES9121000418450200051332', NIF = 'A58818501';
  let n = 0;
  const ISSUER = { legal_name: 'Taller García SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid', province: 'Madrid', iban: IBAN, phone: '910000000', payment_terms_days: 15 };
  const account = (o = {}) => {
    n++;
    const id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'mini', 'active', 'x')").run(`S22N-BBBB-CCCC-${1000 + n}`, `s22n-${n}@example.com`).lastInsertRowid);
    db.upsertCompanyProfile(id, { company_name: 'Taller', lang: 'es' });
    const r = D.saveBillingProfile(id, { ...ISSUER, ...o }); if (r.error) throw new Error(JSON.stringify(r));
    return { id, license: db.getLicenseById(id), tok: db.createSession(id, crypto.randomBytes(8).toString('hex')).token };
  };
  const api = (a, method, path, body) => call(method, `/api/invoicing${path}`, { body, headers: { Authorization: `Bearer ${a.tok}` } });
  const pub = (action, body) => call('POST', `/api/deals/${action}`, { body });
  const CUSTOMER = { name: 'Reformas Ana SL', tax_id: NIF, email: 'ana@cliente.es', address: 'Calle Dos 2', postal_code: '28002', city: 'Madrid' };
  const line = (unit_price, o = {}) => ({ description: 'Pintar el local', quantity: 1, unit_price, discount_pct: 0, vat_rate: 21, ...o });
  const quote = async (a, o = {}) => { const r = await api(a, 'POST', '/quotes', { customer: CUSTOMER, lines: [line(1000)], ...o }); if (r.status !== 201) throw new Error(JSON.stringify(r.data)); return r.data; };
  const STEPS = [{ off: 5, deposit: 30, days: 5 }, { off: 10, deposit: 50, days: 3 }, { off: 15, deposit: 100, days: 0 }];
  const RULES = { customer_type: 'business', deposit: null, negotiate: true, min_base: 850, steps: STEPS };
  const SERVICE = { kind: 'service', by_date: addDays(today, 20), right: 'yes' }, PRODUCT = { kind: 'product', by_date: addDays(today, 20), right: 'yes', return_cost: 'buyer' };
  const setup = async (a, settings = { customer_type: 'business' }, o = {}) => {
    const q = await quote(a, o), r = await api(a, 'POST', `/quotes/${q.id}/deal`, settings);
    if (r.status !== 201) throw new Error(JSON.stringify(r.data));
    const l = await api(a, 'POST', `/quotes/${q.id}/deal/link`);
    return { q, token: l.data.token, url: l.data.url, deal: Q.latest(a.id, q.id) };
  };
  const WHO = { name: 'Ana Pérez', email: 'ana@cliente.es' };
  const accept = (token, total, o = {}) => pub('accept', { token, option: 0, total, ...WHO, ...o });
  const dealOf = async (a, q) => (await api(a, 'GET', `/quotes/${q.id}/deal`)).data.deal;
  const invoices = (a) => D.listInvoices(a.id).map(i => D.getInvoice(a.id, i.id));

  const saved = { fetch: global.fetch, key: process.env.RESEND_API_KEY }, mails = [];
  let broken = false;
  process.env.RESEND_API_KEY = 're_test';
  global.fetch = async (u, o) => { if (!/api\.resend\.com/.test(String(u))) return saved.fetch(u, o); if (broken) return { ok: false, status: 500, text: async () => 'x' }; mails.push(JSON.parse(o.body)); return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; };
  const to = (m) => [].concat(m.to)[0];
  try {
    /* ── 1. Sin enlace, todo sigue igual ── */
    {
      const a = account(), q = await quote(a), p = `/quotes/${q.id}`;
      const g = await api(a, 'GET', `${p}/deal`);
      const e = await api(a, 'PUT', p, { customer_id: q.customer_id, lines: [line(200)] }), st = await api(a, 'POST', `${p}/status`, { status: 'accepted' }), back = await api(a, 'POST', `${p}/status`, { status: 'open' });
      mails.length = 0;
      const sent = await api(a, 'POST', `${p}/send`, {}), inv = await api(a, 'POST', `${p}/invoice`), q2 = await quote(a), del = await api(a, 'DELETE', `/quotes/${q2.id}`);
      check('S22 negociar: sin enlace, un presupuesto se cambia, se marca, se envía, se factura y se borra como antes', () => g.status === 200 && g.data.deal === null && [e, st, back, sent].every(r => r.status === 200) && inv.status === 201 && inv.data.total === 242 && inv.data.lines.length === 1 && del.status === 200);
      const doc = { kind: 'P', lang: 'es', number: 'P1', issue_date: today, due_date: today, total: 1, issuer: { name: 'X' }, customer: { name: 'Y' } };
      check('S22 negociar: sin enlace, el email del presupuesto no cambia ni una letra', () => mails.length === 1 && !/presupuesto#|También puedes/.test(mails[0].html) && buildInvoiceEmail({ invoice: doc }).html === buildInvoiceEmail({ invoice: doc, link: undefined }).html && buildInvoiceEmail({ invoice: doc, link: { text: 'T', label: 'L', url: 'https://u' } }).html.replace(/\n {6}<p[^>]*>T<\/p>\n {6}<p style="margin:0 0 22px;">.*?<\/a><\/p>/, '') === buildInvoiceEmail({ invoice: doc }).html);
      check('S22 negociar: sin enlace no hay acuerdos, ni motor encendido, ni emails', () => ['quote_deals', 'quote_deal_links', 'quote_deal_events', 'quote_deal_mails'].every(t => getDB().prepare(`SELECT COUNT(*) n FROM ${t} WHERE license_id = ?`).get(a.id).n === 0) && !AutoDB.isOn(a.id, 'quote_deal'));
    }

    /* ── 2. Las normas, con miles de casos al azar ── */
    {
      let seed = 20261223;
      const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
      const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = (l) => l[int(0, l.length - 1)];
      const ctx = { issuer: D.issuerFromProfile(ISSUER), customer: M.normalizeParty(CUSTOMER), issuerIban: IBAN, defaultLang: 'es' };
      ctx.issuer = { ...ctx.issuer, name: 'Taller García SL' };
      const bad = {}; let cases = 0, offers = 0, maxes = 0, sums = 0;
      const flag = (k, x) => { (bad[k] ||= []).push(x); };
      while (cases < 20000) {
        const surcharge = rnd() < 0.15, lines = Array.from({ length: int(1, 5) }, () => line(r2(rnd() * 900 + 0.5), { quantity: pick([1, 1, 2, 3, 0.5, 7.25]), discount_pct: rnd() < 0.3 ? r2(rnd() * 40) : 0, vat_rate: pick([21, 21, 10, 4, 0]) }));
        const doc = { body: { lines, irpf_rate: pick([0, 0, 15, 7]), equivalence_surcharge: surcharge, exemption: lines.some(l => l.vat_rate === 0) ? 'E1' : undefined, payment_method: 'transfer' }, ctx };
        const full = N.option(doc, {});
        if (!full) { flag('nodoc', doc.body); break; }
        const normal = rnd() < 0.3 ? int(1, 20) : 0, steps = []; let off = 0, dep = normal;
        for (let i = int(1, 3); i > 0; i--) { off = r2(off + rnd() * 12 + 0.01); dep = Math.min(100, dep + int(1, 35)); steps.push({ off, deposit: dep, days: int(0, 15) }); }
        const rules = { min_base: r2(full.base * (1 - rnd() * 0.35)), steps }, st = { shown: [], answers: [], rounds: 0, exhausted: false };
        for (let k = 0; k < 6; k++) {
          cases++;
          const ask = k === 4 && st.answers.length ? st.answers[0].ask : r2(full.total * (0.4 + rnd() * 0.62));
          const before = JSON.stringify(st.shown), r = N.respond(doc, rules, st, ask);
          if (r.error) { if (r.error === 'closed' && st.rounds < 3 && !st.exhausted) flag('cerrado antes de tiempo', ask); if (r.error === 'total' && ask > 1 && ask < full.total - 0.05 && N.offFor(doc, ask, 99) > 0.01) flag('rechaza una cifra buena', { ask, full: full.total }); continue; }
          if (r.repeat) { if (JSON.stringify(st.shown) !== before) flag('repetir cambia', ask); continue; }
          st.rounds++;
          if (r.max) { maxes++; st.exhausted = true; st.answers.push({ ask, n: null }); continue; }
          offers++;
          const o = N.option(doc, r.offer), step = steps.find(s => s.deposit === r.offer.deposit && s.days === r.offer.days);
          if (!o) { flag('oferta imposible', r.offer); continue; }
          if (o.base < rules.min_base) flag('1 mínimo', { base: o.base, min: rules.min_base });
          if (!(r.offer.deposit > normal) || !step || r.offer.off > step.off) flag('2 rebaja sin su señal', r.offer);
          if (o.total < ask && r.offer.off !== step.off) flag('3 más de lo pedido', { ask, total: o.total });
          if (o.total < ask && !steps.some(s => s.off >= r.offer.off)) flag('3b', ask);
          st.answers.push({ ask, n: st.shown.push(r.offer) });
          if (st.rounds > 3) flag('5 más de tres', st.rounds);
          // El total que ve es el que saldrá en la factura, y señal + resto = total.
          const inv = M.buildInvoice({ ...doc.body, lines: o.lines }, ctx);
          if (inv.error || inv.invoice.total !== o.total) flag('total distinto en la factura', o.total);
          sums = Math.max(sums, Math.abs(r2(o.deposit.amount + o.rest - o.total)));
          if (Math.abs(r2(o.deposit.amount + o.rest - o.total)) > 0.02) flag('señal + resto', { t: o.total, d: o.deposit.amount, r: o.rest });
        }
        if (st.shown.length > 3) flag('6', st.shown.length);
      }
      if (Object.keys(bad).length) console.log(JSON.stringify(Object.fromEntries(Object.entries(bad).map(([k, v]) => [k, [v.length, v[0]]]))));
      check(`S22 negociar: ${cases} peticiones al azar cumplen las normas (${offers} ofertas, ${maxes} «no hay más»)`, () => cases >= 20000 && offers > 3000 && maxes > 100 && Object.keys(bad).length === 0);
      check('S22 negociar: la señal más el resto suman el total, con 2 céntimos de margen como mucho', () => sums <= 0.02);
      const doc = { body: { lines: [line(1000)], irpf_rate: 0, payment_method: 'transfer' }, ctx }, rules = { min_base: 850, steps: STEPS };
      const runWith = (list, ...asks) => { const st = { shown: [], answers: [], rounds: 0, exhausted: false }; return asks.map(x => { const r = N.respond(doc, { ...rules, steps: list }, st, x); if (!r.error && !r.repeat) { st.rounds++; if (r.max) st.exhausted = true; st.answers.push({ ask: x, n: r.offer ? st.shown.push(r.offer) : null }); } return r.error || (r.repeat ? `=${r.n}` : r.max ? 'max' : `${r.offer.off}/${r.offer.deposit}`); }).join(' '); }, run = (...asks) => runWith(STEPS, ...asks);
      check('S22 negociar: pide lo justo y se le da lo justo; pide de más y sale el cambio siguiente', () => run(1180) === '2.47/30' && run(1000, 900, 800, 700) === '5/30 10/50 15/100 closed');
      // Pide 1.150 € y le sale a 1.150,11 €. Si luego pide 1.000 €, contestar 1.149,50 € (61 céntimos menos) no es una respuesta.
      check('S22 negociar: si ya ha visto casi el mismo precio, sale el cambio de después', () => run(1150, 1000, 900, 800) === '4.95/30 10/50 15/100 closed' && run(1155, 1000) === '4.54/30 10/50');
      check('S22 negociar: si la mejora se nota, si no hay otro cambio o si los dos los puso el dueño, no se salta nada', () => run(1160, 1000) === '4.13/30 5/30' && runWith([STEPS[0]], 1150, 1000, 900) === '4.95/30 5/30 max' && runWith([{ off: 9.5, deposit: 30, days: 5 }, STEPS[1], STEPS[2]], 1000, 900) === '9.5/30 10/50');
      check('S22 negociar: la respuesta a una cifra demasiado baja no depende de la cifra (no se puede sondear el mínimo)', () => run(1) === run(500) && run(500) === run(1028));
      check('S22 negociar: repetir la misma cifra no gasta y nunca se quita lo ya enseñado', () => run(1000, 1000, 1000, 900) === '5/30 =1 =1 10/50');
      check('S22 negociar: con un mínimo más alto que los cambios, nunca se ofrece por debajo', () => { const st = { shown: [], answers: [], rounds: 0, exhausted: false }; return N.respond(doc, { min_base: 960, steps: STEPS }, st, 900).max === true; });
      check('S22 negociar: un total igual, mayor, cero o raro no es una rebaja', () => [1210, 2000, 0, -5, NaN, '900'].every(x => N.respond(doc, rules, { shown: [], answers: [], rounds: 0, exhausted: false }, x).error === 'total'));
    }

    /* ── 3. Lo que rellena el dueño ── */
    {
      const a = account(), b = account(), q = await quote(a), p = `/quotes/${q.id}/deal`;
      const wrong = [[{}, 'customer_type'], [{ customer_type: 'x' }, 'customer_type'], [{ customer_type: ['business'] }, 'customer_type'], [{ customer_type: 'business', deposit: 5 }, 'deposit'], [{ customer_type: 'business', deposit: { pct: 0, days: 1 } }, 'deposit'], [{ customer_type: 'business', deposit: { pct: 50, days: '3' } }, 'deposit'],
        [{ customer_type: 'business', negotiate: 'si' }, 'negotiate'], [{ ...RULES, min_base: '850' }, 'min_base'], [{ ...RULES, min_base: 1001 }, 'min_base'], [{ ...RULES, steps: [] }, 'steps'], [{ ...RULES, steps: 'x' }, 'steps'], [{ ...RULES, steps: [null] }, 'steps'],
        [{ ...RULES, steps: [{ off: 20, deposit: 50, days: 0 }] }, 'steps'], [{ ...RULES, deposit: { pct: 30, days: 1 } }, 'steps'], [{ ...RULES, steps: [STEPS[0], STEPS[0]] }, 'steps'],
        [{ customer_type: 'consumer' }, 'consumer.kind'], [{ customer_type: 'consumer', consumer: { ...SERVICE, by_date: '2020-01-01' } }, 'consumer.by_date'], [{ customer_type: 'consumer', consumer: { ...SERVICE, by_date: 5 } }, 'consumer.by_date'], [{ customer_type: 'consumer', consumer: { ...SERVICE, right: 'custom' } }, 'consumer.right'], [{ customer_type: 'consumer', consumer: { ...PRODUCT, right: 'urgent' } }, 'consumer.right'], [{ customer_type: 'consumer', consumer: { ...PRODUCT, return_cost: undefined } }, 'consumer.return_cost']];
      const got = []; for (const [body, field] of wrong) { const r = await api(a, 'POST', p, body); got.push(r.status === 400 && r.data.error === 'invalid_input' && r.data.field === field); }
      check('S22 negociar: cada dato mal del dueño → 400 con su campo, y no se crea nada', () => got.every(Boolean) && !Q.latest(a.id, q.id));
      const below = await api(a, 'POST', p, { ...RULES, min_base: 900 });
      check('S22 negociar: un cambio que baja del mínimo no se puede guardar, y dice cuál es', () => below.status === 400 && below.data.reason === 'below_min' && below.data.index === 2);
      const pv = await api(a, 'POST', `${p}/preview`, { ...RULES, min_base: 900 }), pvBad = await api(a, 'POST', `${p}/preview`, { deposit: 'x', steps: [null, { off: 'a' }] });
      check('S22 negociar: el dueño ve cuánto queda con cada cambio antes de guardar', () => pv.data.normal.total === 1210 && pv.data.steps.map(s => `${s.total}/${s.deposit}/${s.below_min}`).join() === '1149.5/344.85/false,1089/544.5/false,1028.5/1028.5/true' && pvBad.status === 200 && pvBad.data.steps.every(s => s === null));
      const strangers = []; for (const [m, x, body] of [['GET', ''], ['POST', '', RULES], ['DELETE', ''], ['POST', '/preview', RULES], ['POST', '/link'], ['POST', '/deposit', { date: today }], ['PUT', '/delivered', { date: today }]]) strangers.push((await api(b, m, `${p}${x}`, body)).status);
      check('S22 negociar: otra cuenta no ve ni toca nada (404)', () => strangers.every(s => s === 404));
      const noIban = account({ iban: '' }), q2 = await quote(noIban), nop = account({ phone: '' }), q3 = await quote(nop);
      const r1 = await api(noIban, 'POST', `/quotes/${q2.id}/deal`, { customer_type: 'business', deposit: { pct: 50, days: 3 } }), r2_ = await api(noIban, 'POST', `/quotes/${q2.id}/deal`, RULES), r3 = await api(noIban, 'POST', `/quotes/${q2.id}/deal`, { customer_type: 'business' });
      const r4 = await api(nop, 'POST', `/quotes/${q3.id}/deal`, { customer_type: 'consumer', consumer: SERVICE });
      check('S22 negociar: sin IBAN no hay señal (sí enlace sin señal); sin teléfono no hay particulares', () => r1.data.error === 'iban_required' && r2_.data.error === 'iban_required' && r3.status === 201 && r4.status === 409 && r4.data.error === 'phone_required');
      const none = await api(a, 'POST', `${p}/link`), ok = await api(a, 'POST', p, RULES), again = await api(a, 'POST', p, RULES), l1 = await api(a, 'POST', `${p}/link`), l2 = await api(a, 'POST', `${p}/link`);
      const raw = JSON.stringify(['quote_deals', 'quote_deal_links', 'quote_deal_events', 'audit_log'].map(t => { try { return getDB().prepare(`SELECT * FROM ${t}`).all(); } catch { return []; } }));
      check('S22 negociar: se crea una vez; cada enlace es distinto, va en el # y en la BD solo está su huella', () => none.status === 409 && ok.status === 201 && ok.data.deal.status === 'open' && again.data.error === 'deal_open' && /\/app\/presupuesto#[\w-]{43}$/.test(l1.data.url) && l1.data.token !== l2.data.token && !raw.includes(l1.data.token) && !raw.includes(l2.data.token));
      mails.length = 0;
      const s = await api(a, 'POST', `/quotes/${q.id}/send`, { link: true }), sb = await api(a, 'POST', `/quotes/${q.id}/send`, { link: 'si' }), s3 = await api(a, 'POST', `/quotes/${(await quote(a)).id}/send`, { link: true });
      const tk = /presupuesto#([\w-]{43})/.exec(mails[0]?.html || '')?.[1], v = await pub('view', { token: tk });
      check('S22 negociar: el email puede llevar el enlace y funciona; sin acuerdo abierto no se envía', () => s.status === 200 && sb.status === 400 && s3.data.error === 'no_deal' && mails.length === 1 && mails[0].attachments.length === 1 && v.status === 200);
    }

    /* ── 4. Lo que ve y pide el cliente ── */
    {
      const a = account(), { q, token } = await setup(a, { ...RULES, min_base: 851.23, steps: [{ off: 4.44, deposit: 31, days: 6 }, { off: 9.99, deposit: 52, days: 4 }, { off: 14.77, deposit: 97, days: 2 }] });
      const secrets = ['851.23', 'min_base', '4.44', '9.99', '14.77', '"steps"', 'license', '"id"', 'quote_id', 'rounds', 'exhausted', 'settings', 'snapshot'];
      const leak = (d, except = []) => { const t = JSON.stringify(d); return secrets.filter(x => !except.includes(x) && t.includes(x)); };
      const v = await pub('view', { token }), head = v.headers, l0 = leak(v.data);
      check('S22 negociar: el cliente ve quién se lo envía, los conceptos y el precio, y que puede pedir otro', () => v.status === 200 && v.data.company.name === 'Taller García SL' && v.data.options.length === 1 && v.data.options[0].total === 1210 && v.data.can_ask && !v.data.can_propose && v.data.lines.length === 1);
      const ev = (await dealOf(a, q)).events; await pub('view', { token });
      check('S22 negociar: el dueño ve que lo ha abierto, una sola vez', () => ev.length === 1 && ev[0].kind === 'viewed' && Q.listEvents(a.id, Q.latest(a.id, q.id).id).length === 1);
      const r1 = await pub('ask', { token, total: 900 }), l1 = leak(r1.data), r1b = await pub('ask', { token, total: 900 });
      const off1 = r1.data.view.options[1];
      check('S22 negociar: pide 900 € y le sale el primer cambio, con lo que ahorra y lo que adelanta', () => r1.data.result === 'offer' && r1.data.n === 1 && off1.total === N.option({ body: q.body, ctx: { issuer: D.issuerFromProfile(D.getBillingProfile(a.id)), customer: q.customer, issuerIban: IBAN } }, { off: 4.44 }).total && off1.saves === r2(1210 - off1.total) && off1.deposit.pct === 31 && off1.deposit.due === addDays(today, 6));
      check('S22 negociar: repetir la cifra contesta lo mismo sin gastar', () => r1b.data.n === 1 && Q.latest(a.id, q.id).state.rounds === 1);
      const three = await Promise.all([pub('ask', { token, total: 901 }), pub('ask', { token, total: 902 }), pub('ask', { token, total: 903 }), pub('ask', { token, total: 904 })]), end = await pub('view', { token });
      check('S22 negociar: con dos pestañas a la vez siguen siendo tres respuestas en total', () => three.filter(r => r.status === 200).length === 2 && three.filter(r => r.status === 409).length === 2 && Q.latest(a.id, q.id).state.rounds === 3 && end.data.options.length === 4 && !end.data.can_ask && end.data.can_propose);
      check('S22 negociar: el mínimo, los cambios sin enseñar, cuántos hay y los ids no salen nunca', () => !l0.length && !l1.length && !leak(end.data).length);
      const seen = (await dealOf(a, q)).events.filter(e => e.kind === 'ask');
      check('S22 negociar: el dueño ve lo que ha pedido y lo que se le ha ofrecido', () => seen.length === 3 && seen[0].data.ask === 900 && seen[0].data.total === off1.total && seen[0].data.pct === 31);
      const weird = []; for (const x of [undefined, null, '900', NaN, [], {}, true]) weird.push((await pub('ask', { token, total: x })).status);
      const toks = []; for (const x of [undefined, null, 5, [], {}, '', 'x', token.slice(0, 42), `${token}a`, crypto.randomBytes(32).toString('base64url')]) for (const act of ['view', 'ask', 'propose', 'accept', 'decline', 'withdraw', 'pdf']) toks.push(await pub(act, { token: x }));
      check('S22 negociar: importes raros → 400; enlaces malos → el mismo 404 en las siete acciones', () => weird.every(s => s === 400) && toks.every(r => r.status === 404 && JSON.stringify(r.data) === JSON.stringify(toks[0].data) && r.data.error === 'deal_link_invalid'));
      const wr = []; for (const o of [{ option: 'a' }, { option: -1 }, { option: 1.5 }, { total: '1210' }, { name: 5 }, { name: 'A' }, { email: 'x' }, { email: ['a@b.es'] }, { start_early: 'si' }]) wr.push((await accept(token, 1210, o)).status);
      check('S22 negociar: datos raros al aceptar → 400 y sigue abierto', () => wr.every(s => s === 400) && Q.latest(a.id, q.id).status === 'open');
      const pdf = await pub('pdf', { token }), lv = await pub('view', { token, lang: 'de' });
      check('S22 negociar: el PDF se descarga con el enlace y ver en otro idioma no cambia el guardado', () => pdf.status === 200 && lv.data.text.accept === X.T.de.accept && Q.latest(a.id, q.id).snapshot.lang === 'es');
      if (head?.get) check('S22 negociar: no se guarda en cachés ni en buscadores', () => head.get('cache-control') === 'no-store' && /noindex/.test(head.get('x-robots-tag')));
      // Caducado, anulado y de una cuenta dada de baja
      const late = Deals.view({ body: { token }, now: noon(addDays(today, 31)) }), last = Deals.view({ body: { token }, now: noon(addDays(today, 30)) });
      getDB().prepare("UPDATE licenses SET status = 'revoked' WHERE id = ?").run(a.id); const off = await pub('view', { token }); getDB().prepare("UPDATE licenses SET status = 'active' WHERE id = ?").run(a.id);
      await api(a, 'DELETE', `/quotes/${q.id}/deal`); const gone = await pub('view', { token });
      check('S22 negociar: vale hasta el último día; caducado, anulado o sin cuenta → el mismo 404', () => last.status === 200 && [late, { status: off.status, body: off.data }, { status: gone.status, body: gone.data }].every(r => r.status === 404 && JSON.stringify(r.body) === JSON.stringify(toks[0].data)));
    }

    /* ── 5. Aceptar ── */
    {
      const a = account(), { q, token } = await setup(a, RULES);
      await pub('ask', { token, total: 900 });
      const wrong = await accept(token, 1149), wrongN = await accept(token, 1149.5, { option: 7 });
      check('S22 negociar: si el total que veía no es el de ahora → 409 y le enseña cómo está', () => wrong.status === 409 && wrong.data.error === 'deal_changed' && wrong.data.view.options.length === 2 && wrongN.status === 409);
      mails.length = 0;
      const two = await Promise.all([accept(token, 1149.5, { option: 1 }), accept(token, 1210)]), deal = Q.latest(a.id, q.id), nq = P.getQuote(a.id, q.id);
      const ok = two.find(r => r.status === 200), no = two.find(r => r.status !== 200);
      check('S22 negociar: dos clics a la vez → una sola aceptación', () => ok && no?.status === 409 && no.data.error === 'deal_closed' && deal.status === 'accepted' && Q.listEvents(a.id, deal.id).filter(e => e.kind === 'accepted').length === 1);
      check('S22 negociar: el presupuesto queda aceptado con las líneas ya rebajadas y ese total', () => nq.status === 'accepted' && nq.total === deal.accepted.total && nq.body.lines[0].discount_pct === deal.accepted.option.off);
      const forged = { ...deal.accepted, total: 1 };
      check('S22 negociar: la aceptación queda firmada, con quién, cuándo y qué, y sin la IP', () => Sec.verify(deal.accepted, deal.signature) && !Sec.verify(forged, deal.signature) && deal.accepted.name === 'Ana Pérez' && deal.accepted.texts.button === 'Aceptar con obligación de pago' && deal.accepted.v === X.VERSION && !/"ip"|127\.0\.0\.1|::1/.test(JSON.stringify(getDB().prepare('SELECT * FROM quote_deals WHERE id = ?').get(deal.id))));
      const cm = mails.find(m => to(m) === 'ana@cliente.es'), om = mails.find(m => to(m) === a.license.email);
      check('S22 negociar: al momento, un email al cliente (con el PDF) y otro al dueño', () => mails.length === 2 && cm.attachments.length === 1 && /Has aceptado/.test(cm.subject) && /Ana Pérez/.test(om.subject) && !/undefined|NaN|\{\w+\}/.test(cm.html + om.html) && ok.data.view.accepted.sent);
      const locked = []; for (const [m, x, body] of [['PUT', '', { customer_id: q.customer_id, lines: [line(5)] }], ['DELETE', ''], ['POST', '/status', { status: 'open' }], ['POST', '/deal', RULES], ['DELETE', '/deal']]) { const r = await api(a, m, `/quotes/${q.id}${x}`, body); locked.push(`${r.status}${r.data.error}`); }
      check('S22 negociar: aceptado no se cambia, ni se borra, ni se reabre', () => locked.every(x => x === '409quote_accepted') && P.getQuote(a.id, q.id).total === nq.total);
      const inv = await api(a, 'POST', `/quotes/${q.id}/invoice`), after = await dealOf(a, q);
      check('S22 negociar: se factura entero si el dueño quiere, y la señal deja de esperarse', () => inv.status === 201 && inv.data.total === nq.total && (!after.deposit || after.deposit.state === 'closed') && !AutoDB.isOn(a.id, 'quote_deal'));

      // Con el enlace abierto, tocar el presupuesto lo anula
      const touched = []; for (const [m, x, body] of [['PUT', '', { customer: CUSTOMER, lines: [line(5)] }], ['DELETE', ''], ['POST', '/status', { status: 'rejected' }], ['POST', '/invoice']]) { const t = await setup(a); const r = await api(a, m, `/quotes/${t.q.id}${x}`, body); touched.push(r.status < 300 && (await pub('view', { token: t.token })).status === 404); }
      check('S22 negociar: cambiar, borrar, marcar o facturar un presupuesto anula su enlace abierto', () => touched.every(Boolean));
      const same = await setup(a); await api(a, 'POST', `/quotes/${same.q.id}/status`, { status: 'open' }); const sv = await pub('view', { token: same.token });
      check('S22 negociar: marcar lo que ya estaba no anula nada', () => sv.status === 200);
      const dec = await setup(a), d1 = await pub('decline', { token: dec.token }), d2 = await accept(dec.token, 1210), d3 = await pub('decline', { token: dec.token });
      check('S22 negociar: si dice que no, el presupuesto queda rechazado y ya no se acepta', () => d1.status === 200 && d1.data.view.status === 'declined' && d2.status === 409 && d3.status === 409 && P.getQuote(a.id, dec.q.id).status === 'rejected');
      const cc = await setup(a, { customer_type: 'business', deposit: { pct: 50, days: 1 } }); await accept(cc.token, 1210);
      await api(a, 'POST', `/quotes/${cc.q.id}/status`, { status: 'accepted' }); const still = Q.latest(a.id, cc.q.id).status;
      const cancel = await api(a, 'POST', `/quotes/${cc.q.id}/status`, { status: 'rejected' }), cInv = await api(a, 'POST', `/quotes/${cc.q.id}/invoice`), cRe = await api(a, 'POST', `/quotes/${cc.q.id}/status`, { status: 'open' });
      check('S22 negociar: si se echan atrás los dos, el dueño lo marca rechazado y se acaba', () => still === 'accepted' && cancel.status === 200 && Q.latest(a.id, cc.q.id).status === 'cancelled' && cInv.status === 409 && cRe.status === 409 && !AutoDB.isOn(a.id, 'quote_deal'));

      // Datos que faltan para la factura
      const anon = { name: 'Juan Bar', email: '' }, t = await setup(a, { customer_type: 'business' }, { customer: anon });
      const need = await pub('view', { token: t.token }), miss = await accept(t.token, 1210), badNif = await accept(t.token, 1210, { tax_id: '123', address: 'C/ A 1', postal_code: '28001', city: 'Madrid' });
      const good = await accept(t.token, 1210, { tax_id: NIF, address: 'C/ A 1', postal_code: '28001', city: 'Madrid', email: 'Juan@Bar.es' }), card = D.getCustomer(a.id, t.q.customer_id);
      check('S22 negociar: por encima de 400 € sin NIF, se le piden los datos, se comprueban y rellenan su ficha', () => need.data.options[0].needs_tax_id && miss.data.field === 'tax_id' && badNif.data.field === 'tax_id' && good.status === 200 && card.tax_id === NIF && card.address === 'C/ A 1' && card.email === 'juan@bar.es');
      const small = await setup(a, { customer_type: 'business' }, { customer: { name: 'Otro Bar', email: 'dueño-lo-puso@bar.es'.replace('ñ', 'n') }, lines: [line(100)] }), sm = await accept(small.token, 121, { email: 'otro@bar.es' });
      check('S22 negociar: hasta 400 € no hace falta NIF, y en la ficha solo se rellenan huecos', () => sm.status === 200 && D.getCustomer(a.id, small.q.customer_id).email === 'dueno-lo-puso@bar.es');
      const x = await setup(a, { customer_type: 'business' }); mails.length = 0; await accept(x.token, 1210, { name: '<img src=x onerror=1>Eva', email: 'eva@x.es' });
      check('S22 negociar: el HTML del nombre no llega vivo a ningún email', () => mails.length === 2 && mails.every(m => !/<img/.test(m.html)));
    }

    /* ── 6. La señal ── */
    {
      const cases = { 'IVA mezclado': [{ lines: [line(333.33), line(77.77, { vat_rate: 10, quantity: 3 }), line(12.5, { vat_rate: 4, discount_pct: 10 })] }, 40], retención: [{ lines: [line(1000.01)], irpf_rate: 15 }, 33], exento: [{ lines: [line(900, { vat_rate: 0 })], exemption: 'E1' }, 50], recargo: [{ lines: [line(456.78), line(99.99, { vat_rate: 10 })], equivalence_surcharge: true }, 37] };
      for (const [name, [o, pct]] of Object.entries(cases)) {
        const a = account(), { q, token } = await setup(a, { customer_type: 'business', deposit: { pct, days: 3 } }, o), v = (await pub('view', { token })).data.options[0];
        const ac = await accept(token, v.total), pend = await dealOf(a, q), r = await api(a, 'POST', `/quotes/${q.id}/deal/deposit`, { date: today }), dep = invoices(a)[0], fin = await api(a, 'POST', `/quotes/${q.id}/invoice`);
        check(`S22 negociar: señal con ${name}: lo que se pide es el total de su factura, y señal + final = total`, () => ac.status === 200 && ac.data.view.accepted.deposit.iban === IBAN && pend.deposit.state === 'pending' && r.status === 201 && dep.total === v.deposit.amount && dep.paid && fin.status === 201 && fin.data.total > 0 && Math.abs(r2(dep.total + fin.data.total - v.total)) <= 0.02 && fin.data.lines.some(l => l.amount < 0 && l.description.includes(dep.number)));
        check(`S22 negociar: señal con ${name}: antes de facturar, el dueño lee lo que dirá la factura final`, () => pend.deposit.left === null && r.data.deal.deposit.left === fin.data.total && r.data.deal.deposit.left < v.total);
        if (name === 'IVA mezclado') check('S22 negociar: se resta una línea por cada tipo de IVA', () => fin.data.lines.filter(l => l.amount < 0).map(l => l.vat_rate).sort((x, y) => x - y).join() === '4,10,21');
        if (name === 'retención') check('S22 negociar: la señal lleva la misma retención que el presupuesto', () => dep.irpf_rate === 15 && dep.irpf_amount > 0);
      }
      const a = account(), { q, token } = await setup(a, { customer_type: 'business', deposit: { pct: 50, days: 3 } });
      const before = await api(a, 'POST', `/quotes/${q.id}/deal/deposit`, { date: today }); await accept(token, 1210);
      const wrong = []; for (const x of [undefined, 5, 'ayer', '2026-02-31', addDays(today, 1), addDays(today, -1)]) wrong.push((await api(a, 'POST', `/quotes/${q.id}/deal/deposit`, { date: x })).data.field);
      const two = await Promise.all([1, 2].map(() => api(a, 'POST', `/quotes/${q.id}/deal/deposit`, { date: today }))), paidView = await pub('view', { token });
      check('S22 negociar: fecha mala, futura o anterior a aceptar → 400; sin aceptar → 409', () => before.status === 409 && wrong.every(f => f === 'date'));
      check('S22 negociar: dos clics en «Ha llegado» → una sola factura, cobrada y en el libro', () => two.map(r => r.status).sort().join() === '201,409' && invoices(a).length === 1 && invoices(a)[0].paid && F.allEntries(a.id).filter(e => e.paid).length === 1 && paidView.data.accepted.deposit.paid && !paidView.data.accepted.deposit.iban);
      const dep = invoices(a)[0]; await api(a, 'POST', `/invoices/${dep.id}/status`, { status: 'unpaid' });
      const can = await api(a, 'POST', `/invoices/${dep.id}/cancel`, { reason: 'Error en la señal' }), st = await dealOf(a, q), fin = await api(a, 'POST', `/quotes/${q.id}/invoice`);
      check('S22 negociar: si se anula la factura de la señal, la final no la resta', () => can.status === 200 && st.deposit.state === 'pending' && st.deposit.cancelled_number === dep.number && fin.data.total === 1210 && fin.data.lines.length === 1);
      const left = (await dealOf(a, q)).deposit.left;
      check('S22 negociar: con la factura de la señal anulada, tampoco se le dice que se resta', () => st.deposit.left === null && left === null);
      // Si el dueño factura el total sin esperar a la señal, a su cliente no se le pide una transferencia que sobra.
      const w = await setup(a, { customer_type: 'business', deposit: { pct: 50, days: 3 } }), asked = (await accept(w.token, 1210)).data.view.accepted.deposit; await api(a, 'POST', `/quotes/${w.q.id}/invoice`);
      const whole = await pub('view', { token: w.token }), voided = await pub('view', { token });
      check('S22 negociar: facturado entero sin esperar a la señal, la página del cliente deja de pedirla', () => asked.iban === IBAN && asked.amount === 605 && whole.data.status === 'accepted' && whole.data.accepted.deposit === null && whole.data.accepted.total === 1210);
      check('S22 negociar: con la factura de la señal anulada y el total ya facturado, tampoco', () => voided.data.accepted.deposit === null);
      const f = await setup(a, { customer_type: 'business', deposit: { pct: 100, days: 0 } }); await accept(f.token, 1210);
      const all = await api(a, 'POST', `/quotes/${f.q.id}/deal/deposit`, { date: today }), qf = P.getQuote(a.id, f.q.id), more = await api(a, 'POST', `/quotes/${f.q.id}/deal/deposit`, { date: today });
      check('S22 negociar: con el 100 % por adelantado, el presupuesto entero pasa a factura cobrada', () => all.status === 201 && all.data.invoice.total === 1210 && qf.status === 'invoiced' && D.getInvoice(a.id, qf.invoice_id).paid && more.data.error === 'deposit_done');
      const past = await setup(a, { customer_type: 'business', deposit: { pct: 50, days: 3 } }); await Deals.accept({ body: { token: past.token, option: 0, total: 1210, ...WHO }, now: NOW });
      getDB().prepare('UPDATE quote_deals SET accepted_at = ? WHERE id = ?').run(`${addDays(today, -4)} 10:00:00`, past.deal.id);
      const old = await api(a, 'POST', `/quotes/${past.q.id}/deal/deposit`, { date: addDays(today, -2) }), oi = D.getInvoice(a.id, old.data.invoice.id);
      check('S22 negociar: si llegó otro día, la factura es de hoy y lleva ese día como fecha de la operación', () => old.status === 201 && oi.issue_date === today && oi.operation_date === addDays(today, -2) && old.data.deal.deposit.paid_on === addDays(today, -2));
      // Todo o nada: si falta un dato, dice cuál y no queda nada a medias
      const h = await setup(a, { customer_type: 'business', deposit: { pct: 50, days: 3 } }); await accept(h.token, 1210); const count = invoices(a).length;
      getDB().prepare("UPDATE billing_profiles SET city = '' WHERE license_id = ?").run(a.id); const miss = await api(a, 'POST', `/quotes/${h.q.id}/deal/deposit`, { date: today }); getDB().prepare("UPDATE billing_profiles SET city = 'Madrid' WHERE license_id = ?").run(a.id);
      check('S22 negociar: si faltan datos para la factura, dice cuáles y no cambia nada', () => miss.status === 422 && miss.data.fields?.includes('city') && invoices(a).length === count && Q.latest(a.id, h.q.id).deposit.invoice_id === undefined);
    }

    /* ── 7. Particulares ── */
    {
      const PERSON = { name: 'Luis Gil', tax_id: '12345678Z', email: 'luis@casa.es', address: 'Calle 3', postal_code: '28003', city: 'Madrid' };
      const a = account(), s = await setup(a, { customer_type: 'consumer', consumer: SERVICE, deposit: { pct: 50, days: 2 } }, { customer: PERSON, lang: 'en' }), v = (await pub('view', { token: s.token })).data, all = JSON.stringify(v.info);
      check('S22 negociar: un particular lee antes quién es, qué paga, el plazo y su derecho, en su idioma y en español', () => v.consumer && v.start_early && ['Taller García SL', 'B12345674', '910000000', X.T.en.A.intro].every(x => all.includes(x)) && JSON.stringify(v.info_es).includes(X.T.es.A.intro) && JSON.stringify(v.info_es).includes(X.T.es.B.title));
      const right = (consumer, x = {}) => JSON.stringify(X.info('es', { company: ISSUER, consumer, negotiate: false, deposit: false, payment_method: 'transfer', contract_lang: 'es', lines: [line(1)], ...x }));
      check('S22 negociar: sin derecho a desistir dice por qué; con producto dice quién paga la devolución', () => /103\.c/.test(right({ ...PRODUCT, right: 'custom' })) && /103\.h/.test(right({ ...SERVICE, right: 'urgent' })) && right(PRODUCT).includes(X.T.es.A.buyer) && right({ ...PRODUCT, return_cost: 'seller' }).includes(X.T.es.A.seller) && right(SERVICE, { negotiate: true }).includes('con las normas de') && JSON.stringify(X.info('de', { company: ISSUER, consumer: SERVICE, payment_method: 'transfer', contract_lang: 'de', lines: [line(1)] })).includes('Zahlungsart: Überweisung.'));
      mails.length = 0;
      const ok = await accept(s.token, 1210, { name: 'Luis Gil', email: 'luis@casa.es', lang: 'en' }), deal = Q.latest(a.id, s.q.id), o = await dealOf(a, s.q), html = mails.find(m => to(m) === 'luis@casa.es').html;
      const until = Deals.nextWorkday(addDays(today, 14));
      check('S22 negociar: sin marcar la casilla, el dueño lee desde qué día puede empezar', () => ok.status === 200 && deal.accepted.start_early === false && o.withdrawal.open && o.withdrawal.until === until && o.withdrawal.start_from === addDays(until, 1));
      check('S22 negociar: la confirmación lleva las condiciones y el modelo de formulario, en su idioma y en español', () => [X.T.en.A.intro, X.T.es.A.intro, X.T.es.B.title].every(x => html.includes(x)) && deal.accepted.texts.info.en && deal.accepted.texts.info.es);
      const wv = ok.data.view.withdraw, lastDay = Deals.view({ body: { token: s.token }, now: noon(until) }).body.withdraw, nextDay = Deals.view({ body: { token: s.token }, now: noon(addDays(until, 1)) }).body.withdraw, lateW = await Deals.withdraw({ body: { token: s.token, ...WHO }, now: noon(addDays(until, 1)) });
      check('S22 negociar: el botón de desistir está desde el primer día hasta el último, y al siguiente no', () => wv.open && wv.until === until && lastDay.open && !nextDay.open && lateW.status === 409);
      check('S22 negociar: un plazo que acaba en sábado, domingo o festivo nacional pasa al primer día hábil', () => Deals.nextWorkday('2027-01-02') === '2027-01-04' && Deals.nextWorkday('2027-01-06') === '2027-01-07' && Deals.nextWorkday('2027-02-10') === '2027-02-10' && Deals.nextWorkday('2026-12-25') === '2026-12-28');
      const badW = (await pub('withdraw', { token: s.token, name: 'Luis', email: 'x' })).status; mails.length = 0;
      const two = await Promise.all([1, 2].map(() => pub('withdraw', { token: s.token, name: 'Luis Gil', email: 'luis@casa.es', lang: 'es' }))), w = Q.latest(a.id, s.q.id), ack = mails.find(m => to(m) === 'luis@casa.es'), own = mails.find(m => to(m) === a.license.email);
      check('S22 negociar: desiste una vez, sin motivos, y le llega un acuse con el contenido, la fecha y la hora', () => badW === 400 && two.map(r => r.status).sort().join() === '200,409' && w.status === 'withdrawn' && mails.length === 2 && ack.html.includes(s.q.number) && ack.html.includes('Desisto de este contrato') && /\d{1,2}:\d{2}/.test(ack.html));
      check('S22 negociar: al dueño se le dice qué devolver y hasta cuándo, y no se cobra ni factura nada solo', () => w.withdrawn.refund_by === addDays(today, 14) && /Devuélve/.test(own.html) && invoices(a).length === 0 && P.getQuote(a.id, s.q.id).status === 'rejected');
      const inv = await api(a, 'POST', `/quotes/${s.q.id}/invoice`), re = await api(a, 'POST', `/quotes/${s.q.id}/status`, { status: 'accepted' }), vw = await pub('view', { token: s.token });
      check('S22 negociar: desistido ya no se factura ni se reabre, y el cliente sigue viendo su acuse', () => inv.data.error === 'quote_withdrawn' && re.status === 409 && vw.data.status === 'withdrawn' && !!vw.data.withdrawn.at);
      const e = await setup(a, { customer_type: 'consumer', consumer: SERVICE }, { customer: PERSON }); await accept(e.token, 1210, { start_early: true }); const eo = await dealOf(a, e.q);
      check('S22 negociar: si pidió empezar ya, queda escrito y no hay que esperar', () => eo.accepted.start_early && !eo.withdrawal.start_from && Q.latest(a.id, e.q.id).accepted.texts.start_early === X.T.es.startEarly);
      const p = await setup(a, { customer_type: 'consumer', consumer: PRODUCT }, { customer: PERSON }); await accept(p.token, 1210, { start_early: true }); const far = Deals.view({ body: { token: p.token }, now: noon(addDays(today, 200)) }).body, bd = await api(a, 'PUT', `/quotes/${p.q.id}/deal/delivered`, { date: addDays(today, 1) }), dl = await api(a, 'PUT', `/quotes/${p.q.id}/deal/delivered`, { date: today }), nos = await api(a, 'PUT', `/quotes/${e.q.id}/deal/delivered`, { date: today });
      check('S22 negociar: un producto sin entregar se puede devolver siempre; desde la entrega, 14 días', () => !Q.latest(a.id, p.q.id).accepted.start_early && far.withdraw.open && far.withdraw.until === null && bd.status === 400 && dl.data.deal.withdrawal.until === until && nos.status === 409);
      const c = await setup(a, { customer_type: 'consumer', consumer: { ...PRODUCT, right: 'custom', return_cost: undefined } }, { customer: PERSON }), ca = await accept(c.token, 1210), cw = await pub('withdraw', { token: c.token, ...WHO }), biz = await setup(a), ba = await accept(biz.token, 1210), bw = await pub('withdraw', { token: biz.token, ...WHO });
      check('S22 negociar: a medida o empresa → sin botón de desistir y la petición se rechaza', () => ca.data.view.withdraw === null && cw.status === 409 && ba.data.view.withdraw === null && bw.status === 409);
      getDB().prepare("UPDATE licenses SET status = 'revoked' WHERE id = ?").run(a.id); const closed = await pub('withdraw', { token: e.token, ...WHO }); getDB().prepare("UPDATE licenses SET status = 'active' WHERE id = ?").run(a.id);
      check('S22 negociar: aunque la empresa deje Nokfi, su cliente puede desistir', () => closed.status === 200);
    }

    /* ── 8. Propuestas, emails que fallan y recordatorios ── */
    {
      const a = account(), one = { ...RULES, steps: [STEPS[0]] };
      const exhausted = async () => { const s = await setup(a, one); await pub('ask', { token: s.token, total: 900 }); const r = await pub('ask', { token: s.token, total: 800 }); return { ...s, r }; };
      const s = await exhausted(), prop = (token, total, o = {}) => pub('propose', { token, total, ...WHO, message: 'Pago al contado <b>hoy</b>', ...o });
      const early = await setup(a, one), er = await prop(early.token, 900);
      check('S22 negociar: cuando no puede bajar más lo dice y ofrece pasar la propuesta; antes no', () => s.r.data.result === 'max' && s.r.data.view.can_propose && !s.r.data.view.can_ask && er.status === 409);
      const w = []; for (const o of [{ total: 0 }, { total: 1210 }, { total: '900' }, { name: '' }, { email: 'x' }, { message: 5 }]) w.push((await prop(s.token, o.total ?? 900, o)).status);
      mails.length = 0;
      const p1 = await prop(s.token, 900), p1b = await prop(s.token, 850), list = (await call('GET', '/api/approvals', { headers: { Authorization: `Bearer ${a.tok}` } })).data.approvals, it = list.find(x => x.kind === 'deal');
      check('S22 negociar: datos raros en la propuesta → 400; una a la vez', () => w.every(x => x === 400) && p1.status === 201 && p1.data.view.proposal.status === 'pending' && p1b.status === 409);
      check('S22 negociar: al dueño le llega con lo que ofrece, su precio, el mensaje y si baja del mínimo', () => it.agent === 'Ana Pérez' && it.summary.offered >= 900 && it.summary.offered < 902 && it.summary.price === 1210 && it.summary.below_min && mails.length === 1 && /te propone otro precio/.test(mails[0].html) && /por debajo de tu mínimo/.test(mails[0].html) && !/<b>hoy/.test(mails[0].html));
      const { createApiKey } = require('../db/apikeys'), key = createApiKey(a.id, 'IA'), viaKey = await call('POST', `/api/approvals/deal/${it.id}`, { auth: key.key, body: { approve: true } }), otherAcc = await call('POST', `/api/approvals/deal/${it.id}`, { headers: { Authorization: `Bearer ${account().tok}` }, body: { approve: true } });
      check('S22 negociar: ni un agente con su clave ni otra cuenta pueden decidirla', () => viaKey.status >= 401 && otherAcc.status === 404 && Q.getProposal(a.id, it.id).status === 'pending');
      const link = /aprobar#([\w-]+)/.exec(mails[0].html)[1]; mails.length = 0;
      const lv = await call('POST', '/api/approvals/link/view', { body: { token: link } }), yes = await call('POST', '/api/approvals/link/decide', { body: { token: link, approve: true } }), twice = await call('POST', '/api/approvals/link/decide', { body: { token: link, approve: true } }), v = (await pub('view', { token: s.token })).data;
      check('S22 negociar: si dice que sí se añade como opción y se avisa al cliente, que aún tiene que aceptar', () => lv.data.kind === 'deal' && yes.status === 200 && twice.status === 404 && v.options.length === 3 && v.options[2].total === it.summary.offered && v.options[2].deposit === null && v.status === 'open' && mails.length === 1 && to(mails[0]) === 'ana@cliente.es');
      check('S22 negociar: el precio que el dueño ha aceptado llega marcado, y solo ese', () => v.options.map(o => o.agreed === true).join() === 'false,false,true' && !('agreed' in v.options[0]) && !('agreed' in s.r.data.view.options[1]));
      mails.length = 0;
      const p2 = await prop(s.token, 700), id2 = Q.listProposals(a.id, s.deal.id)[1].id, no = await call('POST', `/api/approvals/deal/${id2}`, { headers: { Authorization: `Bearer ${a.tok}` }, body: { approve: false } }), p3 = await prop(s.token, 650), ok = await accept(s.token, it.summary.offered, { option: 2 });
      check('S22 negociar: si dice que no, se le dice y sigue el precio de antes; dos propuestas como mucho', () => p2.status === 201 && no.status === 200 && p3.status === 409 && mails.some(m => /sigue|precio/.test(m.html)) && ok.status === 200);
      const g = await exhausted(); await prop(g.token, 900); const gid = Q.listProposals(a.id, g.deal.id)[0].id, exp = await Deals.approvals.decide(a.license, gid, true, { now: noon(addDays(today, 8)) });
      check('S22 negociar: una propuesta caduca a los 7 días', () => exp.status === 404 && Deals.approvals.pending(a.id, noon(addDays(today, 8))).length === 0);
      await accept(g.token, 1210); check('S22 negociar: al aceptar otro precio, la propuesta deja de esperar', () => Q.getProposal(a.id, gid).status === 'gone');

      // El email de confirmación falla y se reintenta solo
      const b = account(), f = await setup(b, { customer_type: 'business', deposit: { pct: 50, days: 2 } });
      broken = true; mails.length = 0; const fa = await accept(f.token, 1210), un = await dealOf(b, f.q); broken = false;
      check('S22 negociar: si la confirmación no sale, la aceptación vale y el dueño lo ve', () => fa.status === 200 && !fa.data.view.accepted.sent && un.status === 'accepted' && un.unsent.length === 1 && AutoDB.isOn(b.id, 'quote_deal'));
      const pass = (acc, at) => { AutoDB.sweep(at); return Auto.runOne(acc.license, AutoDB.get(acc.id, 'quote_deal'), at); };
      await pass(b, new Date(Date.now() + 5 * 60000)); await pass(b, new Date(Date.now() + 10 * 60000));
      check('S22 negociar: el motor la reintenta y sale una sola vez a cada uno', () => mails.filter(m => to(m) === 'ana@cliente.es').length === 1 && mails.filter(m => to(m) === b.license.email).length === 1 && Q.unsentMails(b.id).length === 0);
      // Falta la señal: pregunta al dueño al día siguiente y a los 5
      const at = (d) => noon(addDays(today, 2 + d)); mails.length = 0;
      await pass(b, at(0)); const d0 = AutoDB.listPending(b.id, at(0)).length; await pass(b, at(1)); await pass(b, at(2)); const d1 = AutoDB.listPending(b.id, at(2)), toClient = mails.filter(m => to(m) === 'ana@cliente.es').length;
      check('S22 negociar: al día siguiente de vencer la señal pregunta al dueño, una vez, y no escribe al cliente', () => d0 === 0 && d1.length === 1 && d1[0].tool === 'auto_deal_deposit' && toClient === 0);
      await pass(b, at(5)); await pass(b, at(5)); const d5 = AutoDB.listPending(b.id, at(5)); mails.length = 0;
      const dy = await Auto.approvals.decide(b.license, d5[0].id, true, { ip: null });
      check('S22 negociar: a los 5 días vuelve a preguntar (y solo queda esa); con el sí, sale el recordatorio', () => d5.length === 1 && d5[0].args.stage === 2 && dy.status === 200 && dy.body.executed && mails.length === 1 && to(mails[0]) === 'ana@cliente.es' && /ES91/.test(mails[0].html));
      await api(b, 'POST', `/quotes/${f.q.id}/deal/deposit`, { date: today }); check('S22 negociar: al llegar la señal, el motor se apaga', () => !AutoDB.isOn(b.id, 'quote_deal'));
      const c = account(), z = await setup(c, { customer_type: 'business', deposit: { pct: 50, days: 0 } }); await accept(z.token, 1210); A.saveRules(c.id, { max_amount: null, min_cash: null, blocked_parties: [NIF], notes: [] }); await pass(c, noon(addDays(today, 1)));
      check('S22 negociar: a un cliente bloqueado por el dueño no se le recuerda nada', () => AutoDB.listPending(c.id, noon(addDays(today, 1))).length === 0);
    }

    /* ── 9. Textos, exportar, borrar y arrancar dos veces ── */
    {
      const sample = { n: 'P1', company: 'X', name: 'Y', email: 'y@y.es', at: NOW.toISOString(), acceptedAt: NOW.toISOString(), total: 5, amount: 2, rest: 3, due: today, until: today, refundBy: today, start: today, iban: IBAN, invoice: 'F1' }, holes = /undefined|null|NaN|Invalid|\{\w+\}/;
      const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v, `${p}${k}.`) : [`${p}${k}`])).sort().join();
      check('S22 negociar: emails y textos completos en los 6 idiomas', () => LANGS.every(l => keys(X.T[l]) === keys(X.T.es) && keys(Mails.CUSTOMER[l]) === keys(Mails.CUSTOMER.es) && keys(Mails.OWNER[l]) === keys(Mails.OWNER.es) && keys(DEAL[l]) === keys(DEAL.es) && ['deal_proposal', 'auto_deal_mail', 'auto_deal_deposit'].every(k => ACTIONS[l][k])
        && ['accepted', 'withdrawn', 'offer_yes', 'offer_no', 'deposit_late'].every(kind => { const m = Mails.buildCustomerEmail({ lang: l, kind, d: sample, token: 'T' }); return m.subject && !holes.test(m.subject + m.html.replace(/<[^>]+>/g, '')); })
        && !holes.test(buildApprovalEmail({ lang: l, token: 'T', approval: { kind: 'deal', agent: 'Ana', tool: 'deal_proposal', amount: 5, expires_at: `${today} 10:00:00`, summary: { number: 'P1', offered: 5, price: 6, below_min: true, message: 'x' } } }).html)));
      const a = account(), { token } = await setup(a, RULES); await pub('ask', { token, total: 900 }); await accept(token, 1210);
      const x = (await call('GET', '/api/me/export', { headers: { Authorization: `Bearer ${a.tok}` } })).data;
      check('S22 negociar: el acuerdo sale en la exportación de datos, sin el enlace', () => x.quote_deals?.length === 1 && x.quote_deals[0].accepted.name === 'Ana Pérez' && !JSON.stringify(x).includes(token));
      const count = () => ['quote_deals', 'quote_deal_links', 'quote_deal_events', 'quote_deal_mails', 'quote_deal_proposals'].map(t => getDB().prepare(`SELECT COUNT(*) n FROM ${t}`).get().n).join(), b4 = count();
      Q.runQuoteDealsSchema(getDB()); Q.runQuoteDealsSchema(getDB());
      check('S22 negociar: arrancar dos veces no cambia nada', () => count() === b4);
      getDB().prepare('DELETE FROM licenses WHERE id = ?').run(a.id); const v = await pub('view', { token });
      check('S22 negociar: al borrar la cuenta se borra todo, y el enlace deja de valer', () => v.status === 404 && ['quote_deals', 'quote_deal_links', 'quote_deal_events', 'quote_deal_mails', 'quote_deal_proposals'].every(t => getDB().prepare(`SELECT COUNT(*) n FROM ${t} WHERE license_id = ?`).get(a.id).n === 0));
    }
  } finally {
    global.fetch = saved.fetch;
    if (saved.key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = saved.key;
  }
};
