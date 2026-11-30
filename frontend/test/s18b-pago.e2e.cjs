/**
 * S18b — Página de pago del alta (/pago/:plan) en el navegador, sin backend ni Stripe:
 * se sirve dist/ (las rutas que no son archivos, como /pago/*, van a index.html, igual que
 * la regla de la SPA de Nginx) y TODO /api/** y js.stripe.com se simulan con page.route.
 *   B1  /pricing ya no lleva la caja del email; «Elegir plan» lleva a /pago/<plan>
 *   B2  /pricing?plan=pro → /pago/pro (replace)
 *   B3  /pricing?plan=mini&cancelled=true → /pago/mini con el aviso de pago cancelado
 *   B4  /pago/pro: logo, «Nokfi Pro · 20 €/mes», línea de cobro, ayuda del email, aceptación
 *       legal, «Volver a los planes», título de la pestaña y noindex
 *   B5  /pago/mini: 14 días gratis
 *   B6  email inválido → error sin llamar a Stripe
 *   B7  continuar monta el checkout EN LA PÁGINA (sin role=dialog), embedded:true, checkout_start
 *   B8  «Cambiar» destruye el checkout y deja editar; continuar abre otra sesión con el email nuevo
 *   B9  Stripe.js abortado → aviso, redirección a checkout_url (sesión sin embedded) y console.warn
 *   B10 400 de negocio → error en el formulario, sin respaldo
 *   B11 plan que no existe (y /pago a secas) → /pricing
 *   B12 390 px sin scroll horizontal (es, de, pl; claro y oscuro), antes y después de montar
 * Uso: npm run build && node test/s18b-pago.e2e.cjs   (DEBUG=1 enseña la consola; SHOTS=<carpeta> guarda capturas)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');

const CHROME = process.env.CHROME || path.join(process.env.HOME, '.cache/ms-playwright/chromium-1243/chrome-linux64/chrome');
const DIST = path.join(__dirname, '../dist');
const DEBUG = !!process.env.DEBUG;
const SHOTS = process.env.SHOTS || '';
const CHECKOUT_URL = 'https://checkout.stripe.com/c/pay/cs_test_fallback';
let WEB = 0;

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };
function serve() {
  return http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let f = path.join(DIST, p);
    if (!f.startsWith(DIST)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) f = path.join(DIST, 'index.html'); // SPA (/pago/*, como en Nginx)
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
}

// Stripe.js falso: initEmbeddedCheckout pide el client_secret y monta un iframe.
const FAKE_STRIPE = `(() => {
  function Stripe(pk) {
    window.__stripePk = pk;
    return { initEmbeddedCheckout: async ({ fetchClientSecret }) => {
      const secret = await fetchClientSecret();
      let frame = null;
      return {
        mount(el) { window.__mounted = secret; frame = document.createElement('iframe'); frame.title = 'fake-stripe'; frame.setAttribute('data-fake-stripe', '1'); frame.style.width = '100%'; frame.style.height = '520px'; frame.style.border = '0'; frame.style.background = '#fff'; el.appendChild(frame); },
        destroy() { window.__destroyed = (window.__destroyed || 0) + 1; frame?.remove(); }
      };
    } };
  }
  Stripe.version = 'clover';
  window.Stripe = Stripe;
})();`;

const PLANS = { plans: [
  { id: 'mini', name: 'Mini', price_eur: 5, trial: true },
  { id: 'pro', name: 'Pro', price_eur: 20, trial: false },
  { id: 'max', name: 'Max', price_eur: 50, trial: false }
], credit_packs: [{ id: 'pack50', credits: 50, price_eur: 5 }, { id: 'pack220', credits: 220, price_eur: 20 }, { id: 'pack550', credits: 550, price_eur: 50 }] };

let failures = 0;
const check = (ok, msg, extra) => { console.log(`${ok ? '✅' : '❌'} ${msg}${!ok && extra !== undefined ? ' — ' + JSON.stringify(extra) : ''}`); if (!ok) failures++; };
const norm = (s) => String(s || '').replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();

/** Rutas simuladas. opts: pk, stripe ('ok' | 'abort'), session(body) → [status, json, delay?]. */
async function setup(page, opts) {
  const log = { sessions: [], config: 0, stripeJs: 0, checkoutHits: 0, events: [] };
  const json = (route, status, data) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
  await page.route('**/api/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api/, '');
    if (p === '/payments/plans') return json(route, 200, PLANS);
    if (p === '/payments/config') { log.config++; return json(route, 200, { publishable_key: opts.pk }); }
    if (p === '/events') { try { log.events.push(JSON.parse(route.request().postData() || '{}')); } catch { /* */ } return json(route, 204, {}); }
    if (p === '/payments/stripe/create-checkout') {
      const body = JSON.parse(route.request().postData() || '{}');
      log.sessions.push(body);
      const [status, data, delay] = opts.session(body);
      if (delay) await new Promise(r => setTimeout(r, delay));
      return json(route, status, data);
    }
    return json(route, 401, { error: 'unauthorized' });
  });
  await page.route('https://js.stripe.com/**', (route) => {
    log.stripeJs++;
    if (opts.stripe === 'abort') return route.abort('blockedbyclient');
    return route.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE_STRIPE });
  });
  await page.route('https://checkout.stripe.com/**', (route) => { log.checkoutHits++; return route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>FAKE STRIPE CHECKOUT</h1>' }); });
  return log;
}

async function newPage(browser, { width = 1280, lang = 'es', theme = 'dark' } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 860 }, locale: lang, colorScheme: theme, serviceWorkers: 'block' });
  await ctx.addInitScript(([l, th]) => { try { localStorage.setItem('nokfi_lang', l); localStorage.setItem('nokfi_theme', th); } catch { /* */ } }, [lang, theme]);
  const page = await ctx.newPage();
  page.warns = [];
  page.on('console', m => { if (m.type() === 'warning') page.warns.push(m.text()); if (DEBUG) console.log('  [consola]', m.type(), m.text()); });
  page.on('pageerror', e => console.log('  [pageerror]', e.message));
  return page;
}

const OK_SESSION = () => [200, { client_secret: 'cs_test_secret_page' }];
const url = (p) => `http://127.0.0.1:${WEB}${p}`;
const path_ = (page) => { const u = new URL(page.url()); return u.pathname + u.search; };
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

async function main() {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('No hay dist/: ejecuta antes npm run build');
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const server = serve();
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  WEB = server.address().port;
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  try {
    // B1 — /pricing sin la caja del email; «Elegir plan» → /pago/<plan>.
    {
      const html = fs.readFileSync(path.join(DIST, 'pricing/index.html'), 'utf8');
      check(!html.includes('pricing-email') && !html.includes('Último paso'), 'B1 el HTML prerenderizado de /pricing ya no lleva el paso del email');
      const page = await newPage(browser);
      await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: OK_SESSION });
      await page.goto(url('/pricing'), { waitUntil: 'networkidle' });
      const buttons = page.getByRole('button', { name: 'Elegir plan' });
      check(await buttons.count() === 3, 'B1 tres «Elegir plan» en /pricing');
      await buttons.nth(1).click(); // Mini → Pro → Max
      await page.waitForURL(/\/pago\/pro$/, { timeout: 5000 });
      check(path_(page) === '/pago/pro', 'B1 «Elegir plan» de Pro lleva a /pago/pro', page.url());
      await page.goBack();
      await page.waitForURL(/\/pricing$/, { timeout: 5000 });
      check(await page.locator('#pricing-email').count() === 0, 'B1 /pricing no tiene el campo del email');
      await page.getByRole('button', { name: 'Elegir plan' }).first().click();
      await page.waitForURL(/\/pago\/mini$/, { timeout: 5000 });
      check(true, 'B1 «Elegir plan» de Mini lleva a /pago/mini');
      await page.context().close();
    }

    // B2 — /pricing?plan=pro → /pago/pro.
    {
      const page = await newPage(browser);
      await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: OK_SESSION });
      await page.goto(url('/pricing?plan=pro'), { waitUntil: 'networkidle' });
      await page.waitForURL(/\/pago\/pro$/, { timeout: 5000 });
      check(path_(page) === '/pago/pro', 'B2 /pricing?plan=pro → /pago/pro', page.url());
      check(await page.evaluate(() => history.length) === 2, 'B2 la redirección sustituye la entrada (replace)');
      await page.context().close();
    }

    // B3 — vuelta de Stripe en el modo redirección.
    {
      const page = await newPage(browser);
      await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: OK_SESSION });
      await page.goto(url('/pricing?plan=mini&cancelled=true'), { waitUntil: 'networkidle' });
      await page.waitForURL(/\/pago\/mini/, { timeout: 5000 });
      await page.getByText('Pago cancelado: no se ha cobrado nada').waitFor({ timeout: 5000 });
      check(true, 'B3 aviso de pago cancelado en /pago/mini');
      check(path_(page) === '/pago/mini', 'B3 el ?cancelled=true se quita de la URL', page.url());
      await page.context().close();
    }

    // B4 + B6 + B7 + B8 — la página de Pro, el email y el pago en la página.
    {
      const page = await newPage(browser, { width: 1280, theme: 'dark' });
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: OK_SESSION });
      await page.goto(url('/pago/pro'), { waitUntil: 'networkidle' });
      await page.waitForSelector('#pricing-email');
      const h1 = norm(await page.locator('main h1').innerText());
      check(h1 === 'Nokfi Pro · 20 €/mes', 'B4 «Nokfi Pro · 20 €/mes»', h1);
      check(await page.locator('main img[src="/favicon.svg"]').count() === 1, 'B4 logo de Nokfi');
      const main = norm(await page.locator('main').innerText());
      check(main.includes('Se cobra cada mes. Cancela cuando quieras.'), 'B4 línea de cobro y cancelación');
      check(main.includes('Aquí te enviaremos tu clave de licencia.'), 'B4 ayuda del email');
      check(await page.locator('main a[href="/terminos"]').count() === 1 && await page.locator('main a[href="/privacidad"]').count() === 1, 'B4 aceptación legal con enlaces');
      check(!main.includes('14 días gratis'), 'B4 Pro no promete prueba gratis');
      check(await page.getByRole('link', { name: 'Volver a los planes' }).getAttribute('href') === '/pricing', 'B4 «Volver a los planes» → /pricing');
      check(await page.title() === 'Pago seguro — Nokfi', 'B4 título de la pestaña', await page.title());
      check(/noindex/.test(await page.locator('meta[name="robots"]').getAttribute('content') || ''), 'B4 noindex');
      check(await page.evaluate(() => document.activeElement?.id) === 'pricing-email', 'B4 el foco empieza en el email');
      check(await page.getByRole('button', { name: /cambiar de plan/i }).count() === 0, 'B4 no hay cambio de plan en la página');
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'pago-1280-oscuro-email.png'), fullPage: true });

      // B6 — email inválido.
      await page.fill('#pricing-email', 'no-es-un-email');
      await page.click('form button[type="submit"]');
      await page.locator('form [role="alert"]').waitFor({ timeout: 3000 });
      check((await page.locator('form [role="alert"]').innerText()).includes('Introduce un email válido'), 'B6 email inválido → error');
      check(log.sessions.length === 0 && log.config === 0 && log.stripeJs === 0, 'B6 sin llamar a Stripe ni a la API de pago', log);

      // B7 — continuar monta el checkout en la página.
      await page.fill('#pricing-email', '  cliente@ejemplo.com ');
      await page.click('form button[type="submit"]');
      await page.waitForFunction(() => window.__mounted, null, { timeout: 8000 });
      check(await page.evaluate(() => window.__mounted) === 'cs_test_secret_page', 'B7 el checkout se monta con el client_secret');
      check(log.sessions.length === 1 && log.sessions[0].embedded === true && log.sessions[0].email === 'cliente@ejemplo.com' && log.sessions[0].plan === 'pro',
        'B7 una sesión con embedded:true, el email y el plan', log.sessions);
      check(await page.locator('[role="dialog"]').count() === 0 && await page.locator('[data-testid="embedded-checkout"]').count() === 0, 'B7 sin diálogo: no es un modal');
      check(await page.evaluate(() => !!document.querySelector('[data-fake-stripe]')?.closest('main')), 'B7 el formulario de Stripe está en la página (dentro de <main>)');
      check(await page.evaluate(() => document.body.style.overflow) !== 'hidden', 'B7 la página sigue haciendo scroll');
      check(norm(await page.locator('[data-testid="pay-email"]').innerText()).includes('cliente@ejemplo.com'), 'B7 el email queda fijo encima del pago');
      check(await page.locator('#pricing-email').count() === 0, 'B7 el campo del email ya no se edita');
      await page.waitForTimeout(200);
      check(log.events.some(e => e.name === 'checkout_start'), 'B7 track(checkout_start)', log.events);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'pago-1280-oscuro-pago.png'), fullPage: true });

      // B8 — «Cambiar».
      await page.getByRole('button', { name: 'Cambiar' }).click();
      await page.waitForSelector('#pricing-email');
      check(await page.evaluate(() => window.__destroyed) === 1 && await page.locator('[data-fake-stripe]').count() === 0, 'B8 «Cambiar» destruye el checkout');
      check(await page.inputValue('#pricing-email') === 'cliente@ejemplo.com', 'B8 el email se puede editar (sigue escrito)');
      check(await page.evaluate(() => document.activeElement?.id) === 'pricing-email', 'B8 el foco vuelve al email');
      await page.fill('#pricing-email', 'otro@ejemplo.com');
      await page.click('form button[type="submit"]');
      await page.waitForFunction(() => document.querySelectorAll('[data-fake-stripe]').length === 1, null, { timeout: 8000 });
      check(log.sessions.length === 2 && log.sessions[1].email === 'otro@ejemplo.com' && log.sessions[1].embedded === true, 'B8 continuar abre otra sesión con el email nuevo', log.sessions);
      check(log.checkoutHits === 0 && path_(page) === '/pago/pro', 'B8 no sale de Nokfi');
      await page.context().close();
    }

    // B5 — Mini: 14 días gratis.
    {
      const page = await newPage(browser, { theme: 'light' });
      await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: OK_SESSION });
      await page.goto(url('/pago/mini'), { waitUntil: 'networkidle' });
      await page.waitForSelector('#pricing-email');
      const h1 = norm(await page.locator('main h1').innerText());
      const main = norm(await page.locator('main').innerText());
      check(h1 === 'Nokfi Mini · 5 €/mes', 'B5 «Nokfi Mini · 5 €/mes»', h1);
      check(main.includes('14 días gratis') && main.includes('Incluye 14 días gratis: hoy no se cobra nada.'), 'B5 Mini muestra los 14 días gratis');
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'pago-1280-claro-mini.png'), fullPage: true });
      await page.fill('#pricing-email', 'cliente@ejemplo.com');
      await page.click('form button[type="submit"]');
      await page.waitForFunction(() => window.__mounted, null, { timeout: 8000 });
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'pago-1280-claro-pago.png'), fullPage: true });
      await page.context().close();
    }

    // B9 — Stripe.js bloqueado → redirección de siempre.
    {
      const page = await newPage(browser);
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'abort',
        session: (b) => (b.embedded ? [200, { client_secret: 'cs_test_x' }] : [200, { checkout_url: CHECKOUT_URL }, 800]) });
      await page.goto(url('/pago/pro'), { waitUntil: 'networkidle' });
      await page.fill('#pricing-email', 'cliente@ejemplo.com');
      await page.click('form button[type="submit"]');
      await page.getByText('Te llevamos a la página de pago de Stripe').waitFor({ timeout: 8000 });
      check(true, 'B9 aviso «te llevamos a la página de pago de Stripe»');
      await page.waitForURL(CHECKOUT_URL, { timeout: 8000 });
      check(page.url() === CHECKOUT_URL && log.checkoutHits === 1, 'B9 redirección a checkout_url');
      check(log.sessions.length === 2 && log.sessions[0].embedded === true && !('embedded' in log.sessions[1]), 'B9 la segunda sesión va SIN embedded', log.sessions);
      check(page.warns.some(w => w.includes('[Nokfi] Pago integrado no disponible') && w.includes('Motivo:') && w.includes('Stripe.js no cargó')), 'B9 console.warn con el motivo', page.warns);
      await page.context().close();
    }

    // B10 — error de negocio: sin respaldo.
    {
      const page = await newPage(browser);
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: () => [400, { error: 'invalid_email' }] });
      await page.goto(url('/pago/max'), { waitUntil: 'networkidle' });
      await page.fill('#pricing-email', 'cliente@ejemplo.com');
      await page.click('form button[type="submit"]');
      await page.locator('form [role="alert"]').waitFor({ timeout: 8000 });
      const msg = await page.locator('form [role="alert"]').innerText();
      check(msg.includes('Introduce un email válido'), 'B10 el error del backend se pinta en el formulario', msg);
      check(log.sessions.length === 1 && log.checkoutHits === 0 && !page.warns.some(w => w.includes('[Nokfi]')), 'B10 sin respaldo: una sola sesión, sin redirección ni aviso', log.sessions);
      check(await page.inputValue('#pricing-email') === 'cliente@ejemplo.com' && await page.locator('[data-fake-stripe]').count() === 0, 'B10 vuelve al email escrito, sin checkout');
      await page.context().close();
    }

    // B11 — plan que no existe → /pricing.
    {
      const page = await newPage(browser);
      await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: OK_SESSION });
      for (const p of ['/pago/premium', '/pago']) {
        await page.goto(url(p), { waitUntil: 'networkidle' });
        await page.waitForURL(/\/pricing$/, { timeout: 5000 }).catch(() => {});
        check(path_(page) === '/pricing', `B11 ${p} → /pricing`, page.url());
      }
      await page.context().close();
    }

    // B12 — móvil 390 px: sin scroll horizontal (es, de, pl; claro y oscuro).
    for (const lang of ['es', 'de', 'pl']) {
      for (const theme of ['light', 'dark']) {
        const page = await newPage(browser, { width: 390, lang, theme });
        await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: OK_SESSION });
        await page.goto(url('/pago/mini'), { waitUntil: 'networkidle' });
        await page.waitForSelector('#pricing-email');
        const before = await noHScroll(page);
        const order = await page.evaluate(() => {
          const h = document.querySelector('main h1').getBoundingClientRect(), f = document.getElementById('pricing-email').getBoundingClientRect();
          return h.bottom <= f.top;
        });
        if (SHOTS && lang === 'es') await page.screenshot({ path: path.join(SHOTS, `pago-390-${theme === 'dark' ? 'oscuro' : 'claro'}-email.png`), fullPage: true });
        await page.fill('#pricing-email', 'cliente@ejemplo.com');
        await page.click('form button[type="submit"]');
        await page.waitForFunction(() => window.__mounted, null, { timeout: 8000 });
        const after = await noHScroll(page);
        if (SHOTS && lang === 'es') await page.screenshot({ path: path.join(SHOTS, `pago-390-${theme === 'dark' ? 'oscuro' : 'claro'}-pago.png`), fullPage: true });
        check(before && after && order, `B12 390 px ${lang} ${theme}: una columna (resumen arriba) y sin scroll horizontal`, { before, after, order });
        await page.context().close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log(failures ? `\n${failures} fallo(s).` : '\nTodo OK.');
  process.exit(failures ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
