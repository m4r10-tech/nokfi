import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, CheckCircle2, ChevronDown, Download } from 'lucide-react';
import { withdrawalApi } from '../middleware/api';
import { apiErrorMessage } from '../middleware/errors';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { PublicHeader, PublicFooter } from '../components/PublicChrome';
import { Section, Field, ErrorBox } from '../components/ui';
import ErrorState from '../components/ErrorState';
import { useSeo } from '../seo/useSeo';
import { EMAIL_REGEX } from '../utils/license';
import { eur, isoDate } from '../utils/money';
import { formatDate, formatDateTime } from '../utils/dates';

/**
 * /app/desistir — S24: desistir del contrato con Nokfi (art. 106 bis de la ley de consumidores).
 * Solo quien contrató como particular y en 14 días. Con la sesión iniciada se hace en el momento; sin ella, con un
 * formulario que llega al dueño de Nokfi. Un solo paso: qué contrato, el nombre y «Confirmar desistimiento».
 * Lo que se puede y lo que se devuelve lo decide el servidor (backend/services/withdrawals.js).
 */
const SUPPORT = 'soporte@nokfi.app';
const LOGIN = `/login?next=${encodeURIComponent('/app/desistir')}`;
const long = { day: 'numeric', month: 'long', year: 'numeric' };
const muted = { color: 'var(--text-secondary)' };

export default function Desistir() {
  const { t, lang } = useLang();
  const { status, connError, retryVerify, endSession, refreshLicense } = useAuth();
  const [data, setData] = useState(null); // { buyer, email, contracts }
  const [error, setError] = useState(null);
  const [done, setDone] = useState(null); // el acuse, o { form: true, email }
  const title = useRef(null);
  useSeo({ title: `${t('offer.wTitle')} — Nokfi`, noindex: true });

  const load = useCallback(async () => {
    setError(null);
    const r = await withdrawalApi.list();
    if (r.ok) setData(r.data); else setError(r);
  }, []);
  useEffect(() => { if (status === 'authenticated') load(); }, [status, load]);
  useEffect(() => { if (done) { title.current?.focus(); window.scrollTo(0, 0); } }, [done]);

  const withdraw = async (contract, name) => {
    const r = await withdrawalApi.withdraw(contract, name, lang);
    if (!r.ok) return r;
    setDone(r.data);
    // Sin plan, el servidor ya ha cerrado la sesión: aquí se cierra sin avisar de que «ha caducado».
    if (contract === 'plan') endSession(); else refreshLicense();
    return r;
  };
  const request = async (contract, name, email) => {
    const r = await withdrawalApi.request(contract, name, email, lang);
    if (r.ok) setDone({ form: true, email });
    return r;
  };

  let body;
  if (done) body = <Done done={done} />;
  else if (status === 'unreachable') body = <ErrorState offline={connError !== 'rate_limited'} message={t('errors.rate_limited')} onRetry={retryVerify} />;
  else if (status === 'unauthenticated') body = <Guest onSend={request} />;
  else if (error) body = <Section><ErrorBox>{apiErrorMessage(t, error)}</ErrorBox><button type="button" onClick={load} className="btn btn-secondary btn-sm mt-3">{t('common.retry')}</button></Section>;
  else if (!data) body = <p className="text-sm flex items-center gap-2" role="status" style={muted}><Loader2 size={15} className="animate-spin" /> {t('common.loading')}</p>;
  else if (data.contracts.length) body = <Section><Form options={data.contracts.map((c) => ({ ...c, label: c.plan ? t('withdraw.plan', { plan: c.plan.charAt(0).toUpperCase() + c.plan.slice(1) }) : t('withdraw.pack', { n: c.credits }) }))} email={data.email} onSend={withdraw} /></Section>;
  else body = <Nothing data={data} onSend={request} />;

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
      <PublicHeader />
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 pt-6 md:pt-10 pb-16 flex flex-col gap-4">
        <h1 ref={title} tabIndex={-1} className="text-2xl md:text-3xl font-semibold tracking-tight focus-target">{t(!done ? 'offer.wTitle' : done.form ? 'withdraw.gotIt' : 'offer.wDone')}</h1>
        {body}
        <Info />
      </main>
      <PublicFooter />
    </div>
  );
}

/** Sin sesión: entrar (se hace en el momento) o el formulario. */
function Guest({ onSend }) {
  const { t } = useLang();
  return (
    <>
      <p className="text-sm" style={muted}>{t('withdraw.guest')}</p>
      <Section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm">{t('withdraw.guestLogin')}</p>
        <Link to={LOGIN} className="btn btn-primary shrink-0">{t('landing.login')}</Link>
      </Section>
      <Section>
        <p className="text-sm mb-4">{t('withdraw.guestForm')}</p>
        <Form options={[{ id: 'plan', label: t('withdraw.myPlan') }, { id: 'pack', label: t('withdraw.aPack') }]} onSend={onSend} />
      </Section>
    </>
  );
}

/** Con sesión y nada de lo que desistir: por qué, y cómo dejar de pagar. */
function Nothing({ data, onSend }) {
  const { t } = useLang();
  const consumer = data.buyer === 'consumer';
  return (
    <>
      <Section className="text-sm flex flex-col gap-3">
        <p>{t(consumer ? 'withdraw.notOpen' : 'withdraw.notBusiness')}</p>
        <p style={muted}>{t('withdraw.cancelAnytime')}</p>
        <Link to="/app/configuracion?s=plan" className="btn btn-secondary self-start">{t('withdraw.goPlan')}</Link>
      </Section>
      {!consumer && (
        <details className="card p-4 sm:p-5 text-sm">
          <Summary>{t('withdraw.asConsumer')}</Summary>
          <div className="mt-4"><Form options={[{ id: 'plan', label: t('withdraw.myPlan') }, { id: 'pack', label: t('withdraw.aPack') }]} email={data.email} onSend={onSend} /></div>
        </details>
      )}
    </>
  );
}

/** Qué contrato, el nombre y adónde llega el acuse (`email` si ya se sabe). No se pregunta nada más. */
function Form({ options, email, onSend }) {
  const { t } = useLang();
  const [contract, setContract] = useState(options[0].id);
  const [form, setForm] = useState({ name: '', email: '' });
  const [bad, setBad] = useState(null); // 'name' | 'email'
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const inputs = { name: useRef(null), email: useRef(null) };
  const wrong = (field) => { setBad(field); inputs[field].current?.focus(); };
  const many = options.length > 1;
  const chosen = options.find((o) => o.id === contract);

  const submit = async (e) => {
    e.preventDefault();
    const to = email || form.email.trim();
    setBad(null); setError(null);
    if (form.name.trim().length < 2) return wrong('name');
    if (!EMAIL_REGEX.test(to)) return wrong('email');
    setBusy(true);
    const r = await onSend(contract, form.name, to);
    if (r.ok) return;
    setBusy(false);
    if (r.data?.error === 'name_required') wrong('name');
    else if (r.data?.error === 'invalid_email' && !email) wrong('email');
    else setError(r.data?.error === 'withdrawal_closed' ? t('withdraw.closed') : apiErrorMessage(t, r));
  };
  const field = (name, label, message, rest) => (
    <Field label={label} htmlFor={`wd-${name}`}>
      <input ref={inputs[name]} id={`wd-${name}`} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })}
        aria-invalid={bad === name || undefined} aria-describedby={bad === name ? `wd-${name}-e` : undefined} className="input" {...rest} />
      {bad === name && <p id={`wd-${name}-e`} role="alert" className="text-xs mt-1" style={{ color: 'var(--negative)' }}>{message}</p>}
    </Field>
  );

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 text-sm">
      <fieldset className="flex flex-col gap-2 min-w-0">
        <legend className="field-label">{t('withdraw.what')}</legend>
        {options.map((o) => {
          const on = many && o.id === contract;
          const text = <span className="flex-1 min-w-0 flex flex-col gap-1"><span className="font-semibold">{o.label}</span>{o.since && <Amounts c={o} />}</span>;
          return (
            <div key={o.id} className="rounded-xl p-3" style={{ border: `1px solid ${on ? 'var(--accent)' : 'var(--border)'}`, background: on ? 'var(--accent-soft)' : 'transparent' }}>
              {many ? <label className="flex items-start gap-3 cursor-pointer"><input type="radio" name="contract" checked={on} onChange={() => setContract(o.id)} className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--accent)]" />{text}</label> : text}
            </div>
          );
        })}
      </fieldset>
      <div className={email ? '' : 'grid sm:grid-cols-2 gap-3'}>
        {field('name', t('offer.name'), t('offer.e_name'), { autoComplete: 'name', maxLength: 80 })}
        {!email && field('email', t('offer.wEmail'), t('errors.invalid_email'), { type: 'email', autoComplete: 'email', maxLength: 160 })}
      </div>
      {email && <p className="break-words" style={muted}>{t('withdraw.receipt', { email })}</p>}
      {chosen.since && <What plan={contract === 'plan'} />}
      {error && <ErrorBox reveal>{error}</ErrorBox>}
      <button disabled={busy} className="btn btn-primary w-full sm:w-auto sm:self-start">{busy && <Loader2 size={15} className="animate-spin" />} {t('withdraw.confirm')}</button>
    </form>
  );
}

/** De un contrato: hasta cuándo se puede y cuánto se devuelve. */
function Amounts({ c }) {
  const { t, lang } = useLang();
  const line = (p) => t(p.kind === 'plan' ? 'withdraw.days' : 'withdraw.credits', { v: eur(p.paid / 100, lang), n: p.used, m: p.total });
  return (
    <>
      <span style={muted}>{t('withdraw.since', { a: formatDate(c.since, lang, long), b: isoDate(c.until, lang, long) })}</span>
      {(c.payments || []).map((p, i) => <span key={i} style={muted}>{line(p)}</span>)}
      <span className="font-medium">{c.refund === null ? t('withdraw.refundLater') : c.refund ? t('withdraw.refund', { v: eur(c.refund / 100, lang) }) : t('withdraw.refundNone')}</span>
    </>
  );
}

/** Qué pasa al confirmar. */
function What({ plan }) {
  const { t } = useLang();
  if (!plan) return <p style={muted}>{t('withdraw.packEnds')}</p>;
  return (
    <div className="flex flex-col gap-2" style={muted}>
      <p>{t('withdraw.planEnds')} <Link to="/app/configuracion?s=datos" className="link underline inline-flex items-center gap-1"><Download size={13} aria-hidden="true" />{t('withdraw.download')}</Link></p>
      <p>{t('withdraw.orCancel')} <Link to="/app/configuracion?s=plan" className="link underline">{t('withdraw.goPlan')}</Link></p>
    </div>
  );
}

function Done({ done }) {
  const { t, lang } = useLang();
  const by = isoDate(done.refund_by, lang, long);
  return (
    <Section>
      <div className="flex items-start gap-3 text-sm">
        <CheckCircle2 size={20} className="shrink-0" style={{ color: 'var(--positive)' }} aria-hidden="true" />
        <div className="min-w-0 flex-1 flex flex-col gap-2 break-words">
          {done.form ? <p>{t('withdraw.gotItText', { email: done.email, support: SUPPORT })}</p> : <>
            <p>{t('withdraw.ref', { at: formatDateTime(done.created_at, lang), ref: done.reference })}</p>
            <p className="font-medium">{done.refund === null ? t('withdraw.refundByLater', { d: by }) : done.refund ? t('withdraw.refundBy', { v: eur(done.refund / 100, lang), d: by }) : t('withdraw.refundNone')}</p>
            <p style={muted}>{t('withdraw.receipt', { email: done.email })}</p>
          </>}
        </div>
      </div>
    </Section>
  );
}

const Summary = ({ children }) => <summary className="cursor-pointer font-semibold flex items-center gap-2 list-none [&::-webkit-details-marker]:hidden"><ChevronDown size={15} className="shrink-0 -rotate-90 [details[open]>summary>&]:rotate-0" aria-hidden="true" /> {children}</summary>;

/** Su derecho y el modelo de formulario, con el texto oficial. Desde /pago llega con #info y ya abierto. */
function Info() {
  const { t, lang } = useLang();
  const box = useRef(null);
  const [direct] = useState(() => window.location.hash === '#info');
  const [open, setOpen] = useState(direct);
  const [r, setR] = useState(null);
  useEffect(() => { if (open) withdrawalApi.info(lang).then(setR); }, [open, lang]);
  useEffect(() => { if (direct && r) box.current?.scrollIntoView({ block: 'start' }); }, [direct, r]);
  return (
    <details ref={box} open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="card p-4 sm:p-5 text-sm scroll-mt-20" data-testid="withdraw-info">
      <Summary>{t('withdraw.info')}</Summary>
      <div className="mt-3 flex flex-col gap-4" style={muted}>
        {!r ? <Loader2 size={15} className="animate-spin" /> : !r.ok ? <ErrorBox>{apiErrorMessage(t, r)}</ErrorBox> : r.data.info.map((s) => (
          <div key={s.title} className={s.form ? 'rounded-xl p-3 sm:p-4' : ''} style={s.form ? { border: '1px solid var(--border)' } : undefined}>
            <h2 className="font-semibold mb-1.5" style={{ color: 'var(--text-primary)' }}>{s.title}</h2>
            {s.text.map((x) => <p key={x} className="mb-1.5 break-words">{x}</p>)}
          </div>
        ))}
      </div>
    </details>
  );
}
