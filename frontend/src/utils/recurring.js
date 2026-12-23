/** S21 — facturas que se repiten: fechas y el mes en los conceptos (mismo criterio que services/invoicing/recurring.js). */
const LOCALES = { es: 'es-ES', en: 'en-GB', fr: 'fr-FR', it: 'it-IT', de: 'de-DE', pl: 'pl-PL' };
const locale = (lang) => LOCALES[lang] || LOCALES.es;
/** Lo que se escribe en el concepto para que salga el mes de cada factura. */
export const MONTH_TOKEN = { es: '{mes}', en: '{month}', fr: '{mois}', it: '{mese}', de: '{monat}', pl: '{miesiąc}' };
export const EVERY = [1, 2, 3, 6, 12];

export function addMonths(iso, months, day = Number(iso.slice(8, 10))) {
  const y = Number(iso.slice(0, 4)), m = Number(iso.slice(5, 7)) - 1 + months;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(day, last))).toISOString().slice(0, 10);
}

/** Primera fecha posterior a hoy, contando desde la factura. */
export function firstDate(issueDate, every, today) {
  let i = 1;
  while (addMonths(issueDate, every * i) <= today) i++;
  return addMonths(issueDate, every * i);
}

export const fillMonth = (text, date, lang) => String(text).replace(/\{(?:mes|month|mois|mese|monat|miesiac|miesiąc)\}/gi,
  new Date(`${date}T00:00:00Z`).toLocaleDateString(locale(lang), { month: 'long', year: 'numeric', timeZone: 'UTC' }));

/** «Mantenimiento diciembre 2026» → «Mantenimiento {mes}», si es el mes de la factura. */
export function withToken(text, issueDate, lang, token) {
  const month = new Date(`${issueDate}T00:00:00Z`).toLocaleDateString(locale(lang), { month: 'long', timeZone: 'UTC' });
  // Sin «lookbehind»: Safari antiguo no lo entiende.
  const re = new RegExp(`(^|[^\\p{L}])${month}(?:\\s+(?:de\\s+)?${issueDate.slice(0, 4)})?(?![\\p{L}\\d])`, 'giu');
  return String(text).replace(re, (_, before) => `${before}${token}`);
}
