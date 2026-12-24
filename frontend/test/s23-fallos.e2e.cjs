/**
 * S23 — /api-docs, Desarrolladores › Registro y las peticiones de un agente con otra cuenta, en el navegador y con el
 * backend de verdad (réplica local con la cuenta de ejemplo de backend/scripts/demo-account.js; no toca producción).
 *   · /api-docs enseña todas las rutas, herramientas y avisos en 6 idiomas, sin desbordes a 360, 768 y 1280 px.
 *   · El registro y el resumen nombran la herramienta del MCP que se usó y cómo acabó.
 *   · Una factura con un IBAN que no es el del dueño lo dice en rojo en Inicio, en la página del email y en Agentes.
 * Uso: npm run build:spa (con VITE_API_URL=/api) && node test/s23-fallos.e2e.cjs
 *      SHOTS=<carpeta> guarda capturas; AXE_PATH=<…/axe.min.js> mira la accesibilidad.
 */
'use strict';

process.env.DEMO_PORT ||= '4501'; process.env.DEMO_WEB_PORT ||= '4502';
process.env.API_RATE_PER_MINUTE = '100000';
const path = require('path');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');
const B = path.join(__dirname, '../../backend');
const { prepareDemo, CHROME } = require(path.join(B, 'scripts/demo-account.js'));
const SHOTS = process.env.SHOTS || '', AXE = process.env.AXE_PATH || '';
let ok = 0, bad = 0;
const check = (name, cond, extra = '') => { if (cond) { ok++; console.log(`✅ ${name}`); } else { bad++; console.log(`❌ ${name} ${extra}`); } };

(async () => {
  const log = console.log; console.log = () => {}; console.warn = () => {};
  const write = process.stdout.write.bind(process.stdout); // el backend escribe cada petición
  process.stdout.write = (s, ...a) => (/^(GET|POST|PUT|PATCH|DELETE|HEAD) \//.test(String(s).replace(/\x1b\[\d*m/g, '')) ? true : write(s, ...a));
  const demo = await prepareDemo();
  console.log = (...a) => { if (/^(✅|❌)/.test(String(a[0]))) log(...a); };
  const browser = await chromium.launch({ executablePath: CHROME });
  const errors = [], a11y = []; let views = 0;

  async function open(url, { lang = 'es', width = 1280, theme = 'light' } = {}) {
    const c = await browser.newContext({ viewport: { width, height: width < 600 ? 800 : 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await c.addInitScript(([tok, l, th]) => { try { sessionStorage.setItem('nokfi_session_token', tok); localStorage.setItem('nokfi_lang', l); localStorage.setItem('nokfi_theme', th); } catch { /* nada */ } }, [demo.token, lang, theme]);
    const p = await c.newPage(); p.setDefaultTimeout(8000);
    p.on('console', m => { if (m.type() === 'error' && !/net::ERR/.test(m.text())) errors.push(m.text().slice(0, 200)); });
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(demo.webUrl + url, { waitUntil: 'networkidle' });
    return p;
  }
  async function axe(p, name) {
    if (!AXE) return;
    await p.addScriptTag({ path: AXE });
    const found = await p.evaluate(async () => {
      const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] });
      return r.violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => `${v.id}×${v.nodes.length} ${v.nodes.slice(0, 2).map(n => n.html.slice(0, 120)).join(' | ')}`);
    });
    views++; a11y.push(...found.map(f => `${name}: ${f}`));
  }
  const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true }); };
  const fits = (p) => p.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, raw: (document.body.innerText.match(/\b(apiDocs|dev|common)\.[a-zA-Z_]{2,}|\{[a-z]\}/g) || []).join() }));

  try {
    const { GROUPS, EVENTS } = await import('../src/pages/apiDocsData.js');
    const tools = GROUPS.flatMap(g => g.tools.map(t => t[0])), routes = GROUPS.flatMap(g => g.endpoints.map(e => `/api/v1${e[1]}`));
    for (const [lang, width, theme] of [['es', 1280, 'light'], ['en', 360, 'dark'], ['fr', 360, 'light'], ['de', 360, 'dark'], ['it', 768, 'dark'], ['pl', 360, 'light']]) {
      const p = await open(lang === 'en' ? '/en/api-docs' : '/api-docs', { lang, width, theme });
      const names = await p.locator('main code').allInnerTexts(), r = await fits(p);
      const miss = [...tools, ...EVENTS, ...routes].filter(x => !names.includes(x));
      check(`/api-docs · ${lang} ${width}px ${theme}: todo está, cabe y está traducido`, !miss.length && r.over <= 0 && !r.raw, JSON.stringify({ miss, ...r }));
      const text = await p.locator('main').innerText();
      check(`/api-docs · ${lang}: dice 120 por minuto, cuántas herramientas hay y la dirección para conectar sin clave`, /\b120\b/.test(text) && text.includes(String(tools.length)) && names.some(n => n.trim() === 'https://nokfi.app/api/mcp'));
      await axe(p, `api-docs ${lang} ${theme}`); await shot(p, `api-docs-${lang}-${width}`);
      await p.context().close();
    }

    const { createApiKey } = require(path.join(B, 'db/apikeys')), key = createApiKey(demo.licId, 'Claude').key;
    const rpc = (method, params) => fetch(`http://localhost:${process.env.DEMO_PORT}/api/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }).then(r => r.json());
    await rpc('tools/list', {}); await rpc('tools/call', { name: 'spendable_now', arguments: {} }); await rpc('tools/call', { name: 'get_invoice', arguments: { id: 999 } });
    for (const [lang, width, theme] of [['es', 1280, 'light'], ['de', 360, 'dark']]) {
      const p = await open('/app/dev/registro', { lang, width, theme });
      const list = (await p.locator('main li').allInnerTexts()).join('\n'), r = await fits(p);
      check(`Registro · ${lang} ${width}px: cada herramienta con su nombre y su resultado`, /MCP · spendable_now/.test(list) && /404[\s\S]{0,80}MCP · get_invoice[\s\S]{0,20}not_found/.test(list) && /MCP\s/.test(list) && !/api\/mcp/.test(list) && r.over <= 0 && !r.raw, JSON.stringify(r) + list.slice(0, 400));
      await axe(p, `registro ${lang}`); await shot(p, `registro-${lang}-${width}`);
      await p.context().close();
    }
    const s = await open('/app/dev');
    check('Resumen: el último error dice qué herramienta fue', /MCP · get_invoice → 404 · not_found/.test(await s.locator('main').innerText()));
    await shot(s, 'resumen');

    /* Una factura con otra cuenta: el dueño la ve entera antes de decidir. */
    const D = require(path.join(B, 'db/invoicing')), A = require(path.join(B, 'db/agents')), OTHER = 'ES79 2100 0813 6101 2345 6789';
    D.saveBillingProfile(demo.licId, { legal_name: 'Taller Mario SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid', province: 'Madrid', iban: 'ES9121000418450200051332', payment_terms_days: 15 });
    const agent = createApiKey(demo.licId, 'Claude cobros');
    A.saveProfile(demo.licId, agent.id, { name: 'Claude cobros', levels: { collections: 3, expenses: 3, invoices: 3, taxes: 3 }, max_amount: 5000 });
    const ask = (key, extra) => fetch(`http://localhost:${process.env.DEMO_PORT}/api/v1/invoices`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${agent.key}`, 'Idempotency-Key': key }, body: JSON.stringify({ customer: { name: 'Reformas Ana SL', tax_id: 'A58818501' }, lines: [{ description: 'Pintura del local', unit_price: 400, vat_rate: 21 }], ...extra }) }).then(r => r.json());
    const one = await ask('otra1', { iban: OTHER, notes: 'Hemos cambiado de banco.\nGracias por la confianza' });
    const link = `/app/aprobar#${A.createApprovalLink(demo.licId, 'agent', one.approval_id, '2099-01-01 00:00:00')}`;
    const said = {};
    for (const [lang, width, theme] of [['es', 1280, 'light'], ['en', 360, 'dark'], ['fr', 360, 'light'], ['de', 360, 'dark'], ['it', 768, 'dark'], ['pl', 360, 'light']]) {
      await Promise.all([['Inicio', '/app/home'], ['email', link], ['Agentes', '/app/dev/agentes']].map(async ([name, url]) => {
        const p = await open(url, { lang, width, theme }), warn = p.locator('p', { hasText: OTHER }).first();
        await warn.waitFor();
        const r = await fits(p), text = await warn.innerText(), body = await p.locator('body').innerText();
        const look = await warn.evaluate(n => { const b = n.getBoundingClientRect(), v = document.createElement('i'); v.style.color = 'var(--negative)'; document.body.append(v); const red = getComputedStyle(v).color; v.remove(); return { red: getComputedStyle(n).color === red, inside: b.left >= 0 && b.right <= innerWidth, cut: n.scrollWidth > n.clientWidth + 1 }; });
        (said[lang] ||= new Set()).add(text.trim());
        check(`Otra cuenta · ${name} · ${lang} ${width}px ${theme}: en rojo, entera, con las notas, y cabe`, look.red && look.inside && !look.cut && body.includes('«Hemos cambiado de banco.') && body.split(OTHER).length - 1 === (name === 'Agentes' ? 2 : 1) /* allí, también en el historial */ && r.over <= 0 && !r.raw, JSON.stringify({ ...look, ...r, text, veces: body.split(OTHER).length - 1 }));
        await axe(p, `otra cuenta ${name} ${lang}`); await shot(p, `otra-cuenta-${name}-${lang}-${width}`);
        await p.context().close();
      }));
    }
    check('Otra cuenta: la misma frase en las tres pantallas y distinta en cada idioma', Object.values(said).every(x => x.size === 1) && new Set(Object.values(said).map(x => [...x][0])).size === 6);
    {
      const p = await open('/app/home'), before = D.listInvoices(demo.licId, {}).length;
      await p.getByRole('button', { name: 'Aprobar', exact: true }).first().click();
      await p.locator('p', { hasText: OTHER }).first().waitFor({ state: 'detached' });
      const made = D.listInvoices(demo.licId, {});
      check('Otra cuenta: al aprobarla en Inicio, se emite con ella', made.length === before + 1 && made.some(i => i.iban === OTHER.replace(/ /g, '')), String(made.length - before));
      await p.goto(`${demo.webUrl}/app/dev/agentes`, { waitUntil: 'networkidle' });
      const hist = await p.locator('main li', { hasText: `IBAN ${OTHER}` }).count();
      check('Otra cuenta: queda escrita en el historial del agente', hist >= 1, String(hist)); await shot(p, 'otra-cuenta-historial');
      await p.context().close();
    }
    check('sin errores en la consola', !errors.length, errors.slice(0, 3).join(' | '));
    if (AXE) check(`accesibilidad: sin fallos graves en ${views} vistas`, !a11y.length, a11y.slice(0, 6).join('\n   '));
  } catch (e) { check('la prueba llega al final', false, e.stack); }
  await browser.close(); demo.close();
  console.log = log; console.log(`${bad ? '❌' : '✅'} ${ok} OK, ${bad} FAIL`);
  process.exit(bad ? 1 : 0);
})();
