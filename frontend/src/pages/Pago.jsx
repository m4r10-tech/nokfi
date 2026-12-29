import { useState, useEffect, useRef } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { Lock, ArrowLeft, Mail } from 'lucide-react';
import { paymentsApi } from '../middleware/api';
import { apiErrorMessage } from '../middleware/errors';
import { useLang } from '../context/LangContext';
import { useToast } from '../context/ToastContext';
import Logo from '../components/Logo';
import LegalAccept from '../components/LegalAccept';
import Skeleton from '../components/Skeleton';
import { FormMessage } from '../components/AuthShell';
import { InlineCheckout, CheckoutSkeleton } from '../components/EmbeddedCheckout';
import { PublicHeader, PublicFooter, usePublicPath } from '../components/PublicChrome';
import { usePlans } from '../hooks/usePlans';
import { useSeo } from '../seo/useSeo';
import { track } from '../utils/track';
import { localeOf } from '../utils/dates';

/**
 * S18b/S18d — Página de pago del alta: /pago/:plan (mini | pro | max) y /en/pago/:plan.
 *
 * Se llega desde «Elegir plan» de /pricing y de la landing (y /pricing?plan=<id>, que
 * redirige aquí). Resumen (logo, «Nokfi Pro · 20 €/mes», prueba de Mini) y, al lado
 * (debajo en el móvil), el Embedded Checkout de Stripe montado EN LA PÁGINA.
 * S18d: el pago empieza a cargar NADA MÁS ENTRAR (en cuanto el plan está en el
 * catálogo): el iframe de Stripe tarda unos 5 s en arrancar y así se solapa con lo que
 * se lee. Ya no hay campo de email propio: la sesión se crea sin email y lo pide el
 * formulario de Stripe (el webhook lo toma de customer_details.email).
 * La carga, el montaje y el respaldo (redirección a checkout_url) son los del panel:
 * hooks/useEmbeddedCheckout.js. Aquí el respaldo usa location.replace (la página no se
 * queda en el historial) y, al volver de Stripe con ?cancelled=true, no sale sola a
 * Stripe otra vez: se queda con «Reintentar» (si no, sería un bucle).
 *
 * S24: se contrata para el negocio salvo que se diga lo contrario. Quien contrata como particular tiene 14 días
 * para desistir y, para que el servicio empiece ya (y pague los días que lo use si desiste), lo pide con su casilla:
 * hasta que no la marca no hay formulario de pago.
 *
 * El precio viene de /api/payments/plans (usePlans), nunca escrito a mano. Un plan que no
 * existe en el catálogo → /pricing. No se prerenderiza ni se indexa (noindex).
 * `?cancelled=true` (vuelta de Stripe en el modo redirección, vía /pricing) → aviso.
 */
export default function Pago() {
  const { plan: planId } = useParams();
  const { t, lang } = useLang();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const pub = usePublicPath();
  const toast = useToast();
  const { plans, failed, notLoaded } = usePlans();
  const plan = plans.find(p => p.id === planId) || null;
  const [error, setError] = useState(null); // error del backend al crear la sesión (texto)
  const [attempt, setAttempt] = useState(0); // «Reintentar» vuelve a montar el pago
  // Al volver de la página de Stripe (?cancelled=true) no se sale a Stripe sola otra vez.
  const [autoRedirect, setAutoRedirect] = useState(() => searchParams.get('cancelled') !== 'true');
  const [buyer, setBuyer] = useState('business'); // S24: 'business' | 'consumer'
  const [startNow, setStartNow] = useState(false); // S24: la casilla del particular
  const titleRef = useRef(null);
  const payRef = useRef(null);
  const focusPay = useRef(false);
  useSeo({ title: `${t('checkout.title')} — Nokfi`, noindex: true });

  // Plan que no está en el catálogo → a los planes.
  useEffect(() => {
    if (!notLoaded && !failed && plans.length && !plan) navigate(pub('pricing'), { replace: true });
  }, [notLoaded, failed, plans, plan]); // eslint-disable-line react-hooks/exhaustive-deps

  // Al abandonar la página de Stripe (modo redirección) se vuelve con ?cancelled=true.
  useEffect(() => {
    if (searchParams.get('cancelled') !== 'true') return;
    toast.info(t('landing.checkoutCancelled'));
    const url = new URL(window.location.href);
    url.searchParams.delete('cancelled');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Volver con «atrás» desde la página de Stripe (bfcache) restauraría «te llevamos…»:
  // se rehace el pago, sin salir sola a Stripe.
  useEffect(() => {
    const onShow = (e) => { if (e.persisted) { setAutoRedirect(false); setAttempt(a => a + 1); } };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  // Con el plan listo, el foco va al título (sin desplazar la página): el lector anuncia
  // qué se compra y el siguiente Tab entra en el formulario de Stripe.
  const focused = useRef(false);
  useEffect(() => {
    if (plan && !focused.current) { focused.current = true; titleRef.current?.focus({ preventScroll: true }); }
  }, [plan]);

  // «Reintentar» desmonta el botón pulsado: el foco va al bloque del pago, nunca a <body>.
  useEffect(() => {
    if (!focusPay.current) return;
    focusPay.current = false;
    payRef.current?.focus({ preventScroll: true });
  }, [attempt, error]);

  // S24: al cambiar de negocio a particular (o al revés) el botón pulsado desaparece: el foco va a lo que lo sustituye.
  const buyerRef = useRef(null);
  const chooseBuyer = (who) => { setBuyer(who); setStartNow(false); setError(null); };
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) buyerRef.current?.focus({ preventScroll: true });
    asked.current = true;
  }, [buyer]);

  // S18d: checkout_start = «página de pago abierta», UNA vez por visita (no al rehacer el
  // formulario por cambiar de idioma, «Reintentar» o volver con «atrás» desde Stripe).
  const tracked = useRef(false);
  const trackOpened = () => {
    if (tracked.current) return;
    tracked.current = true;
    track('checkout_start');
  };

  const retry = () => {
    focusPay.current = true;
    setAutoRedirect(true);
    setError(null);
    setAttempt(a => a + 1);
  };

  // Errores del backend al crear la sesión (límite, Stripe caído, red…): mensaje y «Reintentar».
  const payFailed = (res) => {
    focusPay.current = true;
    setError(res.data?.error === 'stripe_not_configured' ? t('pricing.checkoutError') : apiErrorMessage(t, res, 'pricing.checkoutError'));
  };

  const price = plan
    ? Number(plan.price).toLocaleString(localeOf(lang), { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(Number(plan.price)) ? 0 : 2 })
    : '';

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg-base)' }}>
      <PublicHeader />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 pt-6 md:pt-10 pb-16">
        <Link to={pub('pricing')} className="inline-flex items-center gap-1.5 text-sm hover:underline" style={{ color: 'var(--text-secondary)' }}>
          <ArrowLeft size={15} aria-hidden="true" /> {t('pay.back')}
        </Link>

        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-8 md:gap-12 mt-6 md:mt-8 items-start">
          {/* Lo que se compra */}
          {!plan ? (
            <section className="min-w-0">
              <h1 className="text-2xl md:text-3xl font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>{t('checkout.title')}</h1>
              {failed ? (
                <p role="alert" className="mt-8 text-sm rounded-lg px-3 py-2.5 max-w-xl"
                  style={{ background: 'var(--negative-soft)', color: 'var(--negative)' }}>{t('pricing.plansLoadError')}</p>
              ) : (
                <div className="mt-6 flex flex-col gap-4" aria-busy="true" aria-label={t('pricing.loading')}>
                  <Skeleton className="h-10 w-10" /><Skeleton className="h-8 w-64 max-w-full" /><Skeleton className="h-4 w-48" />
                </div>
              )}
            </section>
          ) : (
            <section aria-labelledby="pay-title" className="anim-enter md:sticky md:top-24 min-w-0">
              <Logo variant="icon" size="lg" />
              <h1 id="pay-title" ref={titleRef} tabIndex={-1} className="text-2xl md:text-3xl font-semibold tracking-tight mt-4 focus-target" style={{ color: 'var(--text-primary)' }}>
                Nokfi {plan.name} · <span className="tabular">{price}</span><span className="text-base font-normal" style={{ color: 'var(--text-muted)' }}>{t('pricing.monthSuffix')}</span>
              </h1>
              <p className="text-sm mt-3" style={{ color: plan.trial ? 'var(--positive)' : 'var(--text-secondary)' }}>
                {plan.trial ? t('pricing.trialToday') : t('pricing.billedMonthly')}
              </p>
              {/* S18d: el email se escribe en el formulario de Stripe; ahí llega la clave. */}
              <p className="text-sm mt-2 flex items-start gap-1.5" style={{ color: 'var(--text-secondary)' }} data-testid="pay-key-email">
                <Mail size={15} className="shrink-0 mt-0.5" aria-hidden="true" /> <span>{t('pay.keyByEmail')}</span>
              </p>
            </section>
          )}

          {/* Pago: el formulario de Stripe (pide el email) */}
          {/* Con el plan ya conocido (catálogo del HTML de /pricing) se paga aunque falle la API de planes. */}
          {(plan || !failed) && (
            <section className="flex flex-col gap-4 min-w-0" aria-label={t('checkout.title')}>
              <p className="text-xs flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                <Lock size={12} className="shrink-0" aria-hidden="true" /> {t('checkout.secure')}
              </p>
              <Buyer consumer={buyer === 'consumer'} startNow={startNow} onStart={(on) => { setStartNow(on); setError(null); }} onChoose={chooseBuyer} focusRef={buyerRef} />
              <div ref={payRef} tabIndex={-1} className="focus-target" data-testid="pay-checkout">
                {buyer === 'consumer' && !startNow ? (
                  <p className="card p-5 sm:p-6 text-sm text-center" style={{ color: 'var(--text-secondary)' }}>{t('pay.consumerTick')}</p>
                ) : error ? (
                  <div className="card p-5 sm:p-6 flex flex-col items-center gap-3 text-center" style={{ borderColor: 'var(--border-strong)' }}>
                    <FormMessage>{error}</FormMessage>
                    <button type="button" onClick={retry} className="btn btn-secondary btn-sm">{t('common.retry')}</button>
                  </div>
                ) : plan ? (
                  /* key: cambiar de idioma, «Reintentar» o contratar como particular rehace el pago (destroy + otra
                     sesión); nunca hay dos vivos. */
                  <InlineCheckout key={`${lang}:${attempt}:${buyer}`} onRetry={retry} replace autoRedirect={autoRedirect}
                    createSession={(embedded) => paymentsApi.stripeCheckout(undefined, plan.id, lang, embedded, buyer === 'consumer' ? { buyer, start_now: startNow } : { buyer })}
                    onStarted={trackOpened} onError={payFailed} />
                ) : (
                  // Catálogo aún cargando: el esqueleto del pago ya está en su sitio.
                  <CheckoutSkeleton announce={false} />
                )}
              </div>
              <LegalAccept className="text-center" textKey="legal.acceptSubscribe" />
            </section>
          )}
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}

/** S24: para qué se contrata. Lo normal es para el negocio, en una línea; como particular salen su derecho a desistir y la casilla. */
function Buyer({ consumer, startNow, onStart, onChoose, focusRef }) {
  const { t } = useLang();
  if (!consumer) {
    return (
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
        {t('pay.business')}{' '}
        <button type="button" ref={focusRef} onClick={() => onChoose('consumer')} className="link underline">{t('pay.imConsumer')}</button>
      </p>
    );
  }
  return (
    <section className="card p-4 sm:p-5 flex flex-col gap-3 text-sm anim-fade" style={{ color: 'var(--text-secondary)' }}>
      <h2 ref={focusRef} tabIndex={-1} className="section-title focus-target">{t('pay.consumerTitle')}</h2>
      <p>{t('pay.consumerText')} <Link to="/app/desistir#info" target="_blank" className="link underline">{t('pay.consumerMore')}</Link></p>
      <label className="flex items-start gap-2.5 cursor-pointer" style={{ color: 'var(--text-primary)' }}>
        <input type="checkbox" checked={startNow} onChange={(e) => onStart(e.target.checked)} className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--accent)]" />
        <span>{t('pay.consumerStart')}</span>
      </label>
      <button type="button" onClick={() => onChoose('business')} className="link underline self-start">{t('pay.imBusiness')}</button>
    </section>
  );
}
