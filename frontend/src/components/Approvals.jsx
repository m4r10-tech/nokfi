import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { approvalsApi } from '../middleware/api';
import { apiErrorMessage } from '../middleware/errors';
import { useLang } from '../context/LangContext';
import { useToast } from '../context/ToastContext';
import { eur, isoDate } from '../utils/money';
import { shortDateTime } from '../utils/dates';
import { summaryLines, toolLabel } from '../utils/agentSummary';
import { Badge, ErrorBox } from './ui';

/** S21 — lo que espera el sí del dueño. Lo usan Inicio, Agentes y la página del enlace del email. */
const REASON = { already_paid: 'rAlreadyPaid', issuer_incomplete: 'rIssuer', ledger_entry_not_found: 'rGone', not_found: 'rGone', original_not_found: 'rGone', email_failed: 'rEmail', email_unavailable: 'rEmail', send_rate_limited: 'rEmail', already_done: 'rDone' };
const reasonOf = (t, e) => t(`approvals.${e?.field === 'issue_date_before_last' ? 'rDate' : REASON[e?.error] || 'rOther'}`);

/** Frase con lo que ha pasado al decidir → { ok, text }. */
export function outcome(t, a) {
  if (a.status === 'rejected') return { ok: true, text: t('approvals.rejected') };
  if (a.executed || a.executed_at) return { ok: true, text: t('approvals.done') };
  if (a.error) return { ok: false, text: t('approvals.failed', { reason: reasonOf(t, a.error) }) };
  return { ok: true, text: t('approvals.approvedOnly') };
}
export const decideError = (t, r) => (r.data?.error === 'agent_disconnected' ? t('approvals.disconnected') : r.status === 404 ? t('approvals.gone') : apiErrorMessage(t, r));

export function ApprovalSummary({ a }) {
  const { t, lang } = useLang();
  const lines = summaryLines(a.summary, { eur: (n) => eur(n, lang), date: (d) => isoDate(d, lang) });
  return <ul className="text-sm flex flex-col gap-0.5" style={{ color: 'var(--text-secondary)' }}>{lines.map((x, i) => <li key={i} className="break-words">{x}</li>)}{!lines.length && <li>{toolLabel(a.tool, t)}</li>}</ul>;
}

export function ApprovalList({ items, onChange }) {
  const { t, lang } = useLang();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const decide = async (a, approve) => {
    setBusy(true); setError(null);
    const r = await approvalsApi.decide(a.kind, a.id, approve);
    setBusy(false);
    if (!r.ok) setError(decideError(t, r));
    else { const o = outcome(t, r.data); if (o.ok) toast.success(o.text); else setError(o.text); }
    if (r.ok || r.status === 404) onChange();
  };
  return (
    <>
      {error && <ErrorBox>{error}</ErrorBox>}
      <ul className="flex flex-col text-sm">
        {items.map((a, i) => (
          <li key={`${a.kind}-${a.id}`} className="flex flex-wrap items-center gap-3 py-3" style={{ borderTop: i ? '1px solid var(--border)' : 'none' }}>
            <div className="flex-1 min-w-0" style={{ flexBasis: '14rem' }}>
              <p style={{ color: 'var(--text-primary)' }}><strong>{a.agent || t('approvals.yourAgent')}</strong> · {toolLabel(a.tool, t)}{!a.livemode && <> <Badge>{t('dev.ag_test')}</Badge></>}</p>
              <ApprovalSummary a={a} />
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{shortDateTime(a.created_at, lang)}</p>
            </div>
            <button disabled={busy} className="btn btn-ghost btn-sm" onClick={() => decide(a, false)}><X size={14} /> {t('dev.ag_reject')}</button>
            <button disabled={busy} className="btn btn-primary btn-sm" onClick={() => decide(a, true)}><Check size={14} /> {t('dev.ag_approve')}</button>
          </li>
        ))}
      </ul>
    </>
  );
}
