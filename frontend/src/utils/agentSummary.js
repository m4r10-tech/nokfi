/**
 * S19 — textos de la pestaña Agentes. Solo cambia cómo se ve: el comprobante firmado queda igual.
 * Los importes y fechas se buscan en su sitio exacto (nunca dentro del texto de un cliente).
 */
const MONEY = ['total', 'total_with_vat', 'balance'];

/** «−50.82 € · Papelería · 2026-12-02» → importe y fecha legibles. Lo demás no se toca. */
function item(s, { eur, date }) {
  // Sin «lookbehind»: Safari antiguo no lo entiende.
  return s
    .replace(/^([+−])(-?\d+(?:\.\d+)?) €(?= · )/, (_, sign, n) => eur(sign === '−' ? -Number(n) : Number(n)))
    .replace(/^(\S+ × .* · )(-?\d+(?:\.\d+)?) €$/, (_, head, n) => head + eur(Number(n)))
    .replace(/( · )(\d{4}-\d{2}-\d{2})$/, (_, dot, d) => dot + date(d));
}

/* S23: el antes y el después de cada campo, con el nombre que tiene en el libro y en la libreta. */
const FIELD = {
  party_name: 'finance.party', party_nif: 'finance.nif', party_email: 'login.email', invoice_number: 'finance.invoiceNumber', invoice_date: 'finance.date', due_date: 'finance.dueDate', concept: 'finance.concept', category: 'finance.category',
  base: 'finance.base', vat_rate: 'finance.vatRate', vat_amount: 'finance.vat', irpf_rate: 'finance.irpfRate', irpf_amount: 'finance.irpf', total: 'finance.total', vat_period: 'finance.vatQuarterCol', paid: 'finance.paidCol',
  name: 'invoices.customerName', tax_id: 'finance.nif', email: 'login.email', address: 'invoices.address', postal_code: 'invoices.postalCode', city: 'invoices.city', province: 'invoices.province', country: 'invoices.country', equivalence_surcharge: 'invoices.surchargeShort',
  every_months: 'approvals.fEvery', next_date: 'approvals.fNext', end_date: 'approvals.fEnd', auto: 'approvals.fAuto', send: 'approvals.fSend', active: 'approvals.fActive'
};
function changeLine({ field, from, to }, { t, eur, date, num }) {
  const show = (v) => {
    if (v === null) return t('approvals.empty');
    if (typeof v === 'boolean') return t(v ? 'common.yes' : 'common.no');
    if (typeof v === 'number') return /_rate$|^every_months$/.test(field) ? num(v) : eur(v);
    return /_date$/.test(field) ? date(v) : field === 'vat_period' ? `${t('finance.quarterShort', { n: v.slice(-1) })} ${v.slice(0, 4)}` : v;
  };
  return t('approvals.change', { field: FIELD[field] ? t(FIELD[field]) : field, from: show(from), to: show(to) });
}
const LABEL = { document: 'document', documents: 'documents', replaces: 'replaces', saved_email: 'savedEmail', no_saved_email: 'noSavedEmail' };

/* S23: presupuestos, cobros, trimestre y facturas que se repiten. */
const FLAG = { unconfirmed_email: 'unconfirmed', accept_online: 'online', as_business: 'business', closes_link: 'closesLink', not_accepted: 'notAccepted', no_supplier_email: 'noSupplierEmail', insist: 'insist' };
const DATED = { deposit_paid_on: 'depositPaid', valid_until: 'validUntil', due_date: 'dueOn', next_date: 'nextOn', end_date: 'endOn' };
/** Un dato de estos → su línea, o null si no es de los de aquí. */
function moreLine(k, v, s, { t, eur, date }) {
  const put = (name, x) => t(`approvals.${name}`, { x });
  if (FLAG[k]) return put(FLAG[k]);
  if (DATED[k]) return put(DATED[k], date(v));
  if (k === 'send_to') return put('sendTo', v);
  if (k === 'deposit') return put('deposit', eur(v));
  if (k === 'day_limit') return put('dayLimit', eur(v)); // S24
  if (k === 'quote_status') return put('newStatus', t(`quotes.${v}`));
  if (k === 'reminder_stage') return put('stage', v);
  if (k === 'every_months') return t(`recurring.e${v}`);
  if (k === 'auto') return put(!v ? 'autoAsk' : s.send_to ? 'autoSend' : 'autoOnly');
  return null;
}
/** Lo que el dueño no debe pasar por alto: va en ámbar. */
export const loudLines = (s, t) => [t('approvals.savedEmail', { x: s?.saved_email }), ...['noSavedEmail', 'unconfirmed', 'business', 'closesLink', 'notAccepted', 'noSupplierEmail', 'autoSend', 'autoOnly'].map(k => t(`approvals.${k}`))];

/** Datos de una acción en líneas cortas. `fmt` = { t, eur, date, num }. Igual que en el email (backend/utils/ownerEmails.js). El aviso de otra cuenta (`other_iban`) va aparte, en rojo: lo dibuja quien llama. */
export function summaryLines(s, fmt) {
  const hide = s?.items ? ['type', 'count', 'total'] : []; // con los conceptos ya se ve
  return Object.entries(s || {}).filter(([k, v]) => !hide.includes(k) && v !== null && v !== '' && v !== undefined).flatMap(([k, v]) => {
    if (k === 'changes') return v.map(c => changeLine(c, fmt));
    if (LABEL[k]) return [fmt.t(`approvals.${LABEL[k]}`, { x: Array.isArray(v) ? v.join(', ') : v })];
    if (k === 'message') return [`«${v}»`];
    const more = moreLine(k, v, s, fmt);
    if (more) return [more];
    if (Array.isArray(v)) return v.map(x => item(String(x), fmt));
    if (MONEY.includes(k) && typeof v === 'number') return [fmt.eur(v)];
    if (k === 'paid_at' || k === 'invoice_date') return [fmt.date(v)];
    if (k === 'ledger_entry_id' || k === 'rectifies_id') return [`#${v}`];
    if (k === 'task_id') return [`#${String(v).replace(/^action:/, '')}`];
    if (k === 'other_iban') return [];
    if (k === 'notes') return [`«${v}»`];
    return [String(v)];
  });
}

export const entryLine = (s, fmt) => item(String(s || ''), fmt);

/** Nombre legible de la herramienta; si no lo conocemos, el técnico. */
export function toolLabel(tool, t) {
  const key = `dev.ag_t_${String(tool).replace(':', '_')}`;
  const v = t(key);
  return v && v !== key ? v : tool;
}

/** Máximo que manda de verdad (el más bajo), o null si no hay. */
export function effectiveLimit(profile, rules) {
  const known = [profile?.max_amount, rules?.max_amount].filter(n => typeof n === 'number');
  return known.length ? Math.min(...known) : null;
}
