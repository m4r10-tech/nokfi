import { useState } from 'react';
import { Check, X, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { approvalsApi } from '../middleware/api';
import { apiErrorMessage } from '../middleware/errors';
import { useLang } from '../context/LangContext';
import { useToast } from '../context/ToastContext';
import { eur, isoDate, num } from '../utils/money';
import { shortDateTime } from '../utils/dates';
import { summaryLines, loudLines, toolLabel } from '../utils/agentSummary';
import { Badge, ErrorBox, Notice } from './ui';

/** S21 — lo que espera el sí del dueño. Lo usan Inicio, Agentes y la página del enlace del email. */
const REASON = { already_paid: 'rAlreadyPaid', issuer_incomplete: 'rIssuer', ledger_entry_not_found: 'rGone', not_found: 'rGone', original_not_found: 'rGone', email_failed: 'rEmail', email_unavailable: 'rEmail', send_rate_limited: 'rLimit', already_done: 'rDone', customer_tax_id_required: 'rCustomer', already_sent: 'rDone', customer_not_found: 'rGone', file_not_found: 'rGone', quote_not_found: 'rGone', recurring_not_found: 'rGone', bank_movement_not_found: 'rGone', quote_invoiced: 'rDone', already_asked: 'rDone' };
/* Envíos que pide un agente: si el email falla, la petición ya no está pendiente. */
const AGENT_SENDS = ['send_invoice', 'send_quote', 'send_reminder', 'ask_supplier_invoice'];
const reasonOf = (t, e) => t(`approvals.${e?.field === 'issue_date_before_last' ? 'rDate' : REASON[e?.error] || 'rOther'}`);

/** Frase con lo que ha pasado al decidir → { ok, text }. */
export function outcome(t, a) {
  if (a.kind === 'deal' && ['approved', 'rejected'].includes(a.status)) return { ok: true, text: t(a.status === 'approved' ? 'deal.saidYes' : 'deal.saidNo') };
  if (a.status === 'rejected') return { ok: true, text: t('approvals.rejected') };
  if (a.result?.wait) return { ok: true, text: t('approvals.issuedLater', { n: a.result.number }) }; // S24: hoy no caben más emails
  if (a.result?.sent === false) return { ok: false, text: t('approvals.issuedNotSent', { n: a.result.number }) };
  if (a.executed || a.executed_at) return { ok: true, text: t('approvals.done') };
  // S23: la petición de un agente ya no está pendiente: se envía cuando él la repite.
  if (a.error) return { ok: false, text: t('approvals.failed', { reason: AGENT_SENDS.includes(a.tool) && ['rEmail', 'rLimit'].includes(REASON[a.error.error]) ? t('approvals.rEmailAgent') : reasonOf(t, a.error) }) };
  return { ok: true, text: t('approvals.approvedOnly') };
}
export const decideError = (t, r) => (r.data?.error === 'agent_disconnected' ? t('approvals.disconnected') : r.status === 404 ? t('approvals.gone') : apiErrorMessage(t, r));

/** S23: la factura lleva una cuenta que no es la del dueño. */
export function OtherIban({ iban, className = '' }) {
  const { t } = useLang();
  return iban ? <p className={`flex items-start gap-1.5 text-sm font-medium break-words ${className}`} style={{ color: 'var(--negative)' }}><AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden="true" /> <span className="min-w-0">{t('approvals.otherIban', { iban })}</span></p> : null;
}

export function ApprovalSummary({ a }) {
  const { t, lang } = useLang();
  const s = a.summary;
  // S22: el precio que propone un cliente.
  const lines = a.kind === 'deal' ? [t('deal.offers', { v: eur(s.offered, lang) }), t('deal.yours', { v: eur(s.price, lang), n: s.number }), s.below_min && t('deal.belowMin'), s.message && `«${s.message}»`].filter(Boolean) : summaryLines(a.summary, { t, eur: (n) => eur(n, lang), date: (d) => isoDate(d, lang), num: (n) => num(n, lang) });
  const warn = loudLines(s, t); // S23: que no pase desapercibido
  return <><OtherIban iban={s?.other_iban} className="my-1" /><ul className="text-sm flex flex-col gap-0.5" style={{ color: 'var(--text-secondary)' }}>{lines.map((x, i) => <li key={i} className="break-words whitespace-pre-line" style={warn.includes(x) ? { color: 'var(--warning)', fontWeight: 600 } : undefined}>{x}</li>)}{!lines.length && <li>{toolLabel(a.tool, t)}</li>}</ul></>;
}

/**
 * S23 — la petición entera, con sus dos botones o lo que pasó. La usan el enlace del email (/app/aprobar) y la página del chat (/app/permiso).
 * `result` { ok, text }: ya está decidida (o ya no se puede) y no hay botones. `intro`, `extra` y `after`: lo propio de cada página.
 */
export function ApprovalRequest({ a, title, intro, extra, result, after, busy, error, onDecide }) {
  const { t, lang } = useLang();
  return (
    <>
      <h1 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>{title || t(a.kind === 'deal' ? 'deal.asks' : 'approvals.asks', { name: a.agent || t('approvals.yourAgent') })}</h1>
      {intro}
      <div className="rounded-xl p-4 my-4 flex flex-col gap-1.5" style={{ background: 'var(--surface-2)' }}>
        <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{toolLabel(a.tool, t)}</p>
        {typeof a.amount === 'number' && <p className="text-2xl font-semibold tabular" style={{ color: 'var(--text-primary)' }}>{eur(a.amount, lang)}</p>}
        <ApprovalSummary a={a} />
        {extra}
      </div>
      <div className="flex flex-col gap-3" aria-live="polite">
        {error && <ErrorBox>{error}</ErrorBox>}
        {result ? <><Notice tone={result.ok ? 'positive' : 'warning'} icon={result.ok ? CheckCircle2 : AlertTriangle}>{result.text}</Notice>{after}</> : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <button disabled={busy} onClick={() => onDecide(false)} className="btn btn-secondary"><X size={15} className="shrink-0" /> {t('dev.ag_reject')}</button>
              <button disabled={busy} onClick={() => onDecide(true)} className="btn btn-primary">{busy ? <Loader2 size={15} className="animate-spin shrink-0" /> : <Check size={15} className="shrink-0" />} {t('dev.ag_approve')}</button>
            </div>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(a.kind === 'deal' ? 'deal.yesHint' : 'approvals.homeHint')} {t('approvals.until', { date: isoDate(a.expires_at.slice(0, 10), lang) })}</p>
          </>
        )}
      </div>
    </>
  );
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
    else { const o = outcome(t, r.data); if (o.ok) toast.success(o.text); else if (r.data.executed) toast.error(o.text); else setError(o.text); }
    if (r.ok || r.status === 404) onChange();
  };
  // S21: el día 1 pueden esperar varias facturas que se repiten: se emiten todas de una vez. S24: menos las que van a un email que puso una IA, que se miran una a una.
  const bills = items.filter(a => a.kind === 'automation' && ['auto_issue', 'auto_issue_send'].includes(a.tool) && !a.summary?.unconfirmed_email);
  const issueAll = async () => {
    setBusy(true); setError(null);
    let n = 0, bad = null;
    for (const a of bills) {
      const r = await approvalsApi.decide(a.kind, a.id, true);
      const o = r.ok ? outcome(t, r.data) : { ok: false, text: decideError(t, r) };
      if (r.ok && r.data.executed) n++;
      if (!o.ok) bad ||= `${a.summary.party || ''}: ${o.text}`;
    }
    setBusy(false);
    if (n) toast.success(t('approvals.issuedAll', { n }));
    if (bad) setError(bad);
    onChange();
  };
  return (
    <>
      {error && <ErrorBox>{error}</ErrorBox>}
      {bills.length > 1 && <button disabled={busy} onClick={issueAll} className="btn btn-primary btn-sm self-start mt-3 mb-1"><Check size={14} /> {t('approvals.issueAll', { n: bills.length, v: eur(bills.reduce((s, a) => s + a.amount, 0), lang) })}</button>}
      <ul className="flex flex-col text-sm">
        {items.map((a, i) => (
          <li key={`${a.kind}-${a.id}`} className="flex flex-wrap items-center gap-3 py-3" style={{ borderTop: i ? '1px solid var(--border)' : 'none' }}>
            <div className="flex-1 min-w-0" style={{ flexBasis: '14rem' }}>
              <p style={{ color: 'var(--text-primary)' }}>{a.kind === 'deal' ? <strong>{t('deal.asks', { name: a.agent })}</strong> : <><strong>{a.agent || t('approvals.yourAgent')}</strong> · {toolLabel(a.tool, t)}</>}{!a.livemode && <> <Badge>{t('dev.ag_test')}</Badge></>}</p>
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
