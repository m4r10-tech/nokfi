/**
 * test/session18d.tests.js — S18d, el pago carga al entrar en /pago/:plan.
 *
 * La página crea la sesión de Stripe nada más entrar, sin email: el email lo pide
 * el propio formulario de Stripe. Aquí se comprueba que:
 *   - POST /stripe/create-checkout acepta la sesión SIN email (ausente, vacío o null)
 *     en los dos modos (incrustado y redirección) y entonces no manda customer_email
 *     ni metadatos de email; con email inválido sigue dando 400 y con uno válido,
 *     lo de siempre;
 *   - el webhook checkout.session.completed sin customer_email ni metadata.email,
 *     pero con customer_details.email (lo que escribió el comprador en Stripe), crea
 *     la licencia con ese email, que es el que usan /reveal, el login y recuperar
 *     claves; el anti-farmeo del trial (huella de tarjeta) sigue igual.
 * Stripe se simula sustituyendo global.fetch solo para https://api.stripe.com.
 */

'use strict';

const http = require('http');
const crypto = require('crypto');

module.exports = async function session18dTests({ check, getDB }) {
  const db = require('../db/database');
  const baseUrl = `http://localhost:${process.env.PORT}`;
  const now = () => Math.floor(Date.now() / 1000);

  let ipN = 0;
  const freshIp = () => `10.184.${Math.floor(++ipN / 250)}.${(ipN % 250) + 1}`;
  function req(method, path, { body, ip = freshIp(), headers = {}, raw } = {}) {
    return new Promise((resolve, reject) => {
      const data = raw !== undefined ? raw : (body === undefined ? undefined : JSON.stringify(body));
      const h = { 'X-Forwarded-For': ip, ...headers };
      if (data !== undefined) { h['Content-Type'] = 'application/json'; h['Content-Length'] = Buffer.byteLength(data); }
      const r = http.request(`${baseUrl}${path}`, { method, headers: h }, (res) => {
        let buf = ''; res.on('data', d => buf += d);
        res.on('end', () => { let p; try { p = JSON.parse(buf); } catch { p = buf; } resolve({ status: res.statusCode, data: p }); });
      });
      r.on('error', reject);
      r.setTimeout(5000, () => { r.destroy(); reject(new Error('timeout')); });
      if (data !== undefined) r.write(data);
      r.end();
    });
  }
  const post = (path, body) => req('POST', path, { body });

  // ── Stripe simulado ──
  const saved = {
    key: process.env.STRIPE_SECRET_KEY, wh: process.env.STRIPE_WEBHOOK_SECRET, mini: process.env.STRIPE_PRICE_MINI,
    pro: process.env.STRIPE_PRICE_PRO, max: process.env.STRIPE_PRICE_MAX,
    landing: process.env.LANDING_PUBLIC_URL, app: process.env.APP_PUBLIC_URL, fetch: global.fetch
  };
  process.env.STRIPE_SECRET_KEY = 'sk_test_fake_s18d';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_s18d';
  process.env.STRIPE_PRICE_MINI = 'price_s18d_mini';
  process.env.STRIPE_PRICE_PRO = 'price_s18d_pro';
  process.env.STRIPE_PRICE_MAX = 'price_s18d_max';
  process.env.LANDING_PUBLIC_URL = 'https://nokfi.s18d';
  process.env.APP_PUBLIC_URL = 'https://app.nokfi.s18d';

  let calls = [];
  let routes = {};
  global.fetch = async (url, opts = {}) => {
    const u = String(url);
    if (!u.startsWith('https://api.stripe.com/v1/')) return saved.fetch(url, opts);
    const method = opts.method || 'GET';
    const path = u.slice('https://api.stripe.com/v1/'.length).split('?')[0];
    const rawBody = opts.body || '';
    const params = Object.fromEntries(new URLSearchParams(rawBody || u.split('?')[1] || ''));
    calls.push({ method, path, params, rawBody });
    const h = routes[`${method} ${path}`];
    let r;
    if (h) r = h(params);
    else if (method === 'POST' && path === 'checkout/sessions') {
      const embedded = params.ui_mode === 'embedded';
      r = { status: 200, body: { id: 'cs_s18d_' + calls.length, url: embedded ? null : 'https://checkout.stripe.test/s18d', client_secret: embedded ? 'cs_s18d_secret' : null } };
    } else r = { status: 404, body: { error: { code: 'resource_missing', message: 'no route' } } };
    return { ok: r.status < 300, status: r.status, json: async () => r.body, text: async () => JSON.stringify(r.body) };
  };
  const lastCheckout = () => [...calls].reverse().find(c => c.method === 'POST' && c.path === 'checkout/sessions');
  const EMAIL_KEYS = ['customer_email', 'metadata[email]', 'subscription_data[metadata][email]'];
  const noEmailParams = (c) => !!c && EMAIL_KEYS.every(k => c.params[k] === undefined) && !/email/i.test(c.rawBody);
  /** Cuerpo sin los parámetros de email (mismo orden y codificación). */
  const withoutEmail = (c) => new URLSearchParams([...new URLSearchParams(c.rawBody)].filter(([k]) => !EMAIL_KEYS.includes(k))).toString();

  function webhook(payload) {
    const raw = JSON.stringify(payload);
    const t = now();
    const sig = crypto.createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET).update(`${t}.${raw}`).digest('hex');
    return req('POST', '/api/webhooks/stripe', { raw, headers: { 'Stripe-Signature': `t=${t},v1=${sig}` } });
  }
  const evt = (id, object) => ({ id, type: 'checkout.session.completed', api_version: '2024-04-10', created: now(), data: { object } });
  const subObj = (id, { status = 'active', price, plan, end = now() + 31 * 86400, trial_end = null, pm = null }) =>
    ({ id, object: 'subscription', customer: 'cus_' + id, status, cancel_at_period_end: false, trial_end, default_payment_method: pm,
      metadata: { plan }, items: { data: [{ id: 'si_' + id, current_period_end: end, price: { id: price } }] } });

  try {
    // ═══ create-checkout sin email ═══
    for (const embedded of [undefined, true]) {
      const tag = embedded ? 'incrustado' : 'redirección';
      for (const [label, emailField] of [['sin campo email', {}], ['email vacío', { email: '' }], ['email con espacios', { email: '   ' }], ['email null', { email: null }]]) {
        calls = [];
        const r = await post('/api/payments/stripe/create-checkout', { ...emailField, plan: 'mini', locale: 'es', embedded });
        const c = lastCheckout();
        check(`S18d alta (${tag}, ${label}): 200 y la sesión va SIN customer_email ni metadatos de email`, () =>
          r.status === 200 && (embedded ? r.data.client_secret === 'cs_s18d_secret' && !('checkout_url' in r.data) : r.data.checkout_url === 'https://checkout.stripe.test/s18d' && !('client_secret' in r.data))
          && noEmailParams(c));
      }
      // El resto de la sesión es idéntico con y sin email: plan, Price, tarjeta, trial de Mini, locale, URLs.
      for (const plan of ['mini', 'pro']) {
        calls = [];
        await post('/api/payments/stripe/create-checkout', { email: 'S18d-Con@Nokfi.local', plan, locale: 'fr', embedded });
        const withE = lastCheckout();
        calls = [];
        await post('/api/payments/stripe/create-checkout', { plan, locale: 'fr', embedded });
        const without = lastCheckout();
        check(`S18d alta (${tag}, ${plan}): con email manda customer_email y metadatos como siempre; sin él, el resto del cuerpo es byte a byte el mismo`, () =>
          withE.params.customer_email === 's18d-con@nokfi.local' && withE.params['metadata[email]'] === 's18d-con@nokfi.local'
          && withE.params['subscription_data[metadata][email]'] === 's18d-con@nokfi.local'
          && noEmailParams(without) && withoutEmail(withE) === without.rawBody
          && without.params['line_items[0][price]'] === `price_s18d_${plan}` && without.params['payment_method_types[0]'] === 'card'
          && without.params['metadata[plan]'] === plan && without.params['subscription_data[metadata][plan]'] === plan
          && without.params.locale === 'fr' && (plan === 'mini') === (without.params['subscription_data[trial_period_days]'] === '14')
          && (embedded ? without.params.ui_mode === 'embedded' && without.params.return_url === 'https://app.nokfi.s18d/reveal?session_id={CHECKOUT_SESSION_ID}'
            : without.params.success_url === 'https://app.nokfi.s18d/reveal?session_id={CHECKOUT_SESSION_ID}' && without.params.cancel_url === `https://nokfi.s18d/pricing?plan=${plan}&cancelled=true`));
      }
      // Validaciones: email inválido (o que no es texto) → 400 como antes; plan inválido sin email → 400 invalid_plan.
      calls = [];
      const bad = await post('/api/payments/stripe/create-checkout', { email: 'no-es-email', plan: 'pro', embedded });
      const bad2 = await post('/api/payments/stripe/create-checkout', { email: 'a@b', plan: 'pro', embedded });
      const notStr = await post('/api/payments/stripe/create-checkout', { email: 123, plan: 'pro', embedded });
      const notStr2 = await post('/api/payments/stripe/create-checkout', { email: { x: 1 }, plan: 'pro', embedded });
      const badPlan = await post('/api/payments/stripe/create-checkout', { plan: 'bogus', embedded });
      const noPlan = await post('/api/payments/stripe/create-checkout', { embedded });
      check(`S18d alta (${tag}): email inválido o que no es texto → 400 invalid_email; sin email y plan inválido/ausente → 400 invalid_plan; sin llamar a Stripe`, () =>
        [bad, bad2, notStr, notStr2].every(r => r.status === 400 && r.data.error === 'invalid_email')
        && [badPlan, noPlan].every(r => r.status === 400 && r.data.error === 'invalid_plan') && calls.length === 0);
    }

    // ═══ webhook: el email solo viene en customer_details (lo escribió el comprador en Stripe) ═══
    calls = []; routes = {};
    const trialEnd = now() + 14 * 86400;
    routes['GET subscriptions/sub_s18d_1'] = () => ({ status: 200, body: subObj('sub_s18d_1', { status: 'trialing', price: 'price_s18d_mini', plan: 'mini', trial_end: trialEnd, end: trialEnd, pm: 'pm_s18d_1' }) });
    routes['GET payment_methods/pm_s18d_1'] = () => ({ status: 200, body: { id: 'pm_s18d_1', card: { fingerprint: 'fp_s18d_same' } } });
    const session1 = {
      id: 'cs_s18d_wh1', object: 'checkout.session', mode: 'subscription', customer: 'cus_s18d_1', subscription: 'sub_s18d_1',
      customer_email: null, customer_details: { email: '  Cliente.S18d@Ejemplo.COM ', name: null }, amount_total: 0,
      payment_status: 'no_payment_required', metadata: { plan: 'mini' }
    };
    const w1 = await webhook(evt('evt_s18d_wh1', session1));
    const L1 = db.getLicenseByStripeSubscriptionId('sub_s18d_1');
    check('S18d webhook: sin customer_email ni metadata.email, la licencia se crea con customer_details.email (recortado y en minúsculas)', () =>
      w1.status === 200 && !!L1 && L1.email === 'cliente.s18d@ejemplo.com' && L1.plan === 'mini' && L1.payment_ref === 'cs_s18d_wh1'
      && L1.stripe_customer_id === 'cus_s18d_1' && L1.status === 'active');
    check('S18d webhook: Mini sin email en la sesión → trial de 14 días y huella de la tarjeta guardada (anti-farmeo igual)', () =>
      !!L1 && !!L1.trial_ends_at && Math.abs(Date.parse(L1.trial_ends_at) - trialEnd * 1000) < 2000
      && !!getDB().prepare("SELECT 1 FROM trial_fingerprints WHERE fingerprint = 'fp_s18d_same'").get());
    const rv = await req('GET', '/api/payments/stripe/reveal?session_id=cs_s18d_wh1');
    check('S18d: /reveal devuelve la clave y el email que se escribió en Stripe', () =>
      rv.status === 200 && rv.data.key === L1.key && rv.data.email === 'cliente.s18d@ejemplo.com' && rv.data.trial === true);
    check('S18d: la licencia se encuentra por ese email (login, recuperar claves)', () =>
      !!db.getLicenseByEmailAndKey('cliente.s18d@ejemplo.com', L1.key)
      && db.getActiveLicensesByEmail('cliente.s18d@ejemplo.com').some(l => l.id === L1.id));
    const audit1 = getDB().prepare("SELECT detail FROM audit_log WHERE event = 'LICENSE_CREATED_STRIPE_SUB' AND license_id = ?").get(L1.id);
    check('S18d webhook: la auditoría del alta lleva ese email', () => !!audit1 && audit1.detail.includes('email=cliente.s18d@ejemplo.com'));

    // Misma tarjeta, otra alta de Mini sin email en la sesión → sin trial (se cobra hoy).
    const paidEnd = now() + 30 * 86400;
    routes['GET subscriptions/sub_s18d_2'] = () => ({ status: 200, body: subObj('sub_s18d_2', { status: 'trialing', price: 'price_s18d_mini', plan: 'mini', trial_end: trialEnd, end: trialEnd, pm: 'pm_s18d_2' }) });
    routes['GET payment_methods/pm_s18d_2'] = () => ({ status: 200, body: { id: 'pm_s18d_2', card: { fingerprint: 'fp_s18d_same' } } });
    routes['POST subscriptions/sub_s18d_2'] = () => ({ status: 200, body: subObj('sub_s18d_2', { price: 'price_s18d_mini', plan: 'mini', trial_end: now(), end: paidEnd }) });
    const w2 = await webhook(evt('evt_s18d_wh2', { ...session1, id: 'cs_s18d_wh2', customer: 'cus_s18d_2', subscription: 'sub_s18d_2', customer_details: { email: 'otra.s18d@ejemplo.com' } }));
    const L2 = db.getLicenseByStripeSubscriptionId('sub_s18d_2');
    const endCall = calls.find(c => c.method === 'POST' && c.path === 'subscriptions/sub_s18d_2');
    check('S18d webhook: la misma tarjeta con otro email (escrito en Stripe) → sin trial, se cobra hoy', () =>
      w2.status === 200 && !!L2 && L2.email === 'otra.s18d@ejemplo.com' && L2.trial_ends_at === null && !!endCall && endCall.params.trial_end === 'now');

    // Pro (sin trial) con el email solo en customer_details.
    routes['GET subscriptions/sub_s18d_3'] = () => ({ status: 200, body: subObj('sub_s18d_3', { price: 'price_s18d_pro', plan: 'pro', end: paidEnd }) });
    const w3 = await webhook(evt('evt_s18d_wh3', { ...session1, id: 'cs_s18d_wh3', customer: 'cus_s18d_3', subscription: 'sub_s18d_3', amount_total: 2000, payment_status: 'paid', metadata: { plan: 'pro' }, customer_details: { email: 'pro.s18d@ejemplo.com' } }));
    const L3 = db.getLicenseByStripeSubscriptionId('sub_s18d_3');
    check('S18d webhook: Pro con el email solo en customer_details → licencia Pro con ese email, sin trial', () =>
      w3.status === 200 && !!L3 && L3.email === 'pro.s18d@ejemplo.com' && L3.plan === 'pro' && L3.trial_ends_at === null && L3.amount_eur === 20);

    // Sin ningún email en ningún sitio → no se crea licencia (como antes).
    const w4 = await webhook(evt('evt_s18d_wh4', { ...session1, id: 'cs_s18d_wh4', customer: 'cus_s18d_4', subscription: 'sub_s18d_4', customer_details: { email: null } }));
    check('S18d webhook: sin email en ningún sitio → no se crea licencia (sin cambios)', () =>
      w4.status === 200 && !db.getLicenseByStripeSubscriptionId('sub_s18d_4') && !db.getLicenseByPaymentRef('stripe', 'cs_s18d_wh4'));

    // ═══ informe diario: checkout_start = páginas de pago abiertas (una por visita a /pago) ═══
    {
      const savedResend = process.env.RESEND_API_KEY;
      process.env.RESEND_API_KEY = 're_test_s18d';
      let sent = null;
      const prevFetch = global.fetch;
      global.fetch = async (url, opts = {}) => {
        if (String(url).startsWith('https://api.resend.com/')) { sent = JSON.parse(opts.body); return { ok: true, status: 200, json: async () => ({ id: 'em_s18d' }), text: async () => '{}' }; }
        return prevFetch(url, opts);
      };
      try {
        const { sendOpsReportEmail } = require('../utils/mailer');
        await sendOpsReportEmail({ to: 'dueno@nokfi.local', report: {
          date: '2026-11-30', alerts: [], backup: { ok: true, text: 'copia' }, disk: { ok: true, text: 'disco' },
          ai: { ok: 0, failed: 0, providerFails: [], usage: [] }, mail: { failed: [] }, errorsTotal: 0, errors: [],
          activity: { active_licenses: 0, new_licenses: 0, paid: 0, payment_failed: 0, cancelled: 0, logins: 0, ledger_entries: 0 },
          web: { day: '2026-11-29', totals: { cta_trial: 3, checkout_start: 7, tool_use: 1, ref_x: 0, ref_instagram: 0, ref_tiktok: 0 }, top: [] }
        } });
      } finally {
        global.fetch = prevFetch;
        if (savedResend === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = savedResend;
      }
      check('S18d informe diario: checkout_start sale como «páginas de pago abiertas» (ya no «pagos empezados»)', () =>
        !!sent && sent.html.includes('páginas de pago abiertas: 7') && !sent.html.includes('pagos empezados'));
    }
  } finally {
    global.fetch = saved.fetch;
    for (const [k, v] of Object.entries({ STRIPE_SECRET_KEY: saved.key, STRIPE_WEBHOOK_SECRET: saved.wh, STRIPE_PRICE_MINI: saved.mini,
      STRIPE_PRICE_PRO: saved.pro, STRIPE_PRICE_MAX: saved.max, LANDING_PUBLIC_URL: saved.landing, APP_PUBLIC_URL: saved.app })) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  }
};
