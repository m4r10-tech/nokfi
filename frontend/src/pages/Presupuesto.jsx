import { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { Loader2, Download, CheckCircle2, AlertTriangle, Copy, Check, XCircle, MessageCircle, Mail, Phone, ChevronDown } from 'lucide-react';
import { dealsApi } from '../middleware/api';
import { apiErrorMessage } from '../middleware/errors';
import { useLang } from '../context/LangContext';
import { translate, loadLanguage } from '../i18n';
import { LANGUAGES } from '../i18n/languages';
import { useSeo } from '../seo/useSeo';
import { Section, Field, ErrorBox, Notice, Badge } from '../components/ui';
import { eur, isoDate, num } from '../utils/money';
import { localeOf } from '../utils/dates';
import { parseAmount } from '../utils/parseAmount';

/**
 * /app/presupuesto#<token> — S22: el cliente ve un presupuesto, pide otro precio y lo acepta, sin cuenta.
 * El token va en el # (no llega al servidor web ni a sus registros) y se manda en el cuerpo.
 * Manda la empresa que lo envía: Nokfi solo sale al pie. Los textos legales los pone el servidor,
 * que son los mismos que guarda firmados al aceptar.
 */
const long = { day: 'numeric', month: 'long', year: 'numeric' };
const FIELDS = ['name', 'email', 'tax_id', 'address', 'postal_code', 'city'];

export default function Presupuesto() {
  const app = useLang();
  const { hash } = useLocation();
  const token = hash.slice(1);
  const [lang, setLang] = useState(app.lang); // solo para esta página: no cambia el idioma guardado
  const [v, setV] = useState(null);
  const [state, setState] = useState('loading'); // loading | ready | invalid | closed | failed
  const [failure, setFailure] = useState(null);
  const [note, setNote] = useState(null);
  const title = useRef(null);
  const t = useCallback((k, vars) => translate(lang, k, vars), [lang]);
  useSeo({ title: v ? t('offer.from', { company: v.company.name }) : t('offer.meta'), noindex: true });
  useEffect(() => { const was = document.documentElement.lang; document.documentElement.lang = lang; return () => { document.documentElement.lang = was; }; }, [lang]);

  const load = useCallback(async (l) => {
    const r = await dealsApi.call('view', token, l ? { lang: l } : {});
    if (r.ok) { const next = l || r.data.lang; await loadLanguage(next).catch(() => {}); setLang(next); setV(r.data); setState('ready'); return; }
    setFailure(r);
    setState(s => (r.status === 404 ? (s === 'ready' ? 'closed' : 'invalid') : s === 'ready' ? s : 'failed'));
  }, [token]);
  useEffect(() => { setV(null); setNote(null); setState('loading'); load(); }, [load]);

  /** Manda algo y enseña cómo queda. → la respuesta; si el enlace ya no vale, la página lo dice. */
  const send = async (action, data) => {
    const r = await dealsApi.call(action, token, { lang, ...data });
    const view = r.data?.view;
    if (view) setV(view);
    if (r.status === 404) setState('closed');
    if (r.status === 409 && view) setNote(t('offer.changed')); else if (r.ok) setNote(null);
    return r;
  };
  // Al llegar a otra pantalla, el foco va a su título.
  const status = v?.status;
  const first = useRef(true);
  useEffect(() => { if (!status) return; if (first.current) { first.current = false; return; } title.current?.focus(); window.scrollTo(0, 0); }, [status, state === 'closed']); // eslint-disable-line react-hooks/exhaustive-deps

  const shell = (children) => (
    <main className="min-h-[100dvh] px-4 py-6 sm:py-10" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
      <div className="w-full max-w-2xl mx-auto flex flex-col gap-4 anim-enter">{children}</div>
    </main>
  );
  if (state === 'loading') return shell(<p className="text-sm flex items-center gap-2" role="status" style={{ color: 'var(--text-secondary)' }}><Loader2 size={15} className="animate-spin" /> {t('common.loading')}</p>);
  if (state === 'failed') return shell(<Section><h1 className="text-lg font-semibold mb-3">{t('offer.meta')}</h1><ErrorBox>{apiErrorMessage(t, failure)}</ErrorBox><button onClick={() => { setState('loading'); load(); }} className="btn btn-primary mt-3">{t('common.retry')}</button></Section>);
  if (state === 'invalid') return shell(<Section><h1 className="text-lg font-semibold">{t('offer.badTitle')}</h1><p className="text-sm mt-2" style={{ color: 'var(--text-secondary)' }}>{t('offer.badText')}</p></Section>);

  const company = v.company.name, at = (iso) => new Date(iso).toLocaleString(localeOf(lang), { ...long, hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid', timeZoneName: 'short' });
  const c = { t, lang, v, company, at, send, title, token, day: (s) => isoDate(s, lang, long), money: (n) => eur(n, lang), note, setNote };
  return shell(
    <>
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-[22px] sm:text-2xl font-semibold tracking-tight min-w-0 break-words flex-1" style={{ flexBasis: '14rem' }}>{t('offer.from', { company })}</h1>
          <select aria-label={t('offer.language')} value={lang} onChange={(e) => load(e.target.value)} className="input !w-auto !py-1.5">{LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}</select>
        </div>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('offer.number', { n: v.number, d: c.day(v.issue_date) })}{v.status === 'open' && state === 'ready' && <><br />{t('offer.until', { d: c.day(v.valid_until) })}</>}</p>
      </header>
      {state === 'closed' ? <End c={c} icon={AlertTriangle} title={t('offer.badTitle')}>{t('offer.closed', { company })}</End>
        : v.status === 'accepted' ? <Accepted c={c} />
        : v.status === 'withdrawn' ? <End c={c} icon={CheckCircle2} good title={t('offer.wDone')}><p>{t('offer.wDoneText', { name: v.withdrawn.name, at: at(v.withdrawn.at), company, d: c.day(v.withdrawn.refund_by) })}</p>{v.withdrawn.sent && <p>{t('offer.wSent', { email: v.withdrawn.email })}</p>}</End>
        : v.status === 'cancelled' ? <End c={c} icon={XCircle} title={t('offer.cancelTitle')}>{t('offer.cancelText', { company })}</End>
        : v.status === 'declined' ? <End c={c} icon={XCircle} title={t('offer.noTitle')}>{t('offer.noText', { company })}</End> : null}
      {state === 'ready' && <Items c={c} />}
      {state === 'ready' && v.status === 'open' && <Open c={c} />}
      <footer className="text-xs flex flex-col gap-2 pt-2" style={{ color: 'var(--text-muted)' }}>
        <p className="break-words"><strong className="font-semibold" style={{ color: 'var(--text-secondary)' }}>{company}</strong> · {[v.company.tax_id, [v.company.address, [v.company.postal_code, v.company.city].filter(Boolean).join(' ')].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</p>
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          {v.company.email && <a className="link tap-target inline-flex items-center gap-1.5" href={`mailto:${v.company.email}`}><Mail size={13} /> {v.company.email}</a>}
          {v.company.phone && <a className="link tap-target inline-flex items-center gap-1.5" href={`tel:${v.company.phone.replace(/\s/g, '')}`}><Phone size={13} /> {v.company.phone}</a>}
        </p>
        <p>{t('offer.made')}</p>
      </footer>
    </>
  );
}

function End({ c, icon: Icon, good, title, children }) {
  return (
    <Section>
      <div className="flex items-start gap-3">
        <Icon size={22} className="shrink-0 mt-0.5" style={{ color: good ? 'var(--positive)' : 'var(--warning)' }} />
        <div className="min-w-0 flex-1">
          <h2 ref={c.title} tabIndex={-1} className="text-lg font-semibold outline-none">{title}</h2>
          <div className="text-sm mt-1.5 flex flex-col gap-2 break-words" style={{ color: 'var(--text-secondary)' }}>{typeof children === 'string' ? <p>{children}</p> : children}</div>
        </div>
      </div>
    </Section>
  );
}

function Items({ c }) {
  const { t, lang, v, money } = c;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const pdf = async () => { setBusy(true); setError(null); const r = await dealsApi.pdf(c.token); setBusy(false); if (!r.ok) setError(apiErrorMessage(t, r)); };
  return (
    <Section title={t('offer.items')}>
      <ul className="flex flex-col text-sm">
        {v.lines.map((l, i) => (
          <li key={i} className="flex gap-3 py-2.5" style={{ borderTop: i ? '1px solid var(--border)' : 'none' }}>
            <span className="flex-1 min-w-0 break-words">{l.description}{l.discount_pct > 0 && <span className="block text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('offer.discount', { n: num(l.discount_pct, lang) })}</span>}</span>
            <span className="tabular text-right shrink-0" style={{ color: 'var(--text-secondary)' }}>{num(l.quantity, lang, 3)}{l.unit ? ` ${l.unit}` : ''} × {money(l.unit_price)}</span>
          </li>
        ))}
      </ul>
      {v.notes && <p className="text-sm whitespace-pre-wrap break-words mt-3 pt-3" style={{ color: 'var(--text-secondary)', borderTop: '1px solid var(--border)' }}>{v.notes}</p>}
      <button onClick={pdf} disabled={busy} className="btn btn-secondary btn-sm mt-3">{busy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} {t('offer.pdf')}</button>
      {error && <div className="mt-2"><ErrorBox>{error}</ErrorBox></div>}
    </Section>
  );
}

function Taxes({ c, o }) {
  const { t, lang, money } = c, re = o.taxes.reduce((s, g) => s + g.re_amount, 0);
  const row = (k, a, b) => <div key={k} className="flex justify-between gap-3"><dt>{a}</dt><dd className="tabular">{b}</dd></div>;
  return (
    <dl className="text-xs flex flex-col gap-1" style={{ color: 'var(--text-secondary)' }}>
      {row('b', t('offer.base'), money(o.base))}
      {o.taxes.map(g => row(g.vat_rate, t('offer.vat', { n: num(g.vat_rate, lang) }), money(g.amount)))}
      {re > 0 && row('re', t('offer.surcharge'), money(re))}
      {o.irpf_amount > 0 && row('i', t('offer.irpf'), `−${money(o.irpf_amount)}`)}
    </dl>
  );
}
const depositText = (c, o) => (!o.deposit ? c.t('offer.noDeposit') : c.t(o.deposit.pct === 100 ? 'offer.allFirst' : 'offer.withDeposit', { v: c.money(o.deposit.amount), d: c.day(o.deposit.due), r: c.money(o.deposit.rest) }));

function Open({ c }) {
  const { t, v, money, company } = c, many = v.options.length > 1;
  // Si la empresa ha dicho que sí a su propuesta, ese precio llega ya elegido: es el que viene a aceptar.
  const agreed = Math.max(0, v.options.map(o => !!o.agreed).lastIndexOf(true));
  const [n, setN] = useState(agreed);
  useEffect(() => { if (agreed) setN(agreed); }, [agreed]);
  const [form, setForm] = useState({ name: '', email: v.customer_email || '', tax_id: '', address: '', postal_code: '', city: '' });
  const p = v.proposal, sent = p?.status === 'pending';
  // Al enviar la propuesta su formulario desaparece: el foco va al aviso que la confirma, que está más arriba.
  const told = useRef(null), before = useRef(sent);
  useEffect(() => { if (sent && !before.current) told.current?.focus(); before.current = sent; }, [sent]);
  const pick = (i) => { setN(i); c.setNote(null); };
  return (
    <>
      {c.note && <Notice tone="warning" icon={AlertTriangle}><span role="alert">{c.note}</span></Notice>}
      {p && <div ref={told} tabIndex={-1} className="outline-none"><Notice tone={p.status === 'approved' ? 'positive' : 'info'} icon={MessageCircle}>{t(`offer.prop_${p.status}`, { company, v: money(p.total) })}</Notice></div>}
      <Section title={t(many ? 'offer.choose' : 'offer.price')}>
        <div role={many ? 'radiogroup' : undefined} aria-label={many ? t('offer.choose') : undefined} className="flex flex-col gap-2">
          {v.options.map((o, i) => {
            const on = i === n;
            const body = (
              <span className="flex-1 min-w-0 flex flex-col gap-1">
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="text-xl font-semibold tabular">{money(o.total)}</span>{o.saves > 0 && <Badge tone="positive">{t('offer.saves', { v: money(o.saves) })}</Badge>}</span>
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('offer.total')}</span>
                <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>{depositText(c, o)}</span>
              </span>
            );
            return (
              <div key={o.n} className="rounded-xl p-3 sm:p-4" style={{ border: `1px solid ${on && many ? 'var(--accent)' : 'var(--border)'}`, background: on && many ? 'var(--accent-soft)' : 'transparent' }}>
                {many ? <label className="flex items-start gap-3 cursor-pointer"><input type="radio" name="option" checked={on} onChange={() => pick(i)} className="mt-2 w-4 h-4 shrink-0 accent-[var(--accent)]" />{body}</label> : body}
                {on && <div className="mt-3 pt-3" style={{ borderTop: '1px solid var(--border)' }}><Taxes c={c} o={o} /></div>}
              </div>
            );
          })}
        </div>
      </Section>
      {(v.can_ask || v.can_propose) && <Haggle c={c} form={form} setForm={setForm} onOffer={setN} />}
      <Accept c={c} o={v.options[n] || v.options[0]} form={form} setForm={setForm} />
      <Decline c={c} />
    </>
  );
}

/** Qué campo está mal → { campo: texto }. `extra` = el resto de errores, en una línea. */
function useSend(c) {
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState(null);
  const [error, setError] = useState(null);
  const run = async (action, data) => {
    setBusy(true); setBad(null); setError(null);
    const r = await c.send(action, data);
    setBusy(false);
    if (r.status === 400 && [...FIELDS, 'total'].includes(r.data?.field)) setBad(r.data.field);
    else if (!r.ok && !r.data?.view && r.status !== 404) setError(apiErrorMessage(c.t, r));
    return r;
  };
  return { busy, bad, error, run };
}
function Input({ c, id, name, label, bad, form, setForm, ...rest }) {
  const wrong = bad === name, ref = useRef(null);
  useEffect(() => { if (wrong) ref.current?.focus(); }, [wrong]);
  return (
    <Field label={label} htmlFor={id}>
      <input ref={ref} id={id} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} aria-invalid={wrong || undefined} aria-describedby={wrong ? `${id}-e` : undefined} className="input" {...rest} />
      {wrong && <p id={`${id}-e`} role="alert" className="text-xs mt-1" style={{ color: 'var(--negative)' }}>{c.t(`offer.e_${name}`)}</p>}
    </Field>
  );
}
const Spin = ({ busy, icon: Icon }) => (busy ? <Loader2 size={15} className="animate-spin" /> : <Icon size={15} />);

function Haggle({ c, form, setForm, onOffer }) {
  const { t, v, company, money } = c, s = useSend(c), p = useSend(c);
  const [x, setX] = useState({ total: '', message: '' });
  const [answer, setAnswer] = useState(null);
  const ask = async (e) => {
    e.preventDefault(); setAnswer(null);
    const r = await s.run('ask', { total: parseAmount(x.total) });
    if (!r.ok) return;
    if (r.data.result === 'max') return setAnswer(null); // lo dice el bloque de la propuesta
    const o = r.data.view.options[r.data.n], seen = v.options.length > r.data.n;
    setAnswer(seen || !o.deposit ? t('offer.already', { v: money(o.total) }) : t('offer.offered', { v: money(o.total), d: money(o.deposit.amount) }));
    onOffer(r.data.n); setX({ ...x, total: '' });
  };
  const propose = async (e) => { e.preventDefault(); await p.run('propose', { total: parseAmount(x.total), message: x.message, name: form.name, email: form.email }); };
  return (
    <Section title={t(v.can_ask ? 'offer.askTitle' : 'offer.propTitle', { company })}>
      <div aria-live="polite" className={answer || v.can_propose ? 'mb-3 flex flex-col gap-2' : ''}>
        {answer && <Notice tone="positive" icon={MessageCircle}>{answer}</Notice>}
        {v.can_propose && <Notice icon={MessageCircle}>{t('offer.max', { company })}</Notice>}
      </div>
      {v.can_ask ? (
        <form onSubmit={ask} noValidate className="flex flex-col gap-3">
          <Input c={c} id="of-ask" name="total" label={t('offer.askLabel')} bad={s.bad} form={x} setForm={setX} type="text" inputMode="decimal" autoComplete="off" />
          {s.error && <ErrorBox>{s.error}</ErrorBox>}
          <button disabled={s.busy} className="btn btn-secondary self-start"><Spin busy={s.busy} icon={MessageCircle} /> {t('offer.askBtn')}</button>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('offer.askAuto', { company })}</p>
        </form>
      ) : (
        <form onSubmit={propose} noValidate className="flex flex-col gap-3">
          <Input c={c} id="of-ptotal" name="total" label={t('offer.propTotal')} bad={p.bad} form={x} setForm={setX} type="text" inputMode="decimal" autoComplete="off" />
          <div className="grid sm:grid-cols-2 gap-3">
            <Input c={c} id="of-pname" name="name" label={t('offer.name')} bad={p.bad} form={form} setForm={setForm} autoComplete="name" maxLength={160} />
            <Input c={c} id="of-pemail" name="email" label={t('offer.email')} bad={p.bad} form={form} setForm={setForm} type="email" autoComplete="email" maxLength={160} />
          </div>
          <Field label={t('offer.propMsg')} htmlFor="of-pmsg"><textarea id="of-pmsg" value={x.message} onChange={(e) => setX({ ...x, message: e.target.value })} maxLength={1000} rows={3} className="input !h-auto py-2" /></Field>
          {p.error && <ErrorBox>{p.error}</ErrorBox>}
          <button disabled={p.busy} className="btn btn-secondary self-start"><Spin busy={p.busy} icon={MessageCircle} /> {t('offer.propBtn')}</button>
        </form>
      )}
    </Section>
  );
}

const Summary = ({ children }) => <summary className="cursor-pointer font-semibold py-1.5 flex items-center gap-2 list-none [&::-webkit-details-marker]:hidden" style={{ color: 'var(--text-primary)' }}><ChevronDown size={15} className="shrink-0 -rotate-90 [details[open]>summary>&]:rotate-0" /> {children}</summary>;
function Info({ list }) {
  const block = (s, i) => <div key={i}><h3 className="font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>{s.title}</h3>{s.text.map((x, j) => <p key={j} className="mb-1.5 break-words">{x}</p>)}</div>;
  return (
    <div className="flex flex-col gap-3 text-sm" style={{ color: 'var(--text-secondary)' }}>
      {list.filter(s => !s.form).map(block)}
      {list.filter(s => s.form).map((s, i) => <details key={i}><Summary>{s.title}</Summary><div className="mt-1">{s.text.map((x, j) => <p key={j} className="mb-1.5 break-words">{x}</p>)}</div></details>)}
    </div>
  );
}

function Accept({ c, o, form, setForm }) {
  const { t, v, money } = c, s = useSend(c);
  const [early, setEarly] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const extra = o.needs_tax_id ? { tax_id: form.tax_id, address: form.address, postal_code: form.postal_code, city: form.city } : {};
    await s.run('accept', { option: o.n, total: o.total, name: form.name, email: form.email, ...extra, ...(v.start_early ? { start_early: early } : {}) });
  };
  const input = (name, label, rest) => <Input c={c} id={`of-${name}`} name={name} label={t(`offer.${label}`)} bad={s.bad} form={form} setForm={setForm} maxLength={160} {...rest} />;
  return (
    <>
      {v.info && (
        <Section title={t('offer.readFirst')}>
          <Info list={v.info} />
          {v.info_es && <details className="mt-3 pt-3 text-sm" style={{ borderTop: '1px solid var(--border)' }}><Summary>{t('offer.inSpanish')}</Summary><div className="mt-2" lang="es"><Info list={v.info_es} /></div></details>}
        </Section>
      )}
      <Section title={t('offer.acceptTitle')}>
        <form onSubmit={submit} noValidate className="flex flex-col gap-3">
          <div className="grid sm:grid-cols-2 gap-3">
            {input('name', 'name', { autoComplete: 'name' })}
            {input('email', 'email', { type: 'email', autoComplete: 'email' })}
          </div>
          {o.needs_tax_id && (
            <fieldset className="grid sm:grid-cols-2 gap-3">
              <legend className="field-label">{t('offer.billing')}</legend>
              {input('tax_id', 'taxId', { autoComplete: 'off', maxLength: 20 })}
              {input('address', 'address', { autoComplete: 'street-address' })}
              {input('postal_code', 'postal', { autoComplete: 'postal-code', maxLength: 12 })}
              {input('city', 'city', { autoComplete: 'address-level2' })}
            </fieldset>
          )}
          {v.start_early && <label className="flex items-start gap-2.5 text-sm cursor-pointer" style={{ color: 'var(--text-secondary)' }}><input type="checkbox" checked={early} onChange={(e) => setEarly(e.target.checked)} className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--accent)]" /><span>{v.text.start_early}</span></label>}
          <div className="rounded-xl p-3 sm:p-4 flex flex-col gap-1" style={{ background: 'var(--surface-2)' }}>
            <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>{t('offer.youAccept')}</p>
            <p className="text-sm break-words">{v.lines.map(l => l.description).join(' · ')}</p>
            <p className="text-lg font-semibold tabular">{money(o.total)} <span className="text-xs font-normal" style={{ color: 'var(--text-secondary)' }}>{t('offer.total')}</span></p>
            <p className="text-sm font-medium">{depositText(c, o)}</p>
          </div>
          {s.error && <ErrorBox reveal>{s.error}</ErrorBox>}
          <button disabled={s.busy} className="btn btn-primary w-full !h-auto min-h-[48px] py-2"><Spin busy={s.busy} icon={Check} /> {v.text.accept}</button>
        </form>
      </Section>
    </>
  );
}

function Decline({ c }) {
  const { t, company } = c, s = useSend(c);
  const [sure, setSure] = useState(false);
  if (!sure) return <button onClick={() => setSure(true)} className="btn btn-ghost btn-sm self-center">{t('offer.decline')}</button>;
  return (
    <Section>
      <p className="text-sm mb-3">{t('offer.declineSure', { company })}</p>
      {s.error && <div className="mb-3"><ErrorBox>{s.error}</ErrorBox></div>}
      <div className="flex flex-wrap gap-2">
        <button autoFocus onClick={() => setSure(false)} className="btn btn-secondary btn-sm">{t('offer.back')}</button>
        <button disabled={s.busy} onClick={() => s.run('decline')} className="btn btn-danger btn-sm">{t('offer.declineYes')}</button>
      </div>
    </Section>
  );
}

function CopyRow({ c, label, value, raw = value }) {
  const [done, setDone] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(raw); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* sin portapapeles: se puede seleccionar */ } };
  return (
    <div className="flex items-center gap-3 py-1.5">
      <div className="flex-1 min-w-0"><p className="text-xs" style={{ color: 'var(--text-muted)' }}>{label}</p><p className="text-sm font-medium tabular break-words select-all">{value}</p></div>
      <button onClick={copy} className="btn btn-secondary btn-sm shrink-0" aria-label={`${c.t('offer.copy')}: ${label}`}>{done ? <Check size={14} /> : <Copy size={14} />} <span aria-live="polite">{c.t(done ? 'offer.copied' : 'offer.copy')}</span></button>
    </div>
  );
}

function Accepted({ c }) {
  const { t, v, company, money, day } = c, a = v.accepted, d = a.deposit, w = v.withdraw;
  return (
    <>
      <End c={c} icon={CheckCircle2} good title={t('offer.okTitle')}>
        <p>{t('offer.okText', { name: a.name, at: c.at(a.at), v: money(a.total) })}</p>
        <p>{t(a.sent ? 'offer.okSent' : 'offer.okUnsent', { email: a.email })}</p>
      </End>
      <Section title={t('offer.next')}>
        <div className="text-sm flex flex-col gap-2">
          {!d ? <p>{t('offer.nextNone', { company })}</p> : d.paid ? <p>{t('offer.nextPaid', { company, v: money(d.amount) })}</p> : <>
            <p className="font-medium">{t('offer.nextPay', { v: money(d.amount), d: day(d.due) })}</p>
            <div className="rounded-xl px-3 py-1.5" style={{ background: 'var(--surface-2)' }}>
              <CopyRow c={c} label="IBAN" value={d.iban.replace(/(.{4})/g, '$1 ').trim()} raw={d.iban} />
              <CopyRow c={c} label={t('offer.concept')} value={d.concept} />
            </div>
            <p style={{ color: 'var(--text-secondary)' }}>{t('offer.notInvoice')}</p>
          </>}
          {d && d.rest > 0 && <p style={{ color: 'var(--text-secondary)' }}>{t('offer.nextRest', { v: money(d.rest) })}</p>}
        </div>
      </Section>
      {w?.open && <Withdraw c={c} a={a} w={w} />}
    </>
  );
}

/** Desistir: el botón se ve durante todo el plazo, sin preguntar por qué, y con un solo paso para confirmarlo. */
function Withdraw({ c, a, w }) {
  const { t, v, company } = c, s = useSend(c);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: a.name, email: a.email });
  return (
    <Section title={t('offer.wTitle')}>
      <p className="text-sm mb-3" style={{ color: 'var(--text-secondary)' }}>{w.until ? t('offer.wUntil', { d: c.day(w.until) }) : t('offer.wOpen')}</p>
      {!open ? <button onClick={() => setOpen(true)} className="btn btn-secondary">{v.text.withdraw}</button> : (
        <form onSubmit={(e) => { e.preventDefault(); s.run('withdraw', form); }} noValidate className="flex flex-col gap-3">
          <p className="text-sm break-words">{t('offer.wContract', { n: v.number, company, at: c.at(a.at) })}</p>
          <div className="grid sm:grid-cols-2 gap-3">
            <Input c={c} id="of-wname" name="name" label={t('offer.name')} bad={s.bad} form={form} setForm={setForm} autoComplete="name" maxLength={160} />
            <Input c={c} id="of-wemail" name="email" label={t('offer.wEmail')} bad={s.bad} form={form} setForm={setForm} type="email" autoComplete="email" maxLength={160} />
          </div>
          {s.error && <ErrorBox reveal>{s.error}</ErrorBox>}
          <div className="flex flex-wrap gap-2">
            <button disabled={s.busy} className="btn btn-primary"><Spin busy={s.busy} icon={Check} /> {v.text.confirm}</button>
            <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost">{t('offer.back')}</button>
          </div>
        </form>
      )}
    </Section>
  );
}
