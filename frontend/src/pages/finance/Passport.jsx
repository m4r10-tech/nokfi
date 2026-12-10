import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { BadgeCheck, Copy, Download, Trash2, Loader2, Lock, ArrowRight, ExternalLink, XCircle, Info } from 'lucide-react';
import { passportsApi } from '../../middleware/api';
import { apiErrorMessage, isConnectivityError } from '../../middleware/errors';
import { useLang } from '../../context/LangContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import ErrorState from '../../components/ErrorState';
import Skeleton from '../../components/Skeleton';
import ConfirmModal from '../../components/dev/ConfirmModal';
import { Section, Notice, ErrorBox } from '../../components/ui';
import { ClaimList, StatusBadge, PassportNotice, passportDate } from '../../components/PassportClaims';
import { saveBlob } from '../../middleware/exports/model';
import { eur } from '../../utils/money';

/**
 * Pasaporte financiero (S20, fase 10) — Finanzas → Pasaporte.
 *
 * Vive en Finanzas porque se calcula con el libro (como Cobros o Sector): el dueño
 * elige qué afirmar y el umbral, Nokfi lo comprueba y firma solo lo que se cumple.
 * Crear es de Pro y Max (el backend lo valida siempre); listar y revocar, en
 * cualquier plan: quien baja a Mini puede ver y revocar lo que dejó publicado.
 */
const CREATE_PLANS = ['pro', 'max'];
const KNOWN_ERRORS = ['no_claims_met', 'too_many_passports', 'name_required', 'tax_id_missing', 'invalid_input'];
const digits = (v) => String(v).replace(/\D/g, '').slice(0, 10);
export const verifyUrl = (id) => `${window.location.origin}/verificar/${id}`;

export default function Passport() {
  const { t } = useLang();
  const { license } = useAuth();
  const toast = useToast();
  const [list, setList] = useState(null);
  const [failure, setFailure] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [revoking, setRevoking] = useState(false);
  const canCreate = CREATE_PLANS.includes(license?.plan);

  const load = useCallback(async () => {
    setFailure(null);
    const res = await passportsApi.list();
    if (res.ok) setList(res.data.passports || []); else setFailure(res);
  }, []);
  useEffect(() => { load(); }, [load]);

  const copy = async (id) => {
    try { await navigator.clipboard.writeText(verifyUrl(id)); toast.success(t('common.copied')); } catch { toast.error(t('common.error')); }
  };
  const download = (p) => saveBlob(new Blob([JSON.stringify(p.passport, null, 2)], { type: 'application/json' }), `nokfi-pasaporte-${p.id.slice(3, 11)}.json`);
  const revoke = async () => {
    setRevoking(true);
    const res = await passportsApi.revoke(confirming.id);
    setRevoking(false); setConfirming(null);
    if (res.ok) { toast.success(t('passport.revoked')); load(); } else toast.error(apiErrorMessage(t, res));
  };

  if (failure) return <ErrorState offline={isConnectivityError(failure)} message={apiErrorMessage(t, failure)} onRetry={load} />;

  return (
    <div className="flex flex-col gap-4">
      <Section title={t('passport.title')}>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('passport.intro')}</p>
      </Section>

      {canCreate
        ? <CreateForm onCreated={load} onCopy={copy} onDownload={download} />
        : <PlanLock />}

      <Section title={t('passport.listTitle')}>
        {!list ? (
          <div className="grid gap-2"><Skeleton className="h-20" /><Skeleton className="h-20" /></div>
        ) : list.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('passport.empty')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {list.map(p => <PassportRow key={p.id} p={p} onCopy={copy} onDownload={download} onRevoke={() => setConfirming(p)} />)}
          </ul>
        )}
      </Section>

      <PassportNotice />

      {confirming && (
        <ConfirmModal title={t('passport.revokeTitle')} text={t('passport.confirmRevoke')} cta={t('passport.revoke')} danger busy={revoking}
          onConfirm={revoke} onClose={() => setConfirming(null)} />
      )}
    </div>
  );
}

/** Aviso de plan (mismo patrón que DevLocked): Mini ve y revoca, pero no crea. */
function PlanLock() {
  const { t } = useLang();
  return (
    <section className="card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3" style={{ borderColor: 'var(--border-strong)' }}>
      <Lock size={18} className="shrink-0" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{t('passport.planTitle')}</p>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>{t('passport.planDesc')}</p>
      </div>
      <Link to="/app/configuracion?s=plan" className="btn btn-primary btn-sm shrink-0">{t('dev.upgrade')} <ArrowRight size={14} /></Link>
    </section>
  );
}

function PassportRow({ p, onCopy, onDownload, onRevoke }) {
  const { t, lang } = useLang();
  const dateLine = [
    t('passport.issued', { date: passportDate(p.issued_at, lang) }),
    p.status === 'revoked' ? t('passport.revokedOn', { date: passportDate(p.revoked_at, lang) })
      : t(p.status === 'expired' ? 'passport.expiredOn' : 'passport.expires', { date: passportDate(p.expires_at, lang) })
  ].join(' · ');
  const live = p.status === 'valid';
  return (
    <li className="rounded-xl p-3 sm:p-4 flex flex-col gap-2.5" style={{ background: 'var(--surface-2)', opacity: live ? 1 : 0.85 }}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <StatusBadge status={p.status} />
        <span className="text-sm font-medium truncate min-w-0" style={{ color: 'var(--text-primary)' }}>
          {p.subject?.name}{p.subject?.tax_id && <span style={{ color: 'var(--text-muted)' }}> · {p.subject.tax_id}</span>}
        </span>
      </div>
      <ClaimList claims={p.claims} compact />
      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{dateLine}</p>
      <div className="flex flex-wrap gap-1.5">
        {live && <button type="button" onClick={() => onCopy(p.id)} className="btn btn-secondary btn-sm"><Copy size={14} /> {t('passport.copyLink')}</button>}
        {live && <a href={`/verificar/${p.id}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm"><ExternalLink size={14} /> {t('passport.open')}</a>}
        {p.passport && <button type="button" onClick={() => onDownload(p)} className="btn btn-ghost btn-sm"><Download size={14} /> {t('passport.download')}</button>}
        {live && <button type="button" onClick={onRevoke} className="btn btn-ghost btn-sm" style={{ color: 'var(--negative)' }}><Trash2 size={14} /> {t('passport.revoke')}</button>}
      </div>
    </li>
  );
}

const CLAIMS = [
  { key: 'revenue_12m', field: 'threshold', label: 'revenueLabel', help: 'revenueHelp', unit: 'revenueUnit', ph: 30000, max: 1e9 },
  { key: 'on_time_payments', field: 'threshold_pct', label: 'onTimeLabel', help: 'onTimeHelp', unit: 'onTimeUnit', ph: 90, max: 100 },
  { key: 'history', field: 'min_months', label: 'historyLabel', help: 'historyHelp', unit: 'historyUnit', ph: 12, max: 600 }
];

function CreateForm({ onCreated, onCopy, onDownload }) {
  const { t, lang } = useLang();
  const { profile } = useOutletContext() || {};
  const [on, setOn] = useState({ revenue_12m: true, on_time_payments: true, history: true });
  // S20: sin valores puestos; el ejemplo va de marcador (placeholder) y el dueño escribe el suyo.
  const [vals, setVals] = useState(Object.fromEntries(CLAIMS.map(c => [c.key, ''])));
  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [withTaxId, setWithTaxId] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null); // { text, notIncluded? }
  const [created, setCreated] = useState(null); // { passport, not_included }
  const busyRef = useRef(false);

  // El nombre comercial sale del perfil mientras el dueño no lo cambie.
  useEffect(() => { if (!nameTouched) setName(profile?.companyName || ''); }, [profile?.companyName, nameTouched]);

  const submit = async (e) => {
    e.preventDefault();
    if (busyRef.current) return;
    const claims = {};
    for (const c of CLAIMS) {
      if (!on[c.key]) continue;
      if (String(vals[c.key]).trim() === '') { setError({ text: t('passport.err_threshold_missing') }); document.getElementById(`pp-${c.key}`)?.focus(); return; }
      const n = Number(vals[c.key]);
      if (!Number.isInteger(n) || n < 1 || n > c.max) { setError({ text: t('passport.err_invalid_input') }); return; }
      claims[c.key] = { [c.field]: n };
    }
    if (!Object.keys(claims).length) { setError({ text: t('passport.pickOne') }); return; }
    busyRef.current = true; setBusy(true); setError(null); setCreated(null);
    let res;
    try {
      res = await passportsApi.create({ claims, include_tax_id: withTaxId, ...(name.trim() ? { name: name.trim() } : {}) });
    } finally { busyRef.current = false; setBusy(false); }
    if (res.ok) { setCreated(res.data); onCreated(); return; }
    const code = res.data?.error;
    setError({
      text: KNOWN_ERRORS.includes(code) ? t(`passport.err_${code}`) : apiErrorMessage(t, res),
      notIncluded: res.data?.not_included
    });
  };

  return (
    <Section title={t('passport.createTitle')}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <fieldset className="flex flex-col gap-3">
          <legend className="field-label mb-2">{t('passport.claimsLegend')}</legend>
          {CLAIMS.map(c => {
            const id = `pp-${c.key}`;
            const v = vals[c.key];
            return (
              <div key={c.key} className="rounded-xl p-3 sm:p-3.5 flex flex-col gap-2" style={{ background: 'var(--surface-2)', border: `1px solid ${on[c.key] ? 'var(--border-strong)' : 'var(--border)'}` }}>
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input type="checkbox" checked={on[c.key]} onChange={(e) => setOn(o => ({ ...o, [c.key]: e.target.checked }))}
                    className="mt-1 w-4 h-4 shrink-0" style={{ accentColor: 'var(--accent)' }} aria-describedby={`${id}-help`} />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{t(`passport.${c.label}`)}</span>
                    <span id={`${id}-help`} className="block text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{t(`passport.${c.help}`)}</span>
                  </span>
                </label>
                {on[c.key] && (
                  <div className="flex flex-wrap items-center gap-2 pl-[26px]">
                    <label htmlFor={id} className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('passport.atLeast')}</label>
                    <input id={id} type="text" inputMode="numeric" autoComplete="off" value={v}
                      placeholder={`${t('passport.eg')} ${new Intl.NumberFormat(lang).format(c.ph)}`}
                      onChange={(e) => setVals(s => ({ ...s, [c.key]: digits(e.target.value) }))}
                      className="input !w-28 sm:!w-32 !h-9 text-sm tabular" />
                    <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t(`passport.${c.unit}`)}</span>
                    {c.key === 'revenue_12m' && Number(v) > 0 && (
                      <span className="text-xs w-full sm:w-auto" style={{ color: 'var(--text-muted)' }} aria-live="polite">= {eur(Number(v), lang, { decimals: 0 })}</span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </fieldset>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="pp-name" className="field-label">{t('passport.nameLabel')}</label>
            <input id="pp-name" value={name} maxLength={120} onChange={(e) => { setNameTouched(true); setName(e.target.value); }}
              className="input" aria-describedby="pp-name-help" />
            <p id="pp-name-help" className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{t('passport.nameHelp')}</p>
          </div>
          <label className="flex items-start gap-2.5 cursor-pointer sm:mt-6">
            <input type="checkbox" checked={withTaxId} onChange={(e) => setWithTaxId(e.target.checked)}
              className="mt-1 w-4 h-4 shrink-0" style={{ accentColor: 'var(--accent)' }} aria-describedby="pp-taxid-help" />
            <span>
              <span className="block text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{t('passport.includeTaxId')}</span>
              <span id="pp-taxid-help" className="block text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('passport.includeTaxIdHelp')}</span>
            </span>
          </label>
        </div>

        <Notice icon={Info}>{t('passport.neverExact')}</Notice>

        <div aria-live="polite">
          {error && (
            <div className="flex flex-col gap-2">
              <ErrorBox>{error.text}</ErrorBox>
              {error.notIncluded?.length > 0 && <NotIncluded items={error.notIncluded} />}
            </div>
          )}
        </div>

        <button type="submit" disabled={busy} className="btn btn-primary self-start">
          {busy ? <Loader2 size={15} className="animate-spin" /> : <BadgeCheck size={15} />} {t('passport.create')}
        </button>
      </form>

      {created && <Created data={created} onCopy={onCopy} onDownload={onDownload} onClose={() => setCreated(null)} />}
    </Section>
  );
}

function NotIncluded({ items }) {
  const { t } = useLang();
  return (
    <div className="rounded-xl p-3" style={{ background: 'var(--surface-2)' }}>
      <p className="text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>{t('passport.notIncluded')}</p>
      <ul className="flex flex-col gap-1.5">
        {items.map((n, i) => (
          <li key={`${n.type}-${i}`} className="flex items-start gap-2 text-sm">
            <XCircle size={14} className="mt-0.5 shrink-0" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
            <span style={{ color: 'var(--text-secondary)' }}>
              <strong className="font-medium" style={{ color: 'var(--text-primary)' }}>{t(`passport.type_${n.type}`)}</strong>: {t(`passport.reason_${n.reason}`)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Created({ data, onCopy, onDownload, onClose }) {
  const { t } = useLang();
  const p = data.passport;
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return (
    <div ref={ref} tabIndex={-1} role="status" className="mt-4 rounded-xl p-3.5 sm:p-4 flex flex-col gap-3 anim-fade outline-none" style={{ background: 'var(--positive-soft)' }}>
      <div>
        <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{t('passport.createdTitle')}</p>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{t('passport.createdDesc')}</p>
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide mb-1.5" style={{ color: 'var(--text-muted)' }}>{t('passport.signed')}</p>
        <ClaimList claims={p.claims} compact />
      </div>
      {data.not_included?.length > 0 && <NotIncluded items={data.not_included} />}
      <div className="flex items-center gap-2 rounded-lg pl-3 pr-1.5 py-1.5" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-strong)' }}>
        <code className="flex-1 text-xs break-all" style={{ color: 'var(--text-primary)' }}>{verifyUrl(p.id)}</code>
        <button type="button" onClick={() => onCopy(p.id)} className="btn btn-ghost btn-sm !px-2.5" aria-label={t('passport.copyLink')} title={t('passport.copyLink')}><Copy size={15} /></button>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => onDownload({ id: p.id, passport: p })} className="btn btn-secondary btn-sm"><Download size={14} /> {t('passport.download')}</button>
        <button type="button" onClick={onClose} className="btn btn-ghost btn-sm">{t('common.close')}</button>
      </div>
    </div>
  );
}
