/**
 * test/session24-dinero.tests.js — S24, bloque 2: nadie usa Nokfi sin pagar y a nadie se le cobra de más.
 *   C5  una cuenta revocada (a mano o por contracargo) deja de cobrarse
 *   C6  una devolución hecha en Stripe surte efecto en Nokfi
 *   C7  el mismo cambio de plan no se cobra dos veces
 *   C11 cortar la conexión no hace que el reintento repita el trabajo
 *   C12 un informe vacío no gasta crédito
 *   C19 los avisos de Stripe que llegan tarde no pisan lo nuevo
 *   C24 el mismo aviso dos veces, dos firmas y la prueba gratis sin comprobar
 *   B5  borrar una cuenta desde el panel de administración la borra entera
 */
'use strict';

const http = require('http');
const crypto = require('crypto');
const fakeStripe = require('./fixtures/stripe-falso');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function session24DineroTests({ post, call, check, getDB }) {
  const db = require('../db/database'), { setBilling } = require('../db/billing');
  const { grantPack, creditBalance } = require('../db/credits');
  const St = fakeStripe('s24d'), { S, on, sent, webhook, event, sub, now } = St;
  const ADMIN = process.env.ADMIN_SECRET, OWN_IP = { 'X-Forwarded-For': '10.24.3.1' }; // el panel admite 60 peticiones por dirección cada 15 minutos
  const lic = (id) => db.getLicenseById(id);
  const events = (id, name) => getDB().prepare('SELECT COUNT(*) c FROM audit_log WHERE license_id = ? AND event = ?').get(id, name).c;
  const sessions = (id) => getDB().prepare('SELECT COUNT(*) c FROM sessions WHERE license_id = ?').get(id).c;
  const rowOf = (e) => getDB().prepare('SELECT processed FROM payment_events WHERE event_id = ?').get(e.id)?.processed;

  let n = 0;
  function account(plan = 'pro', extra = {}) {
    n++;
    const l = db.createLicense({ email: `s24d-${n}@example.com`, plan, payment_provider: 'stripe', payment_ref: `cs_s24d_${n}`, payment_intent_ref: `pi_s24d_${n}`, billing_model: 'subscription',
      stripe_customer_id: `cus_s24d_${n}`, stripe_subscription_id: `sub_s24d_${n}`, current_period_ends_at: new Date(Date.now() + 20 * 864e5).toISOString(), password: 'S24dPass!x', ...extra });
    return { id: l.id, l, sub: l.stripe_subscription_id, pi: l.payment_intent_ref, token: db.createSession(l.id, '127.0.0.1').token };
  }
  const stopped = (id) => sent('DELETE', `subscriptions/${id}`).length;
  const canStop = (a) => on(`DELETE subscriptions/${a.sub}`, { id: a.sub, status: 'canceled' });
  const invoicePaid = (a, o = {}) => ({ id: `in_${a.sub}`, object: 'invoice', customer: a.l.stripe_customer_id, billing_reason: 'subscription_cycle', amount_paid: 2000, currency: 'eur', payment_intent: `pi_nuevo_${a.id}`,
    parent: { subscription_details: { subscription: a.sub } }, lines: { data: [{ period: { end: now() + 30 * 86400 } }] }, ...o });
  const checkout = (o) => ({ object: 'checkout.session', mode: 'subscription', amount_total: 2000, customer: `cus_${o.id}`, customer_details: { email: `${o.id}@example.com` }, metadata: { plan: 'pro' }, ...o });

  try {
    /* ═══ C24 — el mismo aviso dos veces ═══ */
    on('GET subscriptions/sub_twice', async () => { await wait(60); return { status: 200, body: sub('sub_twice') }; });
    const twice = event('checkout.session.completed', checkout({ id: 'cs_twice', subscription: 'sub_twice' }));
    const both = await Promise.all([webhook(twice), webhook(twice)]);
    const made = () => getDB().prepare("SELECT COUNT(*) c FROM licenses WHERE payment_ref = 'cs_twice'").get().c;
    await wait(30);
    check('S24 C24: el mismo aviso de compra dos veces a la vez → una sola cuenta y un solo email con la clave', () => both.every((r) => r.status === 200) && made() === 1 && S.mails.length === 1);
    const other = await webhook(event('checkout.session.completed', checkout({ id: 'cs_twice', subscription: 'sub_twice' })));
    await wait(20);
    check('S24 C24: otro aviso distinto de la misma compra → tampoco crea otra cuenta ni manda otra clave', () => other.status === 200 && made() === 1 && S.mails.length === 1);
    const dup = (() => { try { db.createLicense({ email: 'x@example.com', payment_provider: 'stripe', payment_ref: 'cs_twice' }); return 'creada'; } catch (e) { return e.code; } })();
    check('S24 C24: la base de datos no admite dos cuentas con la misma referencia de pago', () => dup === 'SQLITE_CONSTRAINT_UNIQUE');
    const signed = await webhook(event('customer.created', {}), (good, t) => `t=${t},v1=${good},v1=${'0'.repeat(64)}`);
    const forged = await webhook(event('customer.created', {}), (_, t) => `t=${t},v1=${'1'.repeat(64)},v1=${'0'.repeat(64)}`);
    check('S24 C24: con dos firmas (Stripe cambiando el secreto) basta con que una sea buena; si no lo es ninguna, 400', () => signed.status === 200 && forged.status === 400);

    /* ═══ C24 — la prueba gratis cuando Stripe no contesta ═══ */
    St.reset();
    const { retryTrialChecks } = require('../services/trials');
    const trialEnd = now() + 14 * 86400, trialSub = (id) => sub(id, { status: 'trialing', plan: 'mini', trial_end: trialEnd, end: trialEnd, pm: `pm_${id}` });
    const card = (id, fingerprint) => on(`GET payment_methods/pm_${id}`, { id: `pm_${id}`, card: { fingerprint } });
    const buyTrial = async (id) => {
      const r = await webhook(event('checkout.session.completed', checkout({ id: `cs_${id}`, subscription: id, amount_total: 0, metadata: { plan: 'mini' } })));
      return { r, l: db.getLicenseByStripeSubscriptionId(id) };
    };
    on('GET subscriptions/sub_tr1', trialSub('sub_tr1')); card('sub_tr1', 'fp_s24d');
    const t1 = await buyTrial('sub_tr1');
    on('GET subscriptions/sub_tr2', trialSub('sub_tr2')); on('GET payment_methods/pm_sub_tr2', { error: {} }, 500);
    const t2 = await buyTrial('sub_tr2');
    check('S24 C24: si Stripe no dice qué tarjeta es, la cuenta se crea igual pero queda apuntado que falta mirarla', () => t1.l.trial_check === 0 && t2.r.status === 200 && t2.l.trial_check === 1 && !!t2.l.trial_ends_at);
    on('GET payment_methods/pm_sub_tr2', { id: 'pm_sub_tr2', card: { fingerprint: 'fp_s24d' } }); on('POST subscriptions/sub_tr2', sub('sub_tr2', { plan: 'mini' }));
    await retryTrialChecks();
    check('S24 C24: al volver a mirar, si esa tarjeta ya tuvo una prueba, se acaba y se cobra', () => sent('POST', 'subscriptions/sub_tr2')[0]?.params.trial_end === 'now' && lic(t2.l.id).trial_check === 0);
    setBilling(t1.l.id, { trial_check: 1 }); S.calls.length = 0;
    await retryTrialChecks();
    check('S24 C24: mirar dos veces la misma alta no cuenta como otra prueba', () => sent('POST', 'subscriptions/sub_tr1').length === 0 && lic(t1.l.id).trial_check === 0);
    on('GET subscriptions/sub_tr3', { error: {} }, 500);
    const t3 = await buyTrial('sub_tr3');
    on('GET subscriptions/sub_tr3', trialSub('sub_tr3')); card('sub_tr3', 'fp_s24d_nueva');
    await retryTrialChecks();
    check('S24 C24: si tampoco se pudo leer la suscripción, luego se rellena hasta cuándo dura la prueba', () => t3.l.trial_check === 1 && t3.l.trial_ends_at === null
      && lic(t3.l.id).trial_ends_at === new Date(trialEnd * 1000).toISOString() && lic(t3.l.id).trial_check === 0);

    /* ═══ C19 — avisos que llegan tarde ═══ */
    St.reset();
    const o = account('pro');
    await webhook(event('customer.subscription.updated', sub(o.sub, { plan: 'max' }), { created: now() - 100 }));
    const old = await webhook(event('customer.subscription.updated', sub(o.sub, { plan: 'mini' }), { created: now() - 200 }));
    check('S24 C19: un aviso más viejo que el último aplicado no vuelve al plan de antes', () => old.status === 200 && lic(o.id).plan === 'max' && events(o.id, 'SUBSCRIPTION_UPDATE_LATE') === 1);
    await webhook(event('customer.subscription.updated', sub(o.sub, { plan: 'pro' }), { created: now() - 100 }));
    check('S24 C19: dos avisos del mismo segundo valen los dos', () => lic(o.id).plan === 'pro');
    await webhook(event('invoice.paid', invoicePaid(o, { payment_intent: 'pi_enero' }), { created: now() - 50 }));
    await webhook(event('invoice.paid', invoicePaid(o, { id: 'in_viejo', payment_intent: 'pi_diciembre', amount_paid: 500 }), { created: now() - 60 }));
    check('S24 C19: el cobro que se guarda es el más nuevo, lleguen en el orden que lleguen', () => lic(o.id).payment_intent_ref === 'pi_enero' && lic(o.id).amount_eur === 20);
    const lateFail = await webhook(event('invoice.payment_failed', invoicePaid(o, { id: 'in_f', amount_paid: 0 }), { created: now() - 55 }));
    check('S24 C19: un «no se pudo cobrar» de antes del último cobro no bloquea a quien está al día', () => lateFail.status === 200 && lic(o.id).status === 'active' && stopped(o.sub) === 0);

    const race = account('pro'); canStop(race);
    on('GET invoices/in_lenta', async () => { await wait(80); return { status: 200, body: { id: 'in_lenta', payment_intent: 'pi_lenta' } }; });
    const slow = webhook(event('invoice.paid', invoicePaid(race, { id: 'in_lenta', payment_intent: undefined }), { created: now() - 30 }));
    await wait(30);
    await webhook(event('invoice.payment_failed', invoicePaid(race, { id: 'in_g', amount_paid: 0 })));
    await slow;
    check('S24 C19: si mientras se pregunta a Stripe por un cobro la cuenta se bloquea, ese cobro no la vuelve a abrir', () => lic(race.id).status === 'suspended' && lic(race.id).blocked_reason === 'payment_failed' && lic(race.id).payment_intent_ref === 'pi_lenta');

    const gone = account('pro'), at = now();
    await webhook(event('customer.subscription.deleted', { ...sub(gone.sub, { status: 'canceled' }), ended_at: at }, { created: at }));
    await webhook(event('customer.subscription.updated', sub(gone.sub), { created: at }));
    check('S24 C19: con la suscripción acabada, un aviso suyo del mismo segundo no abre la cuenta', () => lic(gone.id).status === 'expired');

    /* ═══ C5 — revocada = sin cobros ═══ */
    St.reset();
    const cb = account('pro'), dispute = event('charge.dispute.created', { id: 'dp_1', payment_intent: cb.pi });
    on(`DELETE subscriptions/${cb.sub}`, { error: { message: 'boom' } }, 500);
    const d1 = await webhook(dispute); canStop(cb); const d2 = await webhook(dispute); await wait(20);
    check('S24 C5: un contracargo revoca la cuenta y para su suscripción; si Stripe falla, 500 para que lo repita, sin otro email ni otro apunte', () =>
      d1.status === 500 && d2.status === 200 && lic(cb.id).status === 'revoked' && sessions(cb.id) === 0 && stopped(cb.sub) === 2 && S.mails.length === 1 && events(cb.id, 'LICENSE_REVOKED_CHARGEBACK') === 1);
    await webhook(event('customer.subscription.deleted', { ...sub(cb.sub, { status: 'canceled' }), ended_at: now() }));
    await webhook(event('customer.subscription.updated', sub(cb.sub)));
    check('S24 C5: ningún aviso de Stripe saca a una cuenta de «revocada»', () => lic(cb.id).status === 'revoked');

    const byHand = account('max');
    on(`DELETE subscriptions/${byHand.sub}`, { error: {} }, 500);
    const r1 = await call('PUT', `/api/admin/licenses/${byHand.id}`, { body: { status: 'revoked' }, auth: ADMIN, headers: OWN_IP });
    canStop(byHand);
    const r2 = await call('PUT', `/api/admin/licenses/${byHand.id}`, { body: { status: 'revoked' }, auth: ADMIN, headers: OWN_IP });
    check('S24 C5: revocar a mano también para la suscripción; si Stripe falla la cuenta queda revocada, se avisa y se puede repetir', () =>
      r1.status === 200 && r1.data.status === 'revoked' && r1.data.subscription_stopped === false && r2.data.subscription_stopped === true && stopped(byHand.sub) === 2);
    S.calls.length = 0;
    const charged = await webhook(event('invoice.paid', invoicePaid(byHand)));
    const { buildOpsReport } = require('../services/opsReport');
    check('S24 C5: si aun así se le cobra, se para otra vez y sale en el informe diario para devolverlo', () =>
      charged.status === 200 && lic(byHand.id).status === 'revoked' && stopped(byHand.sub) === 1 && buildOpsReport().alerts.some((x) => /no puede entrar/.test(x)));

    // Reanudar tras un impago: pagó, pero la cuenta ya no se puede usar, o ya la había reanudado con otro pago.
    const resume = (a, id) => { on(`GET subscriptions/${id}`, sub(id, { plan: 'max' })); on(`DELETE subscriptions/${id}`, { id }); return webhook(event('checkout.session.completed', checkout({ id: `cs_${id}`, subscription: id, metadata: { plan: 'max', resume_license_id: String(a.id) } }))); };
    await resume(byHand, 'sub_re1');
    check('S24 C5: pagar un plan nuevo no abre una cuenta revocada, y lo que acaba de contratar se para', () => lic(byHand.id).status === 'revoked' && lic(byHand.id).stripe_subscription_id === byHand.sub && stopped('sub_re1') === 1);
    const unpaid = account('pro'); canStop(unpaid);
    await webhook(event('invoice.payment_failed', invoicePaid(unpaid, { amount_paid: 0 })));
    await webhook(event('customer.subscription.deleted', sub(unpaid.sub, { status: 'canceled' })));
    await resume(unpaid, 'sub_re2'); await resume(unpaid, 'sub_re3');
    check('S24 C5: reanudar dos veces (dos pestañas) deja una sola suscripción cobrando', () => lic(unpaid.id).status === 'active' && lic(unpaid.id).stripe_subscription_id === 'sub_re2' && stopped('sub_re2') === 0 && stopped('sub_re3') === 1);
    await webhook(event('customer.subscription.updated', sub('sub_re2', { plan: 'pro' })));
    check('S24 C19: los avisos de la suscripción nueva sí cuentan después de reanudar', () => lic(unpaid.id).plan === 'pro');

    /* ═══ C6 — devoluciones hechas en el panel de Stripe ═══ */
    St.reset();
    const refund = (pi, o = {}) => event('charge.refunded', { id: `ch_${pi}`, object: 'charge', payment_intent: pi, amount: 2000, amount_refunded: 2000, refunded: true, ...o });
    const rf = account('pro');
    const part = await webhook(refund(rf.pi, { amount_refunded: 500, refunded: false }));
    check('S24 C6: devolver una parte no cambia la cuenta, solo queda apuntado', () => part.status === 200 && lic(rf.id).status === 'active' && stopped(rf.sub) === 0 && events(rf.id, 'REFUND_NOTED') === 1);
    const fullEvent = refund(rf.pi);
    on(`DELETE subscriptions/${rf.sub}`, { error: {} }, 500);
    const f1 = await webhook(fullEvent), openYet = lic(rf.id).status; canStop(rf); const f2 = await webhook(fullEvent);
    check('S24 C6: devolver entero el último cobro para la suscripción y acaba el plan (si Stripe falla, 500 y se repite)', () => f1.status === 500 && openYet === 'active' && f2.status === 200 && lic(rf.id).status === 'expired' && sessions(rf.id) === 0);
    await webhook(event('customer.subscription.updated', sub(rf.sub)));
    check('S24 C6: un aviso posterior no vuelve a abrir la cuenta devuelta', () => lic(rf.id).status === 'expired');

    const viaStripe = (a, invoice, latest) => { on(`GET charges/ch_${invoice}`, { id: `ch_${invoice}`, invoice }); on(`GET invoices/${invoice}`, { id: invoice, subscription: a.sub }); on(`GET subscriptions/${a.sub}`, sub(a.sub, { latest })); };
    const month = account('pro'); viaStripe(month, 'in_nov', 'in_dic');
    const oldMonth = await webhook(refund('in_nov'));
    check('S24 C6: devolver el cobro de otro mes no acaba el plan', () => oldMonth.status === 200 && lic(month.id).status === 'active' && events(month.id, 'REFUND_NOTED') === 1);
    viaStripe(month, 'in_dic', 'in_dic'); canStop(month);
    await webhook(refund('in_dic'));
    check('S24 C6: si Nokfi no tenía apuntado ese cobro, lo mira en Stripe y, si es el último, acaba el plan', () => lic(month.id).status === 'expired' && stopped(month.sub) === 1);
    on('GET charges/ch_pi_de_nadie', { id: 'ch_pi_de_nadie', invoice: null });
    const nobody = refund('pi_de_nadie'), orphan = await webhook(nobody);
    check('S24 C6: una devolución que no es de ninguna cuenta queda apuntada y no se reintenta', () => orphan.status === 200 && rowOf(nobody) === 1);

    const pk = account('pro');
    const buy = (pi, credits) => grantPack({ license_id: pk.id, pack: 'pack50', credits, amount_cents: 500, currency: 'eur', session_id: `cs_${pi}`, payment_intent: pi });
    buy('pi_pk1', 50); buy('pi_pk2', 50);
    await webhook(refund('pi_pk1', { amount: 500, amount_refunded: 100, refunded: false }));
    const before = creditBalance(pk.id);
    await webhook(refund('pi_pk1', { amount: 500, amount_refunded: 500 }));
    await webhook(refund('pi_pk1', { amount: 500, amount_refunded: 500 }));
    check('S24 C6: devolver un paquete entero quita sus créditos una sola vez; una parte, ninguno; el plan sigue', () => before === 100 && creditBalance(pk.id) === 50 && lic(pk.id).status === 'active');

    /* ═══ C7 — cambio de plan ═══ */
    St.reset();
    const change = (a, plan) => post('/api/payments/stripe/change-plan', { plan }, a.token);
    const begins = now();
    const c1 = account('pro');
    on(`GET subscriptions/${c1.sub}`, sub(c1.sub));
    on(`POST subscriptions/${c1.sub}`, async () => { await wait(60); return { status: 200, body: sub(c1.sub, { plan: 'max', start: begins }) }; });
    const [x1, x2] = await Promise.all([change(c1, 'max'), change(c1, 'max')]);
    check('S24 C7: dos clics seguidos en «Cambiar de plan» → un solo cobro y las dos respuestas bien', () => x1.status === 200 && x2.status === 200 && sent('POST', `subscriptions/${c1.sub}`).length === 1 && lic(c1.id).plan === 'max');
    await webhook(event('customer.subscription.updated', sub(c1.sub, { plan: 'pro' }), { created: begins - 5 }));
    check('S24 C19: un aviso de antes del cambio de plan no devuelve el plan viejo', () => lic(c1.id).plan === 'max');

    const c2 = account('mini');
    on(`GET subscriptions/${c2.sub}`, sub(c2.sub, { plan: 'mini' }));
    on(`POST subscriptions/${c2.sub}`, async (p) => { await wait(60); return { status: 200, body: sub(c2.sub, { plan: p['metadata[plan]'] }) }; });
    const [y1, y2] = await Promise.all([change(c2, 'pro'), wait(20).then(() => change(c2, 'max'))]);
    check('S24 C7: dos cambios distintos a la vez → solo se hace el primero; el otro recibe 409', () => y1.status === 200 && y2.status === 409 && y2.data.error === 'change_in_progress' && sent('POST', `subscriptions/${c2.sub}`).length === 1 && lic(c2.id).plan === 'pro');

    const c3 = account('mini'), body3 = sub(c3.sub, { plan: 'mini' }), keys = () => sent('POST', `subscriptions/${c3.sub}`).map((c) => c.headers['Idempotency-Key']);
    on(`GET subscriptions/${c3.sub}`, body3);
    on(`POST subscriptions/${c3.sub}`, () => { throw new Error('se cortó la red'); });
    const cut1 = await change(c3, 'max'), cut2 = await change(c3, 'max');
    check('S24 C7: si se corta la conexión con Stripe, repetir el cambio lleva la misma llave (Stripe no cobra dos veces)', () => cut1.status === 500 && cut2.status === 500 && !!keys()[0] && keys()[0] === keys()[1]);
    on(`POST subscriptions/${c3.sub}`, { error: { type: 'card_error', code: 'card_declined' } }, 402);
    const no1 = await change(c3, 'max');
    await change(c3, 'max');
    check('S24 C7: tras una tarjeta rechazada la llave cambia (si no, Stripe repetiría el rechazo con la tarjeta ya arreglada)', () => no1.status === 402 && keys()[2] === keys()[0] && keys()[3] !== keys()[2] && lic(c3.id).plan === 'mini');
    on(`GET subscriptions/${c3.sub}`, sub(c3.sub, { plan: 'max', start: begins })); S.calls.length = 0;
    const lost = await change(c3, 'max');
    check('S24 C7: si el cambio sí se hizo pero la respuesta se perdió, se pone al día la cuenta sin cobrar otra vez', () => lost.status === 200 && lic(c3.id).plan === 'max' && sent('POST', `subscriptions/${c3.sub}`).length === 0);

    /* ═══ C11 — cortar la conexión a medias ═══ */
    const { idempotency } = require('../middleware/idempotency');
    const app = require('express')(); let runs = 0;
    app.use((req, _res, next) => { req.license = { id: c1.id }; next(); });
    app.post('/trabajo', idempotency, async (_req, res) => { runs++; await wait(150); res.json({ run: runs }); });
    app.post('/sin-json', idempotency, (_req, res) => { runs++; res.status(204).end(); });
    const server = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
    const ask = (path, key, cutAfter) => new Promise((resolve) => {
      const q = http.request({ host: '127.0.0.1', port: server.address().port, path, method: 'POST', agent: false, headers: { 'Idempotency-Key': key } }, (res) => { let d = ''; res.on('data', (c) => { d += c; }); res.on('end', () => resolve({ status: res.statusCode, body: d, replayed: res.headers['idempotent-replayed'] })); });
      q.on('error', () => resolve({ status: 0 })); q.end();
      if (cutAfter) setTimeout(() => q.destroy(), cutAfter);
    });
    try {
      await ask('/trabajo', 'corte', 40);
      const during = await ask('/trabajo', 'corte'); await wait(150);
      const after = await ask('/trabajo', 'corte');
      check('S24 C11: si se corta la conexión, el reintento no repite el trabajo: espera (409) y luego recibe el resultado del primero', () => during.status === 409 && after.status === 200 && after.replayed === 'true' && JSON.parse(after.body).run === 1 && runs === 1);
      await ask('/sin-json', 'vacia'); const again = await ask('/sin-json', 'vacia');
      check('S24 C11: una respuesta sin json suelta la clave, como antes', () => again.status === 204 && runs === 3);
    } finally { server.close(); }

    /* ═══ C12 — la IA contesta algo vacío ═══ */
    const { runAnalysis } = require('../services/ai/analyze');
    const ai = { AI_PROVIDERS: process.env.AI_PROVIDERS, GROQ_API_KEY: process.env.GROQ_API_KEY };
    process.env.AI_PROVIDERS = 'groq'; process.env.GROQ_API_KEY = 'gsk_test';
    const chat = (content) => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content }, finish_reason: 'stop' }] }), text: async () => '' });
    const stripeFetch = global.fetch; let reply = '{}';
    global.fetch = async (u, x) => (String(u).includes('groq') ? chat(reply) : stripeFetch(u, x));
    const file = { name: 'ventas.csv', text: 'mes;ventas\nenero;100' };
    try {
      const e1 = account('mini');
      const empty = await runAnalysis({ license: lic(e1.id), task: 'excel', input: { module: 'total', files: [file] } });
      check('S24 C12: un informe vacío no gasta crédito y lo dice', () => empty.status === 502 && empty.body.error === 'ai_bad_output' && /no se ha descontado/.test(empty.body.message) && empty.body.credit_used === undefined && db.countAiAnalysesToday(e1.id) === 0);
      grantPack({ license_id: e1.id, pack: 'pack50', credits: 50, session_id: 'cs_c12' });
      for (let i = 0; i < 10; i++) db.reserveAiSlot(e1.id, 10);
      await runAnalysis({ license: lic(e1.id), task: 'excel', input: { module: 'total', files: [file] } });
      check('S24 C12: tampoco gasta un crédito de los comprados', () => creditBalance(e1.id) === 50);
      const e2 = account('mini'); reply = 'notas del lote';
      const step = await runAnalysis({ license: lic(e2.id), task: 'folder_map', input: { instruction: 'resume', files: [file], total_batches: 2 } });
      reply = '{}';
      const last = await runAnalysis({ license: lic(e2.id), task: 'folder', jobId: step.body.job, input: { instruction: 'resume', notes: ['notas'], file_count: 2 } });
      check('S24 C12: si ya se habían leído partes de una carpeta, el crédito cuenta y el mensaje no dice lo contrario', () => step.status === 200 && last.status === 502 && last.body.credit_used === true && !/no se ha descontado/.test(last.body.message) && db.countAiAnalysesToday(e2.id) === 1);
    } finally {
      global.fetch = stripeFetch;
      for (const [k, v] of Object.entries(ai)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    }

    /* ═══ B5 — borrar una cuenta desde el panel de administración ═══ */
    St.reset();
    const del = account('pro'), files = require('../services/files'), fs = require('fs'), path = require('path');
    const saved = files.saveUpload(del.id, Buffer.from('%PDF-1.4 factura'), { id: 'up_s24d', name: 'factura.pdf', livemode: 1 });
    const disk = path.join(files.DIR, files.diskNameOf('up_s24d'));
    db.audit('LICENSE_CREATED_STRIPE_SUB', { license_id: del.id, detail: `email=${del.l.email}` });
    db.reserveAiSlot(del.id, 10);
    const stored = !!saved.file && fs.existsSync(disk);
    canStop(del); on(`DELETE customers/${del.l.stripe_customer_id}`, { error: {} }, 500);
    const b1 = await call('DELETE', `/api/admin/licenses/${del.id}`, { auth: ADMIN, headers: OWN_IP }), still = !!lic(del.id);
    on(`DELETE customers/${del.l.stripe_customer_id}`, { deleted: true });
    const b2 = await call('DELETE', `/api/admin/licenses/${del.id}`, { auth: ADMIN, headers: OWN_IP });
    const hash = `sha256:${crypto.createHash('sha256').update(del.l.email).digest('hex')}`;
    check('S24 B5: si Stripe no contesta, el panel no borra la cuenta (502) y se puede repetir', () => b1.status === 502 && still);
    check('S24 B5: borrar desde el panel para la suscripción, borra el cliente de Stripe y no deja sus documentos, su email ni su uso', () => b2.status === 200 && !lic(del.id) && stopped(del.sub) === 2 && sent('DELETE', `customers/${del.l.stripe_customer_id}`).length === 2
      && !getDB().prepare('SELECT 1 FROM audit_log WHERE instr(detail, ?) > 0').get(del.l.email) && !!getDB().prepare('SELECT 1 FROM audit_log WHERE instr(detail, ?) > 0').get(hash)
      && !getDB().prepare('SELECT 1 FROM ai_usage WHERE license_id = ?').get(del.id) && stored && !fs.existsSync(disk));
  } finally { St.restore(); }
};
