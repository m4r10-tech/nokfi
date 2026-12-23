import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus, Target, Loader2, Check, Pencil, Trash2, AlertTriangle, Percent, UserPlus, UserMinus, Users, CalendarClock, Megaphone } from 'lucide-react';
import { decisionsApi } from '../../middleware/api';
import { apiErrorMessage, isConnectivityError } from '../../middleware/errors';
import { useLang } from '../../context/LangContext';
import { useToast } from '../../context/ToastContext';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import Skeleton from '../../components/Skeleton';
import { Section, Segmented, Field, Badge, Modal, ErrorBox, Notice } from '../../components/ui';
import { eur, num, isoDate } from '../../utils/money';
import { parseAmount } from '../../utils/parseAmount';

/**
 * S22 — ¿Acerté? (/app/finanzas/prevision/decisiones): se apunta un cambio, Nokfi dice lo que espera y a los
 * tres meses lo compara con las facturas. Las cuentas las hace el servidor (services/decisions.js); aquí, los textos.
 * ?kind=price_change&pct=5 (o amount=, client=) abre el formulario relleno.
 */
const KINDS = [['price_change', Percent], ['extra_income', UserPlus], ['lose_client', UserMinus], ['hire', Users], ['recurring_expense', CalendarClock], ['one_off_expense', Megaphone]];
const METRIC = { recurring_expense: 'spent' }; // las demás miran lo que se factura
const AMOUNT_LABEL = { hire: 'amountCost', one_off_expense: 'amountOnce' };
const CODE = { not_found: 'eGone', finished: 'eFinished', too_many: 'eMany' };
const FIELD = { pct: 'ePct', amount: 'eAmount', client: 'eClient', start_date: 'eStart', expected_monthly: 'eExpected', label: 'eName' };
const MAX_LABEL = 80;
const errorText = (t, r) => { const k = CODE[r.data?.error] || (r.data?.error === 'invalid_input' && FIELD[r.data.field]) || (r.data?.error === 'not_enough_data' && (r.data.metric === 'spent' ? 'noSpent' : 'noBilled')); return k ? t(`decisions.${k}`) : apiErrorMessage(t, r); };
const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
/** «900 €», y con céntimos solo si los hay. Siempre en positivo: «más» o «menos» lo dice la frase. */
const money = (v, lang) => eur(Math.abs(v), lang, { decimals: Number.isInteger(v) ? 0 : 2 });
const signed = (v, lang) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${money(v, lang)}`;
const byMetric = (metric, a, b) => (metric === 'spent' ? b : a);

export default function Decisions() {
  const { t } = useLang();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [failure, setFailure] = useState(null);
  const [open, setOpen] = useState(false);
  const title = useRef(null);
  const load = useCallback(async () => {
    setFailure(null);
    const r = await decisionsApi.list();
    if (r.ok) setData(r.data); else setFailure(r);
  }, []);
  useEffect(() => { load(); }, [load]);
  const adding = open || params.has('kind');
  const close = () => { setOpen(false); setParams({}, { replace: true }); title.current?.focus(); };
  const add = <button type="button" onClick={() => setOpen(true)} className="btn btn-primary btn-sm self-start"><Plus size={14} /> {t('decisions.add')}</button>;
  const acc = data?.accuracy;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Link to="/app/finanzas/prevision" className="btn btn-ghost btn-sm"><ArrowLeft size={15} /> {t('finance.tabForecast')}</Link>
        <h2 ref={title} tabIndex={-1} className="text-base font-semibold outline-none" style={{ color: 'var(--text-primary)' }}>{t('decisions.title')}</h2>
      </div>
      {failure ? <ErrorState offline={isConnectivityError(failure)} message={apiErrorMessage(t, failure)} onRetry={load} />
        : !data ? <div className="grid gap-3" aria-busy="true"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
        : (<>
          {adding ? <NewDecision key={params.toString()} data={data} initial={Object.fromEntries(params)} onCancel={close} onSaved={() => { close(); load(); }} />
            : !data.decisions.length ? <EmptyState icon={Target} title={t('decisions.cardTitle')} description={t('decisions.empty')}><button type="button" onClick={() => setOpen(true)} className="btn btn-primary btn-sm"><Plus size={14} /> {t('decisions.add')}</button></EmptyState> : add}
          {acc && <Notice icon={Target}>{t('decisions.acc', { n: acc.hits, total: acc.total })}{acc.bias && ` ${t(`decisions.b_${acc.bias.code}`, { p: acc.bias.pct ?? '' })}`}</Notice>}
          {data.decisions.map(d => <Decision key={d.id} d={d} onChanged={load} />)}
          {(adding || data.decisions.length > 0) && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('decisions.note')}</p>}
        </>)}
    </div>
  );
}

/** Lo que se espera al mes: más o menos, y cuánto. */
function Expected({ id, metric, sign, text, onSign, onText }) {
  const { t } = useLang();
  return (
    <Field label={t(`decisions.${byMetric(metric, 'expBilled', 'expSpent')}`)} htmlFor={id} hint={t('decisions.expHint')}>
      <div className="flex flex-wrap items-center gap-2">
        <Segmented label={t('decisions.expHint')} value={sign} onChange={onSign} options={[{ value: 1, label: t('decisions.more') }, { value: -1, label: t('decisions.less') }]} />
        <input id={id} className="input !w-32 flex-1" inputMode="decimal" value={text} onChange={(e) => onText(e.target.value)} />
      </div>
    </Field>
  );
}
const typed = (v) => String(Math.abs(v)).replace('.', ',');
const readExpected = ({ sign, text }) => { const v = parseAmount(text); return Number.isFinite(v) && v <= 1e7 ? (v === 0 ? 0 : v * sign) : null; };

function NewDecision({ data, initial, onCancel, onSaved }) {
  const { t, lang } = useLang();
  const toast = useToast();
  const pct = Number(initial.pct);
  const [kind, setKind] = useState(KINDS.some(([k]) => k === initial.kind) ? initial.kind : null);
  const [dir, setDir] = useState(pct < 0 ? -1 : 1);
  const [value, setValue] = useState(() => { const v = initial.kind === 'price_change' ? pct : Number(initial.amount); return v ? typed(v) : ''; });
  const [client, setClient] = useState(data.clients.some(c => c.key === initial.client) ? initial.client : '');
  const [start, setStart] = useState(data.today);
  const [own, setOwn] = useState(null); // lo que espera el dueño, si lo cambia
  const [name, setName] = useState('');
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);

  const metric = METRIC[kind] || 'billed', ready = !kind || data.ready[metric];
  const pick = (k) => { setKind(k); setValue(''); setOwn(null); setPlan(null); setError(null); };
  const v = parseAmount(value);
  // Lo escrito, listo para enviar; o el campo que falta.
  let body = null, missing = null;
  if (kind === 'price_change') { if (v > 0 && v <= (dir > 0 ? 200 : 100)) body = { kind, pct: v * dir }; else missing = 'pct'; }
  else if (kind === 'lose_client') { if (client) body = { kind, client }; else missing = 'client'; }
  else if (kind) { if (v > 0 && v <= 1e7) body = { kind, amount: v }; else missing = 'amount'; }
  if (body && !(start >= addDays(data.today, -30) && start <= addDays(data.today, 90))) { body = null; missing = 'start_date'; }
  const mine = own && readExpected(own);
  if (body) { body.start_date = start; if (own && mine !== null) body.expected_monthly = mine; }
  const key = body && ready ? JSON.stringify(body) : null;

  useEffect(() => {
    const id = ++seq.current;
    if (!key) { setPlan(null); return undefined; }
    const h = setTimeout(async () => {
      const r = await decisionsApi.preview(JSON.parse(key));
      if (id !== seq.current) return;
      if (r.ok) { setPlan(r.data); setError(null); } else { setPlan(null); setError(errorText(t, r)); }
    }, 250);
    return () => clearTimeout(h);
  }, [key, t]);

  const m = (x) => money(x, lang);
  const autoName = () => {
    const vars = { v: kind === 'price_change' ? num(v, lang) : m(v), name: data.clients.find(c => c.key === client)?.name };
    return t(`decisions.auto_${kind === 'price_change' ? (dir > 0 ? 'up' : 'down') : kind}`, vars).slice(0, MAX_LABEL).trim();
  };
  const fail = (field) => { setError(t(`decisions.${FIELD[field]}`)); document.getElementById(`dc-${field}`)?.focus(); };
  const save = async (e) => {
    e.preventDefault();
    if (missing) return fail(missing);
    if (own ? mine === null : plan?.suggested_monthly === null) return fail('expected_monthly');
    setBusy(true); setError(null);
    const r = await decisionsApi.create({ ...body, label: name.trim() || autoName() });
    setBusy(false);
    if (!r.ok) return setError(errorText(t, r));
    toast.success(t('decisions.saved', { date: isoDate(r.data.end_date, lang) }));
    onSaved();
  };
  const exp = plan?.expected_monthly;
  const known = !own || mine !== null; // si borra la cifra, no se enseña la de antes
  const shown = own || (plan && { sign: exp < 0 ? -1 : 1, text: exp === null ? '' : typed(exp) });

  return (
    <Section title={t('decisions.add')}>
      <form onSubmit={save} noValidate className="flex flex-col gap-4">
        <fieldset>
          <legend className="field-label">{t('decisions.kindQ')}</legend>
          <div className="grid sm:grid-cols-2 gap-2">
            {KINDS.map(([k, Icon]) => (
              <label key={k} className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 min-h-11 text-sm cursor-pointer" style={{ background: 'var(--surface-2)', color: 'var(--text-primary)', border: `1px solid ${kind === k ? 'var(--accent-text)' : 'var(--border)'}` }}>
                <input type="radio" name="dc-kind" checked={kind === k} onChange={() => pick(k)} className="w-4 h-4 shrink-0 accent-[var(--accent)]" />
                <Icon size={16} className="shrink-0" style={{ color: 'var(--accent-text)' }} /> <span className="min-w-0">{t(`decisions.k_${k}`)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {!ready && <Notice tone="warning" icon={AlertTriangle}>{t(`decisions.${byMetric(metric, 'noBilled', 'noSpent')}`)} <Link to="/app/finanzas/libro" className="underline">{t('decisions.toLedger')}</Link></Notice>}
        {kind && ready && (<>
          <div className="grid sm:grid-cols-2 gap-3">
            {kind === 'lose_client' ? (
              <Field label={t('decisions.client')} htmlFor="dc-client">
                <select id="dc-client" className="input" value={client} onChange={(e) => { setClient(e.target.value); setOwn(null); }}>
                  <option value="">{t('decisions.pickClient')}</option>
                  {data.clients.map(c => <option key={c.key} value={c.key}>{t('decisions.clientMonth', { name: c.name, v: m(c.monthly) })}</option>)}
                </select>
              </Field>
            ) : kind === 'price_change' ? (
              <Field label={t('decisions.pct')} htmlFor="dc-pct">
                <div className="flex flex-wrap items-center gap-2">
                  <Segmented label={t('decisions.k_price_change')} value={dir} onChange={(d) => { setDir(d); setOwn(null); }} options={[{ value: 1, label: t('decisions.up') }, { value: -1, label: t('decisions.down') }]} />
                  <input id="dc-pct" className="input !w-24 flex-1" inputMode="decimal" value={value} onChange={(e) => { setValue(e.target.value); setOwn(null); }} />
                </div>
              </Field>
            ) : (
              <Field label={t(`decisions.${AMOUNT_LABEL[kind] || 'amountMonth'}`)} htmlFor="dc-amount">
                <input id="dc-amount" className="input" inputMode="decimal" value={value} onChange={(e) => { setValue(e.target.value); if (!AMOUNT_LABEL[kind]) setOwn(null); }} />
              </Field>
            )}
            <Field label={t('decisions.from')} htmlFor="dc-start_date" hint={t('decisions.fromHint')}>
              <input id="dc-start_date" type="date" className="input" value={start} min={addDays(data.today, -30)} max={addDays(data.today, 90)} onChange={(e) => setStart(e.target.value)} />
            </Field>
          </div>

          {plan && (<>
            <div className="grid sm:grid-cols-2 gap-3">
              <Expected id="dc-expected_monthly" metric={metric} sign={shown.sign} text={shown.text} onSign={(sign) => setOwn({ ...shown, sign })} onText={(text) => setOwn({ ...shown, text })} />
              <Field label={t('decisions.name')} htmlFor="dc-label" hint={t('decisions.nameHint')}>
                <input id="dc-label" className="input" value={name} maxLength={MAX_LABEL} placeholder={autoName()} onChange={(e) => setName(e.target.value)} />
              </Field>
            </div>
            <div className="rounded-xl p-3.5 sm:p-4 flex flex-col gap-1.5 text-sm" style={{ background: 'var(--surface-2)', color: 'var(--text-secondary)' }} aria-live="polite">
              {exp !== null && known && <p className="font-medium" style={{ color: 'var(--text-primary)' }}>{t(`decisions.${own ? 'you' : 'nokfi'}${exp > 0 ? 'More' : exp < 0 ? 'Less' : 'Zero'}`, { v: m(exp), t: m(plan.expected_total) })}</p>}
              <p>{t(`decisions.base_${plan.metric}`, { v: m(plan.baseline_monthly), a: isoDate(plan.baseline_from, lang), b: isoDate(plan.baseline_to, lang) })}</p>
              {plan.cash_90 !== null && known && <p>{t(`decisions.cash${plan.cash_90 > 0 ? 'More' : plan.cash_90 < 0 ? 'Less' : 'Same'}`, { v: m(plan.cash_90) })} {t('decisions.cashNote')}</p>}
              {plan.notes.map(x => <p key={x.code} className="flex items-start gap-1.5" style={{ color: 'var(--warning)' }}><AlertTriangle size={14} className="mt-0.5 shrink-0" /> {t('decisions.few', { n: x.n })}</p>)}
            </div>
          </>)}
        </>)}
        <ErrorBox reveal>{error}</ErrorBox>
        <div className="flex flex-wrap gap-2">
          {kind && ready && <button type="submit" disabled={busy || (!missing && !plan)} className="btn btn-primary">{busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} {t('decisions.save')}</button>}
          <button type="button" onClick={onCancel} className="btn btn-secondary">{t('common.cancel')}</button>
        </div>
      </form>
    </Section>
  );
}

function hintText(t, lang, h) {
  if (h.code === 'client_stopped') return t('decisions.h_client_stopped', { name: h.name, v: money(h.monthly, lang) });
  if (h.code === 'client_new') return t('decisions.h_client_new', { name: h.name, n: h.pct, v: money(h.total, lang) });
  if (h.code === 'season') return t(`decisions.h_season${h.pct > 0 ? 'Up' : 'Down'}`, { n: Math.abs(h.pct) });
  return t('decisions.h_other_decision', { name: h.label });
}
/** «Menos de lo que esperabas» solo se entiende si esperabas más: al esperar una bajada se dice de otra forma. */
const verdictKey = (d, change) => (d.verdict === 'hit' ? 'v_hit' : d.expected_monthly > 0 ? `v_${d.verdict}` : d.verdict === 'less' ? 'v_dropMore' : change > 0 ? 'v_noDrop' : 'v_dropLess');

function Decision({ d, onChanged }) {
  const { t, lang } = useLang();
  const [step, setStep] = useState(null); // 'edit' | 'remove'
  const m = (x) => money(x, lang), date = (x) => isoDate(x, lang), done = d.status === 'done', end = d.steps[2];
  const sentence = (x, more, less, zero) => t(`decisions.${x > 0 ? more : x < 0 ? less : zero}`, { v: m(x) });
  return (
    <section className="card p-4 sm:p-5 flex flex-col gap-3" aria-label={d.label}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
        <h3 className="text-sm font-semibold break-words min-w-0" style={{ color: 'var(--text-primary)' }}>{d.label}</h3>
        <Badge tone={done ? 'accent' : d.started ? 'warning' : 'muted'}>{done ? t('decisions.sDone') : d.started ? t('decisions.sGoing') : t('decisions.sSoon', { date: date(d.start_date) })}</Badge>
      </div>
      {done && (end.no_data ? <p className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>{t(`decisions.noData_${d.metric}`)}</p> : (
        <div className="flex flex-col items-start gap-1.5">
          <p className="text-base sm:text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>{sentence(end.expected, 'expectedMore', 'expectedLess', 'expectedZero')} {sentence(end.change, 'gotMore', 'gotLess', 'gotZero')}</p>
          {d.verdict && <Badge tone={d.verdict === 'hit' ? 'positive' : 'muted'}>{t(`decisions.${verdictKey(d, end.change)}`)}</Badge>}
        </div>
      ))}
      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('decisions.since', { date: date(d.start_date) })} · {t(`decisions.base_${d.metric}`, { v: m(d.baseline_monthly), a: date(d.baseline_from), b: date(d.baseline_to) })}</p>
      <dl className="grid sm:grid-cols-3 gap-2">
        {d.steps.map(s => (
          <div key={s.months} className="rounded-xl px-3 py-2.5 sm:py-3 min-w-0 flex sm:block items-baseline justify-between gap-3" style={{ background: 'var(--surface-2)' }}>
            <dt className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(`decisions.step${s.months}`)}</dt>
            <dd className="sm:mt-0.5 min-w-0 text-right sm:text-left">
              <span className="block text-sm sm:text-base font-semibold tabular break-words" style={{ color: s.change === null ? 'var(--text-secondary)' : 'var(--text-primary)' }}>{!s.reached ? t('decisions.stepOn', { date: isoDate(s.date, lang, { day: 'numeric', month: 'short' }) }) : s.no_data ? t('decisions.stepNone') : signed(s.change, lang)}</span>
              <span className="block text-xs tabular" style={{ color: 'var(--text-secondary)' }}>{t('decisions.stepExp', { v: signed(s.expected, lang) })}</span>
            </dd>
          </div>
        ))}
      </dl>
      {!done && d.started && <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{d.steps[0].no_data && d.steps.every(s => !s.reached || s.no_data) && `${t(`decisions.noData_${d.metric}`)} `}{t('decisions.waiting', { date: date(d.end_date) })}</p>}
      {d.hints.length > 0 && (
        <div>
          <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>{t('decisions.hints')}</p>
          <ul className="mt-1 pl-4 list-disc flex flex-col gap-1 text-sm" style={{ color: 'var(--text-secondary)' }}>{d.hints.map((h, i) => <li key={i} className="break-words">{hintText(t, lang, h)}</li>)}</ul>
        </div>
      )}
      <div className="flex flex-wrap gap-2 -ml-2">
        {!done && <button type="button" onClick={() => setStep('edit')} className="btn btn-ghost btn-sm" aria-label={`${t('decisions.edit')}: ${d.label}`}><Pencil size={14} /> {t('decisions.edit')}</button>}
        <button type="button" onClick={() => setStep('remove')} className="btn btn-ghost btn-sm" aria-label={`${t('decisions.removeBtn')}: ${d.label}`}><Trash2 size={14} /> {t('decisions.removeBtn')}</button>
      </div>
      {step === 'edit' && <Edit d={d} onClose={() => setStep(null)} onChanged={onChanged} />}
      {step === 'remove' && <Remove d={d} onClose={() => setStep(null)} onChanged={onChanged} />}
    </section>
  );
}

function useSend(onDone) {
  const { t } = useLang();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const send = async (fn, ok) => {
    setBusy(true); setError(null);
    const r = await fn();
    setBusy(false);
    if (r.ok) { toast.success(t(ok)); onDone(); } else setError(errorText(t, r));
  };
  return { busy, error, setError, send };
}

function Edit({ d, onClose, onChanged }) {
  const { t } = useLang();
  const [label, setLabel] = useState(d.label);
  const [exp, setExp] = useState({ sign: d.expected_monthly < 0 ? -1 : 1, text: typed(d.expected_monthly) });
  const { busy, error, setError, send } = useSend(() => { onClose(); onChanged(); });
  const save = (e) => {
    e.preventDefault();
    const expected_monthly = readExpected(exp);
    if (!label.trim()) return setError(t('decisions.eName'));
    if (expected_monthly === null) return setError(t('decisions.eExpected'));
    return send(() => decisionsApi.update(d.id, { label: label.trim(), expected_monthly }), 'decisions.updated');
  };
  return (
    <Modal title={t('decisions.editTitle')} onClose={onClose} footer={<><button type="button" onClick={onClose} className="btn btn-secondary">{t('common.cancel')}</button><button type="submit" form="dc-edit" disabled={busy} className="btn btn-primary">{busy && <Loader2 size={15} className="animate-spin" />} {t('decisions.editSave')}</button></>}>
      <form id="dc-edit" onSubmit={save} noValidate className="flex flex-col gap-3">
        <Field label={t('decisions.name').replace(/ \(.*\)$/, '')} htmlFor="de-label"><input id="de-label" className="input" value={label} maxLength={MAX_LABEL} onChange={(e) => setLabel(e.target.value)} autoFocus /></Field>
        <Expected id="de-expected" metric={d.metric} sign={exp.sign} text={exp.text} onSign={(sign) => setExp(x => ({ ...x, sign }))} onText={(text) => setExp(x => ({ ...x, text }))} />
        <ErrorBox>{error}</ErrorBox>
      </form>
    </Modal>
  );
}

function Remove({ d, onClose, onChanged }) {
  const { t } = useLang();
  const { busy, error, send } = useSend(() => { onClose(); onChanged(); });
  return (
    <Modal title={t('decisions.removeTitle')} onClose={onClose} footer={<><button type="button" onClick={onClose} className="btn btn-secondary">{t('common.cancel')}</button><button type="button" disabled={busy} onClick={() => send(() => decisionsApi.remove(d.id), 'decisions.removed')} className="btn btn-danger">{busy ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />} {t('decisions.removeBtn')}</button></>}>
      <p className="text-sm break-words" style={{ color: 'var(--text-secondary)' }}>{t('decisions.removeText', { name: d.label })}</p>
      {error && <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>}
    </Modal>
  );
}
