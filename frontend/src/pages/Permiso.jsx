import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { approvalsApi } from '../middleware/api';
import { apiErrorMessage } from '../middleware/errors';
import { useLang } from '../context/LangContext';
import { useAuth } from '../context/AuthContext';
import { useSeo } from '../seo/useSeo';
import AuthShell from '../components/AuthShell';
import { Badge, ErrorBox } from '../components/ui';
import { ApprovalRequest, outcome, decideError } from '../components/Approvals';

const ID_RE = /^\d{1,15}$/;
/** ¿Dentro de un marco? Entonces no se ofrece ningún botón (como en /conectar). */
const framed = () => { try { return window.self !== window.top; } catch { return true; } };

/**
 * /app/permiso?id=<n> — S23: lo que pide una IA, abierto desde el chat. La misma pantalla que /app/aprobar, pero con la
 * sesión del dueño: la dirección la ve la IA y por sí sola no abre nada. Sin sesión, pide entrar y vuelve aquí.
 */
export default function Permiso() {
  const { t } = useLang();
  const { status, license } = useAuth();
  const [params] = useSearchParams();
  const id = params.get('id') || '', valid = ID_RE.test(id);
  const [a, setA] = useState(null);
  const [nothing, setNothing] = useState(false);
  const [now, setNow] = useState(false); // se acaba de decidir aquí
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [isFramed] = useState(framed);
  useSeo({ title: t('approvals.metaTitle'), noindex: true });

  const load = useCallback(async () => {
    const r = await approvalsApi.view(id);
    if (r.ok) { setA(r.data); setError(null); } else if (r.status === 404) setNothing(true); else setError(apiErrorMessage(t, r));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const ready = valid && !isFramed && status === 'authenticated';
  useEffect(() => { setA(null); setNothing(false); setNow(false); setError(null); if (ready) load(); }, [ready, load, license?.email]);

  const decide = async (approve) => {
    setBusy(true); setError(null);
    const r = await approvalsApi.decide('agent', id, approve);
    if (r.ok) { setA({ ...a, ...r.data }); setNow(true); }
    else if (r.status === 404) await load(); // decidido en otro sitio, o caducado, mientras se miraba
    else setError(decideError(t, r));
    setBusy(false);
  };

  const login = `/login?next=${encodeURIComponent(`/app/permiso?id=${id}`)}`;
  const message = (title, text, action) => (
    <AuthShell>
      <h1 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>{title}</h1>
      <p className="text-sm mt-2 mb-5 break-words" style={{ color: 'var(--text-secondary)' }}>{text}</p>
      {action}
    </AuthShell>
  );
  if (isFramed) return message(t('connect.framedTitle'), t('approvals.framedDesc'), <a href={window.location.href} target="_top" rel="noopener" className="btn btn-primary w-full">{t('connect.openTab')}</a>);
  if (status !== 'authenticated' && status !== 'checking') return message(t('approvals.loginTitle'), t('approvals.loginDesc'), <Link to={valid ? login : '/login'} className="btn btn-primary w-full">{t('connect.loginBtn')}</Link>);
  if (status === 'authenticated' && (nothing || !valid)) return message(t('approvals.nothing'), t('approvals.nothingDesc', { email: license?.email || '' }), <Link to={valid ? login : '/login'} className="btn btn-secondary w-full">{t('approvals.otherAccount')}</Link>);
  if (!a) {
    return (
      <AuthShell>
        {error ? <div className="flex flex-col gap-3"><ErrorBox>{error}</ErrorBox><button type="button" className="btn btn-secondary" onClick={() => { setError(null); load(); }}>{t('common.retry')}</button></div>
          : <p className="text-sm flex items-center gap-2" role="status" style={{ color: 'var(--text-secondary)' }}><Loader2 size={15} className="animate-spin" /> {t('common.loading')}</p>}
      </AuthShell>
    );
  }
  let o = a.expired ? { ok: false, text: t('approvals.expired') } : a.status !== 'pending' ? outcome(t, a) : null;
  if (now && a.status === 'rejected') o = { ok: true, text: t('approvals.chatNo') };
  else if (now && o.ok && a.executed) o = { ok: true, text: t('approvals.chatDone') };
  return (
    <AuthShell>
      <ApprovalRequest a={a} busy={busy} error={error} onDecide={decide} result={o} extra={!a.livemode && <p><Badge>{t('dev.ag_test')}</Badge></p>}
        after={!now && <Link to="/app/home" className="btn btn-secondary w-full">{t('approvals.openApp')}</Link>} />
    </AuthShell>
  );
}
