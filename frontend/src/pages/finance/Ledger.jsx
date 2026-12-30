import { useState, useEffect, useCallback, useMemo } from 'react';
import { useOutletContext, Link } from 'react-router-dom';
import { Plus, ScanLine, Pencil, Trash2, AlertTriangle, BookOpen, Check, Search, FileText } from 'lucide-react';
import { ledgerApi } from '../../middleware/api';
import { apiErrorMessage, isConnectivityError } from '../../middleware/errors';
import { useLang } from '../../context/LangContext';
import { financeTexts } from '../../i18n/paginas/finanzas';
import { useToast } from '../../context/ToastContext';
import InvoiceImport from '../../components/finance/InvoiceImport';
import EntryForm, { emptyEntry, categoryLabel, PaidDateModal, vatPeriodTag, vatQuarterOf } from '../../components/finance/EntryForm';
import { periodKey } from '../../utils/fiscalCalendar';
import ExportMenu from '../../components/ExportMenu';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import Skeleton from '../../components/Skeleton';
import { Section, Kpi, Segmented, Badge } from '../../components/ui';
import ConfirmModal from '../../components/dev/ConfirmModal';
import { eur, isoDate, currentQuarter, quarterRange, quarterLabel } from '../../utils/money';
import { localeOf } from '../../utils/dates';

// S15b T4: el mismo signo menos (−) en todo el libro (Intl da un guion «-»).
export const signedEur = (n, lang) => eur(n, lang).replace('-', '\u2212');

/** S15b T4: trimestres («3T 2026») en los que han quedado apuntes guardados fuera del periodo que se ve. */
export function periodsOutside(saved, range, t) {
  const out = new Map();
  for (const e of saved || []) {
    const d = String(e.invoice_date || '');
    if (!d || (d >= range.from && d <= range.to)) continue;
    const label = quarterLabel(t, Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1, Number(d.slice(0, 4)));
    out.set(label, (out.get(label) || 0) + 1);
  }
  return out;
}

/**
 * V1 — Libro de ingresos y gastos (sesión 4). Periodo por trimestre o año,
 * filtros, resumen (bases, IVA, resultado) y exportación trimestral para la
 * gestoría (CSV/Excel/ODS con las columnas habituales del libro registro).
 */
export default function Ledger() {
  const { profile } = useOutletContext();
  const { t, lang } = useLang();
  const toast = useToast();
  const cq = currentQuarter();
  const [year, setYear] = useState(cq.year);
  const [quarter, setQuarter] = useState(cq.quarter); // 0 = año completo
  const [type, setType] = useState('all');
  const [q, setQ] = useState('');
  const [entries, setEntries] = useState(null);
  const [hasAny, setHasAny] = useState(true);
  const [vatMovedIn, setVatMovedIn] = useState(0);
  const [truncated, setTruncated] = useState(false);
  const [failure, setFailure] = useState(null);
  const [importing, setImporting] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const range = quarter ? quarterRange(year, quarter) : { from: `${year}-01-01`, to: `${year}-12-31` };
  const load = useCallback(async () => {
    setFailure(null);
    const res = await ledgerApi.list({ from: range.from, to: range.to });
    if (res.ok) { setEntries(res.data.entries); setHasAny(res.data.has_any !== false); setVatMovedIn(Number(res.data.vat_moved_in) || 0); setTruncated(!!res.data.truncated); }
    else setFailure(res);
  }, [range.from, range.to]);
  useEffect(() => { setEntries(null); load(); }, [load]);

  const visible = useMemo(() => (entries || []).filter(e =>
    (type === 'all' || e.type === type)
    && (!q || `${e.party_name} ${e.invoice_number} ${e.concept}`.toLowerCase().includes(q.toLowerCase()))), [entries, type, q]);

  // S15b T4: totales y exportación siguen el filtro y la búsqueda activos.
  const filtered = type !== 'all' || !!q;
  const totals = useMemo(() => {
    const s = { incomeBase: 0, expenseBase: 0, vatOut: 0, vatIn: 0, review: 0, moved: false };
    // S20 (art. 99 LIVA): el IVA soportado cuenta en su trimestre del IVA, como en el 303: fuera el de los
    // gastos de este periodo que se desgravan en otro, y dentro el de gastos de otras fechas que se desgravan aquí.
    const pFrom = periodKey(range.from), pTo = periodKey(range.to);
    for (const e of visible) {
      if (e.type === 'income') { s.incomeBase += e.base; s.vatOut += e.vat_amount; }
      else {
        s.expenseBase += e.base;
        const p = e.vat_period || periodKey(e.invoice_date);
        if (p >= pFrom && p <= pTo) s.vatIn += e.vat_amount; else s.moved = true;
      }
      if (e.needs_review) s.review++;
    }
    if (type !== 'income' && !q && vatMovedIn) { s.vatIn += vatMovedIn; s.moved = true; }
    return s;
  }, [visible, range.from, range.to, type, q, vatMovedIn]);

  const save = async (data) => {
    setSaving(true); setFormError(null);
    const res = data.id ? await ledgerApi.update(data.id, data) : await ledgerApi.create([data], false);
    setSaving(false);
    if (res.status === 409) { setFormError(t('finance.duplicateEntry')); return; }
    if (res.data?.field === 'vat_period') { setFormError(t('finance.vatPeriodError')); return; }
    if (!res.ok) { setFormError(apiErrorMessage(t, res)); return; }
    setEditing(null);
    toast.success(t('config.saved'));
    load();
  };

  const [deleting, setDeleting] = useState(null);
  const [removing, setRemoving] = useState(false);
  const remove = async () => {
    const e = deleting;
    setRemoving(true);
    const res = await ledgerApi.remove(e.id);
    setRemoving(false); setDeleting(null);
    if (res.ok) { setEntries(list => list.filter(x => x.id !== e.id)); toast.success(t('finance.deleted')); }
    else toast.error(apiErrorMessage(t, res));
  };

  // S15b F5: al marcarlo como cobrado/pagado se pide la fecha (antes se guardaba la de hoy).
  const [paying, setPaying] = useState(null);
  const [payBusy, setPayBusy] = useState(false);
  const [payError, setPayError] = useState(null);
  const setPaid = async (e, paid, paidAt) => {
    setPayBusy(true); setPayError(null);
    const res = await ledgerApi.update(e.id, paid ? { paid: true, paid_at: paidAt } : { paid: false });
    setPayBusy(false);
    if (res.ok) { setEntries(list => list.map(x => (x.id === e.id ? res.data.entry : x))); setPaying(null); }
    else if (paid) setPayError(apiErrorMessage(t, res));
  };
  const togglePaid = (e) => { if (e.paid) setPaid(e, false); else { setPayError(null); setPaying(e); } };

  // Export para la gestoría: libro registro con columnas estándar.
  const exportTable = {
    name: t('finance.ledgerSheet'),
    columns: [
      ['invoice_date', t('finance.date'), 'date'], ['type_label', t('finance.type')], ['invoice_number', t('finance.invoiceNumber')],
      ['party_name', t('finance.party')], ['party_nif', t('finance.nif')], ['concept', t('finance.concept')], ['category_label', t('finance.category')],
      ['base', t('finance.base'), 'money'], ['vat_rate', t('finance.vatRate')], ['vat_amount', t('finance.vat'), 'money'],
      ['irpf_rate', t('finance.irpfRate')], ['irpf_amount', t('finance.irpf'), 'money'], ['total', t('finance.total'), 'money'], ['paid_label', t('finance.paidCol')],
      ['vat_quarter', t('finance.vatQuarterCol')]
    // S15b L2: `type` = cómo sale en el CSV (fecha DD/MM/AAAA, importes con 2 decimales).
    ].map(([key, label, type]) => ({ key, label, type })),
    rows: visible.slice().sort((a, b) => a.invoice_date.localeCompare(b.invoice_date)).map(e => ({
      ...e, type_label: e.type === 'income' ? t('finance.income') : t('finance.expense'),
      category_label: e.category ? categoryLabel(t, e.category) : '', paid_label: e.paid ? t('common.yes') : t('common.no'),
      vat_quarter: vatQuarterOf(t, e)
    }))
  };
  const periodLabel = quarter ? `${t('finance.quarterShort', { n: quarter })}_${year}` : `${year}`;
  // S15b T4: nada que exportar → se avisa en vez de bajar un libro vacío.
  const exportLedger = async (format) => {
    if (!exportTable.rows.length) { toast.info(t(entries?.length ? 'finance.exportNoneFiltered' : 'finance.exportEmpty')); return; }
    const { exportDoc } = await import('../../middleware/exports');
    await exportDoc(format, ledgerDoc, { t, lang });
  };
  const ledgerDoc = { title: `${t('finance.ledgerSheet')} ${periodLabel.replace('_', ' ')}`, fileBase: `libro_${periodLabel}`, tables: [exportTable] };

  // S15b T4: si se guardan facturas de otro trimestre, decir dónde han quedado.
  const onImported = (saved) => {
    setImporting(false);
    const out = periodsOutside(saved, range, t);
    if (out.size) {
      const n = [...out.values()].reduce((a, b) => a + b, 0);
      toast.info(t('finance.import.savedElsewhere', { n, periods: [...out].map(([p, c]) => (out.size > 1 ? `${p} (${c})` : p)).join(', ') }), { duration: 9000 });
    }
    load();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="input !w-auto !h-9 text-sm" aria-label={t('finance.year')}>
            {[cq.year + 1, cq.year, cq.year - 1, cq.year - 2].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <Segmented value={quarter} onChange={setQuarter} size="sm" label={t('finance.quarter')}
            options={[...[1, 2, 3, 4].map(n => ({ value: n, label: quarterLabel(t, n) })), { value: 0, label: t('finance.fullYear') }]} />
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setImporting(true)} className="btn btn-primary btn-sm"><ScanLine size={14} /> {t('finance.readInvoices')}</button>
          <button onClick={() => { setFormError(null); setEditing(emptyEntry()); }} className="btn btn-secondary btn-sm"><Plus size={14} /> {t('finance.addEntry')}</button>
          <ExportMenu formats={['csv', 'xlsx', 'ods', 'pdf']} doc={ledgerDoc} onExport={exportLedger} />
        </div>
      </div>

      {importing && <InvoiceImport profile={profile} onCancel={() => setImporting(false)} onSaved={onImported} />}

      {/* Sin apuntes no hay métricas: solo el estado vacío (nada de ceros). */}
      {entries?.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
          <Kpi label={t('finance.incomeBase')} value={signedEur(totals.incomeBase, lang)} />
          <Kpi label={t('finance.expenseBase')} value={signedEur(totals.expenseBase, lang)} />
          <Kpi label={t(totals.vatOut - totals.vatIn < 0 ? 'finance.vatBalanceNeg' : 'finance.vatBalance')} value={eur(Math.abs(totals.vatOut - totals.vatIn), lang)}
            hint={t('finance.vatSplit').replace('{out}', signedEur(totals.vatOut, lang)).replace('{in}', signedEur(totals.vatIn, lang)) + (totals.moved ? ` · ${t('finance.vatMovedNote')}` : '')} />
          <Kpi label={t('finance.result')} value={signedEur(totals.incomeBase - totals.expenseBase, lang)}
            tone={totals.incomeBase - totals.expenseBase > 0 ? 'var(--positive)' : totals.incomeBase - totals.expenseBase < 0 ? 'var(--negative)' : undefined} />
        </div>
      )}

      {failure ? (
        <ErrorState offline={isConnectivityError(failure)} message={apiErrorMessage(t, failure)} onRetry={load} />
      ) : entries === null ? (
        <div className="card p-4 flex flex-col gap-3" aria-busy="true">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-10" />)}</div>
      ) : entries.length === 0 && !importing ? (
        <EmptyState icon={BookOpen} title={t(hasAny ? 'finance.emptyPeriodTitle' : 'finance.emptyTitle')} description={t(hasAny ? 'finance.emptyPeriodDesc' : 'finance.emptyDesc')}>
          <button onClick={() => setImporting(true)} className="btn btn-primary"><ScanLine size={16} /> {t('finance.readInvoices')}</button>
          <button onClick={() => setEditing(emptyEntry())} className="btn btn-secondary"><Plus size={16} /> {t('finance.addEntry')}</button>
        </EmptyState>
      ) : entries.length > 0 && (
        <Section aside={
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--text-muted)' }} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('finance.search')} aria-label={t('finance.search')} className="input !h-8 !pl-8 text-sm sm:!w-56" />
            </div>
            <Segmented value={type} onChange={setType} size="sm" options={[
              { value: 'all', label: t('history.filterAll') }, { value: 'income', label: t('finance.incomes') }, { value: 'expense', label: t('finance.expenses') }
            ]} />
          </div>}>
          {truncated && (
            <p role="note" className="text-xs mb-3 flex items-center gap-1.5" style={{ color: 'var(--warning)' }}><AlertTriangle size={13} className="shrink-0" /> {financeTexts(lang)('ledgerTruncated', { n: entries.length.toLocaleString(localeOf(lang)) })}</p>
          )}
          {filtered && visible.length > 0 && (
            <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>{t('finance.filteredTotals', { n: visible.length, total: entries.length })}</p>
          )}
          {totals.review > 0 && (
            <p className="text-xs mb-3 flex items-center gap-1.5" style={{ color: 'var(--warning)' }}><AlertTriangle size={13} /> {t('finance.reviewCount', { n: totals.review })}</p>
          )}
          <ul className="flex flex-col -mx-2">
            {visible.map(e => (
              <li key={e.id} className="group flex items-center gap-2 sm:gap-3 rounded-lg px-2 py-2.5" style={{ borderTop: '1px solid var(--border)' }}>
                <span className="shrink-0 w-2 h-9 rounded-full" style={{ background: e.type === 'income' ? 'var(--positive)' : 'var(--text-muted)' }} aria-hidden="true" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                    {e.party_name || e.party_nif || '—'}
                    {e.needs_review && <AlertTriangle size={13} style={{ color: 'var(--warning)' }} aria-label={t('finance.totalMismatch')} />}
                    {vatPeriodTag(t, e) && <Badge tone="accent">{vatPeriodTag(t, e)}</Badge>}
                  </p>
                  <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                    {isoDate(e.invoice_date, lang)}{e.invoice_number ? ` · ${e.invoice_number}` : ''}{e.category ? ` · ${categoryLabel(t, e.category)}` : ''}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-semibold tabular" style={{ color: e.type === 'income' ? 'var(--positive)' : 'var(--text-primary)' }}>
                    {(e.type === 'income') === (e.total >= 0) ? '+' : '−'}{eur(Math.abs(e.total), lang)}
                  </p>
                  <p className="text-[11px] tabular" style={{ color: 'var(--text-muted)' }}>{t('finance.vat')} {signedEur(e.vat_amount, lang)}</p>
                </div>
                {e.is_rectification ? <span className="shrink-0 hidden sm:inline-flex"><Badge tone="accent">{t('invoices.state.rectification')}</Badge></span> : (
                <button onClick={() => togglePaid(e)} className="shrink-0 hidden sm:inline-flex" title={e.type === 'income' ? t('finance.markCollected') : t('finance.markPaid')}>
                  {e.paid ? <Badge tone="positive"><Check size={11} /> {e.type === 'income' ? t('finance.collected') : t('finance.paid')}</Badge>
                    : <Badge tone={e.type === 'income' ? 'warning' : 'muted'}>{e.type === 'income' ? t('finance.pendingCollection') : t('finance.pendingPayment')}</Badge>}
                </button>)}
                {/* Sesión 10: iconos discretos en escritorio (aparecen al pasar por la fila) y
                    solo el lápiz en móvil, para que se lea el nombre. */}
                {/* Sesión 11: el apunte de una factura emitida en Nokfi se cambia rectificando la factura. */}
                {e.invoice_id ? (
                  <Link to={`/app/finanzas/facturas?open=${e.invoice_id}`} className="btn btn-ghost btn-sm !px-2" title={t('invoices.openInvoice')} aria-label={t('invoices.openInvoice')}><FileText size={14} /></Link>
                ) : (<>
                  <button onClick={() => { setFormError(null); setEditing(e); }} className="btn btn-ghost btn-sm !px-2 sm:opacity-40 sm:group-hover:opacity-100 focus-visible:opacity-100" aria-label={t('finance.editEntry')}><Pencil size={14} /></button>
                  <button onClick={() => setDeleting(e)} className="btn btn-ghost btn-sm !px-2 hidden sm:inline-flex sm:opacity-40 sm:group-hover:opacity-100 focus-visible:opacity-100" aria-label={t('finance.delete')}><Trash2 size={14} /></button>
                </>)}
              </li>
            ))}
          </ul>
          {visible.length === 0 && <p className="text-sm py-6 text-center" style={{ color: 'var(--text-secondary)' }}>{t('finance.noResults')}</p>}
        </Section>
      )}

      {editing && <EntryForm initial={editing} legalForm={profile?.legalForm} saving={saving} error={formError} onClose={() => setEditing(null)} onSave={save}
        onDelete={() => { const e = editing; setEditing(null); setDeleting(e); }} />}
      {paying && <PaidDateModal entry={paying} busy={payBusy} error={payError} onClose={() => setPaying(null)} onConfirm={(d) => setPaid(paying, true, d)} />}
      {deleting && (
        <ConfirmModal title={t('finance.delete')} text={`${t('finance.confirmDelete')} ${deleting.party_name || deleting.party_nif || ''}${deleting.invoice_number ? ` · ${deleting.invoice_number}` : ''}`}
          cta={t('finance.delete')} danger busy={removing} onConfirm={remove} onClose={() => setDeleting(null)} />
      )}
    </div>
  );
}
