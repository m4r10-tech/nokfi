import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { HandCoins, Mail, Check, Loader2, Copy, BellRing, AtSign, Info, Sparkles, Building } from 'lucide-react';
import { financeApi, ledgerApi } from '../../middleware/api';
import { apiErrorMessage, isConnectivityError } from '../../middleware/errors';
import { useLang } from '../../context/LangContext';
import { financeTexts } from '../../i18n/paginas/finanzas';
import { useToast } from '../../context/ToastContext';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import Skeleton from '../../components/Skeleton';
import { Section, Kpi, Segmented, Modal, Badge, ErrorBox } from '../../components/ui';
import { eur, isoDate } from '../../utils/money';
import { PaidDateModal } from '../../components/finance/EntryForm';

/**
 * V4 — Cobros pendientes y morosos (sesión 4). Facturas emitidas sin cobrar
 * (del libro), días de retraso, días medios de cobro por cliente y un email
 * de reclamación redactado por la IA (tono: amable → firme → formal), listo
 * para copiar o abrir en el correo. El email lo genera el asistente gratuito
 * (no gasta cuota de análisis).
 *
 * Reclamación automática (opcional): con el email del cliente, Nokfi envía
 * recordatorios fijos a los 7, 30 y 60 días del vencimiento (services/collections.js).
 *
 * Sesión 6: los días se cuentan desde el VENCIMIENTO (sin vencimiento, emisión
 * + 30 días). Una factura que aún no ha vencido dice "Vence en N días", en
 * gris y sin botón de Reclamar. Sin facturas, solo el estado vacío.
 */
const LEVEL_TONE = { ok: 'muted', medium: 'warning', high: 'negative', critical: 'negative' };

export default function Receivables() {
  const { t, lang } = useLang(), tx = financeTexts(lang);
  const toast = useToast();
  const { profile, updateProfile } = useOutletContext();
  const [data, setData] = useState(null);
  const [failure, setFailure] = useState(null);
  const [emailFor, setEmailFor] = useState(null);
  const [addressFor, setAddressFor] = useState(null);

  const load = useCallback(async () => {
    setFailure(null);
    const res = await financeApi.receivables();
    if (res.ok) setData(res.data); else setFailure(res);
  }, []);
  useEffect(() => { load(); }, [load]);

  // S15b F5: se pide la fecha de cobro (cuenta para los días medios de cobro).
  const [collecting, setCollecting] = useState(null);
  const [collectBusy, setCollectBusy] = useState(false);
  const [collectError, setCollectError] = useState(null);
  const markCollected = async (p, paidAt) => {
    setCollectBusy(true); setCollectError(null);
    const res = await ledgerApi.update(p.id, { paid: true, paid_at: paidAt });
    setCollectBusy(false);
    if (res.ok) { setCollecting(null); toast.success(t('finance.receivables.collectedToast')); load(); } else setCollectError(apiErrorMessage(t, res));
  };

  if (failure) return <ErrorState offline={isConnectivityError(failure)} message={apiErrorMessage(t, failure)} onRetry={load} />;
  if (!data) return <div className="grid gap-3"><Skeleton className="h-24" /><Skeleton className="h-48" /></div>;

  if (data.pending.length === 0) {
    return <EmptyState icon={HandCoins} title={t('finance.receivables.emptyTitle')} description={t('finance.receivables.emptyDesc')} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
        <Kpi label={t('finance.receivables.pending')} value={eur(data.total, lang)} hint={t('finance.receivables.invoices', { n: data.pending.length })} />
        <Kpi label={t('finance.receivables.overdueTotal')} value={eur(data.overdue_total, lang)} tone={data.overdue_total > 0 ? 'var(--negative)' : undefined}
          hint={data.overdue_60 > 0 ? t('finance.receivables.overdueOver60').replace('{v}', eur(data.overdue_60, lang)) : data.overdue_total > 0 ? undefined : t('finance.receivables.overdueNone')} />
        <Kpi className="col-span-2 lg:col-span-1" label={t('finance.receivables.avgDays')}
          value={data.avg_collection_days == null ? '—' : t('finance.days', { n: data.avg_collection_days })}
          hint={data.avg_collection_days == null ? t('finance.receivables.avgDaysNone') : undefined} />
      </div>

      {data.automation ? (
        <p className="card p-4 text-sm flex items-start gap-2" style={{ color: 'var(--text-secondary)' }}><BellRing size={15} className="shrink-0 mt-0.5" /> <span>{t('auto.receivables')} <Link to="/app/automatizaciones" className="underline">{t('auto.view')}</Link></span></p>
      ) : (
      <label className="card p-4 flex items-start gap-3 cursor-pointer">
        <input type="checkbox" checked={!!profile.autoCollections} onChange={(e) => updateProfile({ autoCollections: e.target.checked })} className="w-4 h-4 mt-0.5" />
        <span className="min-w-0">
          <span className="text-sm font-medium inline-flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}><BellRing size={14} /> {t('finance.receivables.autoTitle')}</span>
          <span className="block text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>{t('finance.receivables.autoHint')} <Link to="/app/automatizaciones" className="underline">{t('auto.receivablesTry')}</Link></span>
        </span>
      </label>
      )}

      <Link to="/app/finanzas/banco" className="text-sm inline-flex items-center gap-1.5 underline self-start" style={{ color: 'var(--accent-text)' }}><Building size={14} className="shrink-0" /> {t('bank.fromReceivables')}</Link>

      <Section title={t('finance.receivables.listTitle')}>
        <ul className="flex flex-col -mx-2">
          {data.pending.map(p => (
            <li key={p.id} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 px-2 py-3" style={{ borderTop: '1px solid var(--border)' }}>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>{p.party_name || p.party_nif || '—'}</p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {p.invoice_number ? `${p.invoice_number} · ` : ''}{isoDate(p.invoice_date, lang)}{p.due_date ? ` → ${isoDate(p.due_date, lang)}` : ''}
                  {p.client_avg_days != null && ` · ${t('finance.receivables.clientAvg').replace('{n}', p.client_avg_days)}`}
                </p>
                {p.last_claim && !p.auto_stage && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{tx('lastClaim', { date: isoDate(p.last_claim, lang) })}</p>}
                {(profile.autoCollections || data.automation) && (p.party_email ? (
                  <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                    {p.party_email} · {p.auto_stage ? `${t('finance.receivables.autoSent', { n: p.auto_stage })}${p.last_claim ? ` · ${isoDate(p.last_claim, lang)}` : ''}` : !p.last_claim && t('finance.receivables.autoNone')}
                  </p>
                ) : (
                  <button onClick={() => setAddressFor(p)} className="text-xs inline-flex items-center gap-1 underline" style={{ color: 'var(--warning)' }}>
                    <AtSign size={12} /> {t('finance.receivables.addEmail')}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Badge tone={LEVEL_TONE[p.level]}>{dueLabel(t, p)}</Badge>
                <span className="text-sm font-semibold tabular" style={{ color: 'var(--text-primary)' }}>{eur(p.total, lang)}</span>
                {p.is_overdue && <button onClick={() => setEmailFor(p)} className="btn btn-secondary btn-sm"><Mail size={14} /> {t('finance.receivables.claim')}</button>}
                <button onClick={() => { setCollectError(null); setCollecting(p); }} className="btn btn-ghost btn-sm"><Check size={14} /> {t('finance.collected')}</button>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      {emailFor && <ClaimEmail item={emailFor} onClose={() => setEmailFor(null)} onSent={() => { setEmailFor(null); toast.success(tx('claimNoted')); load(); }} />}
      {addressFor && <ClientEmail item={addressFor} onClose={() => setAddressFor(null)} onSaved={() => { setAddressFor(null); load(); }} />}
      {collecting && <PaidDateModal entry={{ ...collecting, type: 'income' }} busy={collectBusy} error={collectError} onClose={() => setCollecting(null)} onConfirm={(d) => markCollected(collecting, d)} />}
    </div>
  );
}

function dueLabel(t, p) {
  if (p.is_overdue) return t('finance.receivables.overdueAge', { n: p.days_overdue });
  return p.days_to_due === 0 ? t('finance.receivables.dueToday') : t('finance.receivables.dueIn', { n: p.days_to_due });
}

/** Tono por defecto: amable en el primer aviso; firme tras el 1.er recordatorio automático y formal tras el 2.º. */
function defaultTone(item) {
  const sent = Number(item?.auto_stage) || 0;
  return sent >= 2 ? 'formal' : sent === 1 ? 'firm' : 'friendly';
}

function ClaimEmail({ item, onClose, onSent }) {
  const { t, lang } = useLang(), tx = financeTexts(lang);
  const toast = useToast();
  // S15b T4: el primer aviso es siempre amable; después, el tono sigue a los recordatorios ya enviados.
  const [tone, setTone] = useState(defaultTone(item));
  const [draft, setDraft] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [asking, setAsking] = useState(false); // S24: ha abierto el correo o copiado el texto: ¿lo ha enviado?
  const [noting, setNoting] = useState(false);
  const question = useRef(null);
  useEffect(() => { if (asking) question.current?.scrollIntoView({ block: 'nearest' }); }, [asking]); // en el móvil queda debajo del texto
  const sent = async () => {
    setNoting(true); setError(null);
    const res = await financeApi.claimed(item.id);
    setNoting(false);
    if (res.ok) onSent(); else setError(apiErrorMessage(t, res));
  };

  // S15b D4: al cambiar de tono se cancela la generación anterior (y su espera) y una
  // respuesta vieja no pisa la nueva; cada tono ya redactado (y lo que se haya
  // editado) se guarda y se reutiliza sin volver a gastar IA.
  const drafts = useRef({});
  const current = useRef(null); // { tone, ctrl }
  const generate = async (tn) => {
    current.current?.ctrl.abort();
    if (drafts.current[tn]) { current.current = null; setLoading(false); setError(null); setDraft(drafts.current[tn]); return; }
    const req = { tone: tn, ctrl: new AbortController() };
    current.current = req;
    setLoading(true); setError(null);
    const res = await financeApi.collectionEmail(item.id, tn, lang, req.ctrl.signal);
    if (current.current !== req || res.aborted) return; // otro tono la ha sustituido
    current.current = null;
    setLoading(false);
    if (res.ok) { drafts.current[tn] = res.data; setDraft(res.data); } else setError(apiErrorMessage(t, res));
  };
  // S15b T4: abrir Reclamar no gasta IA; se redacta solo al pulsar el botón, con el tono elegido.
  // Cambiar de tono cancela lo que se estaba redactando (también en el servidor) y enseña
  // el borrador de ese tono si ya existe.
  const pickTone = (tn) => {
    if (tn === tone) return;
    current.current?.ctrl.abort();
    current.current = null;
    setLoading(false); setError(null);
    setTone(tn);
    setDraft(drafts.current[tn] || null);
  };
  useEffect(() => () => current.current?.ctrl.abort(), []); // al cerrar, deja de esperar (y se cancela en el servidor)
  const editDraft = (patch) => setDraft(d => { const n = { ...d, ...patch }; drafts.current[tone] = n; return n; });

  const copy = async () => {
    try { await navigator.clipboard.writeText(`${draft.subject}\n\n${draft.body}`); toast.success(t('common.copied')); setAsking(true); } catch { /* sin portapapeles */ }
  };
  const mailto = draft ? `mailto:${encodeURIComponent(item.party_email || '')}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}` : '#';

  return (
    <Modal title={t('finance.receivables.claimTitle').replace('{name}', item.party_name || '')} onClose={onClose} wide
      footer={draft && <>
        <button onClick={copy} className="btn btn-secondary"><Copy size={15} /> {t('common.copy')}</button>
        <a href={mailto} onClick={() => setAsking(true)} className={`btn ${asking ? 'btn-secondary' : 'btn-primary'}`}><Mail size={15} /> {t('finance.receivables.openMail')}</a>
      </>}>
      <div className="flex flex-col gap-3">
        <Segmented value={tone} onChange={pickTone} size="sm" options={[
          { value: 'friendly', label: t('finance.receivables.toneFriendly') },
          { value: 'firm', label: t('finance.receivables.toneFirm') },
          { value: 'formal', label: t('finance.receivables.toneFormal') }
        ]} />
        {!draft && !loading && (
          <div className="flex flex-col items-start gap-2">
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('finance.receivables.generateHint')}</p>
            <button type="button" onClick={() => generate(tone)} className="btn btn-primary"><Sparkles size={15} /> {t('finance.receivables.generate')}</button>
          </div>
        )}
        {loading && <p className="text-sm flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}><Loader2 size={15} className="animate-spin" /> {t('finance.receivables.writing')}</p>}
        {error && <ErrorBox>{error}</ErrorBox>}
        {draft && !loading && (
          <>
            {draft.provider === 'local' && (
              <p role="note" className="flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-sm" style={{ background: 'var(--surface-2)', color: 'var(--text-secondary)' }}>
                <Info size={16} className="shrink-0 mt-0.5" style={{ color: 'var(--accent-text)' }} />
                <span>{t('finance.receivables.backupAi')}</span>
              </p>
            )}
            <input value={draft.subject} onChange={(e) => editDraft({ subject: e.target.value })} className="input font-medium" aria-label={t('finance.receivables.subject')} />
            <textarea value={draft.body} onChange={(e) => editDraft({ body: e.target.value })} rows={12} className="input resize-y !leading-relaxed" aria-label={t('finance.receivables.body')} />
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('finance.receivables.reviewNote')}</p>
            {asking && (
              <div ref={question} role="status" className="rounded-xl px-3.5 py-3 flex flex-col gap-2" style={{ background: 'var(--accent-soft)' }}>
                <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{tx('claimAsk')}</p>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{tx('claimAskHint')}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={sent} disabled={noting} className="btn btn-primary btn-sm">{noting ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} {tx('claimYes')}</button>
                  <button type="button" onClick={() => setAsking(false)} disabled={noting} className="btn btn-ghost btn-sm">{tx('claimNo')}</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

function ClientEmail({ item, onClose, onSaved }) {
  const { t } = useLang();
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const valid = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email.trim());

  const save = async (ev) => {
    ev.preventDefault();
    if (!valid) return;
    setSaving(true); setError(null);
    const res = await ledgerApi.update(item.id, { party_email: email.trim() });
    setSaving(false);
    if (res.ok) onSaved(); else setError(apiErrorMessage(t, res));
  };

  return (
    <Modal title={t('finance.receivables.addEmailTitle', { name: item.party_name || item.party_nif || '' })} onClose={onClose}
      footer={<>
        <button type="button" onClick={onClose} className="btn btn-secondary">{t('common.cancel')}</button>
        <button type="submit" form="client-email-form" disabled={!valid || saving} className="btn btn-primary">
          {saving && <Loader2 size={15} className="animate-spin" />} {t('common.save')}
        </button>
      </>}>
      <form id="client-email-form" onSubmit={save} className="flex flex-col gap-2">
        <input type="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} className="input" maxLength={160}
          placeholder={t('finance.clientEmailHint')} aria-label={t('finance.clientEmail')} />
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('finance.receivables.addEmailNote')}</p>
        {error && <ErrorBox>{error}</ErrorBox>}
      </form>
    </Modal>
  );
}
