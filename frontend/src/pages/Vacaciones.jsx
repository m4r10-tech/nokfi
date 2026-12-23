import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Loader2, Check, CheckCircle2, AlertTriangle, Info, Palmtree, Pencil, Send, Undo2, X } from 'lucide-react';
import { awayApi } from '../middleware/api';
import { apiErrorMessage, isConnectivityError } from '../middleware/errors';
import { useLang } from '../context/LangContext';
import { useToast } from '../context/ToastContext';
import PageHeader from '../components/PageHeader';
import ErrorState from '../components/ErrorState';
import Skeleton from '../components/Skeleton';
import { Section, Segmented, Field, Badge, Kpi, Modal, ErrorBox, Notice } from '../components/ui';
import { eur, isoDate, quarterLabel } from '../utils/money';
import { parseAmount } from '../utils/parseAmount';
import { toolLabel } from '../utils/agentSummary';

/**
 * S22 — Modo vacaciones (/app/automatizaciones/vacaciones): qué días, quién decide por ti, qué sigue en marcha y qué
 * dejar resuelto antes. Las cuentas y las normas son del servidor (services/away.js). Después, la misma página dice cómo va.
 */
const RECIPES = ['collect', 'send_invoice', 'quarter_send'];
const LINK = { tax_due: '/app/finanzas/calendario', bills_due: '/app/finanzas/libro', cash_low: '/app/finanzas/prevision', no_balance: '/app/finanzas/banco', balance_old: '/app/finanzas/banco', approvals_waiting: '/app/home', quotes_expiring: '/app/finanzas/facturas/presupuestos', recurring_due: '/app/finanzas/facturas/repetir' };
const URGENT = ['email_down', 'delegate_declined', 'tax_due', 'bills_due', 'cash_low'];
const FIELD = { starts_on: 'eStart', ends_on: 'eEnd', owner_name: 'eMe', 'delegate.name': 'eName', 'delegate.email': 'eEmail', 'delegate.cap': 'eCap' };
const CODE = { away_exists: 'eExists', away_started: 'eStarted', away_not_active: 'eStarted', away_closed: 'eStarted' };
const fieldKey = (f) => FIELD[f] || (/max_amount$/.test(f || '') ? 'eCap' : null);
const errorText = (t, r) => { const k = CODE[r.data?.error] || (r.data?.error === 'invalid_input' && fieldKey(r.data.field)); return k ? t(`away.${k}`) : apiErrorMessage(t, r); };
const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const span = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000) + 1;
const typed = (v) => (v === null || v === undefined ? '' : String(v).replace('.', ','));
const money = (v, lang) => eur(v, lang, { decimals: Number.isInteger(v) ? 0 : 2 });
const long = { day: 'numeric', month: 'long' };

export default function Vacaciones() {
  const { t } = useLang();
  const [data, setData] = useState(null);
  const [failure, setFailure] = useState(null);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(null);
  const top = useRef(null);
  const load = useCallback(async () => {
    setFailure(null);
    const r = await awayApi.get();
    if (r.ok) setData(r.data); else setFailure(r);
  }, []);
  useEffect(() => { load(); }, [load]);
  /** Tras guardar, terminar o cancelar: se enseña cómo queda y el foco va arriba. */
  const show = (d) => { setData(d); setEditing(false); setNote(d.invite_error ? 'inviteFail' : null); window.scrollTo(0, 0); top.current?.focus(); };
  const p = data?.period;
  return (
    <div className="max-w-3xl">
      <div ref={top} tabIndex={-1} className="outline-none"><PageHeader title={t('away.title')} description={t('away.intro')} actions={<Link to="/app/automatizaciones" className="btn btn-secondary btn-sm"><ArrowLeft size={15} /> {t('auto.title')}</Link>} /></div>
      {failure ? <ErrorState offline={isConnectivityError(failure)} message={apiErrorMessage(t, failure)} onRetry={load} />
        : !data ? <div className="grid gap-3" aria-busy="true"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
        : (
          <div className="flex flex-col gap-4">
            {p && !editing ? <Period p={p} note={note} onChanged={show} onEdit={() => setEditing(true)} />
              : <Plan data={data} p={p} onCancel={() => setEditing(false)} onSaved={show} />}
            {!p && data.last && <Past p={data.last} />}
          </div>
        )}
    </div>
  );
}

/* ── Prepararlo ── */
function Plan({ data, p, onCancel, onSaved }) {
  const { t, lang } = useLang();
  const toast = useToast();
  const [f, setF] = useState(() => {
    const autos = p?.automations || data.automations, who = p?.delegate;
    return { from: p?.starts_on || addDays(data.today, 1), to: p?.ends_on || addDays(data.today, 7), on: !!who, me: p?.owner_name || data.owner_name.slice(0, 60), name: who?.name || '', email: who?.email || '', cap: typed(who?.cap ?? 300),
      autos: Object.fromEntries(RECIPES.map(r => [r, { how: !autos[r].enabled ? 'off' : autos[r].mode, max: typed(autos[r].max_amount), kept: autos[r] }])) };
  });
  const [look, setLook] = useState(null);
  const [error, setError] = useState(null); // { text, field }
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  const set = (o) => { setF(x => ({ ...x, ...o })); setError(null); };
  const setAuto = (r, o) => { setF(x => ({ ...x, autos: { ...x.autos, [r]: { ...x.autos[r], ...o } } })); setError(null); };

  // Lo escrito, listo para enviar; o el campo que falta.
  const cap = parseAmount(f.cap), okCap = cap > 0 && cap <= 1e7;
  const max = (r) => { const a = f.autos[r]; return a.how !== 'auto' || r === 'quarter_send' ? a.kept.max_amount : a.max.trim() === '' ? null : parseAmount(a.max); };
  const okMax = (r) => { const v = max(r); return v === null || (v > 0 && v <= 1e7); };
  const badDates = !(f.from >= data.today && f.from <= addDays(data.today, data.limits.ahead)) ? 'starts_on' : !(f.to >= f.from && span(f.from, f.to) <= data.limits.days) ? 'ends_on' : null;
  const badAuto = RECIPES.find(r => !okMax(r));
  const automations = badAuto ? null : Object.fromEntries(RECIPES.map(r => [r, { enabled: f.autos[r].how !== 'off', mode: f.autos[r].how === 'off' ? f.autos[r].kept.mode : f.autos[r].how, max_amount: max(r) }]));
  const key = badDates || badAuto || (f.on && !okCap) ? null : JSON.stringify({ starts_on: f.from, ends_on: f.to, delegate: f.on ? { cap } : null, automations });

  useEffect(() => {
    const id = ++seq.current;
    if (!key) { setLook(null); return undefined; }
    const h = setTimeout(async () => {
      const r = await awayApi.check(JSON.parse(key));
      if (id !== seq.current) return;
      setLook(r.ok ? r.data : { failed: apiErrorMessage(t, r) });
    }, 300);
    return () => clearTimeout(h);
  }, [key, t]);

  const fail = (field, text) => { setError({ field, text: text || t(`away.${fieldKey(field)}`) }); document.getElementById(`aw-${field.replace(/^automations\.(\w+)\.max_amount$/, '$1')}`)?.focus(); };
  const save = async (e) => {
    e.preventDefault();
    if (badDates) return fail(badDates);
    if (f.on) {
      if (!f.name.trim()) return fail('delegate.name');
      if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return fail('delegate.email');
      if (!okCap) return fail('delegate.cap');
      if (!f.me.trim()) return fail('owner_name');
    }
    if (badAuto) return fail(`automations.${badAuto}.max_amount`);
    const body = { starts_on: f.from, ends_on: f.to, ...(f.on ? { owner_name: f.me.trim() } : {}), delegate: f.on ? { name: f.name.trim(), email: f.email.trim(), cap } : null, automations };
    setBusy(true); setError(null);
    const r = await (p ? awayApi.update(p.id, body) : awayApi.create(body));
    setBusy(false);
    if (!r.ok) return r.data?.error === 'invalid_input' && fieldKey(r.data.field) ? fail(r.data.field) : setError({ text: errorText(t, r) });
    toast.success(t(p ? 'auto.saved' : 'away.saved'));
    onSaved(r.data);
  };
  const input = (id, value, on, o = {}) => <input id={`aw-${id}`} className="input" value={value} aria-invalid={error?.field === id} onChange={(e) => on(e.target.value)} {...o} />;

  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-4">
      <Section title={t('away.s1')} aside={!badDates && <Badge>{t('away.days', { n: span(f.from, f.to) })}</Badge>}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label={t('away.from')} htmlFor="aw-starts_on">{input('starts_on', f.from, (from) => set({ from }), { type: 'date', min: data.today, max: addDays(data.today, data.limits.ahead) })}</Field>
          <Field label={t('away.to')} htmlFor="aw-ends_on" hint={t('away.toHint', { n: data.limits.days })}>{input('ends_on', f.to, (to) => set({ to }), { type: 'date', min: f.from || data.today })}</Field>
        </div>
      </Section>

      <Section title={t('away.s2')}>
        <label className="flex items-start gap-3 cursor-pointer">
          <input type="checkbox" checked={f.on} onChange={(e) => set({ on: e.target.checked })} className="w-4 h-4 mt-0.5" />
          <span className="min-w-0"><span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{t('away.whoOn')}</span>
            <span className="block text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('away.whoHint')}</span></span>
        </label>
        {f.on && (
          <div className="mt-4 flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label={t('away.name')} htmlFor="aw-delegate.name">{input('delegate.name', f.name, (name) => set({ name }), { maxLength: 60, autoComplete: 'off' })}</Field>
              <Field label={t('away.email')} htmlFor="aw-delegate.email">{input('delegate.email', f.email, (email) => set({ email }), { type: 'email', maxLength: 160, autoComplete: 'off' })}</Field>
              <Field label={t('away.cap')} htmlFor="aw-delegate.cap">{input('delegate.cap', f.cap, (v) => set({ cap: v }), { inputMode: 'decimal' })}</Field>
              <Field label={t('away.me')} htmlFor="aw-owner_name">{input('owner_name', f.me, (me) => set({ me }), { maxLength: 60 })}</Field>
            </div>
            {okCap && <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('away.whoText', { v: money(cap, lang) })}</p>}
          </div>
        )}
      </Section>

      <Section title={t('away.s3')}>
        <p className="text-sm -mt-1" style={{ color: 'var(--text-secondary)' }}>{t('away.s3Hint')}</p>
        <ul className="flex flex-col mt-2">
          {RECIPES.map((r, i) => (
            <li key={r} className="py-3 flex flex-wrap items-center gap-x-4 gap-y-2" style={{ borderTop: i ? '1px solid var(--border)' : 'none' }}>
              <span className="text-sm font-medium flex-1" style={{ color: 'var(--text-primary)', flexBasis: '10rem' }}>{t(`away.r_${r}`)}</span>
              <Segmented label={t(`away.r_${r}`)} value={f.autos[r].how} onChange={(how) => setAuto(r, { how })} options={['off', 'ask', 'auto'].map(value => ({ value, label: t(`away.${value}`) }))} />
              {f.autos[r].how === 'auto' && r !== 'quarter_send' && (
                <div className="basis-full flex flex-wrap items-center gap-2">
                  <label htmlFor={`aw-${r}`} className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('away.upTo')}</label>
                  <input id={`aw-${r}`} className="input !w-28" inputMode="decimal" value={f.autos[r].max} aria-invalid={!okMax(r)} aria-describedby={`aw-${r}-hint`} onChange={(e) => setAuto(r, { max: e.target.value })} />
                  <span id={`aw-${r}-hint`} className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('auto.maxHint')}</span>
                </div>
              )}
              {r === 'collect' && f.autos[r].how === 'off' && data.auto_collections && <div className="basis-full"><Notice tone="warning" icon={AlertTriangle}>{t('away.collectToo')} <Link className="underline" to="/app/finanzas/cobros">{t('away.see')}</Link></Notice></div>}
            </li>
          ))}
        </ul>
      </Section>

      <Before look={look} waiting={!!key} who={f.on ? f.name.trim() || t('away.whoShort') : ''} />
      {error && <ErrorBox reveal>{error.text}</ErrorBox>}
      <div className="flex flex-wrap gap-2">
        <button disabled={busy} className="btn btn-primary">{busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} {t(p ? 'common.save' : 'away.save')}</button>
        {p && <button type="button" disabled={busy} onClick={onCancel} className="btn btn-ghost">{t('common.cancel')}</button>}
      </div>
    </form>
  );
}

/** «Antes de irte» y el ensayo de los últimos 30 días. */
function Before({ look, waiting = false, who }) {
  const { t, lang } = useLang();
  const v = (x) => money(x, lang), d = (x) => isoDate(x, lang, long);
  const text = (c) => ({
    tax_due: () => `${t('away.c_tax_due', { d: d(c.date), what: t(`finance.calendar.kind_${c.kind}`) })}${c.conditional ? ` ${t('finance.calendar.ifApplies')}.` : ''}`,
    bills_due: () => t('away.c_bills_due', { n: c.n, v: v(c.total) }), cash_low: () => t('away.c_cash_low', { d: d(c.date), v: v(c.threshold), min: v(c.min), d2: d(c.min_date) }),
    quotes_expiring: () => t('away.c_quotes_expiring', { n: c.n, v: v(c.total) }), collect_off: () => t('away.c_collect_off', { n: c.n, v: v(c.total) }),
    recurring_due: () => `${t('away.c_recurring_due', { n: c.n, v: v(c.total) })}${c.ask ? ` ${t('away.c_recAsk', { n: c.ask })}` : ''}`
  })[c.code]?.() || t(`away.c_${c.code}`, { n: c.n, name: c.name });
  const urgent = (c) => URGENT.includes(c.code);
  const list = [...(look?.checks || [])].sort((a, b) => urgent(b) - urgent(a));
  return (
    <Section title={t('away.s4')}>
      <div aria-live="polite">
        {!look ? <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{waiting ? t('common.loading') : '—'}</p> : look.failed ? <ErrorBox>{look.failed}</ErrorBox> : (
          <>
            {!list.length ? <p className="text-sm flex items-center gap-2" style={{ color: 'var(--text-primary)' }}><CheckCircle2 size={16} style={{ color: 'var(--positive)' }} /> {t('away.allGood')}</p> : (
              <ul className="flex flex-col gap-2.5">
                {list.map((c, i) => {
                  const Icon = urgent(c) ? AlertTriangle : Info;
                  return (
                    <li key={i} className="flex items-start gap-2.5 text-sm" data-check={c.code}>
                      <Icon size={15} className="mt-0.5 shrink-0" style={{ color: urgent(c) ? 'var(--warning)' : 'var(--accent-text)' }} />
                      <span className="flex-1 min-w-0 break-words" style={{ color: 'var(--text-primary)' }}>{text(c)}{LINK[c.code] && <> <Link className="underline whitespace-nowrap" to={LINK[c.code]}>{t('away.see')}</Link></>}</span>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="rounded-xl p-3.5 sm:p-4 mt-4" style={{ background: 'var(--surface-2)' }}>
              <p className="text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>{t('away.reh')}</p>
              {look.rehearsal.every(r => !r.enabled) ? <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('away.rehOff')}</p>
                : <ul className="flex flex-col gap-1.5 text-sm">{look.rehearsal.filter(r => r.enabled).map(r => <Rehearsed key={r.recipe} r={r} who={who} />)}</ul>}
            </div>
          </>
        )}
      </div>
    </Section>
  );
}
function Rehearsed({ r, who }) {
  const { t, lang } = useLang();
  const q = (x) => quarterLabel(t, ...x.label.split('T '));
  const quarter = (x) => ({ q_send: () => t('auto.nQSend', { date: isoDate(x.date, lang), q: q(x), to: x.to }), q_missing: () => t('auto.nQMissing', { n: x.n, q: q(x) }), q_no_bank: () => t('auto.nQNoBank', { q: q(x) }), q_when: () => t('auto.nQWhen', { date: isoDate(x.date, lang), q: q(x) }), q_no_advisor: () => t('auto.nQNoAdvisor') })[x.code]?.();
  const parts = r.recipe === 'quarter_send' ? r.notes.map(quarter) : [r.count ? null : t('away.rehNone'), r.alone > 0 && t('away.rehAlone', { n: r.alone }), r.them > 0 && t('away.rehThem', { n: r.them, name: who }), r.you > 0 && t('away.rehYou', { n: r.you }), ...r.notes.map(x => t('auto.nNoEmail', { n: x.n }))];
  return (
    <li>
      <span className="font-medium" style={{ color: 'var(--text-primary)' }}>{t(`away.r_${r.recipe}`)}{r.count > 0 && ` · ${r.count} · ${money(r.total, lang)}`}</span>
      {parts.filter(Boolean).map((x, i) => <span key={i} className="block break-words" style={{ color: 'var(--text-secondary)' }}>{x}</span>)}
    </li>
  );
}

/* ── Preparado o en marcha ── */
function Period({ p, note, onChanged, onEdit }) {
  const { t, lang } = useLang();
  const toast = useToast();
  const [asking, setAsking] = useState(null); // 'end' | 'cancel'
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const active = p.status === 'active', who = p.delegate;
  const act = async (what, call, done) => {
    setBusy(what); setError(null);
    const r = await call();
    setBusy(null);
    if (!r.ok) return setError(errorText(t, r));
    setAsking(null); toast.success(t(done)); onChanged(r.data);
  };
  const run = () => (asking === 'end' ? act('end', () => awayApi.end(p.id), 'away.ended') : act('cancel', () => awayApi.cancel(p.id), 'away.cancelled'));
  const spin = (k, Icon) => (busy === k ? <Loader2 size={15} className="animate-spin" /> : <Icon size={15} />);
  const d = (x) => isoDate(x, lang, long);
  return (
    <>
      <Section>
        <div className="flex items-start gap-3">
          <div className="rounded-xl p-2.5 shrink-0" style={{ background: active ? 'var(--positive-soft)' : 'var(--accent-soft)', color: active ? 'var(--positive)' : 'var(--accent-text)' }}><Palmtree size={18} /></div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>{active ? t('away.dayOf', { d: p.day, t: p.days }) : t('away.ready')}</h2>
              <Badge tone={active ? 'positive' : 'accent'}>{t(active ? 'away.stActive' : 'away.stPlanned')}</Badge>
            </div>
            <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>{active ? t('away.endsOn', { d: d(p.ends_on) }) : t('away.starts', { a: d(p.starts_on), b: d(p.ends_on) })}</p>
          </div>
        </div>
        {who && (
          <div className="mt-4 flex flex-col gap-2 items-start">
            <div className="w-full"><Notice tone={who.state === 'accepted' ? 'positive' : 'warning'} icon={who.state === 'accepted' ? CheckCircle2 : AlertTriangle}>
              {t(`away.w_${who.state}`, { name: who.name, v: money(who.cap, lang) })}{who.state === 'pending' && (note === 'inviteFail' || !who.invited) && ` ${t('away.inviteFail')}`}
            </Notice></div>
            {who.state === 'pending' && <button type="button" disabled={!!busy} onClick={() => act('resend', () => awayApi.resend(p.id), 'away.resent')} className="btn btn-secondary btn-sm">{spin('resend', Send)} {t('away.resend')}</button>}
          </div>
        )}
        {error && !asking && <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>}
        <div className="flex flex-wrap gap-2 mt-4">
          {active ? <button type="button" onClick={() => { setError(null); setAsking('end'); }} className="btn btn-primary"><Undo2 size={15} /> {t('away.back')}</button>
            : <button type="button" onClick={onEdit} className="btn btn-secondary"><Pencil size={15} /> {t('away.edit')}</button>}
          <button type="button" onClick={() => { setError(null); setAsking('cancel'); }} className="btn btn-ghost"><X size={15} /> {t('common.cancel')}</button>
        </div>
      </Section>
      {active && <Happened p={p} />}
      <Section title={t('away.s3')}>
        <ul className="flex flex-col gap-1.5 text-sm">
          {RECIPES.map(r => { const a = p.automations[r]; return <li key={r} className="flex flex-wrap justify-between gap-x-4"><span style={{ color: 'var(--text-secondary)' }}>{t(`away.r_${r}`)}</span><span className="font-medium" style={{ color: 'var(--text-primary)' }}>{!a.enabled ? t('away.off') : a.mode === 'ask' ? t('away.ask') : a.max_amount === null || r === 'quarter_send' ? t('away.auto') : t('away.autoTo', { v: money(a.max_amount, lang) })}</span></li>; })}
        </ul>
      </Section>
      {!active && <Before look={p} who={who?.name || ''} />}
      {asking && (
        <Modal title={t(asking === 'end' ? 'away.backQ' : 'away.cancelQ')} onClose={() => !busy && setAsking(null)} footer={<>
          <button type="button" disabled={!!busy} onClick={() => setAsking(null)} className="btn btn-secondary">{t('away.no')}</button>
          <button type="button" disabled={!!busy} onClick={run} className="btn btn-primary">{spin(asking, Check)} {t(asking === 'end' ? 'away.back' : 'away.cancelYes')}</button></>}>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t(!active ? 'away.cancelPlan' : who ? 'away.stopWho' : 'away.stop', { name: who?.name })}{asking === 'end' && ` ${t('away.backMail')}`}</p>
          {error && <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>}
        </Modal>
      )}
    </>
  );
}

const DID = (x) => (!x.approve ? 'didNo' : x.done ? 'didYes' : 'didFail');
function Happened({ p, title }) {
  const { t, lang } = useLang();
  const s = p.stats, w = p.waiting;
  const cells = [['issued', s.issued.n, s.issued.total], ['claimed', s.claimed.n, s.claimed.total], ['collected', s.collected.n, s.collected.total], ['sent', s.sent]];
  return (
    <Section title={title || t('away.happened')}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {cells.map(([k, n, v]) => <Kpi key={k} label={t(`away.k_${k}`)} value={n} hint={v ? money(v, lang) : undefined} />)}
      </div>
      {w && (w.you.length > 0 || w.them > 0) && (
        <div className="mt-3 flex flex-col gap-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
          {w.you.length > 0 && <p>{t('away.waitYou', { n: w.you.length })} <Link className="underline whitespace-nowrap" to="/app/home">{t('away.see')}</Link></p>}
          {w.them > 0 && <p>{t('away.waitThem', { n: w.them, name: p.delegate?.name })}</p>}
        </div>
      )}
      {p.decisions.length > 0 && (
        <>
          <h3 className="text-sm font-semibold mt-4" style={{ color: 'var(--text-primary)' }}>{t('away.decided', { name: p.delegate?.name })}</h3>
          <ul className="flex flex-col">
            {p.decisions.map((x, i) => (
              <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm" style={{ borderTop: i ? '1px solid var(--border)' : 'none' }}>
                <div className="flex-1 min-w-0" style={{ flexBasis: '14rem' }}>
                  <p className="break-words" style={{ color: 'var(--text-primary)' }}>{x.tool ? toolLabel(x.tool, t) : '—'}</p>
                  <p className="text-xs break-words" style={{ color: 'var(--text-muted)' }}>{[isoDate(x.decided_at.slice(0, 10), lang), x.party, x.number].filter(Boolean).join(' · ')}</p>
                </div>
                {x.amount !== null && <span className="tabular" style={{ color: 'var(--text-primary)' }}>{eur(x.amount, lang)}</span>}
                <Badge tone={DID(x) === 'didYes' ? 'positive' : DID(x) === 'didNo' ? 'muted' : 'warning'}>{t(`away.${DID(x)}`)}</Badge>
              </li>
            ))}
          </ul>
        </>
      )}
    </Section>
  );
}
function Past({ p }) {
  const { t, lang } = useLang();
  const kept = p.changes.filter(c => c.end === 'kept').map(c => t(`away.r_${c.recipe}`)).join(', '), d = (x) => isoDate(x, lang, long);
  return (
    <>
      <Happened p={p} title={t('away.last', { d: [...new Set([d(p.starts_on), d((p.ended_at || p.ends_on).slice(0, 10))])].join(' – ') })} />
      {kept && <Notice icon={Info}>{t('away.kept', { what: kept })}</Notice>}
    </>
  );
}
