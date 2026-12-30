import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, AtSign, Copy, Download, KeyRound, Loader2, Mail, Plug, ShieldCheck, Smartphone, Unplug, Webhook } from 'lucide-react';
import { securityApi } from '../middleware/api';
import { apiErrorMessage } from '../middleware/errors';
import { saveBlob } from '../middleware/exports/model';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { emailTexts } from '../i18n/paginas/correo';
import { useToast } from '../context/ToastContext';
import { formatDate } from '../utils/dates';
import { EMAIL_REGEX } from '../utils/license';
import { Section, Modal, ErrorBox, Notice, Badge, Field } from './ui';
import ConfirmModal from './dev/ConfirmModal';

/**
 * S24 — Configuración › Seguridad: la verificación en dos pasos y lo que entra en la cuenta sin contraseña.
 * Los dos bloques pintan lo que dice GET /security; `onChanged` lo vuelve a pedir.
 */
const FEW_CODES = 3;
const soft = { color: 'var(--text-secondary)' }, muted = { color: 'var(--text-muted)' };

export function TwoFactorSection({ status, onChanged }) {
  const { t, lang } = useLang();
  const [doing, setDoing] = useState(null); // 'on' | 'codes' | 'off'
  const close = () => { setDoing(null); onChanged(); };
  const left = t('config.twoFactor.left', { n: status.codes_left });

  return (
    <Section title={t('config.twoFactor.title')} aside={status.enabled && <Badge tone="positive"><ShieldCheck size={12} /> {t('config.twoFactor.on')}</Badge>}>
      <div className="flex flex-col gap-3">
        {status.enabled ? (
          <>
            <p className="text-sm" style={soft}>{t('config.twoFactor.since', { date: formatDate(status.since, lang) })}</p>
            {status.codes_left > FEW_CODES ? <p className="text-sm" style={soft}>{left}</p> : <Notice tone="warning" icon={AlertTriangle}>{left}</Notice>}
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setDoing('codes')} className="btn btn-secondary btn-sm">{t('config.twoFactor.newCodes')}</button>
              <button type="button" onClick={() => setDoing('off')} className="btn btn-danger btn-sm">{t('config.twoFactor.turnOff')}</button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm" style={soft}>{t('config.twoFactor.off')}</p>
            <p className="text-sm" style={soft}>{t('config.twoFactor.app')}</p>
            <button type="button" onClick={() => setDoing('on')} className="btn btn-primary self-start"><ShieldCheck size={16} /> {t('config.twoFactor.turnOn')}</button>
          </>
        )}
        <p className="text-xs" style={muted}>{t('config.twoFactor.noAsk')}</p>
      </div>
      {doing && <TwoFactorModal doing={doing} onClose={close} />}
    </Section>
  );
}

/** El email con el que se entra. Cambia cuando se confirma desde el nuevo (/app/correo). `waiting`: el que falta por confirmar. */
export function AccountEmailSection({ waiting, twoFactor, onChanged }) {
  const { lang } = useLang(), tx = emailTexts(lang);
  const { license } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <Section title={tx('settings.title')}>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm break-all min-w-0" style={{ color: 'var(--text-primary)' }}>{license?.email}</p>
          <button type="button" onClick={() => setOpen(true)} className="btn btn-secondary btn-sm"><AtSign size={14} /> {tx('settings.change')}</button>
        </div>
        {waiting && <Notice icon={Mail}><span className="[overflow-wrap:anywhere]">{tx('settings.waiting', { email: waiting.email })}</span></Notice>}
      </div>
      {open && <EmailModal twoFactor={twoFactor} onClose={() => setOpen(false)} onSent={() => { setOpen(false); onChanged(); }} />}
    </Section>
  );
}

const EMAIL_ERRORS = { invalid_email: 'invalid', same_email: 'same', email_change_limit: 'limit', email_failed: 'failed', email_unavailable: 'failed' };
function EmailModal({ twoFactor, onClose, onSent }) {
  const { t, lang } = useLang(), tx = emailTexts(lang);
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!EMAIL_REGEX.test(email.trim())) { setError(tx('settings.invalid')); return; }
    setBusy(true); setError(null);
    const res = await securityApi.changeEmail(email.trim(), password, code);
    setBusy(false);
    if (res.ok && res.data.success) { toast.success(tx('settings.sent', { email: res.data.email_change.email })); onSent(); return; }
    const why = res.data.error;
    setError(EMAIL_ERRORS[why] ? tx(`settings.${EMAIL_ERRORS[why]}`) : why === 'invalid_credentials' ? t('config.wrongPassword') : apiErrorMessage(t, res));
  };
  return (
    <Modal title={tx('settings.title')} onClose={() => { if (!busy) onClose(); }} footer={<>
      <button type="button" onClick={onClose} disabled={busy} className="btn btn-secondary">{t('common.cancel')}</button>
      <button type="submit" form="account-email" disabled={busy || !email.trim() || !password || (twoFactor && code.replace(/\s/g, '').length < 6)} className="btn btn-primary">{busy && <Loader2 size={15} className="animate-spin" />} {tx('settings.send')}</button>
    </>}>
      <form id="account-email" onSubmit={submit} noValidate className="flex flex-col gap-3">
        <p className="text-sm" style={soft}>{tx('settings.text')}</p>
        <Field label={tx('settings.new')} htmlFor="account-email-new">
          <input id="account-email-new" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} autoFocus maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
        </Field>
        <Field label={t('config.currentPassword')} htmlFor="account-email-password">
          <input id="account-email-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="input" />
        </Field>
        {twoFactor && (
          <Field label={t('config.twoFactor.anyCode')} htmlFor="account-email-code">
            <input id="account-email-code" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value.slice(0, 30))} className="input" />
          </Field>
        )}
        {error && <ErrorBox reveal>{error}</ErrorBox>}
      </form>
    </Modal>
  );
}

/**
 * Activarla ('on'): contraseña → QR y primer código → códigos de recuperación.
 * Códigos nuevos ('codes'): contraseña y código → códigos. Quitarla ('off'): contraseña y código.
 */
function TwoFactorModal({ doing, onClose }) {
  const { t } = useLang();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [setup, setSetup] = useState(null); // { uri, secret, qr }
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState(null); // recién creados: solo se enseñan aquí
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const copy = useCopy();
  const step = codes ? 'save' : setup ? 'scan' : 'start';
  const touch = window.matchMedia('(pointer: coarse)').matches; // en el móvil, que el teclado no tape «Abrir en mi app»

  const send = () => {
    if (doing === 'on') return setup ? securityApi.enable(code) : securityApi.setup(password);
    return doing === 'codes' ? securityApi.newCodes(password, code) : securityApi.disable(password, code);
  };
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(null);
    const res = await send();
    setBusy(false);
    if (res.ok) {
      if (res.data.codes) setCodes(res.data.codes);
      else if (res.data.qr) setSetup(res.data);
      else { toast.success(t('config.twoFactor.turnedOff')); onClose(); }
      return;
    }
    const why = res.data.error;
    if (why === 'two_factor_on' || why === 'two_factor_off') { onClose(); return; } // ya se había cambiado desde otra pestaña
    if (why === 'two_factor_expired') { setSetup(null); setCode(''); }
    setError(why === 'invalid_credentials' ? t('config.wrongPassword') : apiErrorMessage(t, res));
  };
  /** No se cierra a mitad de un envío ni con los códigos sin guardar: se quedaría activada y sin que nadie los haya visto. */
  const close = () => {
    if (busy) return;
    if (step === 'save') {
      if (!saved) { setError(t('config.twoFactor.saveFirst')); return; }
      if (doing === 'on') toast.success(t('config.twoFactor.turnedOn'));
    }
    onClose();
  };

  const digits = code.replace(/\s/g, '');
  const ready = step === 'scan' ? /^\d{6}$/.test(digits) : password && (doing === 'on' || digits.length >= 6);
  const title = step === 'save' ? 'codesTitle' : { on: 'setupTitle', codes: 'newCodes', off: 'offTitle' }[doing];
  const cta = doing === 'on' && !setup ? t('common.continue') : t(`config.twoFactor.${{ on: 'turnOn', codes: 'newCodes', off: 'turnOff' }[doing]}`);

  return (
    <Modal title={t(`config.twoFactor.${title}`)} onClose={close} footer={step === 'save' ? (
      <button type="button" onClick={close} className="btn btn-primary">{t('config.twoFactor.done')}</button>
    ) : <>
      <button type="button" onClick={close} className="btn btn-secondary">{t('common.cancel')}</button>
      <button type="submit" form="two-factor" disabled={busy || !ready} className={`btn ${doing === 'off' ? 'btn-danger' : 'btn-primary'}`}>
        {busy && <Loader2 size={15} className="animate-spin" />} {cta}
      </button>
    </>}>
      {step === 'save' ? <SaveCodes codes={codes} saved={saved} onSaved={(v) => { setSaved(v); setError(null); }} /> : (
        <form id="two-factor" onSubmit={submit} className="flex flex-col gap-3">
          {step === 'start' ? (
            <>
              <p className="text-sm" style={soft}>{t(`config.twoFactor.${{ on: 'setupPassword', codes: 'newCodesText', off: 'offText' }[doing]}`)}</p>
              <Field label={t('config.currentPassword')} htmlFor="two-factor-password">
                <input id="two-factor-password" type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} className="input" />
              </Field>
              {doing !== 'on' && (
                <Field label={t('config.twoFactor.anyCode')} htmlFor="two-factor-code">
                  <input id="two-factor-code" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value.slice(0, 30))} className="input" />
                </Field>
              )}
            </>
          ) : (
            <Step focus={touch}>
              <p className="text-sm" style={soft}>{t('config.twoFactor.scan')}</p>
              {/* El QR trae su propio fondo blanco: también se lee con el tema oscuro. */}
              <img src={setup.qr} alt={t('config.twoFactor.qrAlt')} width="208" height="208" className="self-center rounded-lg" />
              <a href={setup.uri} className="btn btn-secondary btn-sm self-center md:hidden"><Smartphone size={14} /> {t('config.twoFactor.openApp')}</a>
              <div>
                <p className="text-xs mb-1.5" style={muted}>{t('config.twoFactor.manual')}</p>
                <div className="flex items-center gap-2 rounded-lg pl-3 pr-1.5 py-1.5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border-strong)' }}>
                  <code className="flex-1 text-xs break-words" style={{ color: 'var(--text-primary)' }}>{setup.secret}</code>
                  <button type="button" onClick={() => copy(setup.secret.replace(/ /g, ''))} className="btn btn-ghost btn-sm !px-2.5" aria-label={t('common.copy')} title={t('common.copy')}><Copy size={15} /></button>
                </div>
              </div>
              <Field label={t('config.twoFactor.firstCode')} htmlFor="two-factor-code">
                <input id="two-factor-code" autoFocus={!touch} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" value={code} aria-invalid={!!error || undefined}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} className="input text-center font-mono !text-xl tracking-[0.4em]" />
              </Field>
            </Step>
          )}
          {error && <ErrorBox reveal>{error}</ErrorBox>}
        </form>
      )}
      {step === 'save' && error && <div className="mt-3"><ErrorBox reveal>{error}</ErrorBox></div>}
    </Modal>
  );
}

/** Lo que tenía el foco (el campo o el botón de antes) ya no está: pasa a este paso, para el teclado y los lectores de pantalla. */
function Step({ focus = true, children }) {
  const box = useRef(null);
  useEffect(() => { if (focus) box.current?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={box} tabIndex={-1} className="flex flex-col gap-3 focus-target">{children}</div>;
}

function SaveCodes({ codes, saved, onSaved }) {
  const { t } = useLang();
  const { license } = useAuth();
  const copy = useCopy();
  const text = codes.join('\n');
  const download = () => saveBlob(new Blob([`${t('config.twoFactor.fileTitle')}\n${license.email} · ${new Date().toLocaleDateString('sv')}\n\n${text}\n`], { type: 'text/plain;charset=utf-8' }), 'nokfi-2fa.txt');
  return (
    <Step>
      <p className="text-sm" style={soft}>{t('config.twoFactor.codesHint')} <strong style={{ color: 'var(--text-primary)' }}>{t('config.twoFactor.codesOnce')}</strong></p>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-lg px-3 py-3 font-mono text-sm text-center" style={{ background: 'var(--surface-2)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)' }}>
        {codes.map((c) => <li key={c}>{c}</li>)}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => copy(text)} className="btn btn-secondary btn-sm"><Copy size={14} /> {t('common.copy')}</button>
        <button type="button" onClick={download} className="btn btn-secondary btn-sm"><Download size={14} /> {t('common.download')}</button>
      </div>
      <label className="flex items-start gap-2.5 text-sm cursor-pointer" style={{ color: 'var(--text-primary)' }}>
        <input type="checkbox" checked={saved} onChange={(e) => onSaved(e.target.checked)} className="w-4 h-4 mt-0.5" /> {t('config.twoFactor.saved')}
      </label>
    </Step>
  );
}

function useCopy() {
  const { t } = useLang();
  const toast = useToast();
  return async (text) => { try { await navigator.clipboard.writeText(text); toast.success(t('common.copied')); } catch { /* sin portapapeles */ } };
}

/** Las claves de API y las apps conectadas: siguen entrando aunque se cambie la contraseña, así que se dice. Y los webhooks que dejó puestos una clave. */
export function AccessSection({ keys, apps, webhooks, passwordChanged, onChanged }) {
  const { t } = useLang();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!keys && !apps) return null;

  const cut = async () => {
    setBusy(true);
    const res = await securityApi.cutAccess();
    setBusy(false); setAsking(false);
    if (res.ok) { toast.success(t('config.access.done')); onChanged(); } else toast.error(apiErrorMessage(t, res));
  };

  return (
    <Section title={t('config.access.title')}>
      <div className="flex flex-col gap-3">
        {passwordChanged && <Notice tone="warning" icon={AlertTriangle}>{t('config.access.changed')}</Notice>}
        <p className="text-sm" style={soft}>{t('config.access.text')}</p>
        <ul className="flex flex-col gap-1.5">
          {[['keys', keys, KeyRound, '/app/dev/claves'], ['apps', apps, Plug, '/app/dev/agentes'], ['hooks', webhooks, Webhook, '/app/dev/webhooks']].filter(([, n]) => n).map(([what, n, Icon, to]) => (
            <li key={what} className="flex items-center gap-3 rounded-lg px-3 py-2" style={{ background: 'var(--surface-2)' }}>
              <Icon size={15} className="shrink-0" style={{ color: 'var(--accent-text)' }} />
              <p className="flex-1 min-w-0 text-sm" style={{ color: 'var(--text-primary)' }}>{t(`config.access.${what}`)}: <strong>{n}</strong></p>
              <Link to={to} className="btn btn-ghost btn-sm" aria-label={`${t('config.access.see')}: ${t(`config.access.${what}`)}`}>{t('config.access.see')}</Link>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setAsking(true)} className="btn btn-danger btn-sm self-start"><Unplug size={14} /> {t('config.access.cut')}</button>
      </div>
      {asking && <ConfirmModal title={t('config.access.cutTitle')} text={`${t('config.access.cutText')}${webhooks ? ` ${t('config.access.cutHooks')}` : ''}`} cta={t('config.access.cut')} danger busy={busy} onConfirm={cut} onClose={() => setAsking(false)} />}
    </Section>
  );
}
