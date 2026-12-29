/**
 * S24 — desistir del contrato con Nokfi, en el navegador (réplica local de backend/scripts/demo-account.js, con Stripe y el correo
 * simulados; no toca producción ni cobra nada).
 *   A  /pago: se contrata para el negocio; como particular, sin marcar la casilla no hay formulario de pago.
 *   B  Con sesión: Configuración › Plan lleva a /app/desistir, dice cuánto se devuelve y se hace con un botón. El plan y un paquete.
 *   C  Quien contrató para su negocio, quien dijo que era un particular y ha emitido facturas, y quien ya no está en plazo.
 *   D  Sin sesión: entrar y volver, o el formulario. Desde otra pestaña con la sesión abierta, no hace falta entrar.
 *   E  Las pantallas en 6 idiomas, a 360, 768 y 1280 px, en claro y en oscuro; los dos botones, con el texto que pide la ley.
 *   F  Lo que se dice al volver a pagar una cuenta bloqueada, con otro cambio de plan en marcha y si la IA falla gastando el crédito.
 * Uso: npm run build:spa (con VITE_API_URL=/api) && node test/s24-desistir.e2e.cjs
 *      SHOTS=<carpeta> guarda capturas; AXE_PATH=<…/axe.min.js> mira la accesibilidad.
 */
'use strict';

process.env.DEMO_PORT ||= '4561'; process.env.DEMO_WEB_PORT ||= '4562';
process.env.STRIPE_PUBLISHABLE_KEY = 'pk_test_falsa';
const path = require('path');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');
const B = path.join(__dirname, '../../backend'), req = (m) => require(path.join(B, m));
const { prepareDemo, CHROME } = req('scripts/demo-account.js');
const SHOTS = process.env.SHOTS || '', AXE = process.env.AXE_PATH || '';
const VIEWS = [['es', 1280, 'light'], ['en', 768, 'dark'], ['fr', 360, 'light'], ['de', 360, 'dark'], ['it', 1280, 'dark'], ['pl', 768, 'light']];
const STRIPE_JS = `(() => { function Stripe() { return { initEmbeddedCheckout: async ({ fetchClientSecret }) => { await fetchClientSecret(); let f; return { mount(el) { f = document.createElement('iframe'); f.title = 'pago'; f.dataset.pay = '1'; f.style.cssText = 'width:100%;height:420px;border:0;background:#fff'; el.appendChild(f); }, destroy() { f?.remove(); } }; } }; } Stripe.version = 'clover'; window.Stripe = Stripe; })();`;
let ok = 0, bad = 0;
const check = (name, cond, extra = '') => { if (cond) { ok++; console.log(`✅ ${name}`); } else { bad++; console.log(`❌ ${name} ${extra}`); } };

(async () => {
  const log = console.log; console.log = () => {}; console.warn = () => {}; console.error = () => {};
  const write = process.stdout.write.bind(process.stdout); // el backend escribe cada petición
  process.stdout.write = (s, ...a) => (/^(GET|POST|PUT|PATCH|DELETE|HEAD) \//.test(String(s).replace(/\x1b\[\d*m/g, '')) ? true : write(s, ...a));
  const St = req('test/fixtures/stripe-falso.js')('s24f'), { S, on, now } = St;
  const demo = await prepareDemo();
  console.log = (...a) => { if (/^(✅|❌)/.test(String(a[0]))) log(...a); };
  const db = req('db/database'), Bill = req('db/billing'), { grantPack, creditBalance, takeCredit } = req('db/credits'), { actions } = req('services/invoicing/dealTexts');
  const dict = Object.fromEntries(await Promise.all(VIEWS.map(async ([l]) => [l, (await import(`../src/i18n/${l}.js`)).default])));
  const tr = (l, k, v = {}) => k.split('.').reduce((o, x) => o[x], dict[l]).replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m);
  const browser = await chromium.launch({ executablePath: CHROME });
  const errors = [], a11y = [], DAY = 86400; let n = 0, ip = 0;

  /** Cuenta que contrató hace `days` días; `paid`, en céntimos. */
  async function account({ buyer = 'consumer', plan = 'pro', days = 3.2, paid = 2000 } = {}) {
    n++;
    const since = now() - Math.round(days * DAY), l = db.createLicense({ email: `s24f-${n}@example.com`, plan, payment_provider: 'stripe', payment_ref: `cs_s24f_${n}`, payment_intent_ref: `pi_s24f_${n}`, stripe_customer_id: `cus_s24f_${n}`, stripe_subscription_id: `sub_s24f_${n}`, password: 'S24fPass!x' });
    Bill.setBilling(l.id, { buyer, contract_at: new Date(since * 1000).toISOString() });
    bills[l.stripe_subscription_id] = [{ id: `in_${n}`, billing_reason: 'subscription_create', created: since, amount_paid: paid, currency: 'eur', payment_intent: l.payment_intent_ref, charge: { amount_refunded: 0 }, lines: { data: [{ period: { start: since, end: since + 30 * DAY } }] } }];
    on(`DELETE subscriptions/${l.stripe_subscription_id}`, { id: l.stripe_subscription_id });
    const token = db.createSession(l.id, '127.0.0.1').token;
    await fetch(`${demo.webUrl}/api/profile`, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ companyName: 'Ana', onboardingCompleted: true, welcomeCardDismissed: true }) });
    return { id: l.id, email: l.email, key: l.key, token };
  }
  const bills = {};
  on('GET invoices', (p) => ({ status: 200, body: { data: bills[p.subscription] || [] } }));
  on('POST checkout/sessions', { id: 'cs_x', url: 'https://checkout.stripe.test/x', client_secret: 'cs_x_secret' });
  const pack = (a, pi) => grantPack({ license_id: a.id, pack: 'pack50', credits: 50, amount_cents: 500, currency: 'eur', session_id: `cs_${pi}`, payment_intent: pi });
  const status = (a) => db.getLicenseById(a.id).status, rows = (a) => Bill.exportWithdrawals(a.id), mails = (to) => S.mails.filter((m) => m.to[0] === to);
  /** Los avisos al dueño de los desistimientos de esa cuenta. */
  const owner = (a) => mails('admin@nokfi.app').filter((m) => rows(a).some((w) => m.subject.includes(w.reference)));

  async function context({ lang = 'es', width = 1280, theme = 'light', token = null } = {}) {
    const c = await browser.newContext({ viewport: { width, height: width < 600 ? 800 : 900 }, reducedMotion: 'reduce', serviceWorkers: 'block', locale: lang, extraHTTPHeaders: { 'X-Forwarded-For': `10.77.0.${++ip}` } });
    await c.addInitScript(([tok, l, th]) => { try { if (tok && !sessionStorage.getItem('visto')) { sessionStorage.setItem('nokfi_session_token', tok); sessionStorage.setItem('visto', '1'); } localStorage.setItem('nokfi_lang', l); localStorage.setItem('nokfi_theme', th); localStorage.setItem('nokfi.news.2026-10-invoicing', '1'); } catch { /* nada */ } }, [token, lang, theme]);
    await c.route('https://js.stripe.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: STRIPE_JS }));
    return c;
  }
  async function visit(c, url) {
    const p = await c.newPage(); p.setDefaultTimeout(8000);
    p.on('console', (m) => { if (m.type() === 'error' && !/net::ERR|status of (400|401|403|409)/.test(m.text())) errors.push(`${url}: ${m.text().slice(0, 200)}`); });
    p.on('pageerror', (e) => errors.push(`${url}: ${e.message}`));
    await p.goto(demo.webUrl + url, { waitUntil: 'networkidle' });
    return p;
  }
  const open = async (url, o) => visit(await context(o), url);
  const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true }); };
  const fits = (p) => p.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, raw: (document.body.innerText.match(/\b(withdraw|pay|offer|common|errors)\.[a-zA-Z_]{2,}|\{\w+\}/g) || []).join() }));
  async function look(p, name) {
    const r = await fits(p); await shot(p, name);
    if (AXE) {
      await p.addScriptTag({ path: AXE });
      a11y.push(...(await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }, resultTypes: ['violations'] })).violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${v.id}×${v.nodes.length} ${v.nodes[0].html.slice(0, 120)}`))).map((f) => `${name}: ${f}`));
    }
    return r.over <= 0 && !r.raw ? '' : JSON.stringify(r);
  }
  const focused = (p) => p.evaluate(() => document.activeElement?.innerText || document.activeElement?.id || document.activeElement?.tagName);
  const checkouts = () => S.calls.filter((c) => c.path === 'checkout/sessions').map((c) => c.params['metadata[buyer]']);

  /* ── A. Al contratar ── */
  async function signUp() {
    const p = await open('/pago/pro'); const frame = () => p.locator('iframe[data-pay]').count();
    await p.locator('iframe[data-pay]').waitFor();
    check('A de serie se contrata para el negocio y el pago está listo', checkouts().join() === 'business' && await p.getByText('Contratas Nokfi para tu actividad profesional o empresarial.').isVisible());
    await p.getByRole('button', { name: 'Es para uso personal, no para un negocio' }).focus(); await p.keyboard.press('Enter');
    await p.getByText('Tienes 14 días para desistir').waitFor();
    check('A como particular: su derecho, la casilla sin marcar y ningún formulario de pago', await frame() === 0 && !await p.getByRole('checkbox').isChecked() && await p.getByText('Marca la casilla para pasar al pago.').isVisible() && checkouts().length === 1 && await focused(p) === 'Contratas como particular', await focused(p));
    await shot(p, 'A-particular');
    await p.getByRole('checkbox').check(); await p.locator('iframe[data-pay]').waitFor();
    check('A al marcarla se abre el pago, apuntado como particular', checkouts().join() === 'business,consumer');
    await shot(p, 'A-particular-marcada');
    await p.getByRole('checkbox').uncheck(); await p.getByText('Marca la casilla para pasar al pago.').waitFor();
    check('A al desmarcarla, el pago desaparece', await frame() === 0);
    await p.getByRole('button', { name: 'Lo contrato para mi negocio' }).click(); await p.locator('iframe[data-pay]').waitFor();
    check('A se puede volver a contratar para el negocio', checkouts().join() === 'business,consumer,business' && await focused(p) === 'Es para uso personal, no para un negocio', await focused(p));
    await p.getByRole('button', { name: 'Es para uso personal, no para un negocio' }).click();
    const [info] = await Promise.all([p.context().waitForEvent('page'), p.getByRole('link', { name: 'Cómo se hace y modelo de formulario' }).click()]);
    await info.getByRole('heading', { name: 'Modelo de formulario de desistimiento' }).waitFor();
    check('A el enlace enseña, en otra pestaña, cómo se hace y el modelo de formulario ya abierto', new URL(info.url()).pathname === '/app/desistir' && await info.getByText('Tiene usted derecho a desistir del presente contrato').isVisible());
    await p.context().close();
  }

  /* ── B. Con sesión ── */
  async function signedIn() {
    const a = await account(); pack(a, 'pi_f1');
    let p = await open('/app/configuracion?s=plan', { token: a.token });
    await p.getByText(/Contrataste como particular: puedes desistir hasta el/).waitFor(); await shot(p, 'B-configuracion');
    await p.getByRole('button', { name: 'Cambiar de plan' }).click(); await p.getByRole('dialog').getByRole('radio', { name: /Max/ }).click();
    await p.getByRole('dialog').getByRole('status').waitFor();
    check('B al cambiar de plan, un particular ve que empieza hoy y que podrá desistir', /Contratas como particular y pides que el plan empiece hoy/.test(await p.getByRole('dialog').innerText()));
    await p.keyboard.press('Escape');
    await p.getByRole('link', { name: 'Desistir del contrato aquí' }).click(); await p.getByRole('heading', { name: 'Desistir del contrato', level: 1 }).waitFor();
    const main = p.locator('main'); await main.getByText('Plan Pro').waitFor();
    // 20 € y 4 de 30 días = 17,34 €; con el paquete sin tocar, 5 € más.
    check('B dice qué contratos tiene, los días usados y cuánto se devuelve de cada uno', await main.getByRole('radio').count() === 2 && /pagaste 20,00 € y has usado 4 de 30 días/.test((await main.innerText()).replace(/\u00a0/g, ' ')) && /Te devolvemos 22,34 €/.test((await main.innerText()).replace(/\u00a0/g, ' ')) && /Te devolvemos 5,00 €/.test((await main.innerText()).replace(/\u00a0/g, ' ')), await main.innerText());
    await main.getByRole('radio').nth(1).check();
    check('B al elegir el paquete, explica que el plan sigue', await main.getByText('Los créditos sin gastar de ese paquete se quitan de tu cuenta. Tu plan sigue igual.').isVisible());
    await main.getByRole('button', { name: 'Confirmar desistimiento' }).click();
    check('B sin el nombre no se envía, y lo dice en su campo', await main.getByText('Escribe tu nombre.').isVisible() && await focused(p) === 'wd-name' && !rows(a).length, await focused(p));
    await main.getByLabel('Nombre y apellidos').fill('Ana Ruiz'); await p.keyboard.press('Enter');
    await p.getByRole('heading', { name: 'Has desistido del contrato' }).waitFor();
    check('B el paquete: hecho, con su referencia, el plan sigue y la sesión también', rows(a).length === 1 && creditBalance(a.id) === 0 && status(a) === 'active' && (await main.innerText()).includes(rows(a)[0].reference) && await focused(p) === 'Has desistido del contrato', await focused(p));
    await p.goto(`${demo.webUrl}/app/desistir`, { waitUntil: 'networkidle' }); await main.getByText('Plan Pro').waitFor();
    check('B queda el plan, sin nada que elegir', await main.getByRole('radio').count() === 0 && await main.getByText('ya no podrás entrar en tu cuenta', { exact: false }).isVisible());
    await main.getByLabel('Nombre y apellidos').fill('Ana Ruiz'); await main.getByRole('button', { name: 'Confirmar desistimiento' }).click();
    await p.getByRole('heading', { name: 'Has desistido del contrato' }).waitFor(); await p.waitForTimeout(150);
    const text = (await main.innerText()).replace(/\u00a0/g, ' ');
    check('B el plan: se acaba en el momento y dice cuánto se devuelve y hasta cuándo', status(a) === 'expired' && /Te devolveremos 17,34 € con el mismo medio de pago, como muy tarde el \d+ de \w+ de \d{4}/.test(text) && text.includes(`te llegará a ${a.email}`), text);
    check('B la sesión se cierra sin decir que «ha caducado»', !await p.evaluate(() => sessionStorage.getItem('nokfi_session_token')) && !await p.getByText(/sesión ha caducado/i).count());
    check('B el acuse y el aviso al dueño salen por correo, una vez cada uno', mails(a.email).length === 2 && owner(a).length === 2 && /17,34/.test(owner(a)[1].subject));
    await shot(p, 'B-hecho'); await p.context().close();
    const late = await account(); p = await open('/app/desistir', { token: late.token }); await p.locator('main').getByLabel('Nombre y apellidos').fill('Ana Ruiz');
    Bill.setBilling(late.id, { contract_at: new Date(Date.now() - 40 * DAY * 1000).toISOString() });
    await p.getByRole('button', { name: 'Confirmar desistimiento' }).click(); await p.getByRole('alert').waitFor();
    check('B si el plazo se acaba con la página abierta, lo dice y no toca nada', await p.getByText('Ya no puedes desistir de ese contrato.').isVisible() && status(late) === 'active');
    await p.context().close();
  }

  /* ── C. Sin derecho o fuera de plazo ── */
  async function noRight() {
    const biz = await account({ buyer: 'business' });
    let p = await open('/app/configuracion?s=plan', { token: biz.token }); await p.getByRole('button', { name: 'Cambiar de plan' }).waitFor();
    check('C a un negocio no se le ofrece en Configuración', !await p.getByText(/Contrataste como particular/).count());
    await p.goto(`${demo.webUrl}/app/desistir`, { waitUntil: 'networkidle' }); await p.getByText('Contrataste Nokfi para tu negocio o ya has emitido facturas con él.', { exact: false }).waitFor();
    check('C a un negocio le explica que no tiene ese derecho y cómo dejar de pagar', await p.getByText('Puedes cancelar tu plan cuando quieras', { exact: false }).isVisible() && await p.getByRole('link', { name: 'Ir a mi plan' }).isVisible() && !await p.getByRole('button', { name: 'Confirmar desistimiento' }).isVisible());
    await p.getByText('¿Contrataste como particular? Mándanos el formulario y lo revisamos.').click(); await p.getByLabel('Nombre y apellidos').fill('Beto Gil'); await shot(p, 'C-negocio');
    await p.getByRole('button', { name: 'Confirmar desistimiento' }).click(); await p.getByRole('heading', { name: 'Hemos recibido tu desistimiento' }).waitFor(); await p.waitForTimeout(100);
    check('C si dice que era un particular, llega al dueño y su cuenta sigue igual', status(biz) === 'active' && rows(biz).length === 1 && /formulario/.test(owner(biz)[0]?.subject), JSON.stringify([status(biz), rows(biz), owner(biz).map((m) => m.subject)]));
    await p.context().close();
    const liar = await account(); req('db/invoicing').saveBillingProfile(liar.id, { legal_name: 'Taller Ruiz', tax_id: '12345678Z', address: 'Calle Mayor 1', postal_code: '28001', city: 'Madrid' });
    const bill = await req('services/invoicing').issue({ license: db.getLicenseById(liar.id), body: { customer: { name: 'Bar Los Olivos SL', tax_id: 'B12345674' }, lines: [{ description: 'Reparación', quantity: 1, unit_price: 100, vat_rate: 21 }] } });
    p = await open('/app/configuracion?s=plan', { token: liar.token }); await p.getByRole('button', { name: 'Cambiar de plan' }).waitFor(); const box = await p.getByText(/Contrataste como particular/).count();
    await p.goto(`${demo.webUrl}/app/desistir`, { waitUntil: 'networkidle' });
    check('C a quien dijo que era un particular y ha emitido facturas con Nokfi, lo mismo: puede mandar el formulario', bill.status === 201 && !box && await p.getByText('o ya has emitido facturas con él', { exact: false }).isVisible() && await p.getByText('¿Contrataste como particular?', { exact: false }).isVisible() && !await p.getByRole('button', { name: 'Confirmar desistimiento' }).isVisible());
    await p.context().close();
    const old = await account({ days: 40 }); p = await open('/app/desistir', { token: old.token });
    check('C a un particular fuera de plazo le dice que ya no queda nada de lo que desistir', await p.getByText('Ahora mismo no tienes nada de lo que puedas desistir', { exact: false }).isVisible() && !await p.getByText('¿Contrataste como particular?', { exact: false }).count());
    await p.context().close();
  }

  /* ── D. Sin sesión ── */
  async function guest() {
    const g = await account(), p = await open('/home'); await p.getByRole('contentinfo').getByRole('link', { name: 'Desistir del contrato aquí' }).click(); await p.getByText('Si no puedes entrar, rellena este formulario.').waitFor();
    check('D el pie de las páginas públicas lleva a desistir', new URL(p.url()).pathname === '/app/desistir');
    await p.getByLabel('Nombre y apellidos').fill('Ana Ruiz'); await p.getByLabel('Email para la confirmación').fill('esto no es'); await p.getByRole('button', { name: 'Confirmar desistimiento' }).click();
    check('D un email mal escrito se dice en su campo', await p.getByText('Introduce un email válido.').isVisible() && await focused(p) === 'wd-email', await focused(p));
    await p.getByLabel('Email para la confirmación').fill(g.email); await p.getByRole('button', { name: 'Confirmar desistimiento' }).click();
    await p.getByRole('heading', { name: 'Hemos recibido tu desistimiento' }).waitFor(); const known = (await p.locator('main').innerText()).replace(g.email, 'X'); await p.waitForTimeout(100);
    check('D el formulario se apunta y avisa, y no cierra la cuenta', status(g) === 'active' && rows(g).length === 1 && mails(g.email).length === 1);
    await p.goto(`${demo.webUrl}/app/desistir`, { waitUntil: 'networkidle' }); await p.getByLabel('Nombre y apellidos').fill('Ana Ruiz'); await p.getByLabel('Email para la confirmación').fill('nadie@example.com'); await p.getByRole('button', { name: 'Confirmar desistimiento' }).click();
    await p.getByRole('heading', { name: 'Hemos recibido tu desistimiento' }).waitFor();
    check('D con un email sin cuenta contesta lo mismo', (await p.locator('main').innerText()).replace('nadie@example.com', 'X') === known && !mails('nadie@example.com').length);
    await p.goto(`${demo.webUrl}/app/desistir`, { waitUntil: 'networkidle' }); await p.locator('main').getByRole('link', { name: tr('es', 'landing.login') }).click();
    await login(p, g); await p.getByText('Plan Pro').waitFor();
    check('D al entrar, vuelve a la página y ya puede hacerlo en el momento', new URL(p.url()).pathname === '/app/desistir');
    const tab = await visit(p.context(), '/app/desistir'); await tab.getByText('Plan Pro').waitFor();
    check('D en otra pestaña (el enlace del email) no hace falta volver a entrar', true);
    await p.context().close();
  }

  /* ── F. Al volver a pagar, y cuando algo falla ── */
  async function login(p, a) {
    await p.locator('input[type=email]').fill(a.email); await p.locator('input[type=email] >> xpath=ancestor::form').locator('input').nth(1).fill(a.key); await p.locator('input[type=password]').fill('S24fPass!x'); await p.keyboard.press('Enter');
  }
  async function messages() {
    const said = [];
    for (const buyer of ['consumer', 'business']) {
      const a = await account({ buyer }); db.updateSubscription(a.id, { status: 'suspended', blocked_reason: 'payment_failed' });
      const p = await open('/login'); await login(p, a); await p.getByRole('heading', { name: tr('es', 'login.blockedTitle') }).waitFor(); said.push(await p.getByText(tr('es', 'withdraw.startToday')).count());
      if (buyer === 'consumer') await shot(p, 'F-bloqueada'); await p.context().close();
    }
    check('F con la cuenta bloqueada, un particular ve que pide empezar hoy y que podrá desistir; un negocio, no', said.join() === '1,0', said.join());
    const a = await account(), p = await open('/app/configuracion?s=plan', { token: a.token }), box = p.getByRole('dialog');
    await p.route('**/api/payments/stripe/change-plan', (r) => r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ error: 'change_in_progress', message: 'x' }) }));
    await p.getByRole('button', { name: 'Cambiar de plan' }).click(); await box.getByRole('radio', { name: /Max/ }).click(); await box.getByRole('status').waitFor(); await box.getByRole('button', { name: /50/ }).last().click();
    check('F con otro cambio de plan en marcha, lo dice', await box.getByText('Ya hay otro cambio de plan en marcha. Espera unos segundos e inténtalo de nuevo.').waitFor().then(() => true, () => false), await box.innerText());
    await p.context().close();
    const { apiErrorMessage } = await import('../src/middleware/errors.js'), fail = (l, credit_used) => apiErrorMessage((k) => tr(l, k), { status: 502, data: { error: 'ai_provider_error', credit_used } });
    check('F si la IA falla y el crédito cuenta, lo dice en los 6 idiomas; si no cuenta, el aviso de siempre', VIEWS.every(([l]) => fail(l, true) === dict[l].errors.ai_credit_used && /1/.test(fail(l, true)) && fail(l) === dict[l].errors.ai_provider_error));
  }

  try {
    await Promise.all([signUp(), signedIn(), noRight(), guest(), messages()]);
    /* ── E. Seis idiomas ── */
    await Promise.all(VIEWS.map(async ([lang, width, theme]) => {
      const t = (k, v) => tr(lang, k, v), wrong = [], o = { lang, width, theme }, tag = `${lang}-${width}-${theme}`, me = await account(); pack(me, `pi_e_${lang}`); for (let i = 0; i < 10; i++) takeCredit(me.id);
      let x = await open(lang === 'en' ? '/en/pago/mini' : '/pago/mini', o); await x.locator('iframe[data-pay]').waitFor(); await x.getByRole('button', { name: t('pay.imConsumer') }).click(); await x.getByText(t('pay.consumerStart')).waitFor();
      wrong.push(await look(x, `E-pago-${tag}`)); await x.context().close();
      x = await open('/app/desistir#info', o); await x.getByText(t('withdraw.guestForm')).waitFor(); await x.locator('[data-testid=withdraw-info] h2').nth(2).waitFor();
      wrong.push(await look(x, `E-sin-sesion-${tag}`)); await x.context().close();
      x = await open('/app/configuracion?s=plan', { ...o, token: me.token }); await x.getByRole('link', { name: actions(lang).withdraw }).waitFor();
      wrong.push(await look(x, `E-plan-${tag}`)); await x.getByRole('link', { name: actions(lang).withdraw }).click(); await x.getByRole('button', { name: actions(lang).confirm }).waitFor();
      wrong.push(await look(x, `E-formulario-${tag}`)); await x.getByLabel(t('offer.name')).fill('Ana Ruiz'); await x.getByRole('button', { name: actions(lang).confirm }).click(); await x.getByRole('heading', { name: t('offer.wDone') }).waitFor();
      wrong.push(await look(x, `E-hecho-${tag}`)); await x.context().close();
      check(`E ${tag}: el pago, el formulario, la caja del plan y el acuse caben, están traducidos y llevan los dos botones que pide la ley`, !wrong.some(Boolean) && status(me) === 'expired' && mails(me.email)[0].html.includes(`<html lang="${lang}"`), JSON.stringify(wrong));
    }));
    if (AXE) check('E sin fallos graves de accesibilidad', !a11y.length, [...new Set(a11y)].join('\n'));
    check('ningún error en la consola del navegador', !errors.length, [...new Set(errors)].slice(0, 6).join('\n'));
  } catch (e) { bad++; log(`❌ se ha parado: ${e.stack}`); }
  finally { await browser.close(); demo.close(); }
  log(`\n${ok} OK, ${bad} fallos`);
  process.exit(bad ? 1 : 0);
})();
