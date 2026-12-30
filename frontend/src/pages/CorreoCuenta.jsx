import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { authApi } from '../middleware/api';
import { apiErrorMessage } from '../middleware/errors';
import { useLang } from '../context/LangContext';
import { useSeo } from '../seo/useSeo';
import AuthShell from '../components/AuthShell';
import { emailTexts } from '../i18n/paginas/correo';
import { ErrorBox } from '../components/ui';

/**
 * /app/correo#<token> — S24: el enlace del email para cambiar el de la cuenta, o el que recibe el de antes para pararlo.
 * Sin sesión. El token va en el # (no llega al servidor web ni a sus registros) y se manda en el cuerpo. Abrir la página no hace
 * nada: hace falta pulsar el botón.
 */
export default function CorreoCuenta() {
  const { t, lang } = useLang();
  const tx = emailTexts(lang);
  const { hash } = useLocation();
  const token = hash.slice(1);
  const [link, setLink] = useState(null); // { action, from, to, changed }
  const [done, setDone] = useState(null); // lo que contesta al pulsar
  const [gone, setGone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  useSeo({ title: tx('meta'), noindex: true });

  const failed = (r) => { if (r.data?.error === 'invalid_or_expired_token') setGone(true); else setError(apiErrorMessage(t, r)); };
  useEffect(() => {
    let alive = true;
    setLink(null); setDone(null); setGone(false); setError(null);
    authApi.viewEmailLink(token).then((r) => { if (alive) { if (r.ok) setLink(r.data); else failed(r); } });
    return () => { alive = false; };
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const use = async () => {
    setBusy(true); setError(null);
    const r = await authApi.useEmailLink(token);
    setBusy(false);
    if (r.ok) setDone(r.data); else failed(r);
  };

  // Enlace normal, no de la app: así, si hay una sesión abierta, vuelve a pedir los datos de la cuenta con el email nuevo.
  const open = <a href="/app/home" className="btn btn-secondary w-full">{tx('open')}</a>;
  if (gone) return <AuthShell><Text title={tx('goneTitle')} text={tx('gone')} />{open}</AuthShell>;
  if (!link) return <AuthShell>{error ? <ErrorBox>{error}</ErrorBox> : <p className="text-sm flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}><Loader2 size={15} className="animate-spin" /> {t('common.loading')}</p>}</AuthShell>;
  const stop = link.action === 'stop', vars = { from: link.from, to: link.to };
  if (done) {
    return (
      <AuthShell>
        <div role="status">
          <CheckCircle2 size={26} className="mb-2" style={{ color: 'var(--positive)' }} />
          <Text title={tx(stop ? 'stoppedTitle' : 'confirmedTitle')} text={tx(stop ? 'stopped' : 'confirmed', vars)} />
        </div>
        {done.reset_token ? <Link to={`/reset-password?token=${encodeURIComponent(done.reset_token)}`} className="btn btn-primary w-full">{tx('newPassword')}</Link> : open}
      </AuthShell>
    );
  }
  return (
    <AuthShell>
      <Text title={tx(stop ? 'stopTitle' : 'confirmTitle')} text={tx(stop ? (link.changed ? 'stopChanged' : 'stopText') : 'confirmText', vars)} />
      {error && <div className="mb-3"><ErrorBox reveal>{error}</ErrorBox></div>}
      <button type="button" onClick={use} disabled={busy} className={`btn ${stop ? 'btn-danger' : 'btn-primary'} w-full`}>
        {busy && <Loader2 size={16} className="animate-spin" />} {tx(stop ? 'stop' : 'confirm')}
      </button>
    </AuthShell>
  );
}

const Text = ({ title, text }) => (
  <>
    <h1 className="text-xl font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>{title}</h1>
    <p className="text-sm mt-2 mb-5 [overflow-wrap:anywhere]" style={{ color: 'var(--text-secondary)' }}>{text}</p>
  </>
);
