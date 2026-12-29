import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ArrowLeft, ArrowRight, PiggyBank, Loader2, Check, X, Pencil, Trash2, AlertTriangle, HandCoins, FileText, Scissors, Briefcase, Percent, CheckCircle2, Phone } from 'lucide-react';
import { goalsApi, ledgerApi, profileApi } from '../../middleware/api';
import { apiErrorMessage, isConnectivityError } from '../../middleware/errors';
import { useLang } from '../../context/LangContext';
import { useToast } from '../../context/ToastContext';
import ErrorState from '../../components/ErrorState';
import Skeleton from '../../components/Skeleton';
import { Section, Field, Badge, Modal, ErrorBox, Notice } from '../../components/ui';
import { GoalBar, money, dayMonth } from '../../components/finance/GoalCard';
import { isoDate } from '../../utils/money';
import { parseAmount } from '../../utils/parseAmount';

/**
 * S22 — Ponle una meta (/app/finanzas/prevision/meta): cuánto quieres tener en el banco el último día de un mes, a cuánto
 * vas y qué pasos cubren lo que falta. Las cuentas las hace el servidor (services/goals/); aquí, los textos y los botones.
 */
const VISIBLE = 5, BALANCE_OLD = 30;
const CODE = { goal_active: 'eActive', goal_closed: 'eEnded', goal_ended: 'eEnded', no_balance: 'eBalance', step_closed: 'eStep', email_failed: 'eSend', email_unavailable: 'eSend', send_rate_limited: 'eSend' };
const FIELD = { amount: 'eAmount', month: 'eMonth', balance: 'eBalance' };
const errorText = (t, r) => { const k = CODE[r.data?.error] || (r.data?.error === 'invalid_input' && FIELD[r.data.field]); return k ? t(`goals.${k}`) : apiErrorMessage(t, r); };
const typed = (v) => (v == null ? '' : String(v).replace('.', ','));
/** Un saldo puede ser negativo; parseAmount solo lee positivos. */
const parseBalance = (s) => { const x = s.trim(), neg = /^[-−]/.test(x), v = parseAmount(x.replace(/^[-−]\s*/, '')); return neg ? -v : v; };
const monthName = (iso, lang, year = true) => isoDate(iso, lang, { month: 'long', ...(year ? { year: 'numeric' } : {}) });
const Spin = ({ on, icon: Icon }) => (on ? <Loader2 size={15} className="animate-spin" /> : <Icon size={15} />);

/** Una petición con su «ocupado» y su error al lado del botón. */
function useSend() {
  const { t } = useLang();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const send = async (fn, okText, onOk) => {
    setBusy(true); setError(null);
    const r = await fn();
    setBusy(false);
    if (!r.ok) { setError(errorText(t, r)); return r; }
    if (okText) toast.success(t(`goals.${okText}`));
    onOk?.(r.data);
    return r;
  };
  return { busy, error, setError, send };
}

export default function Goal() {
  const { t } = useLang();
  const { updateProfile } = useOutletContext();
  const [data, setData] = useState(null);
  const [failure, setFailure] = useState(null);
  const [editing, setEditing] = useState(false);
  const title = useRef(null);
  const load = useCallback(async () => {
    setFailure(null);
    const r = await goalsApi.get();
    if (r.ok) setData(r.data); else setFailure(r);
  }, []);
  useEffect(() => { load(); }, [load]);
  // Lo que se pulsa puede desaparecer: el foco vuelve al título.
  const show = (d) => { setData(d); setEditing(false); title.current?.focus(); };
  const saved = (balance) => { updateProfile({ cashBalance: balance, cashBalanceDate: data.today }, { remote: false }); };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Link to="/app/finanzas/prevision" className="btn btn-ghost btn-sm"><ArrowLeft size={15} /> {t('finance.tabForecast')}</Link>
        <h2 ref={title} tabIndex={-1} className="text-base font-semibold outline-none text-right" style={{ color: 'var(--text-primary)' }}>{t('goals.title')}</h2>
      </div>
      {failure ? <ErrorState offline={isConnectivityError(failure)} message={apiErrorMessage(t, failure)} onRetry={load} />
        : !data ? <div className="grid gap-3" aria-busy="true"><Skeleton className="h-28" /><Skeleton className="h-40" /></div>
        : data.goal?.ended ? <Ended goal={data.goal} onDone={(d, balance) => { saved(balance); show(d); }} />
        : (<>
          {!data.goal && data.last && <Result last={data.last} />}
          <Balance balance={data.balance} onSaved={async (balance) => { saved(balance); await load(); }} />
          {data.balance && (!data.goal || editing
            ? <GoalForm key={`${data.goal?.id}-${data.balance.amount}`} data={data} onCancel={data.goal ? () => setEditing(false) : null} onSaved={show} />
            : <Running data={data} onEdit={() => setEditing(true)} onData={show} onReload={load} />)}
        </>)}
    </div>
  );
}

/** El saldo: sin él no hay cuenta. Con uno, una línea; si es viejo, un aviso. */
function Balance({ balance, onSaved }) {
  const { t, lang } = useLang();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(typed(balance?.amount));
  const { busy, error, setError, send } = useSend();
  const save = (e) => {
    e.preventDefault();
    const v = parseBalance(text);
    if (!Number.isFinite(v)) { setError(t('goals.eBalance')); document.getElementById('goal-balance')?.focus(); return; }
    send(() => profileApi.put({ cashBalance: v }), 'balanceSaved', async () => { await onSaved(v); setOpen(false); });
  };
  const edit = <button type="button" onClick={() => { setText(typed(balance.amount)); setOpen(true); }} className="btn btn-ghost btn-sm"><Pencil size={14} /> {t('goals.balanceEdit')}</button>;
  if (balance && !open) {
    const date = balance.date && isoDate(balance.date, lang);
    if (balance.age === null || balance.age > BALANCE_OLD) return <Notice tone="warning" icon={AlertTriangle}><p>{date && t('goals.balanceOld', { date })}</p><div className="-ml-2 mt-1">{edit}</div></Notice>;
    return <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm" style={{ color: 'var(--text-secondary)' }}><span>{t('goals.balanceOf', { date, v: money(balance.amount, lang) })}</span>{edit}</div>;
  }
  return (
    <Section>
      <form onSubmit={save} noValidate className="flex flex-col gap-3">
        <Field label={t('goals.balanceQ')} htmlFor="goal-balance" hint={balance ? undefined : t('goals.balanceNeed')}><input id="goal-balance" className="input sm:max-w-xs" inputMode="text" autoFocus={open} value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <ErrorBox>{error}</ErrorBox>
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy} className="btn btn-primary"><Spin on={busy} icon={Check} /> {t('common.save')}</button>
          {balance && <button type="button" onClick={() => setOpen(false)} className="btn btn-secondary">{t('common.cancel')}</button>}
        </div>
      </form>
    </Section>
  );
}

/** Importe y mes; debajo, a cuánto llegaría, antes de guardar. */
function GoalForm({ data, onCancel, onSaved }) {
  const { t, lang } = useLang();
  const g = data.goal;
  const [amount, setAmount] = useState(typed(g?.amount));
  const [month, setMonth] = useState(g?.month || (data.months.find((_, i) => i === 2) || data.months[data.months.length - 1]).month);
  const [plan, setPlan] = useState(null);
  const { busy, error, setError, send } = useSend();
  const seq = useRef(0);
  const v = parseAmount(amount), valid = v >= 1 && v <= 1e7;

  useEffect(() => {
    const id = ++seq.current;
    if (!valid) { setPlan(null); return undefined; }
    const h = setTimeout(async () => {
      const r = await goalsApi.check({ amount: v, month });
      if (id !== seq.current) return;
      if (r.ok) { setPlan(r.data); setError(null); } else { setPlan(null); setError(errorText(t, r)); }
    }, 250);
    return () => clearTimeout(h);
  }, [v, valid, month, t, setError]);

  const save = (e) => {
    e.preventDefault();
    if (!valid) { setError(t('goals.eAmount')); document.getElementById('goal-amount')?.focus(); return; }
    const body = { amount: v, month };
    send(() => (g ? goalsApi.update(g.id, body) : goalsApi.create(body)), 'saved', onSaved);
  };
  return (
    <Section title={t('goals.cardTitle')}>
      <form onSubmit={save} noValidate className="flex flex-col gap-4">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label={t('goals.amount')} htmlFor="goal-amount"><input id="goal-amount" className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <Field label={t('goals.month')} htmlFor="goal-month" hint={t('goals.monthHint')}>
            <select id="goal-month" className="input" value={month} onChange={(e) => setMonth(e.target.value)}>{data.months.map(m => <option key={m.month} value={m.month}>{monthName(m.date, lang)}</option>)}</select>
          </Field>
        </div>
        <div aria-live="polite">{plan && <div className="rounded-xl p-3.5 sm:p-4" style={{ background: 'var(--surface-2)' }}><Where plan={plan} balance={data.balance} /></div>}</div>
        <ErrorBox reveal>{error}</ErrorBox>
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy} className="btn btn-primary"><Spin on={busy} icon={Check} /> {g ? t('common.save') : t('goals.save')}</button>
          {onCancel && <button type="button" onClick={onCancel} className="btn btn-secondary">{t('common.cancel')}</button>}
        </div>
        {!g && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('goals.weekly')}</p>}
      </form>
    </Section>
  );
}

/** A cuánto llega, de dónde sale y, si no se puede, por qué. */
function Where({ plan: p, balance }) {
  const { t, lang } = useLang();
  const m = (v) => money(v, lang), date = dayMonth(p.date, lang), since = p.lines.some(l => l.code === 'since');
  const label = (l) => (l.code === 'balance' && since ? t('goals.l_balanceOld', { date: dayMonth(balance.date, lang) }) : t(`goals.l_${l.code}`));
  const second = { color: 'var(--text-secondary)' };
  return (
    <div className="flex flex-col gap-2.5 text-sm">
      {p.losing && <Notice tone="warning" icon={AlertTriangle}>{t('goals.losing', { a: m(p.losing.in), b: m(p.losing.out) })}</Notice>}
      <p className="text-base sm:text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>{t('goals.willHave', { v: m(p.projection), date })} {p.status === 'on_track' ? t('goals.arrive') : t('goals.missing', { v: m(p.gap) })}</p>
      {p.later_tax && <p style={second}>{t('goals.later', { v: m(p.later_tax.amount), date: isoDate(p.later_tax.date, lang, { day: 'numeric', month: 'long' }) })}</p>}
      {p.status === 'unrealistic' && <p className="font-medium" style={{ color: 'var(--text-primary)' }}>{t(`goals.u_${p.reason}`)}</p>}
      {p.suggestion && <p style={second}>{p.suggestion.amount && t('goals.sugAmount', { v: m(p.suggestion.amount) })} {p.suggestion.month && t('goals.sugMonth', { v: m(p.amount), month: monthName(`${p.suggestion.month}-01`, lang) })}</p>}
      {p.no_rhythm && p.status !== 'on_track' && <p style={second}>{t('goals.noRhythm')}</p>}
      <details>
        <summary className="cursor-pointer font-medium py-1.5 w-fit" style={{ color: 'var(--accent-text)' }}>{t('goals.fromWhere')}</summary>
        <dl className="mt-1.5 flex flex-col">
          {[...p.lines, { code: 'total', amount: p.projection }].map(l => (
            <div key={l.code} className={`flex items-baseline justify-between gap-3 py-1.5 ${l.code === 'total' ? 'font-semibold' : ''}`} style={{ borderTop: '1px solid var(--border)', color: l.code === 'total' ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
              <dt className="min-w-0">{l.code === 'total' ? t('goals.total', { date }) : label(l)}{l.est && <> <Badge>{t('goals.est')}</Badge></>}</dt>
              <dd className="tabular shrink-0">{l.code !== 'balance' && l.code !== 'total' && l.amount > 0 ? '+' : ''}{m(l.amount)}</dd>
            </div>
          ))}
        </dl>
        {p.lines.some(l => l.est) && <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>{t('goals.estNote')}</p>}
      </details>
    </div>
  );
}

function Running({ data, onEdit, onData, onReload }) {
  const { t, lang } = useLang();
  const [dropping, setDropping] = useState(false);
  const [all, setAll] = useState(false);
  const g = data.goal, p = data.plan, steps = all ? p.steps : p.steps.slice(0, VISIBLE), more = p.steps.length - VISIBLE;
  return (<>
    <section className="card p-4 sm:p-5 flex flex-col gap-3" aria-label={t('goals.goalIs', { v: money(g.amount, lang), date: dayMonth(g.on_date, lang) })}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{t('goals.goalIs', { v: money(g.amount, lang), date: dayMonth(g.on_date, lang) })}</h3>
        <span className="text-xs tabular" style={{ color: 'var(--text-secondary)' }}>{t('goals.progress', { a: money(p.projection, lang), b: money(g.amount, lang) })}</span>
      </div>
      <GoalBar projection={p.projection} amount={g.amount} reached={p.status === 'on_track'} />
      {g.last_week !== null && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('goals.lastWeek', { v: money(g.last_week, lang) })}</p>}
      <Where plan={p} balance={data.balance} />
      <div className="flex flex-wrap gap-2 -ml-2">
        <button type="button" onClick={onEdit} className="btn btn-ghost btn-sm"><Pencil size={14} /> {t('goals.change')}</button>
        <button type="button" onClick={() => setDropping(true)} className="btn btn-ghost btn-sm"><Trash2 size={14} /> {t('goals.drop')}</button>
      </div>
    </section>
    {p.steps.length > 0 && (
      <Section title={t(p.status === 'on_track' ? 'goals.stepsProtect' : 'goals.steps')}>
        {p.cuts_done > 0 && <p className="text-sm mb-1" style={{ color: 'var(--text-secondary)' }}>{t('goals.cutsDone', { v: money(p.cuts_done, lang) })}</p>}
        <ul className="flex flex-col">{steps.map((s, i) => <Step key={`${s.kind}|${s.ref || ''}`} s={s} first={!i} goal={g} plan={p} today={data.today} onData={onData} onReload={onReload} />)}</ul>
        {more > 0 && <button type="button" aria-expanded={all} onClick={() => setAll(x => !x)} className="btn btn-ghost btn-sm -ml-2 mt-1">{all ? t('goals.lessSteps') : t('goals.moreSteps', { n: more })}</button>}
      </Section>
    )}
    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('goals.weekly')}</p>
    {dropping && <Drop goal={g} onClose={() => setDropping(false)} onData={onData} />}
  </>);
}

const ICON = { claim: HandCoins, quote: FileText, cut: Scissors, sell: Briefcase, price: Percent };
/** Un paso → { title, effect, more }. */
function stepText(t, lang, s, plan) {
  const m = (v) => money(v, lang), name = s.party || t('goals.noName'), date = dayMonth(plan.date, lang);
  if (s.kind === 'claim') return s.need ? { title: t('goals.s_claimEmail', { v: m(s.amount), name }) } : { title: t('goals.s_claim', { v: m(s.amount), name }), effect: t(`goals.${s.counted ? 'e_claimCounted' : 'e_claimAdds'}`, { w: m(s.then) }) };
  if (s.kind === 'quote') return { title: t(`goals.${s.need === 'invoice' ? 's_quoteInvoice' : s.need === 'answer' ? 's_quoteAnswer' : 's_quote'}`, { v: m(s.amount), name }), effect: s.need === 'invoice' ? null : s.reaches ? t('goals.e_quoteReaches') : t('goals.e_quoteThen', { w: m(s.then) }), more: s.message && t('goals.quoteMessage', { m: s.message }) };
  if (s.kind === 'cut') return { title: s.reason === 'duplicate' ? t('goals.s_cutDup', { v: m(s.amount), name }) : t('goals.s_cutUp', { v: m(s.amount), x: m(s.extra), name, date }) };
  if (s.kind === 'price') return { title: t('goals.s_price', { n: s.pct }), effect: t('goals.e_price') };
  return { title: s.count ? t('goals.s_sell', { v: m(s.amount), n: s.count, t: m(s.typical) }) : t('goals.s_sellMonth', { v: m(s.amount), x: m(s.per_month) }), effect: s.bill > s.amount + 0.01 ? t('goals.sellBill', { v: m(s.bill) }) : null };
}

function Step({ s, first, goal, plan, today, onData, onReload }) {
  const { t, lang } = useLang();
  const { busy, error, setError, send } = useSend();
  const [email, setEmail] = useState('');
  const Icon = ICON[s.kind], x = stepText(t, lang, s, plan), name = s.party || t('goals.noName');
  const run = async (what, okText) => {
    const r = await send(() => goalsApi.step(goal.id, s.id, what), okText, onData);
    if (r.data?.error === 'step_closed' || r.data?.error === 'goal_closed') setTimeout(onReload, 2500); // se lee el aviso y se pone al día
  };
  const saveEmail = (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email.trim())) { setError(t('goals.eMail')); return; }
    send(() => ledgerApi.update(s.entry_id, { party_email: email.trim() }), 'emailSaved', onReload);
  };
  const quote = `/app/finanzas/facturas/presupuestos?open=${s.quote_id}`;
  const link = s.kind === 'price' ? [`/app/finanzas/prevision/decisiones?kind=price_change&pct=${s.pct}`, 'priceLink'] : s.need === 'invoice' ? [quote, 'doInvoice'] : s.need === 'answer' ? [quote, 'doAnswer'] : null;
  const small = { color: 'var(--text-secondary)' };
  return (
    <li className="py-3.5 flex gap-3" style={{ borderTop: first ? 'none' : '1px solid var(--border)' }}>
      <Icon size={17} className="shrink-0 mt-0.5" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
      <div className="flex-1 min-w-0 flex flex-col gap-1 text-sm break-words">
        <p className="font-medium" style={{ color: 'var(--text-primary)' }}>{x.title}</p>
        {x.effect && <p style={small}>{x.effect}</p>}
        {x.more && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{x.more}</p>}
        {s.can_do && s.unconfirmed_email && <p className="font-semibold" style={{ color: 'var(--warning)' }}>{t('goals.toConfirm', { to: s.to })}</p>}
        {s.call?.length > 0 && <div style={small}><p className="font-medium flex items-center gap-1.5 mt-1"><Phone size={13} aria-hidden="true" /> {t('goals.call')}</p><ul className="pl-4 list-disc">{s.call.map(c => <li key={c.name}>{t('goals.callOne', { name: c.name, date: isoDate(c.last, lang) })}</li>)}</ul></div>}
        {s.kind !== 'price' && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{s.due_on <= today ? t('goals.today') : t(s.kind === 'sell' || s.need === 'invoice' ? 'goals.billBefore' : 'goals.before', { date: dayMonth(s.due_on, lang) })}{s.status === 'asked' && s.can_do && ` · ${t('goals.waiting')}`}</p>}
        {s.need === 'email' && (
          <form onSubmit={saveEmail} noValidate className="flex flex-wrap gap-2 mt-1">
            <input type="email" className="input !w-auto flex-1 min-w-[11rem]" maxLength={160} value={email} onChange={(e) => setEmail(e.target.value)} aria-label={t('goals.emailOf', { name })} placeholder={t('goals.emailOf', { name })} />
            <button type="submit" disabled={busy} className="btn btn-secondary btn-sm">{t('goals.emailSave')}</button>
          </form>
        )}
        <div className="flex flex-wrap items-center gap-2 mt-1">
          {s.handled && <Badge tone="accent">{t('goals.handled')}</Badge>}
          {s.can_do && <button type="button" disabled={busy} onClick={() => run('do', s.kind === 'claim' ? 'didClaim' : 'didQuote')} aria-label={`${t('goals.do')}: ${x.title}`} className="btn btn-primary btn-sm"><Spin on={busy} icon={Check} /> {t('goals.do')}</button>}
          {link && <Link to={link[0]} className="btn btn-secondary btn-sm">{t(`goals.${link[1]}`)} <ArrowRight size={14} /></Link>}
          {s.kind === 'cut' && <button type="button" disabled={busy} onClick={() => run('done', 'didMark')} aria-label={`${t('goals.done')}: ${x.title}`} className="btn btn-secondary btn-sm"><Spin on={busy} icon={Check} /> {t('goals.done')}</button>}
          {s.id && !s.handled && <button type="button" disabled={busy} onClick={() => run('skip', 'didSkip')} aria-label={`${t('goals.skip')}: ${x.title}`} className="btn btn-ghost btn-sm"><X size={14} /> {t('goals.skip')}</button>}
        </div>
        <ErrorBox>{error}</ErrorBox>
      </div>
    </li>
  );
}

function Drop({ goal, onClose, onData }) {
  const { t } = useLang();
  const { busy, error, send } = useSend();
  return (
    <Modal title={t('goals.dropTitle')} onClose={onClose} footer={<><button type="button" onClick={onClose} className="btn btn-secondary">{t('common.cancel')}</button><button type="button" disabled={busy} onClick={() => send(() => goalsApi.drop(goal.id), 'dropped', (d) => { onClose(); onData(d); })} className="btn btn-danger"><Spin on={busy} icon={Trash2} /> {t('goals.drop')}</button></>}>
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('goals.dropText')}</p>
      {error && <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>}
    </Modal>
  );
}

/** Llegó el día: cuánto hay en el banco. */
function Ended({ goal, onDone }) {
  const { t, lang } = useLang();
  const [text, setText] = useState('');
  const { busy, error, setError, send } = useSend();
  const save = (e) => {
    e.preventDefault();
    const v = parseBalance(text);
    if (!Number.isFinite(v)) { setError(t('goals.eBalance')); document.getElementById('goal-end')?.focus(); return; }
    send(() => goalsApi.close(goal.id, v), null, (d) => onDone(d, v));
  };
  return (
    <Section>
      <form onSubmit={save} noValidate className="flex flex-col gap-3">
        <p className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>{t('goals.endText', { v: money(goal.amount, lang), date: dayMonth(goal.on_date, lang) })}</p>
        <Field label={t('goals.balanceQ')} htmlFor="goal-end"><input id="goal-end" className="input sm:max-w-xs" inputMode="text" value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <ErrorBox>{error}</ErrorBox>
        <button type="submit" disabled={busy} className="btn btn-primary self-start"><Spin on={busy} icon={Check} /> {t('goals.endBtn')}</button>
      </form>
    </Section>
  );
}

function Result({ last }) {
  const { t, lang } = useLang();
  const won = last.status === 'reached', Icon = won ? CheckCircle2 : PiggyBank;
  return (
    <section className="card p-4 sm:p-5 flex items-start gap-3" role="status">
      <Icon size={22} className="shrink-0 mt-0.5" style={{ color: won ? 'var(--positive)' : 'var(--accent-text)' }} aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>{t(`goals.r_${last.status}`, { v: last.closed_balance === null ? '' : money(last.closed_balance, lang) })}</p>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>{t('goals.rGoal', { v: money(last.amount, lang), date: dayMonth(last.on_date, lang) })}</p>
      </div>
    </section>
  );
}
