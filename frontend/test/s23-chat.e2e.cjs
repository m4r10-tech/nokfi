/**
 * S23 — el permiso sin salir del chat, con un cliente MCP 2026-07-28 de verdad y el navegador del dueño a la vez
 * (réplica local de backend/scripts/demo-account.js; no toca producción ni manda emails).
 *   A  La historia: la IA pide enviar una factura, el dueño abre la página en una pestaña nueva, aprueba y la petición que esperaba trae el resultado.
 *   B  /app/permiso: sin sesión (entrar y volver), con otra cuenta, ya decidido, caducado, decidido en otro sitio mientras se mira, y en un marco.
 *   C  Los 6 idiomas, a 360, 768 y 1280 px, en claro y en oscuro, con el teclado; /app/aprobar enseña lo mismo.
 *   D  /conectar sigue recibiendo la sesión, y otra página no; la frase de Agentes y los grupos de /api-docs.
 * Uso: npm run build:spa (con VITE_API_URL=/api) && node test/s23-chat.e2e.cjs
 *      SHOTS=<carpeta> guarda capturas; AXE_PATH=<…/axe.min.js> mira la accesibilidad.
 */
'use strict';

process.env.DEMO_PORT ||= '4541'; process.env.DEMO_WEB_PORT ||= '4542';
process.env.API_RATE_PER_MINUTE = '100000';
const path = require('path'), http = require('http');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');
const B = path.join(__dirname, '../../backend');
const { prepareDemo, CHROME } = require(path.join(B, 'scripts/demo-account.js'));
const SHOTS = process.env.SHOTS || '', AXE = process.env.AXE_PATH || '';
const VIEWS = [['es', 1280, 'light'], ['en', 768, 'dark'], ['fr', 360, 'light'], ['de', 360, 'dark'], ['it', 1280, 'dark'], ['pl', 768, 'light']];
let ok = 0, bad = 0;
const check = (name, cond, extra = '') => { if (cond) { ok++; console.log(`✅ ${name}`); } else { bad++; console.log(`❌ ${name} ${typeof extra === 'string' ? extra : JSON.stringify(extra)}`); } };

(async () => {
  const log = console.log; console.log = () => {}; console.warn = () => {}; console.error = () => {};
  const write = process.stdout.write.bind(process.stdout); // el backend escribe cada petición
  process.stdout.write = (s, ...a) => (/^(GET|POST|PUT|PATCH|DELETE|HEAD) \//.test(String(s).replace(/\x1b\[\d*m/g, '')) ? true : write(s, ...a));
  const demo = await prepareDemo(), id = demo.licId;
  console.log = (...a) => { if (/^(✅|❌)/.test(String(a[0]))) log(...a); };
  const mails = [], real = global.fetch;
  process.env.RESEND_API_KEY = 're_prueba';
  global.fetch = async (u, o) => { if (!/api\.resend\.com/.test(String(u))) return real(u, o); mails.push(JSON.parse(o.body)); return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; };
  const browser = await chromium.launch({ executablePath: CHROME });
  const errors = [], a11y = []; let views = 0;

  const context = async ({ lang = 'es', width = 1280, theme = 'light', token = null } = {}) => {
    const c = await browser.newContext({ viewport: { width, height: width < 600 ? 800 : 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await c.addInitScript(([l, th]) => { try { localStorage.setItem('nokfi_lang', l); localStorage.setItem('nokfi_theme', th); localStorage.setItem('nokfi.news.2026-10-invoicing', '1'); } catch { /* nada */ } }, [lang, theme]);
    if (token) await c.addInitScript((t) => { try { sessionStorage.setItem('nokfi_session_token', t); } catch { /* nada */ } }, token);
    c.setDefaultTimeout(8000);
    c.on('page', p => { p.on('console', m => { if (m.type() === 'error' && !/net::ERR|status of 40[149]/.test(m.text())) errors.push(m.text().slice(0, 200)); }); p.on('pageerror', e => errors.push(e.message)); });
    return c;
  };
  const go = async (c, url) => { const p = await c.newPage(); await p.goto(url.startsWith('http') ? url : demo.webUrl + url, { waitUntil: 'networkidle' }); return p; };
  /** Una pestaña de Nokfi con sesión: la guarda en SU sessionStorage, como al entrar. */
  const ownerTab = async (c, token) => { const p = await go(c, '/privacidad'); await p.evaluate((t) => sessionStorage.setItem('nokfi_session_token', t), token); await p.goto(`${demo.webUrl}/app/home`, { waitUntil: 'networkidle' }); return p; };
  async function axe(p, name) {
    if (!AXE) return;
    await p.addScriptTag({ path: AXE });
    const found = await p.evaluate(async () => {
      const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }, resultTypes: ['violations'] });
      return r.violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => `${v.id}×${v.nodes.length} ${v.nodes.slice(0, 2).map(n => n.html.slice(0, 120)).join(' | ')}`);
    });
    views++; a11y.push(...found.map(f => `${name}: ${f}`));
  }
  const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true }); };
  const fits = (p) => p.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, raw: (document.body.innerText.match(/\b(approvals|apiDocs|dev|common|connect|away)\.[a-zA-Z_]{2,}/g) || []).join() }));
  const until = async (fn, ms = 6000) => { const end = Date.now() + ms; while (!fn() && Date.now() < end) await new Promise(r => setTimeout(r, 25)); return !!fn(); };

  try {
    const req = (m) => require(path.join(B, m)), db = req('db/database'), A = req('db/agents'), D = req('db/invoicing'), Appr = req('services/approvals'), Keys = req('db/apikeys');
    const dict = Object.fromEntries(await Promise.all(VIEWS.map(async ([l]) => [l, (await import(`../src/i18n/${l}.js`)).default])));
    const tr = (l, k) => k.split('.').reduce((o, x) => o[x], dict[l]);
    D.saveBillingProfile(id, { legal_name: 'Taller García', tax_id: '12345678Z', address: 'Calle Mayor 1', postal_code: '28001', city: 'Madrid', phone: '910000000', iban: 'ES9121000418450200051332', email: 'hola@taller.example' });
    const k = Keys.createApiKey(id, 'Claude'); A.saveProfile(id, k.id, { name: 'Claude', levels: { collections: 2, expenses: 2, invoices: 2, taxes: 2 }, max_amount: null });
    const inv = (await req('services/invoicing').issue({ license: db.getLicenseById(id), body: { customer: { name: 'Bar Los Olivos SL', tax_id: 'B12345674', email: 'bar@olivos.example', address: 'C 2', postal_code: '28002', city: 'Madrid' }, lines: [{ description: 'Pintura del local', unit_price: 1000, vat_rate: 21 }] }, livemode: true, ip: 'x' })).body;
    // Otra cuenta, con contraseña, para entrar de verdad.
    const other = Number(db.getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) SELECT 'ABCD-2345-EF01-6789', 'otra@nokfi.local', 'pro', 'active', password_hash FROM licenses WHERE id = ?").run(id).lastInsertRowid);
    db.upsertCompanyProfile(other, { company_name: 'Otra Empresa', lang: 'es' });
    const mine = db.getDB().prepare('SELECT key, email FROM licenses WHERE id = ?').get(id), otherToken = db.createSession(other).token;

    /* El cliente MCP de la 2026-07-28. */
    let n = 0;
    const META = 'io.modelcontextprotocol/';
    const call = async (name, args, more = {}) => {
      const r = await real(`http://localhost:${process.env.DEMO_PORT}/api/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${k.key}`, 'MCP-Protocol-Version': '2026-07-28', 'Mcp-Method': 'tools/call', 'Mcp-Name': name },
        body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: args, ...more, _meta: { [`${META}protocolVersion`]: '2026-07-28', [`${META}clientCapabilities`]: { elicitation: { url: {} } } } } }) });
      return (await r.json()).result;
    };
    const accept = (r) => ({ inputResponses: { owner_approval: { action: 'accept' } }, requestState: r.requestState });
    const ask = async (balance) => { const args = { balance }, r = await call('set_cash_balance', args), url = r.inputRequests.owner_approval.params.url; return { args, r, url, id: Number(new URL(url).searchParams.get('id')) }; };
    const yes = (p, l = 'es') => p.getByRole('button', { name: tr(l, 'dev.ag_approve') }), nope = (p, l = 'es') => p.getByRole('button', { name: tr(l, 'dev.ag_reject') });

    const parts = [
    /* ── A. La historia, y lo que necesita ir en orden ── */
    async () => {
      const c = await context(); await ownerTab(c, demo.token);
      const first = await call('send_invoice', { invoice_id: inv.id }), url = first.inputRequests.owner_approval.params.url;
      let done = null; const waiting = call('send_invoice', { invoice_id: inv.id }, accept(first)).then(r => { done = r; });
      const p = await go(c, url); await yes(p).waitFor();
      const text = await p.innerText('main');
      check('A en una pestaña nueva, con otra de Nokfi abierta, no pide entrar y dice qué, cuánto y a quién', text.includes('Claude te pide permiso') && text.includes('Enviar una factura al cliente') && /1\.?210,00/.test(text) && text.includes('bar@olivos.example') && text.includes(inv.number), text);
      await shot(p, 'A-pedir'); await until(() => Appr.waits.size === 1); await new Promise(r => setTimeout(r, 300));
      const before = mails.length;
      check('A abrir la página no hace nada: la IA sigue esperando', done === null && before === 0);
      await yes(p).click(); await p.getByText('Hecho. Vuelve al chat: tu IA ya lo sabe.').waitFor(); await waiting;
      check('A al aprobar, la misma petición de la IA trae el resultado y la factura sale una sola vez', done.resultType === 'complete' && !done.isError && JSON.parse(done.content[0].text).sent === true && mails.length === 1 && mails[0].to.includes('bar@olivos.example') && Appr.waits.size === 0, done);
      check('A al acabar no hay botones ni enlaces a otra web', await p.getByRole('button').count() === 0 && (await p.locator('a').evaluateAll(l => l.map(a => a.origin))).every(o => o === demo.webUrl));
      await shot(p, 'A-hecho');
      await p.reload({ waitUntil: 'networkidle' }); const later = await p.innerText('main');
      check('B ya decidido: lo dice, sin botones', later.includes('Aprobado y hecho') && await yes(p).count() === 0, later);
      const x = await ask(101), q = await go(c, x.url); const w = call('set_cash_balance', x.args, accept(x.r));
      await nope(q).click(); await q.getByText('No se hará. Tu IA ya lo sabe.').waitFor(); const no = await w;
      check('A al rechazar, la IA lo sabe y no se hace nada', JSON.parse(no.content[0].text).error === 'owner_rejected' && db.getCompanyProfile(id).cash_balance !== 101);
      await shot(q, 'A-rechazado');
      // Aprobado, pero no se puede hacer.
      const e = (await req('services/agents').call('mark_entry_paid', { license: db.getLicenseById(id), apiKey: { id: k.id, name: 'Claude' }, livemode: true, ip: 'x', body: { ledger_entry_id: inv.ledger_entry_id } })).body;
      const bad1 = await go(c, e.approve_url); await yes(bad1).waitFor(); db.getDB().prepare('UPDATE ledger_entries SET paid = 1 WHERE id = ?').run(inv.ledger_entry_id);
      await yes(bad1).click(); await bad1.getByText(/no se ha podido hacer/).waitFor(); check('A aprobado y no se pudo: dice por qué', (await bad1.innerText('main')).includes('Lo has aprobado')); await shot(bad1, 'A-fallo');
      // Decidido en otro sitio mientras se mira.
      const y = await ask(102), r = await go(c, y.url); await yes(r).waitFor(); await Appr.decide(db.getLicenseById(id), 'agent', y.id, false); await yes(r).click(); await r.getByText('Rechazado. No se ha hecho nada.').waitFor();
      check('B decidido en otro sitio mientras se mira: enseña lo que se decidió', await yes(r).count() === 0);
      // Caducado, inexistente y mal escrito.
      const z = await ask(103); db.getDB().prepare("UPDATE agent_approvals SET expires_at = datetime('now', '-1 minute') WHERE id = ?").run(z.id);
      const s = await go(c, z.url); await s.getByText(/Ha caducado/).waitFor(); check('B caducado: lo dice, sin botones', await yes(s).count() === 0); await shot(s, 'B-caducado');
      const seen = []; for (const u of ['/app/permiso?id=99999999', '/app/permiso?id=abc', '/app/permiso']) { const o = await go(c, u); await o.getByText('No hay nada que decidir en esta cuenta').waitFor(); seen.push(await o.getByRole('button', { name: 'Aprobar' }).count()); }
      check('B un número que no existe o mal escrito: no hay nada que decidir', seen.join() === '0,0,0');
      // /conectar sigue recibiendo la sesión; otra página, no.
      const cx = await go(c, '/conectar?req=req_prueba_123'), log1 = await go(c, '/login');
      check('D /conectar sigue recibiendo la sesión de otra pestaña, y otra página no', await cx.evaluate(() => sessionStorage.getItem('nokfi_session_token')) === demo.token && await log1.evaluate(() => sessionStorage.getItem('nokfi_session_token')) === null);
      await c.close();
    },
    /* ── B. Entrar y volver, y otra cuenta ── */
    async () => {
      const x = await ask(201), c = await context(), p = await go(c, x.url);
      await p.getByText('Entra para decidir').waitFor(); await shot(p, 'B-entrar'); await axe(p, 'entrar');
      const text = await p.innerText('main');
      check('B sin sesión: pide entrar y no dice nada de lo que se pide', await yes(p).count() === 0 && !text.includes('Claude') && !text.includes('201'), text);
      await p.getByRole('link', { name: 'Entrar en Nokfi' }).click();
      const login = async (email, key) => { await p.locator('#login-email').fill(email); await p.locator('#login-key').fill(key); await p.locator('#login-password').fill('Ejemplo-Captura-2026!'); await p.locator('form button[type=submit]').click(); };
      await login('otra@nokfi.local', 'ABCD-2345-EF01-6789'); await p.getByText('No hay nada que decidir en esta cuenta').waitFor();
      const other1 = await p.innerText('main');
      check('B con otra cuenta: no hay nada que decidir, y dice con cuál se ha entrado y cómo cambiar', other1.includes('otra@nokfi.local') && !other1.includes('Claude') && await yes(p).count() === 0); await shot(p, 'B-otra-cuenta'); await axe(p, 'otra cuenta');
      await p.getByRole('link', { name: 'Entrar con otra cuenta' }).click(); await login(mine.email, mine.key); await yes(p).waitFor();
      check('B al entrar con la buena, vuelve a la misma petición', p.url() === x.url && (await p.innerText('main')).includes('Claude te pide permiso'), p.url());
      const evil = await go(c, `/login?next=${encodeURIComponent('/app/permiso?id=1&x=//otra.example')}`); await evil.locator('#login-email').fill(mine.email); await evil.locator('#login-key').fill(mine.key); await evil.locator('#login-password').fill('Ejemplo-Captura-2026!'); await evil.locator('form button[type=submit]').click(); await evil.waitForURL(/\/app\/home/);
      check('B la vuelta es solo a esa dirección exacta', new URL(evil.url()).pathname === '/app/home'); await c.close();
      const c2 = await context(); await ownerTab(c2, otherToken); const q = await go(c2, x.url); await q.getByText('No hay nada que decidir en esta cuenta').waitFor();
      check('B con una pestaña abierta de otra cuenta, tampoco', await yes(q).count() === 0); await c2.close();
    },
    /* ── B. Dentro de un marco ── */
    async () => {
      const x = await ask(301), srv = http.createServer((_q, r) => { r.setHeader('Content-Type', 'text/html'); r.end(`<iframe src="${x.url}" sandbox="allow-scripts allow-same-origin" width="600" height="600"></iframe>`); }); await new Promise(r => srv.listen(0, '127.0.0.1', r));
      const c = await context({ token: demo.token }), p = await go(c, `http://127.0.0.1:${srv.address().port}/`), f = p.frameLocator('iframe'); await f.getByText('Abre esta página en una pestaña').waitFor();
      check('B dentro de un marco: sin botones ni datos, solo abrirla en una pestaña', await f.getByRole('button').count() === 0 && !(await f.locator('main').innerText()).includes('Claude')); await shot(p, 'B-marco'); await c.close(); srv.close();
    },
    /* ── C. Idiomas, tamaños, colores y teclado ── */
    ...VIEWS.map(([lang, width, theme], i) => async () => {
      const x = await ask(1000 + i), c = await context({ lang, width, theme, token: demo.token }), p = await go(c, x.url), t = (key) => tr(lang, key); await yes(p, lang).waitFor();
      const r = await fits(p), robots = await p.locator('meta[name=robots]').getAttribute('content'); await axe(p, `permiso ${lang}`); await shot(p, `C-${lang}-${width}-${theme}`);
      const l = await go(c, `/app/aprobar#${A.createApprovalLink(id, 'agent', x.id, '2099-01-01 00:00:00')}`); await yes(l, lang).waitFor();
      check(`C ${lang} ${width}px ${theme}: cabe, está traducida, noindex, y enseña lo mismo que el enlace del email`, r.over <= 0 && !r.raw && /noindex/.test(robots || '') && await p.locator('main').innerHTML() === await l.locator('main').innerHTML(), { ...r, robots });
      let steps = 0; await p.bringToFront(); while (steps++ < 8 && !(await yes(p, lang).evaluate(b => b === document.activeElement))) await p.keyboard.press('Tab');
      await p.keyboard.press('Enter'); await p.getByText(t('approvals.chatDone')).waitFor(); const r2 = await fits(p); await axe(p, `hecho ${lang}`);
      check(`C ${lang}: se aprueba con el teclado`, steps < 8 && r2.over <= 0 && A.getApproval(id, x.id).executed_at); await c.close();
      const c2 = await context({ lang, width, theme }), out = await go(c2, x.url); await out.getByText(t('approvals.loginTitle')).waitFor(); const r3 = await fits(out); await shot(out, `C-entrar-${lang}-${width}-${theme}`);
      check(`C ${lang}: la de entrar cabe y está traducida`, r3.over <= 0 && !r3.raw, r3); await c2.close();
      const c3 = await context({ lang, width, theme, token: demo.token }), ag = await go(c3, '/app/dev/agentes'); await ag.getByText(t('approvals.inChat')).waitFor(); const r4 = await fits(ag); await axe(ag, `agentes ${lang}`); await shot(ag, `D-agentes-${lang}-${width}`);
      const docs = await go(c3, lang === 'en' ? '/en/api-docs' : '/api-docs'); await docs.getByText(t('apiDocs.mcpChat')).waitFor(); const r5 = await fits(docs);
      check(`D ${lang}: la frase de Agentes y los grupos de /api-docs`, r4.over <= 0 && !r4.raw && r5.over <= 0 && !r5.raw && (await docs.innerText('main')).includes('money, invoices, quotes, books, taxes, analysis, trust, system, read') && await docs.getByText(t('apiDocs.g_quotes'), { exact: true }).count() >= 2, { r4, r5 }); await shot(docs, `D-docs-${lang}-${width}`); await c3.close();
    })
    ];
    const res = await Promise.allSettled(parts.map(f => f()));
    res.forEach((r, i) => { if (r.status === 'rejected') check(`parte ${i} acaba`, false, String(r.reason?.stack || r.reason).slice(0, 700)); });
    check('sin errores en la consola', !errors.length, [...new Set(errors)].slice(0, 5));
    if (AXE) check(`axe: sin fallos graves en ${views} pantallas`, !a11y.length, a11y.slice(0, 6));
    check('las esperas no dejan nada', Appr.waits.size === 0);
  } catch (e) { check('sin fallos inesperados', false, String(e.stack).slice(0, 900)); }
  await browser.close();
  log(`\n✅ ${ok}  ❌ ${bad}`);
  process.exit(bad ? 1 : 0);
})();
