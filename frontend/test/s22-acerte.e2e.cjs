/**
 * S22 — «¿Acerté?» en el navegador y con el backend de verdad (réplica local de backend/scripts/demo-account.js;
 * no toca producción ni envía emails). Sin datos, un cambio de cada tipo, el formulario que se abre relleno,
 * uno a medias y uno terminado con facturas de hace meses. En cada pantalla: 6 idiomas, 360/768/1280 px, claro y oscuro.
 * Uso: npm run build:spa (con VITE_API_URL=/api) && node test/s22-acerte.e2e.cjs
 *      SHOTS=<carpeta> guarda capturas; AXE_PATH=<…/axe.min.js> mira la accesibilidad.
 */
'use strict';

process.env.DEMO_PORT ||= '4431'; process.env.DEMO_WEB_PORT ||= '4432';
process.env.RESEND_API_KEY = 're_test';
const path = require('path');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');
const B = path.join(__dirname, '../../backend');
const { prepareDemo, CHROME } = require(path.join(B, 'scripts/demo-account.js'));
const SHOTS = process.env.SHOTS || '', AXE = process.env.AXE_PATH || '';
let ok = 0, bad = 0;
const check = (name, cond, extra = '') => { if (cond) { ok++; console.log(`✅ ${name}`); } else { bad++; console.log(`❌ ${name} ${extra}`); } };

(async () => {
  const log = console.log; console.log = () => {}; console.warn = () => {}; console.error = () => {};
  const write = process.stdout.write.bind(process.stdout);
  process.stdout.write = (s, ...a) => (/^(GET|POST|PUT|PATCH|DELETE|HEAD) \//.test(String(s).replace(/\x1b\[\d*m/g, '')) ? true : write(s, ...a));
  const mails = [], realFetch = global.fetch;
  global.fetch = async (u, o) => { if (!/api\.resend\.com/.test(String(u))) return realFetch(u, o); mails.push(JSON.parse(o.body)); return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; };
  const demo = await prepareDemo();
  console.log = (...a) => { if (/^(✅|❌)/.test(String(a[0]))) log(...a); };
  const browser = await chromium.launch({ executablePath: CHROME });
  const errors = [], a11y = []; let views = 0;
  const FORECAST = `${demo.webUrl}/app/finanzas/prevision`, PAGE = `${FORECAST}/decisiones`;

  async function open(url, { lang = 'es', width = 1280, theme = 'light' } = {}) {
    const c = await browser.newContext({ viewport: { width, height: width < 600 ? 800 : 900 }, reducedMotion: 'reduce', serviceWorkers: 'block', timezoneId: 'Europe/Madrid' });
    await c.addInitScript(([tok, l, th]) => { try { sessionStorage.setItem('nokfi_session_token', tok); localStorage.setItem('nokfi_lang', l); localStorage.setItem('nokfi_theme', th); localStorage.setItem('nokfi.news.2026-10-invoicing', '1'); } catch { /* nada */ } }, [demo.token, lang, theme]);
    const p = await c.newPage(); p.setDefaultTimeout(8000);
    p.on('console', m => { if (m.type() === 'error' && !/net::ERR|status of (400|404|409)/.test(m.text())) errors.push(m.text().slice(0, 200)); });
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(url, { waitUntil: 'networkidle' });
    return p;
  }
  async function axe(p, name) {
    await p.addScriptTag({ path: AXE });
    const found = await p.evaluate(async () => {
      const html = document.documentElement, was = html.className, out = [];
      for (const theme of ['light', 'dark']) {
        html.classList.remove('theme-light', 'theme-dark'); html.classList.add(`theme-${theme}`); await new Promise(r => setTimeout(r, 250));
        const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }, resultTypes: ['violations'] });
        out.push(...r.violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => `${theme} ${v.id}×${v.nodes.length} ${v.nodes.slice(0, 2).map(n => n.html.slice(0, 140)).join(' | ')}`));
      }
      html.className = was;
      return out;
    });
    views += 2; a11y.push(...found.map(f => `${name}: ${f}`));
  }
  const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true }); if (AXE) await axe(p, name); };
  /** La misma pantalla en los 6 idiomas, tres anchos y los dos temas. */
  const everywhere = (name, url, act) => Promise.all([['es', 360, 'dark'], ['en', 1280, 'dark'], ['fr', 360, 'light'], ['de', 360, 'light'], ['it', 768, 'light'], ['pl', 360, 'dark']].map(async ([lang, width, theme]) => {
    const p = await open(url, { lang, width, theme });
    if (act) await act(p);
    const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      cut: [...document.querySelectorAll('main .btn, main dd span, main label, main h3')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => e.innerText).join(' | '),
      raw: (document.body.innerText.match(/\b(decisions|finance|auto|dev|common)\.[a-zA-Z_]{2,}|\{[a-z]+\}|undefined|NaN|Invalid Date/g) || []).join(), lang: document.documentElement.lang }));
    check(`${name} · ${lang} ${width}px ${theme}: cabe y está traducido`, r.over <= 0 && !r.raw && !r.cut && r.lang === lang, JSON.stringify(r));
    await shot(p, `${name}-${lang}-${width}`);
    await p.context().close();
  }));

  try {
    const req = (m) => require(path.join(B, m)), F = req('db/finance'), D = req('services/decisions'), Auto = req('services/automations'), AutoDB = req('db/automations'), { getDB, getLicenseById } = req('db/database'), { todayMadrid, addDays } = req('services/invoicing/model');
    const license = getLicenseById(demo.licId), today = todayMadrid(), ago = (n) => addDays(today, -n), noon = (d) => new Date(`${d}T10:00:00Z`);
    const month = (iso, k) => new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1 + k, 10)).toISOString().slice(0, 10);
    let i = 0;
    const entry = (invoice_date, base, party_name = 'Ana SL', o = {}) => F.normalizeEntry({ type: 'income', party_name, party_nif: '', invoice_number: `E${++i}`, invoice_date, base, vat_rate: 21, vat_amount: base * 0.21, total: base * 1.21, paid: true, paid_at: invoice_date, ...o }).entry;
    getDB().prepare('DELETE FROM ledger_entries WHERE license_id = ?').run(demo.licId);

    /* ── Sin datos ── */
    let p = await open(FORECAST);
    const main = () => p.locator('main').innerText(), b = (n) => p.getByRole('button', { name: n, exact: true });
    check('Previsión: la tarjeta sale y lo demás sigue ahí', /¿Vas a cambiar algo\?/.test(await main()) && /Escenarios/.test(await main()) && /Evolución del saldo/.test(await main()));
    await p.getByRole('link', { name: '¿Acerté?' }).click(); await p.getByRole('heading', { name: '¿Acerté?' }).waitFor();
    check('sin pestaña nueva: sigue marcada «Previsión»', await p.locator('nav a.tab-active').innerText().then(x => x.trim()) === 'Previsión' && await p.locator('nav a[href*="decisiones"]').count() === 0);
    check('vacío: explica qué es', /A los tres meses Nokfi lo compara/.test(await main())); await shot(p, 'vacio');
    await b('Apuntar un cambio').click(); await p.getByRole('radio', { name: 'Cambiar mis precios' }).check();
    check('sin facturas antes: lo dice al elegir, sin pedir nada más', /faltan facturas emitidas/.test(await main()) && await p.locator('#dc-pct').count() === 0 && !await b('Guardar').count()); await shot(p, 'sin-facturas');
    await p.getByRole('radio', { name: 'Un gasto fijo nuevo' }).check(); check('y si lo que falta son gastos, también', /faltan gastos/.test(await main()));

    /* ── Con facturas: el ejemplo del encargo ── */
    const S = ago(95), S2 = ago(40);
    F.insertEntries(demo.licId, [-3, -2, -1].flatMap(k => [entry(month(S, k), 5000), entry(month(S, k), 1000, 'Luis Gil Reformas y Mantenimientos Integrales SL')]));
    F.insertEntries(demo.licId, [entry(addDays(S, 10), 6200), entry(addDays(S, 40), 6200), entry(addDays(S, 70), 3240), entry(addDays(S, 72), 3000, 'Nuevo SL')]);
    F.insertEntries(demo.licId, [-3, -2, -1].map(k => entry(month(today, k), 900, 'Nave SL', { type: 'expense' })));
    const mk = (body, day) => { const r = D.create({ license, body, now: noon(day) }); if (r.status !== 201) throw new Error(JSON.stringify(r)); return r.body; };
    mk({ kind: 'price_change', pct: 5, label: 'Subir precios un 5 %', start_date: S }, S);
    mk({ kind: 'hire', amount: 1500, expected_monthly: 1200.5, label: 'Contratar a Marta', start_date: S2 }, S2);
    await p.goto(PAGE, { waitUntil: 'networkidle' });
    const card = (n) => p.getByRole('region', { name: n, exact: true });
    const done = (await card('Subir precios un 5 %').innerText()).replace(/\u00a0/g, ' ');
    check('terminado: «Esperabas 900 € más. Han sido 640 € más.»', done.includes('Esperabas 900 € más. Han sido 640 € más.') && /Menos de lo que esperabas/.test(done) && /Terminado/.test(done), done);
    check('con las pistas que tocan', /Luis Gil[^\n]*no tiene facturas desde el cambio\. Antes le facturabas 1\.000 € al mes/.test(done) && /Nuevo SL es un cliente nuevo: es el 16 %/.test(done) && /Coincide con otro cambio: Contratar a Marta/.test(done), done);
    check('un terminado se puede borrar pero no editar', !await card('Subir precios un 5 %').getByRole('button', { name: /^Editar/ }).count() && await card('Subir precios un 5 %').getByRole('button', { name: /^Borrar/ }).count() === 1);
    const half = await card('Contratar a Marta').innerText();
    check('a medias: el primer mes ya, los otros dos con su fecha', /Al mes\s[\s\S]*A los dos meses\s[\s\S]*A los tres meses/.test(half) && /En marcha/.test(half) && (half.match(/\nEl \d/g) || []).length === 2 && /Lo sabrás el/.test(half), half);

    /* ── El email del resultado ── */
    await Auto.runOne(license, AutoDB.get(demo.licId, 'decision_result'), noon(today));
    const link = /href="([^"]*decisiones)"/.exec(mails[0]?.html || '')?.[1];
    check('sale un email con el resultado y su enlace a esta página', mails.length === 1 && /640/.test(mails[0].html) && /\/app\/finanzas\/prevision\/decisiones$/.test(link || ''));

    /* ── El formulario que se abre relleno ── */
    await p.goto(`${PAGE}?kind=price_change&pct=5`, { waitUntil: 'networkidle' }); await p.getByText(/Nokfi espera: /).waitFor();
    check('?kind=price_change&pct=5 abre el formulario relleno, con lo que espera, la media y la caja', await p.locator('#dc-pct').inputValue() === '5' && /Se compara con lo que facturabas/.test(await main()) && /Tu caja, 90 días después: .* más que sin el cambio/.test(await main()), await main());
    await everywhere('formulario', `${PAGE}?kind=price_change&pct=-5`, async (x) => { await x.locator('#dc-expected_monthly').waitFor(); });
    await b('Cancelar').click(); check('cancelar cierra el formulario y limpia la dirección', !/kind/.test(p.url()) && await p.locator('#dc-pct').count() === 0);

    /* ── Uno de cada tipo ── */
    const count = () => getDB().prepare('SELECT COUNT(*) n FROM decisions WHERE license_id = ?').get(demo.licId).n;
    const start = async (kind) => { await b('Apuntar un cambio').click(); await p.getByRole('radio', { name: kind }).check(); };
    const save = async (label) => { const n = count(); await b('Guardar').click(); await card(label).waitFor(); return count() === n + 1; };
    await start('Cambiar mis precios'); await b('Guardar').click(); await p.getByRole('alert').waitFor();
    check('si falta el dato, lo dice y lleva el foco al campo', /porcentaje mayor que 0/.test(await p.getByRole('alert').innerText()) && await p.evaluate(() => document.activeElement.id) === 'dc-pct');
    await p.locator('#dc-pct').fill('2,5'); await p.getByText(/Nokfi espera: /).waitFor(); const before = await p.locator('#dc-expected_monthly').inputValue();
    await p.locator('#dc-expected_monthly').fill('100'); await p.getByText(/Esperas 100\s€ más al mes, 300\s€ en tres meses/).waitFor();
    check('lo que espera se puede cambiar, y los tres meses se recalculan', before !== '100');
    await p.locator('#dc-expected_monthly').fill(''); await p.waitForTimeout(400); await b('Guardar').click(); await p.getByRole('alert').waitFor();
    check('sin cifra no guarda ni enseña una de antes', /pon 0/.test(await p.getByRole('alert').innerText()) && !/Nokfi espera|Esperas \d/.test(await main()));
    await p.locator('#dc-expected_monthly').fill('100'); await p.getByText(/Esperas 100\s€ más/).waitFor();
    await p.route('**/api/decisions', r => (r.request().method() === 'POST' ? r.abort('connectionclosed') : r.continue())); await b('Guardar').click(); await p.getByRole('alert').waitFor();
    check('sin conexión: el error sale junto al botón y no se pierde lo escrito', await p.locator('#dc-pct').inputValue() === '2,5'); await p.unroute('**/api/decisions');
    await b('Guardar').focus(); const n0 = count(); await p.keyboard.press('Enter'); await card('Subir precios un 2,5 %').waitFor();
    check('precios: se guarda con el teclado y el foco va al título', count() === n0 + 1 && await p.evaluate(() => document.activeElement.innerText) === '¿Acerté?');
    await start('Un cliente o servicio nuevo'); await p.locator('#dc-amount').fill('500'); await p.getByText(/500\s€ más al mes, 1\.500\s€ en tres meses/).waitFor(); await p.locator('#dc-label').fill('Clases los sábados'); check('cliente o servicio nuevo, con nombre propio', await save('Clases los sábados'));
    await start('Dejar un cliente'); await p.locator('#dc-client').selectOption({ index: 1 }); await p.getByText(/Nokfi espera: .* menos al mes/).waitFor(); check('dejar un cliente: se elige de la lista y espera menos', await save('Dejar a Ana SL'));
    await start('Contratar a alguien'); await p.locator('#dc-amount').fill('1500'); await p.locator('#dc-expected_monthly').waitFor(); await b('Guardar').click(); await p.getByRole('alert').waitFor();
    check('contratar: lo que espera lo pone el dueño', /cuánto esperas al mes/.test(await p.getByRole('alert').innerText()) && !/Nokfi espera/.test(await main())); await shot(p, 'contratar');
    await p.locator('#dc-expected_monthly').fill('2000'); await p.getByText(/Esperas 2\.000/).waitFor(); check('contratar: se guarda', await save('Contratar a alguien: 1.500\u00a0€ al mes'));
    await start('Un gasto fijo nuevo'); await p.locator('#dc-amount').fill('200'); await p.getByText(/lo que gastabas: 900\s€ al mes/).waitFor(); check('gasto fijo: se compara con lo que gastas', await save('Gasto fijo nuevo: 200\u00a0€ al mes'));
    await start(/Un gasto puntual/); await p.locator('#dc-amount').fill('800'); await p.locator('#dc-start_date').fill(addDays(today, 10)); await p.locator('#dc-expected_monthly').fill('0'); await p.getByText('No esperas ningún cambio.').waitFor(); await p.getByText(/800\s€ menos que sin el cambio/).waitFor();
    check('gasto puntual con fecha futura y sin esperar cambio', await save('Gasto puntual: 800\u00a0€') && /Empieza el/.test(await card('Gasto puntual: 800\u00a0€').innerText()));
    await start('Cambiar mis precios'); await p.locator('#dc-pct').fill('5'); await p.locator('#dc-start_date').fill(ago(31)); await b('Guardar').click(); await p.getByRole('alert').waitFor();
    check('una fecha de hace 31 días no vale', /entre 30 días atrás/.test(await p.getByRole('alert').innerText())); await b('Cancelar').click();

    /* ── Editar y borrar ── */
    await card('Clases los sábados').getByRole('button', { name: /^Editar/ }).click(); const dlg = p.getByRole('dialog');
    await dlg.getByLabel('Nombre').fill('Clases del domingo'); await dlg.getByRole('radio', { name: 'Menos' }).click(); await dlg.locator('#de-expected').fill('50,5'); await shot(p, 'editar'); await dlg.getByRole('button', { name: 'Guardar' }).click(); await card('Clases del domingo').waitFor();
    check('editar cambia el nombre y lo que esperas', /−50,50/.test(await card('Clases del domingo').innerText()) || /−151,50/.test(await card('Clases del domingo').innerText()));
    await card('Clases del domingo').getByRole('button', { name: /^Borrar/ }).click(); await p.keyboard.press('Escape'); await dlg.waitFor({ state: 'detached' }); const n1 = count();
    await card('Clases del domingo').getByRole('button', { name: /^Borrar/ }).click(); await dlg.getByRole('button', { name: 'Borrar' }).click(); await card('Clases del domingo').waitFor({ state: 'detached' });
    check('borrar pide confirmar; Escape no borra', count() === n1 - 1);
    // Un mes entero sin gastos, pero con uno de hoy: «aún no hay gastos desde entonces» sería mentira.
    mk({ kind: 'recurring_expense', amount: 90, label: 'Alarma nueva', start_date: S2 }, S2);
    getDB().prepare("DELETE FROM ledger_entries WHERE license_id = ? AND type = 'expense' AND invoice_date >= ?").run(demo.licId, S2); F.insertEntries(demo.licId, [entry(today, 90, 'Alarmas SA', { type: 'expense' })]);
    await p.goto(PAGE, { waitUntil: 'networkidle' }); const none = await card('Alarma nueva').innerText();
    check('un mes sin gastos se dice de ese mes, aunque después sí los haya', /Sin datos/.test(none) && /En ese tiempo no hay gastos\. Lo sabrás el/.test(none), none);

    /* ── La puntería y todas las pantallas ── */
    const old = (label, expected_monthly) => mk({ kind: 'extra_income', amount: 500, expected_monthly, label, start_date: S }, S);
    old('Anuncio en el periódico', 200); old('Reparto a domicilio', 500);
    await p.goto(PAGE, { waitUntil: 'networkidle' });
    check('con 3 terminadas sale la puntería', /Has acertado en 1 de 3\. Sueles esperar un 41 % más de lo que luego pasa\./.test(await main()), (await main()).slice(0, 900));
    await everywhere('lista', PAGE); await everywhere('prevision', FORECAST);
    await p.goto(`${demo.webUrl}/app/automatizaciones`, { waitUntil: 'networkidle' });
    check('Automatizaciones: el historial le pone nombre, y no hay interruptor nuevo', /Resultado de un cambio que apuntaste/.test(await main()) && await p.locator('main section[aria-label="Resultado de un cambio apuntado"]').count() === 0);
    await p.route('**/api/decisions', r => r.abort('connectionclosed')); await p.goto(PAGE, { waitUntil: 'networkidle' }); await b('Reintentar').waitFor(); await p.unroute('**/api/decisions'); await b('Reintentar').click(); await card('Subir precios un 5 %').waitFor();
    check('si no carga, ofrece reintentar y se recupera', true);
    await p.context().close();
  } catch (e) { check('la prueba terminó', false, e.stack.slice(0, 900)); }
  check('sin errores de consola', errors.length === 0, errors.join('\n'));
  if (AXE) check(`accesibilidad: axe sin fallos serious/critical en ${views} vistas`, views > 0 && !a11y.length, `\n${a11y.join('\n')}`);
  await browser.close(); demo.close();
  log(`${ok} OK  ${bad} FAIL`);
  process.exit(bad ? 1 : 0);
})();
