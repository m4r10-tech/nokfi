import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Lock, X, AlertTriangle } from 'lucide-react';
import { paymentsApi } from '../middleware/api';
import { useLang } from '../context/LangContext';
import { useFocusTrap } from '../hooks/useFocusTrap';

// Tiempo máximo para que llegue Stripe.js antes de pasar a la redirección de siempre.
const STRIPE_TIMEOUT_MS = 12000;

/**
 * S18 — Pago integrado: panel de Nokfi con el Embedded Checkout de Stripe dentro.
 *
 * Lo usan los tres flujos de pago (Pricing, packs en Configuración y AccountBlocked):
 *   <EmbeddedCheckout open={…} title={…} detail={…}
 *     createSession={(embedded) => paymentsApi.xxx(…, embedded)}   // → { ok, status, data }
 *     onClose={…}          // el usuario cierra (botón o Escape): estado de «cancelado»
 *     onError={(res) => …} // error del backend (400/401/403/429/5xx/red): la página lo pinta como siempre
 *     onStarted={(mode) => …} />  // 'embedded' (formulario montado) o 'redirect' (sale a Stripe)
 *
 * Flujo al abrir: 1) GET /payments/config; 2) con clave, Stripe.js se carga en ese
 * momento (import() de utils/stripeEmbedded: nada en la landing ni en el HTML
 * prerenderizado); 3) sesión con `embedded: true` → se monta.
 * Respaldo: sin clave, si Stripe.js no carga (bloqueador, red, tiempo) o si el
 * montaje falla, se pide la sesión SIN `embedded` y se va a `checkout_url` como antes,
 * avisando «te llevamos a la página de pago de Stripe». Los errores de negocio del
 * backend NO disparan el respaldo: van a onError. Tras pagar, Stripe lleva la pestaña
 * al return_url (/reveal, credits=ok, resumed=1).
 *
 * El panel solo existe mientras `open` (no se pinta en el servidor).
 */
export default function EmbeddedCheckout({ open, ...props }) {
  if (!open || typeof document === 'undefined') return null;
  return <CheckoutPanel {...props} />;
}

function CheckoutPanel({ title, detail, createSession, onClose, onError, onStarted }) {
  const { t } = useLang();
  const dialogRef = useRef(null);
  const mountRef = useRef(null);
  const [phase, setPhase] = useState('loading'); // loading | ready | redirecting | error
  const cb = useRef({});
  cb.current = { createSession, onClose, onError, onStarted };

  useFocusTrap(dialogRef, { onEscape: () => cb.current.onClose?.() });

  // Fondo sin scroll mientras el panel está abierto; foco dentro del panel.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    // Volver con «atrás» desde la página de Stripe (respaldo) restaura la página de la
    // caché del navegador con el panel abierto: se cierra como si se hubiera cancelado.
    const onShow = (e) => { if (e.persisted) cb.current.onClose?.(); };
    window.addEventListener('pageshow', onShow);
    return () => { document.body.style.overflow = prev; window.removeEventListener('pageshow', onShow); };
  }, []);

  useEffect(() => {
    let alive = true;
    let checkout = null;

    const redirect = (url) => {
      setPhase('redirecting');
      cb.current.onStarted?.('redirect');
      window.location.href = url;
    };
    // Respaldo: la redirección de siempre a la página de Stripe.
    const fallback = async (reason) => {
      if (!alive) return;
      // El motivo queda en la consola: sin él no hay forma de saber por qué un navegador acabó en la página de Stripe.
      console.warn('[Nokfi] Pago integrado no disponible, se usa la página de pago de Stripe. Motivo:', reason);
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

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center sm:p-4 anim-fade" style={{ background: 'var(--overlay)' }}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="nk-checkout-title" aria-describedby="nk-checkout-secure"
        tabIndex={-1} data-testid="embedded-checkout"
        className="w-full sm:max-w-xl h-full sm:h-auto sm:max-h-[92dvh] sm:rounded-2xl flex flex-col outline-none safe-bottom"
        style={{ background: 'var(--surface-1)', border: '1px solid var(--border)', animation: 'fade-up var(--dur-slow) var(--ease-out) both' }}>
        <div className="flex items-start justify-between gap-3 px-4 sm:px-5 pt-4 pb-3" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="min-w-0">
            <h2 id="nk-checkout-title" className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>{title || t('checkout.title')}</h2>
            {detail && <p className="text-sm mt-0.5 tabular" style={{ color: 'var(--text-secondary)' }}>{detail}</p>}
            <p id="nk-checkout-secure" className="text-xs mt-1 flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
              <Lock size={12} className="shrink-0" /> {t('checkout.secure')}
            </p>
          </div>
          <button type="button" onClick={() => cb.current.onClose?.()} className="btn btn-ghost btn-sm !px-2 shrink-0" aria-label={t('checkout.close')}>
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-2 sm:px-3 py-3">
          {phase !== 'ready' && (
            <div className="flex flex-col items-center justify-center gap-3 py-12 px-4 text-center" role="status" aria-live="polite">
              {phase === 'error' ? (
                <>
                  <AlertTriangle size={22} style={{ color: 'var(--negative)' }} />
                  <p className="text-sm" style={{ color: 'var(--text-primary)' }}>{t('checkout.loadError')}</p>
                  <button type="button" onClick={() => cb.current.onClose?.()} className="btn btn-secondary btn-sm">{t('checkout.close')}</button>
                </>
              ) : (
                <>
                  <Loader2 size={22} className="animate-spin" style={{ color: 'var(--accent)' }} />
                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                    {phase === 'redirecting' ? t('checkout.redirecting') : t('checkout.loading')}
                  </p>
                </>
              )}
            </div>
          )}
          <div ref={mountRef} data-testid="embedded-checkout-mount" />
        </div>
      </div>
    </div>,
    document.body
  );
}
