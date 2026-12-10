/**
 * Calendario fiscal (copia en ESM de backend/utils/fiscalCalendar.js) para la
 * página pública /calendario-fiscal-<año> (sesión 12), que no tiene sesión y
 * no puede llamar a /api/finance/calendar. `npm run check:seo` comprueba que
 * las dos copias dan las mismas fechas: si cambias una, cambia la otra.
 * Régimen general; si el plazo cae en fin de semana pasa al lunes; sin festivos.
 */

function iso(d) { return d.toISOString().slice(0, 10); }

/** Último día del plazo con el corrimiento de fin de semana (UTC, sin festivos). */
function deadline(year, month, day) {
  const d = new Date(Date.UTC(year, month - 1, day));
  const wd = d.getUTCDay();
  if (wd === 6) d.setUTCDate(d.getUTCDate() + 2);
  else if (wd === 0) d.setUTCDate(d.getUTCDate() + 1);
  return iso(d);
}

function lastDayOfFebruary(year) {
  return new Date(Date.UTC(year, 2, 0)).getUTCDate();
}

/**
 * Plazos cuyo VENCIMIENTO cae en `year`.
 * @returns {Array<{key, date, models:string[], period, applies:string[], conditional:boolean, kind}>}
 */
export function deadlinesForYear(year) {
  const prev = year - 1;
  const both = ['autonomo', 'sociedad'];
  const list = [
    { key: `${prev}-4T-111-115`, date: deadline(year, 1, 20), models: ['111', '115'], period: `4T ${prev}`, applies: both, conditional: true, kind: 'withholdings' },
    { key: `${prev}-4T-303-130`, date: deadline(year, 1, 30), models: ['303', '130'], period: `4T ${prev}`, applies: both, conditional: false, kind: 'quarterly' },
    { key: `${prev}-390`, date: deadline(year, 1, 30), models: ['390'], period: `${prev}`, applies: both, conditional: false, kind: 'vat_annual' },
    { key: `${prev}-190-180`, date: deadline(year, 1, 31), models: ['190', '180'], period: `${prev}`, applies: both, conditional: true, kind: 'withholdings_annual' },
    { key: `${prev}-347`, date: deadline(year, 2, lastDayOfFebruary(year)), models: ['347'], period: `${prev}`, applies: both, conditional: true, kind: 'third_parties' },
    { key: `${year}-1T`, date: deadline(year, 4, 20), models: ['303', '130', '111', '115'], period: `1T ${year}`, applies: both, conditional: false, kind: 'quarterly' },
    { key: `${year}-202-1P`, date: deadline(year, 4, 20), models: ['202'], period: `1P ${year}`, applies: ['sociedad'], conditional: false, kind: 'corporate_installment' },
    { key: `${prev}-100`, date: deadline(year, 6, 30), models: ['100'], period: `${prev}`, applies: ['autonomo'], conditional: false, kind: 'income_tax_annual' },
    { key: `${year}-2T`, date: deadline(year, 7, 20), models: ['303', '130', '111', '115'], period: `2T ${year}`, applies: both, conditional: false, kind: 'quarterly' },
    { key: `${prev}-200`, date: deadline(year, 7, 25), models: ['200'], period: `${prev}`, applies: ['sociedad'], conditional: false, kind: 'corporate_annual' },
    { key: `${year}-3T`, date: deadline(year, 10, 20), models: ['303', '130', '111', '115'], period: `3T ${year}`, applies: both, conditional: false, kind: 'quarterly' },
    { key: `${year}-202-2P`, date: deadline(year, 10, 20), models: ['202'], period: `2P ${year}`, applies: ['sociedad'], conditional: false, kind: 'corporate_installment' },
    { key: `${year}-202-3P`, date: deadline(year, 12, 20), models: ['202'], period: `3P ${year}`, applies: ['sociedad'], conditional: false, kind: 'corporate_installment' }
  ];
  return list.sort((a, b) => a.date.localeCompare(b.date));
}

/** Filtra por forma jurídica; el 130 solo aplica a autónomos (lo quita de los trimestrales de sociedades). */
export function deadlinesFor(year, legalForm) {
  return deadlinesForYear(year)
    .filter(d => !legalForm || d.applies.includes(legalForm))
    .flatMap(d => (legalForm === 'sociedad' ? forCompany(d) : [d]))
    .filter(d => d.models.length);
}

/** S15b (U10): en una sociedad el trimestral es solo el IVA (303, sin «IRPF»)
 *  y los 111/115 van aparte, como «Si te aplica» (igual que en el 4T). */
function forCompany(d) {
  const models = d.models.filter(m => m !== '130');
  if (d.kind !== 'quarterly') return [{ ...d, models }];
  const withholdings = models.filter(m => m === '111' || m === '115');
  const out = [{ ...d, models: models.filter(m => !withholdings.includes(m)), kind: 'quarterly_vat' }];
  if (withholdings.length) out.push({ ...d, key: `${d.key}-111-115`, models: withholdings, conditional: true, kind: 'withholdings' });
  return out;
}

/** Fecha de pago del 303/130 de un trimestre (Q4 → 30 de enero del año siguiente). Igual que en el backend. */
export function quarterlyDueDate(year, quarter) {
  if (quarter === 4) return deadline(year + 1, 1, 30);
  return deadline(year, quarter * 3 + 1, 20);
}

/** '2026-Q2': trimestre de una fecha ISO. */
export function periodKey(dateIso) {
  return `${String(dateIso).slice(0, 4)}-Q${Math.floor((Number(String(dateIso).slice(5, 7)) - 1) / 3) + 1}`;
}

/**
 * Gasto de un trimestre cuyo plazo del 303 ya acabó (art. 99 LIVA): devuelve el trimestre
 * de hoy ('2026-Q4') para desgravar allí su IVA, o null si aún entra en el suyo. Igual que en el backend.
 */
export function lateVatPeriod(invoiceDate, todayIso = iso(new Date())) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(invoiceDate || ''))) return null;
  const key = periodKey(invoiceDate);
  const due = quarterlyDueDate(Number(key.slice(0, 4)), Number(key.slice(-1)));
  return todayIso > due ? periodKey(todayIso) : null;
}
