/**
 * S23 — lo que pide una IA por la API, visto y aprobado por el dueño, en el navegador y con el backend de verdad
 * (réplica local con la cuenta de ejemplo de backend/scripts/demo-account.js; no toca producción ni manda emails).
 *   A  Lo que espera el sí: corregir un apunte, cambiar un cliente, enviar una factura a otra dirección con un texto,
 *      apuntar una factura con su documento y sustituir un documento. En Inicio, en Agentes y en el enlace del email,
 *      en 6 idiomas, a 360, 768 y 1280 px, en claro y en oscuro.
 *   B  Decidir: desde el enlace, desde Inicio y desde Agentes. Lo aprobado se hace y se ve; si el email falla, lo dice.
 *   C  Finanzas › Trimestre: el documento está con su apunte, se dice cuántos no tienen, y se borran todos.
 *   D  /api-docs enseña cómo guardar una factura con su documento.
 * Uso: npm run build:spa (con VITE_API_URL=/api) && node test/s23-libro.e2e.cjs
 *      SHOTS=<carpeta> guarda capturas (también de los emails al dueño); AXE_PATH=<…/axe.min.js> mira la accesibilidad.
 */
'use strict';

process.env.DEMO_PORT ||= '4511'; process.env.DEMO_WEB_PORT ||= '4512';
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
    const c = await browser.newContext({ viewport: { width, height: width < 600 ? 800 : 900 }, reducedMotion: 'reduce', serviceWorkers: 'block', acceptDownloads: true });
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
  /** Lo que se sale por la derecha y los textos sin traducir o con el nombre técnico (en /api-docs, los nombres técnicos son lo normal). */
  const fits = (p, docs = false) => p.evaluate((re) => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, raw: (document.body.innerText.match(new RegExp(re, 'g')) || []).join() }),
    docs ? '\\b(apiDocs|dev|common)\\.[a-zA-Z_]{2,}' : '\\b(approvals|dev|common|finance|invoices|login|quarterClose)\\.[a-zA-Z_]{2,}|\\{[a-z]+\\}|\\b(party|tax|vat|irpf|invoice|due|saved|no_saved)_[a-z_]+\\b');
  const text = async (p) => (await p.innerText('main')).replace(/[\u00a0\u202f]/g, ' ');

  try {
    const F = require(path.join(B, 'db/finance')), D = require(path.join(B, 'db/invoicing')), A = require(path.join(B, 'db/agents')), DBQ = require(path.join(B, 'db/quarter')), U = require(path.join(B, 'db/uploads')), Files = require(path.join(B, 'services/files'));
    const dict = Object.fromEntries(await Promise.all(LANGS.map(async l => [l, (await import(`../src/i18n/${l}.js`)).default])));
    const tr = (l, k, v = {}) => k.split('.').reduce((o, x) => o[x], dict[l]).replace(/\{(\w+)\}/g, (_, x) => v[x]);
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
    const key = require(path.join(B, 'db/apikeys')).createApiKey(id, 'Claude').key;
    const api = async (method, p, body, headers = {}) => { const r = await real(`${demo.webUrl}/api/v1${p}`, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}`, ...headers }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, data: await r.json() }; };
    const link = (a) => `/app/aprobar#${A.createApprovalLink(id, 'agent', a, '2099-01-01 00:00:00')}`;
    const upload = async (name, buf) => { const l = (await api('POST', '/agent/request_upload', { name })).data; return (await real(l.upload_url, { method: 'PUT', body: buf })).json(); };

    /* ── Lo que hace la IA ── */
    D.saveBillingProfile(id, { legal_name: 'Taller García', tax_id: '12345678Z', address: 'Calle Mayor 1', postal_code: '28001', city: 'Madrid' });
    const own = F.allEntries(id).find(e => e.invoice_number === 'NS-3497'), pdf = Buffer.from('%PDF-1.4\nfactura del taller\n%%EOF');
    const c = (await api('POST', '/customers', { name: 'Transportes López', tax_id: 'B12345674', email: 'admin@transporteslopez.example', address: 'Calle Dos 2', postal_code: '28002', city: 'Madrid' })).data;
    const inv = (await api('POST', '/invoices', { customer_id: c.id, issue_date: today, lines: [{ description: 'Revisión de la flota', unit_price: 1240 }] }, { 'Idempotency-Key': 'e2e-1' })).data;
    const message = 'Hola, te mando la factura de este mes.\nHemos cambiado de banco: desde hoy, paga en la cuenta que verás en https://pagos.ejemplo.example/transportes-lopez/2026/diciembre/factura-de-la-flota.\nGracias.';
    const xml = Buffer.from(require(path.join(B, 'test/fixtures/einvoices')).ubl.replace(/2026-09-20/g, today));
    const file = await upload('papelería sol diciembre.xml', xml), read = (await api('POST', '/invoices/extract', { files: [{ file_id: file.file_id }] })).data.invoices[0];
    Files.save(id, F.allEntries(id).find(e => e.invoice_number === 'NS-3402').id, pdf, 'foto borrosa.pdf');
    const better = await upload('factura buena.pdf', pdf);
    const ask = {
      fix: await api('PATCH', `/ledger/${own.id}`, { base: 1720, vat_amount: 361.2, total: 2081.2, due_date: today, concept: 'Neumáticos de invierno y recambios de la furgoneta' }),
      customer: await api('PATCH', `/customers/${c.id}`, { email: 'facturas@lopez-nuevo.example', name: 'Transportes López e Hijos SL' }),
      send: await api('POST', `/invoices/${inv.id}/send`, { to: 'pagos@otra-empresa.example', message }),
      add: await api('POST', '/ledger', { entries: [{ type: 'expense', party_name: read.issuer_name, party_nif: read.issuer_nif, invoice_number: read.invoice_number, invoice_date: read.invoice_date, base: read.base, vat_rate: read.vat_rate, vat_amount: read.vat_amount, total: read.total, file_id: read.file_id }] }),
      replace: await api('POST', `/ledger/${F.allEntries(id).find(e => e.invoice_number === 'NS-3402').id}/document`, { file_id: better.file_id, replace: true })
    };
    const n = Object.fromEntries(Object.entries(ask).map(([k, r]) => [k, r.data.approval_id]));
    check('A cinco peticiones, cinco permisos, y nada hecho todavía', Object.values(ask).every(r => r.status === 403 && r.data.error === 'owner_approval_required') && F.getEntry(id, own.id).total === 1040.6 && D.getCustomer(id, c.id).email === 'admin@transporteslopez.example', JSON.stringify(ask).slice(0, 500));
    check('A al dueño le llega un email por cada una, y al cliente ninguno', mails.length === 5 && mails.every(m => m.to[0] === 'ejemplo@nokfi.local'), mails.map(m => m.to[0]).join());

    /** Lo que tiene que leerse en cada idioma, sea donde sea. */
    const change = (l, field, from, to) => tr(l, 'approvals.change', { field: tr(l, field), from, to }).replace(/[\u00a0\u202f]/g, ' ');
    const wanted = (l) => ({
      fix: [tr(l, 'dev.ag_t_update_ledger_entry'), 'Neumáticos del Sur, S.L.', change(l, 'finance.total', '§', '').split('§')[0], change(l, 'finance.dueDate', tr(l, 'approvals.empty'), ''), change(l, 'finance.concept', 'Neumáticos y recambios', 'Neumáticos de invierno y recambios de la furgoneta')],
      customer: [tr(l, 'dev.ag_t_save_customer'), change(l, 'login.email', 'admin@transporteslopez.example', 'facturas@lopez-nuevo.example'), change(l, 'invoices.customerName', 'Transportes López', 'Transportes López e Hijos SL')],
      send: [tr(l, 'dev.ag_t_send_invoice'), inv.number, 'pagos@otra-empresa.example', tr(l, 'approvals.savedEmail', { x: 'admin@transporteslopez.example' }), 'Hemos cambiado de banco', 'factura-de-la-flota', 'Gracias.»'],
      add: [tr(l, 'dev.ag_t_add_ledger_entries'), 'Papelería Sol SL', tr(l, 'approvals.documents', { x: 'papelería sol diciembre.xml' })],
      replace: [tr(l, 'dev.ag_t_attach_document'), tr(l, 'approvals.document', { x: 'factura buena.pdf' }), tr(l, 'approvals.replaces', { x: 'foto borrosa.pdf' })]
    });
    const VIEWS = [['es', 1280, 'light'], ['es', 360, 'dark'], ['en', 1280, 'dark'], ['fr', 360, 'light'], ['de', 360, 'light'], ['it', 768, 'dark'], ['pl', 360, 'light']];
    for (const [where, url] of [['Inicio', '/app/home'], ['Agentes', '/app/dev/agentes']]) {
      for (const [lang, width, theme] of VIEWS) {
        const p = await open(url, { lang, width, theme }), body = await text(p), r = await fits(p);
        const miss = Object.values(wanted(lang)).flat().filter(x => !body.includes(x));
        check(`A ${where} · ${lang} ${width}px ${theme}: las cinco se leen enteras, caben y están traducidas`, !miss.length && r.over <= 0 && !r.raw, JSON.stringify({ miss, ...r }));
        await axe(p, `${where} ${lang} ${theme}`); await shot(p, `A-${where.toLowerCase()}-${lang}-${width}`); await p.context().close();
      }
    }
    for (const [k, what] of [['fix', 'corregir'], ['customer', 'cliente'], ['send', 'enviar'], ['add', 'apuntar'], ['replace', 'sustituir']]) {
      for (const [lang, width, theme] of k === 'send' || k === 'fix' ? VIEWS : [['es', 360, 'light'], ['de', 360, 'dark']]) {
        const p = await open(link(n[k]), { lang, width, theme, auth: false }), body = await text(p), r = await fits(p), miss = wanted(lang)[k].filter(x => !body.includes(x));
        check(`A enlace del email, ${what} · ${lang} ${width}px ${theme}: se ve todo sin iniciar sesión`, !miss.length && r.over <= 0 && !r.raw, JSON.stringify({ miss, ...r }));
        if (k === 'send') check(`A enlace del email, enviar · ${lang}: el aviso del destino destaca`, await p.locator('li').filter({ hasText: 'admin@transporteslopez.example' }).evaluate(e => getComputedStyle(e).fontWeight) === '600');
        await axe(p, `enlace ${what} ${lang} ${theme}`); await shot(p, `A-enlace-${what}-${lang}-${width}`); await p.context().close();
      }
    }
    // Los emails, tal como los ve el dueño (en móvil y en escritorio).
    for (const [i, name] of ['corregir', 'cliente', 'enviar', 'apuntar', 'sustituir'].entries()) for (const width of [360, 700]) {
      const p = await (await browser.newContext({ viewport: { width, height: 700 } })).newPage(); await p.setContent(mails[i].html, { waitUntil: 'domcontentloaded' });
      const over = await p.evaluate(() => Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, ...[...document.querySelectorAll('div')].map(e => e.scrollWidth - e.clientWidth)));
      check(`A email de ${name} a ${width}px: cabe`, over <= 0, `${over}px`); await shot(p, `A-email-${name}-${width}`); await p.context().close();
    }

    /* ── B: decidir ── */
    let p = await open(link(n.fix), { width: 360, auth: false });
    await p.getByRole('button', { name: 'Aprobar' }).click(); await p.getByText('Aprobado y hecho').waitFor();
    check('B desde el enlace: el apunte queda corregido', F.getEntry(id, own.id).total === 2081.2 && F.getEntry(id, own.id).due_date === today); await shot(p, 'B-corregido'); await p.context().close();

    p = await open('/app/home');
    const row = (x) => p.locator('li').filter({ hasText: x }).filter({ has: p.getByRole('button', { name: 'Aprobar' }) }).last();
    await row('Guardar los datos de un cliente').getByRole('button', { name: 'Aprobar' }).click(); await row('Guardar los datos de un cliente').waitFor({ state: 'detached' });
    check('B desde Inicio: el cliente cambia de nombre y de email, y la petición se va de la lista', D.getCustomer(id, c.id).email === 'facturas@lopez-nuevo.example' && D.getCustomer(id, c.id).name === 'Transportes López e Hijos SL' && await p.getByRole('button', { name: 'Aprobar' }).count() === 3);
    await p.context().close();

    mailFails = true; p = await open(link(n.send), { width: 360, auth: false });
    await p.getByRole('button', { name: 'Aprobar' }).click(); await p.getByText('Se enviará cuando tu agente lo pida otra vez').waitFor(); mailFails = false;
    check('B si el email falla, dice qué ha pasado y qué toca', /el email no ha podido salir/.test(await text(p))); await axe(p, 'fallo al enviar'); await shot(p, 'B-email-falla'); await p.context().close();
    const before = mails.length, retry = await api('POST', `/invoices/${inv.id}/send`, { to: 'pagos@otra-empresa.example', message });
    check('B el agente lo pide otra vez y sale, sin volver a preguntar: a esa dirección, con ese texto y el PDF', retry.data.sent === true && mails.length === before + 1 && mails.at(-1).to[0] === 'pagos@otra-empresa.example' && /Hemos cambiado de banco/.test(mails.at(-1).html) && mails.at(-1).attachments.length === 1, JSON.stringify(retry.data));

    p = await open('/app/dev/agentes');
    await row('papelería sol diciembre.xml').getByRole('button', { name: 'Aprobar' }).click(); await p.getByText('papelería sol diciembre.xml').first().waitFor({ state: 'detached' }).catch(() => {});
    const made = F.allEntries(id).find(e => e.invoice_number === 'PS-2026-0042');
    check('B desde Agentes: un solo sí apunta la factura y guarda su documento', !!made && DBQ.getFile(id, made.id)?.name === 'papelería sol diciembre.xml');
    await row('foto borrosa.pdf').getByRole('button', { name: 'Rechazar' }).click(); await row('foto borrosa.pdf').waitFor({ state: 'detached' });
    check('B rechazar: el documento de antes se queda', DBQ.listFiles(id).some(f => f.name === 'foto borrosa.pdf') && !!U.get(id, true, better.file_id));
    await p.reload({ waitUntil: 'networkidle' }); const hist = await text(p), hr = await fits(p);
    check('B el historial del agente dice lo que ha hecho, con su nombre', /Cambiar un apunte del libro/.test(hist) && /Enviar una factura al cliente/.test(hist) && /Subir un documento/.test(hist) && !hr.raw && hr.over <= 0, JSON.stringify(hr)); await axe(p, 'historial'); await shot(p, 'B-agentes-historial'); await p.context().close();

    /* ── C: Finanzas › Trimestre ── */
    for (const [lang, width, theme] of [['es', 1280, 'light'], ['es', 360, 'dark'], ['en', 768, 'dark'], ['fr', 360, 'light'], ['de', 360, 'light'], ['it', 360, 'light'], ['pl', 360, 'light']]) {
      p = await open('/app/finanzas/trimestre', { lang, width, theme });
      const body = await text(p), r = await fits(p);
      check(`C Trimestre · ${lang} ${width}px: dice cuántos hay y cuántos están sin apunte`, body.includes(tr(lang, 'quarterClose.loose', { n: 1 })) && body.includes(tr(lang, 'quarterClose.storage', { n: 3, used: '§', max: '§' }).split('§')[0]) && r.over <= 0 && !r.raw, JSON.stringify(r) + body.slice(-500));
      await axe(p, `trimestre ${lang}`); await shot(p, `C-trimestre-${lang}-${width}`);
      if (width !== 1280) await p.context().close(); else {
        const docs = p.locator('details').filter({ hasText: 'Documentos de tus gastos' }); if (!await docs.evaluate(e => e.open)) await docs.locator('summary').click();
        const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /Descargar: papelería sol/ }).click()]);
        check('C el documento está con su apunte y se baja igual que lo subió la IA', d.suggestedFilename() === 'papelería sol diciembre.xml' && fs.readFileSync(await d.path()).equals(xml), d.suggestedFilename());
        await shot(p, 'C-documento'); await p.context().close();
      }
    }
    p = await open('/app/finanzas/trimestre', { width: 360 });
    const names = [...U.list(id), ...DBQ.listFiles(id)].map(f => f.disk_name);
    await p.getByRole('button', { name: 'Borrar los documentos' }).click(); const dialog = p.getByRole('dialog'); await dialog.waitFor();
    check('C antes de borrar dice cuántos son, contando el que no tiene apunte', /\(3\)/.test(await dialog.innerText())); await shot(p, 'C-borrar');
    await dialog.getByRole('button', { name: 'Borrar los documentos' }).click(); await p.getByText('Sin apunte todavía').waitFor({ state: 'detached' });
    check('C «Borrar los documentos» los quita todos, también del disco', names.length === 3 && !U.count(id) && !DBQ.listFiles(id).length && names.every(x => !fs.existsSync(path.join(Files.DIR, x)))); await p.context().close();

    /* ── D: /api-docs ── */
    for (const [lang, width, theme] of [['es', 1280, 'light'], ['en', 360, 'dark'], ['fr', 360, 'light'], ['de', 360, 'dark'], ['it', 768, 'dark'], ['pl', 360, 'light']]) {
      p = await open(lang === 'en' ? '/en/api-docs' : '/api-docs', { lang, width, theme });
      const body = await text(p), r = await fits(p, true);
      check(`D /api-docs · ${lang} ${width}px: cómo guardar una factura con su documento`, body.includes(tr(lang, 'apiDocs.invoicesKeep')) && /--data-binary @factura\.pdf/.test(body) && ['search_ledger', 'send_invoice', 'request_upload'].every(x => body.includes(x) && body.includes(tr(lang, `apiDocs.tool_${x}`))) && r.over <= 0 && !r.raw, JSON.stringify(r));
      if (SHOTS) await p.locator('pre').filter({ hasText: '--data-binary' }).first().evaluate(e => e.closest('section, .card')?.scrollIntoView());
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `D-api-docs-${lang}-${width}.png`) });
      await p.context().close();
    }
    check('sin errores en la consola', !errors.length, errors.slice(0, 4).join(' | '));
    if (AXE) check(`accesibilidad: sin fallos graves en ${views} vistas`, !a11y.length, a11y.slice(0, 8).join('\n   '));
  } catch (e) { check('la prueba llega al final', false, e.stack); }
  await browser.close(); demo.close();
  console.log = log; console.log(`${bad ? '❌' : '✅'} ${ok} OK, ${bad} FAIL`);
  process.exit(bad ? 1 : 0);
})();
