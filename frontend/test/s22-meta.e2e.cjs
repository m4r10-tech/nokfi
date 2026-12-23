/**
 * S22 — «Ponle una meta» en el navegador y con el backend de verdad (réplica local de backend/scripts/demo-account.js;
 * no toca producción ni envía emails). Sin saldo, el resultado antes de guardar, los pasos (hazlo, hecho, no me interesa),
 * cambiar y dejar la meta, la línea de Inicio, lo que no es realista y el día final. 6 idiomas, 360/768/1280 px, claro y oscuro.
 * Uso: npm run build:spa (con VITE_API_URL=/api) && node test/s22-meta.e2e.cjs
 *      SHOTS=<carpeta> guarda capturas; AXE_PATH=<…/axe.min.js> mira la accesibilidad.
 */
'use strict';

process.env.DEMO_PORT ||= '4451'; process.env.DEMO_WEB_PORT ||= '4452';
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
  const mails = [], realFetch = global.fetch; let broken = false;
  global.fetch = async (u, o) => { if (!/api\.resend\.com/.test(String(u))) return realFetch(u, o); if (broken) return { ok: false, status: 500, text: async () => 'x' }; mails.push(JSON.parse(o.body)); return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; };
  const demo = await prepareDemo();
  console.log = (...a) => { if (/^(✅|❌)/.test(String(a[0]))) log(...a); };
  const browser = await chromium.launch({ executablePath: CHROME });
  const errors = [], a11y = []; let views = 0;
  const FORECAST = `${demo.webUrl}/app/finanzas/prevision`, PAGE = `${FORECAST}/meta`, HOME = `${demo.webUrl}/app/home`;

  async function open(url, { lang = 'es', width = 1280, theme = 'light' } = {}) {
    const c = await browser.newContext({ viewport: { width, height: width < 600 ? 800 : 900 }, reducedMotion: 'reduce', serviceWorkers: 'block', timezoneId: 'Europe/Madrid' });
    await c.addInitScript(([tok, l, th]) => { try { sessionStorage.setItem('nokfi_session_token', tok); localStorage.setItem('nokfi_lang', l); localStorage.setItem('nokfi_theme', th); localStorage.setItem('nokfi.news.2026-10-invoicing', '1'); } catch { /* nada */ } }, [demo.token, lang, theme]);
    const p = await c.newPage(); p.setDefaultTimeout(8000);
    p.on('console', m => { if (m.type() === 'error' && !/net::ERR|status of (400|404|409|502)/.test(m.text())) errors.push(m.text().slice(0, 200)); });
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
      cut: [...document.querySelectorAll('main .btn, main dt, main dd, main label, main h3, main li p')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => e.innerText).join(' | '),
      raw: (document.body.innerText.match(/\b(goals|decisions|finance|auto|dev|common)\.[a-zA-Z_]{2,}|\{[a-z]+\}|undefined|NaN|Invalid Date/g) || []).join(), lang: document.documentElement.lang }));
    check(`${name} · ${lang} ${width}px ${theme}: cabe y está traducido`, r.over <= 0 && !r.raw && !r.cut && r.lang === lang, JSON.stringify(r));
    await shot(p, `${name}-${lang}-${width}`);
    await p.context().close();
  }));

  try {
    const req = (m) => require(path.join(B, m)), F = req('db/finance'), DB = req('db/goals'), G = req('services/goals'), Plan = req('services/goals/plan'), Auto = req('services/automations'), AutoDB = req('db/automations'), Quotes = req('services/invoicing/quotes'), D = req('db/invoicing'), db = req('db/database'), { todayMadrid, addDays } = req('services/invoicing/model');
    const { getDB } = db, lic = () => db.getLicenseById(demo.licId), today = todayMadrid(), ago = (n) => addDays(today, -n), sql = (q, ...a) => getDB().prepare(q).run(...a), set = (o) => db.upsertCompanyProfile(demo.licId, o);
    const month = (k, day) => new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 + k, day)).toISOString().slice(0, 10);
    let i = 0;
    const entry = (type, invoice_date, base, party_name, o = {}) => F.normalizeEntry({ type, party_name, party_nif: '', party_email: '', invoice_number: `M${++i}`, invoice_date, base, vat_rate: 0, vat_amount: 0, total: base, paid: true, paid_at: invoice_date, ...o }).entry;
    const wipe = () => { sql('DELETE FROM ledger_entries WHERE license_id = ?', demo.licId); sql('DELETE FROM quotes WHERE license_id = ?', demo.licId); };
    const text = (s) => s.replace(/[\u00a0\u202f]/g, ' ');
    wipe();
    set({ legal_form: 'sociedad', cash_balance: null, cash_balance_date: null, auto_collections: false });

    /* ── Sin meta: Inicio igual, y la tarjeta en Previsión ── */
    let p = await open(HOME);
    const main = async () => text(await p.locator('main').innerText()), b = (n) => p.getByRole('button', { name: n, exact: true }), li = (re) => p.locator('main li').filter({ hasText: typeof re === 'string' ? re : new RegExp(re.source.replaceAll(' ', '\\s')) }).first();
    check('Inicio sin meta: ni línea ni barra', !/Meta:/.test(await main()) && await p.locator('main [role=progressbar][aria-valuenow]').count() === 0 && await p.locator('a[href$="/prevision/meta"]').count() === 0);
    await p.goto(FORECAST, { waitUntil: 'networkidle' });
    check('Previsión: la tarjeta sale también sin saldo', /¿Cuánto quieres tener en el banco\?/.test(await main()));
    await p.getByRole('link', { name: 'Ponle una meta' }).click(); await p.getByRole('heading', { name: 'Ponle una meta' }).waitFor(); await p.locator('#goal-balance').waitFor();
    check('sin pestaña nueva: sigue marcada «Previsión»', await p.locator('nav a.tab-active').innerText().then(x => x.trim()) === 'Previsión' && await p.locator('nav a[href$="/meta"]').count() === 0);
    check('sin saldo: lo pide ahí mismo y nada más', /¿Cuánto tienes hoy en el banco\?/.test(await main()) && await p.locator('#goal-amount').count() === 0); await shot(p, 'sin-saldo');
    await b('Guardar').click(); await p.getByRole('alert').waitFor(); check('saldo vacío: lo dice y lleva el foco al campo', /cuánto tienes/.test(await p.getByRole('alert').innerText()) && await p.evaluate(() => document.activeElement.id) === 'goal-balance');
    await p.locator('#goal-balance').fill('-250,50'); await b('Guardar').click(); await p.locator('#goal-amount').waitFor();
    check('admite un saldo negativo', db.getCompanyProfile(demo.licId).cash_balance === -250.5 && /-250,50 €/.test(await main()));

    /* ── Con datos ── */
    D.saveBillingProfile(demo.licId, { name: 'Taller García SL', tax_id: 'B12345674', address: 'Calle 1', postal_code: '28001', city: 'Madrid', country: 'ES', iban: 'ES9121000418450200051332', phone: '600000000', email: 'yo@yo.es' });
    F.insertEntries(demo.licId, [-3, -2, -1].flatMap(k => [entry('income', month(k, 5), 2500, 'Ana SL'), entry('income', month(k, 15), 2500, 'Ana SL'), entry('expense', month(k, 12), 1500 + k * 500, `Tienda ${-k}`)]));
    F.insertEntries(demo.licId, [200, 170, 140].map(n => entry('income', ago(n), 1200, 'Reformas Callado SL')));
    const late = (n, party_name, party_email, total) => entry('income', ago(n + 30), total, party_name, { due_date: ago(n), paid: false, paid_at: undefined, party_email });
    F.insertEntries(demo.licId, [late(20, 'Taller Ruiz', 'ruiz@cliente.es', 850), late(25, 'Construcciones y Mantenimientos Integrales del Norte SL', '', 300)]);
    F.insertEntries(demo.licId, [entry('expense', ago(9), 250, 'Papelería Sol', { invoice_number: 'D1' }), entry('expense', ago(8), 250, 'Papelería Sol', { invoice_number: 'D1' })]);
    const quote = (name, base, email) => { const r = Quotes.save({ license: lic(), body: { customer: { name, email, tax_id: '' }, save_customer: false, lines: [{ description: 'Pintar', quantity: 1, unit_price: base, vat_rate: 21 }], irpf_rate: 0, payment_method: 'transfer' } }); if (r.status !== 201) throw new Error(JSON.stringify(r.body)); sql('UPDATE quotes SET sent_at = ? WHERE id = ?', `${ago(10)} 10:00:00`, r.body.id); return r.body; };
    quote('Ana Gil', 1000, 'gil@cliente.es'); const won = quote('Luis Mora', 400, 'mora@cliente.es'); Quotes.setStatus({ license: lic(), id: won.id, status: 'accepted' });
    set({ cash_balance: 1000, cash_balance_date: ago(40) });

    /* ── El resultado antes de guardar ── */
    await p.goto(PAGE, { waitUntil: 'networkidle' });
    check('saldo de hace 40 días: avisa y deja ponerlo al día', /Tu saldo es del /.test(await main()) && await b('Cambiar el saldo').count() === 1);
    await b('Cambiar el saldo').click(); await p.locator('#goal-balance').fill('1.000'); await b('Guardar').click(); await p.getByText(/^Saldo del /).waitFor();
    check('se actualiza ahí mismo', db.getCompanyProfile(demo.licId).cash_balance === 1000 && db.getCompanyProfile(demo.licId).cash_balance_date >= ago(1));
    const M = Plan.months(today), target = M[3], opts = await p.locator('#goal-month option').count();
    check('solo se ofrecen los meses que acaban dentro de 180 días', opts === M.length);
    const now = G.check({ license: lic(), body: { amount: 1, month: target.month } }).body.projection, want = Math.round(now + 1500);
    await b('Poner esta meta').click(); await p.getByRole('alert').waitFor(); check('sin cantidad: lo dice y lleva el foco', await p.evaluate(() => document.activeElement.id) === 'goal-amount');
    await p.locator('#goal-month').selectOption(target.month); await p.locator('#goal-amount').fill(String(want)); await p.getByText(/^Por este camino tendrás/).waitFor();
    const before = await main();
    check('se ve a cuánto llega antes de guardar', /Te faltan 1\.\d{3}(,\d\d)? €/.test(before) && DB.active(demo.licId) === null && await p.getByRole('alert').count() === 0, before);
    await p.getByText('¿De dónde sale?').click();
    const nums = (await p.locator('main dl dd').allInnerTexts()).map(x => Number(text(x).replace(/[^\d,-]/g, '').replace(',', '.')));
    check('las líneas de «¿De dónde sale?» suman la cifra, y lo estimado se marca', nums.length > 4 && Math.abs(nums.slice(0, -1).reduce((s, x) => s + x, 0) - nums.at(-1)) < 0.006 && await p.locator('main dt').filter({ hasText: 'estimado' }).count() >= 2, JSON.stringify(nums)); await shot(p, 'antes-de-guardar');
    await p.locator('#goal-amount').fill('900000'); await p.getByText(/No es realista/).waitFor(); check('lo que no se puede, se dice, con una cantidad a la que sí llega', /Una cantidad a la que sí llegas: /.test(await main())); await shot(p, 'no-realista');
    await p.locator('#goal-amount').fill(String(want)); await p.getByText(/Te faltan 1\./).waitFor();
    await p.route('**/api/goals', r => (r.request().method() === 'POST' ? r.abort('connectionclosed') : r.continue())); await b('Poner esta meta').click(); await p.getByRole('alert').waitFor();
    check('sin conexión: el error sale junto al botón y no se pierde lo escrito', await p.locator('#goal-amount').inputValue() === String(want)); await p.unroute('**/api/goals');
    await b('Poner esta meta').focus(); await p.keyboard.press('Enter'); await p.getByText(/^Tu meta: /).waitFor();
    const g = DB.active(demo.licId);
    check('se guarda con el teclado y el foco va al título', g?.amount === want && g.on_date === target.date && await p.evaluate(() => document.activeElement.innerText) === 'Ponle una meta');

    /* ── Los pasos ── */
    const steps = await main();
    check('los pasos salen de sus datos', /Reclama 850 € a Taller Ruiz\. Ya los contamos: si no paga, te quedas en/.test(steps.replace(/\n+/g, ' ')) && /Recuérdale a Ana Gil su presupuesto de 1\.210 €/.test(steps) && /Te faltan [\d.,]+ €: 1 trabajo como los tuyos/.test(steps) && /Reformas Callado SL: última factura/.test(steps), steps);
    check('5 a la vista y el resto detrás de «Y n más»', await p.locator('main section:has(> div h2) > ul > li').count() === 5 && /Y \d más/.test(steps)); await p.getByRole('button', { name: /^Y \d más/ }).click();
    check('los que no puede hacer Nokfi llevan su enlace', /Luis Mora aceptó tu presupuesto/.test(await main()) && /open=\d+$/.test(await p.getByRole('link', { name: 'Factúralo' }).getAttribute('href')));
    await everywhere('meta', PAGE, async (x) => { await x.locator('main details summary').click(); const m = x.locator('main button[aria-expanded]'); if (await m.count()) await m.click(); });
    broken = true; await li(/Reclama 850/).getByRole('button', { name: /^Hazlo/ }).click(); await p.getByRole('alert').waitFor(); broken = false;
    check('si el email falla, lo dice junto al paso', /El email no ha salido/.test(await li(/Reclama 850/).innerText()) && !mails.length);
    await li(/Reclama 850/).getByRole('button', { name: /^Hazlo/ }).click(); await p.getByText('Reclamación enviada.').waitFor(); await li(/Reclama 850/).waitFor({ state: 'detached' });
    check('«Hazlo» reclama de verdad, una vez, y el paso se va', mails.length === 1 && [].concat(mails[0].to)[0] === 'ruiz@cliente.es');
    const msg = /Le llegará este mensaje: «([^»]+)»/.exec(text(await li(/Recuérdale a Ana Gil/).innerText()))?.[1]; await li(/Recuérdale a Ana Gil/).getByRole('button', { name: /^Hazlo/ }).click(); await p.getByText('Recordatorio enviado.').waitFor();
    check('el recordatorio lleva el mensaje que se enseñaba', mails.length === 2 && msg && mails[1].html.includes(msg));
    await li(/dos veces/).getByRole('button', { name: /^Hecho/ }).click(); await p.getByText(/Contamos con 250\s€/).waitFor(); check('«Hecho» en un cargo repetido: se cuenta', DB.steps(demo.licId, g.id).some(s => s.kind === 'cut' && s.status === 'done')); await shot(p, 'con-pasos-hechos');
    const north = li(/Pon su email/); await north.getByRole('textbox').fill('mal'); await north.getByRole('button', { name: 'Guardar email' }).click(); check('un email malo no se guarda', /email que exista/.test(await north.getByRole('alert').innerText()));
    await north.getByRole('textbox').fill('norte@cliente.es'); await north.getByRole('button', { name: 'Guardar email' }).click(); await li(/Reclama 300 € a Construcciones/).waitFor(); check('con el email puesto ya se puede reclamar', await li(/Reclama 300/).getByRole('button', { name: /^Hazlo/ }).count() === 1);
    await li(/Reclama 300/).getByRole('button', { name: /^No me interesa/ }).click(); await li(/Reclama 300/).waitFor({ state: 'detached' }); check('«No me interesa» lo quita sin enviar nada', mails.length === 2);

    /* ── Inicio, y el email del lunes ── */
    await p.goto(HOME, { waitUntil: 'networkidle' });
    check('Inicio: una línea con su barra', /Meta: [\d.]+ € el \d+ de \w+/.test(await main()) && /Por este camino, /.test(await main()) && await p.locator('main a[href$="/prevision/meta"] [role=progressbar]').count() === 1);
    await everywhere('inicio', HOME);
    await p.route('**/api/goals', r => r.abort('connectionclosed')); await p.goto(HOME, { waitUntil: 'networkidle' }); check('si su petición falla, Inicio sale igual y sin la línea', !/Meta:/.test(await main()) && await p.locator('main [role=alert]').count() === 0 && /Impuestos|Cobros|plazo/i.test(await main())); await p.unroute('**/api/goals');
    F.insertEntries(demo.licId, [late(30, 'Bar Paco', 'paco@cliente.es', 420)]);
    const mon = new Date(`${addDays(G.weekOf(today).monday, 7)}T09:00:00Z`); for (const id of ['goal_step', 'goal_weekly']) await Auto.runOne(lic(), AutoDB.get(demo.licId, id), mon);
    const mail = mails.at(-1); check('el lunes sale un email con su enlace a esta página', mails.length === 3 && /1 cosa espera tu sí/.test(text(mail.html)) && /\/app\/finanzas\/prevision\/meta"/.test(mail.html), text(mail.subject));
    await p.goto(HOME, { waitUntil: 'networkidle' }); check('el permiso espera en Inicio con su nombre', /Reclamar un cobro para tu meta/.test(await main())); await shot(p, 'inicio-permiso');
    await p.goto(PAGE, { waitUntil: 'networkidle' }); check('y en la página se dice', /También espera tu sí en Inicio/.test(await li(/Bar Paco/).innerText()));
    await p.goto(HOME, { waitUntil: 'networkidle' }); await p.getByRole('button', { name: 'Aprobar' }).first().click(); await p.waitForTimeout(700); await p.goto(PAGE, { waitUntil: 'networkidle' });
    check('aprobado en Inicio: se envía y ya no sale aquí', mails.length === 4 && !/Bar Paco/.test(await main()), String(mails.length));

    /* ── Cambiar, dejar, y si no carga ── */
    await b('Cambiar').click(); await p.locator('#goal-month').selectOption(M[1].month); await p.locator('#goal-amount').fill('100'); await p.getByText(/Ya llegas\./).waitFor(); await b('Guardar').click(); await p.getByText(/^Tu meta: 100\s€/).waitFor();
    check('se cambia de mes y de cantidad', DB.active(demo.licId).on_date === M[1].date && DB.active(demo.licId).amount === 100 && /Ya llegas\./.test(await main())); await shot(p, 'ya-llegas');
    await b('Dejar la meta').click(); await p.keyboard.press('Escape'); await p.getByRole('dialog').waitFor({ state: 'detached' }); const alive = !!DB.active(demo.licId);
    await b('Dejar la meta').click(); await p.getByRole('dialog').getByRole('button', { name: 'Dejar la meta' }).click(); await p.locator('#goal-amount').waitFor(); check('dejarla pide confirmar; Escape no la deja', alive && !DB.active(demo.licId));
    await p.route('**/api/goals', r => r.abort('connectionclosed')); await p.goto(PAGE, { waitUntil: 'networkidle' }); await b('Reintentar').waitFor(); await p.unroute('**/api/goals'); await b('Reintentar').click(); await p.locator('#goal-amount').waitFor(); check('si no carga, ofrece reintentar y se recupera', true);

    /* ── Llega el día ── */
    const end = async (amount) => { G.create({ license: lic(), body: { amount, month: target.month } }); sql('UPDATE goals SET on_date = ? WHERE license_id = ? AND status = ?', today, demo.licId, 'active'); await p.goto(PAGE, { waitUntil: 'networkidle' }); await p.locator('#goal-end').waitFor(); };
    await end(6000); check('el día señalado pregunta el saldo', /Tu meta era tener 6\.000 €/.test(await main())); await everywhere('final', PAGE);
    await p.goto(HOME, { waitUntil: 'networkidle' }); check('y en Inicio también se pregunta', /¿Has llegado a tu meta\?/.test(await main())); await p.goto(PAGE, { waitUntil: 'networkidle' });
    await p.locator('#goal-end').fill('6.150'); await b('Ver si he llegado').click(); await p.getByText(/Lo has conseguido: 6\.150\s€/).waitFor(); check('conseguida, y el saldo queda guardado', db.getCompanyProfile(demo.licId).cash_balance === 6150); await everywhere('conseguida', PAGE);
    await end(6000); await p.locator('#goal-end').fill('5700'); await b('Ver si he llegado').click(); await p.getByText(/Te has quedado en 5\.700\s€/).waitFor(); check('no conseguida: dice en cuánto se ha quedado', true); await shot(p, 'no-conseguida');
    // Un nombre muy largo ya ensanchaba «Movimientos previstos» antes de esta tanda: aquí se mira la tarjeta.
    sql("DELETE FROM ledger_entries WHERE license_id = ? AND party_name LIKE 'Construcciones%'", demo.licId); await everywhere('prevision', FORECAST);

    /* ── Sin facturas ── */
    wipe(); await p.goto(PAGE, { waitUntil: 'networkidle' }); await p.locator('#goal-amount').fill('9000'); await p.getByText(/no se conoce tu ritmo/).waitFor(); check('sin facturas: lo dice y no inventa trabajos', !/trabajos? como/.test(await main())); await shot(p, 'sin-facturas');
    await p.goto(`${demo.webUrl}/app/automatizaciones`, { waitUntil: 'networkidle' }); check('Automatizaciones: el historial le pone nombre, sin interruptor nuevo', /Email de tu meta/.test(await main()) && await p.locator('main section[aria-label="Email de tu meta"], main section[aria-label="Pasos de tu meta"]').count() === 0);
    await p.context().close();
  } catch (e) { check('la prueba terminó', false, e.stack.slice(0, 900)); }
  check('sin errores de consola', errors.length === 0, errors.join('\n'));
  if (AXE) check(`accesibilidad: axe sin fallos serious/critical en ${views} vistas`, views > 0 && !a11y.length, `\n${a11y.join('\n')}`);
  await browser.close(); demo.close();
  log(`${ok} OK  ${bad} FAIL`);
  process.exit(bad ? 1 : 0);
})();
