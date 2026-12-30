import LegalAccept from '../components/LegalAccept';
import { useState, useRef, useEffect, Suspense } from 'react';
import { useNavigate, Link, useLocation, useSearchParams } from 'react-router-dom';
import { KeyRound, Mail, Lock, Eye, EyeOff, Loader2, Laptop } from 'lucide-react';
import { authApi } from '../middleware/api';
import { apiErrorMessage } from '../middleware/errors';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import PasswordGenerator from '../components/PasswordGenerator';
import AuthShell, { FormMessage } from '../components/AuthShell';
import { usePublicPath } from '../components/PublicChrome';
import FormField from '../components/FormField';
import TwoFactorStep from '../components/TwoFactorStep';
import { useShake } from '../hooks/useShake';
import { formatLicenseKey, KEY_REGEX, EMAIL_REGEX } from '../utils/license';
import { usePageMeta } from '../hooks/usePageMeta';
import lazyWithReload from '../utils/lazyWithReload';

const AccountBlocked = lazyWithReload(() => import('./AccountBlocked')); // S24: solo la descarga quien tiene que volver a pagar

/** S20: vuelta tras entrar (solo la pantalla de permiso de OAuth, S23, la del permiso que pide una IA y, S24, la de desistir; nunca otra web). */
const NEXT_RE = /^\/(?:conectar\?req=[A-Za-z0-9_-]{8,200}|app\/permiso\?id=\d{1,15}|app\/desistir)$/;
const nextPath = (next) => (next && NEXT_RE.test(next) ? next : '/app/home');

/**
 * /login — inicio de sesión y activación inicial (primera contraseña).
 * Sesión 3, Tanda L: labels visibles con placeholders de ejemplo, clave con
 * formato automático, error concreto por código del backend, shake sutil del
 * formulario + borde rojo en el campo que falla (y foco en él).
 */
export default function Login() {
  // P9 (S15b): desde /reveal llegan el email y la clave por el estado de la navegación.
  const location = useLocation();
  const [mode, setMode] = useState('login'); // 'login' | 'activate'
  const [email, setEmail] = useState(() => location.state?.email || '');
  const [licenseKey, setLicenseKey] = useState(() => (location.state?.key ? formatLicenseKey(location.state.key) : ''));
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null); // { msg, fields: [], support? }
  const [showResetHint, setShowResetHint] = useState(false);
  const [blocked, setBlocked] = useState(location.state?.blocked || null); // S24: también llega de restablecer la contraseña · S15b (U4): { token, plan, buyer } si la cuenta está bloqueada por impago
  const [askCode, setAskCode] = useState(false); // S24: la contraseña vale y falta el código de los dos pasos
  const [searchParams, setSearchParams] = useSearchParams();
  const [formRef, shake] = useShake();
  const refs = { email: useRef(null), key: useRef(null), password: useRef(null), confirm: useRef(null) };

  const { applySession } = useAuth();
  const { t } = useLang();
  const pub = usePublicPath();
  const navigate = useNavigate();
  usePageMeta(t('meta.loginTitle'));

  // Vuelta de Stripe tras reanudar (o abandonar) el pago de una cuenta bloqueada.
  useEffect(() => {
    const resumed = searchParams.get('resumed') === '1';
    const resumeCancelled = searchParams.get('resume_cancelled') === '1';
    if (!resumed && !resumeCancelled) return;
    setError({ msg: t(resumed ? 'login.blockedResumed' : 'login.blockedResumeCancelled'), fields: [], tone: resumed ? 'positive' : 'accent' });
    searchParams.delete('resumed'); searchParams.delete('resume_cancelled');
    setSearchParams(searchParams, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const fail = (msg, fields = [], extra = {}) => {
    setError({ msg, fields, ...extra });
    shake();
    if (fields[0]) refs[fields[0]]?.current?.focus();
  };
  const invalid = (f) => !!error?.fields?.includes(f);

  const validate = () => {
    if (!EMAIL_REGEX.test(email.trim())) return fail(t('login.invalidEmail'), ['email']), false;
    if (!KEY_REGEX.test(licenseKey.trim())) return fail(t('login.invalidKeyFormat'), ['key']), false;
    if (!password) return fail(t('login.passwordRequired'), ['password']), false;
    if (mode === 'activate' && password !== confirmPassword) return fail(t('login.passwordMismatch'), ['confirm']), false;
    return true;
  };

  const enter = (code) => (mode === 'activate'
    ? authApi.activate(email.trim(), licenseKey, password, deviceName || navigator.platform, code)
    : authApi.login(email.trim(), licenseKey, password, code));
  const finish = (data) => {
    applySession(data.token, data.license);
    navigate(nextPath(searchParams.get('next')));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setShowResetHint(false);
    if (!validate()) return;

    setLoading(true);
    const res = await enter();
    setLoading(false);
    if (res.ok && res.data.success) finish(res.data);
    else if (res.ok && res.data.two_factor_required) setAskCode(true);
    else failed(res);
  };

  const failed = (res) => {
    const { data } = res;
    switch (data.error) {
      case 'not_found':
        fail(t('login.notFound'), ['email', 'key']);
        break;
      case 'invalid_credentials':
        // #19 (sesión 2): si el par email+clave es válido pero la contraseña
        // falla, el enlace directo a restablecerla es justo lo que hace falta.
        fail(t('login.invalidCredentials'), ['password']);
        if (mode === 'login') setShowResetHint(true);
        break;
      case 'not_activated':
        setMode('activate');
        setError({ msg: t('login.notActivated'), fields: [], tone: 'accent' });
        setTimeout(() => refs.confirm.current?.focus(), 50);
        break;
      case 'already_activated':
        setMode('login');
        setError({ msg: t('login.alreadyActivatedMsg'), fields: [], tone: 'accent' });
        break;
      case 'license_inactive':
        fail(t('errors.license_inactive'), [], { support: true });
        break;
      case 'account_blocked':
        setBlocked({ token: data.resume_token, reason: data.reason, plan: data.plan, buyer: data.buyer });
        break;
      case 'invalid_input':
        fail(t('login.checkData'), ['email', 'key']);
        break;
      case 'weak_password':
        fail(data.message || t('login.weakPassword'), ['password']);
        break;
      default:
        fail(apiErrorMessage(t, res));
    }
  };

  const switchMode = () => {
    setMode(m => (m === 'login' ? 'activate' : 'login'));
    setError(null); setShowResetHint(false); setConfirmPassword('');
  };
  const fillBoth = (pwd) => { setPassword(pwd); setConfirmPassword(pwd); setShowPwd(true); };

  const eye = (
    <button type="button" onClick={() => setShowPwd(s => !s)} aria-label={t(showPwd ? 'login.hidePassword' : 'login.showPassword')}
      className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 grid place-items-center rounded-md" style={{ color: 'var(--text-muted)' }}>
      {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
    </button>
  );

  if (blocked) {
    return (
      <AuthShell>
        <Suspense fallback={<Loader2 size={18} className="animate-spin" style={{ color: 'var(--text-muted)' }} />}>
          <AccountBlocked token={blocked.token} reason={blocked.reason} currentPlan={blocked.plan} buyer={blocked.buyer} onBack={() => { setBlocked(null); setPassword(''); }} />
        </Suspense>
      </AuthShell>
    );
  }

  if (askCode) {
    return (
      <AuthShell>
        <TwoFactorStep send={enter} onDone={finish} onBack={() => setAskCode(false)}
          onFail={(res) => { setAskCode(false); setTimeout(() => failed(res), 50); /* con el formulario ya pintado, para el foco */ }} />
      </AuthShell>
    );
  }

  return (
    <AuthShell footer={<>
      <Link to="/recuperar" className="hover:underline" style={{ color: 'var(--text-secondary)' }}>{t('login.forgotKey')} →</Link>
      <Link to={pub('pricing')} className="hover:underline" style={{ color: 'var(--text-secondary)' }}>{t('login.noLicense')} →</Link>
    </>}>
      <h1 className="text-xl font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>
        {mode === 'activate' ? t('login.activateTitle') : t('login.title')}
      </h1>
      <p className="text-sm mt-1 mb-6" style={{ color: 'var(--text-secondary)' }}>
        {mode === 'activate' ? t('login.activateSubtitle') : t('login.subtitle')}
      </p>

      <form ref={formRef} onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <FormField ref={refs.email} id="login-email" label={t('login.email')} icon={Mail} type="email" inputMode="email"
          autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder={t('login.emailPlaceholder')}
          value={email} onChange={(e) => setEmail(e.target.value)} invalid={invalid('email')} />

        <FormField ref={refs.key} id="login-key" label={t('login.licenseKey')} icon={KeyRound} type="text"
          autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={19}
          placeholder="XXXX-XXXX-XXXX-XXXX" inputClassName="font-mono tracking-wider"
          value={licenseKey} onChange={(e) => setLicenseKey(formatLicenseKey(e.target.value))} invalid={invalid('key')} />

        <FormField ref={refs.password} id="login-password" label={mode === 'activate' ? t('login.choosePassword') : t('login.password')}
          hint={mode === 'login' && (
            <Link to="/recuperar" className="text-xs hover:underline" style={{ color: 'var(--text-secondary)' }}>{t('login.forgotShort')}</Link>
          )}
          icon={Lock} type={showPwd ? 'text' : 'password'}
          autoComplete={mode === 'activate' ? 'new-password' : 'current-password'}
          placeholder={mode === 'activate' ? t('login.newPasswordPlaceholder') : t('login.passwordPlaceholder')}
          value={password} onChange={(e) => setPassword(e.target.value)} invalid={invalid('password')} trailing={eye} />

        {mode === 'activate' && (
          <div className="flex flex-col gap-4 anim-msg">
            <FormField ref={refs.confirm} id="login-confirm" label={t('login.confirmPassword')} icon={Lock}
              type={showPwd ? 'text' : 'password'} autoComplete="new-password" placeholder={t('login.confirmPlaceholder')}
              value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} invalid={invalid('confirm')} />
            <PasswordGenerator onGenerate={fillBoth} label={t('login.generator')} />
            <FormField id="login-device" label={t('login.deviceNameOptional')} icon={Laptop} type="text" autoComplete="off"
              placeholder={t('login.devicePlaceholder')} value={deviceName} onChange={(e) => setDeviceName(e.target.value)} />
          </div>
        )}

        {error && (
          <FormMessage tone={error.tone || 'negative'}>
            {error.msg}
            {error.support && (
              <a href="mailto:soporte@nokfi.app?subject=Licencia%20Nokfi" className="block mt-1 font-medium underline">soporte@nokfi.app</a>
            )}
          </FormMessage>
        )}

        {showResetHint && (
          <Link to="/reset-password" className="anim-msg text-sm text-center hover:underline -mt-1" style={{ color: 'var(--accent-text)' }}>
            {t('login.requestReset')} →
          </Link>
        )}

        <button type="submit" disabled={loading} className="btn btn-primary w-full mt-1">
          {loading && <Loader2 size={16} className="animate-spin" />}
          {mode === 'activate' ? t('login.activateBtn') : t('login.loginBtn')}
        </button>
        {mode === 'activate' && <LegalAccept className="text-center" />}
      </form>

      <div className="mt-5 pt-5 text-center text-sm" style={{ borderTop: '1px solid var(--border)' }}>
        <button onClick={switchMode} className="hover:underline" style={{ color: 'var(--text-secondary)' }}>
          {mode === 'login' ? t('login.firstTime') : t('login.alreadyActivated')}
        </button>
      </div>
    </AuthShell>
  );
}
