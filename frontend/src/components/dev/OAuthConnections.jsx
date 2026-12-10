import { useState, useEffect, useCallback } from 'react';
import { Plug } from 'lucide-react';
import { oauthApi } from '../../middleware/api';
import { apiErrorMessage } from '../../middleware/errors';
import { useLang } from '../../context/LangContext';
import { useToast } from '../../context/ToastContext';
import { formatDate, shortDateTime } from '../../utils/dates';
import { Section, Badge, ErrorBox } from '../ui';
import Skeleton from '../Skeleton';
import ConfirmModal from './ConfirmModal';

const muted = { color: 'var(--text-secondary)' };
const row = (i) => ({ borderTop: i ? '1px solid var(--border)' : 'none' });

/**
 * S20 (fase 9) — Desarrolladores › Agentes › «Conexiones»: apps conectadas con
 * «Conectar con un clic» (OAuth del MCP). Desconectar corta al momento (tokens
 * fuera y su clave revocada). `onChange` recarga el resto de la pestaña.
 */
export default function OAuthConnections({ areas, onChange }) {
  const { t, lang } = useLang();
  const toast = useToast();
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  const [confirm, setConfirm] = useState(null); // conexión a cortar
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await oauthApi.connections();
    if (!r.ok) { setError(apiErrorMessage(t, r)); setList(l => l || []); return; }
    setError(null);
    setList(r.data.connections || []);
  }, [t]);
  useEffect(() => { load(); }, [load]);

  const disconnect = async () => {
    setBusy(true);
    const r = await oauthApi.disconnect(confirm.id);
    setBusy(false);
    if (!r.ok && r.status !== 404) { setError(apiErrorMessage(t, r)); setConfirm(null); return; }
    setConfirm(null);
    toast.success(t('connect.disconnected'));
    load();
    onChange?.();
  };

  return (
    <Section title={t('connect.connTitle')}>
      <p className="text-sm mb-2" style={muted}>{t('connect.connHint')}</p>
      {error && <div className="mb-2"><ErrorBox>{error}</ErrorBox></div>}
      {!list ? <Skeleton className="h-16" /> : !list.length ? (
        <p className="text-sm flex items-start gap-2" style={muted}><Plug size={15} className="shrink-0 mt-0.5" /> {t('connect.connEmpty')}</p>
      ) : (
        <ul className="flex flex-col text-sm">
          {list.map((c, i) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 py-3" style={row(i)}>
              <div className="flex-1 min-w-0" style={{ flexBasis: '14rem' }}>
                <p className="break-words"><strong>{c.profile?.name || c.client_name || c.redirect_domain}</strong>{' '}
                  <span style={muted}>· {c.redirect_domain}</span>
                  {c.mode === 'test' && <> <Badge>{t('dev.ag_test')}</Badge></>}
                  {!c.scope.includes('nokfi:write') && <> <Badge tone="accent">{t('connect.readOnlyBadge')}</Badge></>}
                </p>
                {c.profile && <p className="text-xs" style={muted}>{areas.map(a => `${t(`dev.ag_a_${a}`)}: ${t(`dev.ag_l${c.profile.levels[a]}`)}`).join(' · ')}</p>}
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {t('connect.connSince', { date: formatDate(c.created_at, lang) })} · {c.last_used_at ? t('connect.connLastUse', { date: shortDateTime(c.last_used_at, lang) }) : t('connect.connNeverUsed')}
                </p>
              </div>
              <button type="button" disabled={busy} className="btn btn-ghost btn-sm" onClick={() => setConfirm(c)}>{t('connect.disconnect')}</button>
            </li>
          ))}
        </ul>
      )}
      {confirm && (
        <ConfirmModal danger busy={busy} title={t('connect.disconnectTitle', { app: confirm.profile?.name || confirm.client_name || confirm.redirect_domain })}
          text={t('connect.disconnectText')} cta={t('connect.disconnect')} onConfirm={disconnect} onClose={() => setConfirm(null)} />
      )}
    </Section>
  );
}
