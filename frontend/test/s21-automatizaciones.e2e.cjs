/**
 * S21 — automatizaciones, en el navegador y con el backend de verdad (réplica local
 * con la cuenta de ejemplo de backend/scripts/demo-account.js; no toca producción).
 *   A  Aprobar desde el email (/app/aprobar#token) y desde Inicio y Agentes
 *   B  Extracto del banco (Finanzas → Banco): subir, confirmar, decidir y deshacer
 *   C  Automatizaciones: ensayo, encender, pedir permiso y apagar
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
    const p = await c.newPage(); p.setDefaultTimeout(8000);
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
  const parts = { A: partA, B: partB, C: partC };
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

async function partB({ check, open, shot, everywhere, demo, req }) {
  const F = req('db/finance'), { getCompanyProfile, upsertCompanyProfile } = req('db/database');
  const by = (n) => F.allEntries(demo.licId).find(e => e.invoice_number === n);
  const dmy = (d) => d.split('-').reverse().join('/'), ago = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  F.insertEntries(demo.licId, ['G-1001', 'G-1002'].map(n => F.normalizeEntry({ type: 'income', party_name: 'Gemelos SL', invoice_number: n, invoice_date: ago(30), base: 500, vat_rate: 0, vat_amount: 0, total: 500 }).entry));
  upsertCompanyProfile(demo.licId, { cash_balance: 6200, cash_balance_date: ago(20) });
  const csv = Buffer.from(['Titular;Taller García', '', 'Fecha;Concepto;Importe;Saldo',
    `${dmy(ago(1))};TRANSF GRUAS RAMIREZ F-2026-067;1.161,60;9.000,00`, `${dmy(ago(2))};GEMELOS SL;500,00;7.838,40`, `${dmy(ago(3))};COMPRA FERRETERIA EL TORNILLO;-88,40;7.338,40`,
    `${dmy(ago(4))};RECIBO TGSS CUOTA AUTONOMOS;-310,00;7.426,80`, `${dmy(ago(5))};INGRESO EN EFECTIVO;250,00;7.736,80`].join('\n'), 'latin1');
  const file = { name: 'movimientos.csv', mimeType: 'text/csv', buffer: csv };

  let p = await open('/app/finanzas/cobros');
  await p.getByRole('link', { name: /Sube el extracto/ }).click(); await p.getByRole('heading', { name: /Suelta aquí/ }).waitFor();
  check('B se llega desde Cobros', p.url().endsWith('/finanzas/banco'));
  await p.setInputFiles('input[type=file]', { name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from('Producto;Stock\nTornillo;5') });
  await p.getByText('No encontramos en este archivo').waitFor(); check('B un archivo que no es un extracto: lo explica', true);
  await p.setInputFiles('input[type=file]', file); await p.getByRole('button', { name: 'Guardar y cuadrar' }).waitFor();
  check('B antes de guardar enseña qué hay y no envía nada', /5 movimientos/.test(await p.innerText('main')) && /9\.000,00/.test(await p.innerText('main')) && req('db/bank').listMovements(demo.licId).length === 0);
  await shot(p, 'B-vista-previa');
  await p.getByRole('button', { name: 'Guardar y cuadrar' }).click(); await p.getByRole('button', { name: 'Confirmar 1' }).waitFor();
  const prof = getCompanyProfile(demo.licId);
  check('B saldo del extracto guardado con su fecha', prof.cash_balance === 9000 && prof.cash_balance_date === ago(1), JSON.stringify([prof.cash_balance, prof.cash_balance_date]));
  check('B nada queda cobrado sin confirmar', !by('F-2026-067').paid);
  await shot(p, 'B-cuadrar');
  await everywhere('B-cuadrar', '/app/finanzas/banco');
  await p.getByRole('button', { name: 'Confirmar 1' }).click(); await p.getByText('1 factura al día').waitFor();
  check('B confirmar: cobrada con la fecha del banco', by('F-2026-067').paid && by('F-2026-067').paid_at === ago(1));
  await p.locator('select').selectOption({ index: 2 }); await p.getByRole('button', { name: 'Es esta' }).click(); await p.waitForTimeout(500);
  check('B dudoso: se cobra solo la elegida', by('G-1002').paid !== by('G-1001').paid);
  await p.getByRole('button', { name: 'No lleva factura' }).first().click(); await p.waitForTimeout(400);
  await p.getByText('Confirmados', { exact: false }).first().click();
  await p.getByRole('button', { name: 'Deshacer' }).first().click(); await p.waitForTimeout(500);
  check('B deshacer: vuelve a estar pendiente', [by('F-2026-067'), by('G-1001'), by('G-1002')].filter(e => e.paid).length === 1);
  await p.setInputFiles('input[type=file]', file); await p.getByRole('button', { name: 'Guardar y cuadrar' }).click(); await p.getByText('ya estaban guardados').waitFor();
  check('B subirlo dos veces no duplica', req('db/bank').listMovements(demo.licId).length === 5);
  await p.goto(demo.webUrl + '/app/finanzas/prevision', { waitUntil: 'networkidle' });
  check('B la previsión sale del saldo nuevo', /9\.000/.test(await p.innerText('main')));
  await p.context().close();
  p = await open('/app/finanzas/banco');
  await p.getByRole('button', { name: 'Borrar los movimientos' }).click(); await p.getByRole('dialog').getByRole('button', { name: 'Borrar los movimientos' }).click(); await p.waitForTimeout(500);
  check('B borrar los movimientos', req('db/bank').listMovements(demo.licId).length === 0);
  await p.context().close();
}

async function partC({ check, open, shot, everywhere, demo, req }) {
  const DB = req('db/automations'), Auto = req('services/automations'), { getLicenseById } = req('db/database');
  const main = (p) => p.innerText('main');
  let p = await open('/app/home');
  await p.getByRole('link', { name: 'Automatizaciones' }).first().click(); await p.getByRole('heading', { name: 'Automatizaciones' }).waitFor();
  const card = (n) => p.locator('section', { has: p.getByRole('heading', { name: n }) });
  const c = card('Que nadie me deba dinero mucho tiempo');
  check('C todo sale apagado', await p.getByRole('button', { name: 'Probar y encender' }).count() === 4);
  await c.getByRole('button', { name: 'Probar y encender' }).click(); await c.getByText('En los últimos 30 días').waitFor();
  check('C el ensayo enseña datos de la cuenta', /Transportes López|Grúas Ramírez/.test(await c.innerText()) && /te preguntará por/.test(await c.innerText()));
  await shot(p, 'C-ensayo');
  await c.getByLabel('Días vencida para el primer aviso').fill('abc');
  check('C un dato que no vale no deja encender', await c.getByRole('button', { name: 'Encender', exact: true }).isDisabled() && /Entre 1 y 90/.test(await c.innerText()));
  await c.getByLabel('Días vencida para el primer aviso').fill('3');
  await c.getByRole('radio', { name: 'Hazlo solo' }).click(); await c.getByLabel('Hasta qué importe (€)').fill('1.500,50');
  await c.getByText('saldrán emails a clientes').waitFor();
  check('C en «hazlo solo» avisa de lo que saldrá al encender', true); await shot(p, 'C-solo');
  await c.getByRole('radio', { name: 'Pregúntame antes' }).click(); await p.waitForTimeout(700);
  await c.getByRole('button', { name: 'Encender', exact: true }).click(); await c.getByText('Encendida').waitFor();
  const row = DB.get(demo.licId, 'collect');
  check('C queda encendida, preguntando y a los 3 días', row.enabled && row.mode === 'ask' && row.params.days === 3 && DB.listRuns(demo.licId).length === 0, JSON.stringify(row));
  // El servidor la pasa cada 5 minutos; aquí se lanza una pasada a las 10:00.
  const at = new Date(); at.setUTCHours(10, 0, 0, 0);
  await Auto.runOne(getLicenseById(demo.licId), DB.get(demo.licId, 'collect'), at);
  const n = DB.listPending(demo.licId).length;
  await p.goto(demo.webUrl + '/app/home', { waitUntil: 'networkidle' });
  check('C lo que pide sale en Inicio con cliente e importe', n > 0 && await p.getByRole('button', { name: 'Aprobar' }).count() === n && /Nokfi · Reclamar un cobro por email/.test(await main(p)));
  await shot(p, 'C-inicio');
  await p.getByRole('button', { name: 'Aprobar' }).first().click(); await p.getByText('el email no ha podido salir').waitFor();
  check('C sin servicio de email: lo dice y sigue pendiente', DB.listPending(demo.licId).length === n);
  await p.getByRole('button', { name: 'Rechazar' }).first().click(); await p.waitForTimeout(600);
  check('C rechazar: desaparece', DB.listPending(demo.licId).length === n - 1);
  await p.goto(demo.webUrl + '/app/finanzas/cobros', { waitUntil: 'networkidle' });
  check('C Cobros dice que la lleva la automatización', /se encarga tu automatización/.test(await main(p)));
  Auto.save(getLicenseById(demo.licId), 'cash_alert', { enabled: true, params: { threshold: 5000, days: 60 } });
  Auto.save(getLicenseById(demo.licId), 'bills_due', { enabled: true });
  req('db/database').upsertCompanyProfile(demo.licId, { cash_balance: 6200, cash_balance_date: new Date(Date.now() - 45 * 86400000).toISOString().slice(0, 10) });
  await p.goto(demo.webUrl + '/app/home', { waitUntil: 'networkidle' });
  check('C Inicio avisa si una automatización no puede trabajar bien', /necesita que la mires/.test(await main(p)) && /45 días/.test(await main(p)));
  await Promise.all([everywhere('C-auto', '/app/automatizaciones'), (async () => {
    for (const lang of ['de', 'pl']) { const q = await open('/app/automatizaciones', { lang, width: 360 }); await q.locator('section button[aria-expanded=false]').nth(3).click(); await q.waitForTimeout(700); check(`C panel abierto · ${lang} 360px cabe`, await q.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)); await q.context().close(); }
  })()]);
  await p.goto(demo.webUrl + '/app/automatizaciones', { waitUntil: 'networkidle' });
  await card('Que nadie me deba dinero mucho tiempo').getByRole('button', { name: 'Apagar' }).click(); await p.waitForTimeout(700);
  check('C apagar: nada queda esperando', !DB.get(demo.licId, 'collect').enabled && DB.listPending(demo.licId).length === 0);
  await shot(p, 'C-historial');
  await p.context().close();
}
