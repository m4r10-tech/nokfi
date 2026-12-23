import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Repeat, Pause, Play, Pencil, Trash2, Loader2 } from 'lucide-react';
import { invoicingApi } from '../../middleware/api';
import { apiErrorMessage, isConnectivityError } from '../../middleware/errors';
import { useLang } from '../../context/LangContext';
import { useToast } from '../../context/ToastContext';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import Skeleton from '../../components/Skeleton';
import { Section, Badge, Modal, ErrorBox } from '../../components/ui';
import RepeatForm from '../../components/finance/RepeatForm';
import { eur, isoDate } from '../../utils/money';
import { fillMonth } from '../../utils/recurring';

/** S21 — /app/finanzas/facturas/repetir: facturas que se repiten. */
export default function Recurring() {
  const { t, lang } = useLang();
  const toast = useToast();
  const [list, setList] = useState(null);
  const [failure, setFailure] = useState(null);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const load = useCallback(async () => {
    setFailure(null);
    const r = await invoicingApi.recurring();
    if (r.ok) setList(r.data.recurring); else setFailure(r);
  }, []);
  useEffect(() => { load(); }, [load]);

  const toggle = async (x) => {
    setBusy(true); setError(null);
    const r = await invoicingApi.updateRecurring(x.id, { active: !x.active });
    setBusy(false);
    if (r.ok) { toast.success(t(x.active ? 'recurring.pausedOk' : 'recurring.resumedOk')); load(); } else setError(apiErrorMessage(t, r));
  };
  const remove = async () => {
    setBusy(true); setError(null);
    const r = await invoicingApi.removeRecurring(removing.id);
    setBusy(false); setRemoving(null);
    if (r.ok || r.status === 404) load(); else setError(apiErrorMessage(t, r));
  };
  const finished = (x) => !x.active && x.end_date && x.next_date > x.end_date;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Link to="/app/finanzas/facturas" className="btn btn-ghost btn-sm"><ArrowLeft size={15} /> {t('invoices.back')}</Link>
        <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>{t('recurring.title')}</h2>
      </div>
      {error && <ErrorBox reveal>{error}</ErrorBox>}
      {failure ? <ErrorState offline={isConnectivityError(failure)} message={apiErrorMessage(t, failure)} onRetry={load} />
        : !list ? <div className="card p-4 flex flex-col gap-3" aria-busy="true">{[0, 1].map(i => <Skeleton key={i} className="h-12" />)}</div>
        : !list.length ? (
          <EmptyState icon={Repeat} title={t('recurring.emptyTitle')} description={`${t('recurring.intro')} ${t('recurring.emptyDesc')}`}>
            <Link to="/app/finanzas/facturas" className="btn btn-primary">{t('invoices.back')}</Link>
          </EmptyState>
        ) : (
          <Section>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('recurring.intro')}</p>
            <ul className="flex flex-col">
              {list.map((x, i) => (
                <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3" style={{ borderTop: i ? '1px solid var(--border)' : 'none' }}>
                  <div className="flex-1 min-w-0" style={{ flexBasis: '16rem' }}>
                    <p className="text-sm font-medium break-words" style={{ color: 'var(--text-primary)' }}>{x.customer?.name || t('invoices.noCustomer')}</p>
                    <p className="text-xs break-words" style={{ color: 'var(--text-muted)' }}>{fillMonth(x.body.lines[0]?.description || '', x.next_date, x.body.lang)}</p>
                    <p className="text-xs break-words" style={{ color: 'var(--text-muted)' }}>{[t(`recurring.e${x.every_months}`), x.active && t('recurring.nextOn', { date: isoDate(x.next_date, lang) }), x.last_invoice_number && t('recurring.last', { n: x.last_invoice_number })].filter(Boolean).join(' · ')}</p>
                  </div>
                  <span className="text-sm font-semibold tabular" style={{ color: 'var(--text-primary)' }}>{eur(x.total, lang)}</span>
                  <Badge tone={x.active ? 'positive' : 'muted'}>{t(x.active ? (x.auto ? 'recurring.auto' : 'recurring.ask') : finished(x) ? 'recurring.finished' : 'recurring.paused')}</Badge>
                  <div className="flex gap-1">
                    {!finished(x) && <button disabled={busy} onClick={() => toggle(x)} className="btn btn-ghost btn-sm">{x.active ? <Pause size={14} /> : <Play size={14} />} {t(x.active ? 'recurring.pause' : 'recurring.resume')}</button>}
                    {x.active && <button disabled={busy} onClick={() => setEditing(x)} className="btn btn-ghost btn-sm !px-2" aria-label={t('recurring.editTitle')} title={t('recurring.editTitle')}><Pencil size={14} /></button>}
                    <button disabled={busy} onClick={() => setRemoving(x)} className="btn btn-ghost btn-sm !px-2" aria-label={t('recurring.stop')} title={t('recurring.stop')}><Trash2 size={14} /></button>
                  </div>
                </li>
              ))}
            </ul>
          </Section>
        )}
      {editing && <RepeatForm rec={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
      {removing && (
        <Modal title={t('recurring.stop')} onClose={() => setRemoving(null)} footer={<>
          <button type="button" onClick={() => setRemoving(null)} className="btn btn-ghost">{t('common.cancel')}</button>
          <button type="button" onClick={remove} disabled={busy} className="btn btn-danger">{busy && <Loader2 size={15} className="animate-spin" />} {t('recurring.stop')}</button>
        </>}><p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('recurring.removeText')}</p></Modal>
      )}
    </div>
  );
}
