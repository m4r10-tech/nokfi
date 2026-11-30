/**
 * S18 (T2) — pago integrado (Stripe Embedded Checkout) en el navegador, sin backend ni Stripe:
 * se sirve dist/ y TODO /api/** y js.stripe.com se simulan con page.route (no se llama a Stripe).
 *   C1–C4 van por la página de pago del alta (S18b: /pricing?plan=mini → /pago/mini; más casos en
 *       s18b-pago.e2e.cjs). C1 (S18d): al entrar, sin email, la sesión se pide con embedded:true y se
 *       monta EN LA PÁGINA (sin panel); al salir de la página se destruye.
 *  C2  /pago con js.stripe.com abortado: aviso «te llevamos…» y redirección a checkout_url
 *       con una segunda sesión SIN embedded y sin email.
 *  C3  error de negocio (400) con embedded: no se monta nada, se pinta el error con «Reintentar»
 *       y NO hay respaldo (una sola petición).
 *  C4  sin clave publicable (config null): redirección directa a checkout_url.
 *  C5  cuenta bloqueada (/login, 390 px): panel modal (foco dentro, Tab atrapado, fondo sin scroll,
 *       aria-modal y título); Escape lo destruye y deja el aviso de «pago cancelado» sin salir.
 *  C6  packs en Configuración › Plan (1280 px): credit-checkout con embedded:true y las mismas
 *       comprobaciones del panel; al cerrar (Escape o «Cerrar el pago») se destruye, el aviso de
 *       credits=cancelled y los botones activos.
 * Uso: npm run build && node test/s18-checkout.e2e.cjs   (DEBUG=1 enseña la consola; SHOTS=<carpeta> guarda capturas)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');

const CHROME = process.env.CHROME || path.join(process.env.HOME, '.cache/ms-playwright/chromium-1243/chrome-linux64/chrome');
const DIST = path.join(__dirname, '../dist');
let WEB = Number(process.env.S18_WEB_PORT || 0); // 0 = un puerto libre cualquiera
const DEBUG = !!process.env.DEBUG;
const CHECKOUT_URL = 'https://checkout.stripe.com/c/pay/cs_test_fallback';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };
function serve() {
  return http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let f = path.join(DIST, p);
    if (!f.startsWith(DIST)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) f = path.join(DIST, 'index.html'); // SPA
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
}

// Stripe.js falso: initEmbeddedCheckout pide el client_secret y monta un iframe vacío.
const FAKE_STRIPE = `(() => {
  function Stripe(pk) {
    window.__stripePk = pk;
    return { initEmbeddedCheckout: async ({ fetchClientSecret }) => {
      const secret = await fetchClientSecret();
      return {
        mount(el) { window.__mounted = secret; const f = document.createElement('iframe'); f.title = 'fake-stripe'; f.setAttribute('data-fake-stripe', '1'); f.style.width = '100%'; f.style.height = '420px'; el.appendChild(f); },
        destroy() { window.__destroyed = (window.__destroyed || 0) + 1; }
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
], credit_packs: [] };

let failures = 0;
const check = (ok, msg, extra) => { console.log(`${ok ? '✅' : '❌'} ${msg}${!ok && extra !== undefined ? ' — ' + JSON.stringify(extra) : ''}`); if (!ok) failures++; };

/**
 * Rutas simuladas. `opts`: pk (clave o null), stripe ('ok' | 'abort'), session(body) → [status, json].
 * Devuelve el registro de peticiones de pago.
 */
async function setup(page, opts) {
  const log = { sessions: [], stripeJs: 0, checkoutHits: 0 };
  const json = (route, status, data) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname.replace(/^.*\/api/, '');
    if (p === '/payments/plans') return json(route, 200, PLANS);
    if (p === '/payments/config') return json(route, 200, { publishable_key: opts.pk });
    if (p === '/auth/verify') return json(route, 200, { valid: true, license: { plan: 'pro', status: 'active', email: 'cliente@ejemplo.com', has_subscription: true, ai_quota: 100 } });
    if (p === '/profile') return json(route, 200, { profile: { companyName: 'Prueba', onboardingCompleted: true, welcomeCardDismissed: true } });
    if (p === '/payments/credits') return json(route, 200, { balance: 0, can_buy: true, packs: [{ id: 'p50', credits: 50, price_eur: 5 }, { id: 'p220', credits: 220, price_eur: 20 }] });
    if (/^\/payments\/stripe\/(create|resume|credit)-checkout$/.test(p)) {
      const body = JSON.parse(route.request().postData() || '{}');
      log.sessions.push({ path: p, body });
      const [status, data, delay] = opts.session(body);
      if (delay) await new Promise(r => setTimeout(r, delay));
      return json(route, status, data);
    }
    if (p === '/auth/login') return json(route, 403, { error: 'account_blocked', resume_token: 'rt_test', plan: 'pro' });
    return json(route, 200, {});
  });
  await page.route('https://js.stripe.com/**', (route) => {
    log.stripeJs++;
    if (opts.stripe === 'abort') return route.abort('blockedbyclient');
    return route.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE_STRIPE });
  });
  await page.route('https://checkout.stripe.com/**', (route) => { log.checkoutHits++; return route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>FAKE STRIPE CHECKOUT</h1>' }); });
  return log;
}

async function newPage(browser, width = 390) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, locale: 'es-ES', serviceWorkers: 'block' });
  await ctx.addInitScript(() => { try { localStorage.setItem('nokfi_lang', 'es'); } catch { /* */ } });
  const page = await ctx.newPage();
  if (DEBUG) page.on('console', m => console.log('  [consola]', m.type(), m.text()));
  page.on('pageerror', e => console.log('  [pageerror]', e.message));
  return page;
}

/** Comprobaciones del panel modal (las que antes hacía C1 en /pricing): foco dentro, fondo sin scroll, diálogo con título, Tab atrapado. */
async function checkModal(page, tag, width) {
  const dialog = page.locator('[data-testid="embedded-checkout"]');
  check(await page.evaluate(() => !!document.activeElement?.closest('[data-testid="embedded-checkout"]')), `${tag} el foco está dentro del panel`);
  check(await page.evaluate(() => document.body.style.overflow) === 'hidden', `${tag} el fondo no hace scroll`);
  check(await dialog.getAttribute('aria-modal') === 'true' && await dialog.getAttribute('role') === 'dialog' && (await page.locator('#nk-checkout-title').innerText()).length > 0,
    `${tag} diálogo modal con título`);
  check((await dialog.innerText()).includes('Pago seguro con Stripe · Nokfi nunca ve tu tarjeta'), `${tag} línea de confianza`);
  const box = await dialog.boundingBox();
  check(box && box.x >= 0 && box.width <= width && await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${tag} cabe a ${width} px sin scroll horizontal`, box);
  for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
  check(await page.evaluate(() => !!document.activeElement?.closest('[data-testid="embedded-checkout"]')), `${tag} Tab no sale del panel`);
}

// S18d: /pago ya no pide el email; el pago empieza a cargar al entrar (sin tocar nada).
async function toPayPage(page) {
  await page.goto(`http://127.0.0.1:${WEB}/pricing?plan=mini`, { waitUntil: 'domcontentloaded' });
}

async function main() {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('No hay dist/: ejecuta antes npm run build');
  const server = serve();
  await new Promise(r => server.listen(WEB, '127.0.0.1', r));
  WEB = server.address().port;
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  try {
    // C1 — alta (S18b/S18d): al entrar en /pago/<plan> la sesión se pide sola (sin email) y se monta EN LA PÁGINA.
    {
      const page = await newPage(browser, 390);
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: () => [200, { client_secret: 'cs_test_secret_123' }] });
      await toPayPage(page);
      await page.waitForFunction(() => window.__mounted, null, { timeout: 8000 });
      check(new URL(page.url()).pathname === '/pago/mini', 'C1 /pricing?plan=mini lleva a la página de pago /pago/mini', page.url());
      check(await page.evaluate(() => window.__mounted) === 'cs_test_secret_123', 'C1 el checkout se monta con el client_secret de la sesión');
      check(log.sessions.length === 1 && log.sessions[0].body.embedded === true && !('email' in log.sessions[0].body) && log.sessions[0].body.plan === 'mini',
        'C1 una sola sesión, pedida al entrar, con embedded:true y el plan, SIN email (lo pide Stripe)', log.sessions);
      check(await page.evaluate(() => window.__stripePk) === 'pk_test_fake', 'C1 Stripe.js recibe la clave de /payments/config');
      check(await page.locator('[data-testid="embedded-checkout"]').count() === 0 && await page.locator('[role="dialog"]').count() === 0, 'C1 sin panel modal: va en la página');
      check(await page.evaluate(() => !!document.querySelector('[data-fake-stripe]')?.closest('main')), 'C1 el formulario de Stripe está dentro de <main>');
      check((await page.locator('main').innerText()).includes('Pago seguro con Stripe · Nokfi nunca ve tu tarjeta'), 'C1 línea de confianza');
      check(await page.locator('#pricing-email').count() === 0 && await page.getByRole('button', { name: 'Cambiar' }).count() === 0, 'C1 /pago ya no tiene campo de email propio ni «Cambiar»');
      if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 's18-pagina-390-dark.png') });
      check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'C1 cabe a 390 px sin scroll horizontal');
      check(log.checkoutHits === 0 && new URL(page.url()).pathname === '/pago/mini', 'C1 no sale de Nokfi');
      // Al salir de la página el checkout se destruye (solo una instancia viva).
      await page.getByRole('link', { name: 'Volver a los planes' }).click();
      await page.waitForURL(/\/pricing$/, { timeout: 5000 });
      check(await page.evaluate(() => window.__destroyed) === 1 && await page.locator('[data-fake-stripe]').count() === 0, 'C1 al volver a los planes el checkout se destruye');
      await page.getByRole('button', { name: 'Elegir plan' }).first().click();
      await page.waitForFunction(() => document.querySelectorAll('[data-fake-stripe]').length === 1, null, { timeout: 8000 });
      check(log.sessions.length === 2, 'C1 volver a entrar abre otra sesión (una sola instancia)');
      await page.context().close();
    }

    // C2 — Stripe.js bloqueado → redirección de siempre (sesión sin embedded y sin email).
    {
      const page = await newPage(browser, 1280);
      const warns = []; page.on('console', m => { if (m.type() === 'warning') warns.push(m.text()); });
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'abort',
        session: (b) => (b.embedded ? [200, { client_secret: 'cs_test_x' }] : [200, { checkout_url: CHECKOUT_URL }, 800]) });
      await toPayPage(page);
      await page.getByText('Te llevamos a la página de pago de Stripe').waitFor({ timeout: 8000 });
      check(true, 'C2 aviso «te llevamos a la página de pago de Stripe»');
      await page.waitForURL(CHECKOUT_URL, { timeout: 8000 });
      check(page.url() === CHECKOUT_URL && log.checkoutHits === 1, 'C2 redirección a checkout_url');
      check(log.stripeJs >= 1, 'C2 se intentó cargar Stripe.js');
      check(log.sessions.length === 2 && log.sessions[0].body.embedded === true && !('embedded' in log.sessions[1].body) && !('email' in log.sessions[1].body),
        'C2 la segunda sesión va SIN embedded y sin email (Stripe lo pide en su página)', log.sessions);
      check(warns.some(w => w.includes('[Nokfi] Pago integrado no disponible') && w.includes('Stripe.js no cargó')),
        'C2 la consola dice por qué se usa la página de Stripe', warns);
      await page.context().close();
    }

    // C3 — error de negocio del backend: sin respaldo.
    {
      const page = await newPage(browser, 1280);
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: () => [400, { error: 'invalid_plan' }] });
      await toPayPage(page);
      await page.locator('[data-testid="pay-checkout"] [role="alert"]').waitFor({ timeout: 8000 });
      check(await page.locator('[data-fake-stripe]').count() === 0, 'C3 no se monta el checkout');
      const msg = await page.locator('[data-testid="pay-checkout"] [role="alert"]').innerText().catch(() => '');
      check(msg.trim().length > 5, 'C3 el error del backend se pinta en el bloque del pago', msg);
      check(log.sessions.length === 1 && log.checkoutHits === 0, 'C3 sin respaldo: una sola sesión y sin redirección', log.sessions);
      check(await page.getByRole('button', { name: 'Reintentar' }).isEnabled(), 'C3 se puede reintentar');
      await page.context().close();
    }

    // C4 — sin clave publicable: redirección directa.
    {
      const page = await newPage(browser, 1280);
      const log = await setup(page, { pk: null, stripe: 'ok', session: (b) => (b.embedded ? [200, { client_secret: 'x' }] : [200, { checkout_url: CHECKOUT_URL }]) });
      await toPayPage(page);
      await page.waitForURL(CHECKOUT_URL, { timeout: 8000 });
      check(log.sessions.length === 1 && !('embedded' in log.sessions[0].body) && !('email' in log.sessions[0].body) && log.stripeJs === 0, 'C4 sin clave: sesión sin embedded ni email, sin Stripe.js y redirección', log);
      await page.context().close();
    }

    // C5 — cuenta bloqueada: cerrar el panel deja el aviso sin salir de la pantalla.
    {
      const page = await newPage(browser, 390);
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: () => [200, { client_secret: 'cs_test_resume' }] });
      await page.goto(`http://127.0.0.1:${WEB}/login`, { waitUntil: 'networkidle' });
      await page.fill('#login-email', 'cliente@ejemplo.com');
      await page.fill('#login-key', 'ABCD-EF01-2345-6789');
      await page.fill('#login-password', 'Contraseña-larga-123');
      await page.click('form button[type="submit"]');
      await page.getByText('Tu cuenta está bloqueada').waitFor({ timeout: 5000 });
      await page.getByRole('button', { name: 'Pagar y reanudar' }).click();
      await page.waitForFunction(() => window.__mounted === 'cs_test_resume', null, { timeout: 8000 });
      check(log.sessions.length === 1 && log.sessions[0].path === '/payments/stripe/resume-checkout' && log.sessions[0].body.embedded === true && log.sessions[0].body.plan === 'pro',
        'C5 resume-checkout con embedded:true y el plan actual', log.sessions);
      await checkModal(page, 'C5', 390);
      await page.keyboard.press('Escape');
      await page.locator('[data-testid="embedded-checkout"]').waitFor({ state: 'detached', timeout: 3000 });
      check(await page.evaluate(() => window.__destroyed) === 1, 'C5 Escape cierra y destruye el checkout');
      check(await page.evaluate(() => document.body.style.overflow) !== 'hidden', 'C5 el fondo vuelve a hacer scroll');
      check(await page.getByText('Pago cancelado: no se ha cobrado nada y tu cuenta sigue bloqueada.').isVisible(), 'C5 aviso de pago cancelado');
      check(await page.getByText('Tu cuenta está bloqueada').isVisible() && await page.getByRole('button', { name: 'Pagar y reanudar' }).isEnabled(),
        'C5 sigue en la pantalla de cuenta bloqueada, con el botón activo');
      check(await page.getByRole('radio', { name: /Pro/ }).getAttribute('aria-checked') === 'true', 'C5 el plan sigue elegido');
      await page.context().close();
    }

    // C6 — packs de créditos en Configuración (sesión simulada).
    {
      const page = await newPage(browser, 1280);
      await page.addInitScript(() => { try { sessionStorage.setItem('nokfi_session_token', 'tok_test'); localStorage.setItem('nokfi_theme', 'light'); } catch { /* */ } });
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: () => [200, { client_secret: 'cs_test_pack' }] });
      await page.goto(`http://127.0.0.1:${WEB}/app/configuracion?s=plan`, { waitUntil: 'networkidle' });
      const buy = page.getByRole('button', { name: /Comprar créditos: 50 créditos/ });
      await buy.waitFor({ timeout: 8000 });
      await buy.click();
      await page.waitForFunction(() => window.__mounted === 'cs_test_pack', null, { timeout: 8000 });
      check(log.sessions.length === 1 && log.sessions[0].path === '/payments/stripe/credit-checkout' && log.sessions[0].body.embedded === true && log.sessions[0].body.pack === 'p50',
        'C6 credit-checkout con embedded:true y el pack', log.sessions);
      check((await page.locator('[data-testid="embedded-checkout"]').innerText()).includes('50 créditos'), 'C6 el panel dice qué pack se paga');
      if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 's18-panel-1280-light.png') });
      await checkModal(page, 'C6', 1280);
      await page.keyboard.press('Escape');
      await page.locator('[data-testid="embedded-checkout"]').waitFor({ state: 'detached', timeout: 3000 });
      check(await page.evaluate(() => window.__destroyed) === 1, 'C6 Escape cierra y destruye el checkout');
      check(await page.evaluate(() => document.body.style.overflow) !== 'hidden', 'C6 el fondo vuelve a hacer scroll');
      check(await page.getByText('Compra cancelada: no se ha cobrado nada.').isVisible(), 'C6 aviso de compra cancelada (como credits=cancelled)');
      check(await buy.isEnabled() && page.url().includes('/app/configuracion'), 'C6 los botones de los packs vuelven a estar activos');
      // Se puede volver a abrir (solo una instancia viva) y cerrar con el botón.
      await buy.click();
      await page.waitForFunction(() => document.querySelectorAll('[data-fake-stripe]').length === 1, null, { timeout: 8000 });
      check(log.sessions.length === 2, 'C6 volver a comprar abre otra sesión');
      await page.click('[data-testid="embedded-checkout"] button[aria-label="Cerrar el pago"]');
      await page.locator('[data-testid="embedded-checkout"]').waitFor({ state: 'detached', timeout: 3000 });
      check(await page.evaluate(() => window.__destroyed) === 2, 'C6 el botón «Cerrar el pago» también lo destruye');
      await page.context().close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log(failures ? `\n${failures} fallo(s).` : '\nTodo OK.');
  process.exit(failures ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
