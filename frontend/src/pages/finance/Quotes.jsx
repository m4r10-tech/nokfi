import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus, FileSignature, FileCheck2, Send, Download, Pencil, Trash2, Loader2, Check, X, Undo2, AlertTriangle } from 'lucide-react';
import { invoicingApi } from '../../middleware/api';
import { apiErrorMessage, isConnectivityError } from '../../middleware/errors';
import { useLang } from '../../context/LangContext';
import { useToast } from '../../context/ToastContext';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import Skeleton from '../../components/Skeleton';
import { Section, Badge, Modal, Field, ErrorBox, Notice } from '../../components/ui';
import { quoteError } from '../../components/finance/invoiceUtils';
import QuoteDeal, { useDeal, isFrozen } from '../../components/finance/QuoteDeal';
import { eur, isoDate, num, todayIso } from '../../utils/money';

const TONE = { open: 'warning', accepted: 'positive', rejected: 'muted', invoiced: 'accent', expired: 'muted' };
const stateOf = (q) => (q.status === 'open' && q.valid_until && q.valid_until < todayIso() ? 'expired' : q.status);

/** S21 — /app/finanzas/facturas/presupuestos. ?open=<id> abre uno. */
export default function Quotes() {
  const { t, lang } = useLang();
  const [params, setParams] = useSearchParams();
  const [list, setList] = useState(null);
  const [failure, setFailure] = useState(null);
  const load = useCallback(async () => {
    setFailure(null);
    const r = await invoicingApi.quotes();
    if (r.ok) setList(r.data.quotes); else setFailure(r);
  }, []);
  useEffect(() => { load(); }, [load]);
  const open = (id) => setParams(id ? { open: String(id) } : {}, { replace: true });
  const current = list?.find(q => String(q.id) === params.get('open'));
  const add = <Link to="/app/finanzas/facturas/nueva?quote=new" className="btn btn-primary btn-sm self-start"><Plus size={14} /> {t('quotes.new')}</Link>;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Link to="/app/finanzas/facturas" className="btn btn-ghost btn-sm"><ArrowLeft size={15} /> {t('invoices.back')}</Link>
        <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>{t('quotes.title')}</h2>
      </div>
      {failure ? <ErrorState offline={isConnectivityError(failure)} message={apiErrorMessage(t, failure)} onRetry={load} />
        : !list ? <div className="card p-4 flex flex-col gap-3" aria-busy="true">{[0, 1, 2].map(i => <Skeleton key={i} className="h-10" />)}</div>
        : !list.length ? <EmptyState icon={FileSignature} title={t('quotes.emptyTitle')} description={t('quotes.intro')}>{add}</EmptyState>
        : (<>
          {add}
          <Section>
            <ul className="flex flex-col -mx-2">
              {list.map((q, i) => (
                <li key={q.id}>
                  <button onClick={() => open(q.id)} className="w-full text-left flex items-center gap-2 sm:gap-3 rounded-lg px-2 py-2.5 hover:bg-[var(--surface-2)]" style={{ borderTop: i ? '1px solid var(--border)' : 'none' }}>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>{q.customer?.name}</p>
                      <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>{q.number} · {isoDate(q.issue_date, lang)}</p>
                    </div>
                    <p className="text-sm font-semibold tabular shrink-0" style={{ color: 'var(--text-primary)' }}>{eur(q.total, lang)}</p>
                    <Badge tone={TONE[stateOf(q)]}>{t(`quotes.${stateOf(q)}`)}</Badge>
                  </button>
                </li>
              ))}
            </ul>
          </Section>
        </>)}
      {current && <Detail key={current.id} q={current} onClose={() => open(null)} onChanged={load} />}
    </div>
  );
}

function Detail({ q, onClose, onChanged }) {
  const { t, lang } = useLang();
  const toast = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState(null); // 'send' | 'invoice' | 'remove' | 'change' | 'accepted' | 'rejected'
  const deal = useDeal(q.id), dealt = deal.data?.deal; // S22: el enlace del cliente
  const live = dealt?.status === 'open', frozen = isFrozen(dealt), over = ['cancelled', 'withdrawn'].includes(dealt?.status);
  const left = dealt?.deposit?.left ?? null; // lo que queda por facturar cuando la señal ya tiene su factura
  const [withLink, setWithLink] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [to, setTo] = useState(q.customer?.email || '');
  const [message, setMessage] = useState('');
  const act = async (fn, done) => {
    setBusy(true); setError(null);
    const r = await fn();
    setBusy(false);
    if (r.ok) done(r); else { setError(quoteError(t, r)); if (r.data?.error === 'quote_invoiced') onChanged(); }
  };
  const go = (s) => { setError(null); setStep(s); };
  const status = (s) => act(() => invoicingApi.setQuoteStatus(q.id, s), () => { setStep(null); deal.reload(); onChanged(); });
  const change = () => navigate(`/app/finanzas/facturas/nueva?quote=${q.id}`);
  const voids = live && <div className="mb-3"><Notice tone="warning" icon={AlertTriangle}>{t('deal.willVoid')}</Notice></div>;
  const spin = (Icon) => (busy ? <Loader2 size={15} className="animate-spin" /> : <Icon size={15} />);
  const back = <button type="button" onClick={() => go(null)} className="btn btn-secondary">{t('common.cancel')}</button>;

  if (step === 'send') return (
    <Modal title={t('quotes.one', { n: q.number })} onClose={() => go(null)} footer={<>{back}<button type="submit" form="qs-form" disabled={busy || !to} className="btn btn-primary">{spin(Send)} {t('invoices.send')}</button></>}>
      <form id="qs-form" className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); act(() => invoicingApi.sendQuote(q.id, { to, message, ...(live && withLink ? { link: true } : {}) }), (r) => { toast.success(t('quarterClose.sentTo', { email: r.data.to })); go(null); onChanged(); }); }}>
        <Field label={t('invoices.sendTo')} htmlFor="qs-to"><input id="qs-to" type="email" value={to} onChange={(e) => setTo(e.target.value)} className="input" required autoFocus /></Field>
        <Field label={t('invoices.sendMessage')} htmlFor="qs-msg"><textarea id="qs-msg" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} rows={4} className="input !h-auto py-2" /></Field>
        {live && <label className="flex items-start gap-2.5 text-sm cursor-pointer" style={{ color: 'var(--text-primary)' }}><input type="checkbox" checked={withLink} onChange={(e) => setWithLink(e.target.checked)} className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--accent)]" /> {t('deal.withLink')}</label>}
        {error && <ErrorBox>{error}</ErrorBox>}
      </form>
    </Modal>
  );
  if (step === 'invoice') return (
    <Modal title={t('quotes.toInvoice')} onClose={() => go(null)} footer={<>{back}<button type="button" disabled={busy} autoFocus className="btn btn-primary"
      onClick={() => act(() => invoicingApi.quoteToInvoice(q.id), (r) => { toast.success(t('invoices.issuedOk', { n: r.data.number })); navigate(`/app/finanzas/facturas?open=${r.data.id}`); })}>{spin(FileCheck2)} {t('invoices.issue')}</button></>}>
      {voids}
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('quotes.toInvoiceText', { v: eur(left ?? q.total, lang), name: q.customer?.name })}</p>
      {left !== null && <p className="text-sm mt-2" style={{ color: 'var(--text-secondary)' }}>{t('deal.depTaken', { v: eur(q.total - left, lang), n: dealt.deposit.invoice_number })}</p>}
      {error && <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>}
    </Modal>
  );
  if (step === 'remove') return (
    <Modal title={t('quotes.remove')} onClose={() => go(null)} footer={<>{back}<button type="button" disabled={busy} className="btn btn-danger"
      onClick={() => act(() => invoicingApi.removeQuote(q.id), () => { toast.success(t('quotes.removedOk')); onClose(); onChanged(); })}>{spin(Trash2)} {t('quotes.remove')}</button></>}>
      {voids}
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('quotes.removeText', { n: q.number })}</p>
      {error && <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>}
    </Modal>
  );

  if (step === 'change' || step === 'accepted' || step === 'rejected') return (
    <Modal title={t('quotes.one', { n: q.number })} onClose={() => go(null)} footer={<>{back}<button type="button" disabled={busy} autoFocus onClick={() => (step === 'change' ? change() : status(step))} className="btn btn-primary">{t('deal.goOn')}</button></>}>
      {voids || <p className="text-sm mb-3" style={{ color: 'var(--text-secondary)' }}>{t('deal.endDeal')}</p>}
      {error && <ErrorBox>{error}</ErrorBox>}
    </Modal>
  );

  const done = q.status === 'invoiced', s = stateOf(q);
  return (
    <Modal title={t('quotes.one', { n: q.number })} onClose={onClose} wide footer={<div className="grid grid-cols-2 gap-2 sm:contents">
      {!done && !frozen && <button onClick={() => go('remove')} className="btn btn-ghost order-5 sm:order-none sm:mr-auto" style={{ color: 'var(--negative)' }}><Trash2 size={15} /> {t('quotes.remove')}</button>}
      {!done && !frozen && <button onClick={() => (live ? go('change') : change())} className="btn btn-secondary order-4 sm:order-none"><Pencil size={15} /> {t('quotes.change')}</button>}
      <button disabled={busy} onClick={() => act(() => invoicingApi.quotePdf(q.id, q.number), () => {})} className="btn btn-secondary order-3 sm:order-none"><Download size={15} /> PDF</button>
      {!done && <button onClick={() => go('send')} className="btn btn-secondary order-2 sm:order-none"><Send size={15} /> {t('invoices.send')}</button>}
      {!done && !over && <button onClick={() => go('invoice')} className="btn btn-primary order-1 col-span-2 sm:order-none"><FileCheck2 size={15} /> {t('quotes.toInvoice')}</button>}
      {done && q.invoice_id && <Link to={`/app/finanzas/facturas?open=${q.invoice_id}`} className="btn btn-primary order-1 col-span-2 sm:order-none">{t('quotes.seeInvoice', { n: q.invoice_number })}</Link>}
    </div>}>
      <div className="flex flex-col gap-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={TONE[s]}>{t(`quotes.${s}`)}</Badge>
          <span style={{ color: 'var(--text-muted)' }}>{[isoDate(q.issue_date, lang), q.valid_until && `${t('quotes.validUntil')} ${isoDate(q.valid_until, lang)}`, q.sent_at ? t('quotes.sentOn', { date: isoDate(q.sent_at.slice(0, 10), lang) }) : t('quotes.notSent')].filter(Boolean).join(' · ')}</span>
        </div>
        {!done && (
          <div className="flex flex-wrap gap-2">
            {q.status === 'open' ? <>
              <button disabled={busy} onClick={() => (live ? go('accepted') : status('accepted'))} className="btn btn-secondary btn-sm"><Check size={14} /> {t('quotes.markAccepted')}</button>
              <button disabled={busy} onClick={() => (live ? go('rejected') : status('rejected'))} className="btn btn-ghost btn-sm"><X size={14} /> {t('quotes.markRejected')}</button>
            </> : dealt?.status === 'accepted' ? <button disabled={busy} onClick={() => go('rejected')} className="btn btn-ghost btn-sm"><X size={14} /> {t('quotes.markRejected')}</button>
              : !over && <button disabled={busy} onClick={() => status('open')} className="btn btn-ghost btn-sm"><Undo2 size={14} /> {t('quotes.reopen')}</button>}
          </div>
        )}
        <div>
          <p className="field-label">{t('finance.client')}</p>
          <p style={{ color: 'var(--text-primary)' }}>{q.customer?.name}</p>
          {q.customer?.tax_id && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('finance.nif')} {q.customer.tax_id}</p>}
        </div>
        <ul className="flex flex-col">
          {q.body.lines.map((l, i) => (
            <li key={i} className="flex gap-3 py-2" style={{ borderTop: '1px solid var(--border)' }}>
              <span className="flex-1 min-w-0 break-words" style={{ color: 'var(--text-primary)' }}>{l.description}{l.discount_pct > 0 && <span className="block text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('offer.discount', { n: num(l.discount_pct, lang) })}</span>}</span>
              <span className="tabular whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>{l.quantity} × {eur(l.unit_price, lang)}</span>
            </li>
          ))}
          <li className="flex justify-between gap-3 py-2 font-semibold" style={{ borderTop: '1px solid var(--border)', color: 'var(--text-primary)' }}><span>{t('finance.total')}</span><span className="tabular">{eur(q.total, lang)}</span></li>
        </ul>
        <QuoteDeal q={q} deal={deal} onChanged={onChanged} onSend={() => go('send')} />
        {q.body.notes && <p className="whitespace-pre-wrap break-words" style={{ color: 'var(--text-secondary)' }}>{q.body.notes}</p>}
        {error && <ErrorBox>{error}</ErrorBox>}
      </div>
    </Modal>
  );
}
