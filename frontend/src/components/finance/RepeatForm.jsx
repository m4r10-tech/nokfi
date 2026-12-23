import { useState } from 'react';
import { Loader2, Repeat } from 'lucide-react';
import { invoicingApi } from '../../middleware/api';
import { useLang } from '../../context/LangContext';
import { useToast } from '../../context/ToastContext';
import { Field, ErrorBox, Modal, Segmented } from '../ui';
import { invoiceError } from './invoiceUtils';
import { isoDate, todayIso } from '../../utils/money';
import { EVERY, MONTH_TOKEN, firstDate, fillMonth, withToken } from '../../utils/recurring';

const tomorrow = () => { const d = new Date(`${todayIso()}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };

/** S21 — repetir una factura ya emitida (`invoice`, con el `email` que tiene hoy su cliente) o cambiar una repetición (`rec`). */
export default function RepeatForm({ invoice, email, rec, onClose, onSaved }) {
  const { t, lang } = useLang();
  const toast = useToast();
  const src = rec ? rec.body : invoice;
  const to = rec ? rec.customer?.email : email;
  const token = MONTH_TOKEN[lang] || MONTH_TOKEN.es;
  const [f, setF] = useState(() => (rec
    ? { every_months: rec.every_months, next_date: rec.next_date, end_date: rec.end_date || '', auto: rec.auto, send: rec.send, descriptions: src.lines.map(l => l.description) }
    : { every_months: 1, next_date: firstDate(invoice.issue_date, 1, todayIso()), end_date: '', auto: false, send: true, descriptions: src.lines.map(l => withToken(l.description, invoice.issue_date, invoice.lang, token)) }));
  const [touched, setTouched] = useState(!!rec); // con la fecha escrita a mano, cambiar la frecuencia no la mueve
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    const body = { ...f, end_date: f.end_date || null };
    const r = rec ? await invoicingApi.updateRecurring(rec.id, body) : await invoicingApi.createRecurring({ ...body, from_invoice_id: invoice.id });
    setBusy(false);
    if (!r.ok) {
      const field = r.data?.field;
      setError(field === 'next_date' ? t('recurring.eDate') : field === 'end_date' ? t('recurring.eEnd') : r.data?.error === 'not_repeatable' ? t('recurring.eNot') : invoiceError(t, r));
      return;
    }
    toast.success(t('recurring.savedOk', { date: isoDate(r.data.next_date, lang) }));
    onSaved(r.data);
  };

  return (
    <Modal title={rec ? t('recurring.editTitle') : t('recurring.repeatTitle', { n: invoice.number })} onClose={onClose} footer={<>
      <button type="button" onClick={onClose} className="btn btn-secondary">{t('common.cancel')}</button>
      <button type="submit" form="repeat-form" disabled={busy || f.descriptions.some(d => !d.trim())} className="btn btn-primary">{busy ? <Loader2 size={15} className="animate-spin" /> : <Repeat size={15} />} {rec ? t('common.save') : t('recurring.save')}</button>
    </>}>
      <form id="repeat-form" onSubmit={save} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label={t('recurring.every')} htmlFor="rp-every" className="sm:col-span-2">
            <select id="rp-every" className="input" value={f.every_months} onChange={(e) => { const every = Number(e.target.value); setF(p => ({ ...p, every_months: every, next_date: touched ? p.next_date : firstDate(invoice.issue_date, every, todayIso()) })); }}>
              {EVERY.map(n => <option key={n} value={n}>{t(`recurring.e${n}`)}</option>)}
            </select>
          </Field>
          <Field label={t('recurring.next')} htmlFor="rp-next"><input id="rp-next" type="date" className="input" required min={rec && rec.next_date < tomorrow() ? rec.next_date : tomorrow()} value={f.next_date} onChange={(e) => { setTouched(true); set('next_date', e.target.value); }} /></Field>
          <Field label={t('recurring.end')} htmlFor="rp-end"><input id="rp-end" type="date" className="input" min={f.next_date} value={f.end_date} onChange={(e) => set('end_date', e.target.value)} /></Field>
        </div>
        <div className="flex flex-col gap-2">
          <p className="field-label !mb-0">{t('recurring.concepts')}</p>
          {f.descriptions.map((d, i) => <input key={i} className="input" maxLength={480} required aria-label={`${t('recurring.concepts')} ${i + 1}`} value={d} onChange={(e) => set('descriptions', f.descriptions.map((x, j) => (j === i ? e.target.value : x)))} />)}
          {f.next_date && <p className="text-xs break-words" style={{ color: 'var(--text-muted)' }}>{t('recurring.conceptsHint', { token, example: fillMonth(f.descriptions[0] || '', f.next_date, src.lang) })}</p>}
        </div>
        {to ? (
          <label className="flex items-start gap-2.5 text-sm cursor-pointer" style={{ color: 'var(--text-primary)' }}>
            <input type="checkbox" className="w-4 h-4 mt-0.5 shrink-0" checked={f.send} onChange={(e) => set('send', e.target.checked)} /> <span className="min-w-0 break-words">{t('recurring.send', { email: to })}</span>
          </label>
        ) : <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('recurring.noEmail')}</p>}
        <div className="flex flex-col gap-2 items-start">
          <p className="field-label !mb-0">{t('recurring.mode')}</p>
          <Segmented label={t('recurring.mode')} value={f.auto ? 'auto' : 'ask'} onChange={(v) => set('auto', v === 'auto')} options={[{ value: 'ask', label: t('recurring.ask') }, { value: 'auto', label: t('recurring.auto') }]} />
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(f.auto ? 'recurring.autoHint' : 'recurring.askHint')}</p>
        </div>
        {error && <ErrorBox>{error}</ErrorBox>}
      </form>
    </Modal>
  );
}
