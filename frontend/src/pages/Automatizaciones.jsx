import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { HandCoins, Send, TrendingDown, CalendarClock, Loader2, AlertTriangle, Play, Power, SlidersHorizontal, FileSearch, FolderCheck } from 'lucide-react';
import { automationsApi, devApi } from '../middleware/api';
import { apiErrorMessage, isConnectivityError } from '../middleware/errors';
import { useLang } from '../context/LangContext';
import { useToast } from '../context/ToastContext';
import PageHeader from '../components/PageHeader';
import ErrorState from '../components/ErrorState';
import Skeleton from '../components/Skeleton';
import AwayCard from '../components/AwayCard';
import { Section, Segmented, Field, Badge, ErrorBox, Notice } from '../components/ui';
import { eur, isoDate, quarterLabel } from '../utils/money';
import { formatDate } from '../utils/dates';
import { parseAmount } from '../middleware/fileReaders';
import { toolLabel } from '../utils/agentSummary';
import { issueText, ISSUE_LINK } from '../utils/automations';

/**
 * S21 — /app/automatizaciones: recetas ya hechas con interruptor. Antes de encender una se ve el
 * ensayo (qué habría hecho el último mes con los datos de la cuenta) y se elige si pregunta siempre
 * o lo hace sola hasta un importe.
 */
const ICON = { collect: HandCoins, send_invoice: Send, cash_alert: TrendingDown, bills_due: CalendarClock, quarter_missing: FileSearch, quarter_send: FolderCheck };
const QUARTER = ['quarter_missing', 'quarter_send']; // van por trimestres: sin «último mes», ni «ahora», ni tope
const STATUS_TONE = { done: 'positive', pending: 'warning', running: 'warning', failed: 'negative', rejected: 'muted', expired: 'muted' };

export default function Automatizaciones() {
  const { t, lang } = useLang();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [failure, setFailure] = useState(null);
  const [open, setOpen] = useState(null);
  const load = useCallback(async () => {
    setFailure(null);
    const r = await automationsApi.list();
    if (r.ok) setData(r.data); else setFailure(r);
  }, []);
  useEffect(() => { load(); }, [load]);

  const emails = async (on) => {
    setData(d => ({ ...d, approval_emails: on }));
    const r = await devApi.setApprovalEmails(on);
    if (!r.ok) { setData(d => ({ ...d, approval_emails: !on })); toast.error(apiErrorMessage(t, r)); }
  };

  if (failure) return <ErrorState offline={isConnectivityError(failure)} message={apiErrorMessage(t, failure)} onRetry={load} />;
  return (
    <div className="max-w-3xl">
      <PageHeader title={t('auto.title')} description={t('auto.subtitle')} />
      {!data ? <div className="grid gap-3"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div> : (
        <div className="flex flex-col gap-4">
          <AwayCard />
          {data.automations.map(a => (
            <Recipe key={a.recipe} a={a} open={open === a.recipe} onOpen={() => setOpen(open === a.recipe ? null : a.recipe)} onSaved={() => { setOpen(null); load(); }} />
          ))}
          <label className="card p-4 flex items-start gap-3 cursor-pointer">
            <input type="checkbox" checked={data.approval_emails} onChange={(e) => emails(e.target.checked)} className="w-4 h-4 mt-0.5" />
            <span className="min-w-0"><span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{t('approvals.emails')}</span>
              <span className="block text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('approvals.emailsHint')}</span></span>
          </label>
          {data.history.length > 0 && (
            <Section title={t('auto.history')}>
              <ul className="flex flex-col">
                {data.history.map((r, i) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5" style={{ borderTop: i ? '1px solid var(--border)' : 'none' }}>
                    <div className="flex-1 min-w-0" style={{ flexBasis: '14rem' }}>
                      <p className="text-sm break-words" style={{ color: 'var(--text-primary)' }}>{toolLabel(r.tool, t)}</p>
                      <p className="text-xs break-words" style={{ color: 'var(--text-muted)' }}>{[formatDate(r.done_at || r.created_at, lang), r.summary.party, r.summary.number].filter(Boolean).join(' · ')}{r.status === 'failed' && r.result?.error ? ` · ${t(`auto.${ERR[r.result.error] || 'eOther'}`)}` : ''}</p>
                    </div>
                    {typeof r.amount === 'number' && <span className="text-sm tabular" style={{ color: 'var(--text-primary)' }}>{eur(r.amount, lang)}</span>}
                    <Badge tone={STATUS_TONE[r.status] || 'muted'}>{t(`auto.${ST[r.status] || 'sDone'}`)}</Badge>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      )}
    </div>
  );
}
const ST = { done: 'sDone', pending: 'sPending', running: 'sPending', failed: 'sFailed', rejected: 'sRejected', expired: 'sExpired' };
const ERR = { email_failed: 'eEmail', email_unavailable: 'eEmail', send_rate_limited: 'eLimit', interrupted: 'eInterrupted', no_advisor: 'eNoAdvisor', too_many_links: 'eLinks' };

function Recipe({ a, open, onOpen, onSaved }) {
  const { t } = useLang();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const Icon = ICON[a.recipe] || Play;
  const off = async () => {
    setBusy(true); setError(null);
    const r = await automationsApi.save(a.recipe, { enabled: false });
    setBusy(false);
    if (r.ok) { toast.success(t('auto.turnedOff')); onSaved(); } else setError(apiErrorMessage(t, r));
  };
  return (
    <section className="card p-4 sm:p-5" aria-label={t(`auto.${a.recipe}_title`)}>
      <div className="flex items-start gap-3">
        <div className="rounded-xl p-2.5 shrink-0" style={{ background: a.enabled ? 'var(--positive-soft)' : 'var(--accent-soft)', color: a.enabled ? 'var(--positive)' : 'var(--accent-text)' }}><Icon size={18} /></div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{t(`auto.${a.recipe}_title`)}</h2>
            {a.enabled && <Badge tone="positive">{t('auto.on')}</Badge>}
          </div>
          <p className="text-sm mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{t(`auto.${a.recipe}_desc`)}</p>
          {a.enabled && <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>{a.notify ? t('auto.modeNotify') : a.mode === 'auto' ? t('auto.modeAuto') : t('auto.modeAsk')} · {t('auto.done30', { n: a.done_30d })}{a.pending > 0 && ` · ${t('auto.waiting', { n: a.pending })}`}</p>}
        </div>
      </div>
      {a.issue && <div className="mt-3"><Notice tone="warning" icon={AlertTriangle}>{issueText(t, a.issue)}{ISSUE_LINK[a.issue.code] && <> <Link className="underline" to={ISSUE_LINK[a.issue.code]}>{t(a.issue.code === 'no_advisor' ? 'auto.fixAdvisor' : 'auto.fix')}</Link></>}</Notice></div>}
      {error && <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>}
      <div className="flex flex-wrap gap-2 mt-3">
        <button type="button" onClick={onOpen} aria-expanded={open} className={`btn btn-sm ${a.enabled || open ? 'btn-secondary' : 'btn-primary'}`}>{a.enabled ? <SlidersHorizontal size={14} /> : <Play size={14} />} {a.enabled ? t('auto.adjust') : t('auto.try')}</button>
        {a.enabled && <button type="button" disabled={busy} onClick={off} className="btn btn-ghost btn-sm">{busy ? <Loader2 size={14} className="animate-spin" /> : <Power size={14} />} {t('auto.turnOff')}</button>}
      </div>
      {open && <Setup a={a} onSaved={onSaved} />}
    </section>
  );
}

function Setup({ a, onSaved }) {
  const { t } = useLang();
  const toast = useToast();
  const [form, setForm] = useState(() => ({ mode: a.mode, max: a.max_amount == null ? '' : String(a.max_amount).replace('.', ','), params: Object.fromEntries(Object.entries(a.params).map(([k, v]) => [k, String(v).replace('.', ',')])) }));
  const [sim, setSim] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);

  // Lo escrito, ya en números; null si hay algo que no vale.
  const params = {}; let bad = null;
  for (const [k, lim] of Object.entries(a.limits)) {
    const v = parseAmount(form.params[k]);
    if (!Number.isFinite(v) || v < lim.min || v > lim.max || (k !== 'threshold' && !Number.isInteger(v))) bad ||= k; else params[k] = v;
  }
  const max = form.max.trim() === '' ? null : parseAmount(form.max);
  if (form.mode === 'auto' && max !== null && !(max > 0)) bad ||= 'max';
  const config = { mode: form.mode, max_amount: form.mode === 'auto' ? max : a.max_amount, params };
  const key = JSON.stringify(config);

  // El ensayo se rehace solo al cambiar algo.
  useEffect(() => {
    const id = ++seq.current;
    if (bad) { setSim(null); return undefined; }
    const h = setTimeout(async () => {
      const r = await automationsApi.preview(a.recipe, JSON.parse(key));
      if (id !== seq.current) return;
      if (r.ok) { setSim(r.data); setError(null); } else setError(apiErrorMessage(t, r));
    }, sim ? 400 : 0);
    return () => clearTimeout(h);
  }, [key, bad]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    setBusy(true); setError(null);
    const r = await automationsApi.save(a.recipe, { ...config, enabled: true });
    setBusy(false);
    if (r.ok) { toast.success(t(a.enabled ? 'auto.saved' : 'auto.turnedOn')); onSaved(); } else setError(apiErrorMessage(t, r));
  };
  const id = (k) => `auto-${a.recipe}-${k}`;

  return (
    <div className="mt-4 pt-4 flex flex-col gap-4" style={{ borderTop: '1px solid var(--border)' }}>
      {!a.notify && (
        <div className="flex flex-col gap-2 items-start">
          <Segmented label={t('auto.mode')} value={form.mode} onChange={(mode) => setForm(f => ({ ...f, mode }))} options={[{ value: 'ask', label: t('auto.modeAsk') }, { value: 'auto', label: t('auto.modeAuto') }]} />
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(form.mode === 'auto' ? 'auto.modeAutoHint' : 'auto.modeAskHint')}</p>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 empty:hidden">
        {Object.entries(a.limits).map(([k, lim]) => (
          <Field key={k} label={t(`auto.${a.recipe}_${k}`)} htmlFor={id(k)} hint={bad === k ? t('auto.range', { min: lim.min, max: lim.max }) : undefined}>
            <input id={id(k)} className="input" inputMode="decimal" value={form.params[k]} aria-invalid={bad === k} onChange={(e) => setForm(f => ({ ...f, params: { ...f.params, [k]: e.target.value } }))} />
          </Field>
        ))}
        {!a.notify && form.mode === 'auto' && !QUARTER.includes(a.recipe) && (
          <Field label={t('auto.max')} htmlFor={id('max')} hint={t('auto.maxHint')}>
            <input id={id('max')} className="input" inputMode="decimal" value={form.max} aria-invalid={bad === 'max'} onChange={(e) => setForm(f => ({ ...f, max: e.target.value }))} />
          </Field>
        )}
      </div>
      <div className="rounded-xl p-3.5 sm:p-4 flex flex-col gap-2" style={{ background: 'var(--surface-2)' }} aria-live="polite">
        <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>{t('auto.rehearsal')}</p>
        {!sim ? <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{bad ? '—' : t('common.loading')}</p> : <Rehearsal a={a} sim={sim} />}
      </div>
      {error && <ErrorBox>{error}</ErrorBox>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy || !!bad || !sim} onClick={save} className="btn btn-primary">{busy ? <Loader2 size={15} className="animate-spin" /> : a.enabled ? null : <Power size={15} />} {t(a.enabled ? 'common.save' : 'auto.turnOn')}</button>
      </div>
    </div>
  );
}

function Rehearsal({ a, sim }) {
  const { t, lang } = useLang();
  const [all, setAll] = useState(false);
  const q = (x) => quarterLabel(t, ...x.label.split('T ')); // «4T 2026» → en el idioma de la app
  const note = (x) => ({
    no_email: () => t('auto.nNoEmail', { n: x.n }), by_hand: () => t('auto.nByHand', { n: x.n }), no_balance: () => t('auto.iNoBalance'), balance_old: () => t('auto.iBalanceOld', { n: x.n }),
    would_alert: () => t('auto.nAlert', { date: isoDate(x.date, lang), v: eur(x.min, lang), min: isoDate(x.min_date, lang) }), would_not_alert: () => t('auto.nNoAlert', { v: eur(x.min, lang), min: isoDate(x.min_date, lang) }),
    q_when: () => t('auto.nQWhen', { date: isoDate(x.date, lang), q: q(x) }), q_no_bank: () => t('auto.nQNoBank', { q: q(x) }), q_missing: () => t('auto.nQMissing', { n: x.n, q: q(x) }),
    q_send: () => t('auto.nQSend', { date: isoDate(x.date, lang), q: q(x), to: x.to }), q_no_advisor: () => t('auto.nQNoAdvisor')
  })[x.code]?.();
  const items = all ? sim.items : sim.items.slice(0, 5);
  return (
    <>
      {a.recipe !== 'cash_alert' && !QUARTER.includes(a.recipe) && <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{sim.count ? t(`auto.${a.recipe}_sim`, { n: sim.count, v: eur(sim.total, lang) }) : t('auto.simNone')}</p>}
      {items.length > 0 && (
        <ul className="flex flex-col gap-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
          {items.map((x, i) => <li key={i} className="flex gap-2"><span className="flex-1 min-w-0 break-words">{[isoDate(x.date, lang), x.party, x.number, x.stage && t('auto.stage', { n: x.stage })].filter(Boolean).join(' · ')}</span><span className="tabular whitespace-nowrap">{eur(x.total, lang)}</span></li>)}
        </ul>
      )}
      {sim.items.length > 5 && <button type="button" onClick={() => setAll(v => !v)} className="btn btn-ghost btn-sm self-start !px-0">{all ? t('auto.less') : t('bank.more', { n: sim.items.length - 5 })}</button>}
      {sim.notes.map((x, i) => <p key={i} className="text-sm" style={{ color: 'var(--text-secondary)' }}>{note(x)}</p>)}
      {!a.enabled && sim.now && a.recipe !== 'send_invoice' && !QUARTER.includes(a.recipe) && <p className="text-sm" style={{ color: 'var(--text-primary)' }}>{!sim.now.count ? t('auto.nowNone') : sim.now.ask === sim.now.count ? t('auto.nowAsk', { n: sim.now.count, v: eur(sim.now.total, lang) }) : t('auto.nowDo', { n: sim.now.count - sim.now.ask, ask: sim.now.ask })}</p>}
      {!a.enabled && a.recipe === 'send_invoice' && <p className="text-sm" style={{ color: 'var(--text-primary)' }}>{t('auto.nowFuture')}</p>}
    </>
  );
}
