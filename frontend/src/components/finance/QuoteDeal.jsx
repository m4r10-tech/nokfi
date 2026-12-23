import { useState, useEffect, useCallback, useRef } from 'react';
import { Link2, Plus, Trash2, Loader2, Copy, Check, Send, AlertTriangle, Building2, CheckCircle2, Clock } from 'lucide-react';
import { invoicingApi } from '../../middleware/api';
import { useLang } from '../../context/LangContext';
import { useToast } from '../../context/ToastContext';
import { eur, isoDate, todayIso } from '../../utils/money';
import { formatDateTime, shortDateTime } from '../../utils/dates';
import { Section, Field, Segmented, ErrorBox, Notice } from '../ui';
import Skeleton from '../Skeleton';
import BillingSettings from './BillingSettings';
import { quoteError } from './invoiceUtils';
import { parseAmount } from '../../utils/parseAmount';

/** S22 — el enlace con el que el cliente ve, negocia y acepta un presupuesto (lado del dueño). */

/** Datos del enlace de un presupuesto. → { data, failure, reload, set } */
export function useDeal(id) {
  const [state, setState] = useState({ data: null, failure: null });
  const reload = useCallback(async () => {
    const r = await invoicingApi.deal(id);
    setState(r.ok ? { data: r.data, failure: null } : { data: null, failure: r });
  }, [id]);
  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload, set: (data) => setState({ data, failure: null }) };
}
/** Aceptado, cancelado o desistido: el presupuesto ya no se toca. */
export const isFrozen = (deal) => ['accepted', 'cancelled', 'withdrawn'].includes(deal?.status);

const STEP = { off: '5', deposit: '50', days: '3' };
const settingsOf = (f) => ({
  customer_type: f.type || undefined,
  deposit: f.dep ? { pct: parseAmount(f.pct), days: parseAmount(f.days) } : null,
  negotiate: f.neg, ...(f.neg ? { min_base: parseAmount(f.min), steps: f.steps.map(s => ({ off: parseAmount(s.off), deposit: parseAmount(s.deposit), days: parseAmount(s.days) })) } : {}),
  ...(f.type === 'consumer' ? { consumer: { kind: f.kind || undefined, by_date: f.by, right: f.right, ...(f.kind === 'product' && f.right === 'yes' ? { return_cost: f.back || undefined } : {}) } } : {})
});

function dealError(t, r) {
  const d = r.data || {};
  if (d.error !== 'invalid_input') return quoteError(t, r);
  const n = (d.index ?? 0) + 1;
  if (d.field === 'steps') return t(`deal.${{ below_min: 'e_below', deposit: 'e_stepDeposit', repeated: 'e_repeated' }[d.reason] || 'e_steps'}`, { n });
  if (d.field === 'consumer.by_date') return t('deal.e_by_date');
  if (d.field?.startsWith('consumer')) return t('deal.e_consumer');
  if (['customer_type', 'deposit', 'min_base', 'date'].includes(d.field)) return t(`deal.e_${d.field}`);
  return quoteError(t, r);
}

const Check1 = ({ id, checked, onChange, children, hint }) => (
  <div>
    <label htmlFor={id} className="flex items-start gap-2.5 text-sm font-medium cursor-pointer py-1" style={{ color: 'var(--text-primary)' }}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-describedby={hint ? `${id}-h` : undefined} className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--accent)]" />{children}
    </label>
    {hint && <p id={`${id}-h`} className="text-xs ml-[26px]" style={{ color: 'var(--text-muted)' }}>{hint}</p>}
  </div>
);

function DealForm({ q, onSaved, onCancel }) {
  const { t, lang } = useLang();
  const [f, setF] = useState({ type: '', dep: false, pct: '30', days: '3', neg: false, min: '', steps: [{ ...STEP }], kind: '', by: '', right: 'yes', back: '' });
  const [view, setView] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [billing, setBilling] = useState(false);
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  const step = (i, k, v) => setF(x => ({ ...x, steps: x.steps.map((s, j) => (j === i ? { ...s, [k]: v } : s)) }));

  // Lo que quedaría con cada cambio lo calcula el servidor: es el mismo total que verá el cliente.
  const key = JSON.stringify([f.dep, f.pct, f.days, f.neg, f.min, f.steps]);
  useEffect(() => {
    const c = new AbortController();
    const id = setTimeout(async () => { const r = await invoicingApi.previewDeal(q.id, settingsOf(f), c.signal); if (r.ok && !c.signal.aborted) setView(r.data); }, 250);
    return () => { clearTimeout(id); c.abort(); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    const r = await invoicingApi.saveDeal(q.id, settingsOf(f));
    setBusy(false);
    if (r.ok) onSaved(r.data); else setError(r);
  };
  const number = (id, value, onChange, label, w = 'w-[4.75rem]') => <input id={id} aria-label={label} type="text" inputMode="decimal" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} className={`input tabular !px-2 text-center ${w}`} />;
  const code = error?.data?.error;
  return (
    <>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <fieldset>
          <legend className="field-label">{t('deal.who')}</legend>
          <Segmented label={t('deal.who')} value={f.type} onChange={(v) => set('type', v)} options={['business', 'consumer'].map(v => ({ value: v, label: t(`deal.${v}`) }))} />
        </fieldset>
        {f.type === 'consumer' && (
          <div className="rounded-xl p-3 flex flex-col gap-3" style={{ background: 'var(--surface-2)' }}>
            <fieldset>
              <legend className="field-label">{t('deal.kind')}</legend>
              <Segmented label={t('deal.kind')} value={f.kind} onChange={(v) => setF(x => ({ ...x, kind: v, right: 'yes' }))} options={['service', 'product'].map(v => ({ value: v, label: t(`deal.${v}`) }))} />
            </fieldset>
            {f.kind && <>
              <Field label={t(f.kind === 'service' ? 'deal.byService' : 'deal.byProduct')} htmlFor="qd-by"><input id="qd-by" type="date" min={todayIso()} value={f.by} onChange={(e) => set('by', e.target.value)} className="input sm:!w-48" /></Field>
              <Field label={t('deal.right')} htmlFor="qd-right" hint={t('deal.rightHint')}>
                <select id="qd-right" value={f.right} onChange={(e) => set('right', e.target.value)} className="input">
                  <option value="yes">{t('deal.rightYes')}</option>
                  {f.kind === 'product' ? <option value="custom">{t('deal.rightCustom')}</option> : <option value="urgent">{t('deal.rightUrgent')}</option>}
                </select>
              </Field>
              {f.kind === 'product' && f.right === 'yes' && (
                <fieldset>
                  <legend className="field-label">{t('deal.returnCost')}</legend>
                  <Segmented label={t('deal.returnCost')} value={f.back} onChange={(v) => set('back', v)} options={['seller', 'buyer'].map(v => ({ value: v, label: t(`deal.${v}`) }))} />
                </fieldset>
              )}
            </>}
          </div>
        )}
        <div className="flex flex-col gap-2">
          <Check1 id="qd-dep" checked={f.dep} onChange={(v) => set('dep', v)}>{t('deal.deposit')}</Check1>
          {f.dep && (
            <div className="grid grid-cols-2 gap-3 sm:max-w-sm items-end">
              <Field label={t('deal.pct')} htmlFor="qd-pct">{number('qd-pct', f.pct, (v) => set('pct', v), undefined, 'w-full')}</Field>
              <Field label={t('deal.days')} htmlFor="qd-days">{number('qd-days', f.days, (v) => set('days', v), undefined, 'w-full')}</Field>
              {view?.normal && <p className="col-span-2 text-xs tabular" style={{ color: 'var(--text-secondary)' }}>{t('deal.result', { v: eur(view.normal.total, lang), d: eur(view.normal.deposit, lang) })}</p>}
            </div>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Check1 id="qd-neg" checked={f.neg} onChange={(v) => set('neg', v)} hint={t('deal.negotiateHint')}>{t('deal.negotiate')}</Check1>
          {f.neg && (
            <div className="flex flex-col gap-3 rounded-xl p-3" style={{ background: 'var(--surface-2)' }}>
              <Field label={t('deal.min')} htmlFor="qd-min" hint={view?.normal ? t('deal.minHint', { v: eur(view.normal.base, lang) }) : undefined}>
                <input id="qd-min" type="text" inputMode="decimal" autoComplete="off" value={f.min} onChange={(e) => set('min', e.target.value)} className="input tabular sm:!w-48" />
              </Field>
              <p className="field-label !mb-0">{t('deal.steps')}</p>
              <ol className="flex flex-col gap-3">
                {f.steps.map((s, i) => {
                  const r = view?.steps[i], n = i + 1;
                  return (
                    <li key={i} className="text-sm" style={{ color: 'var(--text-primary)', borderTop: i ? '1px solid var(--border)' : 'none', paddingTop: i ? 12 : 0 }}>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
                        <span>{t('deal.s1')}</span>{number(`qd-o${i}`, s.off, (v) => step(i, 'off', v), t('deal.aOff', { n }))}
                        <span>{t('deal.s2')}</span>{number(`qd-d${i}`, s.deposit, (v) => step(i, 'deposit', v), t('deal.aDep', { n }))}
                        <span>{t('deal.s3')}</span>{number(`qd-t${i}`, s.days, (v) => step(i, 'days', v), t('deal.aDays', { n }))}
                        <span>{t('deal.s4')}</span>
                        {f.steps.length > 1 && <button type="button" onClick={() => set('steps', f.steps.filter((_, j) => j !== i))} aria-label={t('deal.dropStep', { n })} title={t('deal.dropStep', { n })} className="btn btn-ghost btn-sm !px-2 ml-auto"><Trash2 size={14} /></button>}
                      </div>
                      {r && <p className="text-xs mt-1.5 tabular" style={{ color: r.below_min ? 'var(--negative)' : 'var(--text-secondary)' }}>{t('deal.result', { v: eur(r.total, lang), d: eur(r.deposit, lang) })}{r.below_min && ` ${t('deal.below')}`}</p>}
                    </li>
                  );
                })}
              </ol>
              {f.steps.length < 3 && <button type="button" onClick={() => set('steps', [...f.steps, { off: String((parseAmount(f.steps.at(-1).off) || 0) + 5), deposit: String(Math.min(100, (parseAmount(f.steps.at(-1).deposit) || 0) + 25)), days: f.steps.at(-1).days }])} className="btn btn-secondary btn-sm self-start"><Plus size={14} /> {t('deal.addStep')}</button>}
            </div>
          )}
        </div>
        {error && <ErrorBox reveal>{dealError(t, error)}</ErrorBox>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy} className="btn btn-primary">{busy ? <Loader2 size={15} className="animate-spin" /> : <Link2 size={15} />} {t('deal.create')}</button>
          <button type="button" onClick={onCancel} className="btn btn-secondary">{t('common.cancel')}</button>
          {['iban_required', 'phone_required', 'issuer_incomplete'].includes(code) && <button type="button" onClick={() => setBilling(true)} className="btn btn-secondary"><Building2 size={15} /> {t('deal.fillData')}</button>}
        </div>
      </form>
      {billing && <BillingSettings onClose={() => setBilling(false)} onSaved={() => { setBilling(false); setError(null); }} />}
    </>
  );
}

function eventText(t, lang, { kind, data: d }) {
  const v = eur(d.total ?? d.amount, lang);
  if (kind === 'ask') return d.total ? t('deal.ev_ask', { ask: eur(d.ask, lang), v, d: eur(d.amount, lang) }) : t('deal.ev_max', { ask: eur(d.ask, lang) });
  return t(`deal.ev_${kind}`, { name: d.name, v, n: d.number, d: isoDate(d.date, lang) });
}

/** Un día y un botón: la señal que ha llegado o la entrega. */
function DayForm({ id, label, action, icon: Icon, hint, run }) {
  const { t } = useLang();
  const [date, setDate] = useState(todayIso());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    const r = await run(date);
    if (r.ok) return; // la pantalla ya enseña lo siguiente
    setBusy(false); setError(r);
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-2 mt-2">
      <div className="flex flex-wrap items-end gap-2">
        <Field label={label} htmlFor={id}><input id={id} type="date" max={todayIso()} value={date} onChange={(e) => setDate(e.target.value)} className="input !w-44" required /></Field>
        <button type="submit" disabled={busy} className="btn btn-primary">{busy ? <Loader2 size={15} className="animate-spin" /> : <Icon size={15} />} {action}</button>
      </div>
      {hint && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{hint}</p>}
      {error && <ErrorBox reveal>{dealError(t, error)}</ErrorBox>}
    </form>
  );
}

function Accepted({ q, deal, onData, onChanged }) {
  const { t, lang } = useLang();
  const toast = useToast();
  const { accepted: a, deposit: d, withdrawal: w } = deal, c = deal.settings.consumer, day = (s) => isoDate(s, lang);
  const consumerText = !w ? null : c.kind === 'service' ? (w.open ? t(a.start_early ? 'deal.startNow' : 'deal.waitFrom', { d: day(a.start_early ? w.until : w.start_from) }) : null)
    : w.until ? t('deal.untilDate', { a: day(deal.delivered_on), d: day(w.until) }) : t('deal.untilDelivery');
  const money = async (date) => {
    const r = await invoicingApi.dealDeposit(q.id, date);
    if (r.ok) { toast.success(t('deal.depDone', { n: r.data.invoice.number })); onData(r.data); onChanged(); }
    return r;
  };
  const arrived = async (date) => { const r = await invoicingApi.dealDelivered(q.id, date); if (r.ok) onData(r.data); return r; };
  return (
    <div className="flex flex-col gap-3">
      <Notice tone="positive" icon={CheckCircle2}>{t('deal.acceptedBy', { name: a.name, email: a.email, at: formatDateTime(a.at, lang), v: eur(a.total, lang) })} {t('deal.frozen')}</Notice>
      {consumerText && <Notice tone={w.open && c.kind === 'service' && !a.start_early ? 'warning' : 'info'} icon={Clock}>{consumerText}</Notice>}
      {c?.kind === 'product' && w && !w.until && <DayForm id="qd-deliv" label={t('deal.delivery')} action={t('common.save')} icon={Check} run={arrived} />}
      {d?.state === 'paid' && <p>{t('deal.depPaid', { d: day(d.paid_on), v: eur(d.amount, lang) })}</p>}
      {d?.state === 'pending' && (
        <div>
          {d.cancelled_number && <p style={{ color: 'var(--text-secondary)' }}>{t('deal.depVoid', { n: d.cancelled_number })}</p>}
          <p className="font-medium" style={{ color: 'var(--text-primary)' }}>{t('deal.depPending', { v: eur(d.amount, lang), d: day(d.due) })}</p>
          <DayForm id="qd-arrived" label={t('deal.depDate')} action={t('deal.depArrived')} icon={Check} hint={t('deal.depHint')} run={money} />
        </div>
      )}
    </div>
  );
}

export default function QuoteDeal({ q, deal: state, onChanged, onSend }) {
  const { t, lang } = useLang();
  const toast = useToast();
  const [form, setForm] = useState(false);
  const [sure, setSure] = useState(false);
  const [url, setUrl] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const box = useRef(null);
  const { data, failure, reload, set } = state, deal = data?.deal;
  if (failure) return <Section title={t('deal.title')}><ErrorBox>{quoteError(t, failure)}</ErrorBox><button onClick={reload} className="btn btn-secondary btn-sm mt-2">{t('common.retry')}</button></Section>;
  if (!data) return <Skeleton className="h-16" />;

  const live = deal?.status === 'open', free = q.status === 'open' && !(q.valid_until && q.valid_until < todayIso()) && !live && !isFrozen(deal);
  if (!deal && !free) return null;
  const write = async (value) => { try { await navigator.clipboard.writeText(value); toast.success(t('common.copied')); } catch { box.current?.select(); } };
  // Cada vez es un enlace nuevo: Nokfi no guarda los enlaces, solo su huella. Los de antes siguen valiendo.
  const link = async () => {
    if (url) return write(url);
    setBusy(true); setError(null);
    const r = await invoicingApi.dealLink(q.id);
    setBusy(false);
    if (!r.ok) return setError(quoteError(t, r));
    setUrl(r.data.url);
    return write(r.data.url);
  };
  const cancel = async () => {
    setBusy(true); setError(null);
    const r = await invoicingApi.cancelDeal(q.id);
    setBusy(false);
    if (r.ok) { toast.success(t('deal.cancelled')); setSure(false); setUrl(null); set(r.data); } else setError(quoteError(t, r));
  };
  const w = deal?.withdrawn;
  return (
    <section aria-labelledby="qd-title" className="rounded-xl p-3 sm:p-4 flex flex-col gap-3" style={{ border: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
      <h3 id="qd-title" className="section-title flex items-center gap-2"><Link2 size={15} style={{ color: 'var(--accent-text)' }} /> {t('deal.title')}</h3>
      {form ? <DealForm q={q} onCancel={() => setForm(false)} onSaved={(d) => { set(d); setForm(false); setUrl(null); }} /> : <>
        {!deal && <p>{t('deal.intro')}</p>}
        {deal?.status === 'accepted' && <Accepted q={q} deal={deal} onData={set} onChanged={onChanged} />}
        {deal && deal.status !== 'accepted' && !w && <p>{t(`deal.st_${deal.status}`, { d: isoDate(deal.valid_until, lang) })}</p>}
        {w && <Notice tone="warning" icon={AlertTriangle}>{t('deal.withdrew', { name: w.name, at: formatDateTime(w.at, lang), d: isoDate(w.refund_by, lang) })}{w.can_charge && ` ${t('deal.withdrewPart')}`}</Notice>}
        {deal?.unsent.map((m, i) => <Notice key={i} tone="warning" icon={AlertTriangle}>{t('deal.unsent', { email: m.to })}</Notice>)}
        {live && !sure && (
          <div className="flex flex-wrap gap-2">
            <button disabled={busy} onClick={link} className="btn btn-primary btn-sm">{busy ? <Loader2 size={14} className="animate-spin" /> : <Copy size={14} />} {t('deal.copy')}</button>
            <button onClick={onSend} className="btn btn-secondary btn-sm"><Send size={14} /> {t('deal.email')}</button>
            <button onClick={() => { setError(null); setSure(true); }} className="btn btn-ghost btn-sm">{t('deal.cancel')}</button>
          </div>
        )}
        {live && url && !sure && <Field label={t('deal.url')} htmlFor="qd-url" hint={t('deal.urlHint')}><input id="qd-url" ref={box} readOnly value={url} onFocus={(e) => e.target.select()} className="input" /></Field>}
        {sure && (
          <div className="flex flex-col gap-2">
            <p>{t('deal.cancelText')}</p>
            <div className="flex flex-wrap gap-2">
              <button disabled={busy} autoFocus onClick={cancel} className="btn btn-danger btn-sm">{t('deal.cancel')}</button>
              <button onClick={() => setSure(false)} className="btn btn-secondary btn-sm">{t('common.cancel')}</button>
            </div>
          </div>
        )}
        {error && <ErrorBox>{error}</ErrorBox>}
        {deal && (deal.events.length > 0 ? (
          <div>
            <p className="field-label">{t('deal.history')}</p>
            <ol className="flex flex-col gap-1.5">
              {deal.events.map((e, i) => (
                <li key={i} className="flex flex-col sm:flex-row sm:gap-3">
                  <span className="text-xs tabular sm:w-32 sm:shrink-0 sm:mt-0.5" style={{ color: 'var(--text-muted)' }}>{shortDateTime(e.at, lang)}</span>
                  <span className="min-w-0 break-words" style={{ color: 'var(--text-primary)' }}>{eventText(t, lang, e)}</span>
                </li>
              ))}
            </ol>
          </div>
        ) : live && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('deal.noEvents')}</p>)}
        {free && <button onClick={() => setForm(true)} className="btn btn-secondary btn-sm self-start"><Link2 size={14} /> {t(deal ? 'deal.again' : 'deal.start')}</button>}
      </>}
    </section>
  );
}
