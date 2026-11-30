/**
 * test/session18.tests.js — S18, pago integrado (Stripe Embedded Checkout).
 *
 * GET /api/payments/config y el modo `embedded: true` de create-checkout,
 * credit-checkout y resume-checkout. Stripe se simula sustituyendo
 * global.fetch solo para https://api.stripe.com (como en session15b-t4.tests.js).
 * Cada petición lleva su propia X-Forwarded-For (trust proxy 1) para que los
 * limitadores por IP de otros tests no interfieran; los tests de límites usan
 * una IP fija a propósito.
 */

'use strict';

const http = require('http');

module.exports = async function session18Tests({ check, getDB }) {
  const db = require('../db/database');
  const { createLicense, createSession } = db;
  const baseUrl = `http://localhost:${process.env.PORT}`;

  let ipN = 0;
  const freshIp = () => `10.18.${Math.floor(++ipN / 250)}.${(ipN % 250) + 1}`;

  /** POST/GET con IP propia; devuelve { status, data }. */
  function req(method, path, { body, auth, ip = freshIp() } = {}) {
    return new Promise((resolve, reject) => {
      const data = body === undefined ? undefined : JSON.stringify(body);
      const h = { 'X-Forwarded-For': ip };
      if (auth) h['Authorization'] = `Bearer ${auth}`;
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
  const post = (path, body, auth, ip) => req('POST', path, { body, auth, ip });

  // ── Stripe simulado ──
  const saved = {
    key: process.env.STRIPE_SECRET_KEY, pk: process.env.STRIPE_PUBLISHABLE_KEY, mini: process.env.STRIPE_PRICE_MINI,
    pro: process.env.STRIPE_PRICE_PRO, max: process.env.STRIPE_PRICE_MAX, pack: process.env.STRIPE_PRICE_PACK_50,
    landing: process.env.LANDING_PUBLIC_URL, app: process.env.APP_PUBLIC_URL, fetch: global.fetch
  };
  process.env.STRIPE_SECRET_KEY = 'sk_test_fake_s18';
  process.env.STRIPE_PRICE_MINI = 'price_s18_mini';
  process.env.STRIPE_PRICE_PRO = 'price_s18_pro';
  process.env.STRIPE_PRICE_MAX = 'price_s18_max';
  process.env.STRIPE_PRICE_PACK_50 = 'price_s18_pack50';
  process.env.LANDING_PUBLIC_URL = 'https://nokfi.s18';
  process.env.APP_PUBLIC_URL = 'https://app.nokfi.s18';
  const APP = process.env.APP_PUBLIC_URL;
  let calls = [];
  global.fetch = async (url, opts = {}) => {
    const u = String(url);
    if (!u.startsWith('https://api.stripe.com/v1/')) return saved.fetch(url, opts);
    const method = opts.method || 'GET';
    const path = u.slice('https://api.stripe.com/v1/'.length).split('?')[0];
    const rawBody = opts.body || '';
    const params = Object.fromEntries(new URLSearchParams(rawBody || u.split('?')[1] || ''));
    calls.push({ method, path, params, rawBody });
    // Como Stripe: la sesión incrustada trae client_secret y url null; la de redirección, al revés.
    const embedded = params.ui_mode === 'embedded';
    const body = { id: 'cs_s18_' + calls.length, url: embedded ? null : 'https://checkout.stripe.test/s18', client_secret: embedded ? `cs_s18_secret_${calls.length}` : null };
    return { ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) };
  };
  const lastCheckout = () => [...calls].reverse().find(c => c.method === 'POST' && c.path === 'checkout/sessions');
  const UI_KEYS = ['ui_mode', 'return_url', 'success_url', 'cancel_url'];
  /** Cuerpo enviado a Stripe sin los parámetros de UI (mismo orden y codificación). */
  const withoutUi = (c) => new URLSearchParams([...new URLSearchParams(c.rawBody)].filter(([k]) => !UI_KEYS.includes(k))).toString();
  const auditCount = (event, licenseId) => getDB().prepare('SELECT COUNT(*) AS n FROM audit_log WHERE event = ? AND license_id = ?').get(event, licenseId).n;

  /** Llama al endpoint en los dos modos y devuelve { red, emb, cRed, cEmb }. */
  async function bothModes(path, body, auth) {
    calls = [];
    const red = await post(path, body, auth);
    const cRed = lastCheckout();
    calls = [];
    const emb = await post(path, { ...body, embedded: true }, auth);
    const cEmb = lastCheckout();
    return { red, emb, cRed, cEmb };
  }
  const sameRest = ({ cRed, cEmb }) => !!cRed && !!cEmb && cEmb.params.ui_mode === 'embedded' && withoutUi(cRed) === withoutUi(cEmb) && withoutUi(cRed).length > 0;
  const embUiOk = (c, ret) => c.params.ui_mode === 'embedded' && c.params.return_url === ret && c.params.success_url === undefined && c.params.cancel_url === undefined;
  const redUiOk = (c, ok, ko) => c.params.success_url === ok && c.params.cancel_url === ko && c.params.ui_mode === undefined && c.params.return_url === undefined;

  let n = 0;
  const mk = (plan, extra = {}) => {
    n++;
    return createLicense({
      email: `s18-${n}@nokfi.local`, plan, payment_provider: 'stripe', payment_ref: `cs_s18_lic_${n}`,
      billing_model: 'subscription', stripe_customer_id: `cus_s18_${n}`, stripe_subscription_id: `sub_s18_${n}`,
      current_period_ends_at: new Date(Date.now() + 10 * 86400000).toISOString(), created_by: 'webhook_stripe_sub', ...extra
    });
  };

  try {
    // ═══ GET /api/payments/config ═══
    const cfg = async (v) => {
      if (v === undefined) delete process.env.STRIPE_PUBLISHABLE_KEY; else process.env.STRIPE_PUBLISHABLE_KEY = v;
      return req('GET', '/api/payments/config');
    };
    const cTest = await cfg('pk_test_s18abc');
    const cLive = await cfg('pk_live_s18abc');
    check('S18 config: devuelve la clave publicable si es pk_test_ o pk_live_', () =>
      cTest.status === 200 && cTest.data.publishable_key === 'pk_test_s18abc' && cLive.status === 200 && cLive.data.publishable_key === 'pk_live_s18abc');
    const cNone = await cfg(undefined);
    const cEmpty = await cfg('');
    check('S18 config: sin STRIPE_PUBLISHABLE_KEY (o vacía) → { publishable_key: null }', () =>
      cNone.status === 200 && cNone.data.publishable_key === null && 'publishable_key' in cNone.data
      && cEmpty.status === 200 && cEmpty.data.publishable_key === null);
    const secrets = ['sk_test_s18secret', 'sk_live_s18secret', 'rk_test_s18secret', 'rk_live_s18secret', 'pk_other_s18', 'xpk_test_s18'];
    const leaks = [];
    for (const s of secrets) {
      const r = await cfg(s);
      if (r.status !== 200 || r.data.publishable_key !== null || JSON.stringify(r.data).includes('s18secret')) leaks.push(s);
    }
    check('S18 config: con una clave secreta puesta por error (sk_test_, sk_live_, rk_…) devuelve null y nunca la filtra', () => leaks.length === 0);
    const cAuth = await req('GET', '/api/payments/config', { auth: 'no-es-un-token' });
    check('S18 config: es público (no pide sesión) y solo devuelve publishable_key', () =>
      cAuth.status === 200 && Object.keys(cAuth.data).join() === 'publishable_key');
    if (saved.pk === undefined) delete process.env.STRIPE_PUBLISHABLE_KEY; else process.env.STRIPE_PUBLISHABLE_KEY = saved.pk;

    // ═══ create-checkout (alta) ═══
    for (const [plan, locale] of [['mini', 'es'], ['pro', 'en']]) {
      const m = await bothModes('/api/payments/stripe/create-checkout', { email: `s18-alta-${plan}@nokfi.local`, plan, locale });
      check(`S18 alta (${plan}): embedded:true → 200 { client_secret } sin checkout_url`, () =>
        m.emb.status === 200 && m.emb.data.client_secret === `cs_s18_secret_1` && !('checkout_url' in m.emb.data));
      check(`S18 alta (${plan}): sin embedded → 200 { checkout_url } como siempre, sin client_secret`, () =>
        m.red.status === 200 && m.red.data.checkout_url === 'https://checkout.stripe.test/s18' && !('client_secret' in m.red.data));
      check(`S18 alta (${plan}): incrustada con ui_mode=embedded y return_url /reveal?session_id={CHECKOUT_SESSION_ID}, sin success_url ni cancel_url`, () =>
        embUiOk(m.cEmb, `${APP}/reveal?session_id={CHECKOUT_SESSION_ID}`));
      check(`S18 alta (${plan}): redirección con success_url y cancel_url de siempre, sin ui_mode ni return_url`, () =>
        redUiOk(m.cRed, `${APP}/reveal?session_id={CHECKOUT_SESSION_ID}`, `https://nokfi.s18${locale === 'en' ? '/en' : ''}/pricing?plan=${plan}&cancelled=true`));
      check(`S18 alta (${plan}): el resto de parámetros a Stripe (trial, tarjeta, locale, email, metadatos) es idéntico en los dos modos`, () =>
        sameRest(m) && m.cEmb.params['payment_method_types[0]'] === 'card' && m.cEmb.params.locale === locale
        && m.cEmb.params['metadata[plan]'] === plan && (plan === 'mini') === (m.cEmb.params['subscription_data[trial_period_days]'] === '14'));
    }
    // Redirección byte a byte como antes de S18 (mismo orden y codificación).
    calls = [];
    await post('/api/payments/stripe/create-checkout', { email: 's18-bytes@nokfi.local', plan: 'mini', locale: 'fr' });
    const expected = new URLSearchParams({
      'mode': 'subscription',
      'success_url': `${APP}/reveal?session_id={CHECKOUT_SESSION_ID}`,
      'cancel_url': 'https://nokfi.s18/pricing?plan=mini&cancelled=true',
      'customer_email': 's18-bytes@nokfi.local',
      'line_items[0][price]': 'price_s18_mini',
      'line_items[0][quantity]': '1',
      'payment_method_types[0]': 'card',
      'subscription_data[metadata][plan]': 'mini',
      'subscription_data[metadata][email]': 's18-bytes@nokfi.local',
      'metadata[plan]': 'mini',
      'metadata[email]': 's18-bytes@nokfi.local'
    });
    expected.set('subscription_data[trial_period_days]', '14');
    expected.set('locale', 'fr');
    check('S18 alta: sin embedded, el cuerpo enviado a Stripe es byte a byte el de antes', () => lastCheckout()?.rawBody === expected.toString());

    // embedded no booleano → redirección.
    for (const v of ['true', 1, 'yes', {}]) {
      calls = [];
      const r = await post('/api/payments/stripe/create-checkout', { email: 's18-nobool@nokfi.local', plan: 'pro', embedded: v });
      const c = lastCheckout();
      check(`S18 alta: embedded=${JSON.stringify(v)} (no es el booleano true) → redirección con checkout_url`, () =>
        r.status === 200 && r.data.checkout_url && !('client_secret' in r.data) && c && c.params.ui_mode === undefined && !!c.params.success_url);
    }
    calls = [];
    const ef = await post('/api/payments/stripe/create-checkout', { email: 's18-false@nokfi.local', plan: 'pro', embedded: false });
    check('S18 alta: embedded:false → redirección', () => ef.status === 200 && !!ef.data.checkout_url && lastCheckout()?.params.ui_mode === undefined);

    // Validaciones iguales en los dos modos, sin llamar a Stripe.
    for (const embedded of [undefined, true]) {
      const tag = embedded ? 'incrustado' : 'redirección';
      calls = [];
      const badEmail = await post('/api/payments/stripe/create-checkout', { email: 'no-es-email', plan: 'pro', embedded });
      const badPlan = await post('/api/payments/stripe/create-checkout', { email: 's18-bad@nokfi.local', plan: 'bogus', embedded });
      // S18d: sin email ya no es un error (lo pide Stripe): ver session18d.tests.js.
      check(`S18 alta (${tag}): email inválido → 400 invalid_email; plan inválido → 400 invalid_plan; sin llamar a Stripe`, () =>
        badEmail.status === 400 && badEmail.data.error === 'invalid_email'
        && badPlan.status === 400 && badPlan.data.error === 'invalid_plan' && calls.length === 0);
    }

    // Límite: el mismo contador (6/min por IP; S18d: antes 10) cuenta las dos formas.
    {
      const ip = '10.18.250.1';
      const st = [];
      for (let i = 0; i < 6; i++) {
        const r = await post('/api/payments/stripe/create-checkout', { email: `s18-rl${i}@nokfi.local`, plan: 'pro', embedded: i % 2 === 0 }, null, ip);
        st.push(r.status === 200 && (i % 2 === 0 ? !!r.data.client_secret : !!r.data.checkout_url) ? 200 : -1);
      }
      const e7 = await post('/api/payments/stripe/create-checkout', { email: 's18-rl6@nokfi.local', plan: 'pro', embedded: true }, null, ip);
      const r8 = await post('/api/payments/stripe/create-checkout', { email: 's18-rl7@nokfi.local', plan: 'pro' }, null, ip);
      check('S18d alta: el límite es de 6/min por IP y cuenta igual en los dos modos (la 7.ª → 429 rate_limited)', () =>
        st.every(s => s === 200) && e7.status === 429 && e7.data.error === 'rate_limited' && r8.status === 429 && r8.data.error === 'rate_limited');
    }

    // ═══ credit-checkout (packs) ═══
    const PK = mk('pro');
    const pkTok = createSession(PK.id, '127.0.0.1').token;
    const before = auditCount('CREDIT_PACK_CHECKOUT', PK.id);
    const mp = await bothModes('/api/payments/stripe/credit-checkout', { pack: 'pack50', locale: 'de' }, pkTok);
    const back = `${APP}/app/configuracion?s=plan`;
    check('S18 packs: embedded:true → { client_secret }; sin él → { checkout_url }', () =>
      mp.emb.status === 200 && mp.emb.data.client_secret === 'cs_s18_secret_1' && !('checkout_url' in mp.emb.data)
      && mp.red.status === 200 && mp.red.data.checkout_url === 'https://checkout.stripe.test/s18' && !('client_secret' in mp.red.data));
    check('S18 packs: return_url = su success_url (…?s=plan&credits=ok); la redirección mantiene credits=ok / credits=cancelled', () =>
      embUiOk(mp.cEmb, `${back}&credits=ok`) && redUiOk(mp.cRed, `${back}&credits=ok`, `${back}&credits=cancelled`));
    check('S18 packs: el resto de parámetros (pago único, Price, metadatos, cliente, locale, texto del botón) es idéntico en los dos modos', () =>
      sameRest(mp) && mp.cEmb.params.mode === 'payment' && mp.cEmb.params['metadata[license_id]'] === String(PK.id)
      && mp.cEmb.params.customer === PK.stripe_customer_id && mp.cEmb.params.locale === 'de' && !!mp.cEmb.params['custom_text[submit][message]']
      && mp.cEmb.params['payment_method_types[0]'] === undefined);
    check('S18 packs: la auditoría CREDIT_PACK_CHECKOUT se apunta igual en los dos modos', () => !!mp.emb.data.client_secret && auditCount('CREDIT_PACK_CHECKOUT', PK.id) === before + 2);
    const nb = await post('/api/payments/stripe/credit-checkout', { pack: 'pack50', embedded: 'true' }, pkTok);
    check('S18 packs: embedded:"true" (texto) → redirección', () => nb.status === 200 && !!nb.data.checkout_url && !('client_secret' in nb.data));

    const EX = mk('pro', { current_period_ends_at: new Date(Date.now() - 10 * 86400000).toISOString() });
    const exTok = createSession(EX.id, '127.0.0.1').token;
    for (const embedded of [undefined, true]) {
      const tag = embedded ? 'incrustado' : 'redirección';
      calls = [];
      const badPack = await post('/api/payments/stripe/credit-checkout', { pack: 'pack999', embedded }, pkTok);
      const noPlan = await post('/api/payments/stripe/credit-checkout', { pack: 'pack50', embedded }, exTok);
      const noAuth = await post('/api/payments/stripe/credit-checkout', { pack: 'pack50', embedded });
      check(`S18 packs (${tag}): pack inválido → 400 invalid_pack; sin plan activo → 403 plan_required; sin sesión → 401; sin llamar a Stripe`, () =>
        badPack.status === 400 && badPack.data.error === 'invalid_pack' && noPlan.status === 403 && noPlan.data.error === 'plan_required'
        && noAuth.status === 401 && calls.length === 0);
    }
    {
      const ip = '10.18.250.2';
      const st = [];
      for (let i = 0; i < 10; i++) {
        const r = await post('/api/payments/stripe/credit-checkout', { pack: 'pack50', embedded: i % 2 === 1 }, pkTok, ip);
        st.push(r.status === 200 && (i % 2 === 1 ? !!r.data.client_secret : !!r.data.checkout_url) ? 200 : -1);
      }
      const e11 = await post('/api/payments/stripe/credit-checkout', { pack: 'pack50', embedded: true }, pkTok, ip);
      const r12 = await post('/api/payments/stripe/credit-checkout', { pack: 'pack50' }, pkTok, ip);
      check('S18 packs: el límite de 10/min por IP cuenta igual en los dos modos (la 11.ª → 429)', () =>
        st.every(s => s === 200) && e11.status === 429 && r12.status === 429 && r12.data.error === 'rate_limited');
    }

    // ═══ resume-checkout (cuenta bloqueada) ═══
    const BL = mk('pro', { password: 'S18BlockPass!x' });
    getDB().prepare("UPDATE licenses SET status = 'suspended', blocked_reason = 'payment_failed' WHERE id = ?").run(BL.id);
    const blk = await post('/api/auth/login', { email: BL.email, license_key: BL.key, password: 'S18BlockPass!x' });
    const rt = blk.data?.resume_token;
    const rBefore = auditCount('SUBSCRIPTION_RESUME_CHECKOUT', BL.id);
    const mr = await bothModes('/api/payments/stripe/resume-checkout', { plan: 'max', locale: 'it' }, rt);
    check('S18 reanudar: embedded:true → { client_secret }; sin él → { checkout_url }', () =>
      !!rt && mr.emb.status === 200 && mr.emb.data.client_secret === 'cs_s18_secret_1' && !('checkout_url' in mr.emb.data)
      && mr.red.status === 200 && mr.red.data.checkout_url === 'https://checkout.stripe.test/s18' && !('client_secret' in mr.red.data));
    check('S18 reanudar: return_url = /login?resumed=1; la redirección mantiene resumed=1 / resume_cancelled=1', () =>
      embUiOk(mr.cEmb, `${APP}/login?resumed=1`) && redUiOk(mr.cRed, `${APP}/login?resumed=1`, `${APP}/login?resume_cancelled=1`));
    check('S18 reanudar: el resto de parámetros (sin trial, tarjeta, resume_license_id, cliente, locale) es idéntico en los dos modos', () =>
      sameRest(mr) && mr.cEmb.params['metadata[resume_license_id]'] === String(BL.id) && mr.cEmb.params['payment_method_types[0]'] === 'card'
      && mr.cEmb.params['subscription_data[trial_period_days]'] === undefined && mr.cEmb.params.locale === 'it');
    check('S18 reanudar: la auditoría SUBSCRIPTION_RESUME_CHECKOUT se apunta igual en los dos modos', () =>
      !!mr.emb.data.client_secret && auditCount('SUBSCRIPTION_RESUME_CHECKOUT', BL.id) === rBefore + 2);
    // S18d: resume-checkout comparte el contador de 6/min por IP con create-checkout.
    {
      const ip = '10.18.250.3';
      for (let i = 0; i < 6; i++) await post('/api/payments/stripe/create-checkout', { plan: 'pro' }, null, ip);
      const rr = await post('/api/payments/stripe/resume-checkout', { plan: 'max', embedded: true }, rt, ip);
      const ok2 = await post('/api/payments/stripe/resume-checkout', { plan: 'max', embedded: true }, rt, '10.18.250.4');
      check('S18d reanudar: comparte el límite de 6/min con create-checkout (tras 6 altas desde la misma IP → 429; desde otra IP → 200)', () =>
        rr.status === 429 && rr.data.error === 'rate_limited' && ok2.status === 200);
    }
    const rn = await post('/api/payments/stripe/resume-checkout', { plan: 'max', embedded: 1 }, rt);
    check('S18 reanudar: embedded:1 (número) → redirección', () => rn.status === 200 && !!rn.data.checkout_url && !('client_secret' in rn.data));

    const OK = mk('pro');
    const okTok = createSession(OK.id, '127.0.0.1').token;
    for (const embedded of [undefined, true]) {
      const tag = embedded ? 'incrustado' : 'redirección';
      calls = [];
      const notBlocked = await post('/api/payments/stripe/resume-checkout', { plan: 'max', embedded }, okTok);
      const badPlan = await post('/api/payments/stripe/resume-checkout', { plan: 'bogus', embedded }, rt);
      const noAuth = await post('/api/payments/stripe/resume-checkout', { plan: 'max', embedded });
      check(`S18 reanudar (${tag}): cuenta no bloqueada → 409 not_blocked; plan inválido → 400 invalid_plan; sin sesión → 401; sin llamar a Stripe`, () =>
        notBlocked.status === 409 && notBlocked.data.error === 'not_blocked' && badPlan.status === 400 && badPlan.data.error === 'invalid_plan'
        && noAuth.status === 401 && calls.length === 0);
    }

    // Error de Stripe: misma respuesta 502 en los dos modos.
    const okFetch = global.fetch;
    global.fetch = async (url, opts) => String(url).startsWith('https://api.stripe.com/v1/')
      ? { ok: false, status: 400, json: async () => ({ error: { message: 'x' } }), text: async () => '{"error":{"message":"x"}}' }
      : okFetch(url, opts);
    try {
      const e1 = await post('/api/payments/stripe/create-checkout', { email: 's18-err@nokfi.local', plan: 'pro', embedded: true });
      const e2 = await post('/api/payments/stripe/credit-checkout', { pack: 'pack50', embedded: true }, pkTok);
      const e3 = await post('/api/payments/stripe/resume-checkout', { plan: 'max', embedded: true }, rt);
      check('S18: si Stripe rechaza la sesión incrustada, los 3 endpoints responden 502 stripe_error como en la redirección', () =>
        [e1, e2, e3].every(r => r.status === 502 && r.data.error === 'stripe_error'));
    } finally {
      global.fetch = okFetch;
    }
  } finally {
    global.fetch = saved.fetch;
    for (const [k, v] of Object.entries({ STRIPE_SECRET_KEY: saved.key, STRIPE_PUBLISHABLE_KEY: saved.pk, STRIPE_PRICE_MINI: saved.mini,
      STRIPE_PRICE_PRO: saved.pro, STRIPE_PRICE_MAX: saved.max, STRIPE_PRICE_PACK_50: saved.pack, LANDING_PUBLIC_URL: saved.landing,
      APP_PUBLIC_URL: saved.app })) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  }
};
