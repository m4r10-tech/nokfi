/**
 * Páginas públicas indexables (sesión 12, SEO) — lista ÚNICA.
 *
 * La usan el router (App.jsx), el selector de idioma, las metaetiquetas
 * (useSeo), el pie con las herramientas y el script de prerender + sitemap
 * (scripts/prerender.mjs). Añadir una página pública = añadirla aquí.
 *
 * Idiomas en Google: castellano en la raíz y inglés bajo /en (hreflang).
 * fr/it/de/pl siguen en la app, pero no tienen URL propia.
 *
 * `strict`: el contenido largo solo existe en es/en → la página se muestra
 * siempre en el idioma de su URL. Sin `strict` (landing, precios), la URL
 * manda si el visitante usa es/en; con fr/it/de/pl se le muestra su idioma.
 */
import { GUIDE_SLUGS } from './guideSlugs.js';

export const SITE = 'https://nokfi.app';
export const SEO_LANGS = ['es', 'en'];

/* global __BUILD_YEAR__ */
/**
 * Años del calendario fiscal público: el del build y el siguiente. En el navegador es el año
 * del build (vite.config.js), no el del reloj: con el reloj, el 1 de enero la web pedía páginas
 * que ese build no tiene y las que sí tiene salían como «Página no encontrada».
 */
const BUILD_YEAR = typeof __BUILD_YEAR__ === 'undefined' ? new Date().getFullYear() : __BUILD_YEAR__;
export const CALENDAR_YEARS = [BUILD_YEAR, BUILD_YEAR + 1];

/** Direcciones de calendarios ya pasados ({ from, to }): llevan al del año del build. 2026 fue el primero publicado. */
const calendarPaths = (y) => ({ es: `/calendario-fiscal-${y}`, en: `/en/spain-tax-calendar-${y}` });
export const OLD_CALENDARS = Array.from({ length: Math.max(0, BUILD_YEAR - 2026) }, (_, i) => 2026 + i)
  .flatMap(y => SEO_LANGS.map(l => ({ lang: l, from: calendarPaths(y)[l], to: calendarPaths(BUILD_YEAR)[l] })));

const BASE = [
  { id: 'home', paths: { es: '/home', en: '/en' }, priority: 1 },
  { id: 'pricing', paths: { es: '/pricing', en: '/en/pricing' }, priority: 0.9 },
  { id: 'autonomo', tool: true, strict: true, paths: { es: '/calculadora-cuota-autonomos', en: '/en/spain-self-employed-quota-calculator' }, priority: 0.9 },
  { id: 'iva', tool: true, strict: true, paths: { es: '/calculadora-iva', en: '/en/spain-vat-calculator' }, priority: 0.9 },
  { id: 'irpf', tool: true, strict: true, paths: { es: '/calculadora-retencion-irpf', en: '/en/spain-irpf-withholding-calculator' }, priority: 0.8 },
  { id: 'empleado', tool: true, strict: true, paths: { es: '/calculadora-coste-empleado', en: '/en/spain-employee-cost-calculator' }, priority: 0.8 },
  { id: 'hora', tool: true, strict: true, paths: { es: '/calculadora-precio-hora', en: '/en/hourly-rate-calculator' }, priority: 0.8 },
  ...CALENDAR_YEARS.map((y, i) => ({
    id: `calendario-${y}`, tool: i === 0, toolId: 'calendario', year: y, strict: true,
    paths: calendarPaths(y), priority: i === 0 ? 0.9 : 0.7
  })),
  { id: 'nif', tool: true, strict: true, paths: { es: '/validar-nif', en: '/en/spanish-nif-validator' }, priority: 0.8 },
  { id: 'guides', strict: true, paths: { es: '/guias', en: '/en/guides' }, priority: 0.7 },
  ...GUIDE_SLUGS.map(g => ({ id: `guide-${g.id}`, guide: g.id, strict: true, paths: { es: `/guias/${g.es}`, en: `/en/guides/${g.en}` }, priority: 0.7 })),
  { id: 'api-docs', paths: { es: '/api-docs', en: '/en/api-docs' }, priority: 0.5 },
  { id: 'privacy', paths: { es: '/privacidad' }, priority: 0.3 },
  { id: 'terms', paths: { es: '/terminos' }, priority: 0.3 },
  { id: 'dpa', paths: { es: '/encargo-tratamiento' }, priority: 0.2 }
];

export const SEO_PAGES = BASE;

/** Herramientas del pie y de los enlaces internos, en orden. */
export const TOOL_IDS = ['autonomo', 'iva', 'irpf', 'empleado', 'hora', `calendario-${CALENDAR_YEARS[0]}`, 'nif'];

const byPath = new Map();
for (const page of SEO_PAGES) {
  for (const [lang, path] of Object.entries(page.paths)) byPath.set(path, { page, lang });
}

const clean = (pathname) => (pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname);

/** { page, lang } de una ruta pública, o null. */
export function seoMatch(pathname) {
  return byPath.get(clean(pathname)) || null;
}

export function pageById(id) {
  return SEO_PAGES.find(p => p.id === id) || null;
}

/** Ruta de una página en un idioma (cae al castellano si no hay versión). */
export function pathFor(id, lang) {
  const page = pageById(id);
  if (!page) return '/home';
  return page.paths[lang] || page.paths.es;
}

/** Idioma de contenido de los enlaces públicos: en solo si el visitante lee inglés. */
export const seoLang = (lang) => (lang === 'en' ? 'en' : 'es');

/**
 * S18b: rutas de la SPA con versión en inglés, como /pricing y /en/pricing, pero sin
 * prerender, sitemap ni canonical (no son SEO_PAGES): la página de pago /pago/<plan>
 * y /en/pago/<plan>. Se comportan como una página sin `strict`.
 */
const LANG_ROUTES = [{ id: 'pago', prefix: { es: '/pago/', en: '/en/pago/' } }];

/** { page: { id, paths }, lang } de una ruta de LANG_ROUTES (misma forma que seoMatch), o null. */
export function langRouteMatch(pathname) {
  for (const r of LANG_ROUTES) {
    for (const [lang, pre] of Object.entries(r.prefix)) {
      if (!pathname.startsWith(pre) || pathname.length === pre.length) continue;
      const rest = pathname.slice(pre.length);
      return { page: { id: r.id, paths: Object.fromEntries(Object.entries(r.prefix).map(([l, p]) => [l, p + rest])) }, lang };
    }
  }
  return null;
}

/** Página de pago de un plan en el idioma de contenido `lang` (es o en; el resto, es). */
export const pagoPath = (planId, lang) => `${seoLang(lang) === 'en' ? '/en' : ''}/pago/${encodeURIComponent(planId)}`;

/**
 * Idioma que se muestra en `pathname` para un visitante con idioma `userLang`.
 * Fuera de las páginas públicas registradas, el del visitante.
 */
export function effectiveLang(pathname, userLang) {
  const m = seoMatch(pathname) || langRouteMatch(pathname);
  if (!m) return userLang;
  if (m.page.strict || SEO_LANGS.includes(userLang)) return m.lang;
  return userLang;
}
