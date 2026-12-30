/**
 * services/withdrawals.js — desistir del contrato con Nokfi (S24; arts. 102 a 108 y 106 bis del RDL 1/2007).
 *
 * Solo quien contrata como particular y no ha emitido facturas con Nokfi (`buyerOf`): un profesional no tiene este derecho y cancela
 * como siempre. Tiene 14 días desde que contrata
 * (alta, cambio de plan, reanudar tras un impago o comprar un paquete de créditos) y paga lo que haya usado: los días del plan ya
 * empezados y los créditos gastados. Se hace en /app/desistir (routes/withdrawal.js):
 *   - con la sesión iniciada, en el momento: se acaba el plan (o se quitan los créditos), se para la suscripción y se calcula lo que
 *     hay que devolver;
 *   - sin sesión, con un formulario: se apunta y se avisa, y nada más. Quien sabe un email no puede cerrar la cuenta de otro.
 * El dinero no se devuelve solo: al dueño de Nokfi le llega la cifra exacta con el enlace al cobro en Stripe, y el informe diario se
 * lo recuerda hasta que Stripe dice que está devuelto (charge.refunded, o mirándolo cada hora).
 * Lo que falle (Stripe o el correo no contestan) se repite cada hora: el desistimiento vale desde que se presenta.
 */

'use strict';

const crypto = require('crypto');
const { getDB, getLicenseById, audit } = require('../db/database');
const B = require('../db/billing');
const { unspentPacks, revokePackCredits } = require('../db/credits');
const { stripeApi, stopSubscription } = require('../utils/stripe');
const { todayMadrid, addDays } = require('./invoicing/model');
const { nextWorkday } = require('./invoicing/deals');
const E = require('../utils/withdrawalEmails');

const DAYS = 14;            // para desistir y, desde que se desiste, para devolver el dinero
const FORMS_PER_EMAIL = 2;  // formularios sin sesión en 24 h: por correo…
const FORMS_PER_DAY = 100;  // …y en total
const WATCH_DAYS = 60;      // hasta cuándo se mira en Stripe si ya se ha devuelto
const DAY = 86400000;

/** Último día para desistir de lo contratado en ese momento: 14 días naturales sin contar el primero; si acaba en un día que no es
 *  hábil, el siguiente que lo sea. */
const lastDay = (iso) => nextWorkday(addDays(todayMadrid(new Date(iso)), DAYS));
const unix = (date) => Math.floor(new Date(date).getTime() / 1000);

/** Facturas de verdad que ha emitido (las de prueba de la API no cuentan). */
const issuedInvoices = (license_id) => getDB().prepare('SELECT COUNT(*) c FROM invoices WHERE license_id = ? AND livemode = 1').get(license_id).c;
/** Quién contrata, a efectos de este derecho: quien emite facturas con Nokfi lo usa para su negocio, aunque al pagar dijera que es un
 *  particular. Si no, un negocio podría contratar, hacer sus facturas en un día, desistir y pagar solo ese día. */
const buyerOf = (license) => (license.buyer === 'consumer' && issuedInvoices(license.id) ? 'business' : license.buyer);

/** Lo que aún puede desistir esta cuenta: su plan y los paquetes con créditos sin gastar. */
function openContracts(license, now = new Date()) {
  if (buyerOf(license) !== 'consumer') return [];
  const out = unspentPacks(license.id).map((p) => ({ id: `pack-${p.id}`, credits: p.credits, left: p.left, since: `${p.created_at.replace(' ', 'T')}Z`, purchase: p }));
  if (license.status === 'active' && license.stripe_subscription_id && license.contract_at) out.unshift({ id: 'plan', plan: license.plan, since: license.contract_at });
  return out.map((c) => ({ ...c, until: lastDay(c.since) })).filter((c) => c.until >= todayMadrid(now));
}

/** Hasta cuándo puede desistir de algo (AAAA-MM-DD), o null. */
const withdrawalUntil = (license) => openContracts(license).map((c) => c.until).sort().pop() || null;

/* ── Cuánto hay que devolver (céntimos) ── */

/** De un paquete: lo que costaron los créditos sin gastar. */
function packPayment({ credits, left, purchase }) {
  const paid = Number(purchase.amount_cents) || 0, used = credits - left;
  return { pi: purchase.payment_intent, kind: 'pack', paid, used, total: credits, refund: paid - Math.floor(paid * used / credits), before: 0, refunded: 0 };
}

/** Del plan, según las facturas de Stripe: cuentan los cobros desde el primer contrato que sigue en plazo (quien cambia de plan a los
 *  tres días puede desistir de los dos), y de cada uno se descuentan los días ya empezados. */
async function planPayments({ subscription, since }, at) {
  const r = await stripeApi('GET', 'invoices', { subscription, status: 'paid', limit: '100', 'expand[]': 'data.charge' });
  if (!r.ok) throw new Error(`facturas de la suscripción: ${r.status}`);
  const all = r.data.data.map((i) => ({ ...i, start: i.lines.data[0].period.start, end: i.lines.data[0].period.end })).sort((a, b) => a.start - b.start || a.created - b.created);
  const contracts = all.filter((i) => ['subscription_create', 'subscription_update'].includes(i.billing_reason) && lastDay(i.created * 1000) >= todayMadrid(at));
  const from = Math.min(unix(since), ...contracts.map((i) => i.created));
  return all.flatMap((i, n) => {
    if (i.created < from || !(i.amount_paid > 0)) return [];
    const until = Math.min(unix(at), all[n + 1]?.start ?? Infinity);
    const total = Math.max(1, Math.round((i.end - i.start) / 86400));
    const used = Math.min(total, Math.max(1, Math.ceil((until - i.start) / 86400)));
    const before = i.charge?.amount_refunded || 0;
    return [{ pi: i.payment_intent, kind: 'plan', paid: i.amount_paid, used, total, refund: Math.max(0, i.amount_paid - Math.floor(i.amount_paid * used / total) - before), before, refunded: before }];
  });
}

const totalRefund = (payments) => payments.reduce((sum, p) => sum + p.refund, 0);
/** Paquetes que entran en un desistimiento: el suyo, o todos los que tengan créditos sin gastar si se desiste del plan. */
const packsOf = (license, contract, at) => openContracts(license, at).filter((c) => c.purchase && (contract === 'plan' || c.id === contract));
/** Todos los cobros de un contrato abierto, con lo que toca devolver de cada uno. */
const paymentsOf = async (license, c, at) => [
  ...(c.id === 'plan' ? await planPayments({ subscription: license.stripe_subscription_id, since: c.since }, at) : []),
  ...packsOf(license, c.id, at).map(packPayment)
];

/* ── Con sesión ── */

/** Lo que ve quien entra en /app/desistir: cada contrato con lo que se le devolvería. `refund` null = Stripe no contesta. */
async function listContracts(license, at = new Date()) {
  const out = [];
  for (const c of openContracts(license, at)) {
    let payments = null;
    try { payments = await paymentsOf(license, c, at); } catch (e) { console.error('[DESISTIR]', e.message); }
    out.push({ id: c.id, plan: c.plan, credits: c.credits, since: c.since, until: c.until, ...amounts(payments) });
  }
  return out;
}
const amounts = (payments) => ({ refund: payments && totalRefund(payments), payments: payments && payments.map(({ kind, paid, used, total }) => ({ kind, paid, used, total })) });

/** Lo que se contesta a quien desiste. */
const receipt = (w) => ({ reference: w.reference, contract: w.contract, email: w.email, created_at: w.created_at, refund_by: w.refund_by, ...amounts(w.payments) });

const newReference = () => `DES-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
/** Nombre escrito por la persona: va en un email, así que solo letras, espacios, guiones y apóstrofos. */
const personName = (raw) => (typeof raw === 'string' ? raw : '').replace(/[^\p{L}\p{M}'’ -]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

/** Desiste ya. → { status, body } */
async function withdraw(license, { contract, name, lang }, ip) {
  const at = new Date();
  const person = personName(name);
  if (person.length < 2) return { status: 400, body: { error: 'name_required', message: 'Escribe tu nombre.' } };
  const open = openContracts(license, at).find((c) => c.id === contract);
  if (!open) return { status: 409, body: { error: 'withdrawal_closed', message: 'Ya no puedes desistir de ese contrato.' } };
  let plan = [];
  if (contract === 'plan') {
    plan = await planPayments({ subscription: license.stripe_subscription_id, since: open.since }, at).catch((e) => { console.error('[DESISTIR]', e.message); return null; });
  }
  // Desde aquí, sin esperas: con dos clics a la vez, el segundo se encuentra el primero ya hecho.
  const w = getDB().transaction(() => {
    const done = B.withdrawalOf(license.id, contract);
    if (done && done.created_at >= open.since) return done; // S24: el de un contrato anterior no cuenta
    const packs = packsOf(getLicenseById(license.id), contract, at);
    for (const p of packs) revokePackCredits(p.purchase.id, p.left);
    if (contract === 'plan') B.endPlan(license.id, at.toISOString());
    const payments = plan && [...plan, ...packs.map(packPayment)];
    audit('WITHDRAWAL', { license_id: license.id, ip, detail: `contrato=${contract}` });
    return B.insertWithdrawal({
      reference: newReference(), license_id: license.id, source: 'account', contract, name: person, email: license.email, lang: E.langOf(lang),
      detail: { plan: open.plan, credits: open.credits, since: open.since, packs: packs.map(packPayment) }, payments,
      subscription_id: license.stripe_subscription_id, stopped_at: contract === 'plan' ? null : at.toISOString(),
      refund_by: addDays(todayMadrid(at), DAYS), refunded_at: payments && !totalRefund(payments) ? at.toISOString() : null, created_at: at.toISOString()
    });
  })();
  finish(w.id).catch((e) => console.error('[DESISTIR]', e.message));
  return { status: 200, body: receipt(w) };
}

/* ── Sin sesión ── */

/** Formulario: apunta el desistimiento de la cuenta que tenga ese correo y avisa. Quien lo manda recibe siempre la misma respuesta. */
function requestByForm({ name, email, contract, lang }, ip) {
  const now = new Date(), day = new Date(now.getTime() - DAY).toISOString();
  const license = getDB().prepare("SELECT * FROM licenses WHERE email = ? AND billing_model = 'subscription' ORDER BY status = 'active' DESC, id DESC").get(email);
  if (!license || B.recentForms(email, day) >= FORMS_PER_EMAIL || B.recentForms(null, day) >= FORMS_PER_DAY) return;
  const iso = now.toISOString();
  audit('WITHDRAWAL_FORM', { license_id: license.id, ip });
  const w = B.insertWithdrawal({
    reference: newReference(), license_id: license.id, source: 'form', contract, name, email, lang: E.langOf(lang), detail: { plan: license.plan }, payments: [],
    stopped_at: iso, refunded_at: iso, refund_by: addDays(todayMadrid(now), DAYS), created_at: iso
  });
  finish(w.id).catch((e) => console.error('[DESISTIR]', e.message));
}

/* ── Lo que va detrás: parar la suscripción, calcular y los dos emails ── */

const busy = new Set();
async function finish(id) {
  if (busy.has(id)) return;
  busy.add(id);
  try {
    let w = B.getWithdrawal(id);
    const step = async (run) => {
      try { w = B.updateWithdrawal(id, await run()); } catch (e) { console.error('[DESISTIR] %s: %s', w.reference, e.message); }
    };
    const now = () => new Date().toISOString();
    if (!w.stopped_at) await step(async () => { await stopSubscription(w.subscription_id); return { stopped_at: now() }; });
    if (!w.payments) await step(async () => {
      const payments = [...await planPayments({ subscription: w.subscription_id, since: w.detail.since }, new Date(w.created_at)), ...w.detail.packs];
      return { payments, refunded_at: totalRefund(payments) ? undefined : now() };
    });
    if (!w.ack_at) await step(async () => { if (w.email) await E.sendAck(w); return { ack_at: now() }; });
    if (!w.owner_at && w.payments) await step(async () => { await E.sendOwnerNotice(w, w.source === 'form' ? await factsAbout(w) : null); return { owner_at: now() }; });
  } finally { busy.delete(id); }
}

/** Para que el dueño decida qué contestar a un formulario: qué dijo al contratar, si parece un negocio, si está en plazo y cuánto le
 *  tocaría (`payments`). */
async function factsAbout(w) {
  const license = w.license_id && getLicenseById(w.license_id);
  if (!license) return null;
  const billing = require('../db/invoicing').getBillingProfile(license.id), at = new Date(w.created_at);
  const open = openContracts(license, at).filter((c) => w.contract === 'plan' ? c.id === 'plan' : c.purchase);
  return {
    buyer: license.buyer, open: open.length > 0, payments: (await Promise.all(open.map((c) => paymentsOf(license, c, at)))).flat(),
    since: license.contract_at || `${license.created_at.replace(' ', 'T')}Z`,
    invoices: issuedInvoices(license.id), tax_id: !!billing?.tax_id, customer: license.stripe_customer_id
  };
}

/** Stripe ha devuelto dinero de ese cobro (`amount` = total devuelto hasta ahora). → el desistimiento al que corresponde, o null. */
function noteRefund(pi, amount) {
  const w = pi && B.withdrawalByPayment(pi);
  if (!w) return null;
  const payments = w.payments.map((p) => (p.pi === pi ? { ...p, refunded: Math.max(p.refunded, Number(amount) || 0) } : p));
  const done = payments.every((p) => p.refunded >= p.before + p.refund);
  return B.updateWithdrawal(w.id, { payments, refunded_at: done ? new Date().toISOString() : undefined });
}

/** Cada hora: lo que quedó a medias y si el dueño ya ha devuelto el dinero (por si el aviso charge.refunded no está activado). */
async function runWithdrawals(now = new Date()) {
  const since = new Date(now.getTime() - WATCH_DAYS * DAY).toISOString();
  for (const { id } of B.openWithdrawals().filter((w) => w.created_at >= since)) {
    await finish(id);
    const w = B.getWithdrawal(id);
    if (w.refunded_at || !process.env.STRIPE_SECRET_KEY) continue;
    for (const p of (w.payments || []).filter((x) => x.pi && x.refunded < x.before + x.refund)) {
      try {
        const r = await stripeApi('GET', `payment_intents/${encodeURIComponent(p.pi)}`, { 'expand[]': 'latest_charge' });
        if (r.ok) noteRefund(p.pi, r.data.latest_charge?.amount_refunded);
      } catch (e) { console.error('[DESISTIR] %s: %s', w.reference, e.message); }
    }
  }
}

/** Lo que añade el email de la clave si contrata como particular. */
const keyEmailNote = (license, lang) => (license.buyer === 'consumer' ? E.keyEmailNote(lang, license, withdrawalUntil(license)) : '');

/** Para el informe diario del dueño: devoluciones pendientes (hasta una semana después del último día) y formularios de ayer. */
function reportLines(now = new Date()) {
  const today = todayMadrid(now), yesterday = new Date(now.getTime() - DAY).toISOString();
  const pending = B.openWithdrawals().filter((w) => !w.refunded_at && today <= addDays(w.refund_by, 7)).map((w) => E.reportLine(w, today));
  const forms = B.recentForms(null, yesterday);
  return forms ? [...pending, `Desistimientos pedidos con el formulario desde ayer: ${forms}. Mira tu correo y contéstales`] : pending;
}

module.exports = { buyerOf, withdrawalUntil, listContracts, withdraw, requestByForm, personName, noteRefund, runWithdrawals, reportLines, keyEmailNote, openContracts, planPayments };
