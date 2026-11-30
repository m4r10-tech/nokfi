import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Lock, X, AlertTriangle } from 'lucide-react';
import { useLang } from '../context/LangContext';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useEmbeddedCheckout } from '../hooks/useEmbeddedCheckout';
import Skeleton from './Skeleton';

/**
 * S18 — Pago integrado: panel de Nokfi con el Embedded Checkout de Stripe dentro.
 *
 * Lo usan los packs en Configuración y AccountBlocked (el alta va en la página /pago/:plan,
 * S18b, con <InlineCheckout> más abajo). La carga, el montaje y el respaldo están en
 * hooks/useEmbeddedCheckout.js, compartidos por los dos:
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
  const { phase, mountRef } = useEmbeddedCheckout({ createSession, onError, onStarted });
  const cb = useRef({});
  cb.current = { onClose };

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
          <CheckoutStatus phase={phase} onClose={() => cb.current.onClose?.()} />
          {/* Mismo radio que .card (14 px): el formulario blanco de Stripe encaja con las tarjetas de Nokfi. */}
          <div ref={mountRef} data-testid="embedded-checkout-mount" className="rounded-[14px] overflow-hidden" />
        </div>
      </div>
    </div>,
    document.body
  );
}

/** Estado mientras no está montado: cargando, «te llevamos a Stripe» o error (con «Cerrar» / «Reintentar» si se pasan). */
function CheckoutStatus({ phase, onClose, onRetry }) {
  const { t } = useLang();
  if (phase === 'ready') return null;
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 px-4 text-center" role="status" aria-live="polite">
      {phase === 'error' || phase === 'unavailable' ? (
        <>
          <AlertTriangle size={22} style={{ color: 'var(--negative)' }} />
          {/* S18d: 'unavailable' = sin Stripe.js y sin salir sola a Stripe: se puede reintentar ya. */}
          <p className="text-sm" style={{ color: 'var(--text-primary)' }}>{t(phase === 'unavailable' ? 'checkout.retryNow' : 'checkout.loadError')}</p>
          {onClose && <button type="button" onClick={onClose} className="btn btn-secondary btn-sm">{t('checkout.close')}</button>}
          {onRetry && <button type="button" onClick={onRetry} className="btn btn-secondary btn-sm">{t('common.retry')}</button>}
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
  );
}

/**
 * S18b — El mismo checkout, incrustado en la página (sin panel ni foco atrapado): lo usa
 * /pago/:plan. Empieza al montarse y se destruye al desmontarse.
 * S18d: /pago lo monta nada más entrar; mientras carga se ve el esqueleto del formulario
 * (luego el iframe de Stripe trae su propio esqueleto hasta que está listo).
 * `onRetry`: botón «Reintentar» si no se ha podido cargar (la página lo vuelve a montar).
 * `replace` y `autoRedirect`: ver hooks/useEmbeddedCheckout.js.
 */
export function InlineCheckout({ createSession, onError, onStarted, onRetry, replace, autoRedirect }) {
  const { phase, mountRef } = useEmbeddedCheckout({ createSession, onError, onStarted, replace, autoRedirect });
  return (
    <div data-testid="inline-checkout">
      {phase === 'loading' ? <CheckoutSkeleton /> : <CheckoutStatus phase={phase} onRetry={onRetry} />}
      {/* Mismo radio que .card (14 px): el formulario blanco de Stripe encaja con las tarjetas de Nokfi. */}
      <div ref={mountRef} data-testid="embedded-checkout-mount" className="rounded-[14px] overflow-hidden" />
    </div>
  );
}

/** S18d — Esqueleto con la forma del formulario de Stripe (email, tarjeta, botón) mientras carga.
 *  /pago lo usa también mientras llega el catálogo de planes, para que esté desde el primer instante. */
export function CheckoutSkeleton({ announce = true }) {
  const { t } = useLang();
  // announce=false: el esqueleto previo (catálogo cargando) no se anuncia, para que el lector no
  // diga «Cargando…» dos veces seguidas: lo anuncia solo el de <InlineCheckout>.
  const live = announce ? { role: 'status', 'aria-live': 'polite', 'aria-busy': 'true' } : { 'aria-hidden': 'true' };
  return (
    <div {...live} data-testid="checkout-skeleton"
      className="card p-5 sm:p-6 flex flex-col gap-3" style={{ borderColor: 'var(--border-strong)' }}>
      <Skeleton className="h-3.5 w-24" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-3.5 w-32 mt-3" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full mt-3" />
      <p className="text-xs text-center flex items-center justify-center gap-1.5 mt-1" style={{ color: 'var(--text-muted)' }}>
        <Loader2 size={13} className="animate-spin shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" /> {t('checkout.loading')}
      </p>
    </div>
  );
}
