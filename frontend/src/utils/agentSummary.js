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

/** Datos de una acción en líneas cortas. `fmt` = { eur, date }. El aviso de otra cuenta (`other_iban`) va aparte, en rojo: lo dibuja quien llama. */
export function summaryLines(s, fmt) {
  const hide = s?.items ? ['type', 'count', 'total'] : []; // con los conceptos ya se ve
  return Object.entries(s || {}).filter(([k, v]) => !hide.includes(k) && v !== null && v !== '' && v !== undefined).flatMap(([k, v]) => {
    if (Array.isArray(v)) return v.map(x => item(String(x), fmt));
    if (MONEY.includes(k) && typeof v === 'number') return [fmt.eur(v)];
    if (k === 'paid_at') return [fmt.date(v)];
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
