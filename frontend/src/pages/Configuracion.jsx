import { useState, useEffect, useRef, useCallback } from 'react';
import { useOutletContext, useSearchParams, Link } from 'react-router-dom';
import { Moon, Sun, LogOut, KeyRound, Copy, Eye, EyeOff, Loader2, CreditCard, Check, CloudOff, Code2, Trash2, Download, BellRing, LifeBuoy, Mail, Share2, ArrowLeftRight, XCircle } from 'lucide-react';
import { usePlans } from '../hooks/usePlans';
import { sortedSectors, SIZES } from '../components/OnboardingModal';
import { LANGUAGES } from '../i18n/languages';
import { Modal, ErrorBox } from '../components/ui';
import { saveBlob } from '../middleware/exports/model';
import { useTheme } from '../context/ThemeContext';
import { useLang } from '../context/LangContext';
import { useAuth } from '../context/AuthContext';
import { authApi, paymentsApi, keysApi, meApi, shareApi, securityApi } from '../middleware/api';
import PasswordGenerator from '../components/PasswordGenerator';
import ConfirmModal from '../components/dev/ConfirmModal';
import PageHeader from '../components/PageHeader';
import ErrorState from '../components/ErrorState';
import Skeleton from '../components/Skeleton';
import { AccountEmailSection, TwoFactorSection, AccessSection } from '../components/AccountSecurity';
import { useToast } from '../context/ToastContext';
import { apiErrorMessage, isConnectivityError } from '../middleware/errors';
import { localeOf } from '../utils/dates';
import { isoDate } from '../utils/money';
import EmbeddedCheckout from '../components/EmbeddedCheckout';

// Sesión 10: por secciones en lugar de una página larguísima (?s=<id>).
const TABS = ['perfil', 'plan', 'compartir', 'seguridad', 'datos'];

export default function Configuracion() {
  const { t } = useLang();
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get('s')) ? params.get('s') : 'perfil';

  return (
    <div className="max-w-2xl flex flex-col gap-4 md:gap-5">
      <PageHeader title={t('config.title')} />
      <nav aria-label={t('config.title')} className="no-scrollbar flex gap-1 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 -mt-1" style={{ borderBottom: '1px solid var(--border)' }}>
        {TABS.map(id => (
          <button key={id} onClick={() => setParams({ s: id }, { replace: true })} aria-current={tab === id ? 'page' : undefined}
            className="whitespace-nowrap px-3 h-10 text-sm font-medium -mb-px"
            style={{
              color: tab === id ? 'var(--text-primary)' : 'var(--text-secondary)',
              borderBottom: `2px solid ${tab === id ? 'var(--accent)' : 'transparent'}`,
              transition: 'color var(--dur-fast) var(--ease-std), border-color var(--dur-fast) var(--ease-std)'
            }}>
            {t(`config.tabs.${id}`)}
          </button>
        ))}
      </nav>
      <div key={tab} className="anim-enter flex flex-col gap-4 md:gap-5">
        {tab === 'perfil' && <ProfileTab />}
        {tab === 'plan' && <><SubscriptionSection /><CreditPacksSection /><ApiKeysSection /></>}
        {tab === 'compartir' && <ShareSection />}
        {tab === 'seguridad' && <SecurityTab />}
        {tab === 'datos' && <MyDataSection />}
      </div>
    </div>
  );
}

function ProfileTab() {
  const { profile, updateProfile, loading, saveState } = useOutletContext();
  const { theme, setTheme } = useTheme();
  const { lang, setLang, t } = useLang();
  return (
    <>
      <Section title={t('config.profile')} aside={<SaveIndicator state={saveState} />}>
        <Field id="cfg-company" label={t('config.companyName')} value={profile.companyName} placeholder={t('onboarding.companyPlaceholder')}
          autoComplete="organization" onChange={(v) => updateProfile({ companyName: v })} disabled={loading} />
        {/* §4.3: el sector es el MISMO desplegable del onboarding (antes texto libre). */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-4">
          <label htmlFor="cfg-sector" className="text-sm shrink-0" style={{ color: 'var(--text-secondary)' }}>{t('config.sector')}</label>
          <select id="cfg-sector" value={profile.sector} onChange={(e) => updateProfile({ sector: e.target.value })} disabled={loading} className="input sm:!w-72">
            <option value="">{t('onboarding.sectorSelect')}</option>
            {sortedSectors(t, lang).map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-4">
          <label htmlFor="cfg-size" className="text-sm shrink-0" style={{ color: 'var(--text-secondary)' }}>{t('onboarding.size')}</label>
          <select id="cfg-size" value={profile.size} onChange={(e) => updateProfile({ size: e.target.value })} disabled={loading} className="input sm:!w-72">
            <option value="">—</option>
            {SIZES.map(s => <option key={s.value} value={s.value}>{t(`onboarding.sizes.${s.key}`)}</option>)}
          </select>
        </div>
        <Row label={t('config.legalForm')}>
          <Segmented value={profile.legalForm || ''} onChange={(v) => updateProfile({ legalForm: v })} options={[
            { value: 'autonomo', label: t('config.legalAutonomo') },
            { value: 'sociedad', label: t('config.legalSociedad') }
          ]} />
        </Row>
        <Field id="cfg-taxid" label={t('config.taxId')} value={profile.taxId || ''} placeholder={t('config.taxIdPlaceholder')}
          onChange={(v) => updateProfile({ taxId: v.toUpperCase() })} disabled={loading} />
        <p className="text-xs -mt-1" style={{ color: 'var(--text-muted)' }}>{t('config.taxIdHint')}</p>
      </Section>

      <Section title={t('config.notifications')}>
        <label className="flex items-start gap-2.5 text-sm cursor-pointer" style={{ color: 'var(--text-primary)' }}>
          <input type="checkbox" checked={!!profile.fiscalReminders} onChange={(e) => updateProfile({ fiscalReminders: e.target.checked })} className="w-4 h-4 mt-0.5" />
          <span><span className="font-medium inline-flex items-center gap-1.5"><BellRing size={14} /> {t('finance.calendar.remind')}</span>
            <span className="block text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('finance.calendar.remindHint')}</span></span>
        </label>
        <label className="flex items-start gap-2.5 text-sm cursor-pointer" style={{ color: 'var(--text-primary)' }}>
          <input type="checkbox" checked={!!profile.monthlySummary} onChange={(e) => updateProfile({ monthlySummary: e.target.checked })} className="w-4 h-4 mt-0.5" />
          <span><span className="font-medium inline-flex items-center gap-1.5"><Mail size={14} /> {t('config.monthlySummary')}</span>
            <span className="block text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('config.monthlySummaryHint')}</span></span>
        </label>
      </Section>

      <Section title={t('config.appearance')}>
        <Row label={t('config.theme')}>
          <Segmented value={theme} onChange={setTheme} options={[
            { value: 'dark', label: t('config.dark'), icon: Moon },
            { value: 'light', label: t('config.light'), icon: Sun }
          ]} />
        </Row>
        <Row label={t('config.language')}>
          <select value={lang} onChange={(e) => { setLang(e.target.value); updateProfile({ lang: e.target.value }); }} className="input !w-auto !h-9 text-sm" aria-label={t('config.language')}>
            {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </Row>
      </Section>
    </>
  );
}

/** S24: con la verificación en dos pasos y lo que entra sin contraseña. Los correos de aviso mandan a esta pestaña. */
function SecurityTab() {
  const { t } = useLang();
  const [data, setData] = useState(null); // GET /security
  const [failure, setFailure] = useState(null);
  const [passwordChanged, setPasswordChanged] = useState(false);
  const load = useCallback(async () => {
    setFailure(null);
    const res = await securityApi.get();
    if (res.ok) setData(res.data); else setFailure(res);
  }, []);
  useEffect(() => { load(); }, [load]);
  return (
    <>
      <SessionSection />
      {data && <AccountEmailSection waiting={data.email_change} twoFactor={data.two_factor.enabled} onChanged={load} />}
      {data && <TwoFactorSection status={data.two_factor} onChanged={load} />}
      {!data && (failure ? <ErrorState compact offline={isConnectivityError(failure)} message={apiErrorMessage(t, failure)} onRetry={load} /> : <Skeleton className="h-48" />)}
      <ChangePasswordSection onChanged={() => { setPasswordChanged(true); load(); }} />
      {data && <AccessSection keys={data.keys} apps={data.apps} webhooks={data.webhooks} passwordChanged={passwordChanged} onChanged={load} />}
      <RevealKeySection />
    </>
  );
}

function SessionSection() {
  const { t } = useLang();
  const { license, logout } = useAuth();
  return (
    <Section title={t('config.session')}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm truncate" style={{ color: 'var(--text-primary)' }}>{license?.email}</p>
          {/* §2.2: versión visible para soporte ("¿qué versión ves?"). */}
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            {t('config.version')}: <code>{__APP_VERSION__}</code> · <Link to="/app/ayuda" className="link inline-flex items-center gap-1"><LifeBuoy size={12} /> {t('nav.help')}</Link>
          </p>
        </div>
        <button onClick={logout} className="btn btn-danger btn-sm">
          <LogOut size={14} /> {t('config.logout')}
        </button>
      </div>
    </Section>
  );
}

/** Indicador de autosave del perfil (useCompanyProfile.saveState). */
function SaveIndicator({ state }) {
  const { t } = useLang();
  if (state === 'idle') return null;
  const map = {
    saving: { icon: Loader2, spin: true, color: 'var(--text-muted)', key: 'config.saving' },
    saved: { icon: Check, color: 'var(--positive)', key: 'config.saved' },
    error: { icon: CloudOff, color: 'var(--negative)', key: 'config.saveError' }
  };
  const m = map[state];
  if (!m) return null;
  const Icon = m.icon;
  return (
    <span key={state} role="status" className="anim-fade inline-flex items-center gap-1 text-xs normal-case tracking-normal font-medium" style={{ color: m.color }}>
      <Icon size={12} className={m.spin ? 'animate-spin' : ''} /> {t(m.key)}
    </span>
  );
}

function Segmented({ value, onChange, options }) {
  return (
    <div role="radiogroup" className="inline-flex gap-1 rounded-lg p-0.5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
      {options.map(({ value: v, label, icon: Icon }) => (
        <button key={v} role="radio" aria-checked={value === v} onClick={() => onChange(v)}
          className="inline-flex items-center gap-1.5 rounded-md px-3 h-8 text-sm font-medium"
          style={{
            ...(value === v
              ? { background: 'var(--surface-1)', color: 'var(--text-primary)', boxShadow: '0 0 0 1px var(--border-strong)' }
              : { color: 'var(--text-secondary)' }),
            transition: 'background-color var(--dur-fast) var(--ease-std), color var(--dur-fast) var(--ease-std)'
          }}>
          {Icon && <Icon size={14} />} {label}
        </button>
      ))}
    </div>
  );
}

const STATUS_KEYS = ['active', 'suspended', 'expired', 'revoked', 'past_due'];

/* ── Suscripción (Fase 3) — plan, estado, cuota IA, gestión vía Stripe Portal ── */
function SubscriptionSection() {
  const { t, lang } = useLang();
  const { license, refreshLicense } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  // S15b (U5): cambiar de plan (cobro completo hoy) y cancelar desde aquí.
  const [changing, setChanging] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);

  // Volver del portal con "atrás" restaura la página desde bfcache con el
  // spinner aún activo: se resetea al re-mostrarse.
  useEffect(() => {
    const onShow = (e) => { if (e.persisted) setLoading(false); };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  if (!license) return null;

  const plan = (license.plan || 'mini').toUpperCase();
  const isActive = license.status === 'active';
  const hasSubscription = license.has_subscription;
  const cancelled = license.cancel_at_period_end;
  const renewal = license.current_period_ends_at
    ? new Date(license.current_period_ends_at).toLocaleDateString(localeOf(lang), { day: 'numeric', month: 'long', year: 'numeric' })
    : null;
  const aiQuota = license.ai_quota;
  // Trial de 14 días (plan mini): license.trial_ends_at es un ISO futuro mientras
  // dure la prueba. translate() no interpola {n}, así que lo sustituimos aquí.
  const trialEnd = license.trial_ends_at ? new Date(license.trial_ends_at) : null;
  const trialDaysLeft = trialEnd && trialEnd > new Date()
    ? Math.ceil((trialEnd - new Date()) / 86400000)
    : null;

  const openPortal = async () => {
    setError(null);
    setLoading(true);
    const res = await paymentsApi.stripePortal(lang);
    if (res.ok && res.data.url) {
      window.location.href = res.data.url; // el spinner sigue hasta que el navegador sale
      return;
    }
    setLoading(false);
    setError(apiErrorMessage(t, res, 'config.portalError'));
  };

  const cancelPlan = async () => {
    setCancelBusy(true);
    const res = await paymentsApi.cancelSubscription();
    setCancelBusy(false);
    setCancelling(false);
    if (!res.ok) { toast.error(apiErrorMessage(t, res)); return; }
    await refreshLicense();
    toast.success(t('config.cancelPlanDone'));
  };

  return (
    <Section title={t('config.subscriptionSection')}>
      <div className="flex flex-col gap-2.5">
        <Row label={t('config.subscriptionPlan')}>
          <span className="font-medium" style={{ color: 'var(--text-primary)' }}>{plan}</span>
        </Row>
        <Row label={t('config.subscriptionStatus')}>
          <span className="inline-flex items-center gap-1.5 text-sm font-medium" style={{
            color: isActive ? 'var(--positive)' : 'var(--negative)'
          }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'currentColor' }} />
            {STATUS_KEYS.includes(license.status) ? t(`config.status_${license.status}`) : license.status}
          </span>
        </Row>
        {aiQuota != null && (
          <Row label={t('config.aiQuota')}>
            <span style={{ color: 'var(--text-primary)' }}>{aiQuota} {t('config.aiQuotaPerDay')}</span>
          </Row>
        )}
        {trialDaysLeft != null && (
          <Row label={t('config.trialRow')}>
            <span style={{ color: 'var(--text-secondary)' }}>
              {t('config.trialDaysLeft', { n: trialDaysLeft })}
            </span>
          </Row>
        )}
        {(hasSubscription || renewal) && (
          <Row label={t('config.subscriptionRenews')}>
            <span style={{ color: 'var(--text-secondary)' }}>
              {cancelled && renewal
                ? `${t('config.subscriptionCancelled')} (${renewal})`
                : (renewal || t('config.subscriptionNoRenewal'))}
            </span>
          </Row>
        )}
      </div>

      {hasSubscription ? (
        <>
          {isActive && (
            <div className="flex flex-col sm:flex-row gap-2 mt-1">
              <button onClick={() => setChanging(true)} className="btn btn-primary w-full sm:w-auto">
                <ArrowLeftRight size={15} /> {t('config.changePlan')}
              </button>
              {!cancelled && (
                <button onClick={() => setCancelling(true)} className="btn btn-secondary w-full sm:w-auto">
                  <XCircle size={15} /> {t('config.cancelPlan')}
                </button>
              )}
            </div>
          )}
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{t('config.manageHint')}</p>
          <button onClick={openPortal} disabled={loading} className="btn btn-secondary mt-1 w-full sm:w-auto sm:self-start">
            {loading ? <Loader2 size={15} className="animate-spin" /> : <CreditCard size={15} />}
            {t('config.manageSubscription')}
          </button>
          {error && <ErrorMsg>{error}</ErrorMsg>}
          {changing && <ChangePlanModal license={license} onClose={() => setChanging(false)}
            onDone={async (planName) => { setChanging(false); await refreshLicense(); toast.success(t('config.changePlanDone', { plan: planName })); }} />}
          {cancelling && (
            <ConfirmModal title={t('config.cancelPlanTitle')} cta={t('config.cancelPlanConfirm')} danger busy={cancelBusy}
              text={trialDaysLeft != null
                ? t('config.cancelPlanTrialBody', { date: trialEnd.toLocaleDateString(localeOf(lang), { day: 'numeric', month: 'long', year: 'numeric' }) })
                : t('config.cancelPlanBody', { plan, date: renewal || '—' })}
              onConfirm={cancelPlan} onClose={() => setCancelling(false)} />
          )}
        </>
      ) : (
        <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{t('config.legacyNote')}</p>
      )}
      {/* S24: quien contrató como particular, mientras esté en plazo. */}
      {license.withdrawal_until && (
        <div className="rounded-lg p-3 text-sm flex flex-col gap-2.5 mt-1" style={{ background: 'var(--surface-2)', color: 'var(--text-secondary)' }}>
          <p>{t('withdraw.box', { d: isoDate(license.withdrawal_until, lang, { day: 'numeric', month: 'long', year: 'numeric' }) })}</p>
          <Link to="/app/desistir" className="btn btn-secondary btn-sm self-start">{t('withdraw.open')}</Link>
        </div>
      )}
    </Section>
  );
}

/* ── S15b (U1): paquetes de créditos ──
   Pago único en Stripe Checkout; los créditos los suma el webhook (no esta
   pantalla) y no caducan. Solo con plan activo (Q1); se gastan cuando se acaban
   los del día (Q2) y el saldo es el mismo en la web y en la API (Q3). */
function CreditPacksSection() {
  const { t, lang } = useLang();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(null);
  // S18 (T2b): ?pack=<id> (desde /pricing) resalta ese paquete y lleva hasta él.
  // Solo lo señala: no lanza el pago.
  const [wantedPack] = useState(() => params.get('pack'));
  const packsRef = useRef(null);
  const scrolledToPack = useRef(false);
  useEffect(() => {
    if (!data || !wantedPack || scrolledToPack.current) return;
    scrolledToPack.current = true;
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const el = packsRef.current?.querySelector(`[data-pack="${CSS.escape(wantedPack)}"]`) || (data.can_buy ? null : packsRef.current);
    if (!el) return;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    if (el.tagName === 'BUTTON') el.focus({ preventScroll: true });
  }, [data, wantedPack]);

  const load = () => paymentsApi.getCredits().then(r => { if (r.ok) setData(r.data); });
  useEffect(() => {
    load();
    const back = params.get('credits');
    if (!back) return undefined;
    if (back === 'ok') toast.success(t('config.creditsPaid'));
    else toast.info(t('config.creditsCancelled'));
    const next = new URLSearchParams(params); next.delete('credits'); setParams(next, { replace: true });
    // El webhook puede llegar unos segundos después de volver de Stripe.
    const timer = back === 'ok' ? setTimeout(load, 4000) : null;
    return () => timer && clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onShow = (e) => { if (e.persisted) setBusy(null); };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  if (!data) return null;
  const eur = (n) => Number(n).toLocaleString(localeOf(lang), { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2 });
  // S18: el pack se paga aquí mismo, en el panel (EmbeddedCheckout).
  const buy = (pack) => setBusy(pack);
  // Cerrar el panel = lo mismo que volver de Stripe con credits=cancelled, sin recargar.
  const closePay = () => { setBusy(null); toast.info(t('config.creditsCancelled')); };
  const payFailed = (res) => { setBusy(null); toast.error(apiErrorMessage(t, res)); };
  const payPack = data.packs?.find(p => p.id === busy);

  return (
    <Section title={t('config.creditsSection')}>
      <Row label={t('config.creditsBalance')}>
        <span className="font-medium tabular" style={{ color: 'var(--text-primary)' }}>{Number(data.balance).toLocaleString(localeOf(lang))}</span>
      </Row>
      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('config.creditsHint')}</p>
      {data.can_buy ? (
        <div ref={packsRef} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {data.packs.map(p => (
            <button key={p.id} onClick={() => buy(p.id)} disabled={busy != null} className="btn btn-secondary w-full"
              aria-label={`${t('config.creditsBuy')}: ${t('config.creditsItem', { n: p.credits })}, ${eur(p.price_eur)}`}
              data-pack={p.id} data-highlighted={p.id === wantedPack ? 'true' : undefined}
              style={p.id === wantedPack ? { borderColor: 'var(--accent)', boxShadow: '0 0 0 1px var(--accent)' } : undefined}>
              {busy === p.id && <Loader2 size={15} className="animate-spin" />}
              <span>{t('config.creditsItem', { n: p.credits })}</span>
              <span className="tabular" style={{ color: 'var(--text-muted)' }}>· {eur(p.price_eur)}</span>
            </button>
          ))}
        </div>
      ) : (
        <p ref={packsRef} className="text-sm scroll-mt-24" style={{ color: 'var(--text-secondary)' }}>{t('config.creditsNeedPlan')}</p>
      )}
      <EmbeddedCheckout open={busy != null}
        detail={payPack ? `${t('config.creditsItem', { n: payPack.credits })} · ${eur(payPack.price_eur)}` : undefined}
        createSession={(embedded) => paymentsApi.creditCheckout(busy, lang, embedded)}
        onClose={closePay} onError={payFailed} />
    </Section>
  );
}

/* ── S15b (U3/U5): cambio de plan con aviso previo del cobro ──
   Cualquier cambio (subir o bajar) cobra HOY el precio completo del plan nuevo y
   empieza un periodo nuevo de un mes; lo que queda del plan actual no se devuelve.
   Si la tarjeta falla, el plan no cambia. */
function ChangePlanModal({ license, onClose, onDone }) {
  const { t, lang } = useLang();
  const { plans } = usePlans();
  const [selected, setSelected] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const choose = async (id) => {
    setSelected(id); setPreview(null); setError(null);
    const res = await paymentsApi.changePlanPreview(id);
    if (res.ok) setPreview(res.data);
    else setError(apiErrorMessage(t, res));
  };

  const money = (eur) => Number(eur).toLocaleString(localeOf(lang), { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(Number(eur)) ? 0 : 2 });
  const planName = (id) => plans.find(p => p.id === id)?.name || String(id || '').toUpperCase();

  const confirm = async () => {
    setBusy(true); setError(null);
    const res = await paymentsApi.changePlan(selected);
    setBusy(false);
    if (res.ok) { onDone(planName(selected)); return; }
    setError(res.data?.error === 'payment_failed' ? t('config.changePlanDeclined') : apiErrorMessage(t, res));
  };

  return (
    <Modal title={t('config.changePlanTitle')} onClose={onClose}
      footer={<>
        <button type="button" onClick={onClose} className="btn btn-secondary">{t('common.cancel')}</button>
        <button type="button" onClick={confirm} disabled={!preview || busy} className="btn btn-primary">
          {busy && <Loader2 size={15} className="animate-spin" />}
          {preview ? t('config.changePlanConfirm', { amount: money(preview.amount_eur) }) : t('config.changePlan')}
        </button>
      </>}>
      <div className="flex flex-col gap-3">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('config.changePlanPick')}</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" role="radiogroup" aria-label={t('config.changePlanTitle')}>
          {plans.map(p => {
            const current = p.id === license.plan;
            const on = selected === p.id;
            return (
              <button key={p.id} type="button" role="radio" aria-checked={on} disabled={current} onClick={() => choose(p.id)}
                className="rounded-lg px-3 py-2.5 text-left min-h-[44px]"
                style={{ border: `1px solid ${on ? 'var(--accent)' : 'var(--border)'}`, background: on ? 'var(--accent-soft)' : 'var(--surface-2)', opacity: current ? 0.6 : 1 }}>
                <span className="block text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{p.name}</span>
                <span className="block text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {current ? t('config.currentPlanTag') : `${money(p.price)} / ${t('config.perMonth')}`}
                </span>
              </button>
            );
          })}
        </div>
        {preview && (
          <div className="rounded-lg p-3 text-sm" role="status" style={{ background: 'var(--surface-2)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)' }}>
            {t('config.changePlanNotice', {
              amount: money(preview.amount_eur), plan: planName(preview.plan),
              date: new Date(preview.ends_at).toLocaleDateString(localeOf(lang), { day: 'numeric', month: 'long', year: 'numeric' })
            })}
            {preview.ends_trial && <span className="block mt-1.5" style={{ color: 'var(--text-secondary)' }}>{t('config.changePlanTrialNote')}</span>}
            {preview.cancel_at_period_end && <span className="block mt-1.5" style={{ color: 'var(--text-secondary)' }}>{t('config.changePlanCancelledNote')}</span>}
            {license.buyer === 'consumer' && <span className="block mt-1.5" style={{ color: 'var(--text-secondary)' }}>{t('withdraw.startToday')}</span>}
          </div>
        )}
        {error && <ErrorBox>{error}</ErrorBox>}
      </div>
    </Modal>
  );
}

/* ── F4: claves de API (solo Pro y Max; el backend lo valida SIEMPRE) ── */
/** Enlace de solo lectura para la gestoría (se muestra una sola vez al crearlo). */
function ShareSection() {
  const { t, lang } = useLang();
  const toast = useToast();
  const [links, setLinks] = useState(null);
  const [label, setLabel] = useState('');
  const [days, setDays] = useState(90);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState(null);
  const [error, setError] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [revoking, setRevoking] = useState(false);
  // S15b (sub7 A8): dos envíos seguidos (doble clic, Intro repetido) antes de que
  // se pinte el botón deshabilitado creaban dos enlaces; el ref lo corta al momento.
  const creatingRef = useRef(false);

  const load = async () => {
    const res = await shareApi.list();
    if (res.ok) setLinks(res.data.links);
  };
  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    if (creatingRef.current) return;
    creatingRef.current = true;
    setCreating(true); setError(null);
    let res;
    try { res = await shareApi.create(label.trim(), days); } finally { creatingRef.current = false; }
    setCreating(false);
    if (res.ok) { setCreated(`${window.location.origin}/compartido/${res.data.link.token}`); setLabel(''); load(); }
    else setError(res.data?.error === 'too_many_links' ? t('share.tooMany') : apiErrorMessage(t, res));
  };
  const revoke = async () => {
    setRevoking(true);
    const res = await shareApi.revoke(confirming.id);
    setRevoking(false); setConfirming(null);
    if (res.ok) { toast.success(t('share.revoked')); load(); } else toast.error(apiErrorMessage(t, res));
  };
  const copy = async () => { try { await navigator.clipboard.writeText(created); toast.success(t('common.copied')); } catch { /* nada */ } };
  const fmt = (s) => new Date(s.replace(' ', 'T') + 'Z').toLocaleDateString(localeOf(lang));

  if (!links) return null;
  const active = links.filter(l => l.active);

  return (
    <Section title={t('share.title')}>
      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('share.desc')}</p>
      {created && (
        <div className="rounded-xl p-3.5 flex flex-col gap-2 anim-fade" style={{ background: 'var(--positive-soft)' }}>
          <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{t('share.createdOnce')}</p>
          <div className="flex items-center gap-2 rounded-lg pl-3 pr-1.5 py-1.5" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-strong)' }}>
            <code className="flex-1 text-xs break-all" style={{ color: 'var(--text-primary)' }}>{created}</code>
            <button onClick={copy} className="btn btn-ghost btn-sm !px-2.5" aria-label={t('common.copy')}><Copy size={15} /></button>
          </div>
          <button onClick={() => setCreated(null)} className="text-xs self-start hover:underline" style={{ color: 'var(--text-secondary)' }}>{t('config.api.savedIt')}</button>
        </div>
      )}
      {active.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {active.map(l => (
            <li key={l.id} className="flex items-center gap-3 rounded-lg px-3 py-2" style={{ background: 'var(--surface-2)' }}>
              <Share2 size={15} className="shrink-0" style={{ color: 'var(--accent-text)' }} />
              <div className="flex-1 min-w-0">
                <p className="text-sm truncate" style={{ color: 'var(--text-primary)' }}>{l.label || t('config.api.unnamed')} <code className="text-xs" style={{ color: 'var(--text-muted)' }}>{l.prefix}…</code></p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {t('share.until', { date: fmt(l.expires_at) })} · {l.last_used_at ? t('share.lastOpened', { date: fmt(l.last_used_at) }) : t('share.neverOpened')}
                </p>
              </div>
              <button onClick={() => setConfirming(l)} className="btn btn-ghost btn-sm !px-2" aria-label={t('share.revoke')} title={t('share.revoke')}><Trash2 size={14} /></button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={create} className="flex flex-col sm:flex-row gap-2">
        <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} placeholder={t('share.labelPlaceholder')} aria-label={t('share.labelPlaceholder')} className="input flex-1" />
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="input sm:!w-36" aria-label={t('share.validity')}>
          {[7, 30, 90, 365].map(d => <option key={d} value={d}>{t('share.days', { n: d })}</option>)}
        </select>
        <button type="submit" disabled={creating} className="btn btn-secondary">{creating ? <Loader2 size={15} className="animate-spin" /> : <Share2 size={15} />} {t('share.create')}</button>
      </form>
      {error && <ErrorMsg>{error}</ErrorMsg>}
      {confirming && (
        <ConfirmModal title={t('share.revoke')} text={t('share.confirmRevoke')} cta={t('share.revoke')} danger busy={revoking}
          onConfirm={revoke} onClose={() => setConfirming(null)} />
      )}
    </Section>
  );
}

// Sesión 7: las claves de API viven en Desarrolladores (/app/dev/claves).
function ApiKeysSection() {
  const { t } = useLang();
  return (
    <Section title={t('config.api.title')}>
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('config.api.moved')}</p>
      <Link to="/app/dev/claves" className="btn btn-secondary btn-sm self-start"><Code2 size={14} /> {t('config.api.goDev')}</Link>
    </Section>
  );
}

function MyDataSection() {
  const { t } = useLang();
  const { license, logout } = useAuth();
  const toast = useToast();
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const download = async () => {
    setExporting(true);
    const res = await meApi.export();
    setExporting(false);
    if (res.aborted) return; // S24: no ha querido confirmar la contraseña
    // S24: sale por trozos; si se corta a medias no hay archivo, en vez de uno vacío.
    if (!res.ok || !res.data.account) { toast.error(apiErrorMessage(t, res.ok ? { ok: false, status: 0, data: { error: 'network_error' } } : res)); return; }
    saveBlob(new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' }), 'nokfi-mis-datos.json');
  };

  return (
    <Section title={t('config.data.title')}>
      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('config.data.desc')}</p>
      <div className="flex flex-col sm:flex-row gap-2">
        <button onClick={download} disabled={exporting} className="btn btn-secondary">
          {exporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} {t('config.data.download')}
        </button>
        <button onClick={() => setDeleting(true)} className="btn btn-danger"><Trash2 size={15} /> {t('config.data.delete')}</button>
      </div>
      {deleting && <DeleteAccountModal license={license} onClose={() => setDeleting(false)} onDeleted={() => { toast.info(t('config.data.deleted')); logout(); }} />}
    </Section>
  );
}

function DeleteAccountModal({ license, onClose, onDeleted }) {
  const { t } = useLang();
  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const word = t('config.data.confirmWord');
  const subActive = license?.has_subscription && !license?.cancel_at_period_end && license?.billing_model !== 'legacy';

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true); setError(null);
    const res = await meApi.remove(password);
    setLoading(false);
    if (res.ok) onDeleted();
    else if (res.data?.error === 'invalid_credentials') setError(t('config.wrongPassword'));
    else setError(apiErrorMessage(t, res));
  };

  return (
    <Modal title={t('config.data.deleteTitle')} onClose={onClose}
      footer={<>
        <button type="button" onClick={onClose} className="btn btn-secondary">{t('common.cancel')}</button>
        <button type="submit" form="delete-account" disabled={loading || subActive || !password || confirmText.trim().toUpperCase() !== word.toUpperCase()} className="btn btn-danger">
          {loading && <Loader2 size={15} className="animate-spin" />} {t('config.data.deleteForever')}
        </button>
      </>}>
      <form id="delete-account" onSubmit={submit} className="flex flex-col gap-3">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('config.data.deleteWarning')}</p>
        {subActive && <ErrorBox>{t('errors.subscription_active')}</ErrorBox>}
        <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)}
          placeholder={t('config.currentPassword')} aria-label={t('config.currentPassword')} className="input" />
        <label className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          {t('config.data.typeToConfirm').replace('{word}', word)}
          <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} className="input mt-1.5" aria-label={t('config.data.typeToConfirm').replace('{word}', word)} />
        </label>
        {error && <ErrorBox>{error}</ErrorBox>}
      </form>
    </Modal>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 min-h-[32px]">
      <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>{label}</span>
      <div className="text-sm text-right">{children}</div>
    </div>
  );
}

function ErrorMsg({ children }) {
  return (
    <p role="alert" className="anim-msg text-sm rounded-lg px-3 py-2" style={{ background: 'var(--negative-soft)', color: 'var(--negative)' }}>{children}</p>
  );
}

/* ── Revelar la clave de licencia (A1) — requiere re-introducir la contraseña ── */
function RevealKeySection() {
  const { t } = useLang();
  const toast = useToast();
  const [revealed, setRevealed] = useState(null); // clave revelada o null
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const reveal = async (e) => {
    e.preventDefault();
    if (!password || loading) return;
    setLoading(true);
    setError(null);
    const res = await authApi.revealKey(password);
    setLoading(false);
    if (res.ok && res.data.key) {
      setRevealed(res.data.key);
    } else if (res.data.error === 'invalid_credentials') {
      setError(t('config.wrongPassword'));
    } else {
      setError(apiErrorMessage(t, res));
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(revealed);
      toast.success(t('config.keyCopied'));
    } catch { /* clipboard no disponible */ }
  };

  return (
    <Section title={t('config.licenseKeySection')}>
      {revealed ? (
        <div className="flex flex-col gap-2 anim-fade">
          <div className="flex items-center gap-2 rounded-lg pl-3 pr-1.5 py-1.5"
               style={{ background: 'var(--surface-2)', border: '1px solid var(--border-strong)' }}>
            <KeyRound size={14} className="shrink-0" style={{ color: 'var(--text-muted)' }} />
            <code className="flex-1 font-mono text-sm tracking-wide break-all" style={{ color: 'var(--text-primary)' }}>{revealed}</code>
            <button onClick={copy} aria-label={t('common.copy')} className="btn btn-ghost btn-sm !px-2.5"><Copy size={16} /></button>
          </div>
          <button onClick={() => { setRevealed(null); setPassword(''); }}
            className="text-sm self-start hover:underline" style={{ color: 'var(--text-secondary)' }}>
            {t('config.hideKey')}
          </button>
        </div>
      ) : (
        <form onSubmit={reveal} className="flex flex-col gap-2">
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t('config.revealKeyHint')}
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input type="password" autoComplete="current-password" placeholder={t('config.currentPassword')} aria-label={t('config.currentPassword')}
              value={password} aria-invalid={!!error}
              onChange={(e) => setPassword(e.target.value)} className="input flex-1" />
            <button type="submit" disabled={loading || !password} className="btn btn-primary">
              {loading ? <Loader2 size={15} className="animate-spin" /> : <Eye size={15} />}
              {t('config.showKey')}
            </button>
          </div>
          {error && <ErrorMsg>{error}</ErrorMsg>}
        </form>
      )}
    </Section>
  );
}

/* ── Cambiar contraseña (con generador) ── */
function ChangePasswordSection({ onChanged }) {
  const { t } = useLang();
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [invalid, setInvalid] = useState(null); // campo a marcar en rojo

  const submit = async (e) => {
    e.preventDefault();
    setError(null); setInvalid(null);
    if (!current) { setError(t('login.passwordRequired')); setInvalid('current'); return; }
    if (!next) { setError(t('login.passwordRequired')); setInvalid('next'); return; }
    if (next !== confirm) { setError(t('login.passwordMismatch')); setInvalid('confirm'); return; }
    setLoading(true);
    const res = await authApi.changePassword(current, next);
    setLoading(false);
    if (res.ok && res.data.success) {
      setCurrent(''); setNext(''); setConfirm('');
      toast.success(t('config.passwordChanged'));
      onChanged();
    } else if (res.data.error === 'invalid_credentials') {
      setError(t('config.wrongPassword')); setInvalid('current');
    } else if (res.data.error === 'weak_password') {
      setError(res.data.message || t('login.weakPassword')); setInvalid('next');
    } else {
      setError(apiErrorMessage(t, res));
    }
  };

  return (
    <Section title={t('config.changePasswordSection')}>
      <form onSubmit={submit} className="flex flex-col gap-2.5">
        <PwdInput placeholder={t('config.currentPassword')} autoComplete="current-password" value={current} onChange={setCurrent} show={showPwd} toggle={setShowPwd} invalid={invalid === 'current'} />
        <PwdInput placeholder={t('config.newPassword')} autoComplete="new-password" value={next} onChange={setNext} show={showPwd} toggle={setShowPwd} invalid={invalid === 'next'} />
        <PwdInput placeholder={t('login.confirmPassword')} autoComplete="new-password" value={confirm} onChange={setConfirm} show={showPwd} toggle={setShowPwd} invalid={invalid === 'confirm'} />
        <PasswordGenerator onGenerate={(p) => { setNext(p); setConfirm(p); setShowPwd(true); }} label={t('login.generator')} />
        {error && <ErrorMsg>{error}</ErrorMsg>}
        <button type="submit" disabled={loading} className="btn btn-primary">
          {loading && <Loader2 size={15} className="animate-spin" />}
          {t('config.changePasswordBtn')}
        </button>
      </form>
    </Section>
  );
}

function PwdInput({ placeholder, value, onChange, show, toggle, invalid, autoComplete }) {
  const { t } = useLang();
  return (
    <div className="relative">
      <input type={show ? 'text' : 'password'} placeholder={placeholder} aria-label={placeholder} value={value}
        autoComplete={autoComplete} aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value)} className="input !pr-11" />
      <button type="button" onClick={() => toggle(!show)} aria-label={t(show ? 'login.hidePassword' : 'login.showPassword')}
        className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 grid place-items-center rounded-md" style={{ color: 'var(--text-muted)' }}>
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

function Section({ title, aside, children }) {
  return (
    <section className="card p-4 sm:p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3 min-h-[20px]">
        <h2 className="section-title">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Field({ id, label, value, onChange, disabled, placeholder, autoComplete }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-4">
      <label htmlFor={id} className="text-sm shrink-0" style={{ color: 'var(--text-secondary)' }}>{label}</label>
      <input id={id} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}
        placeholder={placeholder} autoComplete={autoComplete}
        className="input sm:!w-72" />
    </div>
  );
}
