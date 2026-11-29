/**
 * S18 · T2b: paquetes de créditos de /pricing, visuales e interactivos.
 *   P1  `pricing.packsText` ya no existe (6 idiomas, código y scripts)
 *   P2  el HTML prerenderizado de /pricing y /en/pricing lleva los 3 paquetes con su precio
 *   P3  las tarjetas son <button> con nombre (créditos + precio), alcanzables con Tab, cursor de mano;
 *       la marca «más rentable» va en una sola, la de menor precio por crédito
 *   P4  sin sesión: pulsar una (ratón y teclado) sube a los planes con el aviso «Primero elige un plan» (aria-live)
 *   P5  con sesión: navega a /app/configuracion?s=plan&pack=<id> y Configuración resalta ese paquete (sin pagar)
 *   P6  a 390 px no hay scroll horizontal ni tarjetas fuera de la pantalla (claro y oscuro)
 * Usa la cuenta de ejemplo de backend/scripts/demo-account.js (BD temporal, sin IA ni Stripe) y el
 * `dist` ya compilado. Para /pricing se sirve el HTML prerenderizado (dist/pricing/index.html).
 * Uso: VITE_API_URL=/api npm run build && node test/s18-packs.e2e.cjs   (DEBUG=1 enseña los detalles)
 */
'use strict';

const fs = require('fs');
const path = require('path');

process.env.DEMO_PORT = process.env.DEMO_PORT || '4231';
process.env.DEMO_WEB_PORT = process.env.DEMO_WEB_PORT || '4232';
const { prepareDemo, CHROME, wait } = require('../../backend/scripts/demo-account');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');
const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const DEBUG = !!process.env.DEBUG;
const LANGS = ['es', 'en', 'fr', 'de', 'it', 'pl'];

let fail = 0;
const check = (label, ok, detail) => {
  if (ok) { if (DEBUG) console.log('✅', label); return; }
  fail++;
  console.log('❌', label, detail ? `\n     ${String(detail).slice(0, 1500)}` : '');
};

const eur = (n, locale) => Number(n).toLocaleString(locale, { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2 });

/* ── P1: la frase larga ya no está en ningún sitio ── */
function staticChecks() {
  const files = [];
  const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.(m?js|jsx|cjs)$/.test(f.name)) files.push(p); } };
  walk(path.join(ROOT, 'src')); walk(path.join(ROOT, 'scripts'));
  const hits = files.filter(f => fs.readFileSync(f, 'utf8').includes('packsText'));
  check('P1 packsText no aparece en src/ ni en scripts/', hits.length === 0, hits.join(', '));
  for (const l of LANGS) {
    const s = fs.readFileSync(path.join(ROOT, 'src/i18n', `${l}.js`), 'utf8');
    check(`P1 [${l}] sin packsText y con packBest/packPerCredit/packChooseFirst`, !s.includes('packsText') && /packBest:/.test(s) && /packPerCredit:/.test(s) && /packChooseFirst:/.test(s));
  }
}

/* ── P2: el prerender lleva los paquetes ── */
function prerenderChecks() {
  for (const [route, locale] of [['pricing', 'es-ES'], ['en/pricing', 'en']]) {
    const file = path.join(DIST, route, 'index.html');
    if (!fs.existsSync(file)) { check(`P2 existe dist/${route}/index.html`, false); continue; }
    const html = fs.readFileSync(file, 'utf8');
    const m = html.match(/<script type="application\/json" id="nokfi-packs">([^<]*)<\/script>/);
    check(`P2 /${route}: catálogo de paquetes en el HTML (<script id="nokfi-packs">)`, !!m, 'el prerender no pudo leer /api/payments/plans o no trae credit_packs');
    if (!m) continue;
    const packs = JSON.parse(m[1]);
    check(`P2 /${route}: 3 paquetes`, packs.length === 3, JSON.stringify(packs));
    const body = html.slice(html.indexOf('<div id="root"'));
    for (const p of packs) {
      const tag = (body.match(new RegExp(`<button[^>]*data-pack="${p.id}"[^>]*>`)) || [''])[0];
      const label = (tag.match(/aria-label="([^"]*)"/) || [])[1] || '';
      check(`P2 /${route}: tarjeta ${p.id} con ${p.credits} y ${eur(p.price_eur, locale)}`, label.includes(String(p.credits)) && label.includes(eur(p.price_eur, locale)), tag || 'no está la tarjeta');
    }
  }
}

async function newPage(browser, { token = null, lang = 'es', viewport = { width: 1280, height: 900 }, mobile = false, theme = 'dark', reducedMotion = 'reduce' } = {}) {
  const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 3 : 1, locale: 'es-ES', timezoneId: 'Europe/Madrid', reducedMotion, colorScheme: theme });
  await ctx.addInitScript(([tk, lg, th]) => { try { if (tk) sessionStorage.setItem('nokfi_session_token', tk); localStorage.setItem('nokfi_lang', lg); localStorage.setItem('nokfi_theme', th); } catch { /* nada */ } }, [token, lang, theme]);
  // /pricing y /en/pricing: el HTML prerenderizado, como lo sirve Nginx.
  await ctx.route(/\/(en\/)?pricing(\?.*)?$/, (route) => {
    const en = /\/en\/pricing/.test(route.request().url());
    route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync(path.join(DIST, en ? 'en/pricing' : 'pricing', 'index.html')) });
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && /hydrat|did not match|Minified React error #(418|419|423|425)/i.test(m.text())) errors.push(m.text()); });
  return { ctx, page, errors };
}

const cards = (page) => page.locator('#packs-title ~ div button[data-pack]');

async function main() {
  staticChecks();
  prerenderChecks();
  if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('Falta frontend/dist: ejecuta VITE_API_URL=/api npm run build');
  const { token, webUrl, close } = await prepareDemo();
  const browser = await chromium.launch({ executablePath: CHROME });
  try {
    /* ── P3 y P4: sin sesión ── */
    {
      const { ctx, page, errors } = await newPage(browser);
      await page.goto(`${webUrl}/pricing`);
      await page.waitForSelector('button[data-pack]');
      await wait(400); // hidratación + /plans
      const info = await cards(page).evaluateAll(els => els.map(b => ({ id: b.dataset.pack, tag: b.tagName, name: b.getAttribute('aria-label') || '', cursor: getComputedStyle(b).cursor, best: /Más rentable/.test(b.innerText) })));
      check('P3 3 tarjetas <button>', info.length === 3 && info.every(c => c.tag === 'BUTTON'), JSON.stringify(info));
      check('P3 nombre accesible con créditos y precio', info.every(c => /\d+ créditos, \d+\s€/.test(c.name)), JSON.stringify(info.map(c => c.name)));
      check('P3 cursor de mano', info.every(c => c.cursor === 'pointer'), JSON.stringify(info.map(c => c.cursor)));
      const best = info.filter(c => c.best).map(c => c.id);
      check('P3 «Más rentable» en una sola tarjeta: pack220 (menor precio por crédito; empata con pack550 y gana el de menor importe)', best.length === 1 && best[0] === 'pack220', JSON.stringify(best));
      const chips = await page.locator('#packs-title + ul li').allInnerTexts();
      check('P3 3 chips una sola vez', chips.length === 3 && chips.join('|').includes('Pago único') && chips.join('|').includes('No caducan') && chips.join('|').includes('Se suman a tu plan'), JSON.stringify(chips));

      // Teclado: Tab llega a las tres tarjetas en orden.
      await page.locator('#packs-title').evaluate(h => { h.setAttribute('tabindex', '-1'); h.focus(); });
      const reached = [];
      for (let i = 0; i < 3; i++) { await page.keyboard.press('Tab'); reached.push(await page.evaluate(() => document.activeElement?.dataset?.pack || document.activeElement?.tagName)); }
      check('P3 Tab llega a las 3 tarjetas', reached.join(',') === 'pack50,pack220,pack550', reached.join(','));
      const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
      check('P3 anillo de foco visible con teclado', ring !== 'none', ring);

      // Enter sobre la tarjeta enfocada (pack550): sube a los planes con el aviso.
      await page.keyboard.press('Enter');
      await wait(300);
      const after = await page.evaluate(() => {
        const n = document.getElementById('pricing-pack-notice');
        const live = n?.parentElement?.getAttribute('aria-live');
        const plans = n?.parentElement?.nextElementSibling?.getBoundingClientRect();
        return { text: n?.innerText || '', live, plansTop: plans ? Math.round(plans.top) : null, vh: innerHeight, url: location.pathname + location.search, focus: document.activeElement?.innerText?.trim() };
      });
      check('P4 aviso «Primero elige un plan» en una región aria-live', after.text === 'Primero elige un plan' && after.live === 'polite', JSON.stringify(after));
      check('P4 los planes quedan a la vista', after.plansTop != null && after.plansTop >= 0 && after.plansTop < after.vh, JSON.stringify(after));
      check('P4 sigue en /pricing', after.url === '/pricing', after.url);
      check('P4 el foco pasa al primer «Elegir» de los planes', /Elegir/.test(after.focus || ''), after.focus);

      // Con el ratón también.
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await cards(page).nth(0).click();
      await wait(300);
      const again = await page.evaluate(() => { const n = document.getElementById('pricing-pack-notice'); const r = n?.getBoundingClientRect(); return r ? { top: Math.round(r.top), vh: innerHeight } : null; });
      check('P4 al pulsar con el ratón vuelve a subir al aviso', again && again.top >= 0 && again.top < again.vh, JSON.stringify(again));
      check('P4 sin errores de hidratación', errors.length === 0, errors.join('\n'));
      await ctx.close();
    }

    /* ── /en/pricing: textos en inglés ── */
    {
      const { ctx, page } = await newPage(browser, { lang: 'en' });
      await page.goto(`${webUrl}/en/pricing`);
      await page.waitForSelector('button[data-pack]');
      const names = await cards(page).evaluateAll(els => els.map(b => b.getAttribute('aria-label')));
      check('P3 /en/pricing: nombres en inglés («50 credits, €5, €0.10 / credit»)', names[0] === '50 credits, €5, €0.10 / credit', JSON.stringify(names));
      await ctx.close();
    }

    /* ── P5: con sesión ── */
    {
      const { ctx, page } = await newPage(browser, { token });
      await page.goto(`${webUrl}/pricing`);
      await page.waitForSelector('button[data-pack]');
      await page.waitForFunction(() => true);
      await wait(1200); // /auth/verify
      await cards(page).nth(1).click();
      await page.waitForURL(/\/app\/configuracion/, { timeout: 6000 }).catch(() => {});
      const url = new URL(page.url());
      check('P5 navega a /app/configuracion?s=plan&pack=pack220', url.pathname === '/app/configuracion' && url.searchParams.get('s') === 'plan' && url.searchParams.get('pack') === 'pack220', page.url());
      const hl = page.locator('button[data-pack="pack220"][data-highlighted="true"]');
      await hl.waitFor({ timeout: 6000 }).catch(() => {});
      await wait(400);
      const st = await page.evaluate(() => {
        const b = document.querySelector('button[data-pack="pack220"]');
        if (!b) return null;
        const r = b.getBoundingClientRect();
        return { hl: b.dataset.highlighted, others: [...document.querySelectorAll('button[data-pack][data-highlighted]')].length, border: getComputedStyle(b).borderColor, inView: r.top >= 0 && r.bottom <= innerHeight, focused: document.activeElement === b, url: location.search };
      });
      check('P5 Configuración resalta solo pack220', st && st.hl === 'true' && st.others === 1, JSON.stringify(st));
      check('P5 el paquete queda a la vista y con el foco', st && st.inView && st.focused, JSON.stringify(st));
      check('P5 no lanza el pago (sigue en Configuración)', /\/app\/configuracion/.test(page.url()) && !/stripe/.test(page.url()), page.url());
      if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'config-pack220.png') });
      await ctx.close();
    }

    /* ── P6: móvil a 390 px, claro y oscuro ── */
    for (const theme of ['light', 'dark']) {
      for (const lang of ['es', 'de', 'pl']) {
        const { ctx, page } = await newPage(browser, { lang, theme, viewport: { width: 390, height: 844 }, mobile: true });
        await page.goto(`${webUrl}/pricing`);
        // El HTML es en español: con otro idioma la app vuelve a pintar la página en el suyo.
        const word = { es: 'créditos', de: 'Credits', pl: 'kredytów' }[lang];
        await page.waitForFunction((w) => document.querySelector('button[data-pack]')?.getAttribute('aria-label')?.includes(w), word, { timeout: 8000 }).catch(() => {});
        await wait(600);
        const m = await page.evaluate(() => ({
          h: document.documentElement.scrollWidth - innerWidth,
          out: [...document.querySelectorAll('button[data-pack], #packs-title + ul li')].map(e => e.getBoundingClientRect()).filter(r => r.left < 0 || r.right > innerWidth + 0.5).length,
          spill: [...document.querySelectorAll('button[data-pack] *')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible').length
        }));
        check(`P6 390 px ${theme} ${lang}: sin scroll horizontal ni tarjetas fuera`, m.h <= 0 && m.out === 0 && m.spill === 0, JSON.stringify(m));
        if (process.env.SHOTS) {
          await page.locator('section[aria-labelledby="packs-title"]').screenshot({ path: path.join(process.env.SHOTS, `packs-390-${theme}-${lang}.png`) });
        }
        await ctx.close();
      }
    }
    if (process.env.SHOTS) {
      for (const theme of ['light', 'dark']) {
        const { ctx, page } = await newPage(browser, { theme });
        await page.goto(`${webUrl}/pricing`);
        await page.waitForSelector('button[data-pack]');
        await wait(400);
        await page.locator('#packs-title').scrollIntoViewIfNeeded();
        await cards(page).nth(2).hover();
        await wait(200);
        await page.locator('#packs-title').evaluate(h => h.parentElement.scrollIntoView({ block: 'center' }));
        await page.screenshot({ path: path.join(process.env.SHOTS, `packs-1280-${theme}.png`) });
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
    close();
  }
  console.log(fail ? `❌ S18 paquetes: ${fail} fallos` : '✅ S18 paquetes: todo bien');
  process.exit(fail ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(1); });
