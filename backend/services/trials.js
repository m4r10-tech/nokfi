/**
 * services/trials.js — una prueba gratis por tarjeta (S15b P4; en su archivo desde S24).
 *
 * De la tarjeta se guarda su huella (card.fingerprint de Stripe) y de qué suscripción es. Si llega otra suscripción con la misma
 * tarjeta, se le acaba la prueba y Stripe cobra el primer mes. Si Stripe no contesta en el alta, la cuenta se crea igual con
 * trial_check = 1 y se vuelve a mirar cada hora mientras dure la prueba (antes se quedaba sin mirar).
 */

'use strict';

const { getDB, getLicenseById, updateSubscription, audit } = require('../db/database');
const { setBilling } = require('../db/billing');
const { stripeApi, isGone, subscriptionPeriodEnd } = require('../utils/stripe');

const iso = (unix) => (unix ? new Date(unix * 1000).toISOString() : undefined);

/** → { ended, pending, current_period_ends_at? }; pending = no se ha podido saber. Nunca lanza: un fallo aquí no puede dejar a
 *  quien paga sin su cuenta. */
async function checkTrialCard(sub, ip) {
  if (!process.env.STRIPE_SECRET_KEY) return { ended: false, pending: false };
  try {
    const pmId = sub.default_payment_method?.id || sub.default_payment_method;
    if (!pmId) throw new Error('todavía no tiene método de pago');
    const pm = await stripeApi('GET', `payment_methods/${encodeURIComponent(pmId)}`);
    if (!pm.ok) throw new Error(`método de pago: ${pm.status}`);
    const fingerprint = pm.data?.card?.fingerprint;
    if (!fingerprint) return { ended: false, pending: false };
    const db = getDB();
    const seen = db.prepare('SELECT subscription_id FROM trial_fingerprints WHERE fingerprint = ?').get(fingerprint);
    if (!seen) db.prepare('INSERT INTO trial_fingerprints (fingerprint, subscription_id) VALUES (?, ?)').run(fingerprint, sub.id);
    if (!seen || seen.subscription_id === sub.id) return { ended: false, pending: false };
    const up = await stripeApi('POST', `subscriptions/${encodeURIComponent(sub.id)}`, { trial_end: 'now', proration_behavior: 'none' });
    if (!up.ok) throw new Error(`no se pudo acabar la prueba repetida: ${up.status} ${up.data?.error?.message || ''}`);
    audit('TRIAL_REPEATED_CARD', { ip, detail: `sub=${sub.id} sin trial: la tarjeta ya tuvo uno` });
    return { ended: true, pending: false, current_period_ends_at: iso(subscriptionPeriodEnd(up.data)) };
  } catch (e) {
    console.error('[TRIAL] no se pudo mirar la tarjeta de %s: %s', sub.id, e.message);
    return { ended: false, pending: true };
  }
}

/** Cada hora: las pruebas que se quedaron sin mirar. Si al final se acaba, los avisos de Stripe actualizan la cuenta. */
async function retryTrialChecks() {
  if (!process.env.STRIPE_SECRET_KEY) return;
  const rows = getDB().prepare("SELECT id, stripe_subscription_id AS sub FROM licenses WHERE trial_check = 1 AND status = 'active' AND stripe_subscription_id IS NOT NULL").all();
  for (const { id, sub: subId } of rows) {
    try {
      const r = await stripeApi('GET', `subscriptions/${encodeURIComponent(subId)}`);
      if (!r.ok && !isGone(r)) continue;
      const trialing = r.ok && r.data.status === 'trialing';
      // Tampoco se pudo leer la suscripción en el alta: se rellenan ahora la fecha de fin de la prueba y la del periodo.
      if (trialing && !getLicenseById(id)?.trial_ends_at) updateSubscription(id, { trial_ends_at: iso(r.data.trial_end), current_period_ends_at: iso(subscriptionPeriodEnd(r.data)) });
      if (!trialing || !(await checkTrialCard(r.data, null)).pending) setBilling(id, { trial_check: 0 });
    } catch (e) { console.error('[TRIAL]', e.message); }
  }
}

module.exports = { checkTrialCard, retryTrialChecks };
