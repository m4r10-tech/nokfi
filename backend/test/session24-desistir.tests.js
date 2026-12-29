/**
 * test/session24-desistir.tests.js — S24: desistir del contrato con Nokfi. Solo un particular, en 14 días, pagando lo usado; el
 * dinero lo devuelve el dueño a mano y Nokfi se lo recuerda hasta que está hecho.
 */
'use strict';

const fakeStripe = require('./fixtures/stripe-falso');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function session24DesistirTests({ post, get, call, check, getDB }) {
  const db = require('../db/database'), B = require('../db/billing'), W = require('../services/withdrawals');
  const { grantPack, creditBalance, takeCredit } = require('../db/credits');
  const { todayMadrid, addDays } = require('../services/invoicing/model');
  const St = fakeStripe('s24w'), { S, on, sent, webhook, event, sub, now } = St;
  const lic = (id) => db.getLicenseById(id), DAY = 86400;
  const rows = (id) => B.exportWithdrawals(id), report = () => W.reportLines().join('\n');
  let n = 0, ip = 0;
  /** Cuenta que contrató hace `days` días. `paid`: lo que cobró Stripe ese día, en céntimos. */
  function account({ plan = 'pro', buyer = 'consumer', days = 3, paid = 2000, extra = {} } = {}) {
    n++;
    const since = now() - Math.round(days * DAY), l = db.createLicense({ email: `s24w-${n}@example.com`, plan, payment_provider: 'stripe', payment_ref: `cs_s24w_${n}`, payment_intent_ref: `pi_s24w_${n}`,
      stripe_customer_id: `cus_s24w_${n}`, stripe_subscription_id: `sub_s24w_${n}`, password: 'S24wPass!x', ...extra });
    B.setBilling(l.id, { buyer, contract_at: new Date(since * 1000).toISOString() });
    const a = { id: l.id, l, sub: l.stripe_subscription_id, pi: l.payment_intent_ref, since, token: db.createSession(l.id, '127.0.0.1').token };
    invoices([invoice(a, { paid, start: since })]); on(`DELETE subscriptions/${a.sub}`, { id: a.sub });
    return a;
  }
  const invoice = (a, { paid, start, end = start + 30 * DAY, reason = 'subscription_create', pi = a.pi, back = 0 }) => ({ id: `in_${pi}`, billing_reason: reason, created: start, amount_paid: paid, currency: 'eur', payment_intent: pi, charge: { amount_refunded: back }, lines: { data: [{ period: { start, end } }] } });
  const invoices = (list) => on('GET invoices', { data: list });
  const pack = (a, pi, credits = 50, cents = 500) => { grantPack({ license_id: a.id, pack: 'pack50', credits, amount_cents: cents, currency: 'eur', session_id: `cs_${pi}`, payment_intent: pi }); return getDB().prepare('SELECT id FROM credit_purchases WHERE payment_intent = ?').get(pi).id; };
  const list = (a) => get('/api/withdrawal', a.token), leave = (a, contract = 'plan', o = {}) => post('/api/withdrawal', { contract, name: 'Ana Ruiz', lang: 'es', ...o }, a.token);
  const form = (body, from) => call('POST', '/api/withdrawal/request', { body, headers: { 'X-Forwarded-For': from || `10.24.0.${++ip}` } });
  const to = (email) => S.mails.filter((m) => m.to[0] === email);

  try {
    /* ═══ Al contratar: para mi negocio o como particular ═══ */
    on('POST checkout/sessions', { id: 'cs_x', url: 'https://checkout.stripe.test/x' });
    const buy = (body) => call('POST', '/api/payments/stripe/create-checkout', { body: { plan: 'pro', ...body }, headers: { 'X-Forwarded-For': `10.24.1.${++ip}` } });
    const [wrong, silent, asConsumer, asBusiness, before] = [await buy({ buyer: 'otro' }), await buy({ buyer: 'consumer' }), await buy({ buyer: 'consumer', start_now: true }), await buy({ buyer: 'business' }), await buy({})];
    const made = sent('POST', 'checkout/sessions').map((c) => [c.params['metadata[buyer]'], c.params['subscription_data[metadata][buyer]']].join());
    check('S24 desistir: un particular no puede contratar sin pedir antes que el servicio empiece ya', () => wrong.status === 400 && silent.status === 400 && silent.data.error === 'start_now_required' && asConsumer.status === 200);
    check('S24 desistir: el pago lleva apuntado quién contrata; quien no lo dice, contrata como hasta ahora', () => asBusiness.status === 200 && before.status === 200 && made.join('|') === 'consumer,consumer|business,business|,');

    const signUp = async (id, buyer, locale) => {
      on(`GET subscriptions/${id}`, sub(id));
      await webhook(event('checkout.session.completed', { id: `cs_${id}`, object: 'checkout.session', mode: 'subscription', subscription: id, customer: `cus_${id}`, amount_total: 2000, locale, customer_details: { email: `${id}@example.com` }, metadata: { plan: 'pro', ...(buyer ? { buyer } : {}) } }));
      await wait(20);
      return { l: db.getLicenseByStripeSubscriptionId(id), html: to(`${id}@example.com`)[0].html };
    };
    const c = await signUp('sub_s24w_c', 'consumer', 'fr'), b = await signUp('sub_s24w_b', 'business', 'es');
    check('S24 desistir: el email de la clave le explica su derecho, en su idioma y con el enlace; a un negocio, no', () => c.l.buyer === 'consumer' && !!c.l.contract_at && b.l.buyer === 'business'
      && /en tant que particulier/.test(c.html) && c.html.includes(`${require('../utils/mailer').APP_URL}/app/desistir`) && c.html.includes('Renoncer au contrat ici') && !/desistir/.test(b.html));
    check('S24 desistir: ese email lleva el contrato y el texto oficial con el modelo de formulario, no solo un enlace', () => /offre Pro, pour 20,00/.test(c.html) && /quatorze jours/.test(c.html) && /Modèle de formulaire de rétractation/.test(c.html));

    /* ═══ El plazo ═══ */
    const until = (at, today) => W.openContracts({ id: 0, buyer: 'consumer', status: 'active', stripe_subscription_id: 's', contract_at: at }, new Date(today)).map((x) => x.until)[0];
    check('S24 desistir: 14 días sin contar el primero, con la hora de España', () => until('2026-10-05T10:00:00Z', '2026-10-06') === '2026-10-19' && until('2026-10-05T22:30:00Z', '2026-10-06') === '2026-10-20');
    check('S24 desistir: si el último día es festivo o fin de semana, sigue hasta el primer día hábil', () => until('2026-12-11T10:00:00Z', '2026-12-28T10:00:00Z') === '2026-12-28');
    check('S24 desistir: al día siguiente ya no se puede', () => until('2026-10-05T10:00:00Z', '2026-10-19T21:00:00Z') === '2026-10-19' && until('2026-10-05T10:00:00Z', '2026-10-19T22:30:00Z') === undefined);

    /* ═══ Lo que ve cada uno ═══ */
    St.reset();
    const a = account({ days: 3.2 }), seen = await list(a), me = await post('/api/auth/verify', {}, a.token);
    check('S24 desistir: un particular ve hasta cuándo puede y cuánto se le devuelve (20 € menos 4 de 30 días)', () => seen.status === 200 && seen.data.contracts.length === 1 && seen.data.contracts[0].id === 'plan' && seen.data.contracts[0].refund === 1734
      && seen.data.contracts[0].payments[0].used === 4 && seen.data.contracts[0].payments[0].total === 30 && !JSON.stringify(seen.data).includes('pi_'));
    check('S24 desistir: la cuenta dice quién contrató y hasta cuándo puede desistir', () => me.data.license.buyer === 'consumer' && me.data.license.withdrawal_until === seen.data.contracts[0].until);
    const biz = account({ buyer: 'business' }), older = account({ days: 40 }), unknown = account({ buyer: null });
    const [lb, lo, lu, noB, noO] = [await list(biz), await list(older), await list(unknown), await leave(biz), await leave(older)];
    check('S24 desistir: un negocio no puede desistir, ni nadie fuera de plazo, y no se toca su cuenta', () => [lb, lo, lu].every((r) => r.status === 200 && !r.data.contracts.length) && noB.status === 409 && noO.status === 409 && noB.data.error === 'withdrawal_closed'
      && lic(biz.id).status === 'active' && lic(older.id).status === 'active' && !S.calls.some((x) => x.method === 'DELETE'));

    /* ═══ Desistir del plan ═══ */
    St.reset(); on(`DELETE subscriptions/${a.sub}`, { id: a.sub });
    on('GET invoices', async () => { await wait(40); return { status: 200, body: { data: [invoice(a, { paid: 2000, start: a.since })] } }; }); // tarda: los dos clics entran antes de que acabe el primero
    const nameless = await leave(a, 'plan', { name: ' 1 ' });
    const [w1, w2] = await Promise.all([leave(a, 'plan', { name: '<b>Ana</b> Ruiz http://malo.example' }), leave(a)]);
    await wait(40);
    const refundBy = addDays(todayMadrid(), 14), [ack] = to(a.l.email), [owner] = to('admin@nokfi.app');
    check('S24 desistir: hace falta el nombre', () => nameless.status === 400 && nameless.data.error === 'name_required');
    check('S24 desistir: el plan se acaba en el momento, se cierran las sesiones y se para la suscripción', () => w1.status === 200 && lic(a.id).status === 'expired' && sent('DELETE', `subscriptions/${a.sub}`).length === 1 && getDB().prepare('SELECT COUNT(*) c FROM sessions WHERE license_id = ?').get(a.id).c === 0);
    check('S24 desistir: dos clics a la vez → un solo desistimiento, con la misma referencia, y un email a cada uno', () => w2.status === 200 && w1.data.reference === w2.data.reference && rows(a.id).length === 1 && S.mails.length === 2);
    check('S24 desistir: la respuesta dice la referencia, la fecha, cuánto se devuelve y hasta cuándo', () => /^DES-[0-9A-F]{8}$/.test(w1.data.reference) && w1.data.refund === 1734 && w1.data.refund_by === refundBy && !!w1.data.created_at && w1.data.email === a.l.email);
    check('S24 desistir: el acuse lleva lo que envió, la fecha y la hora, y la cifra', () => ack.subject === 'Acuse de recibo de tu desistimiento · Nokfi' && ack.html.includes(w1.data.reference) && /plan Pro/.test(ack.html) && /\d{1,2}:\d{2}/.test(ack.html) && /17,34/.test(ack.html) && /Desisto de este contrato/.test(ack.html));
    check('S24 desistir: en el nombre no caben etiquetas ni enlaces', () => !/<b>Ana|malo\.example|http:\/\/malo/.test(ack.html + owner.html));
    check('S24 desistir: al dueño le llega la cifra exacta y el enlace al cobro, sin nada que decidir', () => /devuelve 17,34/.test(owner.subject) && owner.html.includes(`https://dashboard.stripe.com/test/payments/${a.pi}`) && /no el importe entero/.test(owner.html) && !/solo para particulares|no respondas/.test(owner.html) && owner.reply_to === a.l.email);
    await webhook(event('customer.subscription.updated', sub(a.sub)));
    await webhook(event('invoice.paid', { id: 'in_z', customer: a.l.stripe_customer_id, billing_reason: 'subscription_cycle', amount_paid: 2000, currency: 'eur', payment_intent: 'pi_z', parent: { subscription_details: { subscription: a.sub } }, lines: { data: [{ period: { end: now() + 1e6 } }] } }));
    check('S24 desistir: ningún aviso posterior de Stripe vuelve a abrir la cuenta', () => lic(a.id).status === 'expired');

    /* ═══ Hasta que el dinero está devuelto ═══ */
    check('S24 desistir: el informe diario se lo recuerda, sin datos de la persona', () => report().includes(w1.data.reference) && /17,34/.test(report()) && !/Ana|example\.com/.test(report()));
    const refunded = (pi, cents) => webhook(event('charge.refunded', { id: `ch_${pi}`, payment_intent: pi, amount: 2000, amount_refunded: cents, refunded: cents === 2000 }));
    await refunded(a.pi, 1000); const half = rows(a.id)[0].refunded_at;
    await refunded(a.pi, 1734);
    check('S24 desistir: con una parte sigue pendiente; con la cifra completa deja de recordárselo', () => half === null && !!rows(a.id)[0].refunded_at && !report().includes(w1.data.reference));

    /* ═══ Cambió de plan, estaba en la prueba o ya se le devolvió algo ═══ */
    St.reset();
    const up = account({ plan: 'max', days: 4.5 });
    const mini = { ...invoice(up, { paid: 500, start: up.since - 5 * DAY, pi: 'pi_mini' }) }, max = invoice(up, { paid: 5000, start: up.since, reason: 'subscription_update' });
    invoices([max, mini]);
    const upSeen = (await list(up)).data.contracts[0];
    check('S24 desistir: quien cambió de plan dentro del plazo desiste de los dos, cada uno con sus días', () => upSeen.refund === (500 - Math.floor(500 * 5 / 30)) + (5000 - Math.floor(5000 * 5 / 30)) && upSeen.payments.map((p) => p.used).join() === '5,5');
    invoices([max, { ...mini, created: now() - 25 * DAY, lines: { data: [{ period: { start: now() - 25 * DAY, end: now() + 5 * DAY } }] } }]);
    const onlyNew = (await list(up)).data.contracts[0];
    check('S24 desistir: del cobro de un contrato fuera de plazo no se devuelve nada', () => onlyNew.payments.length === 1 && onlyNew.refund === 5000 - Math.floor(5000 * 5 / 30));
    const trial = account({ plan: 'mini', paid: 0, days: 2, extra: { trial_ends_at: new Date(Date.now() + 12 * 864e5).toISOString() } });
    const tw = await leave(trial, 'plan', { lang: 'en' }); await wait(30);
    check('S24 desistir: en la prueba no hay nada que devolver, y queda cerrado', () => tw.data.refund === 0 && !!rows(trial.id)[0].refunded_at && !report().includes(tw.data.reference) && /nothing to refund/.test(to(trial.l.email)[0].html));
    const some = account({ days: 0.5 }); invoices([invoice(some, { paid: 2000, start: some.since, back: 300 })]);
    const less = (await list(some)).data.contracts[0].refund;
    check('S24 desistir: lo que ya se le había devuelto se descuenta', () => less === 2000 - Math.floor(2000 / 30) - 300);

    /* ═══ Paquetes de créditos ═══ */
    St.reset();
    const p = account({ days: 30 }), first = pack(p, 'pi_p1'), second = pack(p, 'pi_p2');
    for (let i = 0; i < 60; i++) takeCredit(p.id);
    const packs = (await list(p)).data.contracts;
    check('S24 desistir: con el plan fuera de plazo quedan los paquetes con créditos sin gastar (se gastan primero los más antiguos)', () => packs.length === 1 && packs[0].id === `pack-${second}` && packs[0].refund === 400 && packs[0].payments[0].used === 10);
    const spent = await leave(p, `pack-${first}`), pw = await leave(p, `pack-${second}`); await wait(30);
    check('S24 desistir: desistir de un paquete quita sus créditos y deja el plan como está', () => spent.status === 409 && pw.data.refund === 400 && creditBalance(p.id) === 0 && lic(p.id).status === 'active' && !S.calls.some((x) => x.method === 'DELETE') && /10 de 50 créditos/.test(to(p.l.email)[0].html));
    const full = account({ days: 0.1 }); pack(full, 'pi_f1');
    const fw = await leave(full);
    check('S24 desistir: al desistir del plan entran también los paquetes sin gastar', () => fw.data.refund === (2000 - Math.floor(2000 / 30)) + 500 && creditBalance(full.id) === 0);

    /* ═══ Si Stripe o el correo no contestan ═══ */
    St.reset();
    const down = account({ days: 2.5 }); pack(down, 'pi_d1');
    on('GET invoices', { error: {} }, 500); on(`DELETE subscriptions/${down.sub}`, { error: {} }, 500);
    const dw = await leave(down); await wait(30);
    const said = to(down.l.email)[0].html;
    check('S24 desistir: si Stripe no contesta, el desistimiento vale igual y se avisa de que la cifra llega después', () => dw.status === 200 && dw.data.refund === null && lic(down.id).status === 'expired' && /lo que pagaste menos lo que has usado/.test(said) && to('admin@nokfi.app').length === 0 && /falta calcular/.test(report()));
    invoices([invoice(down, { paid: 2000, start: down.since })]); on(`DELETE subscriptions/${down.sub}`, { id: down.sub }); S.mailFails = true;
    await W.runWithdrawals();
    const waiting = rows(down.id)[0]; S.mailFails = false; await W.runWithdrawals();
    const total = (2000 - Math.floor(2000 * 3 / 30)) + 500;
    check('S24 desistir: cada hora se termina lo que faltaba: parar, calcular con el día en que desistió y avisar al dueño', () => sent('DELETE', `subscriptions/${down.sub}`).length >= 2 && waiting.payments.reduce((s, x) => s + x.refund, 0) === total && to('admin@nokfi.app').length === 1 && to(down.l.email).length === 1);
    on(`GET payment_intents/${down.pi}`, { latest_charge: { amount_refunded: 1800 } }); on('GET payment_intents/pi_d1', { latest_charge: { amount_refunded: 500 } });
    await W.runWithdrawals();
    check('S24 desistir: aunque no llegue el aviso de Stripe, cada hora se mira si ya está devuelto', () => !!rows(down.id)[0].refunded_at);

    /* ═══ Sin entrar en la cuenta: el formulario ═══ */
    St.reset();
    const f = account({ days: 1.5 });
    const ok1 = await form({ name: 'Ana Ruiz', email: f.l.email.toUpperCase(), contract: 'plan', lang: 'de' }), none = await form({ name: 'Ana Ruiz', email: 'nadie@example.com', contract: 'plan' }); await wait(30);
    check('S24 desistir: el formulario contesta lo mismo tenga cuenta o no ese correo, y solo escribe si la tiene', () => ok1.status === 200 && JSON.stringify(ok1.data) === JSON.stringify(none.data) && to(f.l.email).length === 1 && to('nadie@example.com').length === 0 && to('admin@nokfi.app').length === 1);
    check('S24 desistir: con el formulario no se toca la cuenta: decide el dueño, con lo que hace falta para saber quién es', () => lic(f.id).status === 'active' && !S.calls.some((x) => x.method === 'DELETE') && /Nokfi no ha tocado nada/.test(to('admin@nokfi.app')[0].html) && /como particular/.test(to('admin@nokfi.app')[0].html) && /Devuelve 18,67/.test(to('admin@nokfi.app')[0].html) && /solo para particulares/.test(to('admin@nokfi.app')[0].html) && /Vertrag/.test(to(f.l.email)[0].html));
    await form({ name: 'Ana', email: f.l.email }); await form({ name: 'Ana', email: f.l.email }); await wait(30);
    check('S24 desistir: como mucho dos formularios al día por correo', () => to(f.l.email).length === 2 && rows(f.id).length === 2);
    const bad = [await form({ name: '', email: f.l.email }), await form({ name: 'Ana', email: 'no-es-un-correo' }), await form({ name: { a: 1 }, email: ['x'] })];
    check('S24 desistir: el formulario pide un nombre y un correo de verdad', () => bad.every((r) => r.status === 400));
    const many = []; for (let i = 0; i < 6; i++) many.push((await form({ name: 'Ana', email: 'nadie@example.com' }, '10.24.9.9')).status);
    check('S24 desistir: cinco formularios por hora desde el mismo sitio', () => many.join() === '200,200,200,200,200,429');

    /* ═══ Un negocio que al pagar dijo que era un particular ═══ */
    St.reset(); on('POST checkout/sessions', { id: 'cs_p', url: 'https://checkout.stripe.test/p' });
    const packText = async (acc) => { await call('POST', '/api/payments/stripe/credit-checkout', { body: { pack: 'pack50', locale: 'es' }, auth: acc.token, headers: { 'X-Forwarded-For': `10.24.2.${++ip}` } }); return S.calls.filter((x) => x.path === 'checkout/sessions').pop().params['custom_text[submit][message]']; };
    const liar = account({ days: 1 }), shown = () => post('/api/auth/verify', {}, liar.token).then((r) => [r.data.license.buyer, !!r.data.license.withdrawal_until].join()); pack(liar, 'pi_l1');
    require('../db/invoicing').saveBillingProfile(liar.id, { legal_name: 'Taller Ruiz', tax_id: '12345678Z', address: 'Calle Mayor 1', postal_code: '28001', city: 'Madrid' });
    const bill = async (livemode) => (await require('../services/invoicing').issue({ license: lic(liar.id), livemode, body: { customer: { name: 'Bar Los Olivos SL', tax_id: 'B12345674' }, lines: [{ description: 'Reparación', quantity: 1, unit_price: 100, vat_rate: 21 }] } })).status;
    const testBill = await bill(false), withTest = await shown(), realBill = await bill(true), withReal = await shown(), theirs = await list(liar), tries = [await leave(liar), await leave(liar, theirs.data.contracts[0]?.id || 'pack-1')];
    check('S24 desistir: quien emite facturas con Nokfi lo usa para su negocio y no puede desistir; una factura de prueba no cuenta', () => testBill === 201 && withTest === 'consumer,true' && realBill === 201 && withReal === 'business,false'
      && theirs.data.buyer === 'business' && !theirs.data.contracts.length && tries.every((r) => r.status === 409) && lic(liar.id).status === 'active' && creditBalance(liar.id) === 50 && !S.calls.some((x) => x.method === 'DELETE'));
    const liarPack = await packText(liar); await form({ name: 'Ana Ruiz', email: liar.l.email }); await wait(30);
    check('S24 desistir: al comprar créditos ya no se le ofrece; si manda el formulario, el dueño ve que ha emitido facturas y qué contestar', () => /no son reembolsables/.test(liarPack) && /como particular/.test(to('admin@nokfi.app')[0].html) && /Facturas emitidas con Nokfi: 1/.test(to('admin@nokfi.app')[0].html)
      && /No le corresponde/.test(to('admin@nokfi.app')[0].html) && /solo para particulares/.test(to('admin@nokfi.app')[0].html) && !/Devuelve/.test(to('admin@nokfi.app')[0].html) && to(liar.l.email).length === 1);

    /* ═══ Lo de alrededor ═══ */
    St.reset(); on('POST checkout/sessions', { id: 'cs_p', url: 'https://checkout.stripe.test/p' });
    const f2 = account(), forConsumer = await packText(f2), forBusiness = await packText(biz);
    check('S24 desistir: al comprar un paquete, un particular lee que se le devuelven los no gastados; un negocio, lo de siempre', () => /no hayas gastado/.test(forConsumer) && /no son reembolsables/.test(forBusiness));
    on(`GET subscriptions/${f2.sub}`, sub(f2.sub)); const begins = now(); on(`POST subscriptions/${f2.sub}`, sub(f2.sub, { plan: 'max', start: begins }));
    await post('/api/payments/stripe/change-plan', { plan: 'max' }, f2.token);
    check('S24 desistir: cambiar de plan es otro contrato: los 14 días empiezan otra vez', () => lic(f2.id).contract_at === new Date(begins * 1000).toISOString());
    db.updateSubscription(f2.id, { status: 'suspended', blocked_reason: 'payment_failed' });
    const blocked = await post('/api/auth/login', { email: f2.l.email, license_key: f2.l.key, password: 'S24wPass!x' });
    check('S24 desistir: una cuenta parada por impago sabe si es de un particular (para decírselo antes de pagar otro plan)', () => blocked.status === 403 && blocked.data.buyer === 'consumer');
    const mine = (await get('/api/me/export', p.token)).data;
    check('S24 desistir: sale en «Descargar mis datos»', () => mine.account.buyer === 'consumer' && mine.withdrawals.length === 1 && mine.withdrawals[0].reference === pw.data.reference);
    on(`DELETE subscriptions/${p.sub}`, { id: p.sub }); on(`DELETE customers/${p.l.stripe_customer_id}`, { deleted: true });
    await call('DELETE', `/api/admin/licenses/${p.id}`, { auth: process.env.ADMIN_SECRET, headers: { 'X-Forwarded-For': '10.24.3.2' } });
    const left = getDB().prepare('SELECT * FROM withdrawals WHERE reference = ?').get(pw.data.reference);
    check('S24 desistir: al borrar la cuenta queda la devolución pendiente, sin su nombre ni su correo', () => left.license_id === null && left.name === null && left.email === null && report().includes(pw.data.reference));

    /* ═══ Los textos y la base de datos ═══ */
    const E = require('../utils/withdrawalEmails'), T = require('../services/invoicing/dealTexts'), iso = '2026-12-29T10:30:00.000Z';
    const planPaid = [{ pi: 'pi_1', kind: 'plan', paid: 2000, used: 4, total: 30, refund: 1734 }], packPaid = [{ pi: 'pi_2', kind: 'pack', paid: 500, used: 10, total: 50, refund: 400 }];
    const cases = [{ payments: planPaid }, { payments: null }, { payments: [] }, { payments: planPaid, name: null, email: null }, { contract: 'pack-7', detail: { credits: 50, since: iso }, payments: packPaid }, { source: 'form', payments: [] }, { source: 'form', contract: 'pack', payments: [] }];
    S.mails.length = 0;
    const notes = E.LANGS.map((l) => [l, E.keyEmailNote(l, { plan: 'mini', trial_ends_at: iso }, '2027-01-12')]);
    for (const lang of E.LANGS) for (const o of cases) {
      const w = { reference: 'DES-0000ABCD', source: 'account', contract: 'plan', name: 'Ana Ruiz', email: 'ana@example.com', lang, detail: { plan: 'pro', since: iso }, refund_by: '2027-01-12', created_at: iso, ...o };
      if (w.email) await E.sendAck(w);
      if (w.payments) await E.sendOwnerNotice(w, w.source === 'form' ? { buyer: 'consumer', open: true, payments: planPaid, since: iso, invoices: 0, tax_id: false, customer: 'cus_1' } : null);
    }
    check('S24 desistir: los emails están en los seis idiomas, con cada caso, y no dejan huecos sin rellenar', () => E.LANGS.join() === T.LANGS.join() && notes.every(([l, h]) => h.includes(T.actions(l).withdraw) && !/[{}]|undefined|Invalid|NaN/.test(h))
      && S.mails.length === 6 * (6 + 6) && S.mails.every((m) => !/undefined|\bnull\b|NaN|Invalid|\{\w+\}/.test(m.html.replace(/<style[\s\S]*?<\/style>/g, '') + m.subject)));
    const page = `${require('../utils/mailer').APP_URL.replace(/^https?:\/\//, '')}/app/desistir`, infos = await Promise.all(E.LANGS.map((l) => get(`/api/withdrawal/info?lang=${l}`)));
    check('S24 desistir: la página recibe el texto oficial en los seis idiomas, con la dirección donde se desiste', () => infos.every((r, i) => r.status === 200 && r.data.info.length === 3 && r.data.info[0].title === T.T[E.LANGS[i]].A.title && r.data.info[0].text[3].includes(page) && r.data.info[2].form));
    // Al poner los datos del titular en la web, tienen que ir también en el texto oficial.
    const webName = /name: '([^']*)'/.exec(require('fs').readFileSync(require('path').join(__dirname, '../../frontend/src/legal/owner.js'), 'utf8'))[1];
    check('S24 desistir: quien vende es el mismo en la web y en el texto oficial', () => infos.every((r) => r.data.info[0].text[2].includes(webName || 'Nokfi (nokfi.app)')));
    const mem = new (require('better-sqlite3'))(':memory:');
    mem.exec("CREATE TABLE licenses (id INTEGER PRIMARY KEY, payment_provider TEXT, payment_ref TEXT); CREATE TABLE trial_fingerprints (fingerprint TEXT PRIMARY KEY); INSERT INTO licenses (payment_provider, payment_ref) VALUES ('stripe', 'cs_repe'), ('stripe', 'cs_repe')");
    B.runBillingSchema(mem); B.runBillingSchema(mem);
    check('S24: la base de datos se pone al día sola, se puede repetir, y si ya había dos cuentas con el mismo pago sigue adelante', () => mem.prepare('SELECT buyer, contract_at, trial_check FROM licenses').all().length === 2 && mem.prepare('SELECT COUNT(*) c FROM withdrawals').get().c === 0);
  } finally { St.restore(); }
};
