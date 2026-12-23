/**
 * S21 — automatizaciones, en el navegador y con el backend de verdad (réplica local
 * con la cuenta de ejemplo de backend/scripts/demo-account.js; no toca producción).
 *   A  Aprobar desde el email (/app/aprobar#token) y desde Inicio y Agentes
 *   B  Extracto del banco (Finanzas → Banco): subir, confirmar, decidir y deshacer
 *   C  Automatizaciones: ensayo, encender, pedir permiso y apagar
 *   D  Presupuestos y facturas que se repiten: crear, enviar, facturar, repetir y emitir las del día
 *   E  Trimestre: qué falta, pedir la factura, adjuntar y guardar documentos, ZIP y envío a la gestoría
 * En cada pantalla: sin errores de consola, sin desbordes a 360 px ni textos sin traducir.
 * Uso: VITE_API_URL=/api npm run build && node test/s21-automatizaciones.e2e.cjs   (SHOTS=<carpeta> guarda capturas; ONLY=A;
 *      AXE_PATH=<…/axe.min.js> mira también la accesibilidad de cada pantalla: se instala como en s15b-a11y)
 */
'use strict';

process.env.DEMO_PORT ||= '4305'; process.env.DEMO_WEB_PORT ||= '4306';
process.env.API_RATE_PER_MINUTE = '100000';
const path = require('path');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');
const B = path.join(__dirname, '../../backend');
const { prepareDemo, CHROME } = require(path.join(B, 'scripts/demo-account.js'));
const SHOTS = process.env.SHOTS || '', AXE = process.env.AXE_PATH || '';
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
    p.on('console', m => { if (m.type() === 'error' && !/404|409|400|415|429|422|net::ERR/.test(m.text())) errors.push(`${url}: ${m.text().slice(0, 200)}`); });
    p.on('pageerror', e => errors.push(`${url}: ${e.message}`));
    await p.goto(demo.webUrl + url, { waitUntil: 'networkidle' });
    return p;
  }
  const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true }); if (AXE) await axe(p, name); };
  /** Accesibilidad de lo que se ve en ese momento, en claro y en oscuro (los mismos fallos que mira s15b-a11y). */
  const a11y = []; let views = 0;
  async function axe(p, name) {
    await p.addScriptTag({ path: AXE });
    const found = await p.evaluate(async () => {
      const html = document.documentElement, was = html.className, out = [];
      for (const theme of ['light', 'dark']) {
        html.classList.remove('theme-light', 'theme-dark'); html.classList.add(`theme-${theme}`); await new Promise(r => setTimeout(r, 250));
        const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }, resultTypes: ['violations'] });
        out.push(...r.violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => `${theme} ${v.id}×${v.nodes.length} ${v.nodes.slice(0, 3).map(n => `${n.html.slice(0, 110)} (${(n.any[0]?.message || '').slice(0, 130)})`).join(' | ')}`));
      }
      html.className = was;
      return out;
    });
    views += 2; a11y.push(...found.map(f => `${name}: ${f}`));
  }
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
  const parts = { A: partA, B: partB, C: partC, D: partD, E: partE };
  for (const [k, fn] of Object.entries(parts)) if (!only || only.includes(k)) { try { await fn(T); } catch (e) { check(`parte ${k} terminó`, false, e.stack.slice(0, 600)); } }
  check('sin errores de consola', errors.length === 0, errors.join('\n'));
  if (AXE) check(`accesibilidad: axe sin fallos serious/critical en ${views} vistas`, views > 0 && a11y.length === 0, `\n${a11y.join('\n')}`);
  await browser.close(); demo.close();
  log(`${ok} OK  ${bad} FAIL`);
  process.exit(bad ? 1 : 0);
})();

/** ¿El aviso de error se ve sin mover la página? */
const inView = (p) => p.locator('main [role=alert]').first().evaluate(e => { const b = e.getBoundingClientRect(); return b.height > 0 && b.top >= 0 && b.bottom <= innerHeight; }, null, { timeout: 3000 }).catch(() => false);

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
  for (const x of A.listApprovals(demo.licId, { pending: true })) A.decideApproval(demo.licId, x.id, false); // las partes C y D cuentan lo que espera en Inicio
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
  await p.setViewportSize({ width: 1280, height: 420 }); await p.route('**/api/bank', (r) => (r.request().method() === 'DELETE' ? r.abort('connectionclosed') : r.continue()));
  await p.getByRole('button', { name: 'Borrar los movimientos' }).click(); await p.getByRole('dialog').getByRole('button', { name: 'Borrar los movimientos' }).click(); await p.getByRole('dialog').waitFor({ state: 'detached' });
  check('B si el borrado falla, el error se ve en pantalla y no se borra nada', await inView(p) && req('db/bank').listMovements(demo.licId).length === 5);
  await p.unroute('**/api/bank'); await p.setViewportSize({ width: 1280, height: 900 });
  // Con Banco y Trimestre son 11 pestañas: en un ordenador se ven todas, sin barra de desplazamiento.
  for (const [lang, width] of [['es', 1280], ['de', 1280], ['fr', 1024], ['pl', 1580]]) {
    const q = await open('/app/finanzas/banco', { lang, width });
    const r = await q.evaluate(() => { const n = document.querySelector('main nav'), b = n.getBoundingClientRect(); return { over: n.scrollWidth - n.clientWidth, out: [...n.querySelectorAll('a')].filter(a => a.getBoundingClientRect().right > b.right + 1).length, tabs: n.querySelectorAll('a').length }; });
    check(`B pestañas de Finanzas a la vista · ${lang} ${width}px`, r.tabs === 11 && r.over <= 0 && !r.out, JSON.stringify(r)); await shot(q, `B-pestanas-${lang}-${width}`); await q.context().close();
  }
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
  check('C todo sale apagado', await p.getByRole('button', { name: 'Probar y encender' }).count() === 6);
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

async function partD({ check, open, shot, everywhere, demo, req }) {
  const D = req('db/invoicing'), P = req('db/billing-plans'), Auto = req('services/automations'), DB = req('db/automations'), { getDB, getLicenseById } = req('db/database'), M = req('services/invoicing/model');
  const id = demo.licId, license = getLicenseById(id);
  D.saveBillingProfile(id, { legal_name: 'Taller García SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid', province: 'Madrid', iban: 'ES9121000418450200051332', payment_terms_days: 15 });
  const main = (p) => p.innerText('main'), dialog = (p) => p.getByRole('dialog');

  /* Presupuesto → factura */
  let p = await open('/app/finanzas/facturas');
  await p.getByRole('link', { name: 'Presupuestos' }).click(); await p.getByText('Aún no tienes presupuestos').waitFor();
  await shot(p, 'D-presupuestos-vacio');
  await p.getByRole('link', { name: 'Nuevo presupuesto' }).click(); await p.locator('#ie-d0').waitFor();
  check('D el formulario de presupuesto no habla de emitir ni de tique sin cliente', !/Emitir|Sin cliente/.test(await main(p)) && /Válido hasta/.test(await main(p)));
  if (await p.getByRole('button', { name: 'Cliente nuevo' }).count()) await p.getByRole('button', { name: 'Cliente nuevo' }).click();
  await p.locator('#ie-c-name').fill('Bar La Plaza SL'); await p.locator('#ie-c-tax_id, #ie-c-nif').first().fill('B12345674'); await p.locator('#ie-c-email').fill('bar@plaza.es');
  await p.locator('#ie-d0').fill('Reforma de la cocina'); await p.locator('#ie-p0').fill('1000');
  await shot(p, 'D-presupuesto-nuevo');
  await p.getByRole('button', { name: 'Guardar presupuesto' }).click(); await dialog(p).waitFor();
  check('D guardar abre el presupuesto con su número y su total', /Presupuesto P\d{4}-0001/.test(await dialog(p).innerText()) && /1210,00|1\.210,00/.test(await dialog(p).innerText()));
  await shot(p, 'D-presupuesto');
  const [dl] = await Promise.all([p.waitForEvent('download'), dialog(p).getByRole('button', { name: 'PDF' }).click()]);
  check('D el PDF se descarga', /^presupuesto_P/.test(dl.suggestedFilename()));
  if (process.env.SHOTS) await dl.saveAs(path.join(process.env.SHOTS, 'D-presupuesto.pdf'));
  // El correo se queda aquí: nada sale de este ordenador.
  const real = global.fetch, key = process.env.RESEND_API_KEY; let mail = null; process.env.RESEND_API_KEY = 're_prueba';
  global.fetch = async (u, o) => { if (!/api\.resend\.com/.test(String(u))) return real(u, o); mail = JSON.parse(o.body); return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; };
  await dialog(p).getByRole('button', { name: 'Enviar' }).click(); await p.locator('#qs-to').waitFor(); await dialog(p).getByRole('button', { name: 'Enviar' }).click();
  const told = await p.getByText('Enviado a bar@plaza.es').waitFor().then(() => true, () => false);
  global.fetch = real; if (key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = key;
  check('D enviar el presupuesto: sale con su PDF y no lo llama factura', told && mail?.to[0] === 'bar@plaza.es' && /^presupuesto_P/.test(mail.attachments[0].filename), JSON.stringify([told, mail?.to]));
  await dialog(p).getByRole('button', { name: 'Cambiar' }).click(); await p.locator('#ie-p0').waitFor();
  check('D al cambiarlo vienen sus datos', await p.locator('#ie-p0').inputValue() === '1000' && await p.locator('#ie-d0').inputValue() === 'Reforma de la cocina');
  await p.locator('#ie-p0').fill('1200'); await p.getByRole('button', { name: 'Guardar presupuesto' }).click(); await dialog(p).waitFor();
  await dialog(p).getByRole('button', { name: 'Lo ha aceptado' }).click(); await dialog(p).getByText('Aceptado', { exact: true }).waitFor();
  await dialog(p).getByRole('button', { name: 'Convertir en factura' }).click();
  await p.getByText(/no se puede cambiar ni borrar/).waitFor(); await shot(p, 'D-facturar');
  const before = D.listInvoices(id).length;
  await dialog(p).getByRole('button', { name: 'Emitir factura' }).dblclick(); await p.waitForURL(/facturas\?open=/); await dialog(p).waitFor();
  const inv = D.listInvoices(id)[0];
  check('D a factura en un clic (y un doble clic no hace dos)', D.listInvoices(id).length === before + 1 && inv.total === 1452 && inv.source === 'quote');

  /* Repetir (el cliente ha cambiado de email después de la factura) */
  D.updateCustomer(id, inv.customer_id, { ...inv.customer, email: 'nuevo@plaza.es' }); await p.reload({ waitUntil: 'networkidle' });
  await dialog(p).getByRole('button', { name: 'Repetir' }).waitFor(); await shot(p, 'D-factura');
  await dialog(p).getByRole('button', { name: 'Repetir' }).click(); await p.locator('#rp-every').waitFor();
  await dialog(p).getByLabel('Conceptos 1').fill('Mantenimiento {mes}');
  check('D repetir: pregunta por defecto y enseña cómo quedará el concepto', /Sin tu sí no se emite nada/.test(await dialog(p).innerText()) && /Mantenimiento \S+ de \d{4}/.test(await dialog(p).innerText()));
  check('D repetir: enseña el email al que saldrá, el de hoy', /nuevo@plaza\.es/.test(await dialog(p).innerText()) && !/bar@plaza\.es|no tiene email/.test(await dialog(p).innerText()), await dialog(p).innerText());
  await p.locator('#rp-every').selectOption('3'); const q3 = await p.locator('#rp-next').inputValue(); await p.locator('#rp-every').selectOption('1');
  check('D la fecha cambia con la frecuencia', q3 > await p.locator('#rp-next').inputValue());
  await shot(p, 'D-repetir');
  await dialog(p).getByRole('button', { name: 'Repetir' }).click(); await p.waitForURL(/facturas\/repetir/); await p.getByText(/Cada mes · próxima/).waitFor();
  const rec = P.listRecurring(id)[0];
  check('D queda en la lista, cada mes', /Cada mes · próxima/.test(await main(p)) && rec.send && !rec.auto);
  await p.getByRole('button', { name: 'Pausar' }).click(); await p.getByText('En pausa', { exact: true }).waitFor();
  await p.getByRole('button', { name: 'Reanudar' }).click(); await p.getByRole('button', { name: 'Pausar' }).waitFor();
  check('D pausar y reanudar', P.getRecurring(id, rec.id).active);
  await p.getByRole('button', { name: 'Cambiar la repetición' }).click(); await dialog(p).getByLabel('Conceptos 1').fill('Cuota {mes}'); await dialog(p).getByRole('button', { name: 'Guardar' }).click(); await p.getByText(/Cuota \S+ de \d{4}/).waitFor();
  check('D cambiar el concepto', P.getRecurring(id, rec.id).body.lines[0].description === 'Cuota {mes}');
  await p.context().close();

  /* El día que toca: dos a la vez desde Inicio */
  const svc = req('services/invoicing/recurring');
  svc.create({ license, body: { from_invoice_id: inv.id, every_months: 1, next_date: M.addDays(M.todayMadrid(), 1), send: false } });
  getDB().prepare('UPDATE recurring_invoices SET next_date = ? WHERE license_id = ?').run(M.todayMadrid(), id);
  await Auto.runOne(license, DB.get(id, 'recurring'), new Date(`${M.todayMadrid()}T10:00:00Z`));
  await everywhere('D-inicio', '/app/home');
  await everywhere('D-repetidas', '/app/finanzas/facturas/repetir');
  await everywhere('D-facturas', '/app/finanzas/facturas');
  await everywhere('D-factura', `/app/finanzas/facturas?open=${inv.id}`);
  await everywhere('D-presupuesto', '/app/finanzas/facturas/presupuestos?open=1');
  await everywhere('D-nuevo', '/app/finanzas/facturas/nueva?quote=new');
  p = await open('/app/home');
  await shot(p, 'D-inicio');
  const n = D.listInvoices(id).length;
  await p.getByRole('button', { name: /Emitir las 2/ }).click(); await p.getByText(/se emitió, pero el email no salió/).first().waitFor().catch(() => {}); await p.waitForTimeout(500);
  check('D «Emitir las 2» las emite y desaparecen de Inicio', D.listInvoices(id).length === n + 2 && await p.getByRole('button', { name: 'Aprobar' }).count() === 0);
  check('D sin email configurado lo dice, no lo calla', /se emitió, pero el email no salió/.test(await main(p)));
  await shot(p, 'D-inicio-hecho'); await p.context().close();
}

async function partE({ check, open, shot, everywhere, demo, req }) {
  const fs = require('fs');
  const id = demo.licId, F = req('db/finance'), DBQ = req('db/quarter'), Q = req('services/quarter'), Bank = req('services/bank'), Files = req('services/files'), DB = req('db/automations');
  const q = Q.current(), today = F.todayIso(), end = q.to < today ? q.to : today, label = `${q.n}T ${q.year}`;
  const main = (p) => p.innerText('main'), dialog = (p) => p.getByRole('dialog');
  // El correo se queda aquí: nada sale de este ordenador.
  const mails = [], real = global.fetch, key = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = 're_prueba';
  global.fetch = async (u, o) => { if (!/api\.resend\.com/.test(String(u))) return real(u, o); mails.push(JSON.parse(o.body)); return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; };
  try {
    F.insertEntries(id, [{ party_name: 'Ferretería El Tornillo', party_nif: 'B12345674', invoice_number: 'T-77', party_email: 'tornillo@prov.es' }, { party_name: 'Papelería Sol', party_nif: '', invoice_number: '' }].map(o => F.normalizeEntry({ type: 'expense', invoice_date: end, base: 100, vat_rate: 21, vat_amount: 21, total: 121, paid: true, ...o }).entry));

    let p = await open('/app/finanzas/trimestre');
    check('E sin extracto lo dice y lleva a Banco', /Sin el extracto del banco/.test(await main(p)) && await p.getByRole('link', { name: 'Subir el extracto' }).count() === 1);
    check('E avisa de los gastos sin NIF ni número', /1 gasto con datos sin rellenar|\d+ gastos con datos sin rellenar/.test(await main(p)) && /Faltan NIF y número/.test(await main(p)));
    await shot(p, 'E-sin-banco');
    Bank.importRows(id, [{ date: q.from, amount: -88.4, concept: 'COMPRA FERRETERIA EL TORNILLO' }, { date: end, amount: -45, concept: 'PAGO TARJETA 4512 GASOLINERA LA RUTA' }, { date: end, amount: -19.9, concept: 'COMISION' }], null);
    await p.reload({ waitUntil: 'networkidle' });
    const missing = Q.overview({ id }, q.id).missing.length;
    check('E dice cuántas facturas faltan', missing >= 2 && (await main(p)).includes(`Te faltan ${missing} facturas`), String(missing));
    await shot(p, 'E-faltan');
    // Un trimestre que el extracto no toca: no se sabe qué falta, así que no puede decir «0».
    await p.locator('main select').first().selectOption({ index: 1 }); await p.getByText('Sin el extracto del banco', { exact: false }).waitFor({ timeout: 3000 }).catch(() => {});
    check('E trimestre fuera del extracto: «—» y no «Faltan 0»', /Faltan\s+—/.test(await main(p)) && /Sin el extracto del banco/.test(await main(p)), (await main(p)).slice(0, 400));
    await p.locator('main select').first().selectOption({ index: 0 }); await p.getByText(`Te faltan ${missing} facturas`).waitFor();

    /* Pedir la factura */
    const row = (txt) => p.locator('li').filter({ hasText: txt });
    await row('COMPRA FERRETERIA').getByRole('button', { name: 'Pedir la factura' }).click(); await dialog(p).waitFor();
    check('E pedir: propone el proveedor y su email', await p.locator('#ak-email').inputValue() === 'tornillo@prov.es' && /Tornillo/.test(await p.locator('#ak-name').inputValue()));
    await p.locator('#ak-message').fill('Es la de los tornillos'); await shot(p, 'E-pedir');
    await dialog(p).getByRole('button', { name: 'Enviar' }).dblclick(); await p.getByText(/Pedida a tornillo@prov\.es/).waitFor();
    check('E pedir: sale un solo email, en su nombre', mails.length === 1 && mails[0].to[0] === 'tornillo@prov.es' && /tornillos/.test(mails[0].html) && /insistirá si no llega/.test(await main(p)));
    await row('COMPRA FERRETERIA').getByRole('button', { name: 'No insistir' }).click(); await p.getByText('insistirá si no llega').waitFor({ state: 'detached' });
    check('E «No insistir» para los recordatorios', !DBQ.listRequests(id)[0].insist && !DB.isOn(id, 'ask_supplier'));
    await row('GASOLINERA').getByRole('button', { name: 'No lleva factura' }).click(); await row('GASOLINERA').waitFor({ state: 'detached' });
    check('E «No lleva factura» la quita de la lista', Q.overview({ id }, q.id).missing.length === missing - 1);

    /* Documentos */
    const pdf = Buffer.from('%PDF-1.4\nfactura de prueba\n%%EOF');
    await p.getByText('Documentos de tus gastos').click();
    await p.setInputFiles('input[aria-label="Adjuntar: Ferretería El Tornillo"]', { name: 'malo.pdf', mimeType: 'application/pdf', buffer: Buffer.from('MZ no es un pdf') }); await p.getByText('Ese archivo no vale').waitFor();
    check('E un archivo que no es lo que dice: no se guarda', DBQ.listFiles(id).length === 0);
    await p.setInputFiles('input[aria-label="Adjuntar: Ferretería El Tornillo"]', { name: 'tornillo ñ.pdf', mimeType: 'application/pdf', buffer: pdf }); await p.getByRole('button', { name: /Descargar: tornillo/ }).waitFor();
    const f = DBQ.listFiles(id)[0], disk = fs.readFileSync(path.join(Files.DIR, f.disk_name));
    check('E adjuntar: guardado y cifrado en el disco', !!f && !disk.includes('factura de prueba'));
    const [d1] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /Descargar: tornillo/ }).click()]);
    check('E se descarga igual que se subió', d1.suggestedFilename() === 'tornillo ñ.pdf' && fs.readFileSync(await d1.path()).equals(pdf), d1.suggestedFilename());
    await shot(p, 'E-documentos');

    /* Paquete y gestoría */
    const [zip] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Descargar ZIP' }).click()]);
    const list = (b) => ['LEEME.txt', 'libro_gastos.csv', 'libro_ingresos.csv', 'facturas_recibidas/'].every(x => b.includes(x));
    check('E el ZIP trae el libro y los documentos', zip.suggestedFilename() === `trimestre_${q.id}.zip` && list(fs.readFileSync(await zip.path())));
    await p.locator('#qc-email').fill('gestoria@ejemplo.es'); await p.locator('#qc-message').fill('Va todo');
    await p.getByRole('button', { name: 'Enviar a la gestoría' }).dblclick(); await p.getByText(/Enviado el .* a gestoria@ejemplo\.es/).waitFor();
    check('E a la gestoría sale un solo email y queda apuntado', mails.length === 2 && mails[1].to[0] === 'gestoria@ejemplo.es' && DBQ.listSends(id, q.id).length === 1 && DBQ.getAdvisor(id).email === 'gestoria@ejemplo.es');
    const link = mails[1].html.match(/\/compartido\/[\w-]+/)[0];
    await p.getByRole('button', { name: 'Enviar otra vez' }).click(); await p.getByText('Acabas de enviarlo').waitFor();
    check('E repetirlo al momento no manda otro', mails.length === 2);
    await shot(p, 'E-enviado');
    let g = await open(link, { auth: false });
    check('E la gestoría ve el trimestre sin cuenta', new RegExp(`Documentos del ${label}`).test(await main(g)));
    const [z2] = await Promise.all([g.waitForEvent('download'), g.getByRole('button', { name: 'Descargar ZIP' }).click()]);
    check('E la gestoría descarga el mismo paquete', list(fs.readFileSync(await z2.path())));
    await shot(g, 'E-gestoria'); await g.context().close();
    await everywhere('E-trimestre', '/app/finanzas/trimestre'); await everywhere('E-gestoria', link, { auth: false });

    /* Guardar los documentos al leer facturas (XML: sin IA) */
    const xml = fs.readFileSync(path.join(__dirname, 'fixtures/einvoice/ubl.xml'), 'utf8'), number = /<cbc:ID>([^<]+)<\/cbc:ID>/.exec(xml)[1];
    const read = async (name) => {
      await p.goto(demo.webUrl + '/app/finanzas/trimestre', { waitUntil: 'networkidle' }); await p.getByRole('button', { name: 'Subir facturas' }).first().click();
      await p.locator('input[type=file]:not([webkitdirectory])').first().setInputFiles({ name, mimeType: 'application/xml', buffer: Buffer.from(xml.replace(number, name)) });
      await p.getByRole('button', { name: /^Leer/ }).last().click(); await p.getByText('Guardar también los documentos').waitFor();
    };
    await read('S21-1.xml'); const box = p.getByLabel(/Guardar también los documentos/), n0 = DBQ.listFiles(id).length;
    check('E guardar documentos viene apagado', !(await box.isChecked())); await shot(p, 'E-leer');
    await p.getByRole('button', { name: /Guardar 1/ }).click(); await p.getByText('Documentos de tus gastos').waitFor();
    check('E sin marcarlo no se guarda el archivo', DBQ.listFiles(id).length === n0);
    await read('S21-2.xml'); await box.check(); await p.getByRole('button', { name: /Guardar 1/ }).click(); await p.getByText('Documentos de tus gastos').waitFor();
    check('E marcándolo se guarda con su apunte', DBQ.listFiles(id).length === n0 + 1 && F.getEntry(id, DBQ.listFiles(id).sort((x, y) => y.id - x.id)[0].ledger_entry_id).invoice_number === 'S21-2.xml');

    /* Automatizaciones */
    DBQ.setAdvisor(id, { email: '', lang: 'es' });
    await p.goto(demo.webUrl + '/app/automatizaciones', { waitUntil: 'networkidle' });
    const card = (name) => p.getByRole('region', { name });
    await card('Antes de acabar el trimestre').getByRole('button', { name: 'Probar y encender' }).click(); await p.getByText(/te faltan facturas: \d+/).waitFor();
    check('E ensayo del aviso: desde cuándo y qué falta hoy', new RegExp(`Para el ${label} miraría`).test(await main(p)) && !/no habría hecho nada/.test(await main(p))); await shot(p, 'E-auto-aviso');
    await card('Antes de acabar el trimestre').getByRole('button', { name: 'Encender', exact: true }).click(); await card('Antes de acabar el trimestre').getByText('Encendida', { exact: true }).waitFor();
    await card('Manda el trimestre a mi gestoría').getByRole('button', { name: 'Probar y encender' }).click(); await p.getByText('escríbelo en Finanzas').waitFor();
    check('E mandarlo sin email de la gestoría: dice que falta', true);
    DBQ.setAdvisor(id, { email: 'gestoria@ejemplo.es', lang: 'es' }); await p.reload({ waitUntil: 'networkidle' });
    await card('Manda el trimestre a mi gestoría').getByRole('button', { name: 'Probar y encender' }).click(); await p.getByText(/saldría para gestoria@ejemplo\.es/).waitFor();
    await card('Manda el trimestre a mi gestoría').getByRole('radio', { name: 'Hazlo solo' }).click();
    check('E «Hazlo solo» sin tope de importe (aquí no hay importe)', await card('Manda el trimestre a mi gestoría').getByLabel('Hasta qué importe').count() === 0); await shot(p, 'E-auto-enviar');
    await card('Manda el trimestre a mi gestoría').getByRole('button', { name: 'Encender', exact: true }).click(); await p.waitForTimeout(600);
    check('E queda encendida', DB.isOn(id, 'quarter_send') && DB.isOn(id, 'quarter_missing'));

    /* Borrar todo */
    await p.goto(demo.webUrl + '/app/finanzas/trimestre', { waitUntil: 'networkidle' });
    // Si el borrado falla (se corta la conexión), el error tiene que verse desde donde está el botón.
    const cut = (r) => (r.request().method() === 'DELETE' ? r.abort('connectionclosed') : r.continue());
    await p.setViewportSize({ width: 1280, height: 420 }); await p.route('**/api/quarter/files**', cut);
    await p.getByRole('button', { name: 'Borrar los documentos' }).click(); await dialog(p).getByRole('button', { name: 'Borrar los documentos' }).click(); await dialog(p).waitFor({ state: 'detached' });
    check('E si el borrado falla, el error se ve en pantalla y no se borra nada', await inView(p) && DBQ.listFiles(id).length > 0);
    await p.unroute('**/api/quarter/files**', cut); await p.setViewportSize({ width: 1280, height: 900 });
    await p.getByRole('button', { name: 'Borrar los documentos' }).click(); await dialog(p).getByRole('button', { name: 'Borrar los documentos' }).click(); await dialog(p).waitFor({ state: 'detached' });
    check('E borrar los documentos los quita del disco', DBQ.listFiles(id).length === 0 && fs.readdirSync(Files.DIR).length === 0);
    await p.context().close();
  } finally { global.fetch = real; if (key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = key; fs.rmSync(Files.DIR, { recursive: true, force: true }); }
}
