/**
 * routes/payments.js
 *
 * Creación de la intención/sesión de pago para SUSCRIPCIONES mensuales (Fase 3).
 * La generación REAL de la licencia ocurre en routes/webhooks.js, nunca aquí
 * (sección 4 del proyecto: "la clave nunca existe antes del pago confirmado").
 *
 * Modelo de billing (Fase 3): suscripción mensual de 3 tiers vía Stripe.
 *   mini  €5/mes   → 500 céntimos    (+ trial gratis de 14 días con tarjeta)
 *   pro   €20/mes  → 2000 céntimos
 *   max   €50/mes  → 5000 céntimos
 * Precios, céntimos y planes válidos se leen de config/plans.js (fuente única;
 * antes eran literales duplicados aquí + database.js + webhooks.js + admin.js).
 * El viejo pago único lifetime (€150) queda ELIMINADO.
 *
 * Modelo de cobro (S15b, decidido 2026-11-07): cualquier cambio de plan (subida
 * o bajada) cobra HOY el precio completo del plan nuevo y empieza un periodo
 * nuevo de un mes desde hoy; sin prorrateos ni devoluciones. Si el cobro falla,
 * el plan no cambia. Cambiar durante el trial acaba el trial y cobra hoy.
 * Cancelar = sigue hasta el final del periodo pagado. El cambio de plan ya NO
 * está en el Customer Portal (solo tarjeta, facturas y cancelar): lo hace
 * POST /stripe/change-plan con billing_cycle_anchor=now + proration_behavior=none
 * + payment_behavior=error_if_incomplete.
 *
 * Trial (solo mini): el checkout incluye subscription_data[trial_period_days]
 * = TRIAL_DAYS. NO se manda trial_settings[end_behavior][type]: Checkout Sessions
 * no admite ese campo (es de la API de Subscriptions) y Stripe lo rechaza con
 * "unknown parameter"; el comportamiento por defecto al acabar el trial es
 * empezar a cobrar (= el "release" que se quiere). Stripe exige tarjeta en el
 * checkout (no cobra al instante) pero NO impide reusar la misma tarjeta para
 * otro trial con otro email: el anti-farmeo lo hace el webhook
 * checkout.session.completed comparando la huella de la tarjeta
 * (card.fingerprint) con la tabla trial_fingerprints; si ya tuvo trial, se acaba
 * la prueba en el acto y se cobra el primer mes. Si un cobro de renovación
 * falla, el webhook invoice.payment_failed para la suscripción y bloquea la
 * cuenta hasta que se pague un plan nuevo (POST /stripe/resume-checkout).
 *
 * Endpoints:
 *   POST /api/payments/stripe/create-checkout         → Checkout de suscripción
 *   POST /api/payments/stripe/create-portal-session   → Customer Portal (tarjeta, facturas, cancelar), auth Bearer
 *   GET  /api/payments/stripe/change-plan/preview     → importe y fecha de fin antes de cambiar, auth Bearer
 *   POST /api/payments/stripe/change-plan             → cambio de plan con cobro completo hoy, auth Bearer
 *   POST /api/payments/stripe/cancel                  → cancelar al final del periodo pagado, auth Bearer
 *   POST /api/payments/stripe/resume-checkout         → cuenta bloqueada por impago: pagar un plan y reanudar
 *   GET  /api/payments/stripe/reveal                  → muestra la clave recién comprada en /reveal (una vez)
 *   GET  /api/payments/plans                          → catálogo público de planes y paquetes (anti-drift, sin auth)
 *   GET  /api/payments/credits                        → saldo de créditos de paquetes y compras, auth Bearer (S15b, U1)
 *   POST /api/payments/stripe/credit-checkout         → Checkout de pago único de un paquete de créditos (S15b, U1)
 *   GET  /api/payments/config                         → clave publicable de Stripe para el pago integrado (S18, sin auth)
 *
 * S18 — pago integrado: create-checkout, credit-checkout y resume-checkout
 * aceptan `embedded: true` (el booleano). Entonces la sesión se crea con
 * ui_mode=embedded y return_url (= su success_url) en vez de success_url y
 * cancel_url, y responden { client_secret } en lugar de { checkout_url }. El
 * resto de la sesión (validaciones, límites, metadatos, auditoría) es igual.
 * ui_mode=embedded es el nombre que admite la API fijada 2024-04-10
 * (`embedded_page` exige una versión posterior; comprobado en la T0).
 */

'use strict';

const CHECKOUT_LOCALES = ['es', 'en', 'fr', 'it', 'de', 'pl'];
const express = require('express');
const router = express.Router();

const { getLicenseByPaymentRef, getLicenseById, getSession, updateSubscription, getDB, audit } = require('../db/database');
const { requireLicense } = require('../middleware/requireLicense');
const { setBilling } = require('../db/billing');
const { buyerOf } = require('../services/withdrawals');
const { stripeApi, subscriptionPeriodEnd } = require('../utils/stripe');
const rateLimit = require('../utils/rateLimit');

// Fuente única de planes: precios (céntimos + EUR + nombre), planes válidos,
// saneamiento, y configuración del trial. Sustituye a los literales locales
// PLAN_PRICES / VALID_PLANS / coercePlan que vivían aquí antes (drift-prone).
const { PLANS, coercePlan, planHasTrial, TRIAL_DAYS, VALID_PLANS, CREDIT_PACKS, packPriceEnv } = require('../config/plans');
const { creditBalance, listPurchases } = require('../db/credits');
// Misma versión de API que routes/webhooks.js (un sólo declarador).
const STRIPE_API_VERSION = require('../config/stripe-version');
const { fetchWithTimeout } = require('../utils/http');
const { isEmail } = require('../utils/email');
const safe = require('../utils/safeRoute');

/* ──────────────────────────────────────────────────────────
   S18 — modo incrustado (Stripe Embedded Checkout), común a los 3 checkouts.
   Solo `embedded === true` activa el modo; cualquier otro valor ("true", 1…)
   sigue con la redirección de siempre.
────────────────────────────────────────────────────────── */
/** Parámetros de UI de la Checkout Session: redirección (success_url + cancel_url,
 *  como siempre) o incrustada (ui_mode=embedded + return_url = successUrl). */
function checkoutUiParams(successUrl, cancelUrl, embedded) {
  return embedded === true
    ? { 'ui_mode': 'embedded', 'return_url': successUrl }
    : { 'success_url': successUrl, 'cancel_url': cancelUrl };
}
/** Respuesta al frontend según el modo: { client_secret } o { checkout_url }. */
function checkoutResponse(session, embedded) {
  return embedded === true ? { client_secret: session.client_secret } : { checkout_url: session.url };
}

/* GET /api/payments/config → { publishable_key }   (público, sin auth)
   La clave publicable de Stripe para montar el pago integrado. Se pide en el
   momento (no va en el build). Solo sale si es una pk_test_/pk_live_: si falta
   o alguien puso por error una clave secreta (sk_/rk_), devuelve null. */
router.get('/config', (req, res) => {
  const pk = (process.env.STRIPE_PUBLISHABLE_KEY || '').trim();
  res.json({ publishable_key: /^pk_(test|live)_/.test(pk) ? pk : null });
});

/* ═─────────────────────────────────────────────────────────
   Rate-limit propio para create-checkout (defensa en profundidad).
   create-checkout no está detrás de requireLicense (es pre-pago, solo email+plan)
   y solo cae bajo el limiter general (200/15min) → un abuso podría crear muchas
   Checkout Sessions de Stripe (coste/ruido). Este limiter más estricto por IP
   (6 por minuto; S18d: antes 10) cubre ese hueco sin tocar el resto de pagos. Lo
   comparte resume-checkout (mismo contador). Los packs tienen el suyo (10/min).
────────────────────────────────────────────────────────── */
const checkoutLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 6,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'rate_limited', message: 'Demasiados intentos de pago. Espera un momento.' }
});

/* ──────────────────────────────────────────────────────────
   GET /api/payments/plans

   Catálogo público de planes — único punto de verdad del FRONTEND para precios,
   cuotas y trial. El operador define el precio en .env (PLAN_PRICE_*_EUR) y al
   reiniciar el backend este endpoint refleja el cambio; Pricing.jsx lo fetcha y
   así SIEMPRE muestra el precio que Stripe va a cobrar (anti-drift: nada de
   hardcodear precios en el frontend). No requiere auth ni claves de Stripe.

   Devuelve: { plans: [{ id, name, price_eur, quota, trial }, ...],
               credit_packs: [{ id, credits, price_eur }, ...] }   (S15b, U1)
   `quota` = créditos al día del plan (antes «análisis de IA al día»).
────────────────────────────────────────────────────────── */
const packList = () => Object.keys(CREDIT_PACKS).map(id => ({ id, credits: CREDIT_PACKS[id].credits, price_eur: CREDIT_PACKS[id].eur }));

router.get('/plans', (req, res) => {
  const plans = Object.keys(PLANS).map(id => ({
    id,
    name: PLANS[id].name,
    price_eur: PLANS[id].eur,
    quota: PLANS[id].quota,
    trial: planHasTrial(id)
  }));
  res.json({ plans, credit_packs: packList() });
});

/* ──────────────────────────────────────────────────────────
   S15b (U1) — Paquetes de créditos (pago único, no caducan)

   Solo con un plan activo (Q1: el paquete amplía el plan, no lo sustituye).
   Se gastan cuando se acaban los créditos del día (Q2) y el saldo es el mismo
   en la web y en /api/v1 (Q3). El cobro es un Checkout mode=payment con el
   Price de STRIPE_PRICE_PACK_<créditos>; los créditos los suma el webhook
   checkout.session.completed (idempotente por sesión), nunca este endpoint.
────────────────────────────────────────────────────────── */
const PERIOD_GRACE_MS = 3 * 86400000; // la renovación (invoice.paid) puede llegar algo después del fin del periodo
function hasActivePlan(license) {
  if (license.status !== 'active' || license.blocked_reason || !VALID_PLANS.includes(license.plan)) return false;
  if (license.current_period_ends_at && Date.parse(license.current_period_ends_at) + PERIOD_GRACE_MS <= Date.now()) return false;
  return true;
}

// Límite propio (mismo criterio que checkoutLimiter, contador aparte).
const packCheckoutLimiter = rateLimit({
  windowMs: 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false,
  message: { error: 'rate_limited', message: 'Demasiados intentos de pago. Espera un momento.' }
});

/* GET /api/payments/credits   (auth: Bearer) → { balance, can_buy, packs, purchases } */
router.get('/credits', requireLicense, (req, res) => {
  res.json({
    balance: creditBalance(req.license.id),
    can_buy: hasActivePlan(req.license),
    packs: packList(),
    purchases: listPurchases(req.license.id, 20)
  });
});

const PACK_CHECKOUT_TEXT = {
  es: n => `Compras ${n} créditos de IA para Nokfi. No caducan y no son reembolsables.`,
  en: n => `You are buying ${n} Nokfi AI credits. They never expire and are non-refundable.`,
  fr: n => `Vous achetez ${n} crédits d'IA Nokfi. Ils n'expirent pas et ne sont pas remboursables.`,
  de: n => `Du kaufst ${n} KI-Credits für Nokfi. Sie verfallen nicht und werden nicht erstattet.`,
  it: n => `Stai acquistando ${n} crediti IA di Nokfi. Non scadono e non sono rimborsabili.`,
  pl: n => `Kupujesz ${n} kredytów AI w Nokfi. Nie wygasają i nie podlegają zwrotowi.`
};
// S24: un particular tiene 14 días para echarse atrás y paga los créditos que haya gastado; aquí pide poder usarlos ya.
const PACK_CONSUMER_TEXT = {
  es: n => `Compras ${n} créditos de IA para Nokfi. No caducan. Pides poder usarlos desde hoy: si desistes en 14 días, te devolvemos los que no hayas gastado.`,
  en: n => `You are buying ${n} Nokfi AI credits. They never expire. You ask to be able to use them from today: if you withdraw within 14 days, we refund the ones you have not used.`,
  fr: n => `Vous achetez ${n} crédits d'IA Nokfi. Ils n'expirent pas. Vous demandez à pouvoir les utiliser dès aujourd'hui : si vous vous rétractez dans les 14 jours, nous vous remboursons ceux que vous n'avez pas utilisés.`,
  de: n => `Du kaufst ${n} KI-Credits für Nokfi. Sie verfallen nicht. Du möchtest sie ab heute nutzen können: Wenn du innerhalb von 14 Tagen widerrufst, erstatten wir dir die nicht genutzten.`,
  it: n => `Stai acquistando ${n} crediti IA di Nokfi. Non scadono. Chiedi di poterli usare da oggi: se recedi entro 14 giorni, ti rimborsiamo quelli che non hai usato.`,
  pl: n => `Kupujesz ${n} kredytów AI w Nokfi. Nie wygasają. Prosisz o możliwość korzystania z nich od dziś: jeśli odstąpisz od umowy w ciągu 14 dni, zwrócimy pieniądze za niewykorzystane.`
};
const packCheckoutMessage = (credits, locale, buyer) => {
  const texts = buyer === 'consumer' ? PACK_CONSUMER_TEXT : PACK_CHECKOUT_TEXT;
  return (texts[locale] || texts.es)(credits);
};

/* POST /api/payments/stripe/credit-checkout  { pack, locale, embedded? }   (auth: Bearer) → { checkout_url } | { client_secret } */
router.post('/stripe/credit-checkout', packCheckoutLimiter, requireLicense, safe(async (req, res) => {
  const license = req.license;
  const pack = String(req.body?.pack || '');
  if (!CREDIT_PACKS[pack]) return res.status(400).json({ error: 'invalid_pack' });
  if (!hasActivePlan(license)) {
    return res.status(403).json({ error: 'plan_required', message: 'Los paquetes de créditos solo se pueden comprar con un plan activo.' });
  }
  if (!process.env.STRIPE_SECRET_KEY) return res.status(500).json({ error: 'stripe_not_configured' });
  const priceId = process.env[packPriceEnv(pack)];
  if (!priceId) return res.status(500).json({ error: 'stripe_price_not_configured' });

  const back = `${process.env.APP_PUBLIC_URL}/app/configuracion?s=plan`;
  const params = {
    'mode': 'payment',
    ...checkoutUiParams(`${back}&credits=ok`, `${back}&credits=cancelled`, req.body?.embedded),
    'line_items[0][price]': priceId,
    'line_items[0][quantity]': '1',
    'metadata[kind]': 'credit_pack',
    'metadata[pack]': pack,
    'metadata[license_id]': String(license.id),
    'payment_intent_data[metadata][kind]': 'credit_pack',
    'payment_intent_data[metadata][pack]': pack,
    'payment_intent_data[metadata][license_id]': String(license.id)
  };
  if (license.stripe_customer_id) params.customer = license.stripe_customer_id;
  else params.customer_email = license.email;
  if (CHECKOUT_LOCALES.includes(req.body?.locale)) params.locale = req.body.locale;
  // El Checkout solo muestra el producto «Paquetes de créditos» y el precio:
  // junto al botón de pagar se dice cuántos créditos se compran.
  params['custom_text[submit][message]'] = packCheckoutMessage(CREDIT_PACKS[pack].credits, req.body?.locale, buyerOf(license));

  try {
    const r = await stripeApi('POST', 'checkout/sessions', params);
    if (!r.ok) {
      console.error('[STRIPE PACK] Error creando checkout:', r.status, r.data?.error?.message);
      return res.status(502).json({ error: 'stripe_error' });
    }
    audit('CREDIT_PACK_CHECKOUT', { license_id: license.id, ip: req.ip, detail: `pack=${pack}` });
    res.json(checkoutResponse(r.data, req.body?.embedded));
  } catch (e) {
    console.error('[STRIPE PACK] Excepción:', e.message);
    res.status(500).json({ error: 'internal_error' });
  }
}));

/* ──────────────────────────────────────────────────────────
   GET /api/payments/stripe/reveal?session_id=...

   Página /reveal al volver de Stripe Checkout: muestra la clave recién
   comprada en la web (además del email, que ya se envía en el webhook).
   No requiere auth — el `session_id` es la URL-secreta que Stripe solo
   entrega al navegador del comprador (va en el success_url). No expone
   nada que el comprador no tenga ya en su bandeja de entrada.

   S15b (P6): la clave se muestra UNA vez. La primera lectura guarda
   key_revealed_at; se tolera repetir durante REVEAL_GRACE_MS (recarga de la
   página o el doble efecto de React en desarrollo) y después responde 410
   already_revealed: la URL queda en el historial del navegador y no debe
   servir para ver la clave días después (la tiene en su email).

   Estados:
     200 → { key, email, plan, trial, trial_ends_at }  licencia creada por el webhook
     404 → { error: 'not_found' }         el webhook aún no ha llegado (o el id no existe)
     410 → { error: 'already_revealed' }  ya se mostró
────────────────────────────────────────────────────────── */
const REVEAL_GRACE_MS = 2 * 60 * 1000;
router.get('/stripe/reveal', (req, res) => {
  const session_id = (req.query?.session_id || '').toString().trim();
  if (!session_id) {
    return res.status(400).json({ error: 'missing_session_id' });
  }

  const license = getLicenseByPaymentRef('stripe', session_id);
  // S15b T4: una cuenta que nace bloqueada (tarjeta que ya tuvo trial y el
  // primer cobro falla) también ve su clave, para poder entrar y pagar un plan.
  const blocked = !!license && license.status !== 'active' && license.blocked_reason === 'payment_failed' && license.status !== 'revoked';
  if (!license || (license.status !== 'active' && !blocked)) {
    return res.status(404).json({ error: 'not_found' });
  }

  if (license.key_revealed_at) {
    const first = Date.parse(license.key_revealed_at);
    if (!Number.isFinite(first) || Date.now() - first > REVEAL_GRACE_MS) {
      return res.status(410).json({ error: 'already_revealed', email: license.email });
    }
  } else {
    getDB().prepare('UPDATE licenses SET key_revealed_at = ? WHERE id = ? AND key_revealed_at IS NULL')
      .run(new Date().toISOString(), license.id);
  }

  // P7: en un trial no se ha cobrado nada hoy → el título no puede decir «pago completado».
  const trial = !!license.trial_ends_at && Date.parse(license.trial_ends_at) > Date.now();
  res.json({ key: license.key, email: license.email, plan: license.plan, trial: trial && !blocked, trial_ends_at: trial && !blocked ? license.trial_ends_at : null, blocked });
});

/* ──────────────────────────────────────────────────────────
   POST /api/payments/stripe/create-checkout
   Body: { email?, plan, locale?, embedded?, buyer?, start_now? }
   Crea una Checkout Session en modo SUBSCRIPTION (pago mensual recurrente)
   para el plan elegido. La licencia se crea en el webhook al recibir el
   `checkout.session.completed` (modo subscription).

   S18d: el email es OPCIONAL. La página /pago/:plan crea la sesión nada más
   entrar (el iframe de Stripe tarda unos segundos en arrancar) y el email lo
   pide el propio formulario de Stripe. Sin email (o vacío) la sesión va sin
   customer_email ni metadatos de email, en los dos modos; el webhook lo lee
   de customer_details.email. Con email se valida y se manda como siempre.

   S24: `buyer` = 'business' (contrata para su actividad) o 'consumer' (como particular). Un particular tiene
   que pedir expresamente que el servicio empiece ya (`start_now: true`, su casilla de /pago): sin eso, si
   desiste no habría que cobrarle ni los días usados (arts. 98.8 y 108.5 del RDL 1/2007).
────────────────────────────────────────────────────────── */
router.post('/stripe/create-checkout', checkoutLimiter, safe(async (req, res) => {
  const rawEmail = req.body?.email;
  if (rawEmail != null && typeof rawEmail !== 'string') {
    return res.status(400).json({ error: 'invalid_email' });
  }
  const email = (rawEmail || '').trim().toLowerCase();

  if (email && !isEmail(email)) {
    return res.status(400).json({ error: 'invalid_email' });
  }
  // Deuda I: validar plan ANTES de tocar Stripe. coercePlan() cae a 'mini' para un
  // plan no-válido → sin este guard, una API call directa con plan:"bogus" (+email
  // válido) crearía una sesión mini LIVE huérfana en Stripe en vez de 400.
  if (!VALID_PLANS.includes(req.body?.plan)) {
    return res.status(400).json({ error: 'invalid_plan' });
  }
  const plan = req.body?.plan;
  const buyer = req.body?.buyer;
  if (buyer !== undefined && !['business', 'consumer'].includes(buyer)) return res.status(400).json({ error: 'invalid_buyer' });
  if (buyer === 'consumer' && req.body?.start_now !== true) return res.status(400).json({ error: 'start_now_required' });

  if (!process.env.STRIPE_SECRET_KEY) {
    return res.status(500).json({ error: 'stripe_not_configured' });
  }
  // Deuda B: precio estable de Stripe por plan. Sin él no hay sesión — el
  // Stripe Customer Portal solo permite upgrade/downgrade limpio (y prorrata
  // None a fin de periodo) sobre price_id persistentes, no sobre price_data
  // inline efímeros que se recrean en cada checkout.
  const priceId = process.env[`STRIPE_PRICE_${plan.toUpperCase()}`];
  if (!priceId) {
    return res.status(500).json({ error: 'stripe_price_not_configured' });
  }

  try {
    const params = new URLSearchParams({
      'mode': 'subscription',
      ...checkoutUiParams(
        `${process.env.APP_PUBLIC_URL}/reveal?session_id={CHECKOUT_SESSION_ID}`,
        // P9: al abandonar el checkout se vuelve a Precios con el plan elegido.
        `${process.env.LANDING_PUBLIC_URL}${req.body?.locale === 'en' ? '/en' : ''}/pricing?plan=${plan}&cancelled=true`,
        req.body?.embedded
      ),
      ...(email ? { 'customer_email': email } : {}),
      // Deuda B: referencia al price_id estable de Stripe (3 Prices del Product
      // "Nokfi"). Antes era price_data inline efímero — Stripe lo recreaba cada
      // checkout y no servía para intercambio de plan por el Portal.
      'line_items[0][price]': priceId,
      'line_items[0][quantity]': '1',
      // T2 (S15b T4): las suscripciones, solo con tarjeta (sin Klarna, MB Way,
      // Bancontact…: no sirven para renovar cada mes). Los packs siguen con los
      // métodos dinámicos.
      'payment_method_types[0]': 'card',
      'subscription_data[metadata][plan]': plan,
      ...(email ? { 'subscription_data[metadata][email]': email } : {}),
      'metadata[plan]': plan,
      ...(email ? { 'metadata[email]': email } : {}),
      ...(buyer ? { 'metadata[buyer]': buyer, 'subscription_data[metadata][buyer]': buyer } : {})
    });

    // Trial de 14 días CON TARJETA — solo el plan mini. Solo
    // subscription_data[trial_period_days]: el comportamiento por defecto al
    // acabar el trial es empezar a cobrar (la suscripción pasa a 'active' y se
    // cobra el día 14), que es justo el "release" que queremos. NO mandar
    // subscription_data[trial_settings][end_behavior][type]: NO existe en
    // subscription_data de Checkout Sessions (existe en la API de Subscriptions,
    // no aquí) — Stripe lo rechaza con "unknown parameter" (visto en prod,
    // 2026-08-04, API 2024-04-10).
    if (planHasTrial(plan)) {
      params.set('subscription_data[trial_period_days]', String(TRIAL_DAYS));
    }

    // Sesión 4 (§5.1): Checkout en el idioma de la web (Stripe los admite todos).
    const locale = CHECKOUT_LOCALES.includes(req.body?.locale) ? req.body.locale : null;
    if (locale) params.set('locale', locale);

    // Timeout 30s: una API de pagos colgada no debe retener el request del
    // usuario indefinidamente (antes: fetch sin límite de tiempo).
    const stripeRes = await fetchWithTimeout('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.STRIPE_SECRET_KEY}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Stripe-Version': STRIPE_API_VERSION
      },
      body: params.toString()
    }, 30000);

    if (!stripeRes.ok) {
      const errBody = await stripeRes.text();
      console.error('[STRIPE] Error creando checkout:', errBody);
      return res.status(502).json({ error: 'stripe_error' });
    }

    const session = await stripeRes.json();
    res.json(checkoutResponse(session, req.body?.embedded));
  } catch (e) {
    console.error('[STRIPE] Excepción:', e.message);
    res.status(500).json({ error: 'internal_error' });
  }
}));

/* ──────────────────────────────────────────────────────────
   POST /api/payments/stripe/create-portal-session   (auth: Bearer)

   Crea una sesión del Stripe Customer Portal para que el usuario actualice su
   tarjeta, descargue sus facturas o cancele (a fin de periodo). S15b: el cambio
   de plan está DESACTIVADO en la configuración del Portal (con proration none
   permitía usar Max pagando Mini); se hace con POST /stripe/change-plan.

   Requiere req.license (injectado por requireLicense), con un
   stripe_customer_id válido — las licencias legacy migradas (lifetime viejo)
   no tienen customer en Stripe y reciben un error claro en vez de un portal
   vacío.

   Devuelve: { url } → el frontend redirige a esa URL.
────────────────────────────────────────────────────────── */
router.post('/stripe/create-portal-session', requireLicense, safe(async (req, res) => {
  const license = req.license;
  if (!license.stripe_customer_id) {
    return res.status(400).json({
      error: 'not_stripe_customer',
      message: 'Tu licencia no está vinculada a una suscripción de Stripe (licencia legacy). No hay suscripción que gestionar.'
    });
  }
  if (!process.env.STRIPE_SECRET_KEY) {
    return res.status(500).json({ error: 'stripe_not_configured' });
  }

  const returnUrl = `${process.env.APP_PUBLIC_URL}/app/configuracion?s=plan`;
  try {
    const portalRes = await fetchWithTimeout('https://api.stripe.com/v1/billing_portal/sessions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.STRIPE_SECRET_KEY}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Stripe-Version': STRIPE_API_VERSION
      },
      body: new URLSearchParams({
        'customer': license.stripe_customer_id,
        'return_url': returnUrl,
        // Portal en el idioma de la app (sesión 4); 'auto' si no llega uno válido.
        'locale': CHECKOUT_LOCALES.includes(req.body?.locale) ? req.body.locale : 'auto'
      }).toString()
    }, 30000);

    if (!portalRes.ok) {
      const errBody = await portalRes.text();
      console.error('[STRIPE PORTAL] Error creando sesión de portal:', errBody);
      return res.status(502).json({ error: 'stripe_error' });
    }

    const session = await portalRes.json();
    res.json({ url: session.url });
  } catch (e) {
    console.error('[STRIPE PORTAL] Excepción:', e.message);
    res.status(500).json({ error: 'internal_error' });
  }
}));

/* ══════════════════════════════════════════════════════════
   S15b — Cambio de plan, cancelación y reanudar tras impago
══════════════════════════════════════════════════════════ */

/** Misma fecha del mes siguiente (así calcula Stripe un periodo mensual con
 *  billing_cycle_anchor=now; si el día no existe, el último del mes). */
function oneMonthFrom(date) {
  const d = new Date(date.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + 1);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

function isoFromUnix(sec) {
  const n = Number(sec);
  return Number.isFinite(n) && n > 0 ? new Date(n * 1000).toISOString() : undefined;
}

function inTrial(license) {
  return !!license.trial_ends_at && Date.parse(license.trial_ends_at) > Date.now();
}

/** Comprobaciones comunes de cambio de plan. Devuelve { error:[status, body] } o { plan, priceId }. */
function checkPlanChange(license, plan) {
  if (!VALID_PLANS.includes(plan)) return { error: [400, { error: 'invalid_plan' }] };
  if (!license.stripe_subscription_id || license.billing_model !== 'subscription') {
    return { error: [400, { error: 'not_stripe_customer', message: 'Tu licencia no está vinculada a una suscripción de Stripe.' }] };
  }
  if (plan === license.plan) return { error: [409, { error: 'same_plan', message: 'Ya tienes ese plan.' }] };
  const priceId = process.env[`STRIPE_PRICE_${plan.toUpperCase()}`];
  return { plan, priceId };
}

/* GET /api/payments/stripe/change-plan/preview?plan=pro   (auth: Bearer)
   Lo que se va a cobrar y hasta cuándo dura, para el aviso previo:
   «Se te cobrarán 20 € hoy y tu plan Pro durará hasta el 7-12; lo que queda
   del plan actual no se devuelve». No toca Stripe. */
router.get('/stripe/change-plan/preview', requireLicense, (req, res) => {
  const license = req.license;
  const plan = (req.query?.plan || '').toString();
  const c = checkPlanChange(license, plan);
  if (c.error) return res.status(c.error[0]).json(c.error[1]);
  res.json({
    plan, current_plan: license.plan,
    amount_eur: PLANS[plan].eur,
    ends_at: oneMonthFrom(new Date()).toISOString(),
    ends_trial: inTrial(license),
    cancel_at_period_end: !!license.cancel_at_period_end
  });
});

/* POST /api/payments/stripe/change-plan  { plan }   (auth: Bearer)
   Cambia el precio de la suscripción y cobra HOY el plan nuevo completo:
     billing_cycle_anchor=now        → periodo nuevo de un mes desde hoy
     proration_behavior=none         → sin prorrateos ni abonos
     payment_behavior=error_if_incomplete → si la tarjeta falla, Stripe NO aplica
                                       el cambio (402) y el plan sigue igual
     trial_end=now (si está en trial) → acaba la prueba y cobra hoy
   Probado contra Stripe en modo test (2026-11-07): con tarjeta rechazada la
   suscripción queda intacta (mismo precio, mismo trial).
   S24 (C7): el mismo cambio nunca se cobra dos veces. Dos peticiones a la vez comparten el resultado; si la
   respuesta de Stripe se pierde por el camino, repetir la petición no cobra otra vez (Idempotency-Key) y, si
   la suscripción ya está en ese plan, solo se pone al día la cuenta. */
const changing = new Map(); // license.id → { plan, run }
router.post('/stripe/change-plan', requireLicense, safe(async (req, res) => {
  const license = req.license;
  const c = checkPlanChange(license, req.body?.plan);
  if (c.error) return res.status(c.error[0]).json(c.error[1]);
  if (!process.env.STRIPE_SECRET_KEY) return res.status(500).json({ error: 'stripe_not_configured' });
  if (!c.priceId) return res.status(500).json({ error: 'stripe_price_not_configured' });

  let now = changing.get(license.id);
  if (now && now.plan !== c.plan) return res.status(409).json({ error: 'change_in_progress', message: 'Ya hay otro cambio de plan en marcha. Espera a que termine.' });
  if (!now) {
    now = { plan: c.plan, run: changePlan(license, c, req.ip).finally(() => changing.delete(license.id)) };
    changing.set(license.id, now);
  }
  const [status, body] = await now.run;
  res.status(status).json(body);
}));

/** Cambia el plan en Stripe y en la cuenta. → [status, body]. Nunca lanza. */
async function changePlan(license, c, ip) {
  try {
    const cur = await stripeApi('GET', `subscriptions/${encodeURIComponent(license.stripe_subscription_id)}`);
    if (!cur.ok) {
      console.error('[STRIPE CHANGE] no se pudo leer la suscripción:', cur.status, cur.data?.error?.message);
      return [502, { error: 'stripe_error' }];
    }
    const sub = cur.data;
    if (!['active', 'trialing'].includes(sub.status)) {
      return [409, { error: 'subscription_not_active' }];
    }
    const item = sub.items?.data?.[0];
    // S24 (C7): ya está en ese plan (el cambio de antes sí se hizo, pero no llegó la respuesta): no se cobra otra vez.
    if (sub.status === 'active' && item?.price?.id === c.priceId) return planChanged(license, c, sub, ip, ' ya_cobrado');
    const params = {
      'items[0][id]': item?.id,
      'items[0][price]': c.priceId,
      'billing_cycle_anchor': 'now',
      'proration_behavior': 'none',
      'payment_behavior': 'error_if_incomplete',
      'metadata[plan]': c.plan
    };
    if (sub.status === 'trialing') params.trial_end = 'now';

    // La llave es la misma mientras el cambio sea el mismo. Stripe repite 24 h lo que contestó, también un rechazo: por eso un
    // intento contestado con un fallo la cambia (quien arregla su tarjeta puede volver a probar), y un corte de red, no.
    const failed = getDB().prepare("SELECT COUNT(*) c FROM audit_log WHERE license_id = ? AND event IN ('SUBSCRIPTION_CHANGE_DECLINED', 'SUBSCRIPTION_CHANGE_FAILED')").get(license.id).c;
    const idempotencyKey = ['cambio', sub.id, item?.price?.id, c.priceId, sub.current_period_start, failed].join('-');
    const up = await stripeApi('POST', `subscriptions/${encodeURIComponent(sub.id)}`, params, { idempotencyKey });
    if (!up.ok) {
      const err = up.data?.error || {};
      if (up.status === 402 || err.type === 'card_error') {
        audit('SUBSCRIPTION_CHANGE_DECLINED', { license_id: license.id, ip, detail: `${license.plan} → ${c.plan} code=${err.code || '?'} decline=${err.decline_code || '-'}` });
        return [402, { error: 'payment_failed', message: 'No se pudo cobrar la tarjeta. Tu plan no ha cambiado.' }];
      }
      console.error('[STRIPE CHANGE] Stripe rechazó el cambio:', up.status, err.message);
      // 409 = la petición de antes con esta misma llave sigue en marcha: no es otro intento.
      if (up.status !== 409) audit('SUBSCRIPTION_CHANGE_FAILED', { license_id: license.id, ip, detail: `${license.plan} → ${c.plan} status=${up.status}` });
      return [502, { error: 'stripe_error' }];
    }
    return planChanged(license, c, up.data, ip, sub.status === 'trialing' ? ' trial_ended' : '');
  } catch (e) {
    console.error('[STRIPE CHANGE] Excepción:', e.message);
    return [500, { error: 'internal_error' }];
  }
}

/** El plan nuevo ya está cobrado: se apunta en la cuenta. */
function planChanged(license, c, sub, ip, note) {
  const current_period_ends_at = isoFromUnix(subscriptionPeriodEnd(sub)) || oneMonthFrom(new Date()).toISOString();
  updateSubscription(license.id, {
    plan: c.plan, status: 'active', current_period_ends_at,
    trial_ends_at: null, amount_eur: PLANS[c.plan].eur
  });
  // S24: el periodo empieza con el cambio. Un aviso de Stripe de antes ya no pone el plan viejo (C19), y es un contrato nuevo.
  setBilling(license.id, { stripe_event_at: sub.current_period_start, contract_at: isoFromUnix(sub.current_period_start) || new Date().toISOString() });
  audit('SUBSCRIPTION_PLAN_CHANGED_PAID', {
    license_id: license.id, ip,
    detail: `${license.plan} → ${c.plan} amount=${PLANS[c.plan].eur}€ ends=${current_period_ends_at}${note}`
  });
  return [200, { success: true, plan: c.plan, amount_eur: PLANS[c.plan].eur, current_period_ends_at }];
}

/* POST /api/payments/stripe/cancel   (auth: Bearer)
   Cancela al final del periodo pagado (o al final del trial, sin cobrar):
   sigue usándolo hasta esa fecha y no hay más cobros. */
router.post('/stripe/cancel', requireLicense, safe(async (req, res) => {
  const license = req.license;
  if (!license.stripe_subscription_id || license.billing_model !== 'subscription') {
    return res.status(400).json({ error: 'not_stripe_customer' });
  }
  if (!process.env.STRIPE_SECRET_KEY) return res.status(500).json({ error: 'stripe_not_configured' });
  try {
    const r = await stripeApi('POST', `subscriptions/${encodeURIComponent(license.stripe_subscription_id)}`, { cancel_at_period_end: 'true' });
    if (!r.ok) {
      console.error('[STRIPE CANCEL] Stripe rechazó la cancelación:', r.status, r.data?.error?.message);
      return res.status(502).json({ error: 'stripe_error' });
    }
    const current_period_ends_at = isoFromUnix(r.data.cancel_at || subscriptionPeriodEnd(r.data)) || license.current_period_ends_at || undefined;
    updateSubscription(license.id, { cancel_at_period_end: 1, current_period_ends_at });
    audit('SUBSCRIPTION_CANCEL_SCHEDULED', { license_id: license.id, ip: req.ip, detail: `sub=${license.stripe_subscription_id} ends=${current_period_ends_at} (Ajustes)` });
    res.json({ success: true, cancel_at_period_end: true, current_period_ends_at: current_period_ends_at || null });
  } catch (e) {
    console.error('[STRIPE CANCEL] Excepción:', e.message);
    res.status(500).json({ error: 'internal_error' });
  }
}));

/** Sesión de una cuenta bloqueada por impago (U4). requireLicense rechaza las
 *  licencias no activas; esta variante solo deja pasar las bloqueadas por una
 *  renovación rechazada, y solo la usa resume-checkout. */
function requireBlockedLicense(req, res, next) {
  const authHeader = req.headers['authorization'] || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const session = token ? getSession(token, { resume: true }) : null;
  const license = session ? getLicenseById(session.license_id) : null;
  if (!license) return res.status(401).json({ error: 'session_invalid' });
  if (license.blocked_reason !== 'payment_failed' || license.status === 'revoked') {
    return res.status(409).json({ error: 'not_blocked' });
  }
  req.license = license;
  next();
}

/* POST /api/payments/stripe/resume-checkout  { plan, locale, embedded? }  (auth: sesión de cuenta bloqueada)
   Checkout de un plan nuevo (sin trial, se cobra hoy) para la MISMA cuenta: el
   webhook checkout.session.completed ve metadata.resume_license_id, enlaza la
   suscripción nueva a la licencia y la desbloquea (los datos se conservan). */
router.post('/stripe/resume-checkout', checkoutLimiter, requireBlockedLicense, safe(async (req, res) => {
  const license = req.license;
  const plan = req.body?.plan;
  if (!VALID_PLANS.includes(plan)) return res.status(400).json({ error: 'invalid_plan' });
  if (!process.env.STRIPE_SECRET_KEY) return res.status(500).json({ error: 'stripe_not_configured' });
  const priceId = process.env[`STRIPE_PRICE_${plan.toUpperCase()}`];
  if (!priceId) return res.status(500).json({ error: 'stripe_price_not_configured' });

  const params = {
    'mode': 'subscription',
    ...checkoutUiParams(`${process.env.APP_PUBLIC_URL}/login?resumed=1`, `${process.env.APP_PUBLIC_URL}/login?resume_cancelled=1`, req.body?.embedded),
    'line_items[0][price]': priceId,
    'line_items[0][quantity]': '1',
    'payment_method_types[0]': 'card', // T2: suscripción solo con tarjeta
    'subscription_data[metadata][plan]': plan,
    'subscription_data[metadata][email]': license.email,
    'metadata[plan]': plan,
    'metadata[email]': license.email,
    'metadata[resume_license_id]': String(license.id)
  };
  if (license.stripe_customer_id) params.customer = license.stripe_customer_id;
  else params.customer_email = license.email;
  if (CHECKOUT_LOCALES.includes(req.body?.locale)) params.locale = req.body.locale;

  try {
    const r = await stripeApi('POST', 'checkout/sessions', params);
    if (!r.ok) {
      console.error('[STRIPE RESUME] Error creando checkout:', r.status, r.data?.error?.message);
      return res.status(502).json({ error: 'stripe_error' });
    }
    audit('SUBSCRIPTION_RESUME_CHECKOUT', { license_id: license.id, ip: req.ip, detail: `plan=${plan}` });
    res.json(checkoutResponse(r.data, req.body?.embedded));
  } catch (e) {
    console.error('[STRIPE RESUME] Excepción:', e.message);
    res.status(500).json({ error: 'internal_error' });
  }
}));

module.exports = router;
