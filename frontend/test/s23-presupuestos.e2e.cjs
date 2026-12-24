/**
 * S23 — presupuestos, cobros, trimestre y facturas que se repiten pedidos por una IA, vistos y aprobados por el dueño, en el
 * navegador y con el backend de verdad (réplica local de backend/scripts/demo-account.js; no toca producción ni manda emails).
 *   A  Lo que espera el sí: enviar un presupuesto a un particular con señal y texto, facturar uno sin aceptar, emitir y enviar con
 *      otra cuenta, repetir una factura sin preguntar, cambiar una que se repite, y pedir una factura a un proveedor. En Inicio, en
 *      Agentes y en el enlace del email, en 6 idiomas, a 360, 768 y 1280 px, en claro y en oscuro.
 *   B  Decidir: una de cada una. Lo aprobado se hace y se ve en Finanzas; si el email falla, lo dice.
 *   C  /api-docs enseña las rutas y herramientas nuevas.
 * Uso: npm run build:spa (con VITE_API_URL=/api) && node test/s23-presupuestos.e2e.cjs
 *      SHOTS=<carpeta> guarda capturas (también de los emails al dueño); AXE_PATH=<…/axe.min.js> mira la accesibilidad.
 */
'use strict';

process.env.DEMO_PORT ||= '4521'; process.env.DEMO_WEB_PORT ||= '4522';
process.env.API_RATE_PER_MINUTE = '100000';
const fs = require('fs'), path = require('path');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');
const B = path.join(__dirname, '../../backend');
const { prepareDemo, CHROME } = require(path.join(B, 'scripts/demo-account.js'));
const SHOTS = process.env.SHOTS || '', AXE = process.env.AXE_PATH || '';
const LANGS = ['es', 'en', 'fr', 'de', 'it', 'pl'];
let ok = 0, bad = 0;
const check = (name, cond, extra = '') => { if (cond) { ok++; console.log(`✅ ${name}`); } else { bad++; console.log(`❌ ${name} ${extra}`); } };

(async () => {
  const log = console.log; console.log = () => {}; console.warn = () => {}; console.error = () => {};
  const write = process.stdout.write.bind(process.stdout); // el backend escribe cada petición
  process.stdout.write = (s, ...a) => (/^(GET|POST|PUT|PATCH|DELETE|HEAD) \//.test(String(s).replace(/\x1b\[\d*m/g, '')) ? true : write(s, ...a));
  const demo = await prepareDemo(), id = demo.licId;
  console.log = (...a) => { if (/^(✅|❌)/.test(String(a[0]))) log(...a); };
  // El correo se queda aquí: nada sale de este ordenador.
  const mails = [], real = global.fetch; let mailFails = false;
  process.env.RESEND_API_KEY = 're_prueba';
  global.fetch = async (u, o) => { if (!/api\.resend\.com/.test(String(u))) return real(u, o); if (!mailFails) mails.push(JSON.parse(o.body)); return { ok: !mailFails, status: mailFails ? 500 : 200, text: async () => '', json: async () => ({}) }; };
  const browser = await chromium.launch({ executablePath: CHROME });
  const errors = [], a11y = []; let views = 0;

  async function open(url, { lang = 'es', width = 1280, theme = 'light', auth = true } = {}) {
    const c = await browser.newContext({ viewport: { width, height: width < 600 ? 800 : 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await c.addInitScript(([tok, l, th]) => { try { if (tok) sessionStorage.setItem('nokfi_session_token', tok); localStorage.setItem('nokfi_lang', l); localStorage.setItem('nokfi_theme', th); localStorage.setItem('nokfi.news.2026-10-invoicing', '1'); } catch { /* nada */ } }, [auth ? demo.token : null, lang, theme]);
    const p = await c.newPage(); p.setDefaultTimeout(8000);
    p.on('console', m => { if (m.type() === 'error' && !/net::ERR/.test(m.text())) errors.push(`${url}: ${m.text().slice(0, 200)}`); });
    p.on('pageerror', e => errors.push(`${url}: ${e.message}`));
    await p.goto(demo.webUrl + url, { waitUntil: 'networkidle' });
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
  /** Lo que se sale por la derecha y los textos sin traducir o con el nombre técnico. */
  const fits = (p, docs = false) => p.evaluate((re) => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, raw: (document.body.innerText.match(new RegExp(re, 'g')) || []).join() }),
    docs ? '\\b(apiDocs|dev|common)\\.[a-zA-Z_]{2,}' : '\\b(approvals|dev|common|finance|invoices|quotes|recurring|login)\\.[a-zA-Z_]{2,}|\\{[a-z]\\}|\\b(party|tax|vat|invoice|due|saved|no|send|accept|as|closes|not|every|next|end|reminder|unconfirmed)_[a-z_]+\\b');
  const clean = (s) => s.replace(/[\u00a0\u202f]/g, ' '), text = async (p) => clean(await p.innerText('main'));

  try {
    const F = require(path.join(B, 'db/finance')), D = require(path.join(B, 'db/invoicing')), P = require(path.join(B, 'db/billing-plans')), A = require(path.join(B, 'db/agents'));
    const { addDays } = require(path.join(B, 'services/invoicing/model')), Quarter = require(path.join(B, 'services/quarter')), Bank = require(path.join(B, 'services/bank')), { getLicenseById } = require(path.join(B, 'db/database'));
    const dict = Object.fromEntries(await Promise.all(LANGS.map(async l => [l, (await import(`../src/i18n/${l}.js`)).default])));
    const tr = (l, k, v = {}) => clean(k.split('.').reduce((o, x) => o[x], dict[l]).replace(/\{(\w+)\}/g, (_, x) => v[x]));
    const LOC = { es: 'es-ES', en: 'en-GB', fr: 'fr-FR', de: 'de-DE', it: 'it-IT', pl: 'pl-PL' }, eur = (l, v) => clean(v.toLocaleString(LOC[l], { style: 'currency', currency: 'EUR', useGrouping: 'always' })), plain = (x) => x.replace(/(\d)[.,\s](?=\d{3})/g, '$1');
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
    const key = require(path.join(B, 'db/apikeys')).createApiKey(id, 'Claude'), profile = { name: 'Claude', levels: { collections: 2, expenses: 2, invoices: 2, taxes: 2 }, max_amount: null }; A.saveProfile(id, key.id, profile);
    const tool = async (name, args) => { const r = await real(`${demo.webUrl}/api/v1/agent/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key.key}` }, body: JSON.stringify(args) }); return { status: r.status, data: await r.json() }; };
    const issue = async (args) => { const r = await real(`${demo.webUrl}/api/v1/invoices`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key.key}`, 'Idempotency-Key': `e2e-${args.notes || 1}` }, body: JSON.stringify(args) }); return { status: r.status, data: await r.json() }; };
    const link = (a) => `/app/aprobar#${A.createApprovalLink(id, 'agent', a, '2099-01-01 00:00:00')}`;

    /* ── Lo que hace la IA ── */
    D.saveBillingProfile(id, { legal_name: 'Taller García', tax_id: '12345678Z', address: 'Calle Mayor 1', postal_code: '28001', city: 'Madrid', iban: 'ES9121000418450200051332' });
    const lopez = D.createCustomer(id, { name: 'Transportes López SL', tax_id: 'A58818501', email: 'admin@transporteslopez.example', address: 'Calle Dos 2', postal_code: '28002', city: 'Madrid' }).customer.id;
    const ana = D.createCustomer(id, { name: 'Ana Pérez Rodríguez', tax_id: '87654321X', email: 'ana.perez.rodriguez@correo-personal.example', address: 'Calle Tres 3', postal_code: '28003', city: 'Madrid' }).customer.id;
    const bill = require(path.join(B, 'services/invoicing')).issue({ license: getLicenseById(id), body: { customer_id: lopez, lines: [{ description: 'Mantenimiento de la flota, {mes}', unit_price: 300, vat_rate: 21 }] } }).body;
    const day = Quarter.current(F.todayIso()).from; Bank.importRows(id, [{ date: day, amount: -88.4, concept: 'COMPRA TARJETA RECAMBIOS DEL NORTE' }], null);
    const mov = Quarter.overview(getLicenseById(id), Quarter.current(F.todayIso()).id).missing.find(m => /RECAMBIOS DEL NORTE/.test(m.concept));
    const old = require(path.join(B, 'services/invoicing/recurring')).create({ license: getLicenseById(id), body: { from_invoice_id: bill.id, every_months: 1, next_date: addDays(today, 20) } }).body;
    const q1 = (await tool('create_quote', { customer_id: ana, lines: [{ description: 'Pintar la furgoneta y cambiar los cuatro neumáticos', unit_price: 1000, vat_rate: 21 }] })).data;
    const q2 = (await tool('create_quote', { customer_id: lopez, lines: [{ description: 'Revisión anual de la flota', unit_price: 2000, vat_rate: 21 }] })).data;
    const message = 'Hola, Ana:\nte mando el presupuesto que hablamos. Si lo aceptas esta semana, empezamos el lunes.\nGracias.', IBAN = 'ES7921000813610123456789';
    const ask = {
      quote: await tool('send_quote', { quote_id: q1.quote_id, accept_online: true, deposit: { pct: 30, days: 5 }, message }),
      bill: await tool('invoice_quote', { quote_id: q2.quote_id, send: true }),
      issue: await issue({ customer: { name: 'Limpiezas del Sur SL', tax_id: 'B12345674', email: 'pagos@limpiezas-del-sur.example', address: 'Calle Cinco 5', postal_code: '28005', city: 'Madrid' }, lines: [{ description: 'Cambio de aceite', unit_price: 150, vat_rate: 21 }], notes: `Paga en ${IBAN}`, send: true }),
      repeat: await tool('save_recurring_invoice', { invoice_id: bill.id, every_months: 3, next_date: addDays(today, 10), end_date: addDays(today, 380), auto: true }),
      change: await tool('save_recurring_invoice', { recurring_id: old.id, every_months: 6, auto: true }),
      supplier: await tool('ask_supplier_invoice', { bank_movement_id: mov.id, email: 'facturas@recambiosdelnorte.example', party: 'Recambios del Norte SA', insist: true })
    };
    const n = Object.fromEntries(Object.entries(ask).map(([k, r]) => [k, r.data.approval_id])), NAMES = { quote: 'enviar-presupuesto', bill: 'facturar-presupuesto', issue: 'emitir-y-enviar', repeat: 'repetir', change: 'cambiar-repetida', supplier: 'proveedor' }, KEYS = Object.keys(ask);
    check('A seis peticiones, seis permisos, y nada hecho todavía', Object.values(ask).every(r => r.status === 403 && r.data.error === 'owner_approval_required') && P.listRecurring(id).length === 1 && P.getQuote(id, q1.quote_id).sent_at === null && P.getQuote(id, q2.quote_id).status === 'open', JSON.stringify(ask).slice(0, 700));
    check('A al dueño le llega un email por cada una, y a nadie más', mails.length === 6 && mails.every(m => m.to[0] === 'ejemplo@nokfi.local'), mails.map(m => m.to[0]).join());

    /** Lo que tiene que leerse en cada idioma, sea donde sea. */
    const change = (l, field, from, to) => tr(l, 'approvals.change', { field: tr(l, field), from, to });
    const wanted = (l) => ({
      quote: [tr(l, 'dev.ag_t_send_quote'), q1.number, 'Ana Pérez Rodríguez', 'ana.perez.rodriguez@correo-personal.example', tr(l, 'approvals.online'), tr(l, 'approvals.deposit', { x: eur(l, 363) }), tr(l, 'approvals.business'), 'empezamos el lunes', 'Gracias.»'],
      bill: [tr(l, 'dev.ag_t_invoice_quote'), q2.number, eur(l, 2420), tr(l, 'approvals.notAccepted'), tr(l, 'approvals.sendTo', { x: 'admin@transporteslopez.example' })],
      issue: [tr(l, 'dev.ag_t_issue_invoice'), 'Limpiezas del Sur SL', tr(l, 'approvals.sendTo', { x: 'pagos@limpiezas-del-sur.example' }), tr(l, 'approvals.unconfirmed'), tr(l, 'approvals.otherIban', { iban: '§' }).split('§')[0], '6789'],
      repeat: [tr(l, 'dev.ag_t_save_recurring_invoice'), tr(l, 'recurring.e3'), tr(l, 'approvals.nextOn', { x: '§' }).split('§')[0], tr(l, 'approvals.autoSend')],
      change: [change(l, 'approvals.fEvery', '1', '6'), change(l, 'approvals.fAuto', tr(l, 'common.no'), tr(l, 'common.yes')), tr(l, 'approvals.autoSend')],
      supplier: [tr(l, 'dev.ag_t_ask_supplier_invoice'), 'Recambios del Norte SA', 'facturas@recambiosdelnorte.example', tr(l, 'approvals.noSupplierEmail'), tr(l, 'approvals.insist')]
    });
    const VIEWS = [['es', 1280, 'light'], ['es', 360, 'dark'], ['en', 1280, 'dark'], ['fr', 360, 'light'], ['de', 360, 'light'], ['it', 768, 'dark'], ['pl', 360, 'light']];
    for (const [where, url] of [['Inicio', '/app/home'], ['Agentes', '/app/dev/agentes']]) {
      for (const [lang, width, theme] of VIEWS) {
        const p = await open(url, { lang, width, theme }), body = await text(p), r = await fits(p);
        const miss = Object.values(wanted(lang)).flat().filter(x => !body.includes(x));
        check(`A ${where} · ${lang} ${width}px ${theme}: las seis se leen enteras, caben y están traducidas`, !miss.length && r.over <= 0 && !r.raw, JSON.stringify({ miss, ...r }));
        await axe(p, `${where} ${lang} ${theme}`); await shot(p, `A-${where.toLowerCase()}-${lang}-${width}`); await p.context().close();
      }
    }
    const LOUD = { quote: 'approvals.business', bill: 'approvals.notAccepted', issue: 'approvals.unconfirmed', repeat: 'approvals.autoSend', change: 'approvals.autoSend', supplier: 'approvals.noSupplierEmail' };
    for (const k of KEYS) {
      for (const [lang, width, theme] of k === 'quote' || k === 'repeat' ? VIEWS : [['es', 360, 'light'], ['de', 360, 'dark'], ['pl', 768, 'light']]) {
        const p = await open(link(n[k]), { lang, width, theme, auth: false }), body = await text(p), r = await fits(p), miss = wanted(lang)[k].filter(x => !body.includes(x));
        check(`A enlace del email, ${NAMES[k]} · ${lang} ${width}px ${theme}: se ve todo sin iniciar sesión`, !miss.length && r.over <= 0 && !r.raw, JSON.stringify({ miss, ...r }));
        check(`A enlace del email, ${NAMES[k]} · ${lang}: lo importante destaca`, await p.locator('li').filter({ hasText: tr(lang, LOUD[k]) }).last().evaluate(e => getComputedStyle(e).fontWeight) === '600');
        await axe(p, `enlace ${NAMES[k]} ${lang} ${theme}`); await shot(p, `A-enlace-${NAMES[k]}-${lang}-${width}`); await p.context().close();
      }
    }
    // Los emails, tal como los ve el dueño (en móvil y en escritorio).
    for (const [i, k] of KEYS.entries()) for (const width of [360, 700]) {
      const p = await (await browser.newContext({ viewport: { width, height: 700 } })).newPage(); await p.setContent(mails[i].html, { waitUntil: 'domcontentloaded' });
      const over = await p.evaluate(() => Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, ...[...document.querySelectorAll('div')].map(e => e.scrollWidth - e.clientWidth)));
      const body = plain(clean(await p.innerText('body'))), miss = wanted('es')[k].filter(x => !body.includes(plain(x)));
      check(`A email de ${NAMES[k]} a ${width}px: cabe y lo dice todo`, over <= 0 && !miss.length, `${over}px ${miss}`); await shot(p, `A-email-${NAMES[k]}-${width}`); await p.context().close();
    }

    /* ── B: decidir ── */
    let p = await open(link(n.quote), { width: 360, auth: false }); let before = mails.length;
    await p.getByRole('button', { name: 'Aprobar' }).click(); await p.getByText('Aprobado y hecho').waitFor(); await shot(p, 'B-presupuesto-aprobado'); await p.context().close();
    const mail = mails.slice(before).find(m => m.to[0] === 'ana.perez.rodriguez@correo-personal.example'), url = /href="[^"]*?(\/(?:[a-z]{2}\/)?[a-z/]*presupuesto#[\w-]{43})/.exec(mail?.html || '')?.[1];
    check('B desde el enlace: el presupuesto sale a la clienta, con su enlace', !!url && !!P.getQuote(id, q1.quote_id).sent_at);
    p = await open(url, { width: 360, auth: false }); const client = clean(await p.innerText('body')); check('B la clienta abre el suyo y ve el precio y la señal', client.includes('1210,00') || client.includes('1.210,00'), client.slice(0, 300)); await shot(p, 'B-clienta'); await p.context().close();

    p = await open('/app/home');
    const row = (x) => p.locator('li').filter({ hasText: x }).filter({ has: p.getByRole('button', { name: 'Aprobar' }) }).last();
    before = mails.length; await row(q2.number).getByRole('button', { name: 'Aprobar' }).click(); await row(q2.number).waitFor({ state: 'detached' });
    const made = P.getQuote(id, q2.quote_id);
    check('B desde Inicio: el presupuesto queda facturado y la factura sale al cliente', made.status === 'invoiced' && D.getInvoice(id, made.invoice_id).total === 2420 && mails.slice(before).some(m => m.to[0] === 'admin@transporteslopez.example')); await p.context().close();

    mailFails = true; p = await open(link(n.supplier), { width: 360, auth: false });
    await p.getByRole('button', { name: 'Aprobar' }).click(); await p.getByText('Se enviará cuando tu agente lo pida otra vez').waitFor(); mailFails = false;
    check('B si el email al proveedor falla, dice qué ha pasado y qué toca', /el email no ha podido salir/.test(await text(p))); await axe(p, 'fallo al enviar'); await shot(p, 'B-email-falla'); await p.context().close();
    before = mails.length; const retry = await tool('ask_supplier_invoice', { bank_movement_id: mov.id, email: 'facturas@recambiosdelnorte.example', party: 'Recambios del Norte SA', insist: true });
    check('B el agente lo pide otra vez y sale, sin volver a preguntar', retry.data.sent === true && mails.slice(before).map(m => m.to[0]).join() === 'facturas@recambiosdelnorte.example', JSON.stringify(retry.data));

    mailFails = true; p = await open(link(n.issue), { width: 360, auth: false });
    await p.getByRole('button', { name: 'Aprobar' }).click(); await p.getByText('pero el email no ha salido').waitFor(); mailFails = false;
    check('B emitir y enviar: si el email falla, dice que la factura está emitida', /Factura .+ emitida/.test(await text(p)) && D.listInvoices(id).some(i => i.customer_name === 'Limpiezas del Sur SL' || i.customer?.name === 'Limpiezas del Sur SL')); await shot(p, 'B-emitida-sin-enviar'); await p.context().close();

    p = await open('/app/dev/agentes');
    await row('Cada 3 meses').getByRole('button', { name: 'Aprobar' }).click(); await p.getByText('Cada 3 meses').first().waitFor({ state: 'detached' }).catch(() => {});
    check('B desde Agentes: la factura se repite cada 3 meses, sin preguntar', P.listRecurring(id).some(r => r.every_months === 3 && r.auto && r.send));
    await row('Cada cuántos meses').getByRole('button', { name: 'Rechazar' }).click(); await row('Cada cuántos meses').waitFor({ state: 'detached' });
    check('B rechazar: la que ya se repetía sigue igual', P.getRecurring(id, old.id).every_months === 1 && !P.getRecurring(id, old.id).auto);
    await p.reload({ waitUntil: 'networkidle' }); const hist = await text(p), hr = await fits(p);
    check('B el historial del agente dice lo que ha hecho, con su nombre', ['Crear un presupuesto', 'Enviar un presupuesto al cliente', 'Facturar un presupuesto', 'Repetir una factura', 'Pedir una factura a un proveedor'].every(x => hist.includes(x)) && !hr.raw && hr.over <= 0, JSON.stringify(hr)); await axe(p, 'historial'); await shot(p, 'B-agentes-historial'); await p.context().close();
    for (const width of [360, 1280]) {
      p = await open('/app/finanzas/facturas', { width }); const seen = {}, main = await text(p); await p.context().close();
      for (const [name, k] of [['Presupuestos', 'presupuestos'], ['Se repiten', 'repetir']]) {
        p = await open(`/app/finanzas/facturas/${k}`, { width }); await p.getByText('Transportes López SL').first().waitFor(); seen[k] = await text(p); const r = await fits(p);
        check(`B Finanzas › ${name} a ${width}px: cabe y está traducido`, r.over <= 0 && !r.raw, JSON.stringify(r)); await axe(p, `${k} ${width}`); await shot(p, `B-${k}-${width}`); await p.context().close();
      }
      check(`B Finanzas a ${width}px: están la factura emitida, el presupuesto enviado, el facturado y la que se repite`, main.includes(D.getInvoice(id, made.invoice_id).number) && [q1.number, q2.number, 'Ana Pérez'].every(x => seen.presupuestos.includes(x)) && /cada 3 meses/i.test(seen.repetir), JSON.stringify(seen));
    }

    /* ── C: /api-docs ── */
    const TOOLS = ['list_quotes', 'get_quote', 'create_quote', 'send_quote', 'set_quote_status', 'invoice_quote', 'list_receivables', 'send_reminder', 'quarter_status', 'ask_supplier_invoice', 'list_recurring_invoices', 'save_recurring_invoice'];
    for (const [lang, width, theme] of [['es', 1280, 'light'], ['en', 360, 'dark'], ['fr', 360, 'light'], ['de', 360, 'dark'], ['it', 768, 'dark'], ['pl', 360, 'light']]) {
      p = await open(lang === 'en' ? '/en/api-docs' : '/api-docs', { lang, width, theme });
      const body = await text(p), r = await fits(p, true), miss = [...TOOLS.flatMap(x => [x, tr(lang, `apiDocs.tool_${x}`)]), '/quotes/{id}/send', '/receivables/{id}/remind', '/quarter/ask-supplier', '/recurring/{id}', ...['ep_quotes', 'ep_quote_pdf', 'ep_recurring', 'ep_recurring_change'].map(x => tr(lang, `apiDocs.${x}`))].filter(x => !body.includes(x));
      check(`C /api-docs · ${lang} ${width}px ${theme}: las 12 herramientas y sus rutas`, !miss.length && r.over <= 0 && !r.raw, JSON.stringify({ miss, ...r }));
      await axe(p, `api-docs ${lang}`); await shot(p, `C-api-docs-${lang}-${width}`); await p.context().close();
    }
    check('sin errores en la consola', !errors.length, errors.slice(0, 4).join(' | '));
    if (AXE) check(`accesibilidad: sin fallos graves en ${views} vistas`, !a11y.length, a11y.slice(0, 8).join('\n   '));
  } catch (e) { check('la prueba llega al final', false, e.stack); }
  await browser.close(); demo.close();
  console.log = log; console.log(`${bad ? '❌' : '✅'} ${ok} OK, ${bad} FAIL`);
  process.exit(bad ? 1 : 0);
})();
