/**
 * S23 — los avisos: la pantalla de Webhooks por grupos, y la historia de un presupuesto hecha con clics y recibida en un receptor
 * de verdad (réplica local de backend/scripts/demo-account.js; no toca producción ni manda emails).
 *   A  Webhooks: marcar un grupo, solo algunos o todos; crearlo con el teclado; en 6 idiomas, a 360, 768 y 1280 px, en claro y en oscuro.
 *   B  Un presupuesto: el dueño lo hace en Finanzas y lo envía, el cliente lo abre, propone un precio y lo acepta en su página, y el dueño
 *      apunta la señal, lo factura, envía la factura y la cobra. Lo que llega al receptor, a GET /events y a whats_new es lo mismo.
 *   C  /api-docs enseña los 36 avisos por grupos, `source` y GET /events.
 * Uso: npm run build:spa (con VITE_API_URL=/api) && node test/s23-avisos.e2e.cjs
 *      SHOTS=<carpeta> guarda capturas; AXE_PATH=<…/axe.min.js> mira la accesibilidad.
 */
'use strict';

process.env.DEMO_PORT ||= '4531'; process.env.DEMO_WEB_PORT ||= '4532';
Object.assign(process.env, { API_RATE_PER_MINUTE: '100000', WEBHOOKS_ALLOW_HTTP: '1', WEBHOOKS_ALLOW_PRIVATE: '1' });
const path = require('path'), http = require('http');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');
const B = path.join(__dirname, '../../backend');
const { prepareDemo, CHROME } = require(path.join(B, 'scripts/demo-account.js'));
const SHOTS = process.env.SHOTS || '', AXE = process.env.AXE_PATH || '';
const VIEWS = [['es', 1280, 'light'], ['en', 768, 'dark'], ['fr', 360, 'light'], ['de', 360, 'dark'], ['it', 1280, 'dark'], ['pl', 768, 'light']];
let ok = 0, bad = 0;
const check = (name, cond, extra = '') => { if (cond) { ok++; console.log(`✅ ${name}`); } else { bad++; console.log(`❌ ${name} ${extra}`); } };

(async () => {
  const log = console.log; console.log = () => {}; console.warn = () => {}; console.error = () => {};
  const write = process.stdout.write.bind(process.stdout); // el backend escribe cada petición
  process.stdout.write = (s, ...a) => (/^(GET|POST|PUT|PATCH|DELETE|HEAD) \//.test(String(s).replace(/\x1b\[\d*m/g, '')) ? true : write(s, ...a));
  const demo = await prepareDemo(), id = demo.licId;
  console.log = (...a) => { if (/^(✅|❌)/.test(String(a[0]))) log(...a); };
  const mails = [], real = global.fetch;
  process.env.RESEND_API_KEY = 're_prueba';
  global.fetch = async (u, o) => { if (!/api\.resend\.com/.test(String(u))) return real(u, o); mails.push(JSON.parse(o.body)); return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; };
  // El receptor: un servidor aparte, como el de cualquier flujo.
  const got = {}, srv = http.createServer((q, r) => { let b = ''; q.on('data', d => { b += d; }); q.on('end', () => { (got[q.url] ||= []).push({ raw: b, sign: q.headers['nokfi-signature'], ...JSON.parse(b) }); r.end(); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const host = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch({ executablePath: CHROME });
  const errors = [], a11y = []; let views = 0;

  async function open(url, { lang = 'es', width = 1280, theme = 'light', auth = true } = {}) {
    const c = await browser.newContext({ viewport: { width, height: width < 600 ? 800 : 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await c.addInitScript(([tok, l, th]) => { try { if (tok) sessionStorage.setItem('nokfi_session_token', tok); localStorage.setItem('nokfi_lang', l); localStorage.setItem('nokfi_theme', th); localStorage.setItem('nokfi.news.2026-10-invoicing', '1'); } catch { /* nada */ } }, [auth ? demo.token : null, lang, theme]);
    const p = await c.newPage(); p.setDefaultTimeout(8000);
    p.on('console', m => { if (m.type() === 'error' && !/net::ERR/.test(m.text())) errors.push(`${url}: ${m.text().slice(0, 200)}`); });
    p.on('pageerror', e => errors.push(`${url}: ${e.message}`));
    await p.goto(url.startsWith('http') ? url : demo.webUrl + url, { waitUntil: 'networkidle' });
    return p;
  }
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
  const fits = (p) => p.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, raw: (document.body.innerText.match(/\b(apiDocs|dev|common)\.[a-zA-Z_]{2,}/g) || []).join() }));

  try {
    const req = (m) => require(path.join(B, m)), D = req('db/invoicing'), W = req('db/webhooks'), M = req('services/invoicing/model'), hooks = req('services/webhooks');
    const { EVENT_GROUPS, eventText } = await import('../src/pages/apiDocsData.js'), ALL = EVENT_GROUPS.flatMap(g => g.events);
    const dict = Object.fromEntries(await Promise.all(VIEWS.map(async ([l]) => [l, (await import(`../src/i18n/${l}.js`)).default])));
    const tr = (l, k) => k.split('.').reduce((o, x) => o[x], dict[l]), group = (p, l, g) => p.getByRole('group', { name: tr(l, `dev.evg_${g}`), exact: true });
    const today = M.todayMadrid();
    D.saveBillingProfile(id, { legal_name: 'Taller García', tax_id: '12345678Z', address: 'Calle Mayor 1', postal_code: '28001', city: 'Madrid', phone: '910000000', iban: 'ES9121000418450200051332', email: 'hola@taller.example' });
    const key = req('db/apikeys').createApiKey(id, 'Mi flujo');

    /* ── A. La pantalla ── */
    await Promise.all(VIEWS.map(async ([lang, width, theme]) => {
      const p = await open('/app/dev/webhooks', { lang, width, theme }), t = (k) => tr(lang, k);
      await p.getByLabel(t('dev.whAllEvents')).uncheck();
      const boxes = group(p, lang, 'quotes').getByRole('checkbox'); await boxes.first().check(); await group(p, lang, 'ledger').getByRole('checkbox').nth(1).check();
      const body = await p.innerText('main'), r = await fits(p), miss = [...EVENT_GROUPS.map(g => t(`dev.evg_${g.id}`)), ...ALL.flatMap(e => [e, t(eventText(e))])].filter(x => !body.includes(x));
      check(`A Webhooks · ${lang} ${width}px ${theme}: los 36 avisos en sus 7 grupos, cabe y está traducido`, !miss.length && r.over <= 0 && !r.raw && await p.locator('fieldset [role=group]').count() === 7, JSON.stringify({ miss, ...r }));
      await axe(p, `webhooks ${lang}`); await shot(p, `A-webhooks-${lang}-${width}-${theme}`); await p.context().close();
    }));
    let p = await open('/app/dev/webhooks');
    const box = (g, n) => group(p, 'es', g).getByRole('checkbox').nth(n), marked = () => p.locator('fieldset [role=group] label.pl-6 input:checked').count(), half = (g) => box(g, 0).evaluate(e => e.indeterminate);
    check('A de serie, todos los avisos y sin lista', await p.getByLabel('Todos los eventos').isChecked() && await p.locator('fieldset [role=group]').count() === 0);
    await p.getByLabel('Todos los eventos').focus(); await p.keyboard.press('Space');
    check('A al quitarlo no hay ninguno marcado', await p.locator('fieldset [role=group]').count() === 7 && await marked() === 0);
    await p.locator('#wh-url').fill(`${host}/algunos`); await p.getByRole('button', { name: 'Crear webhook' }).click(); await p.getByText('Elige al menos un evento.').waitFor();
    check('A sin elegir ninguno, lo dice y no lo crea', W.listEndpoints(id).length === 0);
    await p.keyboard.press('Shift+Tab'); await box('quotes', 0).focus(); await p.keyboard.press('Space');
    check('A con el teclado, un grupo entero: marca los 9 de presupuestos', await marked() === 9 && await box('quotes', 0).isChecked() && !await half('quotes'));
    await p.keyboard.press('Tab'); await p.keyboard.press('Space');
    check('A al quitar uno, el grupo queda a medias', await marked() === 8 && await half('quotes') && !await box('quotes', 0).isChecked());
    await box('quotes', 0).click(); const again = await marked(); await box('quotes', 0).click();
    check('A desde a medias, el grupo se completa; y otra vez, se quita', again === 9 && await marked() === 0);
    await box('quotes', 0).check(); await box('invoices', 1).check(); await shot(p, 'A-algunos');
    await p.getByRole('button', { name: 'Crear webhook' }).focus(); await p.keyboard.press('Enter'); await p.getByText('Webhook creado.').waitFor();
    const some = W.listEndpoints(id)[0];
    check('A crear con algunos: se guarda justo lo marcado y enseña su secreto', some.events.length === 10 && some.events.includes(EVENT_GROUPS[0].events[0]) && EVENT_GROUPS[1].events.every(e => some.events.includes(e)), JSON.stringify(some.events));
    await p.locator('#wh-url').fill(`${host}/todos`); await p.getByRole('button', { name: 'Crear webhook' }).click(); await p.locator('li', { hasText: '/todos' }).waitFor();
    check('A crear con todos: uno que lo recibe todo', W.listEndpoints(id).some(w => w.events[0] === '*' && w.url.endsWith('/todos')));
    await p.context().close();

    /* ── B. La historia, con clics ── */
    p = await open('/app/finanzas/facturas/presupuestos'); await p.getByRole('link', { name: 'Nuevo presupuesto' }).click();
    const main = p.locator('main'); await p.getByRole('radio', { name: tr('es', 'invoices.newCustomer') }).click();
    await p.locator('#ie-c-name').fill('Panadería Ana'); await p.locator('#ie-c-tax_id').fill('B12345674'); await p.locator('#ie-c-email').fill('ana@pan.example'); await p.locator('#ie-c-address').fill('Calle Pan 3'); await p.locator('#ie-c-postal_code').fill('28002'); await p.locator('#ie-c-city').fill('Madrid');
    await p.locator('#ie-d0').fill('Pintar la furgoneta'); await p.locator('#ie-p0').fill('1000'); await main.locator('button[type=submit]').last().click();
    let dlg = p.getByRole('dialog').first(); const btn = (n) => dlg.getByRole('button', { name: n, exact: true });
    await p.waitForURL(/presupuestos/); await dlg.waitFor({ timeout: 5000 }).catch(() => {}); if (!await dlg.count()) await p.getByText('Panadería Ana').first().click();
    await btn('Preparar el enlace').click(); await dlg.getByRole('radio', { name: 'Empresa o autónomo' }).click(); await dlg.locator('#qd-dep').check(); await dlg.getByLabel('Dejar que pida rebaja').check(); await dlg.getByLabel('Tu mínimo, sin impuestos (€)').fill('777,77');
    await btn('Crear el enlace').click(); await btn('Copiar el enlace').waitFor();
    await btn('Enviarlo por email').click(); await p.getByLabel(/Incluir el enlace/).waitFor(); await p.getByRole('dialog').getByRole('button', { name: 'Enviar' }).click(); await p.getByText(/Enviado a|enviado a/).first().waitFor();
    const url = `${demo.webUrl}/app/presupuesto#${/presupuesto#([\w-]{43})/.exec(mails.find(m => m.to[0] === 'ana@pan.example').html)[1]}`;
    const c = await open(url, { auth: false }), cb = (n) => c.getByRole('button', { name: n, exact: true });
    for (let i = 0; i < 6 && await cb('Pedir otro precio').count(); i++) { await c.getByLabel(/Cuánto quieres pagar/).fill(String(950 - i * 40)); await cb('Pedir otro precio').click(); await c.waitForLoadState('networkidle'); await c.waitForTimeout(150); }
    await c.getByLabel('Tu precio, con impuestos (€)').fill('700'); await c.locator('#of-pname').fill('Ana Pérez'); if (await c.locator('#of-pemail').count()) await c.locator('#of-pemail').fill('ana@pan.example'); await c.getByLabel('Mensaje (opcional)').fill('Texto secreto del cliente'); await cb('Enviar la propuesta').click(); await c.getByText(/tiene tu propuesta de/).waitFor();
    await c.getByRole('radio').first().check(); await c.locator('#of-name').fill('Ana Pérez'); await cb('Aceptar con obligación de pago').click(); await c.getByRole('heading', { name: 'Presupuesto aceptado' }).waitFor(); await c.context().close();
    const q = req('db/billing-plans').listQuotes(id)[0];
    await p.goto(`${demo.webUrl}/app/finanzas/facturas/presupuestos?open=${q.id}`, { waitUntil: 'networkidle' }); dlg = p.getByRole('dialog').first();
    await dlg.getByLabel('Día que llegó').fill(today); await btn('Ha llegado').click(); await dlg.getByText(/Señal recibida el/).first().waitFor();
    await btn('Convertir en factura').click(); await p.getByRole('dialog').getByRole('button', { name: 'Emitir factura' }).click(); await p.waitForURL(/facturas\?open=/);
    dlg = p.getByRole('dialog').first(); await btn('Enviar').click(); await p.locator('button[form=send-form]').click(); await p.getByText(/Factura enviada a/).first().waitFor();
    dlg = p.getByRole('dialog').first(); await btn(tr('es', 'invoices.markPaid')).click(); await p.locator('button[form=status-form]').click(); await p.getByText(tr('es', 'invoices.unmarkPaid')).first().waitFor();
    await hooks.idle();
    const order = (e) => req('db/database').getDB().prepare('SELECT MIN(id) i FROM webhook_deliveries WHERE event_id = ?').get(e.id).i, all = [...(got['/todos'] || [])].sort((x, y) => order(x) - order(y)), types = all.map(e => e.type);
    const STORY = ['customer.created', 'quote.created', 'quote.sent', 'quote.viewed', 'quote.proposal', 'quote.accepted', 'invoice.issued', 'invoice.paid', 'quote.deposit_paid', 'invoice.issued', 'quote.invoiced', 'invoice.sent', 'invoice.paid'];
    check('B la historia entera llega al receptor, en orden y una vez', types.filter(t => STORY.includes(t)).join() === STORY.join(), types.join());
    check('B cada paso dice quién lo ha hecho: el dueño o el cliente', all.filter(e => e.data.source === 'customer').map(e => e.type).join() === 'quote.viewed,quote.proposal,quote.accepted' && all.filter(e => W.NEW_TYPES.includes(e.type)).every(e => ['owner', 'customer'].includes(e.data.source)));
    const wantSome = types.filter(t => some.events.includes(t)).sort().join();
    check('B el otro webhook recibe solo lo que se marcó', (got['/algunos'] || []).map(e => e.type).sort().join() === wantSome && wantSome.includes('quote.accepted') && !wantSome.includes('customer.'), wantSome);
    check('B la firma vale y no sale el mínimo, el enlace ni el texto del cliente', all.every(e => hooks.verifySignature(W.getEndpoint(id, W.listEndpoints(id).find(w => w.url.endsWith('/todos')).id, { withSecret: true }).secret, e.sign, e.raw)) && !/777[.,]77|min_base|secreto del cliente/.test(all.map(e => e.raw).join()) && !all.some(e => e.raw.includes(url.split('#')[1])));
    const ask = async (path_, o) => (await real(`${demo.webUrl}/api/v1${path_}`, { headers: { Authorization: `Bearer ${key.key}`, 'Content-Type': 'application/json' }, ...o })).json();
    const feed = await ask('/events'), news = await ask('/agent/whats_new', { method: 'POST', body: '{}' });
    check('B GET /events y whats_new cuentan lo mismo', all.every(e => feed.events.some(x => x.id === e.id)) && feed.events.length === all.length && JSON.stringify(news.events) === JSON.stringify(feed.events), JSON.stringify([feed.events?.length, news.events?.length, all.length]));
    await p.goto(`${demo.webUrl}/app/dev/webhooks`, { waitUntil: 'networkidle' }); const row = p.locator('li', { hasText: '/todos' }).first(); await row.getByRole('button', { name: 'Avisos', exact: true }).click(); await row.getByText('quote.deposit_paid').waitFor();
    check('B el registro de envíos los enseña entregados', await row.locator('li', { hasText: 'quote.' }).filter({ hasText: 'HTTP 200' }).count() === STORY.filter(t => t.startsWith('quote.')).length);
    await axe(p, 'registro'); await shot(p, 'B-registro'); await p.setViewportSize({ width: 360, height: 800 }); const small = await fits(p); check('B el registro cabe a 360 px', small.over <= 0, JSON.stringify(small)); await shot(p, 'B-registro-360'); await p.context().close();

    /* ── C. La documentación ── */
    await Promise.all(VIEWS.map(async ([lang, width, theme]) => {
      const y = await open(lang === 'en' ? '/en/api-docs' : '/api-docs', { lang, width, theme, auth: false }), body = await y.innerText('main'), r = await fits(y);
      const miss = [...ALL, '/events', 'whats_new', tr(lang, 'apiDocs.ep_events'), tr(lang, 'apiDocs.tool_whats_new'), tr(lang, 'apiDocs.eventsPoll').slice(0, 40), ...EVENT_GROUPS.map(g => tr(lang, `dev.evg_${g.id}`))].filter(x => !body.toLowerCase().includes(x.toLowerCase()));
      check(`C /api-docs · ${lang} ${width}px ${theme}: avisos, GET /events y whats_new`, !miss.length && r.over <= 0 && !r.raw, JSON.stringify({ miss, ...r }));
      await axe(y, `api-docs ${lang}`); if (SHOTS) await y.getByText('quote.deposit_paid').first().evaluate(e => e.scrollIntoView({ block: 'center' })).then(() => y.screenshot({ path: path.join(SHOTS, `C-avisos-${lang}-${width}.png`) })); await shot(y, `C-api-docs-${lang}-${width}`); await y.context().close();
    }));
    check('sin errores en la consola', !errors.length, errors.slice(0, 4).join(' | '));
    if (AXE) check(`accesibilidad: sin fallos graves en ${views} vistas`, !a11y.length, a11y.slice(0, 8).join('\n   '));
  } catch (e) { check('la prueba llega al final', false, e.stack); }
  await browser.close(); srv.close(); demo.close();
  console.log = log; console.log(`${bad ? '❌' : '✅'} ${ok} OK, ${bad} FAIL`);
  process.exit(bad ? 1 : 0);
})();
