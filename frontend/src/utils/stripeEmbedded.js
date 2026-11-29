/**
 * S18 — Carga de Stripe.js y montaje del Embedded Checkout.
 *
 * Este módulo SOLO se importa con import() dinámico desde
 * components/EmbeddedCheckout.jsx, al ir a pagar: así Stripe.js no llega a la
 * landing ni al HTML prerenderizado (lo vigila scripts/check-stripe-lazy.mjs).
 * `@stripe/stripe-js/pure` no inyecta el <script> al importarse: lo hace
 * loadStripe(), que lo pide a https://js.stripe.com (lo único que permite la CSP).
 */
import { loadStripe } from '@stripe/stripe-js/pure';

const instances = new Map(); // clave publicable → Promise<Stripe>

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('stripe_timeout')), ms); })
  ]).finally(() => clearTimeout(timer));
}

/** Stripe.js listo, o error si no carga (bloqueador, red) o tarda más de `timeoutMs`. */
export function getStripe(publishableKey, timeoutMs) {
  if (!instances.has(publishableKey)) {
    const p = loadStripe(publishableKey).then((stripe) => {
      if (!stripe || typeof stripe.initEmbeddedCheckout !== 'function') throw new Error('stripe_unavailable');
      return stripe;
    });
    // Un fallo no se queda guardado: el siguiente intento vuelve a pedir el script.
    p.catch(() => instances.delete(publishableKey));
    instances.set(publishableKey, p);
  }
  return withTimeout(instances.get(publishableKey), timeoutMs);
}

/** Monta el checkout incrustado en `element`. Devuelve la instancia (hay que llamar a destroy() al cerrar). */
export async function mountEmbeddedCheckout(stripe, clientSecret, element) {
  const checkout = await stripe.initEmbeddedCheckout({ fetchClientSecret: () => Promise.resolve(clientSecret) });
  try {
    checkout.mount(element);
  } catch (err) {
    try { checkout.destroy(); } catch { /* ya no está */ }
    throw err;
  }
  return checkout;
}
