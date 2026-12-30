import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Loader2, Check, Mail, Building, ScanLine, FolderDown, Send, Paperclip, Download, Trash2, Info, Zap, AlertTriangle, BellOff, CalendarClock } from 'lucide-react';
import { quarterApi, bankApi } from '../../middleware/api';
import { apiErrorMessage, isConnectivityError } from '../../middleware/errors';
import { useLang } from '../../context/LangContext';
import { financeTexts } from '../../i18n/paginas/finanzas';
import { useToast } from '../../context/ToastContext';
import ErrorState from '../../components/ErrorState';
import Skeleton from '../../components/Skeleton';
import InvoiceImport from '../../components/finance/InvoiceImport';
import ConfirmModal from '../../components/dev/ConfirmModal';
import { INVOICE_LANGS } from '../../components/finance/invoiceUtils';
import { Section, Kpi, Badge, ErrorBox, Notice, Modal, Field } from '../../components/ui';
import { DOC_ACCEPT, DOC_MAX, documentToStore, documentErrorKey } from '../../utils/documentFile';
import { eur, isoDate, quarterLabel } from '../../utils/money';
import { formatDate } from '../../utils/dates';

/**
 * S21 — Finanzas › Trimestre: qué falta para cerrarlo, pedir las facturas a los
 * proveedores y mandar el paquete a la gestoría. Los documentos solo se guardan si el
 * dueño los adjunta o lo elige al leer las facturas.
 */
const PAGE = 25;
const ERR = { email_failed: 'eEmail', email_unavailable: 'eEmailOff', send_rate_limited: 'eLimit', already_done: 'eAlready', too_many_requests_sent: 'eTooMany', too_many_links: 'eLinks', no_advisor: 'eNoAdvisor' };
const errorText = (t, r) => {
  if (r.data?.error === 'invalid_input' && r.data.field === 'email') return t('quarterClose.eAddress');
  if (ERR[r.data?.error]) return t(`quarterClose.${ERR[r.data.error]}`);
  const doc = documentErrorKey(r);
  return doc ? t(doc) : apiErrorMessage(t, r);
};
const mb = (n, lang) => (n / 1048576).toLocaleString(lang, { maximumFractionDigits: 1 });

export default function Quarter() {
  const { t, lang } = useLang(), tx = financeTexts(lang);
  const toast = useToast();
  const { profile } = useOutletContext();
  const [id, setId] = useState(null); // null = el que toca cerrar
  const [data, setData] = useState(null);
  const [failure, setFailure] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null); // qué se está haciendo
  const [asking, setAsking] = useState(null);
  const [invoices, setInvoices] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [removingLoose, setRemovingLoose] = useState(null);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const n = ++seq.current;
    const r = await quarterApi.get(id || undefined);
    if (n !== seq.current) return;
    if (r.ok) { setData(r.data); setFailure(null); } else setFailure(r);
  }, [id]);
  useEffect(() => { load(); }, [load]);

  /** Lanza una acción, recarga y devuelve la respuesta. */
  const run = async (key, fn, okText) => {
    setBusy(key); setError(null);
    const r = await fn();
    if (r.ok) { if (okText) toast.success(okText); await load(); } else setError(errorText(t, r));
    setBusy(null);
    return r;
  };
  const attach = (entry, file) => run(`f${entry.id}`, async () => {
    try {
      const doc = await documentToStore(file);
      return doc.blob.size > DOC_MAX ? { ok: false, data: { error: 'file_too_big' } } : await quarterApi.putFile(entry.id, doc.blob, doc.name);
    } catch { return { ok: false, data: { error: 'file_type' } }; }
  }, t('quarterClose.attached'));

  if (failure) return <ErrorState offline={isConnectivityError(failure)} message={apiErrorMessage(t, failure)} onRetry={load} />;
  if (!data) return <div className="grid gap-3"><Skeleton className="h-24" /><Skeleton className="h-48" /></div>;
  if (invoices) return <InvoiceImport profile={profile} onSaved={() => { setInvoices(false); load(); }} onCancel={() => setInvoices(false)} />;

  const { quarter: q, missing, incomplete, documents, bank, storage } = data;
  const label = quarterLabel(t, q.n, q.year), saved = documents.filter(d => d.file).length;
  const touches = !!bank.from && bank.from <= q.to && bank.to >= q.from; // si el extracto es de otras fechas, no se sabe qué falta
  const ready = bank.covers && !missing.length && !incomplete.length;

  return (
    <div className="flex flex-col gap-4">
      <div className="card p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{t('quarterClose.title', { q: label })}</h2>
            <p className="text-sm mt-1 flex items-start gap-1.5" style={{ color: 'var(--text-secondary)' }}><CalendarClock size={15} className="shrink-0 mt-0.5" /> {t('quarterClose.deadline', { date: isoDate(q.deadline, lang) })}</p>
          </div>
          <select className="input !w-auto self-start sm:self-auto" value={q.id} onChange={(e) => { setError(null); setId(e.target.value); }} aria-label={t('finance.quarter')}>
            {data.options.map(o => <option key={o.id} value={o.id}>{quarterLabel(t, o.n, o.year)}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2 sm:gap-3">
          <Kpi label={t('quarterClose.kpiMissing')} value={touches ? missing.length : '—'} />
          <Kpi label={t('quarterClose.kpiIncomplete')} value={incomplete.length} />
          <Kpi label={t('quarterClose.kpiDocs')} value={`${saved}/${documents.length}`} />
        </div>
      </div>

      {error && <ErrorBox reveal>{error}</ErrorBox>}
      {!bank.covers && (
        <Notice tone="warning" icon={Building}>{touches ? t('quarterClose.bankPartial', { a: isoDate(bank.from, lang), b: isoDate(bank.to, lang) }) : t('quarterClose.bankNone')} <Link className="underline" to="/app/finanzas/banco">{t('auto.fix')}</Link></Notice>
      )}
      {ready && <Notice tone="positive" icon={Check}>{t(data.closed ? 'quarterClose.ready' : 'quarterClose.readySoFar')}</Notice>}

      {missing.length > 0 && (
        <Section title={t('quarterClose.missingTitle', { n: missing.length })} aside={<button type="button" onClick={() => setInvoices(true)} className="btn btn-secondary btn-sm shrink-0"><ScanLine size={14} /> {t('bank.addInvoices')}</button>}>
          <Hint>{t('quarterClose.missingDesc')}</Hint>
          <Rows list={missing} render={(m) => (
            <>
              <div className="flex items-start gap-3 flex-1 min-w-0" style={{ flexBasis: '16rem' }}>
                <div className="flex-1 min-w-0">
                  <p className="text-sm break-words" style={{ color: 'var(--text-primary)' }}>{m.concept || '—'}</p>
                  <p className="text-xs mt-0.5 break-words" style={{ color: 'var(--text-muted)' }}>{isoDate(m.date, lang)}{m.request && <> · {t('quarterClose.asked', { n: m.request.sent_count, email: m.request.email, date: isoDate(m.request.last_sent_at.slice(0, 10), lang) })}{m.request.insist && ` · ${t('quarterClose.insisting')}`}</>}</p>
                </div>
                <span className="text-sm font-semibold tabular whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>{eur(Math.abs(m.amount), lang)}</span>
              </div>
              <div className="flex flex-wrap gap-1">
                <button type="button" disabled={!!busy} onClick={() => setAsking(m)} className="btn btn-secondary btn-sm"><Mail size={14} /> {t(m.request ? 'quarterClose.askAgain' : 'quarterClose.ask')}</button>
                {m.request?.insist && <button type="button" disabled={!!busy} onClick={() => run('stop', () => quarterApi.stop(m.request.id), t('quarterClose.stopped'))} className="btn btn-ghost btn-sm"><BellOff size={14} /> {t('quarterClose.stop')}</button>}
                <button type="button" disabled={!!busy} onClick={() => run('ignore', () => bankApi.setState(m.id, 'ignore'))} className="btn btn-ghost btn-sm">{t('bank.noInvoice')}</button>
              </div>
            </>
          )} />
        </Section>
      )}

      {incomplete.length > 0 && (
        <Section title={t('quarterClose.incompleteTitle', { n: incomplete.length })} aside={<Link to="/app/finanzas/libro" className="btn btn-secondary btn-sm shrink-0">{t('quarterClose.toLedger')}</Link>}>
          <Hint>{t('quarterClose.incompleteDesc')}</Hint>
          <Rows list={incomplete} render={(e) => <><Entry e={e} /><Badge tone="warning">{t(e.lacks.length > 1 ? 'quarterClose.lacksBoth' : e.lacks[0] === 'nif' ? 'quarterClose.lacksNif' : 'quarterClose.lacksNumber')}</Badge></>} />
        </Section>
      )}

      <Advisor key={data.advisor.email} data={data} label={label} busy={busy} run={run} />

      {documents.length > 0 && (
        <details className="card p-4 sm:p-5" open={saved > 0 && saved < documents.length ? true : undefined}>
          <summary className="cursor-pointer text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{t('quarterClose.docsTitle')} <Badge>{saved}/{documents.length}</Badge></summary>
          <div className="mt-3">
            <Hint>{t('quarterClose.docsDesc')}</Hint>
            <Rows list={documents} render={(e) => (
              <>
                <Entry e={e} extra={e.file?.name} />
                {e.file ? (
                  <div className="flex gap-1">
                    <button type="button" disabled={!!busy} onClick={async () => { const r = await quarterApi.getFile(e.id); if (!r.ok) setError(errorText(t, r)); }} className="btn btn-ghost btn-sm" aria-label={`${t('quarterClose.docDownload')}: ${e.file.name}`}><Download size={14} /></button>
                    <button type="button" disabled={!!busy} onClick={() => setRemoving(e)} className="btn btn-ghost btn-sm" aria-label={`${t('quarterClose.docRemove')}: ${e.file.name}`}><Trash2 size={14} /></button>
                  </div>
                ) : <Attach busy={busy === `f${e.id}`} disabled={!!busy} name={e.party_name} onFile={(f) => attach(e, f)} />}
              </>
            )} />
          </div>
        </details>
      )}

      {storage.loose_files?.length > 0 && (
        <details className="card p-4 sm:p-5">
          <summary className="cursor-pointer text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{tx('looseTitle')} <Badge>{storage.loose_files.length}</Badge></summary>
          <div className="mt-2">
            <Rows list={storage.loose_files} render={(f) => (
              <>
                <div className="flex-1 min-w-0" style={{ flexBasis: '14rem' }}>
                  <p className="text-sm break-words" style={{ color: 'var(--text-primary)' }}>{f.name}</p>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{formatDate(f.created_at, lang)}</p>
                </div>
                <button type="button" disabled={!!busy} onClick={() => setRemovingLoose(f)} className="btn btn-ghost btn-sm" aria-label={`${t('quarterClose.docRemove')}: ${f.name}`}><Trash2 size={14} /></button>
              </>
            )} />
          </div>
        </details>
      )}

      <Link to="/app/automatizaciones" className="text-sm inline-flex items-start gap-1.5 underline self-start" style={{ color: 'var(--accent-text)' }}><Zap size={14} className="shrink-0 mt-0.5" /> {t('quarterClose.autoLink')}</Link>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs flex items-start gap-1.5 flex-1 min-w-0" style={{ color: 'var(--text-muted)', flexBasis: '16rem' }}><Info size={13} className="shrink-0 mt-0.5" /> <span>{t('quarterClose.privacy')}{storage.files > 0 && ` ${t('quarterClose.storage', { n: storage.files, used: mb(storage.bytes, lang), max: mb(storage.max, lang) })}`}{storage.loose > 0 && ` ${t('quarterClose.loose', { n: storage.loose })}`}</span></p>
        {storage.files > 0 && <button type="button" onClick={() => setDeleting(true)} className="btn btn-ghost btn-sm"><Trash2 size={14} /> {t('quarterClose.deleteAll')}</button>}
      </div>

      {asking && <AskModal m={asking} onClose={() => setAsking(null)} onSent={(to) => { setAsking(null); toast.success(t('quarterClose.sentTo', { email: to })); load(); }} />}
      {removing && <ConfirmModal title={t('quarterClose.docRemove')} text={t('quarterClose.docRemoveText', { name: removing.file.name })} cta={t('quarterClose.docRemove')} danger busy={!!busy} onClose={() => setRemoving(null)}
        onConfirm={async () => { await run('del', () => quarterApi.deleteFile(removing.id)); setRemoving(null); }} />}
      {removingLoose && <ConfirmModal title={t('quarterClose.docRemove')} text={tx('looseRemoveText', { name: removingLoose.name })} cta={t('quarterClose.docRemove')} danger busy={!!busy} onClose={() => setRemovingLoose(null)}
        onConfirm={async () => { await run('del', () => quarterApi.deleteLoose(removingLoose.id)); setRemovingLoose(null); }} />}
      {deleting && <ConfirmModal title={t('quarterClose.deleteAll')} text={t('quarterClose.deleteText', { n: storage.files })} cta={t('quarterClose.deleteAll')} danger busy={!!busy} onClose={() => setDeleting(false)}
        onConfirm={async () => { await run('del', () => quarterApi.deleteFiles()); setDeleting(false); }} />}
    </div>
  );
}

const Hint = ({ children }) => <p className="text-sm mb-1" style={{ color: 'var(--text-secondary)' }}>{children}</p>;

function Entry({ e, extra }) {
  const { lang } = useLang();
  return (
    <div className="flex items-start gap-3 flex-1 min-w-0" style={{ flexBasis: '14rem' }}>
      <div className="flex-1 min-w-0">
        <p className="text-sm break-words" style={{ color: 'var(--text-primary)' }}>{e.party_name || '—'}</p>
        <p className="text-xs mt-0.5 break-words" style={{ color: 'var(--text-muted)' }}>{[isoDate(e.invoice_date, lang), e.invoice_number, extra].filter(Boolean).join(' · ')}</p>
      </div>
      <span className="text-sm font-semibold tabular whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>{eur(e.total, lang)}</span>
    </div>
  );
}

function Attach({ busy, disabled, name, onFile }) {
  const { t } = useLang();
  const input = useRef(null);
  return (
    <>
      <input ref={input} type="file" accept={DOC_ACCEPT.join(',')} className="hidden" aria-label={`${t('quarterClose.docAttach')}: ${name}`} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} />
      <button type="button" disabled={disabled} onClick={() => input.current?.click()} className="btn btn-secondary btn-sm">{busy ? <Loader2 size={14} className="animate-spin" /> : <Paperclip size={14} />} {t('quarterClose.docAttach')}</button>
    </>
  );
}

/** El paquete: descargarlo o mandarlo a la gestoría. */
function Advisor({ data, label, busy, run }) {
  const { t, lang } = useLang();
  const { quarter: q, advisor, sends, missing, counts } = data;
  const [email, setEmail] = useState(advisor.email);
  const [mailLang, setMailLang] = useState(advisor.lang || 'es');
  const [message, setMessage] = useState('');
  const changed = email.trim().toLowerCase() !== advisor.email || mailLang !== (advisor.lang || 'es');
  const send = async (e) => {
    e.preventDefault();
    const r = await run('send', async () => {
      if (changed) { const s = await quarterApi.setAdvisor(email, mailLang); if (!s.ok) return s; }
      return quarterApi.send(q.id, message);
    }, t('quarterClose.sentTo', { email: email.trim().toLowerCase() }));
    if (r.ok) setMessage('');
  };
  return (
    <Section title={t('quarterClose.packTitle')} aside={<button type="button" disabled={!!busy} onClick={() => run('zip', () => quarterApi.package(q.id))} className="btn btn-secondary btn-sm shrink-0">{busy === 'zip' ? <Loader2 size={14} className="animate-spin" /> : <FolderDown size={14} />} {t('quarterClose.download')}</button>}>
      <Hint>{t('quarterClose.packDesc', { income: counts.income, expenses: counts.expenses })}</Hint>
      <form onSubmit={send} className="flex flex-col gap-3 mt-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label={t('quarterClose.advisorEmail')} htmlFor="qc-email" className="sm:col-span-2"><input id="qc-email" type="email" className="input" maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label={t('quarterClose.mailLang')} htmlFor="qc-lang"><LangSelect id="qc-lang" value={mailLang} onChange={setMailLang} /></Field>
          <Field label={t('quarterClose.message')} htmlFor="qc-message" className="sm:col-span-3"><textarea id="qc-message" className="input !h-auto py-2" rows={2} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} /></Field>
        </div>
        {missing.length > 0 && <p className="text-xs flex items-start gap-1.5" style={{ color: 'var(--text-muted)' }}><AlertTriangle size={13} className="shrink-0 mt-0.5" /> {t('quarterClose.sendMissing', { n: missing.length })}</p>}
        {!data.closed && <p className="text-xs flex items-start gap-1.5" style={{ color: 'var(--text-muted)' }}><Info size={13} className="shrink-0 mt-0.5" /> {t('quarterClose.notClosed', { q: label, date: isoDate(q.to, lang) })}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={!!busy || !email.trim()} className="btn btn-primary">{busy === 'send' ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} {t(sends.length ? 'quarterClose.sendAgain' : 'quarterClose.send')}</button>
          {changed && <button type="button" disabled={!!busy} onClick={() => run('advisor', () => quarterApi.setAdvisor(email, mailLang), t('quarterClose.advisorSaved'))} className="btn btn-ghost">{t('quarterClose.saveOnly')}</button>}
        </div>
      </form>
      {sends.length > 0 && <ul className="mt-3 flex flex-col gap-1 text-xs" style={{ color: 'var(--text-muted)' }}>{sends.slice(0, 3).map(s => <li key={s.id} className="flex items-start gap-1.5 min-w-0"><Check size={13} className="shrink-0 mt-0.5" style={{ color: 'var(--positive)' }} /><span className="min-w-0 break-words">{t('quarterClose.sentLine', { date: isoDate(s.created_at.slice(0, 10), lang), email: s.email })}</span></li>)}</ul>}
    </Section>
  );
}

function LangSelect({ id, value, onChange }) {
  const { t } = useLang();
  return <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>{INVOICE_LANGS.map(l => <option key={l} value={l}>{t(`invoices.langs.${l}`)}</option>)}</select>;
}

/** Pedir la factura al proveedor por email. */
function AskModal({ m, onClose, onSent }) {
  const { t, lang } = useLang();
  const r0 = m.request;
  const [f, setF] = useState({ email: r0?.email || m.guess.email || '', party: r0?.party || m.guess.name || '', lang: 'es', message: '', insist: true });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    const r = await quarterApi.request({ movement_id: m.id, ...f });
    setBusy(false);
    if (r.ok) onSent(r.data.to); else setError(errorText(t, r));
  };
  return (
    <Modal title={t('quarterClose.ask')} onClose={onClose} footer={<>
      <button type="button" onClick={onClose} className="btn btn-secondary">{t('common.cancel')}</button>
      <button type="submit" form="ask-form" disabled={busy || !f.email.trim()} className="btn btn-primary">{busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} {t('quarterClose.askSend')}</button>
    </>}>
      <form id="ask-form" onSubmit={submit} className="flex flex-col gap-3">
        <p className="text-sm break-words" style={{ color: 'var(--text-secondary)' }}>{t('quarterClose.askDesc', { v: eur(Math.abs(m.amount), lang), date: isoDate(m.date, lang) })}</p>
        <Field label={t('quarterClose.askEmail')} htmlFor="ak-email"><input id="ak-email" type="email" required autoFocus className="input" maxLength={200} value={f.email} onChange={(e) => set('email', e.target.value)} /></Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label={t('quarterClose.askName')} htmlFor="ak-name"><input id="ak-name" className="input" maxLength={120} value={f.party} onChange={(e) => set('party', e.target.value)} /></Field>
          <Field label={t('quarterClose.mailLang')} htmlFor="ak-lang"><LangSelect id="ak-lang" value={f.lang} onChange={(v) => set('lang', v)} /></Field>
        </div>
        <Field label={t('quarterClose.message')} htmlFor="ak-message"><textarea id="ak-message" className="input !h-auto py-2" rows={2} maxLength={1000} value={f.message} onChange={(e) => set('message', e.target.value)} /></Field>
        <label className="flex items-start gap-2.5 text-sm cursor-pointer" style={{ color: 'var(--text-primary)' }}><input type="checkbox" className="w-4 h-4 mt-0.5 shrink-0" checked={f.insist} onChange={(e) => set('insist', e.target.checked)} /> <span>{t('quarterClose.insist')}</span></label>
        {error && <ErrorBox>{error}</ErrorBox>}
      </form>
    </Modal>
  );
}

function Rows({ list, render }) {
  const { t } = useLang();
  const [max, setMax] = useState(PAGE);
  return (
    <>
      <ul className="flex flex-col">
        {list.slice(0, max).map((x, i) => <li key={x.id} className="flex flex-wrap items-center gap-2 py-3" style={{ borderTop: i ? '1px solid var(--border)' : 'none' }}>{render(x)}</li>)}
      </ul>
      {list.length > max && <button type="button" onClick={() => setMax(x => x + 100)} className="btn btn-ghost btn-sm">{t('bank.more', { n: list.length - max })}</button>}
    </>
  );
}
