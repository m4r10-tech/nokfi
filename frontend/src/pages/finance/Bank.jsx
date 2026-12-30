import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Building, Upload, Loader2, Check, Undo2, ScanLine, Info, Trash2, FileText } from 'lucide-react';
import { bankApi } from '../../middleware/api';
import { apiErrorMessage, isConnectivityError } from '../../middleware/errors';
import { fileErrorMessage } from '../../middleware/fileErrors';
import { readBankFile, chunksByDay, BANK_EXT } from '../../middleware/bankFile';
import { useLang } from '../../context/LangContext';
import { financeTexts } from '../../i18n/paginas/finanzas';
import { useToast } from '../../context/ToastContext';
import ErrorState from '../../components/ErrorState';
import Skeleton from '../../components/Skeleton';
import InvoiceImport from '../../components/finance/InvoiceImport';
import ConfirmModal from '../../components/dev/ConfirmModal';
import { Section, Kpi, Badge, ErrorBox, Notice } from '../../components/ui';
import { eur, isoDate, todayIso } from '../../utils/money';

/**
 * S21 — Finanzas › Banco: el extracto cuadra el libro. El archivo se lee en el navegador
 * y solo se guardan fecha, importe y concepto. Nokfi propone qué factura es cada
 * movimiento; ninguna se marca como cobrada o pagada hasta que el dueño lo confirma.
 */
const PAGE = 25;
const GROUPS = { done: 'gDone', already: 'gAlready', other: 'gTaxes', ignored: 'gIgnored' };
const signed = (n, lang) => `${n > 0 ? '+' : ''}${eur(n, lang)}`.replace('-', '\u2212');

export default function Bank() {
  const { t, lang } = useLang(), tx = financeTexts(lang);
  const toast = useToast();
  const { profile, updateProfile } = useOutletContext();
  const [data, setData] = useState(null);
  const [failure, setFailure] = useState(null);
  const [file, setFile] = useState(null); // extracto leído, aún sin guardar
  const [reading, setReading] = useState(false);
  const [over, setOver] = useState(false);
  const [useBalance, setUseBalance] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [off, setOff] = useState(() => new Set()); // reconocidos que el dueño desmarca
  const [pick, setPick] = useState({}); // dudosos: movimiento → factura elegida
  const [invoices, setInvoices] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const input = useRef(null);

  const load = useCallback(async () => {
    setFailure(null);
    const r = await bankApi.get();
    if (r.ok) setData(r.data); else setFailure(r);
  }, []);
  useEffect(() => { load(); }, [load]);

  const read = async (f) => {
    if (!f) return;
    setError(null); setFile(null); setReading(true);
    try {
      const out = await readBankFile(f, todayIso());
      if (out) { setFile({ ...out, name: f.name }); setUseBalance(true); } else setError(t('bank.notStatement'));
    } catch (e) { setError(fileErrorMessage(t, e, f.name).message); }
    setReading(false);
    if (input.current) input.current.value = '';
  };

  /** Lanza una acción y pinta lo que devuelve el servidor (siempre el estado completo). */
  const run = async (fn) => {
    setBusy(true); setError(null);
    const r = await fn();
    setBusy(false);
    if (r.ok) setData(r.data); else setError(apiErrorMessage(t, r));
    return r;
  };

  const save = () => run(async () => {
    const chunks = chunksByDay(file.movements);
    let added = 0, r = null;
    for (const [i, movements] of chunks.entries()) {
      r = await bankApi.import(movements, i === chunks.length - 1 && useBalance ? file.balance : undefined);
      if (!r.ok) return r;
      added += r.data.added;
    }
    setFile(null);
    if (r.data.balance_updated) updateProfile({ cashBalance: r.data.balance.amount, cashBalanceDate: r.data.balance.date }, { remote: false });
    toast.success(added ? t('bank.saved', { n: added }) : t('bank.nothingNew'));
    return r;
  });

  const confirm = async (items) => {
    const r = await run(() => bankApi.confirm(items));
    if (!r.ok) return;
    if (r.data.confirmed) toast.success(t('bank.confirmedToast', { n: r.data.confirmed }));
    if (r.data.failed.length) setError(t('bank.someFailed', { n: r.data.failed.length }));
  };
  const state = (m, action) => run(() => bankApi.setState(m.id, action));

  if (failure) return <ErrorState offline={isConnectivityError(failure)} message={apiErrorMessage(t, failure)} onRetry={load} />;
  if (!data) return <div className="grid gap-3"><Skeleton className="h-24" /><Skeleton className="h-48" /></div>;
  if (invoices) return <InvoiceImport profile={profile} onSaved={() => { setInvoices(false); load(); }} onCancel={() => setInvoices(false)} />;

  const by = (g) => data.movements.filter(m => m.group === g);
  const sure = by('sure'), chosen = sure.filter(m => !off.has(m.id));
  const has = data.movements.length > 0;
  const sum = (list, sign) => list.reduce((s, m) => s + (m.amount * sign > 0 ? Math.abs(m.amount) : 0), 0);
  const range = (a, b) => (a === b ? isoDate(a, lang) : `${isoDate(a, lang)} – ${isoDate(b, lang)}`);
  const fileDates = file ? file.movements.map(m => m.date).sort() : [];

  return (
    <div className="flex flex-col gap-4">
      <div className="card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4"
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files?.[0]); }}
        style={over ? { outline: '2px dashed var(--accent)', outlineOffset: -4 } : undefined}>
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-semibold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}><Building size={16} style={{ color: 'var(--accent-text)' }} /> {t('bank.dropTitle')}</h2>
          <p className="text-sm mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{t('bank.dropDesc')}</p>
          <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>{t('bank.formats')}</p>
        </div>
        <input ref={input} type="file" accept={BANK_EXT.join(',')} className="hidden" onChange={(e) => read(e.target.files?.[0])} aria-label={t('bank.upload')} />
        <button type="button" disabled={reading || busy} onClick={() => input.current?.click()} className={`btn ${file ? 'btn-secondary' : 'btn-primary'} self-start sm:self-auto shrink-0`}>
          {reading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />} {t('bank.upload')}
        </button>
      </div>

      {error && <ErrorBox reveal>{error}</ErrorBox>}

      {file && (
        <Section title={file.name}>
          <p className="text-sm" style={{ color: 'var(--text-primary)' }}>{t('bank.found', { n: file.movements.length })} · {range(fileDates[0], fileDates[fileDates.length - 1])}</p>
          <div className="grid grid-cols-2 gap-2 sm:gap-3 my-3">
            <Kpi label={t('bank.in')} value={eur(sum(file.movements, 1), lang)} />
            <Kpi label={t('bank.out')} value={eur(sum(file.movements, -1), lang)} />
          </div>
          {file.skipped > 0 && <p className="text-xs mb-2" style={{ color: 'var(--text-muted)' }}>{t('bank.skipped', { n: file.skipped })}</p>}
          {file.balance && (
            <label className="flex items-start gap-2.5 text-sm cursor-pointer mb-3" style={{ color: 'var(--text-secondary)' }}>
              <input type="checkbox" checked={useBalance} onChange={(e) => setUseBalance(e.target.checked)} className="w-4 h-4 mt-0.5" />
              <span>{t('bank.useBalance', { v: eur(file.balance.amount, lang), date: isoDate(file.balance.date, lang) })}</span>
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={save} className="btn btn-primary">{busy && <Loader2 size={15} className="animate-spin" />} {t('bank.save')}</button>
            <button type="button" disabled={busy} onClick={() => setFile(null)} className="btn btn-ghost">{t('common.cancel')}</button>
          </div>
        </Section>
      )}

      {has && (
        <>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <Kpi label={t('bank.kpiSure')} value={data.counts.sure} />
            <Kpi label={t('bank.kpiDoubt')} value={data.counts.doubt} />
            <Kpi label={t('bank.kpiMissing')} value={data.counts.missing} />
          </div>

          {!data.counts.sure && !data.counts.doubt && !data.counts.missing && !data.counts.income && <Notice tone="positive" icon={Check}>{t('bank.allDone')}</Notice>}

          {sure.length > 0 && (
            <Section title={t('bank.sureTitle')}>
              <Hint>{t('bank.sureDesc')}</Hint>
              <Rows list={sure} render={(m) => (
                <label className="flex items-start gap-3 flex-1 min-w-0 cursor-pointer">
                  <input type="checkbox" className="w-4 h-4 mt-1 shrink-0" checked={!off.has(m.id)} onChange={() => setOff(s => { const n = new Set(s); if (!n.delete(m.id)) n.add(m.id); return n; })} aria-label={m.concept || isoDate(m.date, lang)} />
                  <Movement m={m} entry={m.candidates[0]} />
                </label>
              )} />
              <button type="button" disabled={busy || !chosen.length} onClick={() => confirm(chosen.map(m => ({ id: m.id, ledger_entry_id: m.candidates[0].id })))} className="btn btn-primary mt-3">
                {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} {t('bank.confirmN', { n: chosen.length })}
              </button>
            </Section>
          )}

          {data.counts.doubt > 0 && (
            <Section title={t('bank.doubtTitle')}>
              <Hint>{t('bank.doubtDesc')}</Hint>
              <Rows list={by('doubt')} render={(m) => (m.combo ? (
                <div className="flex flex-col gap-2 flex-1 min-w-0">
                  <div className="flex"><Movement m={m} /></div>
                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{tx('combo', { n: m.combo.length, name: m.combo[0].party_name })}</p>
                  <ul className="flex flex-col gap-1 text-sm rounded-lg px-3 py-2" style={{ background: 'var(--surface-2)', color: 'var(--text-primary)' }}>
                    {m.combo.map(c => <li key={c.id} className="flex gap-3"><span className="flex-1 min-w-0 break-words">{[c.invoice_number, isoDate(c.invoice_date, lang)].filter(Boolean).join(' · ')}</span><span className="tabular whitespace-nowrap">{eur(c.total, lang)}</span></li>)}
                  </ul>
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" disabled={busy} onClick={() => confirm([{ id: m.id, ledger_entry_ids: m.combo.map(c => c.id) }])} className="btn btn-secondary btn-sm"><Check size={14} /> {tx('comboYes', { n: m.combo.length })}</button>
                    <button type="button" disabled={busy} onClick={() => state(m, 'ignore')} className="btn btn-ghost btn-sm">{t('bank.none')}</button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2 flex-1 min-w-0">
                  <div className="flex"><Movement m={m} /></div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select className="input input-sm !w-auto flex-1 min-w-0" style={{ flexBasis: '13rem' }} value={pick[m.id] || ''} onChange={(e) => setPick(p => ({ ...p, [m.id]: Number(e.target.value) }))} aria-label={t('bank.choose')}>
                      <option value="">{t('bank.choose')}</option>
                      {m.candidates.map(c => <option key={c.id} value={c.id}>{[c.party_name, c.invoice_number, isoDate(c.invoice_date, lang)].filter(Boolean).join(' · ')}</option>)}
                    </select>
                    <button type="button" disabled={busy || !pick[m.id]} onClick={() => confirm([{ id: m.id, ledger_entry_id: pick[m.id] }])} className="btn btn-secondary btn-sm"><Check size={14} /> {t('bank.confirmOne')}</button>
                    <button type="button" disabled={busy} onClick={() => state(m, 'ignore')} className="btn btn-ghost btn-sm">{t('bank.none')}</button>
                  </div>
                </div>
              ))} />
            </Section>
          )}

          {data.counts.missing > 0 && (
            <Section title={t('bank.missingTitle')} aside={<button type="button" onClick={() => setInvoices(true)} className="btn btn-secondary btn-sm"><ScanLine size={14} /> {t('bank.addInvoices')}</button>}>
              <Hint>{t('bank.missingDesc')}</Hint>
              <Rows list={by('missing')} render={(m) => <><Movement m={m} /><button type="button" disabled={busy} onClick={() => state(m, 'ignore')} className="btn btn-ghost btn-sm">{t('bank.noInvoice')}</button></>} />
            </Section>
          )}

          {data.counts.income > 0 && (
            <Section title={t('bank.incomeTitle')} aside={<Link to="/app/finanzas/facturas/nueva" className="btn btn-secondary btn-sm"><FileText size={14} /> {t('bank.newInvoice')}</Link>}>
              <Hint>{t('bank.incomeDesc')}</Hint>
              <Rows list={by('income')} render={(m) => <><Movement m={m} /><button type="button" disabled={busy} onClick={() => state(m, 'ignore')} className="btn btn-ghost btn-sm">{t('bank.noInvoice')}</button></>} />
            </Section>
          )}

          {Object.keys(GROUPS).filter(g => data.counts[g] > 0).map(g => (
            <details key={g} className="card p-4 sm:p-5">
              <summary className="cursor-pointer text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{t(`bank.${GROUPS[g]}`)} <Badge>{data.counts[g]}</Badge></summary>
              <div className="mt-2">
                <Rows list={by(g)} render={(m) => <><Movement m={m} entry={m.combo ? { party_name: m.combo[0].party_name, invoice_number: m.combo.map(c => c.invoice_number).filter(Boolean).join(', ') } : m.entry} />{(g === 'done' || g === 'ignored') && <button type="button" disabled={busy} onClick={() => state(m, 'restore')} className="btn btn-ghost btn-sm"><Undo2 size={14} /> {t('bank.undo')}</button>}</>} />
              </div>
            </details>
          ))}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs flex items-start gap-1.5 flex-1 min-w-0" style={{ color: 'var(--text-muted)', flexBasis: '16rem' }}><Info size={13} className="shrink-0 mt-0.5" /> {t('bank.privacy')}</p>
            <button type="button" onClick={() => setDeleting(true)} className="btn btn-ghost btn-sm"><Trash2 size={14} /> {t('bank.deleteAll')}</button>
          </div>
        </>
      )}
      {!has && !file && <p className="text-xs flex items-start gap-1.5" style={{ color: 'var(--text-muted)' }}><Info size={13} className="shrink-0 mt-0.5" /> {t('bank.privacy')}</p>}

      {deleting && <ConfirmModal title={t('bank.deleteAll')} text={t('bank.deleteText')} cta={t('bank.deleteAll')} danger busy={busy} onClose={() => setDeleting(false)}
        onConfirm={async () => { setBusy(true); const r = await bankApi.remove(); setBusy(false); setDeleting(false); if (r.ok) load(); else setError(apiErrorMessage(t, r)); }} />}
    </div>
  );
}

const Hint = ({ children }) => <p className="text-sm mb-1" style={{ color: 'var(--text-secondary)' }}>{children}</p>;

function Movement({ m, entry }) {
  const { lang } = useLang();
  return (
    <div className="flex items-start gap-3 flex-1 min-w-0" style={{ flexBasis: '14rem' }}>
      <div className="flex-1 min-w-0">
        <p className="text-sm break-words" style={{ color: 'var(--text-primary)' }}>{m.concept || '—'}</p>
        <p className="text-xs mt-0.5 break-words" style={{ color: 'var(--text-muted)' }}>{isoDate(m.date, lang)}{entry && <> → <strong style={{ color: 'var(--text-secondary)' }}>{[entry.party_name, entry.invoice_number].filter(Boolean).join(' · ')}</strong></>}</p>
      </div>
      <span className="text-sm font-semibold tabular whitespace-nowrap" style={{ color: m.amount > 0 ? 'var(--positive)' : 'var(--text-primary)' }}>{signed(m.amount, lang)}</span>
    </div>
  );
}

function Rows({ list, render }) {
  const { t } = useLang();
  const [max, setMax] = useState(PAGE);
  return (
    <>
      <ul className="flex flex-col">
        {list.slice(0, max).map((m, i) => <li key={m.id} className="flex flex-wrap items-center gap-2 py-3" style={{ borderTop: i ? '1px solid var(--border)' : 'none' }}>{render(m)}</li>)}
      </ul>
      {list.length > max && <button type="button" onClick={() => setMax(x => x + 100)} className="btn btn-ghost btn-sm">{t('bank.more', { n: list.length - max })}</button>}
    </>
  );
}
