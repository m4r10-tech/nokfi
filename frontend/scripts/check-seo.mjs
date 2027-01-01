/**
 * Comprobaciones de la sesión 12 (SEO). Uso: npm run check:seo
 *  1. El calendario fiscal del frontend (página pública) y el del backend
 *     (app, API, avisos por email) dan las mismas fechas.
 *  2. Cada página pública tiene contenido en es y en (título, descripción,
 *     H1, FAQ) y las rutas no se repiten.
 *  3. S15b (U8): la imagen al compartir es cuadrada (og:image 512x512 que
 *     existe en public/ con esas medidas, twitter:card=summary) en index.html
 *     y, si hay build, en todas las páginas prerenderizadas de dist/.
 *  4. /llms.txt (resumen para los asistentes de IA): si hay build, existe en
 *     dist/, es texto (no la SPA) y enlaza todas las páginas públicas. La
 *     clave de IndexNow de scripts/indexnow.mjs está publicada en public/.
 *  5. S17: ningún texto de marketing dice que Nokfi «emite facturas con
 *     VERI*FACTU» sin matizar (el envío a la AEAT está apagado): ni index.html,
 *     ni about.js, ni el contenido de las guías, ni los 6 idiomas, ni el dist
 *     (llms.txt y páginas prerenderizadas).
 *  6. S17: si hay build, dist/404.html (la que Nginx sirve con estado 404)
 *     existe, es la página NotFound, lleva noindex en el HTML y no lleva
 *     canonical ni la marca data-prerendered (main.jsx la repinta).
 *  7. Cifras de cotización: los textos de las calculadoras (es y en) dicen las de
 *     utils/spainRates.js. Si la tabla es de un año pasado, avisa (sin fallar: la orden
 *     de cotización puede salir en marzo).
 *  8. Calendario: la web de dist/ se hizo este año y las direcciones de los años pasados
 *     llevan al calendario de este año.
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deadlinesFor, quarterlyDueDate, lateVatPeriod } from '../src/utils/fiscalCalendar.js';
import { SEO_PAGES, SITE, CALENDAR_YEARS, OLD_CALENDARS } from '../src/seo/routes.js';
import * as rates from '../src/utils/spainRates.js';
import es from '../src/seo/content/es.js';
import en from '../src/seo/content/en.js';

const require = createRequire(import.meta.url);
const backend = require('../../backend/utils/fiscalCalendar.js');
const backendFinance = require('../../backend/utils/finance.js');

let problems = 0;
const fail = (msg) => { problems++; console.log('❌', msg); };

for (let y = 2025; y <= 2030; y++) {
  for (const form of [undefined, 'autonomo', 'sociedad']) {
    if (JSON.stringify(deadlinesFor(y, form)) !== JSON.stringify(backend.deadlinesFor(y, form))) fail(`calendario ${y} ${form || 'todos'}: el frontend y el backend no coinciden`);
  }
  // S20: plazo del 303 de cada trimestre (aviso de gasto metido tarde en el formulario del libro).
  for (let q = 1; q <= 4; q++) {
    if (quarterlyDueDate(y, q) !== backend.quarterlyDueDate(y, q)) fail(`plazo del 303 ${q}T ${y}: el frontend y el backend no coinciden`);
  }
  for (const d of [`${y}-01-15`, `${y}-03-31`, `${y}-06-30`, `${y}-09-01`, `${y}-12-31`]) {
    for (const today of [`${y}-04-20`, `${y}-04-21`, `${y}-07-21`, `${y}-10-21`, `${y + 1}-01-31`, `${y + 1}-03-01`]) {
      if (lateVatPeriod(d, today) !== backendFinance.lateVatPeriod(d, today)) fail(`gasto tarde ${d} visto el ${today}: el frontend y el backend no coinciden`);
    }
  }
}

const seen = new Set();
for (const page of SEO_PAGES) {
  for (const path of Object.values(page.paths)) {
    if (seen.has(path)) fail(`ruta repetida: ${path}`);
    seen.add(path);
  }
  const key = page.toolId || page.id.replace(/^guide-/, '');
  for (const [lang, c] of [['es', es], ['en', en]]) {
    const item = page.guide ? c.guides[page.guide] : page.tool || page.toolId ? c.tools[key] : null;
    if ((page.guide || page.tool || page.toolId) && !item) { fail(`${page.id}: falta el contenido en ${lang}`); continue; }
    if (!item) continue;
    for (const f of ['title', 'description', 'h1', 'intro']) if (!item[f]) fail(`${page.id} (${lang}): falta ${f}`);
    if (item.title && item.title.length > 65) fail(`${page.id} (${lang}): título de ${item.title.length} caracteres (máx. 65)`);
    if (item.description && (item.description.length < 70 || item.description.length > 160)) fail(`${page.id} (${lang}): descripción de ${item.description.length} caracteres (70-160)`);
    if (!item.faq?.length) fail(`${page.id} (${lang}): sin preguntas frecuentes`);
    // Una guía que cita datos con fecha (precios de otros programas) lleva su propia fecha de actualización.
    if (item.priced && !/^\d{4}-\d{2}-\d{2}$/.test(item.updated || '')) fail(`${page.id} (${lang}): guía con precios sin fecha propia (updated)`);
    // S23: las fechas de 2028 son de una norma de noviembre de 2026: la guía que las cita no puede decir que se actualizó antes.
    if (page.guide && /2028/.test(JSON.stringify(item)) && (item.updated || '') < '2026-11') fail(`${page.id} (${lang}): cita fechas de 2028 y su fecha de actualización es anterior`);
  }
}

// 3. Imagen al compartir cuadrada (U8).
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const metaOf = (html, attr, name) => (html.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`)) || [])[1];
function checkShare(file, html) {
  const img = metaOf(html, 'property', 'og:image');
  const w = metaOf(html, 'property', 'og:image:width');
  const h = metaOf(html, 'property', 'og:image:height');
  if (!img) return fail(`${file}: sin og:image`);
  if (!w || w !== h) fail(`${file}: og:image no es cuadrada (${w}x${h})`);
  if (metaOf(html, 'name', 'twitter:card') !== 'summary') fail(`${file}: twitter:card debe ser summary`);
  if (metaOf(html, 'name', 'twitter:image') !== img) fail(`${file}: twitter:image distinta de og:image`);
  const local = path.join(ROOT, 'public', new URL(img).pathname);
  if (!fs.existsSync(local)) return fail(`${file}: ${img} no existe en public/`);
  const png = fs.readFileSync(local);
  const pw = png.readUInt32BE(16), ph = png.readUInt32BE(20);
  if (pw !== ph || String(pw) !== w) fail(`${file}: la imagen mide ${pw}x${ph} y las etiquetas dicen ${w}x${h}`);
  // S15b: la imagen de los datos estructurados (la que usa Google en los resultados) es la
  // misma que la de compartir; nunca la vieja og-image.png (rectangular, logo pequeño).
  if (html.includes('/og-image.png')) fail(`${file}: cita la imagen vieja og-image.png`);
  for (const m of html.matchAll(/"image":"([^"]+)"/g)) if (m[1] !== img) fail(`${file}: JSON-LD con image ${m[1]} (debe ser ${img})`);
}
// La URL vieja sigue publicada para los resultados que Google ya tiene guardados: que sea la cuadrada.
{
  const old = path.join(ROOT, 'public', 'og-image.png');
  if (fs.existsSync(old)) { const b = fs.readFileSync(old); if (b.readUInt32BE(16) !== b.readUInt32BE(20)) fail('public/og-image.png sigue siendo la imagen vieja (no cuadrada)'); }
}
checkShare('index.html', fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'));
let shared = 1;
const walk = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f);
    else if (e.name === 'index.html' && !OLD_CALENDARS.some(o => f.endsWith(path.join(o.from, 'index.html')))) { checkShare(path.relative(ROOT, f), fs.readFileSync(f, 'utf8')); shared++; }
  }
};
walk(path.join(ROOT, 'dist'));

// 4. llms.txt e IndexNow.
{
  const llms = path.join(ROOT, 'dist', 'llms.txt');
  if (fs.existsSync(path.join(ROOT, 'dist'))) {
    if (!fs.existsSync(llms)) fail('dist/llms.txt no existe (lo escribe scripts/prerender.mjs)');
    else {
      const txt = fs.readFileSync(llms, 'utf8');
      if (!txt.startsWith('# Nokfi')) fail('dist/llms.txt no empieza por «# Nokfi» (¿es HTML?)');
      for (const page of SEO_PAGES.filter(p => p.guide || p.tool || ['home', 'pricing', 'api-docs'].includes(p.id))) {
        for (const route of Object.values(page.paths)) if (!txt.includes(`(${SITE}${route})`) && !txt.includes(`: ${SITE}${route}\n`)) fail(`dist/llms.txt no enlaza ${route}`);
      }
      if (/\{\w+\}|undefined/.test(txt)) fail('dist/llms.txt tiene un hueco sin rellenar ({…} o undefined)');
    }
  }
  const { INDEXNOW_KEY } = await import('./indexnow.mjs');
  const keyFile = path.join(ROOT, 'public', `${INDEXNOW_KEY}.txt`);
  if (!fs.existsSync(keyFile) || fs.readFileSync(keyFile, 'utf8').trim() !== INDEXNOW_KEY) fail(`public/${INDEXNOW_KEY}.txt no existe o no contiene la clave de IndexNow`);
}

// 5. VERI*FACTU sin matizar (S17). «comply with VERI*FACTU» (guía de facturas) es correcto.
{
  const BAD = [
    /emit\w* facturas con VERI\*FACTU/i, /issues? VERI\*FACTU invoices/i, /(?<!comply )with VERI\*FACTU/i,
    /émett\w* des factures VERI\*FACTU/i, /emett\w* fatture VERI\*FACTU/i, /VERI\*FACTU-Rechnungen ausstell/i, /wystawiaj faktury VERI\*FACTU/i
  ];
  // S23: fechas aplazadas por el RDL 43/2026 (ahora, antes del 6-10-2028) y las previstas para la factura electrónica (ya son el 6, no el 1).
  const OLD = [/1 de (?:enero|julio) de 2027/i, /1 (?:January|July) 2027/i, /1 de octubre de 202[78]/i, /1 October 202[78]/i, /VERI\*FACTU[^.]{0,40}(?:desde|from|partir de|ab|dal|od) 2027/i, /(?:empiece en|starts in) 2027/i];
  const files = ['index.html', 'src/seo/about.js', 'src/seo/content/es.js', 'src/seo/content/en.js',
    ...['es', 'en', 'fr', 'de', 'it', 'pl'].map(l => `src/i18n/${l}.js`)];
  const distFiles = [];
  const walkDist = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== 'assets') walkDist(f); }
      else if (e.name.endsWith('.html') || e.name === 'llms.txt') distFiles.push(path.relative(ROOT, f));
    }
  };
  walkDist(path.join(ROOT, 'dist'));
  for (const f of [...files, ...distFiles]) {
    const txt = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const re of BAD) { const m = txt.match(re); if (m) fail(`${f}: «${m[0]}» (VERI*FACTU sin matizar: el envío a la AEAT está apagado)`); }
    const undated = txt.replace(/(?:Última actualización|Last updated): \d+ (?:de )?\w+ (?:de )?\d{4}/g, ''); // la fecha de los textos legales no es un plazo
    for (const re of OLD) { const m = undated.match(re); if (m) fail(`${f}: «${m[0]}» (fecha antigua: VERI*FACTU es antes del 6-10-2028 y la factura electrónica, el 6-10-2027 o el 6-10-2028)`); }
  }
}

// 6. Página 404 (S17).
if (fs.existsSync(path.join(ROOT, 'dist'))) {
  const f = path.join(ROOT, 'dist', '404.html');
  if (!fs.existsSync(f)) fail('dist/404.html no existe (lo escribe scripts/prerender.mjs)');
  else {
    const html = fs.readFileSync(f, 'utf8');
    if (!/<meta data-seo name="robots" content="noindex[^"]*">/.test(html)) fail('dist/404.html sin <meta name="robots" content="noindex"> en el HTML');
    if (!/<title>[^<]+<\/title>/.test(html) || !/<h1[\s>]/.test(html)) fail('dist/404.html sin título o sin <h1>');
    if (/rel="canonical"/.test(html)) fail('dist/404.html lleva canonical');
    if (/data-prerendered=/.test(html)) fail('dist/404.html lleva data-prerendered (main.jsx la hidrataría en vez de repintarla)');
  }
}

// 7. Cifras de cotización de los textos = las de las calculadoras.
{
  const R = rates, E = R.EMPLOYER_RATES, T = R.AUTONOMO_TABLE;
  const pct = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
  const mei = Math.round((R.AUTONOMO_RATE - 30.6) * 100) / 100; // 28,30 + 1,30 + 0,90 + 0,10
  const total = E.cc + E.unemployment_indef + E.fogasa + E.fp + E.mei + 1.5, cost = 25000 * (1 + total / 100);
  const money = (n, d = 2) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const needs = {
    autonomo: [String(R.AUTONOMO_TABLE_YEAR), `${R.AUTONOMO_RATE.toFixed(2)} %`, `${pct(mei)} %`, money(T[0][2]), money(T.at(-1)[2]), money(R.autonomoQuota(1860).quota), money(R.AUTONOMO_FLAT_RATE)],
    empleado: [String(R.EMPLOYER_RATES_YEAR), `${pct(mei)} %`, `${pct(E.mei)} %`, `${total.toFixed(2)} %`, money(cost - 25000), money(cost), money(cost / 12, 0), money(R.BASE_MAX_MONTHLY)]
  };
  const swap = (s) => s.replace(/[.,]/g, (c) => (c === '.' ? ',' : '.'));
  for (const [id, list] of Object.entries(needs)) for (const [lang, c] of [['es', es], ['en', en]]) {
    const txt = JSON.stringify(c.tools[id]);
    for (const n of list) { const want = lang === 'es' ? swap(n) : n; if (!txt.includes(want)) fail(`${id} (${lang}): el texto no dice «${want}», la cifra de utils/spainRates.js`); }
    if (!c.tools[id].title.includes(list[0])) fail(`${id} (${lang}): el título no es de ${list[0]}`);
  }
  const year = Math.min(R.AUTONOMO_TABLE_YEAR, R.EMPLOYER_RATES_YEAR);
  if (year < new Date().getFullYear()) console.log(`⚠️  Las cifras de cotización son de ${year}: mira si ya han salido las de este año (src/utils/spainRates.js).`);
}

// 8. Calendario del año del build y direcciones de los años pasados.
if (fs.existsSync(path.join(ROOT, 'dist'))) {
  const dist = (route) => { const f = path.join(ROOT, 'dist', route.slice(1), 'index.html'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; };
  const stale = CALENDAR_YEARS.filter(y => !dist(`/calendario-fiscal-${y}`).includes('data-prerendered'));
  if (stale.length) fail(`dist/ no tiene el calendario de ${stale.join(' ni ')}: haz un build nuevo`);
  for (const { from, to } of OLD_CALENDARS) {
    const html = dist(from);
    if (!html.includes(`content="0; url=${to}"`) || !html.includes(`<link rel="canonical" href="${SITE}${to}">`)) fail(`dist${from} no lleva a ${to}`);
  }
}

console.log(problems ? `❌ ${problems} problemas` : `✅ SEO: calendario igual en frontend y backend; ${seen.size} rutas públicas con contenido; imagen al compartir cuadrada en ${shared} páginas; llms.txt e IndexNow; VERI*FACTU matizado; 404.html`);
process.exit(problems ? 1 : 0);
