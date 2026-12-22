/**
 * S21 — automatizaciones, en el navegador y con el backend de verdad (réplica local
 * con la cuenta de ejemplo de backend/scripts/demo-account.js; no toca producción).
 *   A  Aprobar desde el email (/app/aprobar#token) y desde Inicio y Agentes
 * En cada pantalla: sin errores de consola, sin desbordes a 360 px ni textos sin traducir.
 * Uso: VITE_API_URL=/api npm run build && node test/s21-automatizaciones.e2e.cjs   (SHOTS=<carpeta> guarda capturas; ONLY=A)
 */
'use strict';

process.env.DEMO_PORT ||= '4305'; process.env.DEMO_WEB_PORT ||= '4306';
process.env.API_RATE_PER_MINUTE = '100000';
const path = require('path');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');
const B = path.join(__dirname, '../../backend');
const { prepareDemo, CHROME } = require(path.join(B, 'scripts/demo-account.js'));
const SHOTS = process.env.SHOTS || '';
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
let ok = 0, bad = 0;
const check = (name, cond, extra = '') => { if (cond) { ok++; console.log(`✅ ${name}`); } else { bad++; console.log(`❌ ${name} ${extra}`); } };

(async () => {
  const log = console.log; console.log = () => {}; console.warn = () => {};
  const write = process.stdout.write.bind(process.stdout); // el backend escribe cada petición
  process.stdout.write = (s, ...a) => (/^(GET|POST|PUT|PATCH|DELETE|HEAD) \//.test(String(s).replace(/\x1b\[\d*m/g, '')) ? true : write(s, ...a));
  const demo = await prepareDemo();
  console.log = (...a) => { if (/^(✅|❌|──)/.test(String(a[0]))) log(...a); };
  const browser = await chromium.launch({ executablePath: CHROME });
  const errors = [];

  /** Página con sesión (o sin ella), idioma, ancho y tema. */
  async function open(url, { auth = true, lang = 'es', width = 1280, theme = 'light' } = {}) {
    const c = await browser.newContext({ viewport: { width, height: width < 600 ? 800 : 900 }, reducedMotion: 'reduce', serviceWorkers: 'block', acceptDownloads: true });
    await c.addInitScript(([tok, l, th]) => { try { if (tok) sessionStorage.setItem('nokfi_session_token', tok); localStorage.setItem('nokfi_lang', l); localStorage.setItem('nokfi_theme', th); localStorage.setItem('nokfi.news.2026-10-invoicing', '1'); } catch { /* nada */ } }, [auth ? demo.token : null, lang, theme]);
    const p = await c.newPage();
    p.on('console', m => { if (m.type() === 'error' && !/404|409|400|429|422|net::ERR/.test(m.text())) errors.push(`${url}: ${m.text().slice(0, 200)}`); });
    p.on('pageerror', e => errors.push(`${url}: ${e.message}`));
    await p.goto(demo.webUrl + url, { waitUntil: 'networkidle' });
    return p;
  }
  const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true }); };
  const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const rawKeys = (p) => p.evaluate(() => (document.body.innerText.match(/\b(approvals|bank|auto|quotes|recurring|quarterClose|finance|dev|home|common)\.[a-zA-Z_]{3,}\b/g) || []).join());
  /** La misma pantalla en móvil, oscuro y los otros idiomas. */
  async function everywhere(name, url, opts = {}) {
    await Promise.all([['es', 360, 'dark'], ['en', 1280, 'dark'], ['fr', 360, 'light'], ['de', 360, 'light'], ['it', 768, 'light'], ['pl', 360, 'light']].map(async ([lang, width, theme]) => {
      const p = await open(url, { ...opts, lang, width, theme });
      const o = await overflow(p), k = await rawKeys(p);
      check(`${name} · ${lang} ${width}px ${theme}: cabe y está traducido`, o <= 0 && !k, `desborde ${o}px ${k}`);
      await shot(p, `${name}-${lang}-${width}`);
      await p.context().close();
    }));
  }
  const T = { check, open, shot, everywhere, demo, B, req: (m) => require(path.join(B, m)) };
  const parts = { A: partA };
  for (const [k, fn] of Object.entries(parts)) if (!only || only.includes(k)) { try { await fn(T); } catch (e) { check(`parte ${k} terminó`, false, e.stack.slice(0, 600)); } }
  check('sin errores de consola', errors.length === 0, errors.join('\n'));
  await browser.close(); demo.close();
  log(`${ok} OK  ${bad} FAIL`);
  process.exit(bad ? 1 : 0);
})();

async function partA({ check, open, shot, everywhere, demo, req }) {
  const A = req('db/agents'), F = req('db/finance');
  const { createApiKey } = req('db/apikeys');
  const key = createApiKey(demo.licId, 'Claude').key;
  const ask = async (i, extra = {}) => (await fetch(`http://localhost:${process.env.DEMO_PORT}/api/v1/agent/add_ledger_entries`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ entries: [{ type: 'expense', party_name: 'Alquiler Local SL', invoice_number: `Z-${i}`, invoice_date: '2026-12-01', base: 500, vat_rate: 21, vat_amount: 105, total: 605, ...extra }] }) })).json();
  const link = (r) => `/app/aprobar#${A.createApprovalLink(demo.licId, 'agent', r.approval_id, '2099-01-01 00:00:00')}`;
  const has = (i) => F.allEntries(demo.licId).some(e => e.invoice_number === `Z-${i}`);

  const u1 = link(await ask(1));
  let p = await open(u1, { auth: false });
  check('A enlace del email sin sesión: enseña qué se pide', /Claude te pide permiso/.test(await p.innerText('main')) && /605,00/.test(await p.innerText('main')) && !has(1));
  await shot(p, 'A-enlace');
  await p.getByRole('button', { name: 'Aprobar' }).click(); await p.getByText('Aprobado y hecho').waitFor({ timeout: 5000 });
  check('A aprobar desde el enlace: queda hecho en el libro', has(1));
  await shot(p, 'A-hecho');
  await p.reload({ waitUntil: 'networkidle' });
  check('A volver a abrir el enlace: dice que ya está hecho y no hay botones', /Aprobado y hecho/.test(await p.innerText('main')) && await p.getByRole('button', { name: 'Aprobar' }).count() === 0);
  await p.context().close();
  p = await open('/app/aprobar', { auth: false });
  check('A enlace incompleto: lo explica', /ya no sirve/.test(await p.innerText('main'))); await p.context().close();

  await ask(2); await ask(3);
  p = await open('/app/home');
  check('A Inicio enseña lo pendiente', await p.getByRole('button', { name: 'Aprobar' }).count() === 2);
  await shot(p, 'A-inicio');
  await p.getByRole('button', { name: 'Rechazar' }).first().click(); await p.waitForTimeout(700);
  check('A rechazar desde Inicio: desaparece y no se hace', await p.getByRole('button', { name: 'Aprobar' }).count() === 1 && !has(3));
  await p.context().close();
  p = await open('/app/dev/agentes');
  await p.getByRole('button', { name: 'Aprobar' }).click(); await p.waitForTimeout(700);
  check('A aprobar desde Agentes: hecho', has(2) && await p.getByRole('button', { name: 'Aprobar' }).count() === 0);
  await p.getByRole('checkbox').first().click(); await p.waitForTimeout(500);
  check('A avisos por email: el interruptor se guarda', A.getApprovalEmails(demo.licId) === false);
  await shot(p, 'A-agentes'); await p.context().close(); A.setApprovalEmails(demo.licId, true);

  await ask(4);
  await everywhere('A-inicio', '/app/home');
  await everywhere('A-enlace', link(await ask(5)), { auth: false });
}
