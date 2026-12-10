import { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { Loader2, KeyRound, Upload, FileCheck2 } from 'lucide-react';
import { useLang } from '../context/LangContext';
import { passportsApi } from '../middleware/api';
import { apiErrorMessage } from '../middleware/errors';
import { useSeo } from '../seo/useSeo';
import { PublicHeader, PublicFooter } from '../components/PublicChrome';
import { Section, ErrorBox } from '../components/ui';
import { ClaimList, StatusBadge, PassportNotice, passportDate, statusMeta } from '../components/PassportClaims';

/**
 * Verificar un pasaporte financiero (S20, fase 10) — página pública, sin sesión.
 *
 * /verificar/:id consulta GET /api/passports/verify/:id (válido, caducado, revocado o
 * no existe) y, si vale, enseña el titular y las afirmaciones como frases. Debajo,
 * cualquiera puede pegar o subir el JSON firmado (POST /api/passports/verify).
 * noindex (aquí y X-Robots-Tag en la API), fuera del sitemap y sin prerender: el
 * contenido depende del id. El aviso legal va siempre visible.
 */
const MAX_FILE = 200 * 1024;
const STATES = ['valid', 'expired', 'revoked', 'inactive', 'not_found', 'invalid_signature'];
const TONE_BG = { positive: 'var(--positive-soft)', warning: 'var(--warning-soft)', negative: 'var(--negative-soft)', muted: 'var(--surface-2)' };
const TONE_FG = { positive: 'var(--positive)', warning: 'var(--warning)', negative: 'var(--negative)', muted: 'var(--text-muted)' };

export default function Verificar() {
  const { id } = useParams();
  const { t } = useLang();
  const [byId, setById] = useState(null); // { status, data } | { error }
  useSeo({ title: t('passport.metaTitle'), noindex: true });

  useEffect(() => {
    if (!id) return undefined;
    let alive = true;
    setById(null);
    passportsApi.verifyId(id).then(res => {
      if (!alive) return;
      if (res.ok || res.status === 404) setById({ data: res.ok ? res.data : { status: 'not_found', valid: false } });
      else setById({ error: apiErrorMessage(t, res) });
    });
    return () => { alive = false; };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg-base)' }}>
      <PublicHeader />
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-8 md:py-12 flex flex-col gap-5">
        <header>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>{t('passport.verifyTitle')}</h1>
          <p className="text-sm mt-1.5" style={{ color: 'var(--text-secondary)' }}>{t('passport.verifyIntro')}</p>
        </header>

        {id && (
          !byId ? (
            <p className="text-sm flex items-center gap-2" style={{ color: 'var(--text-secondary)' }} aria-live="polite"><Loader2 size={15} className="animate-spin" /> {t('common.loading')}</p>
          ) : byId.error ? <ErrorBox>{byId.error}</ErrorBox> : (
            <Result data={byId.data} passport={byId.data.passport} />
          )
        )}

        <PassportNotice />
        <PasteVerify />
        <KeyLink />
      </main>
      <PublicFooter />
    </div>
  );
}

/** Resultado de una verificación (por id o con el JSON). `passport` solo si es de fiar. */
function Result({ data, passport }) {
  const { t, lang } = useLang();
  const status = data.status;
  const s = STATES.includes(status) ? status : 'not_found';
  const m = statusMeta(s);
  const Icon = m.icon;
  const desc = t(`passport.v_${s}Desc`, { date: passportDate(s === 'revoked' ? data.revoked_at : data.expires_at, lang) });
  return (
    <section className="card overflow-hidden anim-fade" aria-live="polite">
      <div className="px-4 sm:px-5 py-4 flex items-start gap-3" style={{ background: TONE_BG[m.tone] }}>
        <Icon size={26} className="shrink-0 mt-0.5" style={{ color: TONE_FG[m.tone] }} aria-hidden="true" />
        <div className="min-w-0">
          <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>{t(`passport.v_${s}`)}</h2>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-primary)' }}>{desc}</p>
        </div>
      </div>
      {(passport || data.issued_at) && (
        <div className="p-4 sm:p-5 flex flex-col gap-4">
          {passport?.subject?.name && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>{t('passport.holder')}</p>
              <p className="text-lg font-semibold break-words" style={{ color: 'var(--text-primary)' }}>{passport.subject.name}</p>
              {passport.subject.tax_id && <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('passport.taxId')}: {passport.subject.tax_id}</p>}
            </div>
          )}
          {passport?.claims?.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>{t('passport.claimsTitle')}</p>
              <ClaimList claims={passport.claims} />
            </div>
          )}
          {data.issued_at && (
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
              <div><dt className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('passport.issuedLabel')}</dt><dd style={{ color: 'var(--text-primary)' }}>{passportDate(data.issued_at, lang)}</dd></div>
              <div><dt className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('passport.expiresLabel')}</dt><dd style={{ color: 'var(--text-primary)' }}>{passportDate(data.expires_at, lang)}</dd></div>
              <div className="col-span-2 sm:col-span-1"><dt className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('passport.statusLabel')}</dt><dd><StatusBadge status={s} /></dd></div>
            </dl>
          )}
        </div>
      )}
    </section>
  );
}

function PasteVerify() {
  const { t } = useLang();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null); // { data, passport }
  const fileRef = useRef(null);

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > MAX_FILE) { setError(t('passport.fileTooBig')); return; }
    setError(null); setResult(null);
    setText(await f.text());
  };

  const verify = async (e) => {
    e.preventDefault();
    setError(null); setResult(null);
    let doc;
    try { doc = JSON.parse(text); } catch { setError(t('passport.badJson')); return; }
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) { setError(t('passport.badJson')); return; }
    setBusy(true);
    const res = await passportsApi.verifyDocument(doc);
    setBusy(false);
    if (!res.ok) { setError(res.data?.error === 'invalid_input' ? t('passport.badJson') : apiErrorMessage(t, res)); return; }
    // Las afirmaciones del JSON solo se enseñan si la firma es buena (si no, son texto cualquiera).
    setResult({ data: res.data, passport: res.data.signature_valid ? doc : null });
  };

  return (
    <Section title={t('passport.pasteTitle')}>
      <form onSubmit={verify} className="flex flex-col gap-3">
        <label htmlFor="pp-json" className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('passport.pasteDesc')}</label>
        <textarea id="pp-json" value={text} onChange={(e) => setText(e.target.value)} rows={6} spellCheck={false}
          className="input !h-auto py-2 font-mono text-xs" placeholder={t('passport.pastePlaceholder')} />
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy || !text.trim()} className="btn btn-primary">
            {busy ? <Loader2 size={15} className="animate-spin" /> : <FileCheck2 size={15} />} {t('passport.verifyBtn')}
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="btn btn-secondary"><Upload size={15} /> {t('passport.upload')}</button>
          <input ref={fileRef} type="file" accept="application/json,.json" onChange={onFile} className="sr-only" tabIndex={-1} aria-hidden="true" />
        </div>
        <div aria-live="polite">{error && <ErrorBox>{error}</ErrorBox>}</div>
      </form>
      {result && <div className="mt-4"><Result data={result.data} passport={result.passport} /></div>}
    </Section>
  );
}

function KeyLink() {
  const { t } = useLang();
  const href = '/.well-known/nokfi-keys.json';
  return (
    <p className="text-xs flex flex-wrap items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
      <KeyRound size={13} aria-hidden="true" />
      {t('passport.publicKeyDesc')}
      <a href={href} target="_blank" rel="noopener noreferrer" className="link">{t('passport.publicKey')}</a>
    </p>
  );
}
