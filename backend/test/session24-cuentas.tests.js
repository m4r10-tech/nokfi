/**
 * test/session24-cuentas.tests.js — S24, bloque 3: quién entra en una cuenta, y la verificación en dos pasos.
 *   A1   la sesión de una cuenta bloqueada por impago solo sirve para pagar
 *   A2   la clave de licencia no viaja al entrar
 *   A3   fallos seguidos de cada cuenta: se espera, no se bloquea
 *   A4   descargar los datos y crear una clave de API piden la contraseña si hace rato que se puso
 *   A5   qué sigue entrando al cambiar la contraseña, y cortarlo
 *   A6   avisos por correo
 *   A7   los límites por dirección cuentan juntas las IPv6 de una misma conexión
 *   A12  un enlace o un código se gasta una vez
 *   A17  lo que se cambia desde administración cierra lo de antes
 */
'use strict';

const crypto = require('crypto'), fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
const { spawn } = require('child_process');
const Database = require('better-sqlite3');
const fakeStripe = require('./fixtures/stripe-falso');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const PASS = 'S24cPass!x', NEW = 'S24cOtra!y', BAD = 'mala-clave-1';
const LOGIN = '/api/auth/login', RESET = '/api/auth/confirm-password-reset', RECOVER = '/api/auth/confirm-recovery', SETUP = '/api/security/two-factor/setup', ENABLE = '/api/security/two-factor/enable';

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const fromBase32 = (s) => Buffer.from([...s.replace(/ /g, '')].map((c) => B32.indexOf(c).toString(2).padStart(5, '0')).join('').match(/.{8}/g).map((b) => parseInt(b, 2)));

module.exports = async function session24CuentasTests({ call, check, getDB }) {
  const db = require('../db/database'), S = require('../db/security'), T = require('../services/twoFactor'), signIn = require('../services/signIn');
  const { createApiKey, revokeApiKey } = require('../db/apikeys'), O = require('../db/oauth');
  const { securityNotice, LANGS } = require('../utils/securityEmails'), { ipKey } = require('../utils/rateLimit');
  const St = fakeStripe('s24c'), sql = (q, ...x) => getDB().prepare(q).run(...x), one = (q, ...x) => getDB().prepare(q).get(...x);

  /* Todo lo que el servidor escribe mientras duran estas pruebas: al final se mira que no haya ningún secreto. */
  const written = [], realWrite = process.stdout.write, realErr = process.stderr.write;
  process.stdout.write = function (x, ...r) { written.push(String(x)); return realWrite.call(process.stdout, x, ...r); };
  process.stderr.write = function (x, ...r) { written.push(String(x)); return realErr.call(process.stderr, x, ...r); };

  let n = 0, ip = 0;
  const api = (method, p, { body, auth } = {}) => call(method, p, { body, auth, headers: { 'X-Forwarded-For': `10.24.4.${(ip++ % 250) + 1}` } });
  const get = (p, auth) => api('GET', p, { auth }), post = (p, body, auth) => api('POST', p, { body, auth });
  const statuses = (list) => list.map((r) => r.status).join();

  // La contraseña, con un hash barato (el coste va escrito en él): aquí se comprueba cientos de veces.
  const salt = Buffer.from('sal-de-pruebas');
  const cheap = (pass) => ['scrypt', 16, 8, 1, salt.toString('base64'), crypto.scryptSync(pass, salt, 32, { N: 16, r: 8, p: 1 }).toString('base64')].join('$');
  function account({ email = `s24c-${++n}@example.com`, plan = 'pro', pass = PASS } = {}) {
    const l = db.createLicense({ email, plan });
    if (pass) db.setPasswordHash(l.id, cheap(pass));
    return { id: l.id, email, key: l.key, token: db.createSession(l.id, '127.0.0.1').token };
  }
  const login = (a, o) => post(LOGIN, { email: a.email, license_key: a.key, password: PASS, ...o });
  const activate = (a, o) => post('/api/auth/activate', { email: a.email, license_key: a.key, password: PASS, ...o });
  const block = (a) => { sql("UPDATE licenses SET status = 'suspended', blocked_reason = 'payment_failed' WHERE id = ?", a.id); db.deleteSessionsForLicense(a.id); };
  const sessions = (a) => one('SELECT COUNT(*) c FROM sessions WHERE license_id = ?', a.id).c;
  const hashOf = (a) => db.getLicenseById(a.id).password_hash;
  const events = (a, name) => one('SELECT COUNT(*) c FROM audit_log WHERE license_id = ? AND event = ?', a.id, name).c;
  const link = (a, purpose = 'password_reset') => db.createResetToken(a.id, purpose, 30).token;
  const noKey = (a, ...list) => list.every((r) => !JSON.stringify(r.data).includes(a.key));
  /** Deja apuntados N fallos seguidos, el último hace `s` segundos. */
  const setFails = (a, kind, fails, s = 0) => sql('INSERT OR REPLACE INTO auth_failures (license_id, kind, fails, last_at) VALUES (?, ?, ?, ?)', a.id, kind, fails, Date.now() - s * 1000);
  const failsOf = (a, kind) => one('SELECT fails FROM auth_failures WHERE license_id = ? AND kind = ?', a.id, kind)?.fails || 0;
  /** Los correos a esa cuenta; salen sin esperar, así que se les da un momento. */
  async function mails(a, count = 1) {
    const mine = () => St.S.mails.filter((m) => m.to[0] === a.email);
    for (let i = 0; i < 40 && mine().length < count; i++) await wait(5);
    return mine();
  }

  /* La app del móvil. Un código vale una vez: `fresh` hace como si el último usado fuera de hace rato. */
  const code = (a, d = 0) => T.hotp(a.secret, Math.floor(Date.now() / 30000) + d);
  const fresh = (a) => { sql('UPDATE two_factor SET last_step = 0 WHERE license_id = ?', a.id); return code(a); };
  const wrong = (a) => ['000000', '111111', '222222', '333333', '444444'].find((c) => ![-1, 0, 1, 2].some((d) => code(a, d) === c));
  async function protect(a) {
    a.secret = fromBase32((await post(SETUP, { password: PASS }, a.token)).data.secret);
    a.codes = (await post(ENABLE, { code: code(a) }, a.token)).data.codes;
    return a;
  }
  const needsCode = (r) => r.status === 200 && JSON.stringify(r.data) === '{"two_factor_required":true}';

  try {
    /* ═══ A1 — la sesión de una cuenta bloqueada ═══ */
    const old = new Database(':memory:');
    old.exec(`CREATE TABLE licenses (id INTEGER PRIMARY KEY, status TEXT); INSERT INTO licenses VALUES (1, 'active'), (2, 'suspended');
      CREATE TABLE sessions (id INTEGER PRIMARY KEY, token TEXT, license_id INTEGER, expires_at TEXT); INSERT INTO sessions (token, license_id) VALUES ('a', 1), ('b', 2);`);
    S.runSecuritySchema(old);
    const migrated = old.prepare('SELECT token, scope, confirmed_at FROM sessions').all();
    old.prepare("INSERT INTO sessions (token, license_id, scope) VALUES ('c', 2, 'resume')").run();
    S.runSecuritySchema(old);
    const again = old.prepare('SELECT token FROM sessions ORDER BY token').all().map((r) => r.token).join();
    old.close();
    check('S24 A1: al actualizar se cierran las sesiones de cuentas bloqueadas y las demás siguen; en los arranques siguientes no se toca nada',
      () => JSON.stringify(migrated) === '[{"token":"a","scope":"full","confirmed_at":null}]' && again === 'a,c');

    const doors = (token) => Promise.all([get('/api/profile', token), get('/api/me/export', token), get('/api/security', token), post('/api/keys', { name: 'x' }, token), post('/api/auth/verify', {}, token), post('/api/auth/reveal-key', { password: PASS }, token), post('/api/auth/change-password', { current_password: PASS, new_password: NEW }, token)]);
    const late = account(); block(late);
    const inLate = await login(late), resume = inLate.data.resume_token, row = one('SELECT scope, expires_at FROM sessions WHERE license_id = ?', late.id);
    const hours = (Date.parse(row.expires_at) - Date.now()) / 36e5, shut = await doors(resume);
    check('S24 A1: la sesión de una cuenta bloqueada dura 2 horas y no abre nada de la cuenta', () => inLate.status === 403 && row.scope === 'resume' && hours > 1.9 && hours <= 2 && shut.every((r) => r.status === 401 || r.status === 403));
    St.on('POST checkout/sessions', { id: 'cs_s24c', url: 'https://checkout.stripe.test/x' }); St.on('GET subscriptions/sub_s24c', St.sub('sub_s24c'));
    const pay = await post('/api/payments/stripe/resume-checkout', { plan: 'pro' }, resume);
    const paid = await St.webhook(St.event('checkout.session.completed', { id: 'cs_s24c', object: 'checkout.session', mode: 'subscription', customer: 'cus_s24c', subscription: 'sub_s24c', amount_total: 2000, metadata: { plan: 'pro', resume_license_id: String(late.id) } }));
    const afterPay = await doors(resume);
    check('S24 A1: con ella se paga y, al pagar, se cierra: ese token ya no abre nada y se entra con la contraseña',
      () => pay.status === 200 && paid.status === 200 && db.getLicenseById(late.id).status === 'active' && afterPay.every((r) => r.status === 401) && sessions(late) === 0);
    const other = account(); block(other);
    const resume2 = (await login(other)).data.resume_token;
    sql("UPDATE licenses SET status = 'active', blocked_reason = NULL WHERE id = ?", other.id);
    const stillShut = await doors(resume2);
    check('S24 A1: aunque la cuenta se active por otro camino, esa sesión sigue sin abrir nada', () => stillShut.every((r) => r.status === 401) && stillShut[0].data.error === 'session_invalid' && hashOf(other) === cheap(PASS));
    await post('/api/auth/logout', {}, resume2);
    check('S24 A1: y se puede cerrar', () => sessions(other) === 0);

    const root = path.join(__dirname, '..');
    const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.name === 'node_modules' || f.name === 'test' ? [] : f.isDirectory() ? files(path.join(dir, f.name)) : f.name.endsWith('.js') ? [path.join(dir, f.name)] : []));
    const using = (re) => files(root).filter((f) => re.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(root, f)).sort().join();
    check('S24: solo services/signIn.js abre sesiones', () => using(/\bcreateSession\b/) === 'db/database.js,services/signIn.js');
    check('S24 A7: todos los límites de peticiones salen de utils/rateLimit.js', () => using(/require\(['"]express-rate-limit['"]\)/) === 'utils/rateLimit.js');

    /* ═══ A2 — la clave de licencia ═══ */
    const first = account({ pass: null }), act = await activate(first), inFirst = await login(first), seenIn = await post('/api/auth/verify', {}, inFirst.data.token);
    const reveal = await post('/api/auth/reveal-key', { password: PASS }, inFirst.data.token);
    check('S24 A2: ni al activar, ni al entrar, ni al comprobar la sesión viaja la clave de licencia; con la contraseña se puede ver',
      () => statuses([act, inFirst, seenIn, reveal]) === '201,200,200,200' && noKey(first, act, inFirst, seenIn) && reveal.data.key === first.key);
    check('S24: sin verificación en dos pasos, entrar responde lo de siempre', () => Object.keys(inFirst.data).join() === 'success,token,expires_at,license' && inFirst.data.success === true);

    /* ═══ A3 — fallos seguidos ═══ */
    const a3 = account(), bad = [];
    for (let i = 0; i < 5; i++) bad.push(await login(a3, { password: BAD }));
    const early = await login(a3), left = early.data.retry_after, badEarly = await login(a3, { password: BAD });
    check('S24 A3: cinco contraseñas malas seguidas, cada una desde una dirección → hay que esperar 30 segundos, aunque la siguiente sea la buena',
      () => bad.every((r) => r.status === 401 && r.data.error === 'invalid_credentials') && early.status === 429 && early.data.error === 'too_many_attempts' && left > 25 && left <= 30 && early.headers['retry-after'] === String(left));
    check('S24 A3: mientras se espera no se cuentan más fallos', () => badEarly.status === 429 && failsOf(a3, 'login') === 5);
    const inside = await post('/api/auth/reveal-key', { password: PASS }, a3.token);
    check('S24 A3: al dueño que ya está dentro no le afecta', () => inside.status === 200);
    setFails(a3, 'login', 5, 31);
    const sixth = await login(a3, { password: BAD }), then = S.waitLeft(a3.id, 'login');
    setFails(a3, 'login', 6, 61);
    const back = await login(a3);
    check('S24 A3: pasada la espera se puede probar otra vez; otro fallo la dobla y un acierto pone la cuenta a cero', () => sixth.status === 401 && then > 55 && then <= 60 && back.status === 200 && failsOf(a3, 'login') === 0);
    const waits = (kind, list) => list.map((f) => { setFails(a3, kind, f); return S.waitLeft(a3.id, kind); }).join();
    check('S24 A3: la espera llega como mucho a 15 minutos con la contraseña y a una hora con el código', () => waits('login', [4, 5, 6, 7, 9, 10, 500]) === '0,30,60,120,480,900,900' && waits('code_login', [4, 5, 10, 11, 12, 500]) === '0,30,960,1920,3600,3600');
    setFails(a3, 'login', 9, 25 * 3600); S.addFailure(a3.id, 'login');
    const dayLater = failsOf(a3, 'login');
    setFails(a3, 'login', 9, 23 * 3600); S.addFailure(a3.id, 'login');
    check('S24 A3: un día sin fallar y se empieza de cero', () => dayLater === 1 && failsOf(a3, 'login') === 10);
    const stranger = await login({ ...a3, key: 'AAAA-BBBB-CCCC-DDDD' });
    check('S24 A3: con una clave que no existe no se dice nada distinto', () => stranger.status === 401 && stranger.data.error === 'invalid_credentials');
    setFails(a3, 'login', 9);
    const reset3 = await post(RESET, { token: link(a3), new_password: NEW });
    check('S24 A3: quien ya no puede esperar cambia la contraseña por correo y entra al momento', () => reset3.status === 200 && !!reset3.data.token && failsOf(a3, 'login') === 0);

    const gate = account(); setFails(gate, 'session', 5);
    const gates = await Promise.all([post('/api/auth/reveal-key', { password: PASS }, gate.token), post('/api/auth/change-password', { current_password: PASS, new_password: NEW }, gate.token),
      post('/api/security/confirm', { password: PASS }, gate.token), post(SETUP, { password: PASS }, gate.token), api('DELETE', '/api/me', { auth: gate.token, body: { password: PASS } })]);
    check('S24 A3: con la sesión abierta, todo lo que pide la contraseña comparte la misma espera', () => gates.every((r) => r.status === 429 && r.data.error === 'too_many_attempts') && hashOf(gate) === cheap(PASS));
    const gateLogin = await login(gate);
    check('S24 A3: y no estorba para entrar', () => gateLogin.status === 200);

    /* ═══ A4 — la contraseña reciente ═══ */
    const a4 = account(), asks = () => Promise.all([get('/api/me/export', a4.token), post('/api/keys', { name: 'n8n' }, a4.token)]);
    const confirmedAt = (v) => sql('UPDATE sessions SET confirmed_at = ? WHERE license_id = ?', v, a4.id), ago = (min) => new Date(Date.now() - min * 60e3).toISOString();
    const justIn = await asks(); confirmedAt(ago(9)); const nine = await asks();
    confirmedAt(ago(11)); const eleven = await asks(), rest = await Promise.all([get('/api/profile', a4.token), get('/api/keys', a4.token), get('/api/security', a4.token)]);
    confirmedAt(null); const never = await asks();
    check('S24 A4: descargar los datos y crear una clave de API piden la contraseña si hace más de 10 minutos que se puso', () => statuses([...justIn, ...nine]) === '200,201,200,201' && [...eleven, ...never].every((r) => r.status === 403 && r.data.error === 'confirm_required'));
    check('S24 A4: lo demás no la pide', () => statuses(rest) === '200,200,200');
    const a4b = db.createSession(a4.id, '127.0.0.1').token; confirmedAt(ago(11));
    const badConfirm = await post('/api/security/confirm', { password: BAD }, a4.token), still = await asks(), confirm = await post('/api/security/confirm', { password: PASS }, a4.token), open = await asks();
    check('S24 A4: al ponerla se puede seguir; con una mala, no', () => badConfirm.status === 401 && statuses(still) === '403,403' && confirm.data.success === true && statuses(open) === '200,201');
    const otherSession = await get('/api/me/export', a4b);
    check('S24 A4: vale para la sesión que la puso, no para las demás', () => otherSession.status === 403);

    /* ═══ A5 — lo que entra sin contraseña ═══ */
    const a5 = account(), connect = (mode) => O.createConnection({ license_id: a5.id, mode, name: 'Claude', client: { client_id: 'https://claude.example/c', client_name: 'Claude' }, redirect_domain: 'claude.example', scope: 'nokfi:read', resource: 'x' });
    const live = createApiKey(a5.id, 'n8n').key, trial = createApiKey(a5.id, 'probar', { mode: 'test' }).key;
    revokeApiKey(a5.id, createApiKey(a5.id, 'vieja').id);
    connect('live'); connect('live'); connect('test');
    const usage = async () => statuses([await get('/api/v1/usage', live), await get('/api/v1/usage', trial)]);
    const change = await post('/api/auth/change-password', { current_password: PASS, new_password: NEW }, a5.token), before5 = await usage(), view5 = await get('/api/security', a5.token);
    check('S24 A5: al cambiar la contraseña se dice cuántas claves y apps siguen entrando (sin contar las de prueba ni las quitadas), y no se cortan solas',
      () => JSON.stringify(change.data) === '{"success":true,"keys":1,"apps":2}' && before5 === '200,200' && view5.data.keys === 1 && view5.data.apps === 2 && view5.headers['cache-control'] === 'no-store');
    const cut = await api('DELETE', '/api/security/access', { auth: a5.token }), after5 = await usage(), view5b = await get('/api/security', a5.token);
    check('S24 A5: cortarlas las desactiva todas a la vez; las de prueba siguen', () => JSON.stringify(cut.data) === '{"success":true,"keys":1,"apps":2,"webhooks":0}' && after5 === '401,200' && view5b.data.keys === 0 && view5b.data.apps === 0 && O.listConnections(a5.id).length === 1);

    /* ═══ A6 — avisos por correo ═══ */
    const KINDS = ['password', 'key', 'app', 'on', 'off', 'support_off', 'codes', 'code_used', 'code_failed'], polyglot = account(), sentBefore = St.S.mails.length;
    for (const lang of LANGS) { db.upsertCompanyProfile(polyglot.id, { lang }); for (const kind of KINDS) securityNotice(polyglot, kind, { name: '<b>Mi "app"</b>', keys: 3, apps: 1, left: 7 }); }
    const notices = await mails(polyglot, 54), of = (kind) => notices.filter((_, i) => i % KINDS.length === KINDS.indexOf(kind));
    check('S24 A6: los nueve avisos están en los seis idiomas y no les falta ningún dato', () => LANGS.join() === 'es,en,fr,de,it,pl' && notices.length === 54 && KINDS.every((k) => new Set(of(k).map((m) => m.subject)).size === 6)
      && notices.every((m, i) => m.html.includes(`lang="${LANGS[Math.floor(i / KINDS.length)]}"`) && !/\{\w+\}|undefined|null|NaN/.test(m.html + m.subject) && m.html.includes('soporte@nokfi.app') && m.html.includes('/recuperar')));
    check('S24 A6: sin enlaces ni botones, y el nombre de una clave o de una app no puede colar código', () => notices.every((m) => !/<a\b|href|<button|<img|<b>/i.test(m.html)) && [...of('key'), ...of('app')].every((m) => m.html.includes('&lt;b&gt;Mi &quot;app&quot;&lt;/b&gt;')));
    check('S24 A6: el de la contraseña dice cuántas claves y apps siguen entrando', () => of('password').every((m) => m.html.includes(': 3. ') && m.html.includes(': 1. ')));
    const a6 = account(), local = account({ email: 's24c-local@nokfi.local' });
    await post('/api/keys', { name: 'n8n' }, a6.token); await post('/api/keys', { name: 'probar', mode: 'test' }, a6.token); await post('/api/auth/change-password', { current_password: PASS, new_password: NEW }, a6.token);
    await post('/api/keys', { name: 'n8n' }, local.token);
    const got = await mails(a6, 3); await wait(20);
    check('S24 A6: llegan al crear una clave de verdad y al cambiar la contraseña; no con una clave de prueba ni a una cuenta de pruebas', () => got.length === 2 && got.some((m) => m.html.includes('«n8n»')) && got.some((m) => /contraseña .*ha cambiado/.test(m.subject)) && !St.S.mails.some((m) => m.to[0] === local.email) && St.S.mails.length > sentBefore);
    St.S.mailFails = true;
    const noMail = await post('/api/auth/change-password', { current_password: NEW, new_password: PASS }, a6.token);
    await wait(20); St.S.mailFails = false;
    check('S24 A6: si el correo falla, lo hecho está hecho', () => noMail.status === 200 && hashOf(a6) !== cheap(NEW));
    db.clearPasswordAndSessions(first.id);
    const byForce = await activate(first, { password: NEW }), told = await mails(first);
    check('S24 A6: una contraseña nueva después de que soporte quitara la de antes también se avisa; la primera de una cuenta nueva, no', () => byForce.status === 201 && told.length === 1 && /contraseña/.test(told[0].subject));

    /* ═══ A7 — IPv6 ═══ */
    check('S24 A7: una IPv4 cuenta sola y las IPv6 de un mismo bloque /64, juntas', () => ipKey('203.0.113.9') === '203.0.113.9' && ipKey('::ffff:203.0.113.9') === '203.0.113.9'
      && ['2001:db8:24:c::1', '2001:0DB8:24:c:ffff:1:2:3', '2001:db8:24:c:0:0:0:1', '2001:db8:24:c::1%eth0'].every((x) => ipKey(x) === '2001:db8:24:c::/64') && ipKey('2001:db8:24:d::1') !== ipKey('2001:db8:24:c::1') && ipKey('::1') === '0:0:0:0::/64' && ipKey(undefined) === '');
    const left6 = async (address) => Number((await call('POST', '/api/auth/verify', { body: {}, headers: { 'X-Forwarded-For': address } })).headers['ratelimit-remaining']);
    const v6 = [await left6('2001:db8:24:e::1'), await left6('2001:db8:24:e:9:9:9:9'), await left6('2001:db8:24:f::1')];
    check('S24 A7: cambiar de dirección dentro del mismo bloque no da un cupo nuevo', () => v6[1] === v6[0] - 1 && v6[2] === v6[0]);

    /* ═══ A12 — de un solo uso ═══ */
    const a12 = account(), used = link(a12), taken = [db.consumeResetToken(used, 'password_reset'), db.consumeResetToken(used, 'password_reset')], otp = db.createOtp(a12.email).code;
    const otps = [db.verifyOtp(a12.email, otp), db.verifyOtp(a12.email, otp)];
    check('S24 A12: un enlace o un código del correo se gasta una vez', () => taken[0]?.license_id === a12.id && taken[1] === null && otps[0].ok === true && otps[1].ok === false);
    const recovery = link(a12, 'recovery'), badKey = await post(RECOVER, { recovery_token: recovery, license_key: a3.key, new_password: NEW }), goodKey = await post(RECOVER, { recovery_token: recovery, license_key: a12.key, new_password: NEW }), reused = await post(RECOVER, { recovery_token: recovery, license_key: a12.key, new_password: PASS });
    check('S24 A12: al recuperar, una clave mal elegida no obliga a empezar de nuevo; y después de cambiar la contraseña ya no vale', () => badKey.data.error === 'license_key_mismatch' && goodKey.status === 200 && noKey(a12, goodKey) && reused.status === 400 && hashOf(a12).startsWith('scrypt$65536$'));

    /* ═══ A17 — administración ═══ */
    const admin = (method, a, more = '', body) => api(method, `/api/admin/licenses/${a.id}${more}`, { auth: 'admin', body });
    const alive = (a, t) => [sessions(a), !!db.peekResetToken(t, 'password_reset')].join();
    const a17 = account(), l17 = link(a17), otp17 = db.createOtp(a17.email).code, sameEmail = await admin('PUT', a17, '', { email: a17.email.toUpperCase(), notes: 'x' }), sameAlive = alive(a17, l17);
    const moved = await admin('PUT', a17, '', { email: 's24c-nuevo@example.com' }), movedAlive = alive(a17, l17);
    check('S24 A17: cambiar el correo cierra las sesiones y anula los enlaces y códigos pedidos con el de antes; si es el mismo, no', () => sameEmail.status === 200 && sameAlive === '1,true' && moved.status === 200 && movedAlive === '0,false' && db.verifyOtp(a17.email, otp17).ok === false);
    const b17 = account(), lb = link(b17); setFails(b17, 'login', 9);
    const setPw = await admin('POST', b17, '/set-password', { password: NEW }), setAlive = alive(b17, lb), entered = await login(b17, { password: NEW }), lb2 = link(b17), resetPw = await admin('POST', b17, '/reset-password');
    check('S24 A17: poner o quitar la contraseña, también; y con la nueva se entra sin esperar', () => setPw.status === 200 && setAlive === '0,false' && entered.status === 200 && resetPw.status === 200 && alive(b17, lb2) === '0,false');

    /* ═══ Verificación en dos pasos ═══ */
    const rfc = Buffer.from('12345678901234567890'), VECTORS = { 59: '287082', 1111111109: '081804', 1111111111: '050471', 1234567890: '005924', 2000000000: '279037', 20000000000: '353130' };
    check('S24 2FA: da los códigos del estándar (RFC 6238)', () => Object.entries(VECTORS).every(([t, c]) => T.hotp(rfc, Math.floor(t / 30)) === c));

    /* ── Activarla ── */
    const m = account(), m2 = db.createSession(m.id, '127.0.0.1').token;
    const noPass = await post(SETUP, { password: BAD }, m.token), setup = await post(SETUP, { password: PASS }, m.token), setup2 = await post(SETUP, { password: PASS }, m.token);
    m.secret = fromBase32(setup2.data.secret);
    const svg = Buffer.from(setup2.data.qr.split(',')[1], 'base64').toString(), halfway = await login(m);
    check('S24 2FA: para activarla hace falta la contraseña, y da el QR, el código a mano y el enlace para la app', () => noPass.status === 401 && setup.status === 200 && setup2.data.secret !== setup.data.secret && /^([A-Z2-7]{4} ){7}[A-Z2-7]{4}$/.test(setup2.data.secret) && m.secret.length === 20
      && setup2.data.uri === `otpauth://totp/Nokfi:${encodeURIComponent(m.email)}?secret=${setup2.data.secret.replace(/ /g, '')}&issuer=Nokfi` && setup2.data.qr.startsWith('data:image/svg+xml;base64,') && svg.startsWith('<svg') && !/script|href|url\(/i.test(svg) && setup2.headers['cache-control'] === 'no-store');
    check('S24 2FA: a medio activar no protege nada ni deja a nadie fuera', () => halfway.status === 200 && !!halfway.data.token);
    const badOn = await post(ENABLE, { code: wrong(m) }, m.token), offYet = await get('/api/security', m.token), on = await post(ENABLE, { code: ` ${code(m).slice(0, 3)} ${code(m).slice(3)} ` }, m.token);
    m.codes = on.data.codes;
    const [mine, others] = [await get('/api/profile', m.token), await get('/api/profile', m2)], viewOn = await get('/api/security', m.token);
    check('S24 2FA: con un código malo no se activa; con uno bueno (también con espacios), sí', () => badOn.status === 400 && badOn.data.error === 'two_factor_invalid' && offYet.data.two_factor.enabled === false && on.status === 200 && on.data.success === true);
    check('S24 2FA: da 10 códigos de recuperación distintos, y se cierran las demás sesiones menos esta', () => m.codes.length === 10 && new Set(m.codes).size === 10 && m.codes.every((c) => /^[0-9a-hjkmnp-tv-z]{4}(-[0-9a-hjkmnp-tv-z]{4}){2}$/.test(c)) && mine.status === 200 && others.status === 401);
    check('S24 2FA: la cuenta dice que la tiene, desde cuándo y cuántos códigos quedan', () => viewOn.data.two_factor.enabled === true && viewOn.data.two_factor.codes_left === 10 && Math.abs(Date.parse(viewOn.data.two_factor.since) - Date.now()) < 60e3);
    const setupOn = await post(SETUP, { password: PASS }, m.token), enableOn = await post(ENABLE, { code: code(m, 1) }, m.token);
    check('S24 2FA: activada, no se puede empezar otra vez por encima', () => setupOn.status === 409 && enableOn.status === 409 && setupOn.data.error === 'two_factor_on' && T.verify(m.id, fresh(m)).ok === true);
    const slow = account(); slow.secret = fromBase32((await post(SETUP, { password: PASS }, slow.token)).data.secret);
    sql("UPDATE two_factor SET created_at = datetime('now', '-11 minutes') WHERE license_id = ?", slow.id);
    const tooLate = await post(ENABLE, { code: code(slow) }, slow.token), cleaned = S.cleanPendingTwoFactor();
    check('S24 2FA: lo que se deja a medias caduca a los 10 minutos y se borra; lo activado, no', () => tooLate.status === 400 && tooLate.data.error === 'two_factor_expired' && cleaned === 1 && !one('SELECT 1 FROM two_factor WHERE license_id = ?', slow.id) && !!S.twoFactorOf(m.id));
    const twin = account({ email: m.email }), twinSetup = await post(SETUP, { password: PASS }, twin.token);
    check('S24 2FA: con dos cuentas en el mismo correo, en la app se distinguen por el final de la clave', () => decodeURIComponent(twinSetup.data.uri).includes(`Nokfi:${m.email} (${twin.key.slice(-4)})?`));

    /* ── Entrar ── */
    db.deleteSessionsForLicense(m.id);
    const ask = await login(m), badCode = await login(m, { code: wrong(m) }), noCodeNoPass = await login(m, { password: BAD }), badPass = await login(m, { password: BAD, code: fresh(m) }), unspent = one('SELECT last_step FROM two_factor WHERE license_id = ?', m.id).last_step, noSession = sessions(m), good = await login(m, { code: fresh(m) });
    check('S24 2FA: con la contraseña buena se pide el código, sin dar nada más ni abrir ninguna sesión', () => needsCode(ask) && badCode.status === 401 && badCode.data.error === 'two_factor_invalid' && noSession === 0);
    check('S24 2FA: sin la contraseña, un código bueno no sirve ni se gasta, y no se dice que la cuenta la tiene', () => [badPass, noCodeNoPass].every((r) => r.status === 401 && r.data.error === 'invalid_credentials') && unspent === 0);
    check('S24 2FA: con los dos se entra', () => good.status === 200 && !!good.data.token && noKey(m, good) && sessions(m) === 1);
    const failsBefore = failsOf(m, 'code_login'), replay = await login(m, { code: code(m) });
    check('S24 2FA: el mismo código no vale dos veces, se dice, y no cuenta como fallo', () => replay.status === 401 && replay.data.error === 'two_factor_used' && failsBefore === 0 && failsOf(m, 'code_login') === 0);
    const atOnce = fresh(m), race = await Promise.all([login(m, { code: atOnce }), login(m, { code: atOnce }), login(m, { code: atOnce })]);
    check('S24 2FA: tres veces a la vez con el mismo código → entra una', () => race.filter((r) => r.status === 200).length === 1 && race.filter((r) => r.data.error === 'two_factor_used').length === 2);
    const realNow = Date.now, T0 = 18e11, at = (d) => { sql('UPDATE two_factor SET last_step = 0 WHERE license_id = ?', m.id); Date.now = () => T0; try { return T.verify(m.id, T.hotp(m.secret, T0 / 30000 + d)).ok; } finally { Date.now = realNow; } };
    check('S24 2FA: vale el código de ahora, el de antes y el siguiente; ninguno más', () => [-2, -1, 0, 1, 2].map(at).join() === 'false,true,true,true,false');
    const neighbour = await protect(account());
    const crossed = await login(m, { code: code(neighbour, 1) }), crossedRec = await login(m, { code: neighbour.codes[0] });
    check('S24 2FA: los códigos de una cuenta no valen en otra', () => crossed.status === 401 && crossedRec.status === 401 && S.codesLeft(neighbour.id) === 10);
    S.clearFailures(m.id, 'code_login');

    /* ── Códigos de recuperación ── */
    const [c0, c1, c2] = m.codes, rec = await login(m, { code: c0 }), rec2 = await login(m, { code: c0 }), sloppy = await login(m, { code: ` ${c1.toUpperCase().replace(/-/g, ' ').replace(/0/g, 'O').replace(/1/g, 'l')} ` }), viewLeft = await get('/api/security', rec.data.token);
    const recMails = (await mails(m, 3)).filter((x) => /código de recuperación/.test(x.subject));
    check('S24 2FA: un código de recuperación entra una vez y se avisa por correo de los que quedan', () => rec.status === 200 && rec2.status === 401 && viewLeft.data.two_factor.codes_left === 8 && recMails.length === 2 && recMails[0].html.includes('Códigos que te quedan: 9.') && events(m, 'TWO_FACTOR_RECOVERY_USED') === 2);
    check('S24 2FA: da igual escribirlo en mayúsculas, con espacios o con una «O» por un cero', () => sloppy.status === 200);

    /* ── Restablecer, recuperar y activar: no cambia nada hasta que el código es bueno ── */
    const rl = link(m), pw = hashOf(m), alive1 = sessions(m), r1 = await post(RESET, { token: rl, new_password: NEW }), r2 = await post(RESET, { token: rl, new_password: NEW, code: wrong(m) });
    const untouched = hashOf(m) === pw && sessions(m) === alive1 && !!db.peekResetToken(rl, 'password_reset'), r3 = await post(RESET, { token: rl, new_password: NEW, code: fresh(m) }), r4 = await post(RESET, { token: rl, new_password: PASS, code: fresh(m) });
    check('S24 2FA: restablecer la contraseña por correo también pide el código, y sin él ni cambia nada ni se gasta el enlace', () => needsCode(r1) && r2.status === 401 && untouched && r3.status === 200 && !!r3.data.token && noKey(m, r3) && hashOf(m) !== pw && sessions(m) === 1 && r4.status === 400);
    db.setPasswordHash(m.id, cheap(PASS));
    const rt = link(m, 'recovery'), body = { recovery_token: rt, license_key: m.key, new_password: NEW }, q1 = await post(RECOVER, body), q2 = await post(RECOVER, { ...body, code: wrong(m) }), untouched2 = hashOf(m) === cheap(PASS) && !!db.peekResetToken(rt, 'recovery'), q3 = await post(RECOVER, { ...body, code: c2 });
    check('S24 2FA: recuperar la cuenta también, y vale un código de recuperación', () => needsCode(q1) && q2.status === 401 && untouched2 && q3.status === 200 && !!q3.data.token && noKey(m, q3));
    const free = await post(RECOVER, { recovery_token: link(m, 'recovery'), license_key: twin.key, new_password: NEW });
    check('S24 2FA: con dos cuentas en el mismo correo, solo se pide en la que la tiene', () => free.status === 200 && !!free.data.token && !needsCode(free));
    db.clearPasswordAndSessions(m.id);
    const p1 = await activate(m), p2 = await activate(m, { code: wrong(m) }), noPw = hashOf(m), p3 = await activate(m, { code: fresh(m) });
    check('S24 2FA: si soporte quita la contraseña, para poner otra sigue haciendo falta el código', () => needsCode(p1) && p2.status === 401 && noPw === null && p3.status === 201 && noKey(m, p3));
    block(m); db.setPasswordHash(m.id, null); sql('UPDATE licenses SET password_hash = NULL WHERE id = ?', m.id);
    const b1 = await activate(m), stillNone = hashOf(m), b2 = await activate(m, { code: fresh(m) });
    check('S24 2FA: y en una cuenta bloqueada por impago, igual', () => needsCode(b1) && stillNone === null && b2.status === 403 && !!b2.data.resume_token);
    sql("UPDATE licenses SET status = 'active', blocked_reason = NULL WHERE id = ?", m.id); db.setPasswordHash(m.id, cheap(PASS)); db.deleteSessionsForLicense(m.id);
    const l2 = db.getLicenseById(m.id), tries = [{}, { codeCheckedFor: neighbour.id }, { codeCheckedFor: m.id }].map((q) => { try { return !!signIn.openSession({ ip: '', ...q }, l2).token; } catch { return 'no'; } });
    check('S24 2FA: aunque a una ruta se le olvide pedir el código, no se abre la sesión', () => tries.join() === 'no,no,true');

    /* ── Alguien prueba códigos ── */
    const g = await protect(account()), guesses = [];
    for (let i = 0; i < 5; i++) guesses.push(await login(g, { code: wrong(g) }));
    const locked = await login(g, { code: fresh(g) }), lockedRec = await login(g, { code: g.codes[0] }), askLocked = await login(g), viaMail = await post(RESET, { token: link(g), new_password: PASS, code: fresh(g) });
    const failMails = (await mails(g, 2)).filter((x) => /falla el código/.test(x.subject));
    check('S24 2FA: cinco códigos malos seguidos → a esperar, también con uno bueno, y se avisa al dueño una vez', () => statuses(guesses) === '401,401,401,401,401' && locked.status === 429 && locked.data.error === 'too_many_attempts' && lockedRec.status === 429 && S.codesLeft(g.id) === 10 && needsCode(askLocked) && failMails.length === 1);
    check('S24 2FA: quien sabe la contraseña no puede cerrarle al dueño el camino del correo', () => viaMail.status === 200 && !!viaMail.data.token);
    await post('/api/auth/change-password', { current_password: PASS, new_password: NEW }, viaMail.data.token);
    check('S24 2FA: cambiar la contraseña no da intentos nuevos con el código', () => failsOf(g, 'code_login') === 5 && S.waitLeft(g.id, 'code_login') > 0);

    /* ── Cambiar los códigos y quitarla ── */
    const k = await protect(account()), CODES = '/api/security/two-factor/codes', DISABLE = '/api/security/two-factor/disable';
    const refused = [await post(CODES, { password: BAD, code: fresh(k) }, k.token), await post(CODES, { password: PASS, code: wrong(k) }, k.token), await post(DISABLE, { password: BAD, code: fresh(k) }, k.token), await post(DISABLE, { password: PASS, code: wrong(k) }, k.token)], asked = await post(DISABLE, { password: PASS }, k.token);
    check('S24 2FA: para cambiar los códigos o quitarla hacen falta la contraseña y un código', () => statuses(refused) === '401,401,401,401' && needsCode(asked) && !!S.twoFactorOf(k.id) && S.codesLeft(k.id) === 10);
    const renewed = await post(CODES, { password: PASS, code: fresh(k) }, k.token), oldCode = await login(k, { code: k.codes[0] }), newCode = await login(k, { code: renewed.data.codes[0] });
    check('S24 2FA: con códigos nuevos, los de antes dejan de valer', () => renewed.status === 200 && renewed.data.codes.length === 10 && oldCode.status === 401 && newCode.status === 200);
    const gone = await post(DISABLE, { password: PASS, code: renewed.data.codes[1] }, k.token), plain = await login(k), offTwice = await post(DISABLE, { password: PASS, code: code(k) }, k.token), kMails = (await mails(k, 4)).map((x) => x.subject).join('|');
    check('S24 2FA: quitada, se entra solo con la contraseña y no queda ni el secreto ni los códigos', () => gone.data.success === true && !!plain.data.token && offTwice.status === 409 && offTwice.data.error === 'two_factor_off' && !one('SELECT 1 FROM two_factor WHERE license_id = ?', k.id) && !one('SELECT 1 FROM two_factor_codes WHERE license_id = ?', k.id));
    check('S24 2FA: de cada paso llega un correo', () => /pasos activada/.test(kMails) && /recuperación nuevos/.test(kMails) && /Se ha usado/.test(kMails) && /pasos quitada/.test(kMails));

    /* ── Cómo se guarda ── */
    const w = await protect(account()), stored = () => one('SELECT secret FROM two_factor WHERE license_id = ?', w.id).secret, sealed = stored(), hashes = getDB().prepare('SELECT code_hash FROM two_factor_codes WHERE license_id = ?').all(w.id).map((r) => r.code_hash);
    check('S24 2FA: en la base de datos el secreto va cifrado y de los códigos solo hay un hash', () => { const raw = Buffer.from(sealed, 'base64'); return raw.length === 48 && !raw.includes(w.secret) && hashes.length === 10 && hashes.every((h) => /^[0-9a-f]{64}$/.test(h)) && !w.codes.some((c) => hashes.join().includes(c.replace(/-/g, ''))); });
    sql('UPDATE two_factor SET secret = ? WHERE license_id = ?', sealed, neighbour.id);
    const copied = await login(neighbour, { code: code(w, 1) });
    check('S24 2FA: el secreto copiado a otra cuenta no vale', () => copied.status === 401);
    const exported = await get('/api/me/export', w.token), text = JSON.stringify(exported.data), b32 = (await post(SETUP, { password: PASS }, account().token)).data.secret.replace(/ /g, '');
    check('S24 2FA: al descargar mis datos sale si la tengo y desde cuándo, nada más', () => exported.status === 200 && exported.data.account.two_factor.enabled === true && Object.keys(exported.data.account.two_factor).join() === 'enabled,since' && ![sealed, w.secret.toString('base64'), w.secret.toString('hex'), ...w.codes, ...hashes].some((x) => text.includes(x)) && b32.length === 32);
    sql('UPDATE two_factor SET secret = ? WHERE license_id = ?', Buffer.alloc(48, 7).toString('base64'), w.id);
    const lost = await login(w, { code: code(w, 1) }), saved = await login(w, { code: w.codes[0] });
    check('S24 2FA: si se pierde el secreto del servidor, se entra con un código de recuperación', () => lost.status === 401 && saved.status === 200 && !!saved.data.token);
    const bye = await api('DELETE', '/api/me', { auth: w.token, body: { password: PASS } });
    check('S24 2FA: al borrar la cuenta no queda nada', () => bye.status === 200 && ['two_factor', 'two_factor_codes', 'auth_failures', 'sessions'].every((t) => !one(`SELECT 1 FROM ${t} WHERE license_id = ?`, w.id)));

    /* ── Administración ── */
    const z = await protect(account()), sheet = await admin('GET', z), anon = await api('POST', `/api/admin/licenses/${z.id}/two-factor-off`, { auth: z.token }), keepOn = !!S.twoFactorOf(z.id);
    await admin('POST', z, '/set-password', { password: PASS });
    const keepOn2 = needsCode(await login(z)), removed = await admin('POST', z, '/two-factor-off'), twiceOff = await admin('POST', z, '/two-factor-off'), nobody = await admin('POST', { id: 999999 }, '/two-factor-off'), byPass = await login(z), zMails = await mails(z, 2);
    check('S24 2FA: administración ve si la tiene y puede quitarla; solo administración, y avisa al dueño', () => sheet.data.two_factor.enabled === true && [401, 403].includes(anon.status) && keepOn && removed.status === 200 && removed.data.two_factor.enabled === false && twiceOff.status === 409 && nobody.status === 404 && !!byPass.data.token && zMails.some((x) => x.html.includes('soporte quitó la verificación')) && events(z, 'TWO_FACTOR_OFF_BY_ADMIN') === 1);
    check('S24 2FA: poner otra contraseña desde administración no la quita', () => keepOn2);

    const log = written.join(''), audits = JSON.stringify(getDB().prepare('SELECT detail FROM audit_log').all());
    const secrets = [m, neighbour, g, k, w, z].flatMap((a) => [a.secret.toString('base64'), a.secret.toString('hex'), ...a.codes, a.token]).concat(setup2.data.secret, setup2.data.secret.replace(/ /g, ''), renewed.data.codes, PASS, NEW, BAD);
    check('S24: ni en los registros ni en el historial hay contraseñas, sesiones, secretos ni códigos', () => log.length > 1000 && !secrets.some((x) => log.includes(x) || audits.includes(x)));

    await production();
  } finally {
    process.stdout.write = realWrite; process.stderr.write = realErr;
    St.restore();
  }

  /* ── Con los límites de producción (10 intentos por dirección cada 15 minutos), equivocarse no deja a nadie en la calle ── */
  async function production() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nokfi-cuentas-')), port = Number(process.env.PORT) + 200, secret = 'a1b2c3d4'.repeat(8);
    const child = spawn(process.execPath, [path.join(__dirname, '../server.js')], {
      cwd: dir, stdio: 'ignore',
      env: { PATH: process.env.PATH, NODE_ENV: 'production', HOST: '127.0.0.1', PORT: String(port), DB_PATH: path.join(dir, 'p.db'), ADMIN_SECRET: secret, ALLOWED_ORIGINS: 'http://localhost:5173', BASE_URL: `http://localhost:${port}` }
    });
    const stop = () => child.kill('SIGKILL');
    process.once('exit', stop);
    const send = (method, p, body, auth, from = '198.51.100.40') => new Promise((resolve, reject) => {
      const data = body ? JSON.stringify(body) : '';
      const r = http.request({ host: '127.0.0.1', port, path: p, method, headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': from, 'Content-Length': Buffer.byteLength(data), ...(auth ? { Authorization: `Bearer ${auth}` } : {}) } }, (res) => {
        let b = ''; res.on('data', (d) => { b += d; }); res.on('end', () => { let j; try { j = JSON.parse(b); } catch { j = {}; } resolve({ status: res.statusCode, data: j }); });
      });
      r.on('error', reject); r.end(data);
    });
    try {
      let up = false;
      for (let i = 0; i < 100 && !up; i++) { up = await send('GET', '/health').then((r) => r.status === 200, () => false); if (!up) await wait(100); }
      const email = 's24c-prod@example.com', lic = await send('POST', '/api/admin/licenses', { email, plan: 'pro', password: PASS }, secret);
      const enter = (o, from) => send('POST', LOGIN, { email, license_key: lic.data.key, password: PASS, ...o }, null, from), token = (await enter()).data.token;
      const a = { secret: fromBase32((await send('POST', SETUP, { password: PASS }, token)).data.secret) };
      const on = await send('POST', ENABLE, { code: code(a) }, token), home = '198.51.100.41', steps = [];
      for (const o of [{ password: BAD }, {}, { code: wrong(a) }, { code: code(a, 1) }]) steps.push(await enter(o, home));
      check('S24 2FA, en producción: equivocarse una vez con la contraseña y otra con el código no deja fuera', () => up && on.status === 200 && statuses(steps) === '401,200,401,200' && needsCode(steps[1]) && !!steps[3].data.token);
      const more = []; for (let i = 0; i < 7; i++) more.push(await enter({}, home));
      check('S24 2FA, en producción: a los 10 intentos en 15 minutos desde la misma dirección, 429', () => statuses(more) === '200,200,200,200,200,200,429' && more[6].data.error === 'rate_limited');
    } finally {
      process.removeListener('exit', stop); stop();
      await new Promise((r) => (child.exitCode !== null || child.signalCode ? r() : child.once('exit', r)));
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
};
