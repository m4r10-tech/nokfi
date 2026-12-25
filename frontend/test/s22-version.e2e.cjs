/**
 * S22 — «Hay una versión nueva · Recargar» trae la versión nueva a la primera.
 *
 * Fallo que cubre: el service worker viejo no suelta el control mientras tenga algo a medias (hasta 5
 * minutos). Con una llamada a /api/ en curso, a los 4 s se recargaba la versión VIEJA con el aviso puesto,
 * y la nueva recargaba la página sola más tarde, con lo que hubiera a medio escribir.
 *
 * Sirve dist/ con dos versiones: la B es la misma con otra portada y otro sw.js. El SW va activo.
 *   V1 sin nada a medias     V2 con una llamada a /api/ que no contesta (en esta pestaña y en otra)
 *   V3 con un archivo a medias que sí pasa por el SW: a los 4 s se quita el viejo y se recarga
 * En todas: versión B, sin aviso, con el SW nuevo activo y sin recargas de más. V1 y V2, antes de esos 4 s:
 * si /api/ vuelve a pasar por el service worker, V2 falla. Si el archivo a medias es de OTRA pestaña, Chrome
 * recupera el SW viejo hasta que esa descarga acaba: la página ya es la B (el aviso sigue, sin más daño).
 *   V4 (S23) un enlace que esta versión no conoce: se actualiza sola, una vez, sin pulsar nada
 * Uso: npm run build:spa && node test/s22-version.e2e.cjs   (DIST=<carpeta> prueba otra compilación)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');

const CHROME = process.env.CHROME || path.join(process.env.HOME, '.cache/ms-playwright/chromium-1243/chrome-linux64/chrome');
const DIST = path.resolve(process.env.DIST || path.join(__dirname, '../dist'));
const SPA_RE = /^\/((app|login|reset-password|recuperar|reveal|pago|en\/pago|conectar|verificar)(\/|$)|compartido\/)/;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };

let ok = 0, bad = 0;
const check = (name, cond, extra = '') => { if (cond) { ok++; console.log(`✅ ${name}`); } else { bad++; console.log(`❌ ${name} ${extra}`); } };
const isFile = (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } };

/** Un servidor por prueba: cada origen tiene su service worker. `version` se cambia para «desplegar». */
async function site() {
  const s = { version: 'A', held: new Set() };
  const hold = (res, type) => { s.held.add(res); res.writeHead(200, { 'Content-Type': type }); res.write(' '); };
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x').pathname;
    if (u === '/api/sin-fin') return hold(res, 'application/json');
    if (u === '/assets/sin-fin.js') return hold(res, 'text/javascript');
    if (u.startsWith('/api/')) { res.writeHead(401, { 'Content-Type': 'application/json' }); return res.end('{"error":"unauthorized"}'); }
    let f = path.join(DIST, decodeURIComponent(u));
    if (SPA_RE.test(u) || u === '/') f = path.join(DIST, 'index.html');
    if (!f.startsWith(DIST) || !isFile(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    if (u === '/sw.js') return res.end(fs.readFileSync(f, 'utf8').replace(/(url:"index\.html",revision:")[^"]+/, `$1version-${s.version}`));
    if (f.endsWith('index.html')) return res.end(fs.readFileSync(f, 'utf8').replace('</head>', `<meta name="version-de-prueba" content="${s.version}"></head>`));
    fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  s.url = `http://localhost:${server.address().port}`; // localhost: contexto seguro, el SW se registra
  s.close = () => { s.held.forEach(r => r.destroy()); server.closeAllConnections?.(); server.close(); };
  return s;
}

async function scenario(browser, name, { busy, other = false, max = 3.5, late = false }) {
  const s = await site(), ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    await ctx.addInitScript(() => { try { localStorage.setItem('nokfi_lang', 'es'); } catch { /* nada */ } });
    const p = await ctx.newPage(); p.setDefaultTimeout(12000);
    let loads = 0;
    p.on('load', () => loads++);
    const version = (x = p) => x.evaluate(() => document.querySelector('meta[name=version-de-prueba]')?.content).catch(() => null);
    const controlled = (x) => x.waitForFunction(() => !!navigator.serviceWorker.controller).then(() => true, () => false);
    await p.goto(`${s.url}/login`);
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await p.reload();
    if (!await controlled(p) || await version() !== 'A') return check(`${name}: la versión A está controlada por el service worker`, false, await version());

    let second = null;
    if (other) { second = await ctx.newPage(); await second.goto(`${s.url}/login`); await controlled(second); }
    if (busy) {
      const asked = (second || p).waitForRequest(r => r.url().endsWith(busy));
      await (second || p).evaluate((u) => { fetch(u).then(r => r.text()).catch(() => {}); }, busy);
      await asked;
    }
    await p.bringToFront();

    s.version = 'B';
    await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()).then(() => true));
    const notice = p.locator('.update-prompt');
    await notice.waitFor();
    await p.locator('.update-prompt .btn-primary').waitFor();
    loads = 0;
    const from = Date.now();
    await p.locator('.update-prompt .btn-primary').click();
    await p.waitForFunction(() => document.querySelector('meta[name=version-de-prueba]')?.content === 'B', null, { timeout: 9000 }).catch(() => {});
    const seconds = (Date.now() - from) / 1000, got = await version();
    check(`${name}: «Recargar» trae la versión nueva`, got === 'B' && seconds < max, JSON.stringify({ got, seconds }));
    if (got !== 'B') return;
    if (late) { // termina la descarga de la otra pestaña
      s.held.forEach(r => r.destroy());
      const settled = await p.waitForFunction(() => navigator.serviceWorker.getRegistration().then(r => !!r?.active && !r.waiting), null, { timeout: 15000 }).then(() => true, () => false);
      check(`${name}: al acabar esa descarga, el service worker nuevo queda activo`, settled && await version() === 'B', JSON.stringify({ settled, v: await version() }));
      await p.reload(); await p.waitForTimeout(1500);
      return check(`${name}: la siguiente visita también es la nueva, y ya sin aviso`, await version() === 'B' && !await notice.count(), JSON.stringify({ v: await version(), notice: await notice.count() }));
    }
    await p.waitForTimeout(1500);
    const state = await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return { waiting: !!r?.waiting, active: !!r?.active }; });
    check(`${name}: una sola recarga, sin aviso y con el service worker nuevo activo`, loads === 1 && !await notice.count() && !state.waiting && state.active && await version() === 'B', JSON.stringify({ loads, notice: await notice.count(), ...state }));
    // La siguiente visita, que ya sirve el service worker, sigue siendo la nueva.
    await p.reload();
    check(`${name}: la siguiente visita también es la nueva`, await version() === 'B', await version());
  } finally { s.close(); await ctx.close(); }
}

/** S23: el enlace a una página nueva, con la versión anterior guardada. */
async function unknownPage(browser) {
  const s = await site(), ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    const p = await ctx.newPage(); p.setDefaultTimeout(12000);
    const version = () => p.evaluate(() => document.querySelector('meta[name=version-de-prueba]')?.content).catch(() => null);
    await p.goto(`${s.url}/login`);
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await p.reload();
    await p.waitForFunction(() => !!navigator.serviceWorker.controller);
    await p.goto(`${s.url}/app/pagina-nueva`); await p.waitForTimeout(2500);
    check('V4 enlace desconocido, sin versión nueva: se queda como está', await version() === 'A', await version());
    s.version = 'B';
    let loads = 0;
    p.on('load', () => loads++);
    await p.goto(`${s.url}/app/pagina-nueva?id=1`);
    await p.waitForFunction(() => document.querySelector('meta[name=version-de-prueba]')?.content === 'B', null, { timeout: 9000 }).catch(() => {});
    await p.waitForTimeout(2500);
    check('V4 enlace desconocido, con versión nueva: se pone sola y recarga una vez', await version() === 'B' && loads === 2 && p.url().endsWith('/app/pagina-nueva?id=1'), JSON.stringify({ v: await version(), loads, url: p.url() }));
  } finally { s.close(); await ctx.close(); }
}

(async () => {
  if (!isFile(path.join(DIST, 'sw.js'))) throw new Error('No hay dist/ (con sw.js): ejecuta antes npm run build:spa');
  const browser = await chromium.launch({ executablePath: CHROME });
  try {
    await Promise.all([
      scenario(browser, 'V1 sin nada a medias', {}),
      scenario(browser, 'V2 con una llamada a /api/ en curso', { busy: '/api/sin-fin' }),
      scenario(browser, 'V2 con la llamada en otra pestaña', { busy: '/api/sin-fin', other: true }),
      scenario(browser, 'V3 con un archivo a medias', { busy: '/assets/sin-fin.js', max: 7 }),
      scenario(browser, 'V3 con el archivo en otra pestaña', { busy: '/assets/sin-fin.js', other: true, max: 7, late: true }),
      unknownPage(browser)
    ].map(x => x.catch(e => check('sin errores en la prueba', false, e.message.slice(0, 300)))));
  } finally { await browser.close(); }
  console.log(`\nS22 versión nueva: ${ok} OK, ${bad} fallos.`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
