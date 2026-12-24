/**
 * S22 — modo vacaciones en el navegador y con el backend de verdad (réplica local de backend/scripts/demo-account.js;
 * no toca producción ni envía emails). El dueño lo prepara, su persona de confianza acepta sin cuenta, decide desde
 * el móvil, y el dueño vuelve antes de tiempo. En cada pantalla: 6 idiomas, 360/768/1280 px, claro y oscuro.
 * Uso: npm run build:spa (con VITE_API_URL=/api) && node test/s22-vacaciones.e2e.cjs
 *      SHOTS=<carpeta> guarda capturas; AXE_PATH=<…/axe.min.js> mira la accesibilidad.
 */
'use strict';

process.env.DEMO_PORT ||= '4441'; process.env.DEMO_WEB_PORT ||= '4442';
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
  const mails = [], realFetch = global.fetch; let mailDown = null;
  global.fetch = async (u, o) => { if (!/api\.resend\.com/.test(String(u))) return realFetch(u, o); const m = JSON.parse(o.body); if (mailDown === m.to[0]) return { ok: false, status: 500, text: async () => 'x' }; mails.push(m); return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; };
  const demo = await prepareDemo();
  console.log = (...a) => { if (/^(✅|❌)/.test(String(a[0]))) log(...a); };
  const browser = await chromium.launch({ executablePath: CHROME });
  const errors = [], a11y = []; let views = 0;
  const PAGE = `${demo.webUrl}/app/automatizaciones/vacaciones`;

  async function open(url, { lang = 'es', width = 1280, theme = 'light', owner = true } = {}) {
    const c = await browser.newContext({ viewport: { width, height: width < 600 ? 800 : 900 }, reducedMotion: 'reduce', serviceWorkers: 'block', timezoneId: 'Europe/Madrid' });
    await c.addInitScript(([tok, l, th]) => { try { if (tok) sessionStorage.setItem('nokfi_session_token', tok); localStorage.setItem('nokfi_lang', l); localStorage.setItem('nokfi_theme', th); localStorage.setItem('nokfi.news.2026-10-invoicing', '1'); } catch { /* nada */ } }, [owner ? demo.token : '', lang, theme]);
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
  const everywhere = (name, url, act, owner = true) => Promise.all([['es', 360, 'dark'], ['en', 1280, 'dark'], ['fr', 360, 'light'], ['de', 360, 'light'], ['it', 768, 'light'], ['pl', 360, 'dark']].map(async ([lang, width, theme]) => {
    const p = await open(url, { lang, width, theme, owner });
    if (act) await act(p);
    const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      cut: [...document.querySelectorAll('main .btn, main label, main h2, main h3, main .tabular')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => e.innerText).join(' | '),
      raw: (document.body.innerText.match(/\b(away|approvals|finance|auto|dev|common)\.[a-zA-Z_]{2,}|\{[a-z]+\}|undefined|NaN|Invalid Date/g) || []).join(), lang: document.documentElement.lang }));
    check(`${name} · ${lang} ${width}px ${theme}: cabe y está traducido`, r.over <= 0 && !r.raw && !r.cut && r.lang === lang, JSON.stringify(r));
    await shot(p, `${name}-${lang}-${width}`);
    await p.context().close();
  }));

  try {
    const req = (m) => require(path.join(B, m)), F = req('db/finance'), Away = req('services/away'), Auto = req('services/automations'), AutoDB = req('db/automations'), { getDB, getLicenseById } = req('db/database'), { todayMadrid, addDays } = req('services/invoicing/model');
    const id = demo.licId, license = getLicenseById(id), today = todayMadrid(), ago = (n) => addDays(today, -n), ANA = 'ana@amiga.es';
    const claim = (total, n, party) => F.normalizeEntry({ type: 'income', party_name: party, party_email: `${n.toLowerCase()}@cliente.es`, invoice_number: n, invoice_date: ago(45), due_date: ago(15), base: total, vat_rate: 0, vat_amount: 0, total }).entry;
    const clean = () => { for (const t of ['away_periods', 'automation_runs', 'automations', 'reminders_sent', 'approval_links']) getDB().prepare(`DELETE FROM ${t} WHERE license_id = ?`).run(id); getDB().prepare('DELETE FROM ledger_entries WHERE license_id = ?').run(id); mails.length = 0; };
    const pass = () => { getDB().prepare('UPDATE away_periods SET created_at = ? WHERE license_id = ?').run(`${ago(1)} 00:00:00`, id); return Auto.runOne(license, AutoDB.get(id, 'collect'), new Date(`${today}T10:00:00Z`)); };
    const to = (x) => mails.filter(m => m.to[0] === x), linkOf = (m) => m.html.match(/\/app\/(?:aprobar|ausencia)#[A-Za-z0-9_-]+/)[0], flat = (x) => x.replace(/[\u00a0\u202f]/g, ' ');
    const main = async (p) => flat(await p.locator('main').first().innerText());
    clean();
    getDB().prepare("UPDATE company_profiles SET company_name = 'Taller García', cash_balance = 900, cash_balance_date = ? WHERE license_id = ?").run(ago(2), id);
    F.insertEntries(id, [claim(200, 'S1', 'Bar Sol'), claim(2000, 'M1', 'Hotel Mar'), claim(120.5, 'P1', 'Peluquería Pilar'),
      F.normalizeEntry({ type: 'expense', party_name: 'Luz SA', invoice_number: 'L1', invoice_date: ago(20), due_date: addDays(today, 6), base: 700, vat_rate: 0, vat_amount: 0, total: 700, paid: false }).entry]);

    /* ── Prepararlo ── */
    let p = await open(`${demo.webUrl}/app/automatizaciones`);
    check('Automatizaciones: la tarjeta va la primera y lleva a la página', /¿Te vas unos días\?\s*Deja el negocio en marcha\./.test(await main(p))); await shot(p, 'tarjeta');
    await p.getByRole('link', { name: 'Modo vacaciones' }).click(); await p.locator('#aw-starts_on').waitFor(); await p.locator('[data-check]').first().waitFor();
    const b = (name) => p.getByRole('button', { name, exact: true }), group = (name) => p.getByRole('radiogroup', { name }), alert = () => p.getByRole('alert');
    let txt = await main(p);
    check('nace apagado: nada elegido y dice qué falta antes de irte', !(await p.locator('main input[type=checkbox]').isChecked()) && /Todo apagado: Nokfi no habría hecho nada\./.test(txt) && /Vence 1 pago de 700 €\. Nokfi no paga por ti: prográmalo en el banco\./.test(txt) && /3 facturas sin cobrar, por 2320,50 €|3 facturas sin cobrar, por 2\.320,50 €/.test(txt), txt);
    await everywhere('vacio', PAGE, async (q) => { await q.locator('[data-check]').first().waitFor(); });
    await p.locator('#aw-starts_on').fill(today); await p.locator('#aw-ends_on').fill(addDays(today, 60)); await b('Dejarlo listo').click(); await alert().waitFor();
    check('61 días no: lo dice y lleva al campo', /60 días/.test(await alert().innerText()) && await p.evaluate(() => document.activeElement.id) === 'aw-ends_on');
    await p.locator('#aw-ends_on').fill(addDays(today, 13)); check('dice cuántos días son', /14 días/.test(await main(p)));
    await p.locator('main input[type=checkbox]').focus(); await p.keyboard.press('Space'); await p.locator('[id="aw-delegate.name"]').waitFor();
    await b('Dejarlo listo').click(); await alert().waitFor(); check('sin su nombre no se guarda', /Escribe su nombre/.test(await alert().innerText()) && mails.length === 0);
    await p.locator('[id="aw-delegate.name"]').fill('Ana'); await p.locator('[id="aw-delegate.email"]').fill('ana'); await b('Dejarlo listo').click(); check('un email mal escrito se dice', /Escribe su email/.test(await alert().innerText()));
    await p.locator('[id="aw-delegate.email"]').fill(license.email); await p.locator('#aw-owner_name').fill('Mario'); await b('Dejarlo listo').click(); await alert().waitFor(); check('el email del dueño no vale', /No puede ser el tuyo/.test(await alert().innerText()));
    await p.locator('[id="aw-delegate.email"]').fill(ANA); await p.locator('[id="aw-delegate.cap"]').fill('0'); await b('Dejarlo listo').click(); check('un tope de 0 no vale', /mayor que 0/.test(await alert().innerText()));
    await p.locator('[id="aw-delegate.cap"]').fill('300'); check('dice hasta dónde puede decidir', /Solo podrá decidir sobre cobros, facturas y apuntes de hasta 300 €\. Lo demás te espera\./.test(await main(p)));
    await group('Reclamar cobros').getByRole('radio', { name: 'Sola' }).click(); await p.locator('#aw-collect').fill('150'); await p.getByText(/Sin preguntar: /).waitFor();
    txt = await main(p); check('el ensayo reparte: sola, Ana y tú', /Reclamar cobros · 3 · 2\.320,50 €\s*Sin preguntar: 1\.\s*Decide Ana: 1\.\s*Te esperan a ti: 1\./.test(txt) && !/sin cobrar/.test(txt), txt); await shot(p, 'relleno');
    await group('Reclamar cobros').getByRole('radio', { name: 'Pregunta' }).click(); await p.getByText('Decide Ana: 2.').waitFor();
    await p.route('**/api/away', r => r.abort('connectionclosed')); await b('Dejarlo listo').click(); await alert().waitFor();
    check('sin conexión: el error sale y no se pierde lo escrito', await p.locator('[id="aw-delegate.email"]').inputValue() === ANA); await p.unroute('**/api/away');
    mailDown = ANA; await b('Dejarlo listo').click(); await p.getByText('Día 1 de 14').waitFor(); txt = await main(p);
    check('si su email no sale, lo dice', /Ana todavía no ha aceptado\. Hasta entonces, todo te llega a ti\. Su email no ha salido/.test(txt) && to(ANA).length === 0, txt); mailDown = null;
    await b('Volver a enviar').click(); await p.getByText('Enviado otra vez').waitFor(); check('volver a enviar', to(ANA).length === 1 && flat(to(ANA)[0].html).includes('hasta 300 €')); await shot(p, 'pendiente');
    check('las automatizaciones ya están como para esos días', AutoDB.get(id, 'collect').enabled && AutoDB.get(id, 'collect').mode === 'ask');

    /* ── Ana acepta, sin cuenta ── */
    const ask = `${demo.webUrl}${linkOf(to(ANA)[0])}`;
    await everywhere('aceptar', ask, async (q) => { await q.locator('main button').first().waitFor(); }, false);
    const ana = await open(ask, { owner: false, width: 360 });
    check('Ana ve quién, cuándo y hasta cuánto, y nada más', /Mario te pide que decidas en su nombre\s*Del .* al .*\s*Te llegará un email por cada cobro, factura o apunte de hasta 300 €/.test(await main(ana)) && !/Taller|2\.000|900/.test(await main(ana)) && await ana.evaluate(() => document.querySelector('meta[name=robots]')?.content.includes('noindex')), await main(ana));
    await ana.getByRole('button', { name: 'Acepto' }).click(); await ana.getByText('Gracias, Ana').waitFor(); check('acepta con un toque', true); await everywhere('aceptado', ask, async (q) => { await q.locator('main button').first().waitFor(); }, false);
    const wrong = await open(`${demo.webUrl}/app/ausencia#${'x'.repeat(43)}`, { owner: false, width: 360 }); await wrong.getByText('Este enlace ya no sirve').waitFor(); check('un enlace malo se explica', true); await shot(wrong, 'enlace-malo'); await wrong.context().close();

    /* ── Decide desde el móvil ── */
    mails.length = 0; await pass();
    check('le llegan las dos que puede decidir; la de 2.000 € no va a nadie', to(ANA).length === 2 && to(license.email).length === 0 && !mails.some(m => m.html.includes('2.000')));
    const mail = (n) => to(ANA).find(m => m.html.includes(n)), one = `${demo.webUrl}${linkOf(mail('S1'))}`;
    await everywhere('decidir', one, async (q) => { await q.locator('main button').first().waitFor(); }, false);
    const phone = await open(one, { owner: false, width: 360, theme: 'dark' }); txt = await main(phone);
    check('ve en nombre de quién decide, qué y cuánto', /Mario te pide que decidas\s*Decides en nombre de Mario hasta el/.test(txt) && /Reclamar un cobro por email\s*200,00 €/.test(txt) && /Bar Sol/.test(txt), txt);
    await phone.getByRole('button', { name: 'Aprobar' }).click(); await phone.getByText('Ya puedes cerrar esta página.').waitFor();
    check('aprueba y la reclamación sale al cliente', to('s1@cliente.es').length === 1 && !/Abrir Nokfi/.test(await main(phone))); await shot(phone, 'decidido');
    mailDown = 'p1@cliente.es'; await phone.goto('about:blank'); await phone.goto(`${demo.webUrl}${linkOf(mail('P1'))}`); await phone.getByRole('button', { name: 'Aprobar' }).click(); await phone.getByText('No se ha podido hacer. Mario lo verá al volver.').waitFor(); check('si no se puede hacer, lo dice sin mandarle a arreglarlo', true); mailDown = null; await shot(phone, 'no-se-pudo');

    /* ── El dueño, en marcha, y vuelve antes ── */
    await p.goto('about:blank'); await p.goto(PAGE, { waitUntil: 'networkidle' }); txt = await main(p);
    check('en marcha: qué ha pasado, qué decidió Ana y qué te espera', /Día 1 de 14/.test(txt) && /Ana ha aceptado: decide por ti hasta 300 €/.test(txt) && /2 cosas te esperan en Inicio/.test(txt) && /Lo que decidió Ana/.test(txt) && /Aprobada, no se pudo hacer/.test(txt), txt);
    await everywhere('en-marcha', PAGE);
    await b('Ya he vuelto').click(); const dlg = p.getByRole('dialog'); await shot(p, 'volver'); await p.keyboard.press('Escape'); await dlg.waitFor({ state: 'detached' }); check('Escape no termina nada', AutoDB.get(id, 'collect').enabled);
    mails.length = 0; await b('Ya he vuelto').click(); await dlg.getByRole('button', { name: 'Ya he vuelto' }).click(); await p.getByText(/Tu última ausencia/).waitFor();
    check('al volver, todo como antes y un resumen', !AutoDB.get(id, 'collect').enabled && to(license.email).length === 1 && /^Lo que ha pasado/.test(to(license.email)[0].subject) && await p.locator('#aw-starts_on').count() === 1);
    await everywhere('terminado', PAGE, async (q) => { await q.locator('[data-check]').first().waitFor(); });
    await phone.goto('about:blank'); await phone.goto(one, { waitUntil: 'networkidle' }); await ana.reload({ waitUntil: 'networkidle' });
    check('los enlaces de Ana ya no valen', !(await phone.getByRole('button', { name: 'Aprobar' }).count()) && /Este enlace ya no sirve/.test(await main(ana)));
    check('y como no tiene cuenta, no se le manda a entrar en Nokfi', /se ha anulado[^.]*\. Si la cuenta es tuya, entra en Nokfi/.test(await main(phone)), await main(phone));

    /* ── Preparado para más adelante: cambiar, decir que no, cancelar ── */
    mails.length = 0; await p.reload({ waitUntil: 'networkidle' }); await p.locator('#aw-starts_on').fill(addDays(today, 5)); await p.locator('#aw-ends_on').fill(addDays(today, 9)); await p.locator('main input[type=checkbox]').check();
    await p.locator('[id="aw-delegate.name"]').fill('Eva'); await p.locator('[id="aw-delegate.email"]').fill('eva@amiga.es'); await p.locator('#aw-owner_name').fill('Mario'); await b('Dejarlo listo').click(); await p.getByText('Todo preparado').waitFor();
    const eva = await open(`${demo.webUrl}${linkOf(to('eva@amiga.es')[0])}`, { owner: false, width: 360 }); await eva.getByRole('button', { name: 'No puedo' }).click(); await eva.getByText('De acuerdo').waitFor(); await shot(eva, 'no-puede');
    check('quien no puede lo dice y el dueño se entera', to(license.email).some(m => m.subject === 'Eva no puede decidir por ti'));
    await p.reload({ waitUntil: 'networkidle' }); check('la página lo enseña', /Eva ha dicho que no puede\. Todo te llega a ti\./.test(await main(p))); await everywhere('preparado', PAGE);
    await b('Cambiar').click(); await p.locator('main input[type=checkbox]').uncheck(); await b('Guardar').click(); await p.getByText('Todo preparado').waitFor(); check('se puede cambiar antes de empezar', !/Eva/.test(await main(p)));
    await b('Cancelar').click(); await dlg.getByRole('button', { name: 'Sí, cancelar' }).click(); await p.locator('#aw-starts_on').waitFor(); check('cancelar lo borra', getDB().prepare("SELECT COUNT(*) c FROM away_periods WHERE license_id = ? AND status IN ('planned','active')").get(id).c === 0);
    await p.route('**/api/away', r => r.abort('connectionclosed')); await p.goto('about:blank'); await p.goto(PAGE, { waitUntil: 'networkidle' }); await b('Reintentar').waitFor(); await p.unroute('**/api/away'); await b('Reintentar').click(); await p.locator('#aw-starts_on').waitFor(); check('si no carga, ofrece reintentar y se recupera', true);
    for (const q of [p, ana, phone, eva]) await q.context().close();
  } catch (e) { check('la prueba terminó', false, e.stack.slice(0, 900)); }
  check('sin errores de consola', errors.length === 0, errors.join('\n'));
  if (AXE) check(`accesibilidad: axe sin fallos serious/critical en ${views} vistas`, views > 0 && !a11y.length, `\n${a11y.join('\n')}`);
  await browser.close(); demo.close();
  log(`${ok} OK  ${bad} FAIL`);
  process.exit(bad ? 1 : 0);
})();
