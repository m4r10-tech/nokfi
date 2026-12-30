/**
 * S24, repaso — los fallos arreglados, en el navegador (réplica local de backend/scripts/demo-account.js, correo y Stripe simulados).
 *   A  Quien canceló y se le acabó el plan: con su contraseña, o poniendo otra con el enlace, llega a la pantalla de pagar.
 *   B  Cambiar el email de la cuenta: pedirlo, confirmarlo y pararlo desde el de antes.
 *   C  Cobros: tras abrir el correo o copiar la reclamación, pregunta si se ha enviado y lo apunta.
 *   D  Banco: un ingreso que paga varias facturas. Trimestre: borrar un archivo sin apunte. Libro: aviso si no caben todos.
 *   E  Todo, en 6 idiomas, a 360, 768 y 1280 px, en claro y en oscuro.
 *   F  Previsión: «ya lo he pagado», con el saldo y con deshacer.
 *   G  Impuestos: ninguna cifra cortada ni partida en dos líneas, de 320 a 1280 px.
 * Uso: npm run build:spa (con VITE_API_URL=/api) && node test/s24-fallos.e2e.cjs
 *      SHOTS=<carpeta> guarda capturas; AXE_PATH=<…/axe.min.js> mira la accesibilidad.
 */
'use strict';

process.env.DEMO_PORT ||= '4583'; process.env.DEMO_WEB_PORT ||= '4584';
const path = require('path');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');
const B = path.join(__dirname, '../../backend'), req = (m) => require(path.join(B, m));
const { prepareDemo, CHROME } = req('scripts/demo-account.js');
const SHOTS = process.env.SHOTS || '', AXE = process.env.AXE_PATH || '';
const VIEWS = [['es', 1280, 'light'], ['en', 768, 'dark'], ['fr', 360, 'light'], ['de', 360, 'dark'], ['it', 1280, 'dark'], ['pl', 360, 'light']];
const PASS = 'S24fPass!x', NEW = 'S24fOtra!y';
let ok = 0, bad = 0;
const check = (name, cond, extra = '') => { if (cond) { ok++; console.log(`✅ ${name}`); } else { bad++; console.log(`❌ ${name} ${extra}`); } };

(async () => {
  const log = console.log; console.log = () => {}; console.warn = () => {}; console.error = () => {};
  const write = process.stdout.write.bind(process.stdout); // el backend escribe cada petición
  process.stdout.write = (s, ...a) => (/^(GET|POST|PUT|PATCH|DELETE|HEAD) \//.test(String(s).replace(/\x1b\[\d*m/g, '')) ? true : write(s, ...a));
  const { S } = req('test/fixtures/stripe-falso.js')('s24r');
  const demo = await prepareDemo();
  console.log = (...a) => { if (/^(✅|❌)/.test(String(a[0]))) log(...a); };
  const db = req('db/database'), Files = req('services/files');
  const sql = (q, ...x) => db.getDB().prepare(q).run(...x), one = (q, ...x) => db.getDB().prepare(q).get(...x);
  const dict = Object.fromEntries(await Promise.all(VIEWS.map(async ([l]) => [l, (await import(`../src/i18n/${l}.js`)).default])));
  const link = (await import('../src/i18n/paginas/correo.js')).default; for (const l of Object.keys(dict)) dict[l] = { ...dict[l], emailLink: link[l], config: { ...dict[l].config, email: link[l].settings } };
  const acc = (await import('../src/i18n/paginas/acceso.js')).default; for (const l of Object.keys(dict)) dict[l].login = { ...dict[l].login, ...acc[l] };
  const fin = (await import('../src/i18n/paginas/finanzas.js')).default; for (const l of Object.keys(dict)) for (const k of ['bank', 'quarterClose']) dict[l][k] = { ...dict[l][k], ...fin[l] };
  for (const l of Object.keys(dict)) dict[l].finance = { ...dict[l].finance, ...fin[l], receivables: { ...dict[l].finance.receivables, ...fin[l] } };
  const tr = (l, k, v = {}) => k.split('.').reduce((o, x) => o[x], dict[l]).replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m);
  const browser = await chromium.launch({ executablePath: CHROME });
  const errors = [], a11y = []; let n = 0;

  async function account(lang = 'es') {
    const l = db.createLicense({ email: `s24r-${++n}@example.com`, plan: 'pro', password: PASS }), token = db.createSession(l.id, '127.0.0.1').token;
    db.upsertCompanyProfile(l.id, { lang, company_name: 'Ana Prueba', onboarding_completed: 1, welcome_card_dismissed: 1, legal_form: 'autonomo' });
    return { id: l.id, email: l.email, key: l.key, token };
  }
  const entry = (a, x) => Number(sql(`INSERT INTO ledger_entries (license_id, type, party_name, party_email, invoice_number, invoice_date, due_date, base, vat_rate, vat_amount, total, paid)
    VALUES (?, 'income', ?, 'pagos@pepe.test', ?, ?, ?, ?, 0, 0, ?, 0)`, a.id, x.party || 'Bar Pepe', x.number, x.date || '2026-08-01', x.due || '2026-08-31', x.total, x.total).lastInsertRowid);

  async function open(url, { lang = 'es', width = 1280, theme = 'light', token = null } = {}) {
    const c = await browser.newContext({ viewport: { width, height: width < 600 ? 800 : 900 }, isMobile: width < 600, hasTouch: width < 600, reducedMotion: 'reduce', serviceWorkers: 'block', locale: lang, permissions: ['clipboard-read', 'clipboard-write'] });
    await c.addInitScript(([tok, l, th]) => { try { if (tok && !sessionStorage.getItem('visto')) { sessionStorage.setItem('nokfi_session_token', tok); sessionStorage.setItem('visto', '1'); } localStorage.setItem('nokfi_lang', l); localStorage.setItem('nokfi_theme', th); } catch { /* nada */ } }, [token, lang, theme]);
    const p = await c.newPage(); p.setDefaultTimeout(8000);
    p.on('console', (m) => { if (m.type() === 'error' && !/net::ERR|status of (400|401|403|409|429)|ERR_UNKNOWN_URL_SCHEME/.test(m.text())) errors.push(`${url}: ${m.text().slice(0, 200)}`); });
    p.on('pageerror', (e) => errors.push(`${url}: ${e.message}`));
    await p.goto(demo.webUrl + url, { waitUntil: 'networkidle' });
    return p;
  }
  /** Cabe en la pantalla, sin textos cortados en los indicadores ni claves sin traducir. */
  async function look(p, name) {
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const r = await p.evaluate(() => ({
      over: Math.max(...[document.documentElement, ...document.querySelectorAll('[role=dialog] .overflow-y-auto')].map((e) => e.scrollWidth - e.clientWidth)),
      cut: [...document.querySelectorAll('main :is(.grid, .flex) > .rounded-xl > p')].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText).join(),
      raw: (document.body.innerText.match(/\b(login|config|common|errors|bank|finance|quarterClose|emailLink|settings)\.[a-zA-Z_]{2,}|\{\w+\}/g) || []).join()
    }));
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: !await p.getByRole('dialog').count() });
    if (AXE) {
      await p.addScriptTag({ path: AXE });
      a11y.push(...(await p.evaluate(async () => (await window.axe.run({ include: [document.querySelector('[role=dialog]') || document.documentElement], exclude: [['a[href="/app/ayuda"]']] }, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 160)}`))).map((v) => `${name} ${v}`));
    }
    return r.over <= 0 && !r.raw && !r.cut ? '' : `${name} ${JSON.stringify(r)}`;
  }
  async function mail(to, has) { for (let i = 0; i < 80; i++) { const m = S.mails.filter((x) => x.to[0] === to && has.test(x.html)).pop(); if (m) return m.html.match(has)[1]; await new Promise((r) => setTimeout(r, 25)); } throw new Error(`no llega el correo a ${to}`); }
  const LINK = /\/app\/correo#([\w-]+)/;
  const seen = (loc) => loc.first().waitFor({ timeout: 4000 }).then(() => true, () => false);

  try {
    await Promise.all(VIEWS.map(async ([lang, width, theme]) => {
      const t = (k, v) => tr(lang, k, v), wrongs = [], o = { lang, width, theme }, tag = `${lang}-${width}-${theme}`, view = async (p, name) => { const w = await look(p, `F-${name}-${tag}`); if (w) wrongs.push(w); };
      const button = (p, k, v) => p.getByRole('button', { name: t(k, v), exact: true });

      /* ── A. Volver ── */
      const gone = await account(lang); sql("UPDATE licenses SET status = 'expired' WHERE id = ?", gone.id);
      let p = await open('/login', o);
      await p.locator('input[type=email]').fill(gone.email); await p.locator('#login-key').fill(gone.key); await p.locator('input[type=password]').fill(PASS); await p.keyboard.press('Enter');
      const offered = await seen(p.getByRole('heading', { name: t('login.endedTitle') })) && await seen(button(p, 'login.endedPay')); await view(p, '1-plan-acabado'); await p.context().close();
      await fetch(`${demo.webUrl}/api/auth/request-password-reset`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: gone.email, license_key: gone.key }) });
      p = await open(`/reset-password?token=${await mail(gone.email, /reset-password\?token=([\w-]+)/)}`, o);
      await p.locator('#rp-new').fill(NEW); await p.locator('#rp-confirm').fill(NEW); await p.keyboard.press('Enter');
      check(`A ${tag}: con el plan acabado, al entrar o al poner otra contraseña, sale cómo volver`, offered && await seen(p.getByRole('heading', { name: t('login.endedTitle') })) && p.url().endsWith('/login')); await p.context().close();

      /* ── B. El email de la cuenta ── */
      const a = await account(lang), was = a.email, next = `s24r-nuevo-${lang}@example.com`, now = () => db.getLicenseById(a.id).email;
      p = await open('/app/configuracion?s=seguridad', { ...o, token: a.token }); const box = p.getByRole('dialog');
      await button(p, 'config.email.change').click();
      const fill = async (email, pass) => { await box.getByLabel(t('config.email.new')).fill(email); await box.getByLabel(t('config.currentPassword')).fill(pass); await p.keyboard.press('Enter'); };
      await fill(was, PASS); const same = await seen(box.getByText(t('config.email.same')));
      await fill(next, 'mal-puesta'); const wrong = await seen(box.getByText(t('config.wrongPassword'))); await view(p, '2-email-ventana');
      await fill(next, PASS); const waits = await seen(p.getByText(t('config.email.waiting', { email: next }))) && now() === was; await view(p, '3-email-pendiente');
      const go = await mail(next, LINK), halt = await mail(was, LINK);
      let q = await open(`/app/correo#${go}`, o); await button(q, 'emailLink.confirm').waitFor(); const idle = now() === was; await view(q, '4-confirmar');
      await button(q, 'emailLink.confirm').click(); const changed = await seen(q.getByRole('heading', { name: t('emailLink.confirmedTitle') })) && now() === next;
      await q.reload({ waitUntil: 'networkidle' }); const once = await seen(q.getByRole('heading', { name: t('emailLink.goneTitle') })); await view(q, '5-ya-no-vale'); await q.context().close();
      check(`B ${tag}: se pide con la contraseña, no cambia hasta pulsar en el email nuevo, y el enlace vale una vez`, same && wrong && waits && idle && changed && once, JSON.stringify([same, wrong, waits, idle, changed, once]));
      q = await open(`/app/correo#${halt}`, o); await button(q, 'emailLink.stop').waitFor(); await view(q, '6-parar'); await button(q, 'emailLink.stop').click();
      const back = await seen(q.getByRole('heading', { name: t('emailLink.stoppedTitle') })) && now() === was; await view(q, '7-parado');
      await q.getByRole('link', { name: t('emailLink.newPassword') }).click(); await q.locator('#rp-new').fill(NEW); await q.locator('#rp-confirm').fill(NEW); await q.keyboard.press('Enter');
      const inside = await q.waitForURL('**/app/home').then(() => true, () => false); await p.reload({ waitUntil: 'networkidle' });
      check(`B ${tag}: el de antes lo para, pone otra contraseña y entra; a la otra sesión se la echa`, back && inside && /\/login/.test(p.url()), `${back} ${inside} ${p.url()}`); await q.context().close(); await p.context().close();

      /* ── C. Reclamar a mano ── */
      const c = await account(lang), bill = entry(c, { number: 'P-9', total: 121 });
      p = await open('/app/finanzas/cobros', { ...o, token: c.token }); const w = p.getByRole('dialog');
      await p.route('**/finance/collection-email', (r) => r.fulfill({ json: { subject: 'Factura P-9', body: 'Hola', tone: 'friendly', provider: 'x' } }));
      await button(p, 'finance.receivables.claim').click(); await button(p, 'finance.receivables.generate').click();
      await button(w, 'common.copy').click(); const asks = await seen(w.getByText(t('finance.receivables.claimAsk'))); const visible = await w.getByText(t('finance.receivables.claimAsk')).evaluate((e) => { const b = e.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight && e.closest('[role=dialog]').contains(document.elementFromPoint(b.left + 5, b.top + 5)); }); await view(p, '8-lo-has-enviado');
      const marks = () => one('SELECT COUNT(*) c FROM reminders_sent WHERE license_id = ? AND deadline_key = ?', c.id, `collect-${bill}`).c;
      await button(w, 'finance.receivables.claimNo').click(); const no = marks() === 0 && !await w.getByText(t('finance.receivables.claimAsk')).count();
      await button(w, 'common.copy').click(); await button(w, 'finance.receivables.claimYes').click();
      const yes = await seen(p.getByText(t('finance.receivables.claimNoted'))) && await p.getByRole('dialog').count() === 0 && marks() === 1;
      check(`C ${tag}: pregunta si se ha enviado; con «no» no apunta nada y con «sí», una vez`, asks && visible && no && yes, JSON.stringify([asks, visible, no, yes])); await view(p, '9-cobros'); await p.context().close();

      /* ── D. Banco, trimestre y libro ── */
      const d = await account(lang), f1 = entry(d, { number: 'P-1', total: 121 }), f2 = entry(d, { number: 'P-2', total: 242.5 });
      await fetch(`${demo.webUrl}/api/bank/import`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${d.token}` }, body: JSON.stringify({ movements: [{ date: '2026-09-10', amount: 363.5, concept: 'TRANSF BAR PEPE' }] }) });
      p = await open('/app/finanzas/banco', { ...o, token: d.token });
      const sum = await seen(p.getByText(t('bank.combo', { n: 2, name: 'Bar Pepe' }))); await view(p, '10-varias-facturas'); await button(p, 'bank.comboYes', { n: 2 }).click(); await seen(p.getByText('P-1, P-2'));
      const paid = [f1, f2].every((i) => one('SELECT paid FROM ledger_entries WHERE id = ?', i).paid === 1); await p.context().close();
      const up = ['factura-luz.pdf', 'un-nombre-de-archivo-larguisimo-sin-espacios-para-ver-si-cabe-en-el-movil-2026.pdf'].map((name) => Files.saveUpload(d.id, Buffer.from(`%PDF-1.4 ${name}`), { name, livemode: true }).file);
      p = await open('/app/finanzas/trimestre', { ...o, token: d.token }); await p.getByText(t('quarterClose.looseTitle')).click(); await view(p, '11-trimestre');
      await p.getByRole('button', { name: `${t('quarterClose.docRemove')}: ${up[0].name}` }).click(); const sure = p.getByRole('dialog'); await sure.getByText(t('quarterClose.looseRemoveText', { name: up[0].name })).waitFor(); await view(p, '12-borrar-suelto');
      await button(sure, 'quarterClose.docRemove').click(); await sure.waitFor({ state: 'detached' }); const left = db.getDB().prepare('SELECT id FROM uploads WHERE license_id = ?').all(d.id).map((x) => x.id).join() === up[1].id; await p.context().close();
      p = await open('/app/home', { ...o, token: d.token }); await p.route('**/api/ledger?*', async (r) => { const res = await r.fetch(), j = await res.json(); await r.fulfill({ response: res, json: { ...j, truncated: true } }); });
      await p.goto(`${demo.webUrl}/app/finanzas/libro`, { waitUntil: 'networkidle' }); let told = true;
      if (!await p.getByRole('note').count()) { sql("UPDATE ledger_entries SET invoice_date = date('now') WHERE license_id = ?", d.id); await p.reload({ waitUntil: 'networkidle' }); }
      told = await seen(p.getByRole('note').filter({ hasText: t('finance.ledgerTruncated', { n: '2' }) })); await view(p, '13-libro'); await p.context().close();
      check(`D ${tag}: el ingreso cobra las dos facturas, se borra solo el archivo elegido y el libro avisa si no caben todos`, sum && paid && left && told, JSON.stringify([sum, paid, left, told]));
      check(`E ${tag}: todo cabe, sin textos cortados y traducido`, !wrongs.length, wrongs.join('\n'));
    }));
    /* ── F. «Ya lo he pagado»: el 10 de enero, con el 4T por pagar ── */
    const RealDate = Date, gap = RealDate.parse('2027-01-10T10:00:00Z') - RealDate.now();
    global.Date = class extends RealDate { constructor(...x) { if (x.length) super(...x); else super(RealDate.now() + gap); } static now() { return RealDate.now() + gap; } };
    try {
      await Promise.all(VIEWS.map(async ([lang, width, theme]) => {
        const t = (k, v) => tr(lang, k, v), o = { lang, width, theme }, tag = `${lang}-${width}-${theme}`, wrongs = [], view = async (p, name) => { const w = await look(p, `F-${name}-${tag}`); if (w) wrongs.push(w); };
        const f = await account(lang), cash = () => one('SELECT cash_balance c FROM company_profiles WHERE license_id = ?', f.id).c, marked = () => one('SELECT COUNT(*) c FROM tax_payments WHERE license_id = ?', f.id).c;
        db.upsertCompanyProfile(f.id, { cash_balance: 3000, legal_form: 'sociedad' });
        sql("INSERT INTO ledger_entries (license_id, type, party_name, invoice_number, invoice_date, base, vat_rate, vat_amount, total, paid, paid_at) VALUES (?, 'income', 'Bar Pepe', 'K-1', '2026-11-10', 3809.52, 21, 800, 4609.52, 1, '2026-11-20')", f.id);
        const p = await open('/app/finanzas/prevision', { ...o, token: f.token }), btn = (k) => p.getByRole('button', { name: t(k), exact: true }), box = p.getByRole('dialog');
        await btn('finance.taxPaid').waitFor(); await view(p, '14-prevision');
        await btn('finance.taxPaid').click(); await box.waitFor(); await view(p, '15-saldo'); const calm = marked() === 0;
        await box.getByRole('button', { name: t('finance.taxDeduct', { amount: '' }).trim() }).click(); await btn('bank.undo').waitFor(); await btn('finance.taxPaid').waitFor({ state: 'detached' });
        const cut = cash() === 2200 && marked() === 1; await p.getByRole('button', { name: t('bank.undo'), exact: true }).scrollIntoViewIfNeeded(); await view(p, '16-pagado');
        await btn('bank.undo').click(); await btn('finance.taxPaid').waitFor(); const back = cash() === 3000 && marked() === 0;
        await btn('finance.taxPaid').click(); await box.getByRole('button', { name: t('finance.taxCounted'), exact: true }).click(); await btn('bank.undo').waitFor(); const kept = cash() === 3000 && marked() === 1;
        await p.goto(`${demo.webUrl}/app/finanzas/impuestos`, { waitUntil: 'networkidle' }); const same = await seen(p.getByText(t('finance.taxDoneNote'))) && !await p.locator('main form').count(); await view(p, '17-impuestos'); await p.context().close();
        check(`F ${tag}: «ya lo he pagado» pregunta por el saldo, se puede deshacer y en Impuestos sale pagado`, calm && cut && back && kept && same, JSON.stringify([calm, cut, back, kept, same]));
        check(`F ${tag}: todo cabe y traducido`, !wrongs.length, wrongs.join('\n'));
      }));
    } finally { global.Date = RealDate; }
    /* ── G. Impuestos con importes grandes: en tableta salía «80.8…» y el signo menos se quedaba solo en su línea ── */
    await Promise.all(VIEWS.map(async ([lang, , theme]) => {
      const g = await account(lang), now = new Date(), day = `${now.getFullYear()}-${String(Math.floor(now.getMonth() / 3) * 3 + 1).padStart(2, '0')}-10`, wrongs = [];
      for (const [type, base, vat, irpf] of [['income', 385000.57, 80850.12, 57750.09], ['expense', 120000.33, 25200.07, 0]]) sql(`INSERT INTO ledger_entries (license_id, type, party_name, invoice_number, invoice_date, base, vat_rate, vat_amount, irpf_amount, total, paid)
        VALUES (?, ?, 'Bar Pepe', ?, ?, ?, 21, ?, ?, ?, 1)`, g.id, type, `G-${type}`, day, base, vat, irpf, base + vat - irpf);
      const p = await open('/app/finanzas/impuestos', { lang, theme, token: g.token }); await p.getByText(tr(lang, 'finance.taxes.vatOutput'), { exact: true }).waitFor();
      for (const width of [320, 360, 768, 834, 960, 1024, 1280]) {
        await p.setViewportSize({ width, height: 900 }); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        const r = await p.evaluate(() => {
          const figures = [...document.querySelectorAll('main section .tabular')].filter((e) => e.offsetParent && /\d/.test(e.innerText) && !/\p{L}{2}/u.test(e.innerText));
          const rects = (e) => { const x = document.createRange(); x.selectNodeContents(e); return [...x.getClientRects()]; };
          const edge = (e) => { const c = e.closest('section'); return c.getBoundingClientRect().right - parseFloat(getComputedStyle(c).paddingRight) + 1; };
          return { digits: figures.map((e) => e.innerText.replace(/\D/g, '')), bad: figures.filter((e) => e.scrollWidth > e.clientWidth || new Set(rects(e).map((x) => Math.round(x.top))).size > 1 || rects(e).some((x) => x.right > edge(e))).map((e) => e.innerText) };
        });
        if (r.bad.length || r.digits.length < 11 || !['8085012', '2520007', '5775009'].every((x) => r.digits.includes(x))) wrongs.push(`${width}: ${JSON.stringify(r)}`);
        if (width === 768) { const w = await look(p, `G-18-impuestos-${lang}-768-${theme}`); if (w) wrongs.push(w); }
      }
      await p.context().close(); check(`G ${lang}-${theme}: en Impuestos ninguna cifra sale cortada ni partida, de 320 a 1280 px`, !wrongs.length, wrongs.join('\n'));
    }));
    if (AXE) check('E sin fallos graves de accesibilidad', !a11y.length, [...new Set(a11y)].slice(0, 8).join('\n'));
    check('ningún error en la consola del navegador', !errors.length, [...new Set(errors)].slice(0, 6).join('\n'));
  } catch (e) { bad++; log(`❌ se ha parado: ${e.stack}`); }
  finally { await browser.close(); demo.close(); }
  log(`\n${ok} OK, ${bad} fallos`);
  process.exit(bad ? 1 : 0);
})();
