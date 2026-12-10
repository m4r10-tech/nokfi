/**
 * S18d — El pago integrado con el service worker YA INSTALADO (segunda visita, recarga, «atrás»).
 *
 * Fallo que cubre: si el SW tiene una ruta para Stripe (aunque sea NetworkOnly), es el SW quien
 * hace el fetch() de https://js.stripe.com/… y ese fetch se rige por la CSP de sw.js (la misma de
 * Nginx: connect-src sin Stripe) → net::ERR_FAILED → respaldo → checkout.stripe.com.
 *
 * Aquí todo es como en producción salvo Stripe:
 *   - dist/ servido con la CSP REAL leída de deploy/nginx-nokfi.conf en TODAS las respuestas
 *     (también sw.js), la regla SPA de Nginx y /api simulado en el mismo servidor;
 *   - el SW activo (sin serviceWorkers: 'block');
 *   - js.stripe.com y checkout.stripe.com resueltos a un servidor HTTPS local (certificado
 *     autofirmado de un solo uso, --host-resolver-rules): page.route no sirve, porque el SW
 *     intercepta antes. El Stripe.js falso monta un <div data-fake-stripe> con el client_secret.
 *   W1 primera visita a /pago/pro → se monta el formulario incrustado (1 sesión)
 *   W2 con el SW ya controlando la página, recarga → se vuelve a montar (no checkout.stripe.com), 1 sesión
 *   W3 «atrás» desde /reveal (vuelta de Stripe) → /pago/pro vuelve a montar el formulario
 * Uso: npm run build && node test/s18d-sw.e2e.cjs
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const { execFileSync } = require('child_process');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');

const CHROME = process.env.CHROME || path.join(process.env.HOME, '.cache/ms-playwright/chromium-1243/chrome-linux64/chrome');
const DIST = path.join(__dirname, '../dist');
const CONF = fs.readFileSync(path.join(__dirname, '../../deploy/nginx-nokfi.conf'), 'utf8');
const CSP = CONF.match(/add_header Content-Security-Policy "([^"]+)"/)[1];
const SPA_RE = /^\/((app|login|reset-password|recuperar|reveal|pago|en\/pago|conectar|verificar)(\/|$)|compartido\/)/;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };
const PLANS = { plans: [
  { id: 'mini', name: 'Mini', price_eur: 5, trial: true },
  { id: 'pro', name: 'Pro', price_eur: 20, trial: false },
  { id: 'max', name: 'Max', price_eur: 50, trial: false }
], credit_packs: [] };

const FAKE_STRIPE = `(() => {
  function Stripe(pk) {
    return { initEmbeddedCheckout: async ({ fetchClientSecret }) => {
      const secret = await fetchClientSecret();
      let el = null;
      return {
        mount(target) { window.__mounted = secret; el = document.createElement('div'); el.setAttribute('data-fake-stripe', secret); el.style.height = '400px'; target.appendChild(el); },
        destroy() { el?.remove(); }
      };
    } };
  }
  Stripe.version = 'clover';
  window.Stripe = Stripe;
})();`;

let failures = 0;
const check = (ok, msg, extra) => { console.log(`${ok ? '✅' : '❌'} ${msg}${!ok && extra !== undefined ? ' — ' + JSON.stringify(extra) : ''}`); if (!ok) failures++; };

const log = { sessions: 0, stripeJs: 0, checkoutHits: 0 };
const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };

function web() {
  return http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    const json = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
    if (u.pathname.startsWith('/api/')) {
      const p = u.pathname.slice(4);
      if (p === '/payments/plans') return json(200, PLANS);
      if (p === '/payments/config') return json(200, { publishable_key: 'pk_test_fake_sw' });
      if (p === '/payments/stripe/create-checkout') { log.sessions++; return json(200, { client_secret: `cs_test_sw_${log.sessions}` }); }
      if (p === '/payments/stripe/reveal') return json(200, { key: 'ABCD-EF01-2345-6789', email: 'cliente@ejemplo.com', plan: 'pro', trial: false, trial_ends_at: null, blocked: false });
      if (p === '/events') { res.writeHead(204); return res.end(); }
      return json(401, { error: 'unauthorized' });
    }
    const send = (f, status = 200) => { res.writeHead(status, { 'Content-Security-Policy': CSP, 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); };
    const f = path.join(DIST, decodeURIComponent(u.pathname));
    if (!f.startsWith(DIST)) { res.writeHead(400); return res.end(); }
    if (u.pathname === '/') return send(path.join(DIST, 'index.html'));
    if (SPA_RE.test(u.pathname)) return send(isFile(f) ? f : path.join(DIST, 'index.html'));
    if (isFile(f)) return send(f);
    if (isFile(path.join(f, 'index.html'))) return send(path.join(f, 'index.html'));
    return send(path.join(DIST, '404.html'), 404);
  });
}

function fakeStripe(dir) {
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=js.stripe.com',
    '-addext', 'subjectAltName=DNS:js.stripe.com,DNS:checkout.stripe.com', '-keyout', path.join(dir, 'k.pem'), '-out', path.join(dir, 'c.pem')], { stdio: 'ignore' });
  return https.createServer({ key: fs.readFileSync(path.join(dir, 'k.pem')), cert: fs.readFileSync(path.join(dir, 'c.pem')) }, (req, res) => {
    const host = (req.headers.host || '').split(':')[0];
    if (host === 'checkout.stripe.com') { log.checkoutHits++; res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<h1>FAKE STRIPE CHECKOUT</h1>'); }
    log.stripeJs++;
    res.writeHead(200, { 'Content-Type': 'text/javascript', 'Access-Control-Allow-Origin': '*' });
    res.end(FAKE_STRIPE);
  });
}

async function main() {
  if (!fs.existsSync(path.join(DIST, 'sw.js'))) throw new Error('No hay dist/ (con sw.js): ejecuta antes npm run build');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nokfi-sw-'));
  const server = web();
  const stripe = fakeStripe(tmp);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  await new Promise(r => stripe.listen(0, '127.0.0.1', r));
  const WEB = `http://localhost:${server.address().port}`; // localhost: contexto seguro, el SW se registra
  const SP = stripe.address().port;
  const browser = await chromium.launch({ executablePath: CHROME, headless: true,
    args: [`--host-resolver-rules=MAP js.stripe.com:443 127.0.0.1:${SP}, MAP checkout.stripe.com:443 127.0.0.1:${SP}`, '--ignore-certificate-errors'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: 'es-ES', ignoreHTTPSErrors: true });
    await ctx.addInitScript(() => { try { localStorage.setItem('nokfi_lang', 'es'); } catch { /* */ } });
    const page = await ctx.newPage();
    const warns = [];
    page.on('console', m => { if (m.type() === 'warning' || m.type() === 'error') warns.push(m.text()); });
    const mounted = () => page.waitForFunction(() => !!document.querySelector('[data-fake-stripe]'), null, { timeout: 15000 }).then(() => true).catch(() => false);

    // W1 — primera visita.
    await page.goto(`${WEB}/pago/pro`);
    const w1 = await mounted();
    check(w1 && log.sessions === 1 && log.checkoutHits === 0, 'W1 primera visita: formulario incrustado montado, 1 sesión', { log, url: page.url() });
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));

    // W2 — recarga con el SW ya controlando.
    let before = log.sessions;
    await page.reload();
    const controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
    check(controlled, 'W2 tras recargar, el service worker controla la página');
    const w2 = await mounted();
    check(w2 && new URL(page.url()).pathname === '/pago/pro' && log.checkoutHits === 0, 'W2 recarga con el SW activo: se monta el formulario incrustado (no va a checkout.stripe.com)',
      { url: page.url(), log, warns: warns.filter(w => /Nokfi|stripe/i.test(w)).slice(0, 3) });
    check(log.sessions - before === 1, 'W2 una sola sesión por carga', { n: log.sessions - before });
    check(!warns.some(w => w.includes('[Nokfi] Pago integrado no disponible')), 'W2 sin respaldo (sin el aviso de «Pago integrado no disponible»)', warns.filter(w => w.includes('[Nokfi]')));

    // Segunda visita en otra pestaña del mismo navegador (SW instalado desde el principio).
    const p2 = await ctx.newPage();
    before = log.sessions;
    await p2.goto(`${WEB}/pago/mini`);
    const w2b = await p2.waitForFunction(() => !!document.querySelector('[data-fake-stripe]'), null, { timeout: 15000 }).then(() => true).catch(() => false);
    check(w2b && await p2.evaluate(() => !!navigator.serviceWorker.controller) && log.sessions - before === 1 && log.checkoutHits === 0,
      'W2 segunda visita (pestaña nueva, controlada por el SW): formulario incrustado, 1 sesión', { log, url: p2.url() });
    await p2.close();

    // W3 — «atrás» desde /reveal (adonde lleva Stripe tras pagar).
    await page.goto(`${WEB}/reveal?session_id=cs_test_sw_reveal`);
    await page.getByText('ABCD-EF01-2345-6789').waitFor({ timeout: 10000 }).catch(() => {});
    before = log.sessions;
    await page.goBack();
    await page.waitForURL(/\/pago\/pro$/, { timeout: 10000 }).catch(() => {});
    const w3 = await mounted();
    check(w3 && new URL(page.url()).pathname === '/pago/pro' && log.checkoutHits === 0 && log.sessions - before >= 1,
      '«atrás» desde /reveal: /pago/pro vuelve a montar el formulario incrustado (W3)', { url: page.url(), log });
    await ctx.close();
  } finally {
    await browser.close();
    server.close(); stripe.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  console.log(failures ? `\n${failures} fallo(s).` : '\nTodo OK.');
  process.exit(failures ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
