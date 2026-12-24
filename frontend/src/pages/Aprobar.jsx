import { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { approvalsApi } from '../middleware/api';
import { apiErrorMessage } from '../middleware/errors';
import { useLang } from '../context/LangContext';
import { useSeo } from '../seo/useSeo';
import AuthShell from '../components/AuthShell';
import { ErrorBox } from '../components/ui';
import { ApprovalRequest, outcome, decideError } from '../components/Approvals';
import { isoDate } from '../utils/money';

/**
 * /app/aprobar#<token> — S21: decidir desde el email, sin iniciar sesión.
 * El token va en el # (no llega al servidor web ni a sus registros) y se manda
 * en el cuerpo. Abrir la página no decide nada: hace falta pulsar un botón.
 */
export default function Aprobar() {
  const { t, lang } = useLang();
  const { hash } = useLocation();
  const token = hash.slice(1);
  const [a, setA] = useState(null);
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  useSeo({ title: t('approvals.metaTitle'), noindex: true });

  useEffect(() => {
    let alive = true;
    setA(null); setInvalid(false); setError(null);
    approvalsApi.viewLink(token).then(r => {
      if (!alive) return;
      if (r.ok) setA(r.data); else if (r.status === 404) setInvalid(true); else setError(apiErrorMessage(t, r));
    });
    return () => { alive = false; };
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const decide = async (approve) => {
    setBusy(true); setError(null);
    const r = await approvalsApi.decideLink(token, approve);
    setBusy(false);
    if (r.ok) setA({ ...a, ...r.data }); else setError(decideError(t, r));
  };

  const open = <Link to="/app/home" className="btn btn-secondary w-full">{t('approvals.openApp')}</Link>;
  if (invalid) {
    return (
      <AuthShell>
        <h1 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>{t('approvals.invalidTitle')}</h1>
        <p className="text-sm mt-2 mb-5" style={{ color: 'var(--text-secondary)' }}>{t('approvals.invalidDesc')}</p>
        {open}
      </AuthShell>
    );
  }
  if (!a) return <AuthShell>{error ? <ErrorBox>{error}</ErrorBox> : <p className="text-sm flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}><Loader2 size={15} className="animate-spin" /> {t('common.loading')}</p>}</AuthShell>;
  let o = a.status !== 'pending' ? outcome(t, a) : null;
  // S22: decide la persona de confianza. Ni se le mandan arreglos que no puede hacer, ni entra en Nokfi.
  const { away } = a;
  if (away && o && !o.ok) o = { ok: false, text: a.result?.sent === false ? t('away.apNotSent', { n: a.result.number, owner: away.owner }) : t('away.apFailed', { owner: away.owner }) };
  return (
    <AuthShell>
      <ApprovalRequest a={a} busy={busy} error={error} onDecide={decide} result={o}
        title={away && t('away.apTitle', { owner: away.owner })}
        intro={away && <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>{t('away.apFor', { owner: away.owner, d: isoDate(away.until, lang, { day: 'numeric', month: 'long' }) })}</p>}
        extra={away && a.kind === 'agent' && a.agent && <p className="text-xs break-words" style={{ color: 'var(--text-muted)' }}>{t('away.apBy', { name: a.agent })}</p>}
        after={away ? <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('away.apClose')}</p> : open} />
    </AuthShell>
  );
}
