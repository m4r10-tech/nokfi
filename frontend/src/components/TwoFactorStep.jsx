import { useState, useRef } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useLang } from '../context/LangContext';
import { useShake } from '../hooks/useShake';
import { apiErrorMessage, isConnectivityError } from '../middleware/errors';
import { FormMessage } from './AuthShell';

/** Con estos fallos se sigue probando aquí. Con cualquier otro (enlace caducado, contraseña…), a la pantalla de antes. */
const STAYS = ['two_factor_invalid', 'two_factor_used', 'too_many_attempts', 'rate_limited'];
const muted = { color: 'var(--text-secondary)' };

/**
 * S24: el código de la verificación en dos pasos, al iniciar sesión, restablecer la contraseña o recuperar la cuenta.
 * `send(code)` repite la petición de esa pantalla con el código; `onDone(data)` y `onFail(res)` son los suyos de siempre.
 */
export default function TwoFactorStep({ send, onDone, onFail, onBack, heading: Heading = 'h1' }) {
  const { t } = useLang();
  const [recovery, setRecovery] = useState(false); // sin el móvil: con un código de recuperación
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [formRef, shake] = useShake();
  const input = useRef(null);
  const ready = recovery ? code.replace(/[^a-z0-9]/gi, '').length === 12 : code.length === 6;

  const submit = async (e) => {
    e.preventDefault();
    if (loading || !ready) return;
    setLoading(true); setError(null);
    const res = await send(code);
    setLoading(false);
    if (res.ok && res.data.success) { onDone(res.data); return; }
    if (!STAYS.includes(res.data.error) && !isConnectivityError(res)) { onFail(res); return; }
    setError(recovery && res.data.error === 'two_factor_invalid' ? t('login.recoveryInvalid') : apiErrorMessage(t, res));
    if (!recovery && res.data.error !== 'network_error') setCode(''); // el de la app ya habrá cambiado; uno de recuperación se corrige
    shake();
    input.current?.focus();
  };
  const swap = () => { setRecovery((r) => !r); setCode(''); setError(null); };

  return (
    <>
      <Heading className={`${Heading === 'h1' ? 'text-xl' : 'text-base'} font-semibold tracking-tight`} style={{ color: 'var(--text-primary)' }}>{t('login.codeTitle')}</Heading>
      <p className="text-sm mt-1 mb-5" style={muted}>{t(recovery ? 'login.recoveryDesc' : 'login.codeDesc')}</p>
      <form ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-4">
        {/* Sin maxLength: cortaría un código pegado con un espacio en medio («123 456»). */}
        {recovery ? (
          <input key="recovery" ref={input} autoFocus autoComplete="off" autoCapitalize="none" spellCheck={false} aria-label={t('login.recoveryLabel')}
            placeholder="xxxx-xxxx-xxxx" value={code} aria-invalid={!!error || undefined} onChange={(e) => setCode(e.target.value.slice(0, 30))}
            className="input text-center font-mono !text-lg tracking-wider !min-h-[56px]" />
        ) : (
          <input key="app" ref={input} autoFocus inputMode="numeric" autoComplete="one-time-code" aria-label={t('login.codeLabel')}
            placeholder="000000" value={code} aria-invalid={!!error || undefined} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="input text-center font-mono !text-2xl tracking-[0.5em] !min-h-[56px]" />
        )}
        {error && <FormMessage>{error}</FormMessage>}
        <button type="submit" disabled={loading || !ready} className="btn btn-primary w-full">
          {loading && <Loader2 size={16} className="animate-spin" />}
          {t('common.continue')}
        </button>
      </form>
      <div className="mt-4 flex items-center justify-between gap-3 text-sm" style={muted}>
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1 hover:underline"><ArrowLeft size={14} /> {t('login.blockedBack')}</button>
        <button type="button" onClick={swap} className="text-right hover:underline">{t(recovery ? 'login.usePhone' : 'login.noPhone')}</button>
      </div>
      {recovery && (
        <p className="anim-msg text-xs mt-4 pt-4" style={{ ...muted, borderTop: '1px solid var(--border)' }}>
          {t('login.noCodes')} <a href="mailto:soporte@nokfi.app" className="link underline whitespace-nowrap">soporte@nokfi.app</a>
        </p>
      )}
    </>
  );
}
