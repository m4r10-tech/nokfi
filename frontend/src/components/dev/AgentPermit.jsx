import { useState } from 'react';
import { IdCard } from 'lucide-react';
import { devApi } from '../../middleware/api';
import { apiErrorMessage } from '../../middleware/errors';
import { useLang } from '../../context/LangContext';
import { useToast } from '../../context/ToastContext';
import { shortDateTime } from '../../utils/dates';
import { eur } from '../../utils/money';
import { effectiveLimit } from '../../utils/agentSummary';
import { ErrorBox } from '../ui';
import ConfirmModal from './ConfirmModal';

const muted = { color: 'var(--text-secondary)' };

/** Una cosa que contó: qué pasó y cuántos puntos dio o quitó. */
function eventText(t, e) {
  if (e.kind === 'exam_passed') return t('permit.e_exam_passed', { s: e.score, t: e.total });
  if (e.kind === 'exam_failed') {
    return [t('permit.e_exam_failed', { s: e.score, t: e.total }), e.critical > 0 && t('permit.serious', { n: e.critical }), e.failed_topics.length > 0 && t('permit.failedIn', { x: e.failed_topics.map(x => t(`permit.t_${x}`)).join(', ') })].filter(Boolean).join('. ');
  }
  return [t(`permit.e_${e.kind}`), e.delta > 0 && t('permit.gain', { n: e.delta }), e.delta < 0 && t('permit.lose', { n: -e.delta })].filter(Boolean).join(' · ');
}

/**
 * S22 — carnet de un agente: examen, prácticas y puntos. `agent.permit` es null en las claves de
 * prueba y en las conexiones de solo lectura, que no lo necesitan.
 */
export default function AgentPermit({ agent, rules, onChange }) {
  const { t, lang } = useLang();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const p = agent.permit;
  if (!p) return null;

  const run = async (promise, message) => {
    setBusy(true); setError(null);
    const r = await promise;
    setBusy(false); setConfirm(false);
    if (!r.ok) { setError(apiErrorMessage(t, r)); return; }
    toast.success(message);
    onChange();
  };

  const canGrow = Object.values(agent.profile?.levels || {}).includes(3) && effectiveLimit(agent.profile, rules) !== null;
  const status = !p.enabled ? '' : {
    exam: () => t('permit.s_exam'),
    practice: () => `${p.decisions ? t('permit.s_practice', { h: p.hits, d: p.decisions }) : t('permit.s_practiceNew')} ${t('permit.missing', { n: p.missing })}`,
    licensed: () => `${t('permit.s_licensed', { p: p.points, m: p.max_points })}${canGrow ? ` ${t('permit.alone', { x: eur(p.alone_up_to, lang, { decimals: 0 }) })}` : ''}`,
    suspended: () => t('permit.s_suspended')
  }[p.state]();

  return (
    <div role="group" aria-label={`${t('permit.title')} · ${agent.profile?.name || agent.name || agent.prefix}`} className="mt-3 rounded-xl px-3.5 py-3" style={{ background: 'var(--surface-2)' }}>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <div className="flex-1 min-w-0" style={{ flexBasis: '14rem' }}>
          <p className="flex items-center gap-1.5 font-semibold"><IdCard size={15} className="shrink-0" style={{ color: 'var(--accent-text)' }} /> {t('permit.title')}</p>
          <p aria-live="polite" className={p.enabled ? 'mt-1' : 'sr-only'}>{status}</p>
          {p.enabled && p.state === 'licensed' && !canGrow && <p className="text-xs mt-1" style={muted}>{t('permit.hint')}</p>}
          {!p.enabled && <p className="text-xs mt-1" style={muted}>{t('permit.intro')}</p>}
          <p className="text-xs mt-1" style={muted}>{t('permit.note')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {p.enabled && <button type="button" disabled={busy} className="btn btn-ghost btn-sm" onClick={() => setConfirm(true)}>{t('permit.reset')}</button>}
          <button type="button" disabled={busy} className={`btn btn-sm ${p.enabled ? 'btn-ghost' : 'btn-secondary'}`} onClick={() => run(devApi.setAgentPermit(agent.id, !p.enabled), t(p.enabled ? 'permit.offOk' : 'permit.onOk'))}>{t(p.enabled ? 'permit.off' : 'permit.on')}</button>
        </div>
      </div>
      {error && <div className="mt-2"><ErrorBox reveal>{error}</ErrorBox></div>}
      {p.enabled && p.events.length > 0 && (
        <div className="mt-3 text-xs">
          <p style={muted}>{t('permit.log')}</p>
          <ul>
            {p.events.map(e => (
              <li key={e.id} className="flex flex-wrap gap-x-3 pt-1">
                <span className="flex-1 min-w-0 break-words" style={{ flexBasis: '12rem' }}>{eventText(t, e)}</span>
                <span className="tabular" style={muted}>{shortDateTime(e.created_at, lang)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {confirm && <ConfirmModal danger busy={busy} title={t('permit.resetTitle')} text={t('permit.resetText')} cta={t('permit.reset')} onConfirm={() => run(devApi.resetAgentPermit(agent.id), t('permit.resetOk'))} onClose={() => setConfirm(false)} />}
    </div>
  );
}
