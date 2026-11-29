import { useState, useEffect, useRef } from 'react';
import LegalAccept from '../components/LegalAccept';
import { Link, useSearchParams } from 'react-router-dom';
import { Loader2, Lock, Mail, ArrowRight } from 'lucide-react';
import { paymentsApi } from '../middleware/api';
import { apiErrorMessage } from '../middleware/errors';
import { useLang } from '../context/LangContext';
import PlanCards from '../components/PlanCards';
import FormField from '../components/FormField';
import { FormMessage } from '../components/AuthShell';
import EmbeddedCheckout from '../components/EmbeddedCheckout';
import { PublicHeader, PublicFooter, usePublicPath } from '../components/PublicChrome';
import { useShake } from '../hooks/useShake';
import { usePlans } from '../hooks/usePlans';
import { useSeo, ldGraph, softwareLd } from '../seo/useSeo';
import { track } from '../utils/track';
import { localeOf } from '../utils/dates';
import { EMAIL_REGEX } from '../utils/license';
import { useToast } from '../context/ToastContext';

/**
 * Página pública de precios — flujo de ALTA de una suscripción (Fase 3).
 *
 * Sesión 3 (Tanda P): el orden era al revés (email ANTES de ver los planes).
 * Ahora: 1) el usuario elige plan → 2) aparece el paso de email con el
 * resumen del plan → 3) Checkout de Stripe (modo subscription). Tras pagar,
 * Stripe lo devuelve a /reveal, donde ve su clave (el webhook la genera).
 * `?plan=<id>` (desde la home pública) preselecciona el plan.
 *
 * Los precios NO se hardcodean: vienen de GET /api/payments/plans (usePlans),
 * que los lee del .env del backend (PLAN_PRICE_*_EUR) → SIEMPRE mostramos lo
 * que Stripe cobra. Si el catálogo no carga, los botones se deshabilitan.
 * La llamada de pago es EXACTAMENTE la de antes: stripeCheckout(email, planId).
 */
export default function Pricing() {
  const { t, lang } = useLang();
  const [searchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState(null);
  const [email, setEmail] = useState('');
  const [loadingPlan, setLoadingPlan] = useState(null); // plan id en curso, o null
  const [error, setError] = useState(null); // { msg, field? }
  const [pay, setPay] = useState(null); // S18: { email, planId } con el panel de pago abierto, o null
  const { plans, failed, notLoaded, packs } = usePlans(); // catálogo desde /plans (anti-drift)
  const checkoutRef = useRef(null);
  const emailRef = useRef(null);
  const [formRef, shake] = useShake();
  const pub = usePublicPath();
  useSeo({ title: t('meta.pricingTitle'), description: t('meta.pricingDesc'), jsonLd: ldGraph(softwareLd(plans, t('meta.pricingDesc'))) });

  const selected = plans.find(p => p.id === selectedId) || null;


  // S15b (P9): al abandonar el checkout Stripe vuelve aquí (?plan=…&cancelled=true).
  const toast = useToast();
  useEffect(() => {
    if (searchParams.get('cancelled') !== 'true') return;
    toast.info(t('landing.checkoutCancelled'));
    const url = new URL(window.location.href);
    url.searchParams.delete('cancelled');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Volver desde Stripe con "atrás" (bfcache) restauraría el spinner activo.
  useEffect(() => {
    const onShow = (e) => { if (e.persisted) { setLoadingPlan(null); setPay(null); } };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  const choose = (planId) => {
    setSelectedId(planId);
    setError(null);
    // Espera al render del panel de checkout antes de desplazar/enfocar.
    requestAnimationFrame(() => {
      checkoutRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => emailRef.current?.focus({ preventScroll: true }), 350);
    });
  };

  // Preselección desde ?plan= (solo si el plan existe en el catálogo real),
  // una sola vez: lleva directamente al paso del email.
  const preselected = useRef(false);
  useEffect(() => {
    const wanted = searchParams.get('plan');
    if (!preselected.current && wanted && plans.some(p => p.id === wanted)) {
      preselected.current = true;
      choose(wanted);
    }
  }, [plans, searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  const subscribe = async (e) => {
    e.preventDefault();
    if (!selected || loadingPlan) return;
    setError(null);
    const trimmed = email.trim();
    if (!trimmed || !EMAIL_REGEX.test(trimmed)) {
      setError({ msg: t('pricing.invalidEmail'), field: 'email' });
      shake();
      emailRef.current?.focus();
      return;
    }
    // S18: el pago se hace aquí mismo, en el panel (EmbeddedCheckout). El spinner se
    // mantiene mientras está abierto (evita un segundo clic que crearía otra sesión).
    setLoadingPlan(selected.id);
    setPay({ email: trimmed, planId: selected.id });
  };

  // S18: cerrar el panel = lo mismo que volver de Stripe con ?cancelled=true
  // (aviso, plan elegido y email escritos, botón activo), sin recargar.
  const closePay = () => {
    setPay(null);
    setLoadingPlan(null);
    toast.info(t('landing.checkoutCancelled'));
  };

  // Errores del backend al crear la sesión: igual que antes del panel.
  const payFailed = (res) => {
    setPay(null);
    setLoadingPlan(null);
    shake();
    if (res.data.error === 'stripe_not_configured') setError({ msg: t('pricing.checkoutError') });
    else if (res.data.error === 'invalid_email') setError({ msg: t('pricing.invalidEmail'), field: 'email' });
    else setError({ msg: apiErrorMessage(t, res, 'pricing.checkoutError') });
  };

  const price = selected
    ? Number(selected.price).toLocaleString(localeOf(lang), { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(Number(selected.price)) ? 0 : 2 })
    : '';

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg-base)' }}>
      <PublicHeader />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 pt-8 md:pt-14 pb-16 flex flex-col items-center">
        <div className="text-center mb-10 md:mb-12 anim-enter">
          <h1 className="text-3xl md:text-4xl font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>{t('pricing.title')}</h1>
          <p className="text-base mt-3 max-w-lg mx-auto" style={{ color: 'var(--text-secondary)' }}>{t('pricing.subtitle')}</p>
        </div>

        <PlanCards plans={plans} notLoaded={notLoaded} failed={failed} selectedId={selectedId}
          ctaLabel={t('pricing.choose')} onChoose={choose} loadingId={loadingPlan} />

        {/* Paso 2 — email + ir a Stripe. Solo aparece con un plan elegido. */}
        {selected && (
          <section ref={checkoutRef} className="w-full max-w-md mt-10 scroll-mt-24" aria-labelledby="checkout-title">
            <form ref={formRef} onSubmit={subscribe} noValidate className="card anim-enter p-5 sm:p-6 flex flex-col gap-4"
              style={{ borderColor: 'var(--border-strong)' }}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="section-title">{t('pricing.step2')}</p>
                  <h2 id="checkout-title" className="text-lg font-semibold mt-1" style={{ color: 'var(--text-primary)' }}>
                    {selected.name} · <span className="tabular">{price}</span><span className="text-sm font-normal" style={{ color: 'var(--text-muted)' }}>{t('pricing.monthSuffix')}</span>
                  </h2>
                  <p className="text-sm mt-1" style={{ color: selected.trial ? 'var(--positive)' : 'var(--text-secondary)' }}>
                    {selected.trial ? t('pricing.trialToday') : t('pricing.billedMonthly')}
                  </p>
                </div>
              </div>

              <FormField ref={emailRef} id="pricing-email" label={t('pricing.emailLabel')} icon={Mail} type="email"
                inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
                placeholder={t('login.emailPlaceholder')} value={email} onChange={(e) => setEmail(e.target.value)}
                invalid={error?.field === 'email'} />
              <p className="text-xs -mt-2" style={{ color: 'var(--text-muted)' }}>{t('pricing.emailHint')}</p>

              {error && <FormMessage>{error.msg}</FormMessage>}

              <button type="submit" disabled={loadingPlan != null} className="btn btn-primary w-full">
                {loadingPlan ? <Loader2 size={16} className="animate-spin" /> : <Lock size={15} />}
                {t('pricing.continueToPayment')}
                {!loadingPlan && <ArrowRight size={15} />}
              </button>
              <p className="text-xs text-center flex items-center justify-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                {t('pricing.stripeTrust')}
              </p>
              <LegalAccept className="text-center" />
            </form>
            <EmbeddedCheckout open={pay != null} detail={`${selected.name} · ${price}${t('pricing.monthSuffix')}`}
              createSession={(embedded) => paymentsApi.stripeCheckout(pay.email, pay.planId, lang, embedded)}
              onStarted={() => track('checkout_start')} onClose={closePay} onError={payFailed} />
          </section>
        )}

        {/* S15b (U1): paquetes de créditos (pago único, no caducan). Se compran
            desde Configuración › Plan con un plan activo; aquí solo se informa. */}
        {packs.length > 0 && (
          <section className="w-full max-w-5xl mt-10 card p-5 sm:p-6 flex flex-col gap-3" aria-labelledby="packs-title">
            <h2 id="packs-title" className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>{t('pricing.packsTitle')}</h2>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('pricing.packsText')}</p>
            <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {packs.map(p => (
                <li key={p.id} className="rounded-lg px-3 py-2.5 flex items-baseline justify-between gap-2 text-sm" style={{ background: 'var(--surface-2)' }}>
                  <span style={{ color: 'var(--text-primary)' }}>{t('pricing.packItem', { n: p.credits })}</span>
                  <span className="font-semibold tabular" style={{ color: 'var(--text-primary)' }}>{Number(p.price_eur).toLocaleString(localeOf(lang), { style: 'currency', currency: 'EUR', minimumFractionDigits: 0 })}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-12 flex flex-col sm:flex-row items-center gap-3 sm:gap-6 text-sm">
          <Link to={`${pub('home')}#faq`} className="hover:underline" style={{ color: 'var(--text-secondary)' }}>{t('pricing.faqLink')} →</Link>
          <Link to="/login" className="hover:underline" style={{ color: 'var(--text-secondary)' }}>{t('pricing.goLogin')} →</Link>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
