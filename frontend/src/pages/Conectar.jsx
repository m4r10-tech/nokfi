import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Loader2, ShieldCheck, ShieldAlert, Globe2, FlaskConical, Eye, Check, X, Link2Off, LogIn } from 'lucide-react';
import { useLang } from '../context/LangContext';
import { useAuth } from '../context/AuthContext';
import { oauthApi } from '../middleware/api';
import { apiErrorMessage } from '../middleware/errors';
import { useSeo } from '../seo/useSeo';
import Logo from '../components/Logo';
import { LangSwitch } from '../components/PublicChrome';
import { Field, Notice, ErrorBox } from '../components/ui';

/** Id de la petición pendiente (base64url del backend). Lo demás no se manda a la API. */
const REQ_RE = /^[A-Za-z0-9_-]{8,200}$/;
/** «1.000,50», «1000.5» o «1000» (como en Agentes). Lo que no es un número se envía tal cual: el servidor lo rechaza. */
const num = (s) => {
  let v = String(s).trim();
  if (!v) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(v)) v = v.replace(/\./g, '');
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) ? n : v;
};
const hostOf = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
/** ¿La página está dentro de un iframe? (clickjacking: entonces no se ofrece ningún botón). */
const framed = () => { try { return window.self !== window.top; } catch { return true; } };

/**
 * S20 (fase 9) — pantalla de permiso de «Conectar con un clic» (OAuth del MCP).
 * La abre GET /oauth/authorize con ?req=<id> (o ?error=<código> si la app no es válida).
 * Sin sesión, pide entrar y vuelve aquí con el mismo req (Login acepta ?next=/conectar?req=…).
 * Permitir/Denegar → POST …/approve|deny y vuelta a la app con window.location.assign.
 * No se prerenderiza ni se indexa. Contra el clickjacking: X-Frame-Options DENY y
 * frame-ancestors 'none' en Nginx (deploy/nginx-nokfi.conf) y, además, aquí no se pinta
 * ningún botón si la página está dentro de un marco.
 */
export default function Conectar() {
  const { t } = useLang();
  const { status, license } = useAuth();
  const [params] = useSearchParams();
  const reqId = params.get('req') || '';
  const screenError = params.get('error');
  const [state, setState] = useState({ phase: 'loading' }); // loading | ready | gone | failed | leaving
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [isFramed] = useState(() => (typeof window !== 'undefined' ? framed() : false));
  const titleRef = useRef(null);

  useSeo({ title: `${t('connect.metaTitle')} — Nokfi`, noindex: true });

  useEffect(() => {
    if (!isFramed) return;
    // Frame-busting: si el navegador lo deja, la página sale del marco.
    try { window.top.location.href = window.location.href; } catch { /* sandbox o bloqueado: ya no hay botones */ }
  }, [isFramed]);

  const load = useCallback(async () => {
    setState({ phase: 'loading' });
    const r = await oauthApi.request(reqId);
    if (r.ok) {
      const d = r.data;
      setForm({ levels: { ...d.levels }, max: '', name: d.agent_name || '' });
      setState({ phase: 'ready', data: d });
    } else if (r.status === 404) setState({ phase: 'gone' });
    else if (status === 'authenticated') setState({ phase: 'failed', result: r });
  }, [reqId, status]);

  const valid = !screenError && REQ_RE.test(reqId);
  useEffect(() => { if (valid && status === 'authenticated') load(); }, [valid, status, load]);
  useEffect(() => { titleRef.current?.focus(); }, [state.phase, status]);

  const leave = (to) => {
    setState(s => ({ ...s, phase: 'leaving', to }));
    window.location.assign(to);
  };

  const decide = async (allow) => {
    if (busy) return;
    setBusy(true); setError(null);
    const r = allow
      ? await oauthApi.approve(reqId, { levels: form.levels, max_amount: num(form.max), name: form.name.trim() })
      : await oauthApi.deny(reqId);
    setBusy(false);
    if (r.ok && r.data?.redirect_to) return leave(r.data.redirect_to);
    if (r.status === 404) return setState({ phase: 'gone' });
    const code = r.data?.error;
    if (code === 'too_many_connections') setError(t('connect.tooMany'));
    else if (code === 'invalid_input' && r.data.field === 'max_amount') setError(t('connect.badMax'));
    else if (code === 'invalid_input' && r.data.field === 'name') setError(t('connect.badName'));
    else setError(apiErrorMessage(t, r));
  };

  const h1 = (text) => (
    <h1 ref={titleRef} tabIndex={-1} className="text-xl font-semibold tracking-tight focus-target" style={{ color: 'var(--text-primary)' }}>{text}</h1>
  );
  const muted = { color: 'var(--text-secondary)' };

  let body;
  if (isFramed) {
    body = <>
      {h1(t('connect.framedTitle'))}
      <p className="text-sm mt-2" style={muted}>{t('connect.framedDesc')}</p>
      <a href={typeof window !== 'undefined' ? window.location.href : '/conectar'} target="_top" rel="noopener" className="btn btn-primary w-full mt-5">{t('connect.openTab')}</a>
    </>;
  } else if (!valid) {
    const unreachable = screenError === 'client_metadata_unreachable';
    body = <Problem icon={Link2Off} title={h1(t(unreachable ? 'connect.unreachableTitle' : screenError ? 'connect.badClientTitle' : 'connect.noRequestTitle'))}
      text={t(unreachable ? 'connect.unreachableDesc' : screenError ? 'connect.badClientDesc' : 'connect.goneDesc')} code={screenError} />;
  } else if (status === 'checking') {
    body = <Spinner label={t('common.loading')} />;
  } else if (status !== 'authenticated') {
    body = <>
      <div className="w-11 h-11 rounded-xl grid place-items-center mb-4" style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}><LogIn size={20} /></div>
      {h1(t('connect.loginTitle'))}
      <p className="text-sm mt-2" style={muted}>{t('connect.loginDesc')}</p>
      <Link to={`/login?next=${encodeURIComponent(`/conectar?req=${reqId}`)}`} className="btn btn-primary w-full mt-5">{t('connect.loginBtn')}</Link>
    </>;
  } else if (state.phase === 'gone') {
    body = <Problem icon={Link2Off} title={h1(t('connect.goneTitle'))} text={t('connect.goneDesc')} />;
  } else if (state.phase === 'failed') {
    body = <Problem icon={ShieldAlert} title={h1(t('connect.failedTitle'))} text={apiErrorMessage(t, state.result)} retry={load} />;
  } else if (state.phase === 'leaving') {
    body = <>
      {h1(t('connect.leavingTitle'))}
      <p className="text-sm mt-2 flex items-center gap-2" style={muted}><Loader2 size={15} className="animate-spin shrink-0" /> {t('connect.leavingDesc')}</p>
      <a href={state.to} className="btn btn-ghost w-full mt-5">{t('connect.leavingLink')}</a>
    </>;
  } else if (state.phase !== 'ready') {
    body = <Spinner label={t('common.loading')} />;
  } else {
    const d = state.data;
    const name = d.client.name || d.redirect_domain;
    const idHost = d.client.kind === 'cimd' ? hostOf(d.client.client_id) : '';
    const denyBtn = <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => decide(false)}><X size={16} /> {t('connect.deny')}</button>;
    const allowBtn = <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} {t('connect.allow')}</button>;
    body = (
      <form onSubmit={(e) => { e.preventDefault(); decide(true); }} noValidate className="flex flex-col gap-5">
        <div className="flex items-start gap-3">
          <ClientMark reqId={reqId} hasLogo={!!d.client.logo_uri} name={name} />
          <div className="min-w-0 flex-1">
            {h1(t('connect.title', { app: name }))}
            <p className="text-sm mt-1" style={muted}>{t('connect.account', { email: license?.email || '' })}</p>
          </div>
        </div>

        <div className="rounded-xl p-3.5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border-strong)' }}>
          <p className="text-xs font-medium flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}><Globe2 size={13} /> {t('connect.domainLabel')}</p>
          <p className="text-lg font-semibold break-all mt-0.5" style={{ color: 'var(--text-primary)' }} data-testid="redirect-domain">{d.redirect_domain}</p>
          <p className="text-xs mt-1" style={muted}>{t('connect.domainHint')}</p>
          <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>{idHost ? t('connect.idCimd', { host: idHost }) : t('connect.idDcr')}</p>
        </div>

        {d.test_mode && <Notice tone="warning" icon={FlaskConical}><strong>{t('connect.testTitle')}</strong> {t('connect.testDesc')}</Notice>}
        {d.read_only && <Notice tone="info" icon={Eye}><strong>{t('connect.readOnlyTitle')}</strong> {t('connect.readOnlyDesc')}</Notice>}

        <fieldset className="flex flex-col gap-3">
          <legend className="text-sm font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>{t('connect.whatTitle')}</legend>
          <p className="text-xs -mt-1" style={muted}>{d.read_only ? t('connect.whatReadOnly') : t('connect.whatDesc')}</p>
          {!d.read_only && (
            <ul className="text-xs flex flex-col gap-1" style={muted}>
              {[1, 2, 3].map(n => <li key={n}><strong style={{ color: 'var(--text-primary)' }}>{t(`dev.ag_l${n}`)}:</strong> {t(`connect.l${n}Desc`)}</li>)}
            </ul>
          )}
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2">
            {d.areas.map(a => (
              <Field key={a} label={t(`dev.ag_a_${a}`)} htmlFor={`cx-${a}`}>
                <select id={`cx-${a}`} className="input" value={form.levels[a]} disabled={d.read_only || busy}
                  onChange={e => setForm({ ...form, levels: { ...form.levels, [a]: Number(e.target.value) } })}>
                  {(d.read_only ? [1] : [1, 2, 3]).map(n => <option key={n} value={n}>{t(`dev.ag_l${n}`)}</option>)}
                </select>
              </Field>
            ))}
          </div>
        </fieldset>

        {!d.read_only && (
          <Field label={t('dev.ag_limit')} htmlFor="cx-max" hint={t('dev.ag_limitHint')}>
            <input id="cx-max" className="input" inputMode="decimal" autoComplete="off" value={form.max} disabled={busy} onChange={e => setForm({ ...form, max: e.target.value })} />
          </Field>
        )}
        <Field label={t('dev.ag_name')} htmlFor="cx-name" hint={t('connect.nameHint')}>
          <input id="cx-name" className="input" maxLength={60} autoComplete="off" value={form.name} disabled={busy} onChange={e => setForm({ ...form, name: e.target.value })} />
        </Field>

        {error && <ErrorBox>{error}</ErrorBox>}

        {/* Tanda 3: el orden del teclado sigue al que se ve. En móvil «Permitir» va arriba y en
            escritorio a la derecha; con flex-col-reverse el Tab llegaba antes a «Denegar» en móvil. */}
        <div className="flex flex-col gap-2 sm:hidden">{allowBtn}{denyBtn}</div>
        <div className="hidden sm:flex gap-2 justify-end">{denyBtn}{allowBtn}</div>
        <p className="text-xs flex items-start gap-1.5" style={{ color: 'var(--text-muted)' }}><ShieldCheck size={14} className="shrink-0 mt-px" /> {t('connect.footer')}</p>
      </form>
    );
  }

  return (
    <main className="min-h-[100dvh] flex flex-col items-center px-4 py-8 sm:py-12" style={{ background: 'var(--bg-base)' }}>
      <div className="w-full max-w-lg anim-enter">
        <div className="flex items-center justify-between gap-3 mb-6">
          <Logo size="md" />
          <LangSwitch />
        </div>
        <div className="rounded-2xl p-5 sm:p-8" style={{ background: 'var(--surface-1)', border: '1px solid var(--border)' }}>
          {body}
        </div>
      </div>
    </main>
  );
}

/**
 * Logo de la app si lo trae. Lo descarga el servidor de Nokfi y llega como data: URL: el navegador
 * no contacta con la web de la app (no le llega la IP) y la CSP sigue igual. Si no hay, su inicial.
 */
function ClientMark({ reqId, hasLogo, name }) {
  const [logo, setLogo] = useState(null);
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    if (!hasLogo) return undefined;
    let alive = true;
    oauthApi.logo(reqId).then((r) => { if (alive && r.ok && typeof r.data?.logo === 'string' && r.data.logo.startsWith('data:image/')) setLogo(r.data.logo); });
    return () => { alive = false; };
  }, [reqId, hasLogo]);
  const box = 'w-12 h-12 rounded-xl shrink-0 grid place-items-center overflow-hidden';
  if (logo && !broken) {
    return <span className={box} style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
      <img src={logo} alt="" width={40} height={40} onError={() => setBroken(true)} className="w-10 h-10 object-contain" />
    </span>;
  }
  return <span aria-hidden="true" className={`${box} text-lg font-semibold`} style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}>{String(name || '?').trim().charAt(0).toUpperCase() || '?'}</span>;
}

function Problem({ icon: Icon, title, text, code, retry }) {
  const { t } = useLang();
  return (
    <div className="flex flex-col items-start gap-2">
      <div className="w-11 h-11 rounded-xl grid place-items-center mb-2" style={{ background: 'var(--negative-soft)', color: 'var(--negative)' }}><Icon size={20} /></div>
      {title}
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{text}</p>
      {code && <code className="text-xs" style={{ color: 'var(--text-muted)' }}>{code}</code>}
      {retry && <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={retry}>{t('common.retry')}</button>}
    </div>
  );
}

function Spinner({ label }) {
  return (
    <p className="text-sm flex items-center gap-2 py-6 justify-center" role="status" style={{ color: 'var(--text-secondary)' }}>
      <Loader2 size={16} className="animate-spin" /> {label}
    </p>
  );
}
