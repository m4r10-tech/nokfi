import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';
import { warnMissingApiUrl } from './scripts/api-url-check.mjs';

// §2.2 (sesión 4): versión visible en la app (Configuración, Ayuda y el
// email de soporte) = hash corto de git + fecha de build. Responde a
// "¿qué versión ves?" en soporte.
function appVersion() {
  let hash = 'dev';
  try { hash = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* sin git */ }
  const d = new Date();
  const date = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
  return `${hash}-${date}`;
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion()),
    __BUILD_YEAR__: JSON.stringify(new Date().getFullYear()) // calendario fiscal público (src/seo/routes.js)
  },
  build: {
    rollupOptions: {
      output: {
        // El worker de pdf.js sale como .mjs y Nginx (mime.types de Debian) lo
        // sirve como application/octet-stream → con nosniff el navegador NO lo
        // ejecuta y los PDF no se leen. Se emite con extensión .js.
        assetFileNames: (info) => (/\.mjs$/.test(info.name || '') ? 'assets/[name]-[hash].js' : 'assets/[name]-[hash][extname]'),
        // C7: librerías pesadas en chunks con nombre propio (se cargan bajo
        // demanda y las de exportación no se precachean en la PWA).
        // Sesión 12: React, el runtime de Babel y DOMPurify van aparte. Sin
        // esto, Rollup metía React en vendor-charts y el helper de precarga de
        // Vite en vendor-jspdf, y la landing descargaba ~1,3 MB que no usa.
        manualChunks(id) {
          if (id.includes('vite/preload-helper')) return 'vendor-runtime';
          if (!id.includes('node_modules')) return undefined;
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|@remix-run[\\/]router)[\\/]/.test(id)) return 'vendor-react';
          if (/[\\/]@babel[\\/]runtime[\\/]/.test(id)) return 'vendor-jspdf'; // S24: solo lo usa jspdf; con el helper de Vite, la landing lo descargaba
          if (/[\\/]dompurify[\\/]/.test(id)) return 'vendor-purify';
          if (/[\\/](docx|pptxgenjs|jszip)[\\/]/.test(id)) return 'vendor-export';
          if (/[\\/](jspdf|jspdf-autotable|html2canvas|canvg)[\\/]/.test(id)) return 'vendor-jspdf';
          if (/[\\/]pdfjs-dist[\\/]/.test(id)) return 'vendor-pdfjs';
          if (/[\\/]xlsx[\\/]/.test(id)) return 'vendor-xlsx';
          if (/[\\/](recharts|d3-[a-z]+|victory-vendor)[\\/]/.test(id)) return 'vendor-charts';
          return undefined;
        }
      }
    }
  },
  plugins: [
    react(),
    // S15b T4: avisa si se construye sin VITE_API_URL (el dist llamaría a localhost:3001).
    warnMissingApiUrl(),
    VitePWA({
      // §2.1: 'prompt' + <UpdatePrompt/> (antes 'autoUpdate' dejaba la pestaña
      // con el bundle viejo hasta cerrar todas las pestañas).
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/favicon-16.png', 'icons/favicon-32.png', 'icons/apple-touch-icon.png'],
      manifest: {
        // S15b V7: id fijo (= start_url de siempre, no cambia la app ya instalada) y lang
        // coherente con el nombre y la descripción, que están en castellano.
        id: '/app/home',
        lang: 'es',
        dir: 'ltr',
        name: 'Nokfi — Análisis financiero para pymes',
        short_name: 'Nokfi',
        description: 'Diagnóstico financiero y análisis de datos con IA para autónomos y pymes',
        theme_color: '#1456A2',
        background_color: '#0F0F0F',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: '/app/home',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          // S15b V7: maskable propio, con el logo dentro de la zona segura (antes, el mismo icono y salía recortado).
          { src: '/icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }
        ],
        // Capturas reales de la app (las mismas de la landing, cuenta de ejemplo).
        screenshots: [
          { src: '/screens/inicio-dark.jpg', sizes: '1920x1200', type: 'image/jpeg', form_factor: 'wide', label: 'Inicio: próximo plazo fiscal, lo que apartar para Hacienda y cobros vencidos' },
          { src: '/screens/cobros-dark.jpg', sizes: '1920x1200', type: 'image/jpeg', form_factor: 'wide', label: 'Cobros: quién te debe y cuánto' },
          // S15b T4: móvil («narrow»), con la cuenta de ejemplo (backend/scripts/landing-screens.js, SHOTS_ONLY=narrow).
          { src: '/screens/inicio-dark-narrow.webp', sizes: '780x1688', type: 'image/webp', form_factor: 'narrow', label: 'Inicio: próximo plazo fiscal, lo que apartar para Hacienda y cobros vencidos' },
          { src: '/screens/cobros-dark-narrow.webp', sizes: '780x1688', type: 'image/webp', form_factor: 'narrow', label: 'Cobros: quién te debe y cuánto' }
        ]
      },
      workbox: {
        globIgnores: ['**/vendor-export-*.js', '**/vendor-jspdf-*.js', '**/pdf.worker*', '**/fonts/**'],
        // Sesión 12: la copia de la SPA del service worker solo para la app.
        // Las páginas públicas (prerenderizadas) se piden siempre al servidor:
        // así llevan su contenido y el script de Cloudflare Web Analytics.
        navigateFallbackAllowlist: [/^\/app(\/|$)/, /^\/(login|reset-password|recuperar|reveal|pago|en\/pago|conectar)(\/|$)/, /^\/compartido\//, /^\/verificar(\/|$)/],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        runtimeCaching: [
          // S18d: NINGUNA ruta para Stripe. Con una ruta (aunque sea NetworkOnly) el SW hace él el
          // fetch() de js.stripe.com y ese fetch se rige por la CSP de sw.js (connect-src sin Stripe)
          // → net::ERR_FAILED → respaldo a checkout.stripe.com. Sin ruta, Workbox no responde y el
          // navegador lo pide con la CSP de la página (que sí lo permite). Tampoco se cachea nada.
          // S22: tampoco para /api/, por otro motivo: mientras una respuesta está en camino, el SW viejo no
          // suelta el control (hasta 5 minutos) y «Recargar» volvía a la versión vieja (test s22-version).
          // Chunks cargados bajo demanda: se cachean al usarse (nombres con hash → inmutables).
          // S18: solo los de Nokfi (mismo origen); antes casaba cualquier dominio con /assets/.
          { urlPattern: ({ url, sameOrigin }) => sameOrigin && (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/fonts/')), handler: 'CacheFirst',
            options: { cacheName: 'nokfi-assets', expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 60 } } }
        ]
      }
    })
  ],
  // shared/ (sesión 11) queda fuera de frontend/: se permite servirlo en desarrollo.
  server: { port: 5173, host: true, fs: { allow: ['..'] } }
});
