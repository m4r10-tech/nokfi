import { useState, useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { securityApi, setPasswordPrompt } from '../middleware/api';
import { apiErrorMessage } from '../middleware/errors';
import { useLang } from '../context/LangContext';
import { Modal, ErrorBox } from './ui';

/**
 * S24: «Confirma que eres tú». Sale solo cuando el servidor pide otra vez la contraseña (crear una clave de API o
 * descargar los datos): middleware/api.js lo abre, espera la respuesta y repite la petición. Montado en DashboardLayout.
 */
export default function ConfirmPassword() {
  const [open, setOpen] = useState(false);
  const waiting = useRef(null); // la petición que espera el sí o el no
  useEffect(() => {
    setPasswordPrompt(() => new Promise((resolve) => { waiting.current = resolve; setOpen(true); }));
    return () => { setPasswordPrompt(null); waiting.current?.(false); }; // al salir de la app, que nadie se quede esperando
  }, []);
  const answer = (yes) => { setOpen(false); waiting.current?.(yes); waiting.current = null; };
  return open ? <Ask onAnswer={answer} /> : null;
}

function Ask({ onAnswer }) {
  const { t } = useLang();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (busy || !password) return;
    setBusy(true); setError(null);
    const res = await securityApi.confirm(password);
    setBusy(false);
    if (res.ok) onAnswer(true);
    else setError(res.data.error === 'invalid_credentials' ? t('config.wrongPassword') : apiErrorMessage(t, res));
  };

  return (
    <Modal title={t('config.confirmTitle')} onClose={() => onAnswer(false)} footer={<>
      <button type="button" onClick={() => onAnswer(false)} className="btn btn-secondary">{t('common.cancel')}</button>
      <button type="submit" form="confirm-password" disabled={busy || !password} className="btn btn-primary">
        {busy && <Loader2 size={15} className="animate-spin" />} {t('common.continue')}
      </button>
    </>}>
      <form id="confirm-password" onSubmit={submit} className="flex flex-col gap-3">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('config.confirmText')}</p>
        <input type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)}
          placeholder={t('config.currentPassword')} aria-label={t('config.currentPassword')} aria-invalid={!!error || undefined} className="input" />
        {error && <ErrorBox>{error}</ErrorBox>}
      </form>
    </Modal>
  );
}
