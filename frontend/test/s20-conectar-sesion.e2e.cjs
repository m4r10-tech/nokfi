/**
 * S20 — /conectar recibe la sesión de otra pestaña de Nokfi (la app que conecta por OAuth la abre
 * en una pestaña nueva y sessionStorage es por pestaña). Sin backend: se sirve dist/ (SPA como en
 * Nginx) y /api/** se simula con page.route.
 *   C1  con una pestaña de Nokfi con sesión abierta, /conectar en una pestaña nueva NO pide entrar:
 *       pide la petición OAuth con esa sesión (Authorization) y la guarda en su sessionStorage
 *   C2  sin ninguna pestaña con sesión, /conectar pide entrar (como antes)
 *   C3  otra página que no es /conectar, en una pestaña nueva, no recibe la sesión de nadie
 *   C4  el logo de la app se ve: llega del servidor como data: URL (la página no pide nada fuera)
 * Uso: npm run build && node test/s20-conectar-sesion.e2e.cjs   (DEBUG=1 enseña la consola)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');

const CHROME = process.env.CHROME || path.join(process.env.HOME, '.cache/ms-playwright/chromium-1243/chrome-linux64/chrome');
const DIST = path.join(__dirname, '../dist');
const DEBUG = !!process.env.DEBUG;
const TOKEN = 'tok_s20_conectar';
// PNG de 1×1 (rojo), como lo devuelve GET /api/oauth/request/:id/logo.
const LOGO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';
const REQUEST = { id: 'req_logo_123', client: { client_id: 'https://claude.example/meta', name: 'Claude', kind: 'cimd', logo_uri: 'https://claude.example/logo.png', client_uri: null },
  redirect_domain: 'claude.example', scope: ['nokfi:read', 'nokfi:write'], read_only: false, areas: ['collections', 'expenses', 'invoices', 'taxes'],
  levels: { collections: 2, expenses: 2, invoices: 2, taxes: 2 }, max_amount: null, agent_name: 'Claude', plan: 'pro', test_mode: false,
  expires_at: new Date(Date.now() + 600000).toISOString() };

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };
function serve() {
  return http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let f = path.join(DIST, p);
    if (!f.startsWith(DIST)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) f = path.join(DIST, 'index.html');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
}

let fails = 0;
const check = (name, ok, extra) => { if (!ok) fails++; console.log(`${ok ? '✅' : '❌'} ${name}${ok || extra === undefined ? '' : ` — ${JSON.stringify(extra)}`}`); };

(async () => {
  const srv = serve();
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const WEB = `http://localhost:${srv.address().port}`;
  const browser = await chromium.launch({ executablePath: CHROME });

  async function context() {
    const ctx = await browser.newContext({ serviceWorkers: 'block', locale: 'es-ES' });
    const log = { verify: [], request: [] };
    await ctx.route(/\/api\//, (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const auth = req.headers().authorization || '';
      const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
      if (url.pathname.endsWith('/auth/verify')) {
        log.verify.push(auth);
        return auth === `Bearer ${TOKEN}` ? json(200, { valid: true, license: { id: 1, plan: 'pro', email: 'ejemplo@nokfi.local', status: 'active' } }) : json(401, { error: 'invalid_session' });
      }
      if (/\/oauth\/request\/req_logo_123\/logo$/.test(url.pathname)) return json(200, { logo: LOGO });
      if (/\/oauth\/request\/req_logo_123$/.test(url.pathname)) return json(200, REQUEST);
      if (/\/oauth\/request\//.test(url.pathname)) { log.request.push(auth); return json(404, { error: 'request_not_found' }); }
      return json(200, {});
    });
    if (DEBUG) ctx.on('page', p => p.on('console', m => console.log('  [console]', m.text())));
    return { ctx, log };
  }
  const loginShown = (page) => page.getByText('Entra para conectar la app').isVisible().catch(() => false);

  // C1: pestaña A con sesión; /conectar en una pestaña nueva la recibe.
  {
    const { ctx, log } = await context();
    const a = await ctx.newPage();
    await a.goto(`${WEB}/privacidad`);
    await a.evaluate((t) => sessionStorage.setItem('nokfi_session_token', t), TOKEN);
    await a.reload({ waitUntil: 'networkidle' });
    const b = await ctx.newPage();
    await b.goto(`${WEB}/conectar?req=req_prueba_123`);
    await b.waitForTimeout(2000);
    const stored = await b.evaluate(() => sessionStorage.getItem('nokfi_session_token'));
    check('C1 /conectar en pestaña nueva usa la sesión de otra pestaña (no pide entrar)', !(await loginShown(b)) && log.request.includes(`Bearer ${TOKEN}`) && stored === TOKEN, { log, stored });
    await ctx.close();
  }

  // C2: sin otra pestaña con sesión, /conectar pide entrar.
  {
    const { ctx, log } = await context();
    const b = await ctx.newPage();
    await b.goto(`${WEB}/conectar?req=req_prueba_123`);
    await b.waitForTimeout(2000);
    check('C2 sin ninguna pestaña con sesión, /conectar pide entrar', (await loginShown(b)) && log.request.length === 0, log);
    await ctx.close();
  }

  // C3: una página que no es /conectar no recibe la sesión de otra pestaña.
  {
    const { ctx, log } = await context();
    const a = await ctx.newPage();
    await a.goto(`${WEB}/privacidad`);
    await a.evaluate((t) => sessionStorage.setItem('nokfi_session_token', t), TOKEN);
    await a.reload({ waitUntil: 'networkidle' });
    const before = log.verify.length;
    const b = await ctx.newPage();
    await b.goto(`${WEB}/login`);
    await b.waitForTimeout(1500);
    const stored = await b.evaluate(() => sessionStorage.getItem('nokfi_session_token'));
    check('C3 otra página en pestaña nueva no recibe la sesión', stored === null && log.verify.length === before, { stored, verify: log.verify.length - before });
    await ctx.close();
  }

  // C4: el logo de la app se ve, como data: URL (sin pedir nada a la web de la app).
  {
    const { ctx } = await context();
    const outside = [];
    ctx.on('request', (r) => { if (!r.url().startsWith(WEB) && !r.url().startsWith('data:')) outside.push(r.url()); });
    const b = await ctx.newPage();
    await b.goto(`${WEB}/privacidad`);
    await b.evaluate((t) => sessionStorage.setItem('nokfi_session_token', t), TOKEN);
    await b.goto(`${WEB}/conectar?req=req_logo_123`);
    await b.waitForTimeout(2000);
    const img = await b.evaluate(() => { const i = document.querySelector('img[src^="data:image/"]'); return i ? { src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 } : null; });
    check('C4 el logo de la app se ve (data: URL del servidor) y la página no pide nada fuera', !!img && img.src === LOGO && img.ok && outside.length === 0, { img, outside });
    await ctx.close();
  }

  await browser.close();
  srv.close();
  console.log(fails ? `\n${fails} fallo(s).` : '\nTodo bien.');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
