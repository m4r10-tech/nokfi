import { useState } from 'react';
import { Lock, Loader2 } from 'lucide-react';
import { paymentsApi } from '../middleware/api';
import { apiErrorMessage } from '../middleware/errors';
import { useLang } from '../context/LangContext';
import { accessTexts } from '../i18n/paginas/acceso';
import { usePlans } from '../hooks/usePlans';
import { localeOf } from '../utils/dates';
import { FormMessage } from '../components/AuthShell';
import EmbeddedCheckout from '../components/EmbeddedCheckout';

/**
 * S15b (U4) — Cuenta bloqueada por una renovación rechazada, o (S24) plan que se acabó tras cancelarlo.
 *
 * El login devuelve 403 account_blocked con un token que SOLO sirve para pagar
 * un plan nuevo (POST /api/payments/stripe/resume-checkout). Al pagar, el
 * webhook reactiva la misma cuenta (misma clave y mismos datos) y Stripe vuelve
 * a /login?resumed=1. Se pinta dentro del AuthShell de /login.
 */
export default function AccountBlocked({ token, reason, currentPlan, buyer, onBack }) {
  const { t, lang } = useLang(), tx = accessTexts(lang);
  const { plans } = usePlans();
  const ended = reason === 'plan_ended'; // S24: canceló y se le acabó el plan
  const [selected, setSelected] = useState(currentPlan || 'mini');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null); // { msg, tone }

  const money = (eur) => Number(eur).toLocaleString(localeOf(lang), { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(Number(eur)) ? 0 : 2 });

  // S18: se paga aquí mismo, en el panel (EmbeddedCheckout); `busy` = panel abierto.
  const pay = () => { setBusy(true); setError(null); };
  // Cerrar el panel = el aviso de volver de Stripe con resume_cancelled=1, sin recargar
  // y sin perder el token: el plan sigue elegido y se puede volver a pagar.
  const closePay = () => { setBusy(false); setError({ msg: t('login.blockedResumeCancelled'), tone: 'accent' }); };
  const payFailed = (res) => {
    setBusy(false);
    setError({ msg: res.status === 401 ? t('login.blockedExpired') : apiErrorMessage(t, res), tone: 'negative' });
  };
  const plan = plans.find(p => p.id === selected);

  return (
    <div className="flex flex-col gap-4 anim-scale">
      <div className="text-center">
        <div className="mx-auto mb-3 w-fit rounded-full p-3" style={ended ? { background: 'var(--accent-soft)', color: 'var(--accent-text)' } : { background: 'var(--negative-soft)', color: 'var(--negative)' }}><Lock size={26} /></div>
        <h1 className="text-xl font-semibold tracking-tight mb-1" style={{ color: 'var(--text-primary)' }}>{ended ? tx('endedTitle') : t('login.blockedTitle')}</h1>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{ended ? tx('endedBody') : t('login.blockedBody')}</p>
      </div>

      <div>
        <p className="text-sm font-medium mb-2" style={{ color: 'var(--text-primary)' }}>{t('login.blockedPick')}</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" role="radiogroup" aria-label={t('login.blockedPick')}>
          {plans.map(p => {
            const on = selected === p.id;
            return (
              <button key={p.id} type="button" role="radio" aria-checked={on} onClick={() => setSelected(p.id)}
                className="rounded-lg px-3 py-2.5 text-left min-h-[44px]"
                style={{ border: `1px solid ${on ? 'var(--accent)' : 'var(--border)'}`, background: on ? 'var(--accent-soft)' : 'var(--surface-2)' }}>
                <span className="block text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{p.name}</span>
                <span className="block text-xs" style={{ color: 'var(--text-secondary)' }}>{money(p.price)}</span>
              </button>
            );
          })}
        </div>
        <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>{t('login.blockedPayNote')}</p>
        {buyer === 'consumer' && <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>{t('withdraw.startToday')}</p>}
      </div>

      {error && <FormMessage tone={error.tone}>{error.msg}</FormMessage>}

      <button type="button" onClick={pay} disabled={busy || !plans.length} className="btn btn-primary w-full">
        {busy && <Loader2 size={16} className="animate-spin" />} {ended ? tx('endedPay') : t('login.blockedResume')}
      </button>
      <button type="button" onClick={onBack} className="text-sm hover:underline" style={{ color: 'var(--text-secondary)' }}>
        {t('login.blockedBack')}
      </button>
      <EmbeddedCheckout open={busy} detail={plan ? `${plan.name} · ${money(plan.price)}` : undefined}
        createSession={(embedded) => paymentsApi.resumeCheckout(token, selected, lang, embedded)}
        onClose={closePay} onError={payFailed} />
    </div>
  );
}
