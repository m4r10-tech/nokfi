/**
 * S24 — lo que un agente o una clave dejan puesto, en el navegador (réplica local de backend/scripts/demo-account.js, con el correo simulado; no toca producción).
 *   A  Los webhooks que puso una clave: quién los puso, al revocarla se pueden apagar, y «Cortar todas» los apaga.
 *   B  A un email que puso una IA no sale nada solo: se ve en Inicio, en la página del enlace del email y en la meta.
 *   C  El tope de emails del día: qué dice al aprobar y en Automatizaciones, y que lo que no cupo sale después.
 *   G  Las pantallas en 6 idiomas, a 360, 768 y 1280 px, en claro y en oscuro.
 * Uso: npm run build:spa (con VITE_API_URL=/api) && node test/s24-agentes.e2e.cjs
 *      SHOTS=<carpeta> guarda capturas; AXE_PATH=<…/axe.min.js> mira la accesibilidad; ONLY=A,B,G solo esos apartados (C va con B).
 */
'use strict';

process.env.DEMO_PORT ||= '4567'; process.env.DEMO_WEB_PORT ||= '4568';
const path = require('path');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');
const B = path.join(__dirname, '../../backend'), req = (m) => require(path.join(B, m));
const { prepareDemo, CHROME } = req('scripts/demo-account.js');
const SHOTS = process.env.SHOTS || '', AXE = process.env.AXE_PATH || '';
const VIEWS = [['es', 1280, 'light'], ['en', 768, 'dark'], ['fr', 360, 'light'], ['de', 360, 'dark'], ['it', 1280, 'dark'], ['pl', 768, 'light']];
const on = (part) => !process.env.ONLY || process.env.ONLY.split(',').includes(part);
let ok = 0, bad = 0;
const check = (name, cond, extra = '') => { if (cond) { ok++; console.log(`✅ ${name}`); } else { bad++; console.log(`❌ ${name} ${extra}`); } };

(async () => {
  const log = console.log; console.log = () => {}; console.warn = () => {}; console.error = () => {};
  const write = process.stdout.write.bind(process.stdout); // el backend escribe cada petición
  process.stdout.write = (s, ...a) => (/^(GET|POST|PUT|PATCH|DELETE|HEAD) \//.test(String(s).replace(/\x1b\[\d*m/g, '')) ? true : write(s, ...a));
  const { S } = req('test/fixtures/stripe-falso.js')('s24h');
  const demo = await prepareDemo();
  console.log = (...a) => { if (/^(✅|❌)/.test(String(a[0]))) log(...a); };
  const db = req('db/database'), { createApiKey } = req('db/apikeys'), Bill = req('db/invoicing'), Runs = req('db/automations'), Emails = req('db/emails');
  const Auto = req('services/automations'), Inv = req('services/invoicing'), Rec = req('services/invoicing/recurring'), Quota = req('services/emailQuota'), Plan = req('services/goals/plan'), M = req('services/invoicing/model');
  const dict = Object.fromEntries(await Promise.all(VIEWS.map(async ([l]) => [l, (await import(`../src/i18n/${l}.js`)).default])));
  const tr = (l, k, v = {}) => k.split('.').reduce((o, x) => o[x], dict[l]).replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m), es = (k, v) => tr('es', k, v);
  const browser = await chromium.launch({ executablePath: CHROME });
  const errors = [], a11y = []; let n = 0, ip = 0;

  async function account() {
    const l = db.createLicense({ email: `s24h-${++n}@example.com`, plan: 'pro', password: 'S24hPass!x' }), token = db.createSession(l.id, '127.0.0.1').token;
    await fetch(`${demo.webUrl}/api/profile`, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ companyName: 'Ana', onboardingCompleted: true, welcomeCardDismissed: true }) });
    return { id: l.id, email: l.email, token };
  }
  const api = (auth, method, url, body) => fetch(`${demo.webUrl}/api${url}`, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${auth}` }, body: body && JSON.stringify(body) }).then(async (r) => ({ status: r.status, data: await r.json().catch(() => ({})) }));
  const newKey = (a, name) => createApiKey(a.id, name), hook = async (k, url, events = '*') => (await api(k.key, 'POST', '/v1/webhooks', { url, events })).data;
  const hooks = async (a) => (await api(a.token, 'GET', '/dev/webhooks')).data.webhooks;

  async function open(url, { a, lang = 'es', width = 1280, theme = 'light' }) {
    const c = await browser.newContext({ viewport: { width, height: width < 600 ? 800 : 900 }, isMobile: width < 600, hasTouch: width < 600, reducedMotion: 'reduce', serviceWorkers: 'block', locale: lang, extraHTTPHeaders: { 'X-Forwarded-For': `10.24.1.${++ip}` } });
    await c.addInitScript(([tok, l, th]) => { try { sessionStorage.setItem('nokfi_session_token', tok); localStorage.setItem('nokfi_lang', l); localStorage.setItem('nokfi_theme', th); } catch { /* nada */ } }, [a.token, lang, theme]);
    const p = await c.newPage(); p.setDefaultTimeout(8000);
    p.on('console', (m) => { if (m.type() === 'error' && !/net::ERR|status of (400|401|403|409|429)/.test(m.text())) errors.push(`${url}: ${m.text().slice(0, 200)}`); });
    p.on('pageerror', (e) => errors.push(`${url}: ${e.message}`));
    await p.goto(demo.webUrl + url, { waitUntil: 'networkidle' });
    return p;
  }
  /** Cabe, está traducida y (con AXE_PATH) se puede usar con lector de pantalla. → '' o lo que falla */
  async function look(p, name) {
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); // la ventana, ya pintada
    const r = await p.evaluate(() => ({
      over: Math.max(...[document.documentElement, ...document.querySelectorAll('[role=dialog] .overflow-y-auto')].map((e) => e.scrollWidth - e.clientWidth)),
      raw: (document.body.innerText.match(/\b(dev|config|common|errors|auto|approvals)\.[a-zA-Z_]{2,}|(?<!\$)\{\w+\}/g) || []).join() // `${t}` es código de ejemplo
    }));
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: !await p.getByRole('dialog').count() });
    if (AXE) {
      await p.addScriptTag({ path: AXE });
      a11y.push(...(await p.evaluate(async () => (await window.axe.run({ include: [document.querySelector('[role=dialog]') || document.querySelector('main') || document.documentElement], exclude: ['a[href="/app/ayuda"]'] /* ya estaba: apuntado para la S25 */ }, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${v.id} ${v.nodes[0].html.slice(0, 160)}`))).map((v) => `${name}: ${v}`));
    }
    return r.over <= 0 && !r.raw ? '' : `${name} ${JSON.stringify(r)}`;
  }
  /* Facturas y automatizaciones, sin esperar a su hora */
  const today = M.todayMadrid(), noon = new Date(`${today}T10:00:00Z`), BAD = 'cobros@otro-sitio.es', GOOD = 'compras@cliente.es';
  const lic = (a) => db.getLicenseById(a.id), sql = (q, ...v) => db.getDB().prepare(q).run(...v), sentTo = (x) => S.mails.filter((m) => [].concat(m.to)[0] === x).length;
  const seller = async () => { const a = await account(); Bill.saveBillingProfile(a.id, { legal_name: 'Taller Prueba SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid', province: 'Madrid', email: 'yo@taller.es', iban: 'ES9121000418450200051332', payment_terms_days: 15 }); return a; };
  const bill = (a, email, ai, who = {}) => Inv.issue({ license: lic(a), source: ai ? 'api' : 'web', ai, body: { customer: { name: 'Compra SL', tax_id: 'B76543214', address: 'C/ Dos 2', postal_code: '28002', city: 'Madrid', email, ...who }, lines: [{ description: 'Trabajo', quantity: 1, unit_price: 100, vat_rate: 21 }] } }).body;
  const late = (a, f) => sql('UPDATE ledger_entries SET due_date = ?, invoice_date = ? WHERE license_id = ? AND invoice_id = ?', M.addDays(today, -15), M.addDays(today, -45), a.id, f.id);
  const monthly = (a, f) => { const r = Rec.create({ license: lic(a), body: { from_invoice_id: f.id, every_months: 1, next_date: M.addDays(today, 1) } }); sql('UPDATE recurring_invoices SET next_date = ?, day = ? WHERE id = ?', today, Number(today.slice(8, 10)), r.body.id); };
  const run = (a, recipe) => Auto.runOne(lic(a), Runs.get(a.id, recipe), noon), turn = (a, recipe, mode) => Auto.save(lic(a), recipe, { enabled: true, mode }, null, new Date(Date.now() - 3600e3));
  const full = (on) => (on ? Emails.atLeast(Quota.limit()) : sql('DELETE FROM email_sends'));
  const seen = (loc) => loc.waitFor({ timeout: 4000 }).then(() => true, () => false);

  /* ── A. Los webhooks que puso una clave ── */
  async function keyHooks() {
    const a = await account(), n8n = newKey(a, 'n8n'), raro = newKey(a, 'raro'); newKey(a, 'sin nada');
    const w1 = await hook(n8n, 'https://n8n.taller.es/webhook/abc'), w2 = await hook(raro, 'https://otro-sitio.es/x'); await api(a.token, 'POST', '/dev/webhooks', { url: 'https://mio.es/x', events: '*' });
    const told = S.mails.filter((m) => m.to[0] === a.email && /clave de API manda datos/.test(m.subject));
    check('A al dueño le llega un email por cada clave, con su nombre y la dirección', told.length === 2 && told[1].html.includes('«raro»') && told[1].html.includes('otro-sitio.es'), told.length);
    const p = await open('/app/dev/webhooks', { a }), row = (url) => p.getByRole('listitem').filter({ hasText: url });
    check('A la pantalla dice qué clave puso cada uno; en el tuyo no dice nada', await seen(row('n8n.taller.es').getByText(es('dev.whByKey', { name: 'n8n' }))) && await row('otro-sitio.es').getByText(es('dev.whByKey', { name: 'raro' })).count() === 1 && !await row('mio.es').getByText(/la clave/).count());
    const k = await open('/app/dev/claves', { a }), box = k.getByRole('dialog'), revoke = (name) => k.getByRole('listitem').filter({ hasText: name }).getByRole('button', { name: es('config.api.revoke') }).click();
    await revoke('sin nada'); await box.getByText(es('config.api.confirmRevoke')).waitFor(); const none = await box.getByRole('checkbox').count(); await box.getByRole('button', { name: es('common.cancel') }).click();
    await revoke('raro'); const tick = box.getByLabel(es('config.api.revokeHooks', { hosts: 'otro-sitio.es' }));
    check('A al revocar, si dejó webhooks puestos, propone apagarlos y dice a dónde mandan; si no, no sale', none === 0 && await tick.isChecked());
    await box.getByRole('button', { name: es('config.api.revoke') }).click(); await k.getByText(es('config.api.revokedHooks')).waitFor();
    const l1 = await hooks(a), of = (l, w) => l.find((x) => x.id === w.id);
    check('A al decir que sí, se revoca y se apagan los suyos y nada más', of(l1, w2).enabled === false && l1.filter((x) => x.enabled).length === 2 && !await k.getByRole('listitem').filter({ hasText: 'raro' }).count());
    await revoke('n8n'); await box.getByRole('checkbox').uncheck(); await box.getByRole('button', { name: es('config.api.revoke') }).click(); await k.getByText(es('config.api.revoked'), { exact: true }).waitFor();
    check('A si quitas la marca, se revoca y siguen mandando', of(await hooks(a), w1).enabled === true);
    await p.reload({ waitUntil: 'networkidle' });
    check('A y la pantalla dice que esa clave ya está revocada', await seen(row('n8n.taller.es').getByText(es('dev.whByRevoked', { name: 'n8n' }))) && await row('otro-sitio.es').getByText(es('dev.whDisabled'), { exact: true }).count() === 1);
    const s = await open('/app/configuracion?s=seguridad', { a }), modal = s.getByRole('dialog');
    const line = s.getByRole('listitem').filter({ hasText: es('config.access.hooks') }); await line.waitFor();
    await s.getByRole('button', { name: es('config.access.cut') }).click(); const says = await seen(modal.getByText(es('config.access.cutHooks'))); await modal.getByRole('button', { name: es('config.access.cut') }).click(); await s.getByText(es('config.access.done')).waitFor();
    const l3 = await hooks(a);
    check('A Seguridad los cuenta, y «Cortar todas» lo avisa y los apaga; el tuyo sigue', /1/.test(await line.innerText().catch(() => '1')) && says && l3.filter((x) => x.enabled).map((x) => x.url).join() === 'https://mio.es/x');
    for (const x of [p, k, s]) await x.context().close();
  }

  /* ── B y C. Lo que Nokfi envía solo ── */
  async function sends() {
    const a = await seller(), warn = es('approvals.unconfirmed');
    late(a, bill(a, BAD, true)); turn(a, 'collect', 'auto'); S.mails.length = 0; await run(a, 'collect');
    const p = await open('/app/home', { a }), li = (x) => p.getByRole('listitem').filter({ hasText: x }), yes = (x) => li(x).getByRole('button', { name: es('dev.ag_approve') }).click();
    check('B «hazlo solo» no escribe al email que puso una IA: sale en Inicio, con la dirección y el aviso', await seen(li(BAD).getByText(warn).first()) && !sentTo(BAD));
    const link = String(S.mails.find((m) => [].concat(m.to)[0] === a.email)?.html).match(/\/app\/aprobar#[\w-]+/)?.[0], q = await open(link, { a });
    check('B y en la página del enlace del email, también', await seen(q.getByText(warn).first()) && await q.getByText(BAD).count() > 0); await q.context().close();
    full(true); await yes(BAD);
    check('C si al aprobar no caben más emails, lo dice y sigue esperando', await seen(p.getByText(es('approvals.failed', { reason: es('approvals.rLimit') }))) && await li(BAD).count() > 0 && !sentTo(BAD));
    full(false); await yes(BAD); await p.getByText(es('approvals.done')).waitFor(); await li(BAD).first().waitFor({ state: 'detached' });
    check('C y cuando vuelve a haber sitio, al aprobar sale', sentTo(BAD) === 1);

    const b = await seller(); for (const [email, ai, who] of [[BAD, true], [GOOD, false, { name: 'Dos SL', tax_id: 'A58818501' }], [GOOD, false, { name: 'Tres SL', tax_id: 'B12345674' }]]) monthly(b, bill(b, email, ai, who));
    await run(b, 'recurring'); full(true); S.mails.length = 0;
    const r = await open('/app/home', { a: b }), one = r.getByRole('listitem').filter({ hasText: BAD });
    check('B las que se repiten y van a ese email no entran en «emitir todas»', await seen(r.getByRole('button', { name: es('approvals.issueAll', { n: 2, v: '242,00 €' }).replace(/\s/g, ' ') })));
    await one.getByRole('button', { name: es('dev.ag_approve') }).click(); const msg = r.getByText(new RegExp(es('approvals.issuedLater', { n: '@' }).split('@')[1].slice(0, 40))); await msg.waitFor();
    check('C si no caben más emails, se emite igual y dice que el suyo saldrá solo', Bill.listInvoices(b.id).length === 4 && !sentTo(BAD)); if (SHOTS) await r.screenshot({ path: path.join(SHOTS, 'C-emitida.png') });
    full(false); await run(b, 'recurring'); check('C y sale solo, sin volver a preguntar', sentTo(BAD) === 1 && Runs.listPending(b.id).filter((x) => x.summary.to === BAD).length === 0);

    const c = await seller(); turn(c, 'send_invoice', 'auto'); const f = bill(c, GOOD, false); sql('UPDATE invoices SET created_at = ? WHERE id = ?', new Date(Date.now() - 12 * 60000).toISOString().slice(0, 19).replace('T', ' '), f.id);
    full(true); S.mails.length = 0; await Auto.runOne(lic(c), Runs.get(c.id, 'send_invoice'), new Date()); const w = await open('/app/automatizaciones', { a: c });
    check('C Automatizaciones dice que hoy no caben más y que saldrá mañana; Inicio no alarma', await seen(w.getByText(es('auto.iLimit'))) && !sentTo(GOOD) && !Auto.summary(lic(c)).issues.length);
    full(false); await Auto.runOne(lic(c), Runs.get(c.id, 'send_invoice'), new Date()); await w.reload({ waitUntil: 'networkidle' });
    check('C cuando cabe, sale y el aviso se va', sentTo(GOOD) === 1 && !await w.getByText(es('auto.iLimit')).count());

    const g = await goal(), v = await open('/app/finanzas/prevision/meta', { a: g }); S.mails.length = 0;
    const said = await seen(v.getByText(es('goals.toConfirm', { to: BAD }))); await v.getByRole('listitem').filter({ hasText: BAD }).getByRole('button', { name: es('goals.do') }).click(); await v.getByText(es('goals.didClaim')).waitFor();
    check('B la meta enseña a quién va y que lo puso una IA antes de «Hazlo»', said && sentTo(BAD) === 1);
    for (const x of [p, r, w, v]) await x.context().close();
  }
  async function goal() {
    const a = await seller(); await api(a.token, 'PUT', '/profile', { legalForm: 'sociedad', cashBalance: 1000, cashBalanceDate: today }); late(a, bill(a, BAD, true));
    const month = Plan.months(today).find((m) => Date.parse(m.date) - Date.parse(today) >= 60 * 86400e3).month, r = await api(a.token, 'POST', '/goals', { amount: 1e6, month }); if (r.status !== 201) throw new Error(JSON.stringify(r)); return a;
  }

  try {
    if (on('A')) await keyHooks();
    if (on('B')) await sends();

    /* ── G. Todas las pantallas (sin sitio para más emails) ── */
    full(true);
    if (on('G')) await Promise.all(VIEWS.map(async ([lang, width, theme]) => {
      const tag = `${lang}-${width}-${theme}`, a = await account(), k = newKey(a, 'Mi flujo de n8n'), old = newKey(a, 'antigua'), o = { a, lang, width, theme }, wrongs = [];
      await hook(k, 'https://n8n.mi-taller-de-coches.es/webhook/0b2f6c1e-4a5d-4a53-9a5e-7f0c0a5b1c11/nokfi'); await hook(k, 'https://hook.eu1.make.com/abcdefghijklmnopqrstuvwxyz0123456789'); await hook(old, 'https://raro.example.com/x');
      await api(a.token, 'DELETE', `/keys/${old.id}`);
      const p = await open('/app/dev/webhooks', o); await p.getByText(tr(lang, 'dev.whByRevoked', { name: 'antigua' })).waitFor(); wrongs.push(await look(p, `G-1-webhooks-${tag}`));
      await p.goto(`${demo.webUrl}/app/dev/claves`, { waitUntil: 'networkidle' }); await p.getByRole('button', { name: tr(lang, 'config.api.revoke') }).click(); await p.getByRole('dialog').getByRole('checkbox').waitFor(); wrongs.push(await look(p, `G-2-revocar-${tag}`));
      await p.goto(`${demo.webUrl}/app/configuracion?s=seguridad`, { waitUntil: 'networkidle' }); await p.getByText(tr(lang, 'config.access.hooks')).waitFor(); wrongs.push(await look(p, `G-3-seguridad-${tag}`));
      await p.getByRole('button', { name: tr(lang, 'config.access.cut') }).click(); await p.getByRole('dialog').getByText(tr(lang, 'config.access.cutHooks')).waitFor(); wrongs.push(await look(p, `G-4-cortar-${tag}`));
      await p.context().close();
      const b = await seller(), yes = tr(lang, 'dev.ag_approve'); late(b, bill(b, BAD, true)); turn(b, 'collect', 'auto'); await run(b, 'collect'); monthly(b, bill(b, BAD, true, { name: 'Dos SL', tax_id: 'A58818501' })); await run(b, 'recurring');
      turn(b, 'send_invoice', 'auto'); const f = bill(b, GOOD, false, { name: 'Tres SL', tax_id: 'B12345674' }); sql('UPDATE invoices SET created_at = ? WHERE id = ?', new Date(Date.now() - 12 * 60000).toISOString().slice(0, 19).replace('T', ' '), f.id); await Auto.runOne(lic(b), Runs.get(b.id, 'send_invoice'), new Date());
      const h = await open('/app/home', { ...o, a: b }); await h.getByRole('listitem').filter({ hasText: 'Compra SL' }).getByRole('button', { name: yes }).click(); await h.getByText(tr(lang, 'approvals.rLimit')).waitFor(); wrongs.push(await look(h, `G-5-inicio-${tag}`));
      await h.getByRole('listitem').filter({ hasText: 'Dos SL' }).getByRole('button', { name: yes }).click(); await h.getByRole('listitem').filter({ hasText: 'Dos SL' }).first().waitFor({ state: 'detached' }); if (SHOTS) await h.screenshot({ path: path.join(SHOTS, `G-6-emitida-${tag}.png`) });
      await h.goto(`${demo.webUrl}/app/automatizaciones`, { waitUntil: 'networkidle' }); await h.getByText(tr(lang, 'auto.iLimit')).first().waitFor(); wrongs.push(await look(h, `G-7-automatizaciones-${tag}`)); await h.context().close();
      const m = await open('/app/finanzas/prevision/meta', { ...o, a: await goal() }); await m.getByText(tr(lang, 'goals.toConfirm', { to: BAD })).waitFor(); wrongs.push(await look(m, `G-8-meta-${tag}`)); await m.context().close();
      check(`G ${tag}: todas las pantallas caben y están traducidas`, !wrongs.some(Boolean), wrongs.filter(Boolean).join('\n'));
    }));
    if (AXE) check('G sin fallos graves de accesibilidad', !a11y.length, [...new Set(a11y)].join('\n'));
    check('ningún error en la consola del navegador', !errors.length, [...new Set(errors)].slice(0, 6).join('\n'));
  } catch (e) { bad++; log(`❌ se ha parado: ${e.stack}`); }
  finally { await browser.close(); demo.close(); }
  log(`\n${ok} OK, ${bad} fallos`);
  process.exit(bad ? 1 : 0);
})();
