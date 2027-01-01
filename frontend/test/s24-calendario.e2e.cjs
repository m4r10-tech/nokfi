/**
 * S24 — calendario fiscal público al cambiar de año. Abre la web ya preparada (dist/ con prerender, servida como
 * Nginx: archivo, carpeta/index.html o 404.html) con el reloj del navegador en el año del build y en los dos siguientes:
 * ninguna página del calendario acaba en «Página no encontrada», ningún enlace a otro calendario da 404 y las
 * direcciones de años pasados llevan al del año del build. Sin backend y sin salir a internet.
 * Uso: VITE_API_URL=/api npm run build && node test/s24-calendario.e2e.cjs   (DIST=<carpeta> para otro build)
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');
const { CHROME } = require('../../backend/scripts/demo-account.js');
const DIST = path.resolve(process.env.DIST || path.join(__dirname, '../dist'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
let ok = 0, bad = 0;
const check = (name, cond, extra = '') => { if (cond) { ok++; console.log(`✅ ${name}`); } else { bad++; console.log(`❌ ${name} ${extra}`); } };
const isFile = (f) => f.startsWith(DIST) && fs.existsSync(f) && fs.statSync(f).isFile();
const fileOf = (route) => [path.join(DIST, route), path.join(DIST, route, 'index.html')].find(isFile);

(async () => {
  const srv = http.createServer((q, r) => {
    const route = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (route.startsWith('/api/')) { r.writeHead(200, { 'content-type': 'application/json' }); return r.end('{}'); }
    const f = fileOf(route);
    r.writeHead(f ? 200 : 404, { 'content-type': TYPES[path.extname(f || '404.html')] || 'application/octet-stream' });
    fs.createReadStream(f || path.join(DIST, '404.html')).pipe(r);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const WEB = `http://127.0.0.1:${srv.address().port}`;
  const build = Number(fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8').match(/calendario-fiscal-(\d{4})/)[1]);
  const browser = await chromium.launch({ executablePath: CHROME });
  const LANGS = [['es', (y) => `/calendario-fiscal-${y}`, '/home'], ['en', (y) => `/en/spain-tax-calendar-${y}`, '/en']];

  for (const clock of [build, build + 1, build + 2]) for (const [lang, route, home] of LANGS) {
    const c = await browser.newContext({ locale: lang === 'es' ? 'es-ES' : 'en-GB', serviceWorkers: 'block', timezoneId: 'Europe/Madrid', reducedMotion: 'reduce' });
    await c.route((u) => u.hostname !== '127.0.0.1', (r) => r.abort());
    const p = await c.newPage(); p.setDefaultTimeout(8000);
    await p.clock.setFixedTime(new Date(`${clock}-01-02T10:00:00Z`));
    const see = async (url) => {
      await p.goto(WEB + url, { waitUntil: 'networkidle' }).catch(() => {}); await p.waitForSelector('h1'); await p.waitForTimeout(250);
      return p.evaluate(() => ({ at: location.pathname, h1: document.querySelector('h1').innerText, links: [...new Set([...document.querySelectorAll('a[href*="calendar"]')].map(a => a.getAttribute('href')))] }));
    };
    const tag = `reloj en ${clock}, ${lang}`;
    for (const y of [build, build + 1]) { const s = await see(route(y)); check(`${tag}: el calendario de ${y} se ve`, s.at === route(y) && s.h1.includes(String(y)), JSON.stringify(s)); }
    for (let y = 2026; y < build; y++) { const s = await see(route(y)); check(`${tag}: el de ${y} lleva al de ${build}`, s.at === route(build) && s.h1.includes(String(build)), JSON.stringify(s)); }
    for (const from of [home, route(build), route(build + 1)]) {
      const s = await see(from), dead = s.links.filter(l => !fileOf(l));
      check(`${tag}: los enlaces al calendario de ${from} existen`, s.links.length > 0 && !dead.length, dead.join(' ') || 'sin enlaces');
    }
    await c.close();
  }
  await browser.close(); srv.close();
  console.log(`\n${ok} bien, ${bad} mal`); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('❌', e.stack); process.exit(1); });
