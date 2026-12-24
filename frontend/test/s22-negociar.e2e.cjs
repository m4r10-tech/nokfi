/**
 * S22 — presupuestos que se aceptan y se negocian con un enlace, en el navegador y con el backend de
 * verdad (réplica local de backend/scripts/demo-account.js; no toca producción ni envía emails).
 * Los dos lados: el dueño pone sus normas, el cliente pide, propone y acepta, llega la señal, y un
 * particular acepta y desiste. En cada pantalla: 6 idiomas, 360/768/1280 px, claro y oscuro.
 * Uso: npm run build:spa (con VITE_API_URL=/api) && node test/s22-negociar.e2e.cjs
 *      SHOTS=<carpeta> guarda capturas; AXE_PATH=<…/axe.min.js> mira la accesibilidad.
 */
'use strict';

process.env.DEMO_PORT ||= '4421'; process.env.DEMO_WEB_PORT ||= '4422';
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
  // Ningún email sale: se quedan aquí.
  const mails = [], realFetch = global.fetch; let mailDown = false;
  global.fetch = async (u, o) => { if (!/api\.resend\.com/.test(String(u))) return realFetch(u, o); if (mailDown) return { ok: false, status: 500, text: async () => 'x' }; mails.push(JSON.parse(o.body)); return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; };
  const demo = await prepareDemo();
  console.log = (...a) => { if (/^(✅|❌)/.test(String(a[0]))) log(...a); };
  const browser = await chromium.launch({ executablePath: CHROME });
  const errors = [], a11y = []; let views = 0;

  async function open(url, { lang = 'es', width = 1280, theme = 'light', owner = false, tz = 'Europe/Madrid' } = {}) {
    const c = await browser.newContext({ viewport: { width, height: width < 600 ? 800 : 900 }, reducedMotion: 'reduce', serviceWorkers: 'block', timezoneId: tz, permissions: ['clipboard-read', 'clipboard-write'] });
    await c.addInitScript(([tok, l, th]) => { try { if (tok) sessionStorage.setItem('nokfi_session_token', tok); localStorage.setItem('nokfi_lang', l); localStorage.setItem('nokfi_theme', th); localStorage.setItem('nokfi.news.2026-10-invoicing', '1'); } catch { /* nada */ } }, [owner ? demo.token : null, lang, theme]);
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
  /** La misma pantalla en los 6 idiomas, tres anchos y los dos temas. `act` la deja en el estado que toca. */
  const everywhere = (name, url, { owner = false, act } = {}) => Promise.all([['es', 360, 'dark'], ['en', 1280, 'dark'], ['fr', 360, 'light'], ['de', 360, 'light'], ['it', 768, 'light'], ['pl', 360, 'dark']].map(async ([lang, width, theme]) => {
    const p = await open(url, { lang, width, theme, owner });
    if (!owner) { const s = p.locator('select').first(); if (await s.count()) { await s.selectOption(lang); await p.waitForFunction((l) => document.documentElement.lang === l, lang); } }
    if (act) await act(p);
    const r = await p.evaluate(() => {
      const box = document.querySelector('[role=dialog] .overflow-y-auto') || document.documentElement;
      return { over: Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, box.scrollWidth - box.clientWidth), raw: (document.body.innerText.match(/\b(deal|offer|quotes|dev|common|approvals|invoices)\.[a-zA-Z_]{2,}|\{[a-z]+\}|undefined|NaN|Invalid Date/g) || []).join(), lang: document.documentElement.lang };
    });
    check(`${name} · ${lang} ${width}px ${theme}: cabe y está traducido`, r.over <= 0 && !r.raw && (owner || r.lang === lang), JSON.stringify(r));
    if (owner && SHOTS) { await p.evaluate(() => { const b = document.querySelector('[role=dialog] .overflow-y-auto'); if (b) { b.parentElement.style.maxHeight = 'none'; b.style.overflow = 'visible'; } const o = document.querySelector('[role=dialog]'); if (o) { o.style.position = 'absolute'; o.style.alignItems = 'flex-start'; } document.body.style.overflow = 'visible'; }); }
    await shot(p, `${name}-${lang}-${width}`);
    await p.context().close();
  }));

  try {
    const req = (m) => require(path.join(B, m)), D = req('db/invoicing'), Q = req('db/quote-deals'), M = req('services/invoicing/model');
    const http = async (method, p, body) => (await realFetch(`http://localhost:${process.env.DEMO_PORT}/api/invoicing${p}`, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${demo.token}` }, body: body && JSON.stringify(body) })).json();
    const today = M.todayMadrid(), later = M.addDays(today, 20);
    D.saveBillingProfile(demo.licId, { legal_name: 'Taller García', tax_id: '12345678Z', address: 'Calle Mayor 1', postal_code: '28001', city: 'Madrid', email: 'hola@taller.example' }); // sin IBAN ni teléfono
    const LINES = [{ description: 'Pintar la furgoneta de reparto, con rótulos en los dos lados', quantity: 1, unit_price: 850, discount_pct: 0, vat_rate: 21 }, { description: 'Pulido', quantity: 2, unit_price: 75, discount_pct: 0, vat_rate: 21 }];
    const quote = (o = {}) => http('POST', '/quotes', { customer: { name: 'Panadería Ana', email: 'ana@pan.example' }, lines: LINES, notes: 'Incluye recogida y entrega.', ...o });
    const at = (q) => `${demo.webUrl}/app/finanzas/facturas/presupuestos?open=${q.id}`;
    const q1 = await quote();

    /* ── El dueño prepara el enlace ── */
    let p = await open(at(q1), { owner: true }), dlg = p.getByRole('dialog').first();
    const btn = (n, scope = dlg) => scope.getByRole('button', { name: n, exact: true });
    check('sin preparar nada: explica qué es y nada más cambia', /Tu cliente lo ve, lo acepta/.test(await dlg.innerText()) && await btn('Cambiar').isVisible() && await btn('Borrar').isVisible() && await btn('Lo ha aceptado').isVisible());
    await everywhere('dueno-sin-enlace', at(q1), { owner: true });
    await btn('Preparar el enlace').click();
    check('no hay ningún tipo de cliente marcado de antemano', await dlg.getByRole('radio', { checked: true }).count() === 0);
    await btn('Crear el enlace').click(); await dlg.getByRole('alert').waitFor();
    check('sin elegir el tipo de cliente, lo dice junto al botón', /Elige si tu cliente/.test(await dlg.getByRole('alert').innerText()));
    await dlg.getByRole('radio', { name: 'Empresa o autónomo' }).click(); await dlg.getByLabel('Dejar que pida rebaja').check();
    await dlg.getByText('Total: 1.149,50 €. Te adelanta 574,75 €.').waitFor();
    check('cada rebaja enseña al lado el total y lo que adelanta', true);
    await dlg.getByLabel('Tu mínimo, sin impuestos (€)').fill('960'); await dlg.getByText(/Baja de tu mínimo/).waitFor();
    await btn('Crear el enlace').click(); await dlg.getByRole('alert').waitFor();
    check('una rebaja por debajo del mínimo no se guarda', /rebaja 1 baja de tu mínimo/.test(await dlg.getByRole('alert').innerText()));
    await dlg.getByLabel('Tu mínimo, sin impuestos (€)').fill('880,50'); await btn('Añadir otra rebaja').click();
    await dlg.getByLabel('Rebaja 2, en %', { exact: true }).fill('10'); await dlg.getByLabel('Señal de la rebaja 2, en %').fill('80');
    await btn('Crear el enlace').click(); await dlg.getByText(/hace falta tu IBAN/).waitFor(); await btn('Completar mis datos').click();
    const bill = p.getByRole('dialog').last(); await bill.getByLabel(/IBAN/).first().fill('ES9121000418450200051332'); await bill.getByLabel(/Teléfono/).first().fill('910 000 000'); await bill.getByRole('button', { name: 'Guardar' }).click(); await bill.getByLabel(/IBAN/).first().waitFor({ state: 'detached' });
    check('si falta el IBAN, se rellena ahí mismo y no se pierde lo escrito', await dlg.getByLabel('Rebaja 2, en %', { exact: true }).inputValue() === '10');
    await p.route('**/deal', r => (r.request().method() === 'POST' ? r.abort('connectionclosed') : r.continue())); await btn('Crear el enlace').click(); await dlg.getByRole('alert').waitFor();
    check('sin conexión: el error sale junto al botón y no se pierde nada', await dlg.getByLabel('Rebaja 2, en %', { exact: true }).inputValue() === '10'); await p.unroute('**/deal');
    await btn('Crear el enlace').focus(); await p.keyboard.press('Enter'); await btn('Copiar el enlace').waitFor();
    await btn('Copiar el enlace').click(); const field = dlg.getByLabel('Enlace de tu cliente'); await field.waitFor(); const url = await field.inputValue();
    check('crea el enlace con el teclado y lo copia', url.startsWith(`${demo.webUrl}/app/presupuesto#`) && await p.evaluate(() => navigator.clipboard.readText()) === url);
    await shot(p, 'dueno-abierto');
    await everywhere('dueno-formulario', at(await quote()), { owner: true, act: async (y) => { const x = y.getByRole('dialog').first(); await x.locator('[aria-labelledby=qd-title] button').last().click(); await x.getByRole('radio').nth(1).click(); await x.locator('fieldset').nth(1).getByRole('radio').nth(1).click(); await x.locator('#qd-dep').check(); await x.locator('#qd-neg').check(); await x.locator('#qd-min').fill('990'); await x.locator('p', { hasText: '574' }).first().waitFor(); } });
    await btn('Cambiar').click();
    check('antes de cambiar el presupuesto, avisa de que el enlace deja de valer', /deja de valer/.test(await p.getByRole('dialog').innerText()) && Q.latest(demo.licId, q1.id).status === 'open');
    await p.getByRole('button', { name: 'Cancelar' }).click();
    dlg = p.getByRole('dialog').first(); await btn('Enviarlo por email').click(); await p.getByLabel(/Incluir el enlace/).waitFor(); mails.length = 0;
    await p.getByRole('dialog').getByRole('button', { name: 'Enviar' }).click(); await p.getByText(/Enviado a|enviado a/).first().waitFor();
    check('el email lleva el enlace marcado de serie', mails.length === 1 && /app\/presupuesto#[\w-]{43}/.test(mails[0].html));

    /* ── El cliente negocia ── */
    let c = await open(url, { lang: 'en' }); const body = () => c.locator('main').innerText(), cb = (n) => c.getByRole('button', { name: n, exact: true });
    check('el cliente ve el presupuesto en el idioma del presupuesto, sin menús ni cuenta', /Presupuesto de Taller García/.test(await body()) && /1\.210,00\s€/.test(await body()) && await c.locator('nav').count() === 0 && await c.locator('meta[name=robots]').getAttribute('content').then(x => /noindex/.test(x)));
    check('cambiar el idioma no toca el guardado', await c.locator('select').first().selectOption('fr').then(() => c.getByText('Devis de Taller García').waitFor()).then(() => c.evaluate(() => localStorage.getItem('nokfi_lang'))) === 'en');
    await c.locator('select').first().selectOption('es'); await c.getByText('Presupuesto de Taller García').waitFor();
    await everywhere('cliente-abierto', url);
    await cb('Pedir otro precio').click(); await c.getByText('Escribe un precio menor que el total.').waitFor();
    check('una cifra vacía: el error sale bajo el campo y el foco va a él', await c.evaluate(() => document.activeElement.id) === 'of-ask');
    await c.getByLabel(/Cuánto quieres pagar/).fill('1.000'); await cb('Pedir otro precio').click(); await c.getByText('Te lo dejo en 1.149,50 € si pagas una señal de 574,75 €.').waitFor();
    check('pide 1.000 € y sale el primer cambio, ya elegido', await c.getByRole('radio').nth(1).isChecked() && /Ahorras 60,50/.test(await body()));
    await shot(c, 'cliente-oferta');
    await c.getByLabel(/Cuánto quieres pagar/).fill('900'); await cb('Pedir otro precio').click(); await c.getByText('Te lo dejo en 1.089,00 €', { exact: false }).waitFor();
    await c.getByLabel(/Cuánto quieres pagar/).fill('800'); await cb('Pedir otro precio').click(); await c.getByText('Es lo máximo que puedo bajar yo', { exact: false }).waitFor();
    check('se acaban las normas: lo dice y ofrece pasar la propuesta', await cb('Enviar la propuesta').isVisible() && !await cb('Pedir otro precio').count());
    await everywhere('cliente-propuesta', url);
    await c.getByLabel('Tu precio, con impuestos (€)').fill('1000'); await c.locator('#of-pname').fill('Ana Pérez'); await c.getByLabel('Mensaje (opcional)').fill('Pago al contado <b>hoy</b>'); mails.length = 0;
    await cb('Enviar la propuesta').click(); await c.getByText(/tiene tu propuesta de/).waitFor();
    check('enviada la propuesta, el foco y la pantalla van al aviso que lo confirma', await c.evaluate(() => { const e = document.activeElement, r = e.getBoundingClientRect(); return /tiene tu propuesta de/.test(e.innerText) && r.top >= 0 && r.bottom <= innerHeight; }), await c.evaluate(() => document.activeElement.outerHTML.slice(0, 200)));
    const again = await open(url); check('al volver a abrirla, el foco no salta al aviso', /tiene tu propuesta de/.test(await again.locator('main').innerText()) && await again.evaluate(() => document.activeElement === document.body)); await again.context().close();
    const home = await open(`${demo.webUrl}/app/home`, { owner: true }); await home.getByText('Ana Pérez te propone otro precio').waitFor();
    const row = home.locator('li', { hasText: 'Ana Pérez te propone otro precio' });
    check('al dueño le sale en Inicio, con su precio, el mensaje y el aviso del mínimo', /Ofrece 1\.000/.test(await row.innerText()) && /por debajo de tu mínimo/.test(await row.innerText()) && /<b>hoy<\/b>/.test(await row.innerText()) && mails.length === 1, await row.innerText());
    const mailUrl = /href="([^"]*aprobar#[^"]+)"/.exec(mails[0].html)[1]; await everywhere('aprobar', mailUrl, { owner: true });
    await row.getByRole('button', { name: 'Aprobar' }).click(); await home.getByText('Hecho. Ya puede aceptar ese precio.').waitFor(); await home.context().close();
    check('el dueño dice que sí desde Inicio', Q.latest(demo.licId, q1.id).state.shown.length === 3);
    await c.reload({ waitUntil: 'networkidle' }); await c.getByText(/acepta tu propuesta de/).waitFor(); await everywhere('cliente-aprobada', url);
    const yes = () => c.evaluate(() => [...document.querySelectorAll('button')].find(x => /obligación de pago|obligation/i.test(x.innerText)).previousElementSibling.innerText);
    check('el precio que ha conseguido llega ya elegido, y es el que va a aceptar', /Solo falta que la aceptes abajo/.test(await body()) && await c.getByRole('radio').count() === 4 && await c.getByRole('radio').nth(3).isChecked() && /Vas a aceptar[\s\S]*1\.000,\d\d\s€[\s\S]*Sin señal/.test(await yes()), await yes());
    await c.getByRole('radio').nth(2).check(); await c.locator('select').first().selectOption('en'); await c.getByText('Quote from Taller García').waitFor(); const kept = await c.getByRole('radio').nth(2).isChecked(); await c.locator('select').first().selectOption('es'); await c.getByText('Presupuesto de Taller García').waitFor();
    check('si elige otra, cambiar de idioma no se la cambia', kept && await c.getByRole('radio').nth(2).isChecked()); const accept = 'Aceptar con obligación de pago';
    check('justo encima del botón: qué acepta, el total y la señal con su fecha', await c.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /obligación de pago/.test(x.innerText)); return /Vas a aceptar[\s\S]*1\.089,00[\s\S]*Señal de 871,20/.test(b.previousElementSibling.innerText); }));
    await c.locator('#of-name').fill('Ana Pérez'); await cb(accept).click(); await c.getByText('Ese NIF no es válido.').waitFor();
    check('como pasa de 400 € y falta el NIF, lo pide antes de aceptar', await c.locator('#of-tax_id').evaluate(e => e === document.activeElement));
    await c.locator('#of-tax_id').fill('B12345674'); await c.getByLabel('Dirección').fill('Calle Pan 3'); await c.getByLabel('Código postal').fill('28002'); await c.getByLabel('Ciudad').fill('Madrid'); mails.length = 0;
    // Otra pestaña con lo mismo, para aceptar dos veces.
    const c2 = await open(url); await c2.getByRole('radio').nth(1).check(); await c2.locator('#of-name').fill('Otra Persona'); await c2.locator('#of-tax_id').fill('B12345674'); await c2.getByLabel('Dirección').fill('X 1'); await c2.getByLabel('Código postal').fill('28002'); await c2.getByLabel('Ciudad').fill('Madrid');
    await cb(accept).focus(); await c.keyboard.press('Enter'); await c.getByRole('heading', { name: 'Presupuesto aceptado' }).waitFor();
    check('acepta con el teclado: ve la confirmación, el foco va al título y tiene los datos de la transferencia', await c.evaluate(() => document.activeElement.innerText) === 'Presupuesto aceptado' && /871,20/.test(await body()) && /ES91 2100/.test(await body()) && await cb('Descargar en PDF').isVisible() && !/desistir/i.test(await body()));
    await c2.getByRole('button', { name: accept }).click(); await c2.getByRole('heading', { name: 'Presupuesto aceptado' }).waitFor();
    check('la otra pestaña ya no puede aceptar: ve lo que se aceptó', /Ana Pérez lo aceptó/.test(await c2.locator('main').innerText())); await c2.context().close();
    const dl = c.waitForEvent('download'); await cb('Descargar en PDF').click();
    check('descarga el PDF', /^presupuesto_P/.test((await dl).suggestedFilename()));
    check('salen dos emails: al cliente con el PDF y al dueño', mails.length === 2 && mails.some(m => m.attachments?.length === 1));
    await everywhere('cliente-aceptado', url);

    /* ── El dueño, después ── */
    await p.goto(at(q1), { waitUntil: 'networkidle' }); dlg = p.getByRole('dialog').first(); await dlg.getByText(/Falta la señal/).waitFor();
    const txt = await dlg.innerText();
    check('el dueño ve lo que ha pasado y ya no puede cambiarlo ni borrarlo', /Lo ha abierto/.test(txt) && /Ha pedido 1\.000,00\s€\. Le he ofrecido 1\.149,50\s€/.test(txt) && /Aceptado por Ana Pérez: 1\.089,00\s€/.test(txt) && !await btn('Cambiar').count() && !await btn('Borrar').count(), txt);
    await everywhere('dueno-aceptado', at(q1), { owner: true });
    await dlg.getByLabel('Día que llegó').fill(M.addDays(today, -3)); await dlg.locator('form').evaluate(f => { f.noValidate = true; }); await btn('Ha llegado').click(); await dlg.getByRole('alert').waitFor();
    check('una fecha anterior a aceptar no vale', /ni anterior al día en que aceptó/.test(await dlg.getByRole('alert').innerText()));
    await dlg.getByLabel('Día que llegó').fill(today); await btn('Ha llegado').click(); await dlg.getByText(/Señal recibida el/).first().waitFor();
    check('«Ha llegado»: hace la factura de la señal, ya cobrada', D.listInvoices(demo.licId).filter(i => i.total === 871.2 && i.paid).length === 1); await shot(p, 'dueno-senal');
    check('el dueño ve el descuento de cada línea, y así cuadra con el total', (await dlg.innerText()).match(/10 % de descuento/g)?.length === 2);
    await everywhere('dueno-convertir', at(q1), { owner: true, act: async (y) => { await y.getByRole('dialog').first().locator('button.btn-primary').last().click(); await y.getByRole('dialog').getByText(/217[,.]80/).first().waitFor(); } });
    await btn('Convertir en factura').click(); const sure = (await p.getByRole('dialog').innerText()).replace(/\u00a0/g, ' ');
    await p.getByRole('dialog').getByRole('button', { name: 'Emitir factura' }).click(); await p.waitForURL(/facturas\?open=/);
    const last = D.listInvoices(demo.licId).map(i => D.getInvoice(demo.licId, i.id)).find(i => i.lines.some(l => l.amount < 0));
    check('la factura final resta la señal: 1.089,00 en total', last && Math.abs(last.total + 871.2 - 1089) <= 0.02, String(last?.total));
    check('antes de emitirla, le dijo ese mismo importe y que la señal ya va restada', last && sure.includes(`una factura de ${last.total.toFixed(2).replace('.', ',')} € para Panadería Ana`) && /Ya va restada la señal de 871,20 € \(factura F/.test(sure), sure);
    await c.reload({ waitUntil: 'networkidle' }); check('el cliente ve que ha llegado su pago', /ha recibido tu pago de 871,20/.test(await body())); await c.context().close();

    /* ── Un particular ── */
    const person = { customer: { name: 'Luis Gil', tax_id: '12345678Z', email: 'luis@casa.example' } };
    const deal = async (settings, o = person) => { const q = await quote(o); const r = await http('POST', `/quotes/${q.id}/deal`, settings); if (!r.deal) throw new Error(JSON.stringify(r)); return { q, url: (await http('POST', `/quotes/${q.id}/deal/link`)).url }; };
    const home1 = await quote(person); await p.goto(at(home1), { waitUntil: 'networkidle' }); dlg = p.getByRole('dialog').first(); await btn('Preparar el enlace').click(); await dlg.getByRole('radio', { name: 'Particular' }).click(); await btn('Crear el enlace').click(); await dlg.getByRole('alert').waitFor();
    await dlg.getByRole('radio', { name: 'Un servicio' }).click(); await dlg.getByLabel(/Estará hecho/).fill(later); await btn('Crear el enlace').click(); await btn('Copiar el enlace').waitFor(); await btn('Copiar el enlace').click(); await dlg.getByLabel('Enlace de tu cliente').waitFor();
    const u2 = await dlg.getByLabel('Enlace de tu cliente').inputValue(); c = await open(u2, { width: 360 });
    const box = c.getByRole('checkbox');
    check('el particular lee antes su derecho a desistir y la casilla de empezar ya viene sin marcar', /Derecho de desistimiento/.test(await body()) && /catorce días naturales/.test(await body()) && !await box.isChecked() && !await cb('Pedir otro precio').count());
    await everywhere('particular-abierto', u2);
    mailDown = true; await c.locator('#of-name').fill('Luis Gil'); await cb(accept).click(); await c.getByRole('heading', { name: 'Presupuesto aceptado' }).waitFor(); mailDown = false;
    check('si el email falla, la aceptación vale y se lo dice', /aún no ha salido/.test(await body()));
    await p.goto(at(home1), { waitUntil: 'networkidle' }); dlg = p.getByRole('dialog').first(); await dlg.getByText(/No empieces hasta el/).waitFor();
    check('el dueño lee desde cuándo puede empezar y que un email no ha salido', /No ha salido el email a luis@casa\.example/.test(await dlg.innerText())); await everywhere('dueno-particular', at(home1), { owner: true });
    await cb('Desistir del contrato aquí').click(); check('desistir: sale con sus datos puestos y sin preguntar por qué', await c.locator('#of-wname').inputValue() === 'Luis Gil' && await c.locator('textarea').count() === 0);
    await shot(c, 'particular-desistir'); mails.length = 0; await cb('Confirmar desistimiento').click(); await c.getByRole('heading', { name: 'Has desistido del contrato' }).waitFor();
    check('desiste en un paso y recibe su acuse', mails.some(m => /Acuse de recibo/.test(m.subject))); await everywhere('particular-desistido', u2); await c.context().close();
    await p.reload({ waitUntil: 'networkidle' }); await p.getByText(/se echó atrás el/).waitFor(); check('el dueño ve qué devolver y ya no puede facturar', !await p.getByRole('dialog').first().getByRole('button', { name: 'Convertir en factura' }).count()); await shot(p, 'dueno-desistido');
    const prod = await deal({ customer_type: 'consumer', consumer: { kind: 'product', by_date: later, right: 'yes', return_cost: 'buyer' } }); c = await open(prod.url); await c.locator('#of-name').fill('Luis Gil'); await cb(accept).click(); await c.getByText(/hasta 14 días después de recibirlo/).waitFor(); await c.context().close();
    await p.goto(at(prod.q), { waitUntil: 'networkidle' }); await p.getByLabel('Día de la entrega').fill(today); await p.getByRole('dialog').first().getByRole('button', { name: 'Guardar' }).click(); await p.getByText(/Puede echarse atrás hasta el/).waitFor(); check('producto: el dueño apunta la entrega y desde ahí cuentan los 14 días', true);

    /* ── Finales ── */
    const no = await deal({ customer_type: 'business' }); c = await open(no.url); await cb('No me interesa').click(); await cb('Sí, decir que no').click(); await c.getByRole('heading', { name: 'Has dicho que no' }).waitFor(); check('decir que no pide confirmar y lo cuenta', true); await everywhere('cliente-rechazado', no.url); await c.context().close();
    const gone = await deal({ customer_type: 'business' }); c = await open(gone.url); await http('DELETE', `/quotes/${gone.q.id}/deal`); await c.locator('#of-name').fill('Luis Gil'); await cb(accept).click(); await c.getByText(/ya no se puede aceptar aquí/).waitFor(); check('si lo anulan mientras lo mira, se lo explica', true); await shot(c, 'cliente-anulado'); await c.context().close();
    const whole = await deal({ customer_type: 'business', deposit: { pct: 50, days: 3 } }); c = await open(whole.url); await c.locator('#of-name').fill('Luis Gil'); await cb(accept).click(); await c.getByText(/Haz una transferencia de 605,00/).waitFor(); await http('POST', `/quotes/${whole.q.id}/invoice`); await c.reload({ waitUntil: 'networkidle' });
    check('si el dueño lo factura entero sin esperar a la señal, la página deja de pedir la transferencia', !/transferencia|IBAN/.test(await body()) && /ya lo sabe y se pondrá en contacto contigo/.test(await body()), await body()); await shot(c, 'cliente-facturado'); await c.context().close();
    await everywhere('enlace-malo', `${demo.webUrl}/app/presupuesto#malo`);
    c = await open(`${demo.webUrl}/app/presupuesto#malo`); check('enlace malo: lo dice sin dar pistas', /Este enlace no sirve/.test(await body())); await c.route('**/api/deals/view', r => r.abort('connectionclosed')); await c.reload({ waitUntil: 'networkidle' }); await cb('Reintentar').waitFor(); check('sin conexión: ofrece reintentar', true); await c.context().close();
    const ex = await deal({ customer_type: 'business' }); await p.goto(at(ex.q), { waitUntil: 'networkidle' }); dlg = p.getByRole('dialog').first(); await btn('Anular el enlace').click(); await btn('Anular el enlace').click(); await dlg.getByText('El último enlace está anulado.').waitFor(); check('el dueño lo anula y puede preparar otro', await btn('Preparar otro enlace').isVisible());
    await p.goto(`${demo.webUrl}/app/finanzas/facturas`, { waitUntil: 'networkidle' }); await p.getByRole('button', { name: 'Clientes', exact: true }).click(); dlg = p.getByRole('dialog').first();
    const who = dlg.locator('li', { hasText: 'Luis Gil' }).first(); await who.getByRole('button', { name: 'Borrar' }).click(); await who.getByRole('button', { name: 'Borrar' }).click(); await p.getByText('Cliente borrado').waitFor(); check('al borrar un cliente dice «Cliente borrado», no «Apunte borrado»', true);
    await p.context().close();
  } catch (e) { check('la prueba terminó', false, e.stack.slice(0, 900)); }
  check('sin errores de consola', errors.length === 0, errors.join('\n'));
  if (AXE) check(`accesibilidad: axe sin fallos serious/critical en ${views} vistas`, views > 0 && !a11y.length, `\n${a11y.join('\n')}`);
  await browser.close(); demo.close();
  log(`${ok} OK  ${bad} FAIL`);
  process.exit(bad ? 1 : 0);
})();
