import { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { Loader2, Check, X } from 'lucide-react';
import { awayApi } from '../middleware/api';
import { apiErrorMessage } from '../middleware/errors';
import { useLang } from '../context/LangContext';
import { useSeo } from '../seo/useSeo';
import AuthShell from '../components/AuthShell';
import { ErrorBox } from '../components/ui';
import { eur, isoDate } from '../utils/money';

/**
 * /app/ausencia#<token> — S22: la persona de confianza acepta decidir por el dueño, o dice que no puede. Sin cuenta.
 * El token va en el # (no llega al servidor web ni a sus registros) y se manda en el cuerpo.
 */
const long = { day: 'numeric', month: 'long' };

export default function Ausencia() {
  const { t, lang } = useLang();
  const { hash } = useLocation();
  const token = hash.slice(1);
  const [v, setV] = useState(null);
  const [state, setState] = useState('loading'); // loading | ready | invalid | failed
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const title = useRef(null);
  useSeo({ title: t('away.meta'), noindex: true });
  const load = useCallback(async () => {
    setState('loading'); setError(null);
    const r = await awayApi.linkView(token);
    if (r.ok) { setV(r.data); setState('ready'); } else if (r.status === 404) setState('invalid'); else { setError(apiErrorMessage(t, r)); setState('failed'); }
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  const answer = async (accept) => {
    setBusy(accept ? 'yes' : 'no'); setError(null);
    const r = await awayApi.linkAnswer(token, accept);
    setBusy(null);
    if (r.ok) { setV(r.data); title.current?.focus(); } else if (r.status === 404) setState('invalid'); else if (r.status === 409) load(); else setError(apiErrorMessage(t, r));
  };

  const h1 = (x) => <h1 ref={title} tabIndex={-1} className="text-lg font-semibold outline-none break-words" style={{ color: 'var(--text-primary)' }}>{x}</h1>;
  const p = (x, muted) => <p className={`${muted ? 'text-xs' : 'text-sm'} mt-2 break-words`} style={{ color: muted ? 'var(--text-muted)' : 'var(--text-secondary)' }}>{x}</p>;
  if (state === 'loading') return <AuthShell><p role="status" className="text-sm flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}><Loader2 size={15} className="animate-spin" /> {t('common.loading')}</p></AuthShell>;
  if (state === 'invalid') return <AuthShell>{h1(t('away.badTitle'))}{p(t('away.badText'))}</AuthShell>;
  if (state === 'failed') return <AuthShell>{h1(t('away.meta'))}<div className="mt-3"><ErrorBox>{error}</ErrorBox></div><button onClick={load} className="btn btn-primary w-full mt-3">{t('common.retry')}</button></AuthShell>;
  const { owner, name } = v, until = isoDate(v.ends_on, lang, long), box = error && <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>;
  const spin = <Loader2 size={15} className="animate-spin" />;
  return (
    <AuthShell>
      <div aria-live="polite">
        {v.state === 'declined' ? <>{h1(t('away.noTitle'))}{p(t('away.noText', { owner }))}</>
          : v.state === 'accepted' ? (
            <>{h1(t('away.okTitle', { name }))}{p(t('away.okText', { d: until }))}{p(t('away.priv'), true)}{box}
              <button disabled={!!busy} onClick={() => answer(false)} className="btn btn-ghost btn-sm w-full mt-4 !h-auto !whitespace-normal">{busy ? spin : null} {t('away.stopIt', { owner })}</button></>
          ) : (
            <>{h1(t('away.askTitle', { owner }))}
              <p className="rounded-xl p-4 my-4 text-sm font-semibold" style={{ background: 'var(--surface-2)', color: 'var(--text-primary)' }}>{v.starts_on === v.ends_on ? until : t('away.dates', { a: isoDate(v.starts_on, lang, long), b: until })}</p>
              {p(t('away.askText', { v: eur(v.cap, lang, { decimals: Number.isInteger(v.cap) ? 0 : 2 }) }))}{p(t('away.priv'), true)}{box}
              <div className="grid grid-cols-2 gap-2 mt-5">
                <button disabled={!!busy} onClick={() => answer(false)} className="btn btn-secondary">{busy === 'no' ? spin : <X size={15} />} {t('away.cant')}</button>
                <button disabled={!!busy} onClick={() => answer(true)} className="btn btn-primary">{busy === 'yes' ? spin : <Check size={15} />} {t('away.accept')}</button>
              </div></>
          )}
      </div>
    </AuthShell>
  );
}
