/**
 * Prerender de las páginas públicas + sitemap.xml (sesión 12, SEO).
 *
 * `npm run build` = vite build (la SPA) → vite build --ssr (src/entry-server.jsx
 * en dist-ssr/) → este script. Para cada ruta de src/seo/routes.js renderiza
 * la app con React en Node (renderToPipeableStream, esperando a las partes
 * lazy) y guarda dist/<ruta>/index.html con el contenido y sus metaetiquetas
 * (title, description, canonical, hreflang, Open Graph, JSON-LD). Nginx lo
 * sirve con `try_files $uri $uri/index.html =404`: Google recibe el contenido sin
 * ejecutar JS, y en el navegador main.jsx hidrata ese HTML.
 *
 * - Precios: GET /api/payments/plans de producción (PRERENDER_API=<url> para
 *   cambiarlo). Si no responde, las páginas salen sin precios (no falla).
 *   S18: también los paquetes de créditos (credit_packs → <script id="nokfi-packs">).
 * - Falla (exit 1) si una página no tiene canonical, h1 o título.
 * - dist/404.html (S17): NotFound con noindex en el HTML; Nginx la sirve con
 *   estado 404 (error_page) a las rutas que no existen.
 * - dist/llms.txt: resumen en texto de qué es Nokfi, sus planes y sus páginas
 *   públicas, para los asistentes de IA (formato llmstxt.org). Sale de
 *   src/seo/about.js, de las mismas rutas y contenidos y del catálogo de planes.
 * - Calendarios de años pasados (OLD_CALENDARS): una página mínima que lleva al del
 *   año en curso, sin JS y con su canonical. Fuera del sitemap y de llms.txt.
 * - No es un servidor de SSR: en producción solo hay HTML estático.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SEO_PAGES, SITE, CALENDAR_YEARS, OLD_CALENDARS } from '../src/seo/routes.js';
import { ABOUT } from '../src/seo/about.js';
import es from '../src/seo/content/es.js';
import en from '../src/seo/content/en.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const SSR = path.join(ROOT, 'dist-ssr');
const API = (process.env.PRERENDER_API || SITE).replace(/\/$/, '');

const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const escText = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// Dentro de <script> solo hay que evitar que el texto cierre la etiqueta.
const escScript = (s) => String(s).replace(/</g, '\\u003c');

function tagHtml({ tag, attrs, text }) {
  const a = Object.entries(attrs).map(([k, v]) => ` ${k}="${escAttr(v)}"`).join('');
  if (tag === 'script') return `<script data-seo${a}>${escScript(text || '')}</script>`;
  return `<${tag} data-seo${a}>`;
}

/** Quita del index.html las etiquetas que la página va a sustituir. */
function stripHead(shell) {
  return shell
    .replace(/<title>[\s\S]*?<\/title>\s*/, '')
    .replace(/<link rel="canonical"[^>]*>\s*/, '')
    .replace(/<meta name="description"[^>]*>\s*/, '')
    .replace(/<meta (property|name)="(og:title|og:description|og:url|twitter:title|twitter:description)"[^>]*>\s*/g, '');
}

async function fetchPlans() {
  try {
    const r = await fetch(`${API}/api/payments/plans`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
    const data = await r.json();
    if (!(Array.isArray(data.plans) && data.plans.length)) return { plans: null, packs: null };
    return { plans: data.plans, packs: Array.isArray(data.credit_packs) && data.credit_packs.length ? data.credit_packs : null };
  } catch {
    console.warn(`⚠️  Prerender: no se pudieron leer los planes de ${API}; las páginas salen sin precios.`);
    return { plans: null, packs: null };
  }
}

function sitemap() {
  const today = new Date().toISOString().slice(0, 10);
  const urls = SEO_PAGES.flatMap(page => Object.values(page.paths).map(route => {
    const alts = Object.keys(page.paths).length > 1
      ? [...Object.entries(page.paths).map(([l, p]) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${SITE}${p}"/>`),
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${page.paths.es}"/>`].join('\n') + '\n'
      : '';
    return `  <url>\n    <loc>${SITE}${route}</loc>\n${alts}    <lastmod>${today}</lastmod>\n    <priority>${page.priority ?? 0.5}</priority>\n  </url>`;
  }));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
}

/** /llms.txt: qué es Nokfi y dónde está cada cosa, en texto plano (Markdown). */
function llmsTxt(plans) {
  const L = {
    es: { c: es, for: 'Para quién', what: 'Qué hace', plans: 'Planes y precios', month: '€ al mes', credits: 'créditos de IA al día', trial: '14 días de prueba gratis', noLock: 'Suscripción mensual sin permanencia.', pricing: 'Precios', tools: 'Herramientas gratis', guides: 'Guías', more: 'Más', api: 'Documentación de la API', contact: 'Contacto' },
    en: { c: en, for: 'Who it is for', what: 'What it does', plans: 'Plans and pricing', month: 'EUR a month', credits: 'AI credits a day', trial: '14-day free trial', noLock: 'Monthly subscription, no lock-in.', pricing: 'Pricing', tools: 'Free tools', guides: 'Guides', more: 'More', api: 'API documentation', contact: 'Contact' }
  };
  const fill = (s) => String(s).replace(/\{y\}/g, CALENDAR_YEARS[0]);
  const block = (l) => {
    const t = L[l], a = ABOUT[l];
    const url = (page) => SITE + (page.paths[l] || page.paths.es);
    const byId = (id) => SEO_PAGES.find(p => p.id === id);
    const link = (page, item) => `- [${fill(item.h1)}](${url(page)}): ${fill(item.description)}`;
    const tools = SEO_PAGES.filter(p => p.tool).map(p => link(p, t.c.tools[p.toolId || p.id]));
    const guides = SEO_PAGES.filter(p => p.guide).map(p => link(p, t.c.guides[p.guide]));
    const sorted = plans ? [...plans].sort((x, y) => Number(x.price_eur) - Number(y.price_eur)) : [];
    return [
      `> ${a.summary}`, '',
      `- Web: ${url(byId('home'))}`, `- ${t.for}: ${a.audience}`, `- ${t.contact}: info@nokfi.app`, '',
      `## ${t.what}`, '', ...a.features.map(f => `- ${f}`), '',
      ...(sorted.length ? [`## ${t.plans}`, '',
        ...sorted.map(p => `- Nokfi ${p.name}: ${p.price_eur} ${t.month}, ${p.quota} ${t.credits}${p.trial ? `, ${t.trial}` : ''}.`),
        `- ${t.noLock}`, `- [${t.pricing}](${url(byId('pricing'))})`, ''] : []),
      `## ${t.tools}`, '', ...tools, '',
      `## ${t.guides}`, '', ...guides, '',
      `## ${t.more}`, '', `- [${t.api}](${url(byId('api-docs'))})`, `- [OpenAPI](${SITE}/api/v1/openapi.json)`, `- [${l === 'es' ? 'Nokfi para agentes de IA' : 'Nokfi for AI agents'}](${SITE}/skills/nokfi.md)`, ''
    ].join('\n');
  };
  return `# Nokfi\n\n${block('es')}\n---\n\n# Nokfi (English)\n\n${block('en')}`;
}

const shell = stripHead(fs.readFileSync(path.join(DIST, 'index.html'), 'utf8'));
if (!shell.includes('<div id="root"></div>')) throw new Error('index.html sin <div id="root"></div>');
const { render } = await import(pathToFileURL(path.join(SSR, 'entry-server.js')).href);
const { plans, packs } = await fetchPlans();
const plansScript = (plans ? `<script type="application/json" id="nokfi-plans">${escScript(JSON.stringify(plans))}</script>` : '')
  + (plans && packs ? `<script type="application/json" id="nokfi-packs">${escScript(JSON.stringify(packs))}</script>` : '');

let count = 0;
try {
  for (const page of SEO_PAGES) {
    for (const [lang, route] of Object.entries(page.paths)) {
      const { html, head } = await render(route, { plans, packs });
      if (!head?.title) throw new Error(`${route}: la página no llama a useSeo (sin título)`);
      if (!head.tags.some(t => t.attrs.rel === 'canonical' && t.attrs.href === SITE + route)) throw new Error(`${route}: sin canonical ${SITE + route}`);
      if (!/<h1[\s>]/.test(html)) throw new Error(`${route}: sin <h1>`);
      const doc = shell
        .replace(/<html lang="[^"]*">/, `<html lang="${lang}" class="theme-dark">`)
        .replace('</head>', `  <title>${escText(head.title)}</title>\n  ${head.tags.map(tagHtml).join('\n  ')}\n  ${plansScript}\n</head>`)
        .replace('<div id="root"></div>', `<div id="root" data-prerendered="${escAttr(route)}">${html}</div>`);
      const file = path.join(DIST, route.replace(/^\//, ''), 'index.html');
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, doc);
      count++;
    }
  }
  // S17: dist/404.html, la página que Nginx sirve con estado 404 (error_page) a toda
  // ruta que no existe. Una ruta que no está en la app pinta NotFound con su noindex,
  // que así va en el HTML y no solo por JS. Sin data-prerendered: main.jsx no la
  // hidrata, la vuelve a pintar en el idioma del visitante (como la SPA de antes).
  {
    const { html, head } = await render('/__404', { plans, packs });
    if (!head?.title) throw new Error('404: NotFound no llama a useSeo (sin título)');
    if (!head.tags.some(t => t.attrs.name === 'robots' && /noindex/.test(t.attrs.content))) throw new Error('404: sin <meta name="robots" content="noindex">');
    if (!/<h1[\s>]/.test(html)) throw new Error('404: sin <h1>');
    const doc = shell
      .replace(/<html lang="[^"]*">/, '<html lang="es" class="theme-dark">')
      .replace('</head>', `  <title>${escText(head.title)}</title>\n  ${head.tags.map(tagHtml).join('\n  ')}\n</head>`)
      .replace('<div id="root"></div>', `<div id="root">${html}</div>`);
    fs.writeFileSync(path.join(DIST, '404.html'), doc);
  }
  // Google ya tiene la dirección del calendario del año pasado: se queda viva y lleva al de este año.
  for (const { lang, from, to } of OLD_CALENDARS) {
    const go = lang === 'en' ? 'See this year’s tax calendar' : 'Ver el calendario fiscal de este año';
    const file = path.join(DIST, from.slice(1), 'index.html');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `<!doctype html>\n<html lang="${lang}">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>${go} | Nokfi</title>\n  <meta http-equiv="refresh" content="0; url=${to}">\n  <link rel="canonical" href="${SITE}${to}">\n</head>\n<body><p><a href="${to}">${go}</a></p></body>\n</html>\n`);
  }
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), sitemap());
  fs.writeFileSync(path.join(DIST, 'llms.txt'), llmsTxt(plans));
  console.log(`✅ Prerender: ${count} páginas, 404.html, sitemap.xml y llms.txt en dist/${plans ? '' : ' (sin precios)'}`);
} catch (e) {
  console.error(`❌ Prerender: ${e.stack || e.message}`);
  process.exitCode = 1;
} finally {
  fs.rmSync(SSR, { recursive: true, force: true });
}
