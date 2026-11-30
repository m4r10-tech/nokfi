/**
 * S18 — Stripe.js solo se carga al ir a pagar. Uso (tras `npm run build`): npm run check:stripe
 *  1. Ningún HTML de dist/ (index.html, páginas prerenderizadas, 404.html) menciona
 *     Stripe.js ni pinta el panel de pago.
 *  2. Ni el chunk de entrada ni nada de lo que cargan esos HTML (script, modulepreload y
 *     sus import estáticos, en cadena) lleva Stripe.js (`js.stripe.com`, `loadStripe`,
 *     `initEmbeddedCheckout`).
 *  3. Sí existe en algún chunk perezoso (el de utils/stripeEmbedded.js, con import()).
 *  4. S18d: el service worker NO tiene ninguna ruta que capture Stripe. Si la tuviera (aunque
 *     fuera NetworkOnly), el SW haría el fetch() de js.stripe.com con la CSP de sw.js, que no
 *     permite Stripe, y el pago integrado fallaría con el SW instalado (segunda visita, recarga).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const STRIPE = /js\.stripe\.com|loadStripe|initEmbeddedCheckout/;
const PANEL = /data-testid="embedded-checkout"/;

let problems = 0;
const fail = (msg) => { problems++; console.log(`❌ ${msg}`); };

if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.log('❌ No hay build: ejecuta antes `npm run build`.');
  process.exit(1);
}

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap(e => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const files = walk(dist);
const htmls = files.filter(f => f.endsWith('.html'));
const rel = (f) => path.relative(dist, f);

// Lo que carga cada HTML de entrada (script y modulepreload a /assets/).
const initial = new Set();
for (const f of htmls) {
  const html = fs.readFileSync(f, 'utf8');
  if (STRIPE.test(html)) fail(`${rel(f)} menciona Stripe.js`);
  if (PANEL.test(html)) fail(`${rel(f)} lleva el panel de pago prerenderizado`);
  for (const m of html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="\/(assets\/[^"]+\.js)"/g)) initial.add(path.join(dist, m[1]));
}
if (!initial.size) fail('ningún HTML carga un chunk de /assets/ (¿ha cambiado el build?)');

// Más sus import estáticos, en cadena (los import() dinámicos son perezosos y no cuentan).
const STATIC_IMPORT = /(?:^|[;\n}])\s*(?:import|export)\s*(?:[\w$*{}\s,]+from\s*)?["'](\.{1,2}\/[^"']+\.js)["']/g;
const queue = [...initial];
while (queue.length) {
  const f = queue.pop();
  if (!fs.existsSync(f)) { fail(`falta ${rel(f)}`); continue; }
  for (const m of fs.readFileSync(f, 'utf8').matchAll(STATIC_IMPORT)) {
    const dep = path.resolve(path.dirname(f), m[1]);
    if (!initial.has(dep)) { initial.add(dep); queue.push(dep); }
  }
}
for (const f of initial) if (fs.existsSync(f) && STRIPE.test(fs.readFileSync(f, 'utf8'))) fail(`${rel(f)} (carga inicial) lleva Stripe.js`);

const lazy = files.filter(f => f.endsWith('.js') && f.includes(`${path.sep}assets${path.sep}`) && !initial.has(f))
  .filter(f => { const s = fs.readFileSync(f, 'utf8'); return s.includes('js.stripe.com') && s.includes('initEmbeddedCheckout'); });
if (!lazy.length) fail('ningún chunk perezoso lleva Stripe.js (js.stripe.com + initEmbeddedCheckout)');

const sw = path.join(dist, 'sw.js');
if (!fs.existsSync(sw)) fail('falta dist/sw.js');
else {
  // Ni el sw.js ni los workbox-*.js que importa pueden mencionar dominios de Stripe.
  const swFiles = [sw, ...files.filter(f => /[\\/]workbox-[^\\/]+\.js$/.test(f))];
  for (const f of swFiles) if (/stripe\\?\.(com|network)|stripecdn/i.test(fs.readFileSync(f, 'utf8'))) fail(`${rel(f)} tiene una ruta que captura Stripe (el SW haría el fetch con la CSP de sw.js y Stripe.js fallaría)`);
}

if (problems) { console.log(`\n${problems} problema(s).`); process.exit(1); }
console.log(`✅ Stripe.js fuera de la carga inicial (${htmls.length} HTML, ${initial.size} chunks iniciales); perezoso en ${lazy.map(rel).join(', ')}; sw sin ninguna ruta de Stripe.`);
