/**
 * test/session24-fallos.tests.js — S24, repaso: los fallos que se habían visto y no se habían arreglado.
 *   volver     quien canceló y se le acabó el plan entra con su contraseña, paga y sigue con sus datos
 *   cobros     la reclamación automática: sin servicio de correo no se da por enviada, y solo escribe de día; si el dueño reclama a
 *              mano y lo dice, no escribe otra vez al mismo cliente
 *   banco      un ingreso que paga varias facturas
 *   email      cambiar el de la cuenta: confirmarlo, pararlo y que Stripe lo sepa
 *   impuesto   «ya lo he pagado»: la previsión y todo lo que sale de ella dejan de restarlo
 *   libro      si no caben todos los apuntes, se dice
 */
'use strict';

const crypto = require('crypto');
const fakeStripe = require('./fixtures/stripe-falso');

const PASS = 'S24fPass!x';

module.exports = async function session24FallosTests({ call, check, getDB }) {
  const db = require('../db/database'), B = require('../db/billing'), C = require('../services/collections'), Files = require('../services/files');
  const St = fakeStripe('s24f'), sql = (q, ...x) => getDB().prepare(q).run(...x), one = (q, ...x) => getDB().prepare(q).get(...x);
  let n = 0, ip = 0;
  const api = (method, p, body, auth) => call(method, p, { body, auth, headers: { 'X-Forwarded-For': `10.24.9.${(ip++ % 250) + 1}` } });
  const get = (p, auth) => api('GET', p, undefined, auth), post = (p, body, auth) => api('POST', p, body, auth);
  const salt = Buffer.from('sal-de-pruebas');
  const HASH = ['scrypt', 16, 8, 1, salt.toString('base64'), crypto.scryptSync(PASS, salt, 32, { N: 16, r: 8, p: 1 }).toString('base64')].join('$');
  function account({ sub = null, pass = true } = {}) {
    const l = db.createLicense({ email: `s24f-${++n}@example.com`, plan: 'pro' });
    if (pass) db.setPasswordHash(l.id, HASH);
    if (sub) db.updateSubscription(l.id, { billing_model: 'subscription', stripe_subscription_id: sub, stripe_customer_id: `cus_${sub}` });
    return { id: l.id, email: l.email, key: l.key, token: db.createSession(l.id, '127.0.0.1').token };
  }
  const lic = (a) => db.getLicenseById(a.id);
  const login = (a, password = PASS) => post('/api/auth/login', { email: a.email, license_key: a.key, password });
  const income = (a, x = {}) => Number(sql(`INSERT INTO ledger_entries (license_id, type, party_name, party_email, invoice_number, invoice_date, due_date, base, vat_rate, vat_amount, total, paid)
    VALUES (?, 'income', 'Cliente Tardón SL', ?, ?, '2026-01-01', '2026-01-31', 100, 21, 21, 121, 0)`, a.id, x.email || 'pagos@tardon.test', x.number || `T-${++n}`).lastInsertRowid);

  try {
    /* ═══ Volver después de cancelar ═══ */
    const ana = account({ sub: 'sub_ana' }); income(ana);
    await St.webhook(St.event('customer.subscription.deleted', { ...St.sub('sub_ana', { status: 'canceled' }), ended_at: St.now() }));
    const wrong = await login(ana, 'otra-cosa-1'), back = await login(ana), shut = await get('/api/ledger', back.data.resume_token);
    check('S24 volver: con el plan acabado y su contraseña se le ofrece pagar; ni con otra contraseña ni sin pagar se ve nada', () =>
      lic(ana).status === 'expired' && wrong.status === 401 && !wrong.data.resume_token && back.status === 403 && back.data.error === 'account_blocked' && back.data.reason === 'plan_ended' && !!back.data.resume_token && !back.data.token && [401, 403].includes(shut.status));
    St.on('POST checkout/sessions', { id: 'cs_ana2', url: 'https://checkout.stripe.test/x' }); St.on('GET subscriptions/sub_ana2', St.sub('sub_ana2', { plan: 'mini' })); St.on('DELETE subscriptions/sub_ana', { id: 'sub_ana' });
    const pay = await post('/api/payments/stripe/resume-checkout', { plan: 'mini' }, back.data.resume_token), made = St.sent('POST', 'checkout/sessions').pop()?.params || {};
    check('S24 volver: se cobra hoy, sin otros 14 días gratis, y para la misma cuenta', () => pay.status === 200 && made['metadata[resume_license_id]'] === String(ana.id) && made['line_items[0][price]'] === 'price_mini' && !Object.keys(made).some((k) => k.includes('trial')));
    const done = (id, a) => St.webhook(St.event('checkout.session.completed', { id: `cs_${id}`, object: 'checkout.session', mode: 'subscription', customer: `cus_${id}`, subscription: `sub_${id}`, amount_total: 500, metadata: { plan: 'mini', resume_license_id: String(a.id) } }));
    await done('ana2', ana);
    const again = await login(ana), book = await get('/api/ledger', again.data.token);
    check('S24 volver: al pagar entra con la misma clave y sus datos siguen; la suscripción vieja no queda cobrando', () =>
      again.status === 200 && lic(ana).status === 'active' && lic(ana).plan === 'mini' && lic(ana).stripe_subscription_id === 'sub_ana2' && book.data.entries.length === 1 && St.sent('DELETE', 'subscriptions/sub_ana').length === 1);
    await St.webhook(St.event('customer.subscription.deleted', { ...St.sub('sub_ana', { status: 'canceled' }), ended_at: St.now() }));
    check('S24 volver: y un aviso atrasado de la suscripción vieja no le cierra la nueva', () => lic(ana).status === 'active');

    const revoked = account(), held = account(), blank = account({ pass: false });
    sql("UPDATE licenses SET status = 'revoked' WHERE id = ?", revoked.id); sql("UPDATE licenses SET status = 'suspended' WHERE id = ?", held.id); sql("UPDATE licenses SET status = 'expired' WHERE id = ?", blank.id);
    const shutOut = [await login(revoked), await login(held), await login(blank)];
    const other = account(); sql("UPDATE licenses SET status = 'expired' WHERE id = ?", other.id); const pass = (await login(other)).data.resume_token; sql("UPDATE licenses SET status = 'revoked' WHERE id = ?", other.id);
    const late = await post('/api/payments/stripe/resume-checkout', { plan: 'mini' }, pass);
    check('S24 volver: una cuenta revocada, suspendida por soporte o sin contraseña no puede; tampoco si se revoca a medias', () => shutOut.every((r) => r.status === 401 && r.data.error === 'invalid_credentials' && !r.data.resume_token) && !!pass && late.status === 409);

    // Y si ha olvidado la contraseña: la pone nueva con el enlace del correo, o con el código, y pasa a pagar.
    const mailOf = (a, re) => St.S.mails.filter((m) => m.to[0] === a.email).map((m) => m.html.match(re)?.[1]).filter(Boolean).pop();
    const lost = account(); sql("UPDATE licenses SET status = 'expired' WHERE id = ?", lost.id);
    await post('/api/auth/request-password-reset', { email: lost.email, license_key: lost.key });
    const reset = await post('/api/auth/confirm-password-reset', { token: mailOf(lost, /token=([\w-]+)/), new_password: 'OtraPass!24' });
    const opens = await get('/api/ledger', reset.data.resume_token), enters = await login(lost, 'OtraPass!24');
    check('S24 volver: con la contraseña olvidada también; al ponerla pasa a pagar, y sin pagar no entra', () => reset.status === 200 && reset.data.account_blocked === true && reset.data.reason === 'plan_ended' && !reset.data.token && !!reset.data.resume_token && [401, 403].includes(opens.status) && enters.data.error === 'account_blocked');
    await post('/api/auth/request-recovery', { email: lost.email });
    const goneIn = await (async () => { const g = account(); sql("UPDATE licenses SET status = 'revoked', blocked_reason = 'payment_failed' WHERE id = ?", g.id); return login(g); })();
    const otp = await post('/api/auth/verify-recovery-otp', { email: lost.email, code: mailOf(lost, />\s*(\d{6})\s*</) }), rec = await post('/api/auth/confirm-recovery', { recovery_token: otp.data.recovery_token, license_key: lost.key, new_password: 'OtraMas!24' });
    const gone = account(); sql("UPDATE licenses SET status = 'revoked', blocked_reason = 'payment_failed' WHERE id = ?", gone.id); await post('/api/auth/request-recovery', { email: gone.email }); await post('/api/auth/request-password-reset', { email: gone.email, license_key: gone.key });
    check('S24 volver: y si tampoco tiene la clave, con el código; a una cuenta revocada no se le manda nada', () => otp.data.keys?.[0]?.key === lost.key && rec.data.account_blocked === true && !rec.data.token && !!rec.data.resume_token && !St.S.mails.some((m) => m.to[0] === gone.email) && goneIn.data.error === 'invalid_credentials');

    // Desistir, volver a contratar y desistir otra vez: la segunda vez también cierra.
    const W = require('../services/withdrawals'), eva = account({ sub: 'sub_eva1' }), at = (days) => new Date(Date.now() - days * 86400000).toISOString();
    B.setBilling(eva.id, { buyer: 'consumer', contract_at: at(5) });
    const w1 = await W.withdraw(lic(eva), { contract: 'plan', name: 'Eva Prueba', lang: 'es' }, '127.0.0.1');
    sql('UPDATE withdrawals SET created_at = ? WHERE license_id = ?', at(4), eva.id);
    St.on('GET subscriptions/sub_eva2', St.sub('sub_eva2')); await done('eva2', eva);
    const w2 = await W.withdraw(lic(eva), { contract: 'plan', name: 'Eva Prueba', lang: 'es' }, '127.0.0.1');
    check('S24 volver: quien desistió, volvió a contratar y desiste otra vez, cierra también el segundo contrato', () => w1.status === 200 && w2.status === 200 && lic(eva).status === 'expired' && one("SELECT COUNT(*) c FROM withdrawals WHERE license_id = ?", eva.id).c === 2);

    /* ═══ La reclamación automática de Cobros ═══ */
    const leo = account(), bill = income(leo); db.upsertCompanyProfile(leo.id, { auto_collections: 1 });
    const mine = () => St.S.mails.filter((m) => m.to[0] === 'pagos@tardon.test').length, noted = () => one("SELECT COUNT(*) c FROM reminders_sent WHERE license_id = ? AND deadline_key = ?", leo.id, `collect-${bill}`).c;
    const key = process.env.RESEND_API_KEY; delete process.env.RESEND_API_KEY;
    await C.runAutoCollections(new Date('2026-03-12T10:00:00Z')); const without = noted();
    process.env.RESEND_API_KEY = key;
    for (const h of ['00', '06', '19', '23']) await C.runAutoCollections(new Date(`2026-03-13T${h}:30:00Z`));
    const night = mine() + noted(); await C.runAutoCollections(new Date('2026-03-13T18:30:00Z'));
    check('S24 cobros: sin servicio de correo no se da por reclamado, de noche no se escribe a nadie y de día sale', () => without === 0 && night === 0 && mine() === 1 && noted() === 1);

    // Reclamar a mano y decir que sí: cuenta como el aviso que tocaba.
    const day = (d) => new Date(`${d}T10:00:00Z`), R = require('../services/automations/recipes'), E = require('../db/finance');
    const isa = account(), owed = income(isa), soon = income(isa, { email: 'otro@tardon.test' }); db.upsertCompanyProfile(isa.id, { auto_collections: 1 });
    const to = (m) => St.S.mails.filter((x) => x.to[0] === m).length, before = to('pagos@tardon.test');
    C.noteClaim(isa.id, E.getEntry(isa.id, owed), day('2026-02-10')); C.noteClaim(isa.id, E.getEntry(isa.id, owed), day('2026-02-10')); // dos clics: una vez
    const st = C.sentStages(isa.id)[owed]; C.noteClaim(isa.id, E.getEntry(isa.id, soon), day('2026-02-03')); // a los 3 días no tocaba ninguno
    await C.runAutoCollections(day('2026-02-12')); const quiet = to('pagos@tardon.test') === before && to('otro@tardon.test') === 0;
    const recipe = R.collectStage('2026-01-31', '2026-02-12', 7, 0, '2026-02-03');
    await C.runAutoCollections(day('2026-02-18')); const kept = to('otro@tardon.test'), firm = to('pagos@tardon.test') === before;
    await C.runAutoCollections(day('2026-03-05'));
    check('S24 cobros: si ya reclamó a mano, Nokfi no escribe otra vez esos días y sigue por el aviso siguiente', () => st === 1 && quiet && recipe === 0 && kept === 1 && firm && to('pagos@tardon.test') === before + 1 && C.sentStages(isa.id)[owed] === 2);
    const old40 = income(isa); for (const _ of [1, 2]) C.noteClaim(isa.id, E.getEntry(isa.id, old40), day('2026-03-15')); const twice = C.sentStages(isa.id)[old40];
    const said = await post(`/api/finance/receivables/${soon}/claimed`, {}, isa.token), alien = await post(`/api/finance/receivables/${soon}/claimed`, {}, leo.token), seen = (await get('/api/finance/receivables', isa.token)).data.pending.find((p) => p.id === soon);
    check('S24 cobros: la pantalla lo apunta y dice cuándo fue; la factura de otra cuenta, no', () => twice === 1 && said.status === 200 && alien.status === 404 && seen.last_claim === new Date().toISOString().slice(0, 10));

    /* ═══ Un ingreso que paga varias facturas ═══ */
    const Bank = require('../services/bank'), ada = account();
    const bill2 = (party, number, total, x = {}) => Number(sql("INSERT INTO ledger_entries (license_id, type, party_name, party_nif, invoice_number, invoice_date, base, vat_rate, vat_amount, total, paid) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, 0)", ada.id, x.type || 'income', party, x.nif || '', number, x.date || '2026-03-01', total, total).lastInsertRowid);
    const i1 = bill2('Bar Pepe', 'P-1', 121), i2 = bill2('Bar Pepe', 'P-2', 242.5), i3 = bill2('Bar Pepe', 'P-3', 60);
    bill2('Ferretería Luz', 'L-1', 303.5);
    const pay2 = (...rows) => post('/api/bank/import', { movements: rows.map(([date, amount, concept]) => ({ date, amount, concept })) }, ada.token);
    const rowOf = (d, concept) => d.movements.find((m) => m.concept === concept), ids = (m) => (m?.combo || []).map((e) => e.id).sort().join();
    let bank = (await pay2(['2026-03-10', 363.5, 'TRANSF BAR PEPE'])).data; const two = rowOf(bank, 'TRANSF BAR PEPE');
    check('S24 banco: 363,50 € de Bar Pepe son sus facturas de 121 y 242,50 €: se propone, y decide el dueño', () => two.group === 'doubt' && ids(two) === [i1, i2].join() && !two.candidates.length && !E.getEntry(ada.id, i1).paid);
    const part = await post('/api/bank/confirm', { items: [{ id: two.id, ledger_entry_ids: [i1, i3] }] }, ada.token), single = await post('/api/bank/confirm', { items: [{ id: two.id, ledger_entry_id: i1 }] }, ada.token), untouched = !E.getEntry(ada.id, i1).paid && !E.getEntry(ada.id, i3).paid;
    const yes = await post('/api/bank/confirm', { items: [{ id: two.id, ledger_entry_ids: [i1, i2] }] }, ada.token), paid = [i1, i2].map((i) => E.getEntry(ada.id, i));
    check('S24 banco: solo vale lo que se propuso; al confirmar quedan cobradas las dos con la fecha del banco', () => part.data.confirmed === 0 && single.data.confirmed === 0 && untouched && yes.data.confirmed === 1 && paid.every((e) => e.paid && String(e.paid_at).startsWith('2026-03-10')) && rowOf(yes.data, 'TRANSF BAR PEPE').group === 'done' && rowOf(yes.data, 'TRANSF BAR PEPE').combo.length === 2);
    await post(`/api/bank/${two.id}`, { action: 'restore' }, ada.token);
    const undone = [i1, i2].every((i) => !E.getEntry(ada.id, i).paid);
    await post('/api/bank/confirm', { items: [{ id: two.id, ledger_entry_ids: [i1, i2] }] }, ada.token); sql('DELETE FROM ledger_entries WHERE id = ?', i1);
    const half = rowOf((await get('/api/bank', ada.token)).data, 'TRANSF BAR PEPE'); await post(`/api/bank/${two.id}`, { action: 'restore' }, ada.token);
    check('S24 banco: deshacer las deja a las dos como estaban; si se borra una del libro, queda la otra', () => undone && half.group === 'done' && half.entry.id === i2 && !half.combo && !E.getEntry(ada.id, i2).paid);
    bill2('Bar Pepe', 'P-4', 50); bill2('Bar Pepe', 'P-5', 10); // 60 = P-3, y 50 + 10; 110 = 50 + 60, una sola; 302,5 = 242,5 + 60 y 242,5 + 50 + 10
    bank = (await pay2(['2026-03-11', 302.5, 'BAR PEPE DOS FORMAS'], ['2026-03-11', 363.5, 'SIN NOMBRE'], ['2026-03-11', -110, 'BAR PEPE SALIDA'], ['2026-02-01', 110, 'BAR PEPE ANTES'])).data;
    check('S24 banco: con dos combinaciones posibles, de clientes distintos, si sale dinero o si es anterior a las facturas, no se propone nada', () => ['BAR PEPE DOS FORMAS', 'SIN NOMBRE', 'BAR PEPE SALIDA', 'BAR PEPE ANTES'].every((c) => !rowOf(bank, c).combo));
    const many = Array.from({ length: 60 }, (_, i) => ({ id: i + 1, type: 'income', party_name: 'Muchas SL', party_nif: 'B1', invoice_number: `M${i}`, invoice_date: '2026-01-01', total: 100 + i * 7.13, paid: 0 })), t0 = Date.now();
    const heavy = Bank.classify(Array.from({ length: 300 }, (_, i) => ({ id: i + 1, date: '2026-03-01', amount: 5000 + i * 0.37, concept: 'MUCHAS', status: '' })), many, '2026-03-02');
    check('S24 banco: con muchísimas facturas no se queda pensando ni se inventa nada', () => Date.now() - t0 < 1500 && heavy.every((m) => !m.combo));

    const crowd = Array.from({ length: 2000 }, (_, i) => ({ id: i + 1, type: 'income', party_name: 'Una Sola SL', party_nif: 'B2', invoice_number: `U${i}`, invoice_date: '2026-01-01', total: 100 + i * 1.37, paid: 0 })), t1 = Date.now();
    Bank.classify(Array.from({ length: 1500 }, (_, i) => ({ id: i + 1, date: '2026-03-01', amount: 300 + i * 1.01, concept: `TRANSF ${i}`, status: '' })), crowd, '2026-03-02');
    const ms1 = Date.now() - t1; // sin los topes son más de 7 segundos con el servidor parado
    check(`S24 banco: 1.500 ingresos y 2.000 facturas pendientes del mismo cliente no paran el servidor (${ms1} ms)`, () => ms1 < 2500);
    const pair = [31.11, 42.22].map((total, i) => ({ id: 9000 + i, type: 'income', party_name: 'Dos SL', party_nif: 'B3', invoice_number: `D${i}`, invoice_date: '2026-01-01', total, paid: 0 }));
    const after = Bank.classify([{ id: 1, date: '2026-03-01', amount: 5000.37, concept: 'MUCHAS', status: '' }, { id: 2, date: '2026-03-01', amount: 73.33, concept: 'DOS SL', status: '' }], [...many, ...pair], '2026-03-02');
    check('S24 banco: un ingreso imposible de cuadrar no deja sin propuesta al siguiente', () => !after[0].combo && ids(after[1]) === '9000,9001');

    /* ═══ Cambiar el email de la cuenta ═══ */
    const linkTo = (email) => St.S.mails.filter((m) => m.to[0] === email).map((m) => m.html.match(/\/app\/correo#([\w-]+)/)?.[1]).filter(Boolean).pop();
    const via = (what, token) => post(`/api/auth/email-link/${what}`, { token }), change = (a, email, password = PASS, code) => post('/api/security/email', { password, email, code }, a.token);
    const mia = account({ sub: 'sub_mia' }), was = mia.email, next = 's24f-nuevo@example.com', third = 's24f-tercero@example.com';
    const noPass = await change(mia, next, 'mal-puesta'), junk = await change(mia, 'no-es-un-email'), same = await change(mia, was.toUpperCase()), clean = St.S.mails.some((m) => m.to[0] === next);
    const taken = await change(mia, ada.email), asked = await change(mia, next), stop1 = linkTo(was), go1 = linkTo(next);
    check('S24 email: hace falta la contraseña; se avisa al de ahora y, si el nuevo ya es de otra cuenta, no se dice', () => noPass.status === 401 && junk.data.error === 'invalid_email' && same.data.error === 'same_email' && !clean && taken.status === 200 && Object.keys(taken.data).join() === Object.keys(asked.data).join() && !!stop1 && !!go1 && stop1 !== go1 && !JSON.stringify(asked.data).includes(go1));
    const look = await via('view', go1), stays = lic(mia).email, info = (await get('/api/security', mia.token)).data.email_change;
    St.on('POST customers/cus_sub_mia', { id: 'cus_sub_mia' });
    await post('/api/auth/request-password-reset', { email: was, license_key: mia.key }); const link0 = mailOf(mia, /reset-password\?token=([\w-]+)/);
    const used = await via('use', go1), stale = await post('/api/auth/confirm-password-reset', { token: link0, new_password: 'NoDebe!24' }), again2 = await via('use', go1), told = St.sent('POST', 'customers/cus_sub_mia').pop()?.params;
    const oldIn = await post('/api/auth/login', { email: was, license_key: mia.key, password: PASS }), newIn = await post('/api/auth/login', { email: next, license_key: mia.key, password: PASS });
    check('S24 email: abrir el enlace no cambia nada; al confirmar se entra con el nuevo, y Stripe manda ahí los recibos', () => look.data.action === 'confirm' && stays === was && info.email === next && used.status === 200 && again2.status === 400 && oldIn.status === 401 && newIn.status === 200 && told?.email === next && !!link0 && stale.status === 400);
    await change(mia, third); await via('use', linkTo(third)); const stolen = lic(mia).email === third;
    const halt = await via('use', stop1), dead = await get('/api/security', mia.token), fresh = await post('/api/auth/confirm-password-reset', { token: halt.data.reset_token, new_password: 'DeNuevo!24' });
    check('S24 email: el dueño de antes lo para aunque ya haya cambiado dos veces: vuelve el suyo, se cierran las sesiones y pone otra contraseña', () => stolen && halt.status === 200 && halt.data.changed === true && lic(mia).email === was && dead.status === 401 && fresh.status === 200 && !!fresh.data.token && St.sent('POST', 'customers/cus_sub_mia').pop().params.email === was);
    const bye = await via('use', stop1), junk2 = [await via('use', ''), await via('view', { a: 1 }), await via('use', 'x'.repeat(43))];
    mia.token = fresh.data.token; await change(mia, next, 'DeNuevo!24'); const older = linkTo(next); await change(mia, next, 'DeNuevo!24'); const newer = linkTo(next);
    const early = await via('use', older);
    sql("UPDATE email_changes SET created_at = datetime('now', '-61 minutes') WHERE license_id = ? AND stopped_at IS NULL", mia.id);
    const old = [await via('use', older), await via('use', newer), await via('view', linkTo(was))];
    const limit = []; for (let i = 0; i < 3; i++) limit.push((await change(mia, `s24f-x${i}@example.com`, 'DeNuevo!24')).status);
    check('S24 email: cada enlace vale una vez, solo el último y una hora; y hay un tope de cambios al día', () => bye.status === 400 && junk2.every((r) => r.status === 400) && early.status === 400 && old[0].status === 400 && old[1].status === 400 && old[2].data.action === 'stop' && lic(mia).email === was && limit.at(-1) === 429);
    // Si Stripe falla se repite; si el email no sale, no cambia nada; y con la verificación en dos pasos hace falta el código.
    const zoe = account({ sub: 'sub_zoe' }), AE = require('../services/accountEmail'); St.on('POST customers/cus_sub_zoe', { error: {} }, 500);
    await change(zoe, 's24f-zoe2@example.com'); await via('use', linkTo('s24f-zoe2@example.com')); const due = one('SELECT MAX(stripe_due) d FROM email_changes WHERE license_id = ?', zoe.id).d;
    St.on('POST customers/cus_sub_zoe', { id: 'cus_sub_zoe' }); await AE.syncStripe(); const sent2 = St.sent('POST', 'customers/cus_sub_zoe').pop().params.email, due2 = one('SELECT MAX(stripe_due) d FROM email_changes WHERE license_id = ?', zoe.id).d;
    St.S.mailFails = true; const nomail = await change(zoe, 's24f-zoe3@example.com'); St.S.mailFails = false;
    sql("INSERT INTO two_factor (license_id, secret, enabled_at) VALUES (?, 'x', datetime('now'))", zoe.id); const code = await change(zoe, 's24f-zoe4@example.com');
    check('S24 email: si Stripe falla se repite después; sin correo no cambia nada, y con dos pasos pide el código', () => lic(zoe).email === 's24f-zoe2@example.com' && due === 1 && due2 === 0 && sent2 === 's24f-zoe2@example.com' && nomail.status === 502 && !AE.pending(lic(zoe)) && code.data.two_factor_required === true && !linkTo('s24f-zoe4@example.com'));
    const Mails = require('../utils/accountEmailMails'); check('S24 email: en los seis idiomas', () => Mails.LANGS.sort().join() === 'de,en,es,fr,it,pl');

    /* ═══ «Ya lo he pagado» ═══ */
    const RealDate = Date, onDay = (day) => { const gap = RealDate.parse(`${day}T10:00:00Z`) - RealDate.now(); global.Date = class extends RealDate { constructor(...x) { if (x.length) super(...x); else super(RealDate.now() + gap); } static now() { return RealDate.now() + gap; } }; };
    const kim = account(), Cx = require('../services/agents/context'), put2 = (p, body, auth) => api('PUT', p, body, auth);
    const F2 = require('../db/finance'), cash = () => one('SELECT cash_balance c FROM company_profiles WHERE license_id = ?', kim.id).c;
    await put2('/api/profile', { legalForm: 'sociedad', cashBalance: 3000 }, kim.token);
    sql("INSERT INTO ledger_entries (license_id, type, party_name, invoice_number, invoice_date, base, vat_rate, vat_amount, total, paid, paid_at) VALUES (?, 'income', 'Bar Pepe', 'K-1', '2026-11-10', 3809.52, 21, 800, 4609.52, 1, '2026-11-20')", kim.id);
    const T4 = { year: 2026, quarter: 4 }, mark = (body, auth = kim.token) => put2('/api/finance/tax-paid', { ...T4, paid: true, ...body }, auth), seeTax = async () => (await get('/api/finance/forecast', kim.token)).data;
    try {
      onDay('2026-12-28'); const early = await mark(), soon = (await seeTax()).tax_to_pay;
      onDay('2027-01-10'); const owed = await seeTax(), Lk = () => Cx.spendableNow({ license: lic(kim), livemode: true }).body, s0 = Lk();
      check('S24 impuesto: antes de acabar el trimestre no se puede marcar; después sale con su importe y la previsión lo resta', () => early.status === 409 && soon === null && owed.tax_to_pay.amount === 800 && owed.tax_to_pay.paid === false && owed.at90 === 2200 && s0.taxes.value === 800);
      const yes2 = await mark(), seen2 = await seeTax(), s1 = Lk(), home = (await get('/api/dashboard', kim.token)).data.forecast, page = (await get('/api/finance/taxes?year=2026&quarter=4', kim.token)).data;
      check('S24 impuesto: pagado y ya contado en el saldo: deja de restarse en la previsión, en Inicio y en lo que ve una IA, y el cálculo del IVA no cambia', () => yes2.data.cash_balance === 3000 && seen2.at90 === 3000 && !seen2.flows.some((f) => f.kind === 'tax') && seen2.tax_to_pay.paid === true && home.at90 === 3000 && s1.taxes.value === 0 && page.paid === true && page.summary.total_estimated === 800);
      const undo = await mark({ paid: false }), again = await seeTax();
      check('S24 impuesto: al deshacerlo se vuelve a restar y el saldo no se toca', () => undo.data.cash_balance === 3000 && again.at90 === 2200 && !again.tax_to_pay.paid);
      await mark({ deduct: true }); const cut1 = cash(), after1 = await seeTax(); await mark({ deduct: true }); const cut2 = cash(); await mark({ paid: false }); const back2 = cash();
      check('S24 impuesto: si el saldo aún no lo contaba, se resta una sola vez, y al deshacer vuelve', () => cut1 === 2200 && after1.at90 === 2200 && cut2 === 2200 && back2 === 3000);
      await mark({ deduct: true }); await put2('/api/profile', { cashBalance: 5000 }, kim.token); await mark({ paid: false });
      check('S24 impuesto: si después cambia el saldo a mano, deshacer no se lo toca', () => cash() === 5000);
      const odd = await Promise.all([mark({ quarter: 3 }), mark({ year: 2027, quarter: 1 }), mark({ quarter: '4' }), mark({ paid: 'si' }), mark({}, 'mala')]), lone = account(), other = await put2('/api/finance/tax-paid', { ...T4, paid: true, deduct: true }, lone.token);
      check('S24 impuesto: otro trimestre, datos raros, sin sesión o sin nada que pagar: no se apunta nada', () => odd.map((r) => r.status).join() === '409,409,400,400,401' && other.status === 409 && F2.paidTaxesSet(kim.id).size === 0 && F2.paidTaxesSet(lone.id).size === 0);
      onDay('2027-02-02'); const closed = (await seeTax()).tax_to_pay; check('S24 impuesto: pasado el plazo ya no se ofrece', () => closed === null);
    } finally { global.Date = RealDate; }
    const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), miss = [];
    for (const d of ['services', 'services/agents', 'services/ai', 'services/automations', 'services/goals', 'routes', 'utils']) for (const f of fs.readdirSync(path.join(root, d)).filter((x) => x.endsWith('.js'))) {
      const src = fs.readFileSync(path.join(root, d, f), 'utf8');
      if (/[^.\w]forecast\(\{/.test(src.replace(/function forecast\(\{/g, '')) && !/paidTaxes/.test(src)) miss.push(`${d}/${f}`);
    }
    check('S24 impuesto: todo lo que usa la previsión sabe qué impuestos están pagados', () => !miss.length || !console.log(miss.join()));

    /* ═══ Libro y documentos ═══ */
    const big = account(), put = getDB().prepare("INSERT INTO ledger_entries (license_id, type, party_name, invoice_number, invoice_date, base, vat_rate, vat_amount, total, paid) VALUES (?, 'expense', 'X', ?, '2026-02-01', 1, 21, 0.21, 1.21, 1)");
    getDB().transaction(() => { for (let i = 0; i < 5000; i++) put.run(big.id, `N${i}`); })();
    const full = await get('/api/ledger', big.token); put.run(big.id, 'N5000'); const over = await get('/api/ledger', big.token);
    sql('DELETE FROM ledger_entries WHERE license_id = ?', big.id);
    check('S24 libro: con 5.000 apuntes caben todos; con uno más, se dice que faltan', () => full.data.entries.length === 5000 && full.data.truncated === false && over.data.entries.length === 5000 && over.data.truncated === true);
    const up = Files.saveUpload(big.id, Buffer.from('%PDF-1.4 uno'), { name: 'uno.pdf', livemode: true }).file, up2 = Files.saveUpload(big.id, Buffer.from('%PDF-1.4 dos'), { name: 'dos.pdf', livemode: true }).file;
    const listed = (await get('/api/quarter', big.token)).data.storage, theft = await api('DELETE', `/api/quarter/loose/${up.id}`, undefined, leo.token), cut = await api('DELETE', `/api/quarter/loose/${up.id}`, undefined, big.token), leftover = (await get('/api/quarter', big.token)).data.storage;
    check('S24 documentos: los que aún no tienen apunte se ven y se borran de uno en uno, y los de otro no', () => listed.loose === 2 && listed.loose_files.length === 2 && !JSON.stringify(listed).includes('disk_name') && theft.status === 404 && cut.status === 200 && leftover.loose_files.map((f) => f.id).join() === up2.id && !require('fs').existsSync(require('path').join(Files.DIR, up.disk_name)));
    check('S24 documentos: al cortar un nombre largo no queda medio emoji', () => Files.cleanName(`${'a'.repeat(119)}😀.pdf`) === 'a'.repeat(119) && Files.cleanName(`${'a'.repeat(118)}😀.pdf`).endsWith('😀'));
  } finally { St.restore(); }
};
