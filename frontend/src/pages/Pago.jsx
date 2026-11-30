import { useState, useEffect, useRef } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { Lock, Mail, ArrowRight, ArrowLeft } from 'lucide-react';
import { paymentsApi } from '../middleware/api';
import { apiErrorMessage } from '../middleware/errors';
import { useLang } from '../context/LangContext';
import { useToast } from '../context/ToastContext';
import Logo from '../components/Logo';
import FormField from '../components/FormField';
import LegalAccept from '../components/LegalAccept';
import Skeleton from '../components/Skeleton';
import { FormMessage } from '../components/AuthShell';
import { InlineCheckout } from '../components/EmbeddedCheckout';
import { PublicHeader, PublicFooter, usePublicPath } from '../components/PublicChrome';
import { useShake } from '../hooks/useShake';
import { usePlans } from '../hooks/usePlans';
import { useSeo } from '../seo/useSeo';
import { track } from '../utils/track';
import { localeOf } from '../utils/dates';
import { EMAIL_REGEX } from '../utils/license';

/**
 * S18b — Página de pago del alta: /pago/:plan (mini | pro | max).
 *
 * Se llega desde «Elegir plan» de /pricing (y /pricing?plan=<id>, que redirige aquí).
 * Todo en una página: resumen (logo, «Nokfi Pro · 20 €/mes», prueba de Mini) y, al lado
 * (debajo en el móvil), el email → «Continuar» → el Embedded Checkout de Stripe montado
 * EN LA PÁGINA. «Cambiar» desmonta el checkout (destroy) y vuelve al email.
 * La carga, el montaje y el respaldo (redirección a checkout_url) son los mismos que los
 * del panel: hooks/useEmbeddedCheckout.js. Cambiar de plan no se hace aquí (Configuración).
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
  const [email, setEmail] = useState('');
  const [error, setError] = useState(null); // { msg, field? }
  const [paying, setPaying] = useState(null); // email con el que está montado el pago, o null
  const [attempt, setAttempt] = useState(0); // «Reintentar» vuelve a montar el pago con el mismo email
  const emailRef = useRef(null);
  const payRowRef = useRef(null);
  const focusNext = useRef(null); // 'row' | 'email' | null: adónde va el foco al cambiar de paso
  const [formRef, shake] = useShake();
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

  // Volver con «atrás» desde la página de Stripe (bfcache) restauraría «te llevamos…».
  useEffect(() => {
    const onShow = (e) => { if (e.persisted) setPaying(null); };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  // Con el plan listo, el foco va al email (sin desplazar la página).
  const focused = useRef(false);
  useEffect(() => {
    if (plan && !focused.current) { focused.current = true; emailRef.current?.focus({ preventScroll: true }); }
  }, [plan]);

  // El formulario del email se desmonta al continuar y vuelve tras «Cambiar» o un error:
  // el foco va a la fila del email (con el pago debajo) o al campo, nunca se queda en <body>.
  useEffect(() => {
    const next = focusNext.current;
    focusNext.current = null;
    if (next === 'row') payRowRef.current?.focus();
    else if (next === 'email') emailRef.current?.focus();
  }, [paying]);

  const submit = (e) => {
    e.preventDefault();
    if (!plan || paying) return;
    setError(null);
    const trimmed = email.trim();
    if (!trimmed || !EMAIL_REGEX.test(trimmed)) {
      setError({ msg: t('pricing.invalidEmail'), field: 'email' });
      shake();
      emailRef.current?.focus();
      return;
    }
    setEmail(trimmed);
    focusNext.current = 'row';
    setPaying(trimmed);
  };

  // «Cambiar»: se desmonta el checkout (destroy) y se vuelve a editar el email.
  const change = () => {
    focusNext.current = 'email';
    setPaying(null);
  };

  // Errores del backend al crear la sesión: se vuelve al email con el mensaje de siempre.
  const payFailed = (res) => {
    focusNext.current = 'email';
    setPaying(null);
    if (res.data.error === 'stripe_not_configured') setError({ msg: t('pricing.checkoutError') });
    else if (res.data.error === 'invalid_email') setError({ msg: t('pricing.invalidEmail'), field: 'email' });
    else setError({ msg: apiErrorMessage(t, res, 'pricing.checkoutError') });
    requestAnimationFrame(() => shake());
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

        {!plan ? (
          <>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight mt-6 md:mt-8" style={{ color: 'var(--text-primary)' }}>{t('checkout.title')}</h1>
          {failed ? (
            <p role="alert" className="mt-8 text-sm rounded-lg px-3 py-2.5 max-w-xl"
              style={{ background: 'var(--negative-soft)', color: 'var(--negative)' }}>{t('pricing.plansLoadError')}</p>
          ) : (
            <div className="mt-8 flex flex-col gap-4 max-w-md" aria-busy="true" aria-label={t('pricing.loading')}>
              <Skeleton className="h-10 w-10" /><Skeleton className="h-8 w-64" /><Skeleton className="h-4 w-48" />
            </div>
          )}
          </>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-8 md:gap-12 mt-6 md:mt-8 items-start">
            {/* Lo que se compra */}
            <section aria-labelledby="pay-title" className="anim-enter md:sticky md:top-24 min-w-0">
              <Logo variant="icon" size="lg" />
              <h1 id="pay-title" className="text-2xl md:text-3xl font-semibold tracking-tight mt-4" style={{ color: 'var(--text-primary)' }}>
                Nokfi {plan.name} · <span className="tabular">{price}</span><span className="text-base font-normal" style={{ color: 'var(--text-muted)' }}>{t('pricing.monthSuffix')}</span>
              </h1>
              <p className="text-sm mt-3" style={{ color: plan.trial ? 'var(--positive)' : 'var(--text-secondary)' }}>
                {plan.trial ? t('pricing.trialToday') : t('pricing.billedMonthly')}
              </p>
            </section>

            {/* Email y pago */}
            <section className="flex flex-col gap-4 min-w-0" aria-label={t('checkout.title')}>
              {!paying ? (
                <form ref={formRef} onSubmit={submit} noValidate className="card anim-enter p-5 sm:p-6 flex flex-col gap-4"
                  style={{ '--i': 1, borderColor: 'var(--border-strong)' }}>
                  <FormField ref={emailRef} id="pricing-email" label={t('pricing.emailLabel')} icon={Mail} type="email"
                    inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
                    placeholder={t('login.emailPlaceholder')} value={email} onChange={(e) => setEmail(e.target.value)}
                    invalid={error?.field === 'email'} />
                  <p className="text-xs -mt-2" style={{ color: 'var(--text-muted)' }}>{t('pricing.emailHint')}</p>

                  {error && <FormMessage>{error.msg}</FormMessage>}

                  <button type="submit" className="btn btn-primary w-full">
                    <Lock size={15} /> {t('pricing.continueToPayment')} <ArrowRight size={15} />
                  </button>
                  <p className="text-xs text-center" style={{ color: 'var(--text-muted)' }}>{t('pricing.stripeTrust')}</p>
                  <LegalAccept className="text-center" />
                </form>
              ) : (
                <>
                  <div ref={payRowRef} tabIndex={-1} role="group" aria-labelledby="pay-email-label pay-email-value"
                    className="card p-4 sm:px-5 flex items-center justify-between gap-3" data-testid="pay-email">
                    <div className="min-w-0">
                      <p id="pay-email-label" className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('pricing.emailLabel')}</p>
                      <p id="pay-email-value" className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>{paying}</p>
                    </div>
                    <button type="button" onClick={change} aria-describedby="pay-email-value"
                      className="btn btn-ghost btn-sm shrink-0" style={{ color: 'var(--accent-text)' }}>{t('pay.change')}</button>
                  </div>
                  <p className="text-xs flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                    <Lock size={12} className="shrink-0" /> {t('checkout.secure')}
                  </p>
                  {/* key: cambiar de idioma o «Reintentar» rehace el pago (destroy + otra sesión con
                      el locale nuevo); nunca hay dos vivos. */}
                  <InlineCheckout key={`${lang}:${attempt}`} onRetry={() => setAttempt(a => a + 1)}
                    createSession={(embedded) => paymentsApi.stripeCheckout(paying, plan.id, lang, embedded)}
                    onStarted={() => track('checkout_start')} onError={payFailed} />
                </>
              )}
            </section>
          </div>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
