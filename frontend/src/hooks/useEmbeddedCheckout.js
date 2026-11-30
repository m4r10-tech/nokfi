import { useEffect, useRef, useState } from 'react';
import { paymentsApi } from '../middleware/api';

// Tiempo máximo para que llegue Stripe.js antes de pasar a la redirección de siempre.
const STRIPE_TIMEOUT_MS = 12000;

/**
 * S18 — Carga, montaje y respaldo del Embedded Checkout de Stripe. Lo comparten el
 * panel (components/EmbeddedCheckout.jsx: packs en Configuración y AccountBlocked) y la
 * página de pago /pago/:plan (S18b, pages/Pago.jsx, con <InlineCheckout>).
 *
 *   const { phase, mountRef } = useEmbeddedCheckout({ createSession, onError, onStarted });
 *   // phase: loading | ready | redirecting | error | unavailable (respaldo sin salir sola a Stripe);  <div ref={mountRef} /> recibe el iframe.
 *   createSession(embedded) → paymentsApi.xxx(…, embedded) → { ok, status, data }
 *   onError(res)   → error del backend (400/401/403/429/5xx/red): la página lo pinta como siempre
 *   onStarted(mode) → 'embedded' (formulario montado) o 'redirect' (sale a Stripe)
 *   replace         → el respaldo usa location.replace (la página no queda en el historial:
 *                     /pago, S18d, que carga al entrar; «atrás» desde Stripe no vuelve a ella)
 *   autoRedirect    → false: si hace falta el respaldo NO se sale a Stripe sola, se queda en
 *                     'unavailable' con «Reintentar» (/pago al volver con ?cancelled=true: sin esto
 *                     volvería a mandar a Stripe en bucle)
 *
 * Empieza al montarse el componente que lo usa y termina al desmontarse (destroy()):
 * solo puede haber un checkout incrustado vivo.
 * Flujo: 1) GET /payments/config; 2) con clave, Stripe.js se carga en ese momento
 * (import() de utils/stripeEmbedded: nada en la landing ni en el HTML prerenderizado);
 * 3) sesión con `embedded: true` → se monta.
 * Respaldo: sin clave, si Stripe.js no carga (bloqueador, red, tiempo) o si el montaje
 * falla, se pide la sesión SIN `embedded` y se va a `checkout_url` como antes (aviso
 * «te llevamos a la página de pago de Stripe»). Los errores de negocio del backend NO
 * disparan el respaldo: van a onError. Tras pagar, Stripe lleva la pestaña al return_url.
 */
export function useEmbeddedCheckout({ createSession, onError, onStarted, replace = false, autoRedirect = true }) {
  const mountRef = useRef(null);
  const [phase, setPhase] = useState('loading'); // loading | ready | redirecting | error
  const cb = useRef({});
  cb.current = { createSession, onError, onStarted, replace, autoRedirect };

  useEffect(() => {
    let alive = true;
    let checkout = null;

    const redirect = (url) => {
      setPhase('redirecting');
      cb.current.onStarted?.('redirect');
      if (cb.current.replace) window.location.replace(url); else window.location.href = url;
    };
    // Respaldo: la redirección de siempre a la página de Stripe.
    const fallback = async (reason) => {
      if (!alive) return;
      // El motivo queda en la consola: sin él no hay forma de saber por qué un navegador acabó en la página de Stripe.
      console.warn('[Nokfi] Pago integrado no disponible, se usa la página de pago de Stripe. Motivo:', reason);
      if (cb.current.autoRedirect === false) { setPhase('unavailable'); return; }
      setPhase('redirecting');
      const res = await cb.current.createSession(false);
      if (!alive) return;
      if (res.ok && res.data?.checkout_url) { redirect(res.data.checkout_url); return; }
      if (!res.ok) { cb.current.onError?.(res); return; }
      setPhase('error');
    };

    const run = async () => {
      const cfg = await paymentsApi.getConfig();
      if (!alive) return;
      const pk = cfg.ok && typeof cfg.data?.publishable_key === 'string' && cfg.data.publishable_key.startsWith('pk_')
        ? cfg.data.publishable_key : null;
      if (!pk) { await fallback(cfg.ok ? 'sin clave publicable' : `config ${cfg.status}`); return; }

      // Stripe.js y la sesión se piden a la vez (menos espera).
      const loading = import('../utils/stripeEmbedded')
        .then(mod => mod.getStripe(pk, STRIPE_TIMEOUT_MS).then(stripe => ({ mod, stripe })));
      loading.catch(() => {}); // se trata más abajo

      const res = await cb.current.createSession(true);
      if (!alive) return;
      if (!res.ok) { cb.current.onError?.(res); return; }
      if (!res.data?.client_secret) {
        // Backend sin modo incrustado: responde como siempre.
        if (res.data?.checkout_url) redirect(res.data.checkout_url); else setPhase('error');
        return;
      }

      let loaded;
      try { loaded = await loading; } catch (err) { await fallback(`Stripe.js no cargó: ${err?.message || err}`); return; }
      if (!alive) return;
      try {
        checkout = await loaded.mod.mountEmbeddedCheckout(loaded.stripe, res.data.client_secret, mountRef.current);
      } catch (err) { await fallback(`montaje: ${err?.message || err}`); return; }
      if (!alive) { try { checkout.destroy(); } catch { /* ya no está */ } checkout = null; return; }
      setPhase('ready');
      cb.current.onStarted?.('embedded');
    };

    // En diferido: en desarrollo (StrictMode monta, desmonta y vuelve a montar) no se crean dos sesiones.
    const timer = setTimeout(() => { run().catch(() => { if (alive) setPhase('error'); }); }, 0);
    return () => {
      alive = false;
      clearTimeout(timer);
      // Solo puede haber un checkout incrustado vivo: se destruye al cerrar.
      try { checkout?.destroy(); } catch { /* ya no está */ }
    };
  }, []);

  return { phase, mountRef };
}
