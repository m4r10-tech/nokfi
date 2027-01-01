/**
 * S24 — entrar en la cuenta, en el navegador (réplica local de backend/scripts/demo-account.js, con el correo simulado; no toca producción).
 *   A  Activar la verificación en dos pasos: contraseña, QR, primer código y códigos de recuperación, que no se cierran sin querer.
 *   B  Entrar con el código de la app: bueno, malo y repetido; con uno de recuperación; volver atrás; y a la página a la que se iba.
 *   C  Restablecer la contraseña con el enlace y recuperar la cuenta con el código del correo también piden el código.
 *   D  Códigos nuevos, y quitarla.
 *   E  La contraseña otra vez, si hace rato que se puso, al crear una clave de API y al descargar los datos.
 *   F  Al cambiar la contraseña se dice qué sigue entrando, y se corta.
 *   G  Las pantallas en 6 idiomas, a 360, 768 y 1280 px, en claro y en oscuro. El QR de la pantalla se lee de verdad (con zbarimg).
 * Uso: npm run build:spa (con VITE_API_URL=/api) && node test/s24-cuentas.e2e.cjs
 *      SHOTS=<carpeta> guarda capturas; AXE_PATH=<…/axe.min.js> mira la accesibilidad.
 */
'use strict';

process.env.DEMO_PORT ||= '4563'; process.env.DEMO_WEB_PORT ||= '4564';
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');
const B = path.join(__dirname, '../../backend'), req = (m) => require(path.join(B, m));
const { prepareDemo, CHROME } = req('scripts/demo-account.js');
const SHOTS = process.env.SHOTS || '', AXE = process.env.AXE_PATH || '', ZBAR = '/usr/bin/zbarimg';
const VIEWS = [['es', 1280, 'light'], ['en', 768, 'dark'], ['fr', 360, 'light'], ['de', 360, 'dark'], ['it', 1280, 'dark'], ['pl', 768, 'light']];
const PASS = 'S24cPass!x', NEW = 'S24cOtra!y';
let ok = 0, bad = 0;
const check = (name, cond, extra = '') => { if (cond) { ok++; console.log(`✅ ${name}`); } else { bad++; console.log(`❌ ${name} ${extra}`); } };

(async () => {
  const log = console.log; console.log = () => {}; console.warn = () => {}; console.error = () => {};
  const write = process.stdout.write.bind(process.stdout); // el backend escribe cada petición
  process.stdout.write = (s, ...a) => (/^(GET|POST|PUT|PATCH|DELETE|HEAD) \//.test(String(s).replace(/\x1b\[\d*m/g, '')) ? true : write(s, ...a));
  const { S } = req('test/fixtures/stripe-falso.js')('s24g');
  const demo = await prepareDemo();
  console.log = (...a) => { if (/^(✅|❌)/.test(String(a[0]))) log(...a); };
  const db = req('db/database'), Sec = req('db/security'), T = req('services/twoFactor'), O = req('db/oauth'), { createApiKey, listApiKeys } = req('db/apikeys');
  const sql = (q, ...x) => db.getDB().prepare(q).run(...x);
  const dict = Object.fromEntries(await Promise.all(VIEWS.map(async ([l]) => [l, (await import(`../src/i18n/${l}.js`)).default])));
  const tr = (l, k, v = {}) => k.split('.').reduce((o, x) => o[x], dict[l]).replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m), es = (k, v) => tr('es', k, v);
  const browser = await chromium.launch({ executablePath: CHROME });
  const errors = [], a11y = []; let n = 0, ip = 0;

  async function account() {
    const l = db.createLicense({ email: `s24g-${++n}@example.com`, plan: 'pro', password: PASS }), token = db.createSession(l.id, '127.0.0.1').token;
    await fetch(`${demo.webUrl}/api/profile`, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ companyName: 'Ana', onboardingCompleted: true, welcomeCardDismissed: true }) });
    return { id: l.id, email: l.email, key: l.key, token };
  }
  const connect = (a) => O.createConnection({ license_id: a.id, mode: 'live', name: 'Claude', client: { client_id: 'https://claude.example/c', client_name: 'Claude' }, redirect_domain: 'claude.example', scope: 'nokfi:read', resource: 'x' });

  /* La app del móvil. Un código vale una vez: `fresh` hace como si el último usado fuera de hace rato y `spent`, como si ya se hubiera usado. */
  const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const fromBase32 = (s) => Buffer.from([...s.replace(/ /g, '')].map((c) => B32.indexOf(c).toString(2).padStart(5, '0')).join('').match(/.{8}/g).map((b) => parseInt(b, 2)));
  const step = () => Math.floor(Date.now() / 30000), code = (a, d = 0) => T.hotp(a.secret, step() + d);
  const fresh = (a) => { sql('UPDATE two_factor SET last_step = 0 WHERE license_id = ?', a.id); return code(a); };
  const spent = (a) => { sql('UPDATE two_factor SET last_step = ? WHERE license_id = ?', step() + 1, a.id); return code(a); };
  const wrong = (a) => ['000000', '111111', '222222', '333333', '444444'].find((c) => ![-1, 0, 1, 2].some((d) => code(a, d) === c));
  async function protect(a) {
    a.secret = fromBase32((await T.begin(a)).secret); a.codes = T.enable(a.id, code(a)).codes;
    return a;
  }
  /** Lo que lee la cámara del móvil en la pantalla: el QR tal como se ve. */
  function camera(png) {
    const f = path.join(os.tmpdir(), `s24-qr-${process.pid}-${++n}.png`); fs.writeFileSync(f, png);
    try { return execFileSync(ZBAR, ['-q', '--raw', f], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } finally { fs.rmSync(f); }
  }

  async function context({ lang = 'es', width = 1280, theme = 'light', token = null } = {}) {
    const c = await browser.newContext({ viewport: { width, height: width < 600 ? 800 : 900 }, isMobile: width < 600, hasTouch: width < 600, reducedMotion: 'reduce', serviceWorkers: 'block', locale: lang, permissions: ['clipboard-read', 'clipboard-write'], extraHTTPHeaders: { 'X-Forwarded-For': `10.78.0.${++ip}` } });
    await c.addInitScript(([tok, l, th]) => { try { if (tok && !sessionStorage.getItem('visto')) { sessionStorage.setItem('nokfi_session_token', tok); sessionStorage.setItem('visto', '1'); } localStorage.setItem('nokfi_lang', l); localStorage.setItem('nokfi_theme', th); localStorage.setItem('nokfi.news.2026-10-invoicing', '1'); } catch { /* nada */ } }, [token, lang, theme]);
    return c;
  }
  async function open(url, o) {
    const p = await (await context(o)).newPage(); p.setDefaultTimeout(8000);
    p.on('console', (m) => { if (m.type() === 'error' && !/net::ERR|status of (400|401|403|409|429)/.test(m.text())) errors.push(`${url}: ${m.text().slice(0, 200)}`); });
    p.on('pageerror', (e) => errors.push(`${url}: ${e.message}`));
    await p.goto(demo.webUrl + url, { waitUntil: 'networkidle' });
    return p;
  }
  const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: !await p.getByRole('dialog').count() }); };
  const fits = (p) => p.evaluate(() => ({
    over: Math.max(...[document.documentElement, ...document.querySelectorAll('[role=dialog] .overflow-y-auto')].map((e) => e.scrollWidth - e.clientWidth)),
    raw: (document.body.innerText.match(/\b(login|config|common|errors)\.[a-zA-Z_]{2,}|\{\w+\}/g) || []).join()
  }));
  async function look(p, name) {
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); // la ventana, ya pintada
    const r = await fits(p); await shot(p, name);
    if (AXE) {
      await p.addScriptTag({ path: AXE });
      a11y.push(...(await p.evaluate(async () => (await window.axe.run({ include: [document.querySelector('[role=dialog]') || document.documentElement], exclude: [['a[href="/app/ayuda"]']] /* «Ayuda» junto a la versión: de antes */ }, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }, resultTypes: ['violations'] })).violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${v.id}×${v.nodes.length} ${v.nodes[0].html.slice(0, 160)}`))).map((f) => `${name}: ${f}`));
    }
    return r.over <= 0 && !r.raw ? '' : `${name} ${JSON.stringify(r)}`;
  }
  const focused = (p) => p.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.labels?.[0]?.innerText || document.activeElement?.innerText || document.activeElement?.tagName);
  const session = (p) => p.evaluate(() => sessionStorage.getItem('nokfi_session_token'));
  const verified = (token) => fetch(`${demo.webUrl}/api/auth/verify`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } }).then((r) => r.status);
  const mails = (a) => S.mails.filter((m) => m.to[0] === a.email);
  async function mail(a, has) { for (let i = 0; i < 60; i++) { const m = mails(a).find((x) => has.test(x.html)); if (m) return m.html.match(has)[1]; await new Promise((r) => setTimeout(r, 25)); } throw new Error(`no llega el correo a ${a.email}`); }
  const seen = (loc) => loc.waitFor({ timeout: 4000 }).then(() => true, () => false);
  async function fillLogin(p, a, pass = PASS) {
    await p.locator('input[type=email]').fill(a.email); await p.locator('#login-key').fill(a.key); await p.locator('input[type=password]').fill(pass); await p.keyboard.press('Enter');
  }
  const codeTitle = (p, l = 'es') => p.getByRole('heading', { name: tr(l, 'login.codeTitle') });
  /** `where`: la página, o la ventana abierta. */
  const type = async (where, label, text) => { const f = where.getByLabel(es(label), { exact: true }); await f.fill(text); await f.press('Enter'); };

  /* ── A. Activarla ── */
  async function turnOn() {
    const a = await account(), other = db.createSession(a.id, '127.0.0.1').token;
    const p = await open('/app/configuracion?s=seguridad', { token: a.token }), box = p.getByRole('dialog');
    await p.getByRole('button', { name: es('config.twoFactor.turnOn') }).click();
    check('A pide primero la contraseña, con el cursor ya en su campo', await focused(p) === es('config.currentPassword') && await seen(box.getByText(es('config.twoFactor.setupPassword'))), await focused(p));
    await type(box, 'config.currentPassword', 'mala');
    check('A con la contraseña mal, lo dice y no enseña nada', await seen(box.getByText(es('config.wrongPassword'))) && !await box.locator('img').count());
    await type(box, 'config.currentPassword', PASS);
    const qr = box.getByRole('img', { name: es('config.twoFactor.qrAlt') }); await qr.waitFor();
    const secret = (await box.locator('code').innerText()).trim(), uri = `otpauth://totp/Nokfi:${encodeURIComponent(a.email)}?secret=${secret.replace(/ /g, '')}&issuer=Nokfi`; a.secret = fromBase32(secret);
    if (fs.existsSync(ZBAR)) check('A el QR se lee con la cámara: la cuenta y el mismo secreto que se enseña para escribirlo a mano', camera(await qr.screenshot()) === uri);
    await box.getByRole('button', { name: es('common.copy') }).click();
    check('A el secreto se copia sin espacios, y el cursor está en el campo del código', await p.evaluate(() => navigator.clipboard.readText()) === secret.replace(/ /g, ''));
    // Sin capturas: una de página entera deja de simular el móvil.
    const m = await open('/app/configuracion?s=seguridad', { token: (await account()).token, width: 360 }), sheet = m.getByRole('dialog'), inApp = (w) => w.getByRole('link', { name: es('config.twoFactor.openApp') }).isVisible();
    await m.getByRole('button', { name: es('config.twoFactor.turnOn') }).click(); await type(sheet, 'config.currentPassword', PASS); await sheet.locator('img').waitFor();
    check('A en el móvil sale «Abrir en mi app», y el teclado no salta encima; en el ordenador no sale', await inApp(sheet) && await m.evaluate(() => document.activeElement.tagName) === 'DIV' && !await inApp(box)); await m.context().close();
    await type(box, 'config.twoFactor.firstCode', wrong(a));
    check('A con el primer código mal, lo dice y no se activa', await seen(box.getByText(es('errors.two_factor_invalid'))) && !Sec.twoFactorOf(a.id));
    sql("UPDATE two_factor SET created_at = datetime('now', '-11 minutes') WHERE license_id = ?", a.id); await type(box, 'config.twoFactor.firstCode', code(a));
    check('A si se tarda más de 10 minutos, vuelve a la contraseña y lo dice', await seen(box.getByText(es('errors.two_factor_expired'))) && await seen(box.getByText(es('config.twoFactor.setupPassword'))) && !Sec.twoFactorOf(a.id));
    await type(box, 'config.currentPassword', PASS); await qr.waitFor(); a.secret = fromBase32(await box.locator('code').innerText());
    await p.route('**/two-factor/enable', async (r) => { await new Promise((x) => setTimeout(x, 300)); await r.continue(); });
    const good = code(a); await type(box, 'config.twoFactor.firstCode', `${good.slice(0, 3)} ${good.slice(3)}`); await p.keyboard.press('Escape'); // a mitad del envío no se cierra
    await box.getByRole('heading', { name: es('config.twoFactor.codesTitle') }).waitFor();
    const codes = await box.getByRole('listitem').allInnerTexts();
    check('A con el código bueno (pegado con un espacio en medio) se activa, salen 10 códigos y las demás sesiones se cierran', !!Sec.twoFactorOf(a.id) && new Set(codes).size === 10 && codes.every((c) => /^[0-9a-z]{4}(-[0-9a-z]{4}){2}$/.test(c)) && await verified(other) === 401 && await verified(a.token) === 200, codes.join());
    await p.keyboard.press('Escape'); const warned = await seen(box.getByText(es('config.twoFactor.saveFirst')));
    await p.mouse.click(5, 5); await box.getByRole('button', { name: es('common.close') }).click(); await box.getByRole('button', { name: es('config.twoFactor.done') }).click();
    check('A sin marcar la casilla, los códigos no se cierran ni con Escape, ni pulsando fuera, ni con la aspa, ni con «Terminar»', warned && await box.getByRole('listitem').count() === 10);
    const [file] = await Promise.all([p.waitForEvent('download'), box.getByRole('button', { name: es('common.download') }).click()]), text = fs.readFileSync(await file.path(), 'utf8');
    await box.getByRole('button', { name: es('common.copy') }).click();
    check('A se descargan, con el correo de la cuenta, y se copian', file.suggestedFilename() === 'nokfi-2fa.txt' && codes.every((c) => text.includes(c)) && text.includes(a.email) && await p.evaluate(() => navigator.clipboard.readText()) === codes.join('\n'), text);
    await box.getByRole('checkbox').check(); await box.getByRole('button', { name: es('config.twoFactor.done') }).click();
    check('A al terminar queda «Activada», con los códigos que quedan, y dice que las demás sesiones se han cerrado', await seen(p.getByText(es('config.twoFactor.on'), { exact: true })) && await seen(p.getByText(es('config.twoFactor.left', { n: 10 }))) && await seen(p.getByText(es('config.twoFactor.turnedOn'))) && !await box.count());
    check('A y avisa por correo', !!await mail(a, /(códigos de recuperación)/));
    await p.context().close();
  }

  /* ── B. Entrar ── */
  async function signIn() {
    const a = await protect(await account()), p = await open('/login?next=/app/desistir'), field = p.getByLabel(es('login.codeLabel'));
    await fillLogin(p, a); await codeTitle(p).waitFor();
    check('B con la contraseña buena pide el código, con el cursor en su campo, y todavía no hay sesión', await focused(p) === es('login.codeLabel') && !await session(p));
    await p.getByRole('button', { name: es('login.blockedBack') }).click();
    check('B «Volver» deja el correo y la clave como estaban', await p.locator('input[type=email]').inputValue() === a.email && await p.locator('#login-key').inputValue() === a.key);
    await p.locator('input[type=password]').press('Enter'); await codeTitle(p).waitFor();
    await type(p, 'login.codeLabel', wrong(a));
    check('B con un código malo, lo dice, vacía el campo y deja el cursor en él', await seen(p.getByText(es('errors.two_factor_invalid'))) && await field.inputValue() === '' && await focused(p) === es('login.codeLabel') && !await session(p));
    await type(p, 'login.codeLabel', spent(a));
    check('B con uno ya usado dice que espere al siguiente', await seen(p.getByText(es('errors.two_factor_used'))) && !await session(p));
    const good = fresh(a); await type(p, 'login.codeLabel', `${good.slice(0, 3)} ${good.slice(3)}`); await p.waitForURL('**/app/desistir');
    check('B con el bueno entra, en la página a la que iba', !!await session(p)); await p.context().close();

    const q = await open('/login'), rec = q.getByLabel(es('login.recoveryLabel')); await fillLogin(q, a); await codeTitle(q).waitFor();
    await q.getByRole('button', { name: es('login.noPhone') }).focus(); await q.keyboard.press('Enter');
    check('B «No tengo el móvil» pide un código de recuperación y dice a dónde escribir si tampoco se tienen', await focused(q) === es('login.recoveryLabel') && await q.getByRole('link', { name: 'soporte@nokfi.app' }).isVisible(), await focused(q));
    await type(q, 'login.recoveryLabel', 'aaaa-bbbb-cccc');
    check('B con uno que no existe, lo dice y no lo borra, para poder corregirlo', await seen(q.getByText(es('login.recoveryInvalid'))) && await rec.inputValue() === 'aaaa-bbbb-cccc');
    await q.getByRole('button', { name: es('login.usePhone') }).click(); check('B y se puede volver al código de la app', await focused(q) === es('login.codeLabel'));
    await q.getByRole('button', { name: es('login.noPhone') }).click(); await type(q, 'login.recoveryLabel', a.codes[0].toUpperCase().replace(/-/g, ' ')); await q.waitForURL('**/app/home');
    check('B con uno bueno entra, aunque se escriba en mayúsculas y con espacios, y se gasta', !!await session(q) && Sec.codesLeft(a.id) === 9);
    await q.context().close();

    const c = await protect(await account()), w = await open('/login'); await fillLogin(w, c); await codeTitle(w).waitFor();
    sql("INSERT INTO auth_failures (license_id, kind, fails, last_at) VALUES (?, 'code_login', 7, ?)", c.id, Date.now()); await type(w, 'login.codeLabel', fresh(c));
    check('B tras muchos fallos seguidos dice cuántos minutos hay que esperar', await seen(w.getByText(es('errors.too_many_attempts', { n: 2 }))) && !await session(w));
    db.setPasswordHash(c.id, 'otra'); sql('DELETE FROM auth_failures WHERE license_id = ?', c.id); await type(w, 'login.codeLabel', fresh(c));
    check('B si la contraseña ha cambiado mientras tanto, vuelve a pedirla', await seen(w.getByText(es('login.invalidCredentials'))) && await focused(w) === es('login.password'), await focused(w));
    await w.context().close();
  }

  /* ── C. Por el correo ── */
  async function byEmail() {
    const a = await protect(await account()), was = db.getLicenseById(a.id).password_hash, hash = () => db.getLicenseById(a.id).password_hash, p = await open('/reset-password');
    await p.locator('#rp-email').fill(a.email); await p.locator('#rp-key').fill(a.key); await p.keyboard.press('Enter');
    await p.goto(`${demo.webUrl}/reset-password?token=${await mail(a, /reset-password\?token=([\w-]+)/)}`, { waitUntil: 'networkidle' });
    await p.locator('#rp-new').fill(NEW); await p.locator('#rp-confirm').fill(NEW); await p.keyboard.press('Enter'); await codeTitle(p).waitFor();
    check('C el enlace para restablecer la contraseña no basta: pide el código y todavía no cambia nada', hash() === was && !await session(p) && await focused(p) === es('login.codeLabel'));
    await type(p, 'login.codeLabel', wrong(a)); const still = await seen(p.getByText(es('errors.two_factor_invalid')));
    await type(p, 'login.codeLabel', fresh(a)); await p.waitForURL('**/app/home');
    check('C un código malo no gasta el enlace; con el bueno se cambia y se entra', still && hash() !== was && !!await session(p)); await p.context().close();

    const q = await open('/recuperar'), mid = hash(); await q.locator('#rec-email').fill(a.email); await q.keyboard.press('Enter');
    await q.getByLabel(es('recovery.codePlaceholder')).fill(await mail(a, />\s*(\d{6})\s*</)); await q.keyboard.press('Enter');
    await q.getByRole('button', { name: es('recovery.changePwdTitle') }).click(); await q.locator('#rec-pwd').fill(PASS); await q.locator('#rec-confirm').fill(PASS); await q.keyboard.press('Enter'); await codeTitle(q).waitFor();
    { // El código copiado del correo con un espacio o un salto en medio entra entero
      const r = await open('/recuperar'); await r.locator('#rec-email').fill('nadie@example.com'); await r.keyboard.press('Enter');
      const box = r.locator('input[autocomplete=one-time-code]'); await box.waitFor(); await box.focus(); await r.keyboard.insertText(' 123 456 ');
      check('C recuperar: un código pegado con espacios entra entero', await box.inputValue() === '123456', await box.inputValue()); await r.context().close();
    }
    check('C recuperar la cuenta con el código del correo, tampoco', hash() === mid && !await session(q)); await shot(q, 'C-recuperar');
    await q.getByRole('button', { name: es('login.noPhone') }).click(); await type(q, 'login.recoveryLabel', a.codes[1]); await q.waitForURL('**/app/home');
    check('C con un código de recuperación, sí', hash() !== mid && !!await session(q)); await q.context().close();
  }

  /* ── D. Códigos nuevos, y quitarla ── */
  async function manage() {
    const a = await protect(await account()), p = await open('/app/configuracion?s=seguridad', { token: a.token }), box = p.getByRole('dialog'), both = async (c) => { await box.getByLabel(es('config.currentPassword')).fill(PASS); await type(box, 'config.twoFactor.anyCode', c); };
    sql("UPDATE two_factor_codes SET used_at = 'x' WHERE rowid IN (SELECT rowid FROM two_factor_codes WHERE license_id = ? LIMIT 7)", a.id); await p.reload({ waitUntil: 'networkidle' });
    check('D cuando quedan pocos códigos se avisa', await seen(p.getByText(es('config.twoFactor.left', { n: 3 })))); await shot(p, 'D-pocos');
    await p.getByRole('button', { name: es('config.twoFactor.newCodes') }).click(); await both(wrong(a));
    check('D para crear otros hacen falta la contraseña y un código bueno', await seen(box.getByText(es('errors.two_factor_invalid'))) && Sec.codesLeft(a.id) === 3);
    await both(fresh(a)); await box.getByRole('heading', { name: es('config.twoFactor.codesTitle') }).waitFor(); const codes = await box.getByRole('listitem').allInnerTexts();
    await box.getByRole('checkbox').check(); await box.getByRole('button', { name: es('config.twoFactor.done') }).click();
    check('D salen 10 nuevos y los de antes dejan de valer', codes.length === 10 && !codes.includes(a.codes[9]) && Sec.codesLeft(a.id) === 10 && await seen(p.getByText(es('config.twoFactor.left', { n: 10 }))));
    await p.getByRole('button', { name: es('config.twoFactor.turnOff') }).click(); await both(codes[0]);
    check('D quitarla: con la contraseña y un código de recuperación, y vuelve a ofrecer activarla', await seen(p.getByText(es('config.twoFactor.turnedOff'))) && await seen(p.getByRole('button', { name: es('config.twoFactor.turnOn') })) && !Sec.twoFactorOf(a.id) && !await box.count());
    await p.context().close();
  }

  /* ── E. La contraseña otra vez ── */
  async function again() {
    const a = await account(), long = () => sql("UPDATE sessions SET confirmed_at = '2026-01-01T00:00:00.000Z' WHERE license_id = ?", a.id); long();
    const p = await open('/app/dev/claves', { token: a.token }), box = p.getByRole('dialog'), make = () => p.getByRole('button', { name: es('config.api.create') }).click();
    await p.getByLabel(es('config.api.namePlaceholder')).fill('n8n'); await make(); await box.getByRole('heading', { name: es('config.confirmTitle') }).waitFor();
    check('E crear una clave de API, si hace rato que se entró, pide la contraseña', await focused(p) === es('config.currentPassword') && !listApiKeys(a.id).length); await shot(p, 'E-confirmar');
    await p.keyboard.press('Escape'); await box.waitFor({ state: 'detached' });
    check('E si se cancela no se crea, no sale ningún error y lo escrito sigue ahí', !listApiKeys(a.id).length && !await p.getByRole('alert').count() && await p.getByLabel(es('config.api.namePlaceholder')).inputValue() === 'n8n');
    await make(); await type(box, 'config.currentPassword', 'mala'); const no = await seen(box.getByText(es('config.wrongPassword'))); await type(box, 'config.currentPassword', PASS);
    check('E con la contraseña buena se crea sin tener que volver a pulsar', no && await seen(p.getByText(es('config.api.createdOnce'))) && listApiKeys(a.id).length === 1 && !await box.count());
    await p.goto(`${demo.webUrl}/app/configuracion?s=datos`, { waitUntil: 'networkidle' }); const get = () => p.getByRole('button', { name: es('config.data.download') }).click();
    const [quick] = await Promise.all([p.waitForEvent('download'), get()]);
    check('E durante los 10 minutos siguientes no la vuelve a pedir', quick.suggestedFilename() === 'nokfi-mis-datos.json' && !await box.count());
    long(); await get(); await box.waitFor(); const [d] = await Promise.all([p.waitForEvent('download'), type(box, 'config.currentPassword', PASS)]);
    check('E descargar los datos, igual', JSON.parse(fs.readFileSync(await d.path(), 'utf8')).account.email === a.email);
    long(); await get(); await box.waitFor(); await box.getByRole('button', { name: es('common.cancel') }).click(); await box.waitFor({ state: 'detached' });
    check('E y si se cancela, no pasa nada', !await p.getByRole('alert').count() && await p.getByRole('button', { name: es('config.data.download') }).isEnabled());
    long(); await get(); await box.waitFor(); db.deleteSessionsForLicense(a.id); await type(box, 'config.currentPassword', PASS); await p.waitForURL('**/login**');
    a.token = db.createSession(a.id, '127.0.0.1').token; long(); await p.evaluate((t) => sessionStorage.setItem('nokfi_session_token', t), a.token);
    await p.goto(`${demo.webUrl}/app/configuracion?s=datos`, { waitUntil: 'networkidle' }); await get();
    check('E si la sesión se cierra mientras pregunta, al volver a entrar funciona otra vez', await seen(box)); await p.context().close();
  }

  /* ── F. Lo que entra sin contraseña ── */
  async function access() {
    const a = await account(), live = createApiKey(a.id, 'n8n').key; createApiKey(a.id, 'web'); connect(a); createApiKey(a.id, 'probar', { mode: 'test' });
    const p = await open('/app/configuracion?s=seguridad', { token: a.token }), box = p.getByRole('dialog'), main = p.locator('main'), uses = () => fetch(`${demo.webUrl}/api/v1/usage`, { headers: { Authorization: `Bearer ${live}` } }).then((r) => r.status);
    check('F dice cuántas claves y apps entran sin contraseña (las de prueba no), con enlace a cada lista', /Claves de API: 2\b/.test(await main.innerText()) && /Apps conectadas: 1\b/.test(await main.innerText()) && await main.locator('a[href="/app/dev/claves"], a[href="/app/dev/agentes"]').count() === 2 && !await p.getByText(es('config.access.changed')).count());
    await main.getByLabel(es('config.currentPassword')).first().fill(PASS); await main.getByLabel(es('config.newPassword')).fill(NEW); await main.getByLabel(es('login.confirmPassword')).fill(NEW); await p.keyboard.press('Enter');
    check('F al cambiar la contraseña avisa de que siguen entrando, y siguen', await seen(p.getByText(es('config.access.changed'))) && await uses() === 200); await shot(p, 'F-contrasena');
    await p.getByRole('button', { name: es('config.access.cut') }).click(); await box.getByRole('button', { name: es('common.cancel') }).click(); const kept = await uses();
    await p.getByRole('button', { name: es('config.access.cut') }).click(); await box.getByRole('button', { name: es('config.access.cut') }).click();
    check('F «Cortar todas» lo confirma antes, las corta y el bloque desaparece', kept === 200 && await seen(p.getByText(es('config.access.done'))) && await uses() === 401 && !await p.getByRole('heading', { name: es('config.access.title') }).count());
    await p.context().close();
    const none = await account(), q = await open('/app/configuracion?s=seguridad', { token: none.token }); await q.getByRole('button', { name: es('config.twoFactor.turnOn') }).waitFor();
    check('F sin claves ni apps, no sale', !await q.getByRole('heading', { name: es('config.access.title') }).count());
    await q.route('**/api/security', (r) => r.abort()); await q.reload({ waitUntil: 'networkidle' }); const down = await seen(q.getByRole('button', { name: es('common.retry') })) && await q.getByLabel(es('config.newPassword')).isVisible();
    await q.unroute('**/api/security'); await q.getByRole('button', { name: es('common.retry') }).click();
    check('F si no carga, se puede reintentar y lo demás sigue ahí', down && await seen(q.getByRole('button', { name: es('config.twoFactor.turnOn') }))); await q.context().close();
  }

  try {
    await Promise.all([turnOn(), signIn(), byEmail(), manage(), again(), access()]);
    /* ── G. Seis idiomas ── */
    await Promise.all(VIEWS.map(async ([lang, width, theme]) => {
      const t = (k, v) => tr(lang, k, v), wrongs = [], o = { lang, width, theme }, tag = `${lang}-${width}-${theme}`, a = await account(); createApiKey(a.id, 'n8n'); connect(a);
      const p = await open('/app/configuracion?s=seguridad', { ...o, token: a.token }), box = p.getByRole('dialog'), go = (k, where = p) => where.getByRole('button', { name: t(k), exact: true }).click(), see = async (name) => wrongs.push(await look(p, `G-${name}-${tag}`));
      await p.getByRole('button', { name: t('config.twoFactor.turnOn') }).waitFor(); await see('1-seguridad');
      await go('config.access.cut'); await box.getByText(t('config.access.cutText')).waitFor(); await see('2-cortar'); await p.keyboard.press('Escape');
      await go('config.twoFactor.turnOn'); await box.locator('input[type=password]').fill(PASS); await p.keyboard.press('Enter');
      const qr = box.getByRole('img', { name: t('config.twoFactor.qrAlt') }); await qr.waitFor(); await see('3-qr'); await qr.scrollIntoViewIfNeeded();
      const secret = (await box.locator('code').innerText()).trim(); a.secret = fromBase32(secret);
      const uri = `otpauth://totp/Nokfi:${encodeURIComponent(a.email)}?secret=${secret.replace(/ /g, '')}&issuer=Nokfi`, read = fs.existsSync(ZBAR) ? camera(await qr.screenshot()) : uri;
      const inApp = await box.getByRole('link', { name: t('config.twoFactor.openApp') }).isVisible(), href = await box.locator('a[href^="otpauth:"]').getAttribute('href');
      await box.getByLabel(t('config.twoFactor.firstCode')).fill(wrong(a)); await p.keyboard.press('Enter'); await box.getByText(t('errors.two_factor_invalid')).waitFor(); await see('4-qr-fallo');
      await box.getByLabel(t('config.twoFactor.firstCode')).fill(code(a)); await p.keyboard.press('Enter'); await box.getByText(t('config.twoFactor.codesOnce')).waitFor();
      await p.keyboard.press('Escape'); await box.getByText(t('config.twoFactor.saveFirst')).waitFor(); await see('5-codigos');
      const codes = await box.getByRole('listitem').allInnerTexts(); await box.getByRole('checkbox').check(); await go('config.twoFactor.done', box); await p.getByText(t('config.twoFactor.on'), { exact: true }).waitFor(); await see('6-activada');
      await go('config.twoFactor.turnOff'); await box.getByText(t('config.twoFactor.offText')).waitFor(); await see('7-quitar'); await p.context().close();
      const q = await open('/login', o); await fillLogin(q, a); await codeTitle(q, lang).waitFor(); wrongs.push(await look(q, `G-8-codigo-${tag}`));
      await q.getByRole('button', { name: t('login.noPhone') }).click(); await q.getByLabel(t('login.recoveryLabel')).fill('aaaa-bbbb-cccc'); await q.keyboard.press('Enter'); await q.getByText(t('login.recoveryInvalid')).waitFor(); wrongs.push(await look(q, `G-9-recuperacion-${tag}`));
      await q.getByLabel(t('login.recoveryLabel')).fill(codes[3]); await q.keyboard.press('Enter'); await q.waitForURL('**/app/home'); await q.context().close();
      check(`G ${tag}: todas las pantallas caben y están traducidas, el QR se lee y «abrir en mi app» sale solo en el móvil`, !wrongs.some(Boolean) && read === uri && href === uri && inApp === width < 768, JSON.stringify([wrongs.filter(Boolean), read === uri, href === uri, inApp]));
    }));
    if (AXE) check('G sin fallos graves de accesibilidad', !a11y.length, [...new Set(a11y)].join('\n'));
    check('ningún error en la consola del navegador', !errors.length, [...new Set(errors)].slice(0, 6).join('\n'));
  } catch (e) { bad++; log(`❌ se ha parado: ${e.stack}`); }
  finally { await browser.close(); demo.close(); }
  log(`\n${ok} OK, ${bad} fallos`);
  process.exit(bad ? 1 : 0);
})();
