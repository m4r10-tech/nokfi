/**
 * S18b — Página de pago del alta (/pago/:plan) en el navegador, sin backend ni Stripe:
 * se sirve dist/ (las rutas que no son archivos, como /pago/*, van a index.html, igual que
 * la regla de la SPA de Nginx) y TODO /api/** y js.stripe.com se simulan con page.route.
 *   B1  /pricing ya no lleva la caja del email; «Elegir plan» lleva a /pago/<plan>
 *   B2  /pricing?plan=pro → /pago/pro (replace)
 *   B3  /pricing?plan=mini&cancelled=true → /pago/mini con el aviso de pago cancelado
 *   B3b vuelta con cancelled y sin Stripe.js → se queda con «Reintentar» (sin bucle); «Reintentar» → Stripe
 *   B4  /pago/pro: logo, «Nokfi Pro · 20 €/mes», línea de cobro, «Pago seguro con Stripe», aceptación
 *       legal («Al suscribirte…»), sin campo de email propio, «Volver a los planes», título, noindex,
 *       foco en el título, dos columnas en escritorio
 *   B5  /pago/mini: 14 días gratis
 *   B7  S18d: al entrar se monta el checkout EN LA PÁGINA (sin role=dialog), embedded:true, SIN email, checkout_start
 *   B9  Stripe.js abortado → aviso, redirección a checkout_url (sesión sin embedded ni email), console.warn
 *       y «atrás» desde Stripe no vuelve a /pago (location.replace)
 *   B10 error del backend (429…) → mensaje en el bloque del pago y «Reintentar», sin respaldo
 *   B20 S18d: la sesión se pide al cargar, sin interacción; esqueleto desde el primer instante
 *       (catálogo y sesión lentos), quieto con prefers-reduced-motion
 *   B11 plan que no existe (y /pago a secas) → /pricing
 *   B12 390 px sin scroll horizontal (es, de, pl; claro y oscuro), antes y después de montar
 *   B13 idioma: /en/pricing → /en/pago/<plan> en inglés (locale=en, «Back» a /en/pricing), también
 *       ?plan= y el cancel_url de /en; y al revés, navegador en inglés en /pricing → /pago en castellano
 *   B14 foco: al entrar, en el título; tras un error del backend o «Reintentar», en el bloque del pago
 *   B15 cambiar de idioma con el pago montado lo rehace con el idioma nuevo (una sola instancia)
 *   B16 fase de error: «Reintentar» vuelve a montar
 *   B17 si el catálogo no carga, la página sigue teniendo <h1> y no pide sesión
 *   B19 el contenedor del formulario de Stripe tiene el radio de .card (14 px) y recorta el iframe
 *   B21 API de planes caída con el plan ya conocido (HTML de /pricing): el pago sigue apareciendo
 *   B22 checkout_start una vez por visita (no al cambiar de idioma ni con «Reintentar»; sí al recargar)
 *   B23 línea «Te enviaremos tu clave de licencia al email…» en el resumen (6 idiomas, 390/1280, claro/oscuro)
 *   B18 los planes de la landing (/home y /en) llevan directos a /pago/<plan> y /en/pago/<plan>, sin pasar por /pricing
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
    if (p === '/payments/plans') return opts.plansFail ? json(route, 500, { error: 'internal_error' }) : json(route, 200, PLANS);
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

/** `lang`: idioma guardado (nokfi_lang); `browser`: idioma del navegador sin nada guardado. */
async function newPage(browser, { width = 1280, lang = 'es', theme = 'dark', browserLocale = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 860 }, locale: browserLocale || lang, colorScheme: theme, serviceWorkers: 'block' });
  await ctx.addInitScript(([l, th]) => { try { if (l) localStorage.setItem('nokfi_lang', l); localStorage.setItem('nokfi_theme', th); } catch { /* */ } }, [browserLocale ? null : lang, theme]);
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

    // B3b — vuelta de Stripe (?cancelled=true) con Stripe.js bloqueado: NO vuelve a salir sola a Stripe (sería un bucle).
    {
      const page = await newPage(browser);
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'abort',
        session: (b) => (b.embedded ? [200, { client_secret: 'cs_test_x' }] : [200, { checkout_url: CHECKOUT_URL }]) });
      await page.goto(url('/pricing?plan=pro&cancelled=true'), { waitUntil: 'networkidle' });
      await page.getByText('El formulario de pago no ha cargado').waitFor({ timeout: 8000 });
      await page.waitForTimeout(500);
      const txt3b = await page.locator('[data-testid="inline-checkout"]').innerText();
      check(/Pulsa «Reintentar» para intentarlo ahora/.test(txt3b) && !/unos minutos/.test(txt3b),
        'B3b el texto invita a reintentar ya (no «inténtalo en unos minutos»)', txt3b);
      check(log.checkoutHits === 0 && path_(page) === '/pago/pro' && log.sessions.every(x => x.embedded === true),
        'B3b al volver con cancelled y sin Stripe.js se queda en /pago con el error (sin redirección automática)', { hits: log.checkoutHits, s: log.sessions, u: page.url() });
      await page.getByRole('button', { name: 'Reintentar' }).click();
      await page.waitForURL(CHECKOUT_URL, { timeout: 8000 });
      check(log.checkoutHits === 1 && !('embedded' in log.sessions[log.sessions.length - 1]), 'B3b «Reintentar» sí lleva a la página de Stripe (sesión sin embedded)', log.sessions);
      await page.context().close();
    }

    // B4 + B7 + B20 — la página de Pro: el pago se monta solo al entrar, sin email propio.
    {
      const page = await newPage(browser, { width: 1280, theme: 'dark' });
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: OK_SESSION });
      let inputs = 0;
      await page.exposeFunction('__nkInput', () => { inputs++; });
      await page.addInitScript(() => { for (const ev of ['keydown', 'pointerdown', 'mousedown', 'touchstart']) window.addEventListener(ev, () => window.__nkInput?.(), true); });
      await page.goto(url('/pago/pro'), { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.__mounted, null, { timeout: 8000 });
      const h1 = norm(await page.locator('main h1').innerText());
      check(h1 === 'Nokfi Pro · 20 €/mes', 'B4 «Nokfi Pro · 20 €/mes»', h1);
      check(await page.locator('main img[src="/favicon.svg"]').count() === 1, 'B4 logo de Nokfi');
      const main = norm(await page.locator('main').innerText());
      check(main.includes('Se cobra cada mes. Cancela cuando quieras.'), 'B4 línea de cobro y cancelación');
      check(main.includes('Pago seguro con Stripe · Nokfi nunca ve tu tarjeta'), 'B4 «Pago seguro con Stripe · Nokfi nunca ve tu tarjeta»');
      check(main.includes('Al suscribirte aceptas los') && await page.locator('main a[href="/terminos"]').count() === 1
        && await page.locator('main a[href="/encargo-tratamiento"]').count() === 1 && await page.locator('main a[href="/privacidad"]').count() === 1,
      'B4 aceptación legal sin nuestro botón («Al suscribirte aceptas…», con los 3 enlaces)', main);
      check(await page.locator('#pricing-email').count() === 0 && await page.locator('[data-testid="pay-email"]').count() === 0
        && await page.getByRole('button', { name: /Continuar al pago seguro/ }).count() === 0 && await page.getByRole('button', { name: 'Cambiar' }).count() === 0,
      'B4 ya no hay campo de email propio, ni «Continuar al pago seguro», ni la fila «Tu email … Cambiar»');
      check(!main.includes('14 días gratis'), 'B4 Pro no promete prueba gratis');
      check(await page.getByRole('link', { name: 'Volver a los planes' }).getAttribute('href') === '/pricing', 'B4 «Volver a los planes» → /pricing');
      check(await page.title() === 'Pago seguro — Nokfi', 'B4 título de la pestaña', await page.title());
      check(/noindex/.test(await page.locator('meta[name="robots"]').getAttribute('content') || ''), 'B4 noindex');
      check(await page.evaluate(() => document.activeElement?.id) === 'pay-title', 'B4 el foco empieza en el título (no en <body>)', await page.evaluate(() => document.activeElement?.tagName));
      check(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle) === 'none', 'B4 el título con el foco no pinta anillo');
      check(await page.getByRole('button', { name: /cambiar de plan/i }).count() === 0, 'B4 no hay cambio de plan en la página');

      // B7/B20 — al entrar, sin tocar nada, se pide la sesión SIN email y se monta en la página.
      check(inputs === 0 && log.sessions.length === 1, 'B20 la sesión se pide al cargar la página, sin ninguna interacción', { inputs, n: log.sessions.length });
      check(await page.evaluate(() => window.__mounted) === 'cs_test_secret_page', 'B7 el checkout se monta con el client_secret');
      check(log.sessions[0].embedded === true && !('email' in log.sessions[0]) && log.sessions[0].plan === 'pro' && log.sessions[0].locale === 'es',
        'B7 una sesión con embedded:true, el plan y el idioma, SIN email (lo pide Stripe)', log.sessions);
      check(await page.locator('[role="dialog"]').count() === 0 && await page.locator('[data-testid="embedded-checkout"]').count() === 0, 'B7 sin diálogo: no es un modal');
      check(await page.evaluate(() => !!document.querySelector('[data-fake-stripe]')?.closest('main')), 'B7 el formulario de Stripe está en la página (dentro de <main>)');
      check(await page.evaluate(() => document.body.style.overflow) !== 'hidden', 'B7 la página sigue haciendo scroll');
      check(await page.evaluate(() => { const m = document.querySelector('[data-testid="embedded-checkout-mount"]'); const st = m && getComputedStyle(m); return !!st && st.borderTopLeftRadius === '14px' && st.overflow === 'hidden'; }),
        'B19 el formulario de Stripe lleva las esquinas de las tarjetas de Nokfi (14 px, recortado)');
      check(await page.evaluate(() => { const h = document.querySelector('main h1').getBoundingClientRect(), m = document.querySelector('[data-testid="embedded-checkout-mount"]').getBoundingClientRect(); return h.right <= m.left && Math.abs(h.top - m.top) < 200; }),
        'B4 escritorio: dos columnas (resumen a la izquierda, pago a la derecha)');
      await page.waitForTimeout(200);
      check(log.events.some(e => e.name === 'checkout_start'), 'B7 track(checkout_start)', log.events);
      check(log.checkoutHits === 0 && path_(page) === '/pago/pro', 'B7 no sale de Nokfi');
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'pago-1280-oscuro-pago.png'), fullPage: true });
      await page.context().close();
    }

    // B20 — el esqueleto se ve desde el primer instante (catálogo y sesión lentos) y la sesión no espera a nada del usuario.
    {
      const page = await newPage(browser, { theme: 'light' });
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: () => [200, { client_secret: 'cs_test_slow' }, 1500] });
      await page.route('**/api/payments/plans', async (route) => {
        await new Promise(r => setTimeout(r, 1000));
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(PLANS) });
      });
      const t0 = Date.now();
      let tReq = 0;
      page.on('request', r => { if (r.url().includes('/payments/stripe/create-checkout') && !tReq) tReq = Date.now() - t0; });
      await page.goto(url('/pago/max'), { waitUntil: 'domcontentloaded' });
      await page.locator('[data-testid="checkout-skeleton"]').first().waitFor({ state: 'visible', timeout: 3000 });
      const early = await page.locator('main h1').count() === 1 && await page.locator('#pay-title').count() === 0 && await page.locator('[data-testid="checkout-skeleton"]').isVisible();
      check(early, 'B20 mientras llega el catálogo ya se ve el <h1> y el esqueleto del pago');
      check(await page.locator('[data-testid="pay-checkout"] [role="status"]').count() === 0, 'B20 el esqueleto previo (catálogo cargando) no se anuncia: un solo «Cargando…» para el lector');
      await page.waitForFunction(() => !!document.querySelector('#pay-title'), null, { timeout: 5000 });
      await page.waitForTimeout(300);
      const during = await page.locator('[data-testid="inline-checkout"] [data-testid="checkout-skeleton"]').isVisible().catch(() => false);
      const busy = await page.locator('[data-testid="inline-checkout"] [role="status"][aria-busy="true"]').innerText().catch(() => '');
      check(during && /Cargando el formulario de pago/.test(busy), 'B20 mientras se crea la sesión: esqueleto con «Cargando el formulario de pago…» (role=status)', busy);
      check(await page.locator('[data-testid="pay-checkout"] [role="status"]').count() === 1, 'B20 un solo role=status en el bloque del pago');
      await page.waitForFunction(() => window.__mounted === 'cs_test_slow', null, { timeout: 8000 });
      check(await page.locator('[data-testid="checkout-skeleton"]').count() === 0, 'B20 montado el formulario, el esqueleto desaparece');
      check(tReq > 0 && tReq < 4000 && log.sessions.length === 1 && !('email' in log.sessions[0]), `B20 la sesión se pide nada más llegar el catálogo (a los ${tReq} ms), sin email`, { tReq, s: log.sessions });
      await page.context().close();
    }
    // B20 — con prefers-reduced-motion el esqueleto no se anima.
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 860 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
      await ctx.addInitScript(() => { try { localStorage.setItem('nokfi_lang', 'es'); } catch { /* */ } });
      const page = await ctx.newPage();
      await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: () => [200, { client_secret: 'cs_test_rm' }, 2000] });
      await page.goto(url('/pago/pro'), { waitUntil: 'domcontentloaded' });
      await page.locator('[data-testid="checkout-skeleton"] .skeleton').first().waitFor({ timeout: 5000 });
      const anim = await page.evaluate(() => { const e = document.querySelector('[data-testid="checkout-skeleton"] .skeleton'); const st = getComputedStyle(e); return { d: st.animationDuration, n: st.animationIterationCount }; });
      check(anim.n === '1' && parseFloat(anim.d) < 0.01, 'B20 prefers-reduced-motion: el esqueleto queda quieto', anim);
      await ctx.close();
    }

    // B5 — Mini: 14 días gratis.
    {
      const page = await newPage(browser, { theme: 'light' });
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: OK_SESSION });
      await page.goto(url('/pago/mini'), { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.__mounted, null, { timeout: 8000 });
      const h1 = norm(await page.locator('main h1').innerText());
      const main = norm(await page.locator('main').innerText());
      check(h1 === 'Nokfi Mini · 5 €/mes', 'B5 «Nokfi Mini · 5 €/mes»', h1);
      check(main.includes('14 días gratis') && main.includes('Incluye 14 días gratis: hoy no se cobra nada.'), 'B5 Mini muestra los 14 días gratis');
      check(log.sessions.length === 1 && log.sessions[0].plan === 'mini' && !('email' in log.sessions[0]), 'B5 Mini: el pago se monta solo, sin email', log.sessions);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'pago-1280-claro-mini.png'), fullPage: true });
      await page.context().close();
    }

    // B9 — Stripe.js bloqueado → redirección de siempre (sin email: lo pide Stripe), sin dejar /pago en el historial.
    {
      const page = await newPage(browser);
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'abort',
        session: (b) => (b.embedded ? [200, { client_secret: 'cs_test_x' }] : [200, { checkout_url: CHECKOUT_URL }, 800]) });
      await page.goto(url('/pricing'), { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: 'Elegir plan' }).nth(1).click();
      await page.getByText('Te llevamos a la página de pago de Stripe').waitFor({ timeout: 8000 });
      check(true, 'B9 aviso «te llevamos a la página de pago de Stripe»');
      await page.waitForURL(CHECKOUT_URL, { timeout: 8000 });
      check(page.url() === CHECKOUT_URL && log.checkoutHits === 1, 'B9 redirección a checkout_url');
      check(log.sessions.length === 2 && log.sessions[0].embedded === true && !('embedded' in log.sessions[1]) && log.sessions.every(x => !('email' in x)),
        'B9 la segunda sesión va SIN embedded, y ninguna lleva email', log.sessions);
      check(page.warns.some(w => w.includes('[Nokfi] Pago integrado no disponible') && w.includes('Motivo:') && w.includes('Stripe.js no cargó')), 'B9 console.warn con el motivo', page.warns);
      await page.goBack();
      await page.waitForTimeout(800);
      check(path_(page) === '/pricing' && log.checkoutHits === 1, 'B9 «atrás» desde Stripe vuelve a /pricing (location.replace: /pago no se queda en el historial, sin bucle)', page.url());
      await page.context().close();
    }

    // B10 — error del backend al crear la sesión: mensaje y «Reintentar», sin respaldo.
    {
      const page = await newPage(browser);
      let n = 0;
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: () => (++n === 1 ? [429, { error: 'rate_limited' }] : [200, { client_secret: 'cs_test_after429' }]) });
      await page.goto(url('/pago/max'), { waitUntil: 'networkidle' });
      await page.locator('[data-testid="pay-checkout"] [role="alert"]').waitFor({ timeout: 8000 });
      const msg = norm(await page.locator('[data-testid="pay-checkout"] [role="alert"]').innerText());
      check(msg.length > 5 && !/undefined/.test(msg), 'B10 el error del backend se pinta en el bloque del pago', msg);
      check(log.sessions.length === 1 && log.checkoutHits === 0 && !page.warns.some(w => w.includes('[Nokfi]')), 'B10 sin respaldo: una sola sesión, sin redirección ni aviso', log.sessions);
      check(await page.evaluate(() => document.activeElement?.getAttribute('data-testid')) === 'pay-checkout', 'B14 tras un error del backend, el foco va al bloque del pago (no a <body>)', await page.evaluate(() => document.activeElement?.tagName));
      await page.getByRole('button', { name: 'Reintentar' }).click();
      await page.waitForFunction(() => window.__mounted === 'cs_test_after429', null, { timeout: 8000 });
      check(log.sessions.length === 2 && await page.locator('[data-fake-stripe]').count() === 1, 'B10 «Reintentar» vuelve a pedir la sesión y monta el pago');
      check(await page.evaluate(() => document.activeElement?.getAttribute('data-testid')) === 'pay-checkout', 'B14 tras «Reintentar», el foco sigue en el bloque del pago');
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

    // B13 — el idioma de la página de la que se viene.
    {
      // Navegador en castellano, sin idioma guardado, leyendo /en/pricing.
      const page = await newPage(browser, { browserLocale: 'es-ES' });
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: OK_SESSION });
      await page.goto(url('/en/pricing'), { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: 'Choose plan' }).nth(1).click();
      await page.waitForURL(/\/en\/pago\/pro$/, { timeout: 5000 });
      await page.waitForFunction(() => window.__mounted, null, { timeout: 8000 });
      check(path_(page) === '/en/pago/pro', 'B13 /en/pricing → «Choose plan» → /en/pago/pro', page.url());
      check(norm(await page.locator('main h1').innerText()) === 'Nokfi Pro · €20/mo', 'B13 la página sale en inglés', await page.locator('main h1').innerText());
      check(await page.getByRole('link', { name: 'Back to plans' }).getAttribute('href') === '/en/pricing', 'B13 «Back to plans» → /en/pricing');
      check(await page.evaluate(() => document.documentElement.lang) === 'en' && await page.title() === 'Secure payment — Nokfi', 'B13 <html lang="en"> y título en inglés');
      check(norm(await page.locator('main').innerText()).includes('By subscribing you accept the'), 'B13 la aceptación legal sale en inglés');
      check(log.sessions.length === 1 && log.sessions[0].locale === 'en' && !('email' in log.sessions[0]), 'B13 Stripe recibe locale=en (sin email)', log.sessions);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'en-pago-1280-oscuro-pago.png'), fullPage: true });
      // ?plan= y la vuelta de Stripe en inglés.
      await page.goto(url('/en/pricing?plan=mini&cancelled=true'), { waitUntil: 'networkidle' });
      await page.waitForURL(/\/en\/pago\/mini/, { timeout: 5000 });
      await page.getByText('Payment cancelled: nothing was charged').waitFor({ timeout: 5000 });
      check(path_(page) === '/en/pago/mini', 'B13 /en/pricing?plan=mini&cancelled=true → /en/pago/mini con el aviso en inglés', page.url());
      await page.goto(url('/en/pricing?plan=max'), { waitUntil: 'networkidle' });
      await page.waitForURL(/\/en\/pago\/max$/, { timeout: 5000 });
      check(path_(page) === '/en/pago/max', 'B13 /en/pricing?plan=max → /en/pago/max');
      await page.goto(url('/en/pago/premium'), { waitUntil: 'networkidle' });
      await page.waitForURL(/\/en\/pricing$/, { timeout: 5000 }).catch(() => {});
      check(path_(page) === '/en/pricing', 'B13 /en/pago/<plan inexistente> → /en/pricing', page.url());
      await page.context().close();
    }
    for (const theme of ['light', 'dark']) {
      if (!SHOTS) break;
      for (const width of [390, 1280]) {
        const page = await newPage(browser, { width, browserLocale: 'en-GB', theme });
        await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: OK_SESSION });
        await page.goto(url('/en/pago/pro'), { waitUntil: 'networkidle' });
        await page.waitForFunction(() => window.__mounted, null, { timeout: 8000 });
        await page.screenshot({ path: path.join(SHOTS, `en-pago-${width}-${theme === 'dark' ? 'oscuro' : 'claro'}-pago.png`), fullPage: true });
        await page.context().close();
      }
    }
    {
      // Al revés: navegador en inglés, sin idioma guardado, leyendo /pricing (castellano).
      const page = await newPage(browser, { browserLocale: 'en-GB' });
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: OK_SESSION });
      await page.goto(url('/pricing'), { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: 'Elegir plan' }).nth(1).click();
      await page.waitForURL(/\/pago\/pro$/, { timeout: 5000 });
      await page.waitForFunction(() => window.__mounted, null, { timeout: 8000 });
      check(path_(page) === '/pago/pro', 'B13 /pricing → /pago/pro', page.url());
      check(norm(await page.locator('main h1').innerText()) === 'Nokfi Pro · 20 €/mes', 'B13 con el navegador en inglés, /pago sale en castellano como /pricing');
      check(await page.getByRole('link', { name: 'Volver a los planes' }).getAttribute('href') === '/pricing', 'B13 «Volver a los planes» → /pricing');
      check(log.sessions[0]?.locale === 'es', 'B13 Stripe recibe locale=es', log.sessions);
      await page.context().close();
    }

    // B15 — cambiar de idioma con el pago montado.
    {
      const page = await newPage(browser);
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: OK_SESSION });
      await page.goto(url('/pago/pro'), { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.__mounted, null, { timeout: 8000 });
      await page.locator('header select').first().selectOption('en');
      await page.waitForURL(/\/en\/pago\/pro$/, { timeout: 5000 });
      await page.waitForFunction(() => window.__destroyed === 1 && document.querySelectorAll('[data-fake-stripe]').length === 1, null, { timeout: 8000 }).catch(() => {});
      check(await page.evaluate(() => window.__destroyed) === 1 && await page.locator('[data-fake-stripe]').count() === 1, 'B15 a inglés: se destruye el pago y queda una sola instancia', await page.evaluate(() => window.__destroyed));
      check(log.sessions.length === 2 && log.sessions[1].locale === 'en' && !('email' in log.sessions[1]), 'B15 la sesión nueva va con locale=en (sin email)', log.sessions);
      check(norm(await page.locator('main h1').innerText()) === 'Nokfi Pro · €20/mo' && path_(page) === '/en/pago/pro', 'B15 sigue en el pago, ahora en /en/pago/pro y en inglés');
      await page.locator('header select').first().selectOption('de');
      await page.waitForFunction(() => window.__destroyed === 2 && document.querySelectorAll('[data-fake-stripe]').length === 1, null, { timeout: 8000 }).catch(() => {});
      check(log.sessions.length === 3 && log.sessions[2].locale === 'de' && await page.locator('[data-fake-stripe]').count() === 1, 'B15 a alemán: otra sesión con locale=de, una sola instancia', log.sessions.map(x => x.locale));
      await page.context().close();
    }

    // B16 — fase de error con «Reintentar».
    {
      const page = await newPage(browser);
      let n = 0;
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: () => (++n === 1 ? [200, {}] : [200, { client_secret: 'cs_test_retry' }]) });
      await page.goto(url('/pago/pro'), { waitUntil: 'networkidle' });
      await page.getByText('No se ha podido cargar el pago').waitFor({ timeout: 8000 });
      const retry = page.getByRole('button', { name: 'Reintentar' });
      check(await retry.count() === 1, 'B16 la fase de error ofrece «Reintentar»');
      await retry.click();
      await page.waitForFunction(() => window.__mounted === 'cs_test_retry', null, { timeout: 8000 });
      check(log.sessions.length === 2 && !('email' in log.sessions[1]) && log.sessions[1].embedded === true, 'B16 «Reintentar» vuelve a montar (otra sesión incrustada, sin email)', log.sessions);
      check(await page.evaluate(() => document.activeElement?.getAttribute('data-testid')) === 'pay-checkout', 'B14 tras «Reintentar», el foco va al bloque del pago (no a <body>)', await page.evaluate(() => document.activeElement?.tagName));
      check(await page.locator('[data-fake-stripe]').count() === 1, 'B16 una sola instancia');
      await page.context().close();
    }

    // B17 — el catálogo no carga.
    {
      const page = await newPage(browser);
      const log17 = await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: OK_SESSION, plansFail: true });
      await page.goto(url('/pago/pro'), { waitUntil: 'networkidle' });
      await page.locator('main [role="alert"]').waitFor({ timeout: 5000 });
      check(await page.locator('main h1').count() === 1 && norm(await page.locator('main h1').innerText()) === 'Pago seguro', 'B17 sin catálogo hay un <h1> («Pago seguro»)');
      check(path_(page) === '/pago/pro', 'B17 se queda en la página con el aviso');
      check(log17.sessions.length === 0 && log17.config === 0, 'B17 sin catálogo no se pide ninguna sesión de pago', log17);
      await page.context().close();
    }

    // B21 — la API de planes falla pero el plan ya se conoce (catálogo del HTML prerenderizado de /pricing):
    // la sección de pago se muestra y el formulario se monta (antes desaparecía sin aviso).
    {
      const page = await newPage(browser);
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: OK_SESSION, plansFail: true });
      await page.goto(url('/pricing'), { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: 'Elegir plan' }).nth(1).click();
      await page.waitForURL(/\/pago\/pro$/, { timeout: 5000 });
      const ok = await page.waitForFunction(() => window.__mounted, null, { timeout: 8000 }).then(() => true).catch(() => false);
      check(norm(await page.locator('main h1').innerText()) === 'Nokfi Pro · 20 €/mes', 'B21 con la API de planes caída, el plan sale del catálogo del HTML');
      check(ok && log.sessions.length === 1 && await page.locator('[data-testid="pay-checkout"]').isVisible(), 'B21 la sección de pago se muestra y el formulario se monta', log.sessions);
      await page.context().close();
    }

    // B22 — checkout_start («página de pago abierta») UNA vez por visita: ni al cambiar de idioma ni con «Reintentar».
    {
      const page = await newPage(browser);
      let failNext = false;
      const log = await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: () => (failNext ? (failNext = false, [200, {}]) : [200, { client_secret: 'cs_test_b22' }]) });
      const starts = () => log.events.filter(e => e.name === 'checkout_start').length;
      await page.goto(url('/pago/pro'), { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.__mounted, null, { timeout: 8000 });
      await page.waitForTimeout(300);
      check(starts() === 1, 'B22 al abrir /pago/pro se cuenta una página de pago abierta', starts());
      // Cambio de idioma con el formulario rehecho: no se vuelve a contar.
      await page.locator('header select').first().selectOption('en');
      await page.waitForFunction(() => window.__destroyed === 1 && document.querySelectorAll('[data-fake-stripe]').length === 1, null, { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(300);
      check(starts() === 1 && log.sessions.length === 2, 'B22 al cambiar de idioma el formulario se rehace pero NO se cuenta otra vez', { starts: starts(), s: log.sessions.length });
      // El siguiente cambio falla y se reintenta: tampoco cuenta.
      failNext = true;
      await page.locator('header select').first().selectOption('de');
      await page.getByRole('button', { name: 'Erneut versuchen' }).waitFor({ timeout: 8000 });
      await page.getByRole('button', { name: 'Erneut versuchen' }).click();
      await page.waitForFunction(() => document.querySelectorAll('[data-fake-stripe]').length === 1 && window.__destroyed >= 2, null, { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(300);
      check(starts() === 1 && log.sessions.length === 4 && await page.locator('[data-fake-stripe]').count() === 1, 'B22 con «Reintentar» tampoco se vuelve a contar (1 en toda la visita)', { starts: starts(), s: log.sessions.length });
      // Una visita nueva (recarga) sí cuenta.
      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.__mounted, null, { timeout: 8000 });
      await page.waitForTimeout(300);
      check(starts() === 2, 'B22 una recarga es otra visita: se cuenta otra vez', starts());
      await page.context().close();
    }

    // B23 — «Te enviaremos tu clave de licencia al email que pongas en el formulario.» en el resumen (390 y 1280, claro y oscuro).
    for (const [width, theme] of [[1280, 'dark'], [1280, 'light'], [390, 'dark'], [390, 'light']]) {
      const page = await newPage(browser, { width, theme });
      await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: OK_SESSION });
      await page.goto(url('/pago/pro'), { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.__mounted, null, { timeout: 8000 });
      const line = page.locator('[data-testid="pay-key-email"]');
      const txt = norm(await line.innerText().catch(() => ''));
      const geo = await page.evaluate(() => {
        const l = document.querySelector('[data-testid="pay-key-email"]').getBoundingClientRect(), h = document.querySelector('#pay-title').getBoundingClientRect(),
          m = document.querySelector('[data-testid="embedded-checkout-mount"]').getBoundingClientRect();
        return { inView: l.left >= 0 && l.right <= window.innerWidth, belowTitle: l.top >= h.bottom, oneCol: window.innerWidth < 768 ? l.bottom <= m.top : l.right <= m.left };
      });
      check(txt === 'Te enviaremos tu clave de licencia al email que pongas en el formulario.' && await line.isVisible() && geo.inView && geo.belowTitle && geo.oneCol && await noHScroll(page),
        `B23 ${width} px ${theme}: la línea de la clave por email sale en el resumen, sin romper el layout`, { txt, geo });
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `pago-linea-email-${width}-${theme === 'dark' ? 'oscuro' : 'claro'}.png`), fullPage: true });
      await page.context().close();
    }
    for (const [lang, want] of [['en', 'We’ll send your license key to the email you enter in the form.'], ['fr', 'Nous vous enverrons votre clé de licence à l’adresse e-mail que vous indiquerez dans le formulaire.'],
      ['de', 'Wir schicken deinen Lizenzschlüssel an die E-Mail-Adresse, die du im Formular angibst.'], ['it', 'Ti invieremo la chiave di licenza all’email che inserirai nel modulo.'],
      ['pl', 'Klucz licencyjny wyślemy na adres e-mail, który podasz w formularzu.']]) {
      const page = await newPage(browser, { width: 390, lang });
      await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: OK_SESSION });
      await page.goto(url(lang === 'en' ? '/en/pago/mini' : '/pago/mini'), { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.__mounted, null, { timeout: 8000 });
      const txt = norm(await page.locator('[data-testid="pay-key-email"]').innerText().catch(() => ''));
      check(txt === want && await noHScroll(page), `B23 ${lang}: la línea sale traducida y sin scroll horizontal a 390 px`, txt);
      await page.context().close();
    }

    // B18 — los planes de la landing van directos a la página de pago (sin pasar por /pricing).
    for (const [start, lang, want] of [['/home', 'es', '/pago/mini'], ['/en', 'en', '/en/pago/mini']]) {
      const page = await newPage(browser, { lang });
      await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: OK_SESSION });
      const visited = [];
      page.on('framenavigated', f => { if (f === page.mainFrame()) visited.push(new URL(f.url()).pathname); });
      await page.goto(url(start), { waitUntil: 'networkidle' });
      await page.locator('#precios button').first().click();
      await page.waitForURL(u => new URL(u).pathname === want, { timeout: 8000 }).catch(() => {});
      check(path_(page) === want, `B18 ${start}: el plan de la landing lleva directo a ${want}`, page.url());
      check(!visited.some(v => /pricing/.test(v)), `B18 ${start}: no pasa por /pricing`, visited);
      await page.context().close();
    }

    // B12 — móvil 390 px: sin scroll horizontal (es, de, pl; claro y oscuro).
    for (const lang of ['es', 'de', 'pl']) {
      for (const theme of ['light', 'dark']) {
        const page = await newPage(browser, { width: 390, lang, theme });
        await setup(page, { pk: 'pk_test_fake', stripe: 'ok', session: () => [...OK_SESSION(), 400] }); // sin espera, el esqueleto dura 23 ms y a veces no se llega a ver
        await page.goto(url('/pago/mini'), { waitUntil: 'domcontentloaded' });
        await page.locator('[data-testid="checkout-skeleton"]').first().waitFor({ timeout: 5000 });
        const before = await noHScroll(page);
        await page.waitForFunction(() => window.__mounted, null, { timeout: 8000 });
        const order = await page.evaluate(() => {
          const h = document.querySelector('main h1').getBoundingClientRect(), f = document.querySelector('[data-testid="embedded-checkout-mount"]').getBoundingClientRect();
          return h.bottom <= f.top;
        });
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
