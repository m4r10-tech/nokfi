/**
 * S20 tanda 3 — arreglos de la revisión, sin backend: se sirve dist/ (SPA como en Nginx) y /api/**
 * se simula con page.route.
 *   T1  Desarrolladores › Agentes › Conexiones: la ventana de desconectar usa el nombre que el dueño
 *       le puso al agente (el mismo que se ve en la lista), no el de la app
 *   T2  /conectar a 360 px: con el teclado se llega antes a «Permitir» (arriba) que a «Denegar»;
 *       en escritorio, «Denegar» a la izquierda y antes en el Tab (el orden del Tab sigue al que se ve)
 *   T3  Finanzas a 1024 px y 360 px: al entrar en /app/finanzas/pasaporte la pestaña activa se ve
 *   T4  /verificar con un pasaporte de una cuenta no activa: «Pasaporte no vigente»
 *   T5  Desarrolladores › Agentes › normas: cajas de texto sin asa ni barra; crecen solas con el texto
 * Uso: npm run build && node test/s20-t3.e2e.cjs   (DEBUG=1 enseña la consola)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');

const CHROME = process.env.CHROME || path.join(process.env.HOME, '.cache/ms-playwright/chromium-1243/chrome-linux64/chrome');
const DIST = path.join(__dirname, '../dist');
const DEBUG = !!process.env.DEBUG;
const TOKEN = 'tok_s20_t3';
const AREAS = ['collections', 'expenses', 'invoices', 'taxes'];
const LEVELS = { collections: 2, expenses: 2, invoices: 2, taxes: 2 };
const REQUEST = { id: 'req_t3_prueba', client: { client_id: 'https://claude.example/meta', name: 'Claude', kind: 'cimd', logo_uri: null, client_uri: null },
  redirect_domain: 'claude.example', scope: ['nokfi:read', 'nokfi:write'], read_only: false, areas: AREAS,
  levels: LEVELS, max_amount: null, agent_name: 'Claude', plan: 'pro', test_mode: false, expires_at: new Date(Date.now() + 600000).toISOString() };
const CONNECTION = { id: 7, key_id: 70, client_id: 'https://claude.example/meta', client_name: 'Claude', redirect_domain: 'claude.example', logo_uri: null,
  scope: ['nokfi:read', 'nokfi:write'], created_at: '2026-12-01T10:00:00Z', mode: 'live', last_used_at: null,
  profile: { key_id: 70, name: 'Mi asistente de cobros', levels: LEVELS, max_amount: null } };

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

  async function page(viewport = { width: 1280, height: 900 }) {
    const ctx = await browser.newContext({ serviceWorkers: 'block', locale: 'es-ES', viewport, reducedMotion: 'reduce' });
    await ctx.route(/\/api\//, (route) => {
      const url = new URL(route.request().url());
      const p = url.pathname.replace(/^\/api/, '');
      const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
      if (p === '/auth/verify') return json(200, { valid: true, license: { id: 1, plan: 'pro', email: 'ejemplo@nokfi.local', status: 'active' } });
      if (p === '/profile') return json(200, { profile: { companyName: 'QA SL', legalForm: 'autonomo', onboardingCompleted: true, welcomeCardDismissed: true } });
      if (p === '/dev/agents') return json(200, { keys: [], rules: { max_amount: null, min_cash: null, blocked_parties: [], notes: [] }, approvals: [], actions: [], entries: [], ibans: [], areas: AREAS });
      if (p === '/oauth/connections') return json(200, { connections: [CONNECTION] });
      if (p === '/oauth/request/req_t3_prueba') return json(200, REQUEST);
      if (p === '/oauth/request/req_t3_prueba/logo') return json(200, { logo: null });
      if (p === '/passports') return json(200, { passports: [] });
      if (p === '/passports/verify/pp_inactivo') return json(200, { valid: false, status: 'inactive', id: 'pp_inactivo', issued_at: '2026-11-01T10:00:00Z', expires_at: '2027-02-01T10:00:00Z' });
      return json(200, {});
    });
    const pg = await ctx.newPage();
    if (DEBUG) pg.on('console', m => console.log('  [console]', m.text()));
    await pg.goto(`${WEB}/privacidad`);
    await pg.evaluate((t) => sessionStorage.setItem('nokfi_session_token', t), TOKEN);
    return { ctx, pg };
  }

  // T1: el título de la ventana de desconectar usa el nombre del agente.
  {
    const { ctx, pg } = await page();
    await pg.goto(`${WEB}/app/dev/agentes`);
    await pg.getByText('Mi asistente de cobros').first().waitFor({ timeout: 10000 });
    await pg.getByRole('button', { name: 'Desconectar' }).first().click();
    const title = await pg.getByRole('dialog').innerText().catch(() => '');
    check('T1 desconectar: la ventana usa el nombre del agente (no el de la app)', /¿Desconectar Mi asistente de cobros\?/.test(title), { title: title.slice(0, 120) });
    await ctx.close();
  }

  // T2: orden del teclado en /conectar (móvil y escritorio).
  for (const [label, viewport, want] of [['360 px', { width: 360, height: 800 }, ['Permitir', 'Denegar']], ['escritorio', { width: 1280, height: 900 }, ['Denegar', 'Permitir']]]) {
    const { ctx, pg } = await page(viewport);
    await pg.goto(`${WEB}/conectar?req=req_t3_prueba`);
    await pg.locator('form button:visible').first().waitFor({ timeout: 10000 });
    // Botones visibles: orden en pantalla (de arriba abajo / izquierda a derecha) y orden del Tab.
    const visual = await pg.evaluate(() => [...document.querySelectorAll('form button')].filter(b => b.offsetParent)
      .map(b => ({ t: b.innerText.trim(), r: b.getBoundingClientRect() })).sort((a, b) => (a.r.top - b.r.top) || (a.r.left - b.r.left)).map(x => x.t));
    const tabbed = [];
    for (let i = 0; i < 40 && tabbed.length < 2; i++) {
      await pg.keyboard.press('Tab');
      const t = await pg.evaluate(() => (document.activeElement?.closest('form') && document.activeElement.tagName === 'BUTTON' ? document.activeElement.innerText.trim() : null));
      if (t && !tabbed.includes(t)) tabbed.push(t);
    }
    check(`T2 /conectar ${label}: el Tab sigue el orden que se ve (${want.join(' → ')})`,
      JSON.stringify(visual) === JSON.stringify(want) && JSON.stringify(tabbed) === JSON.stringify(want), { visual, tabbed });
    await ctx.close();
  }

  // T3: la pestaña activa de Finanzas se ve al entrar por enlace directo.
  for (const viewport of [{ width: 1024, height: 800 }, { width: 360, height: 800 }]) {
    const { ctx, pg } = await page(viewport);
    await pg.goto(`${WEB}/app/finanzas/pasaporte`);
    await pg.locator('nav .tab-active').waitFor({ timeout: 10000 });
    await pg.waitForTimeout(300);
    const v = await pg.evaluate(() => {
      const a = document.querySelector('nav .tab-active'), n = a.closest('nav');
      const ar = a.getBoundingClientRect(), nr = n.getBoundingClientRect();
      return { inside: ar.left >= nr.left - 1 && ar.right <= nr.right + 1, scrolls: n.scrollWidth > n.clientWidth, text: a.innerText.trim() };
    });
    check(`T3 Finanzas a ${viewport.width} px: la pestaña activa (Pasaporte) se ve`, v.inside && v.text.includes('Pasaporte'), v);
    await ctx.close();
  }

  // T4: /verificar con status inactive.
  {
    const { ctx, pg } = await page();
    await pg.goto(`${WEB}/verificar/pp_inactivo`);
    const ok = await pg.getByText('Pasaporte no vigente').first().waitFor({ timeout: 10000 }).then(() => true, () => false);
    check('T4 /verificar: pasaporte de una cuenta no activa → «Pasaporte no vigente»', ok);
    await ctx.close();
  }

  // T5: normas de los agentes: cajas sin asa ni barra; crecen solas y no esconden texto.
  {
    const { ctx, pg } = await page();
    await pg.goto(`${WEB}/app/dev/agentes`);
    await pg.locator('#ag-rnotes').waitFor({ timeout: 10000 });
    const before = await pg.locator('#ag-rnotes').evaluate(el => el.offsetHeight);
    await pg.locator('#ag-rnotes').fill(Array.from({ length: 9 }, (_, i) => `Nota ${i + 1}`).join('\n'));
    const v = await pg.evaluate(() => ['ag-rblocked', 'ag-rnotes'].map(id => { const el = document.getElementById(id), cs = getComputedStyle(el);
      return { resize: cs.resize, overflowY: cs.overflowY, hidden: el.scrollHeight - el.clientHeight, h: el.offsetHeight }; }));
    check('T5 normas: sin asa para agrandar ni barra lateral; la caja crece con el texto y no esconde nada',
      v.every(x => x.resize === 'none' && x.overflowY === 'hidden' && x.hidden <= 1) && v[1].h > before + 60, { before, v });
    await ctx.close();
  }

  await browser.close();
  srv.close();
  console.log(fails ? `\n${fails} fallo(s).` : '\nTodo bien.');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
