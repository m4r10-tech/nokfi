/**
 * S23 — Desarrolladores › Plantillas con las seis de n8n, y su sección en /api-docs, en el navegador
 * (réplica local de backend/scripts/demo-account.js; no toca producción).
 *   Los 6 idiomas, cada uno en un ancho (360, 768 y 1280 px) y un color, y las seis fichas en los tres anchos en claro y en oscuro.
 *   Cada archivo se descarga de verdad, con el teclado en la primera, y es el del idioma de la pantalla.
 * Uso: npm run build:spa (con VITE_API_URL=/api) && node test/s23-n8n.e2e.cjs
 *      SHOTS=<carpeta> guarda capturas; AXE_PATH=<…/axe.min.js> mira la accesibilidad.
 */
'use strict';

process.env.DEMO_PORT ||= '4551'; process.env.DEMO_WEB_PORT ||= '4552';
process.env.API_RATE_PER_MINUTE = '100000';
const fs = require('fs'), path = require('path');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');
const { prepareDemo, CHROME } = require(path.join(__dirname, '../../backend/scripts/demo-account.js'));
const SHOTS = process.env.SHOTS || '', AXE = process.env.AXE_PATH || '';
const VIEWS = [['es', 1280, 'light'], ['en', 768, 'dark'], ['fr', 360, 'light'], ['de', 360, 'dark'], ['it', 1280, 'dark'], ['pl', 768, 'light'], ['es', 360, 'dark'], ['de', 768, 'light']];
let ok = 0, bad = 0;
const check = (name, cond, extra = '') => { if (cond) { ok++; console.log(`✅ ${name}`); } else { bad++; console.log(`❌ ${name} ${typeof extra === 'string' ? extra : JSON.stringify(extra)}`); } };

(async () => {
  const log = console.log; console.log = () => {}; console.warn = () => {}; console.error = () => {};
  const write = process.stdout.write.bind(process.stdout); // el backend escribe cada petición
  process.stdout.write = (s, ...a) => (/^(GET|POST|PUT|PATCH|DELETE|HEAD) \//.test(String(s).replace(/\x1b\[\d*m/g, '')) ? true : write(s, ...a));
  const demo = await prepareDemo();
  console.log = (...a) => { if (/^(✅|❌)/.test(String(a[0]))) log(...a); };
  const browser = await chromium.launch({ executablePath: CHROME }), errors = [], a11y = []; let views = 0;
  const { N8N_TEMPLATES, templateFile, flowOf } = await import('../src/pages/dev/templates.js');
  const PUBLIC = path.join(__dirname, '../public');
  const axe = async (p, name) => {
    if (!AXE) return;
    await p.addScriptTag({ path: AXE });
    const found = await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }, resultTypes: ['violations'] })).violations
      .filter(v => ['serious', 'critical'].includes(v.impact)).map(v => `${v.id}×${v.nodes.length} ${v.nodes.slice(0, 2).map(n => n.html.slice(0, 120)).join(' | ')}`));
    views++; a11y.push(...found.map(f => `${name}: ${f}`));
  };
  const fits = (p) => p.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, raw: (document.body.innerText.match(/\b(apiDocs|dev|common)\.[a-zA-Z_]{2,}/g) || []).join(),
    out: [...document.querySelectorAll('main section.card *')].filter(e => { const r = e.getBoundingClientRect(), c = e.closest('section.card').getBoundingClientRect(); return r.width && (r.right > c.right + 1 || r.left < c.left - 1); }).length }));

  const parts = VIEWS.map(([lang, width, theme]) => async () => {
    const t = (k) => k.split('.').reduce((o, x) => o[x], dict), dict = (await import(`../src/i18n/${lang}.js`)).default, id = `${lang} ${width}px ${theme}`;
    const c = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block', acceptDownloads: true });
    await c.addInitScript(([l, th, s]) => { try { localStorage.setItem('nokfi_lang', l); localStorage.setItem('nokfi_theme', th); localStorage.setItem('nokfi.news.2026-10-invoicing', '1'); sessionStorage.setItem('nokfi_session_token', s); } catch { /* nada */ } }, [lang, theme, demo.token]);
    c.setDefaultTimeout(8000);
    c.on('page', p => { p.on('console', m => { if (m.type() === 'error' && !/net::ERR/.test(m.text())) errors.push(m.text().slice(0, 200)); }); p.on('pageerror', e => errors.push(e.message)); });
    const p = await c.newPage(); await p.goto(`${demo.webUrl}/app/dev/plantillas`, { waitUntil: 'networkidle' });
    const cards = p.locator('main section.card').filter({ has: p.locator('a[download]') }); await cards.nth(5).waitFor();
    const titles = await cards.locator('h2').allInnerTexts(), files = N8N_TEMPLATES.map(x => fs.readFileSync(path.join(PUBLIC, templateFile(x, lang)), 'utf8'));
    check(`${id}: seis fichas, con las tres nuevas primero`, titles.join('|') === N8N_TEMPLATES.map(x => t(`dev.tpl_${x.id}_title`)).join('|') && N8N_TEMPLATES.slice(0, 3).map(x => x.id).join() === 'suppliers,sale,events', titles);
    const drawn = [], want = files.map(f => { const s = flowOf(JSON.parse(f)); return [...s.main, ...s.other.flatMap(o => [t('dev.flowOther'), o.from, ...o.to])].join('|'); });
    for (let i = 0; i < 6; i++) { const card = cards.nth(i); drawn.push([...await card.locator('ol li').allInnerTexts(), ...await card.locator('ol ~ div:not(:last-child) > span').allInnerTexts()].join('|')); }
    check(`${id}: cada ficha dibuja los pasos de su archivo, también las otras salidas`, drawn.join('\n') === want.join('\n'), { drawn, want });
    const got = [];
    for (let i = 0; i < 6; i++) {
      const a = cards.nth(i).locator('a[download]');
      const [d] = await Promise.all([p.waitForEvent('download'), i === 0 ? a.focus().then(() => p.keyboard.press('Enter')) : a.click()]);
      got.push(fs.readFileSync(await d.path(), 'utf8') === files[i] && d.suggestedFilename() === path.basename(N8N_TEMPLATES[i].file));
    }
    check(`${id}: se descargan las seis, en su idioma (la primera, con el teclado)`, got.every(Boolean), got);
    const r = await fits(p); check(`${id}: cabe y está traducida`, r.over <= 0 && !r.raw && !r.out, r);
    await axe(p, `plantillas ${id}`); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `plantillas-${lang}-${width}-${theme}.png`), fullPage: true });
    const docs = await c.newPage(); await docs.goto(`${demo.webUrl}${lang === 'en' ? '/en' : ''}/api-docs`, { waitUntil: 'networkidle' });
    const line = docs.getByText(t('apiDocs.n8nNode')); await line.waitFor(); const r2 = await fits(docs), text = await docs.innerText('main');
    check(`${id}: /api-docs dice cómo instalar el nodo y enlaza las seis plantillas`, r2.over <= 0 && !r2.raw && N8N_TEMPLATES.every(x => text.includes(t(`dev.tpl_${x.id}_title`))), r2);
    if (SHOTS) { await line.scrollIntoViewIfNeeded(); await docs.screenshot({ path: path.join(SHOTS, `api-docs-${lang}-${width}-${theme}.png`) }); }
    await c.close();
  });
  const res = await Promise.allSettled(parts.map(f => f()));
  res.forEach((r, i) => { if (r.status === 'rejected') check(`${VIEWS[i].join(' ')} acaba`, false, String(r.reason?.stack || r.reason).slice(0, 700)); });
  check('sin errores en la consola', !errors.length, [...new Set(errors)].slice(0, 5));
  if (AXE) check(`axe: sin fallos graves en ${views} pantallas`, !a11y.length, a11y.slice(0, 6));
  await browser.close();
  log(`\n✅ ${ok}  ❌ ${bad}`);
  process.exit(bad ? 1 : 0);
})();
