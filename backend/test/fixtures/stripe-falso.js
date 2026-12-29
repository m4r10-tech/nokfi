/**
 * test/fixtures/stripe-falso.js — Stripe y el correo simulados para las pruebas de pagos (S24). Sustituye global.fetch solo para
 * api.stripe.com y api.resend.com; los avisos (webhooks) van firmados de verdad contra la ruta real.
 */
'use strict';

const http = require('http');
const crypto = require('crypto');

module.exports = function fakeStripe(tag) {
  const ENV = {
    STRIPE_SECRET_KEY: `sk_test_${tag}`, STRIPE_WEBHOOK_SECRET: `whsec_${tag}`, RESEND_API_KEY: 're_test',
    STRIPE_PRICE_MINI: 'price_mini', STRIPE_PRICE_PRO: 'price_pro', STRIPE_PRICE_MAX: 'price_max', STRIPE_PRICE_PACK_50: 'price_pack50',
    LANDING_PUBLIC_URL: 'https://nokfi.test', APP_PUBLIC_URL: 'https://nokfi.test'
  };
  const saved = Object.fromEntries(Object.keys(ENV).map((k) => [k, process.env[k]])), realFetch = global.fetch;
  Object.assign(process.env, ENV);

  const S = { calls: [], routes: {}, mails: [], mailFails: false };
  const answer = (r) => ({ ok: r.status < 300, status: r.status, json: async () => r.body, text: async () => JSON.stringify(r.body) });
  global.fetch = async (url, o = {}) => {
    const u = String(url), method = o.method || 'GET';
    if (u.startsWith('https://api.resend.com/')) {
      if (S.mailFails) return answer({ status: 500, body: {} });
      S.mails.push(JSON.parse(o.body));
      return answer({ status: 200, body: { id: 'em_1' } });
    }
    if (!u.startsWith('https://api.stripe.com/v1/')) return realFetch(url, o);
    const path = u.slice('https://api.stripe.com/v1/'.length).split('?')[0];
    const params = Object.fromEntries(new URLSearchParams(o.body || u.split('?')[1] || ''));
    S.calls.push({ method, path, params, headers: o.headers || {} });
    const h = S.routes[`${method} ${path}`];
    return answer(h ? await h(params) : { status: 404, body: { error: { code: 'resource_missing', message: 'no route' } } });
  };

  const now = () => Math.floor(Date.now() / 1000);
  return {
    S, now,
    on: (route, body, status = 200) => { S.routes[route] = typeof body === 'function' ? body : () => ({ status, body }); },
    reset() { S.calls.length = 0; S.mails.length = 0; S.routes = {}; S.mailFails = false; },
    sent: (method, path) => S.calls.filter((c) => c.method === method && c.path === path),
    restore() {
      global.fetch = realFetch;
      for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    },
    event: (type, object, extra = {}) => ({ id: `evt_${tag}_${crypto.randomBytes(5).toString('hex')}`, type, api_version: '2026-06-24.dahlia', created: now(), data: { object }, ...extra }),
    /** Manda un aviso firmado. `signature`: (firma buena) → cabecera, para probar otras. */
    webhook(payload, signature = (good, t) => `t=${t},v1=${good}`) {
      const raw = JSON.stringify(payload), t = now();
      const good = crypto.createHmac('sha256', ENV.STRIPE_WEBHOOK_SECRET).update(`${t}.${raw}`).digest('hex');
      return new Promise((resolve, reject) => {
        const req = http.request(`http://127.0.0.1:${process.env.PORT}/api/webhooks/stripe`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Stripe-Signature': signature(good, t) } }, (res) => {
          let data = ''; res.on('data', (d) => { data += d; });
          res.on('end', () => resolve({ status: res.statusCode, data: JSON.parse(data) }));
        });
        req.on('error', reject); req.end(raw);
      });
    },
    sub: (id, { status = 'active', plan = 'pro', start = now() - 86400, end = now() + 29 * 86400, trial_end = null, cancel = false, pm = null, latest = null } = {}) => ({
      id, object: 'subscription', customer: `cus_${id}`, status, cancel_at_period_end: cancel, trial_end, default_payment_method: pm, metadata: { plan },
      current_period_start: start, current_period_end: end, latest_invoice: latest, items: { data: [{ id: `si_${id}`, current_period_end: end, price: { id: `price_${plan}` } }] }
    })
  };
};
