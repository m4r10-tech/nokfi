# Nokfi — Frontend

React + Vite + Tailwind CSS + PWA. Sigue el contrato de API en
[`docs/api.md`](../docs/api.md) y la visión de producto en
[`docs/proyecto.md`](../docs/proyecto.md).

---

## Instalación

```bash
npm install
cp .env.example .env
# Edita .env y pon la URL de tu backend (VITE_API_URL=/api para same-origin en prod)
npm run dev            # → http://localhost:5173
```

## Build de producción

```bash
VITE_API_URL=/api npm run build   # → dist/ (lo que se sube al VPS; sin VITE_API_URL el build avisa:
                                  #   el dist llamaría a http://localhost:3001/api, el valor de desarrollo)
npm run build:spa      # solo la SPA, sin prerender (más rápido para probar)
npm run check:i18n     # mismas claves en los 6 idiomas
npm run check:seo      # páginas públicas con contenido es/en, calendario igual que el backend, llms.txt e IndexNow, VERI*FACTU sin prometer el envío a la AEAT, cifras de cotización de los textos iguales a las de las calculadoras
npm run check:stripe   # (tras el build) Stripe.js ni en el HTML prerenderizado ni en la carga inicial, solo en un chunk perezoso; el service worker NO tiene ninguna ruta de Stripe (si la tuviera, haría él el fetch de js.stripe.com con la CSP de sw.js y fallaría)
npm run indexnow       # tras desplegar: avisa a Bing (IndexNow) de las páginas públicas; con rutas, solo esas
npm run test:einvoice  # lector de facturas electrónicas (Facturae, UBL, CII)
# Fuera de octubre-diciembre, las pruebas de navegador que miran el 3T o el 4T se pasan con el reloj en diciembre (test/reloj.c lo explica)
node test/s24-calendario.e2e.cjs  # S24: calendario fiscal público con el reloj en este año y en los dos siguientes (necesita el build entero; no el backend)
node test/s24-descarga.test.mjs  # S24: una descarga que se corta a mitad da un error que se puede enseñar (sin navegador)
node test/s21-banco.test.mjs     # lector de extractos: CaixaBank, BBVA, Santander, Revolut, N26, Norma 43… (sin navegador)
VITE_API_URL=/api npm run build && node test/s21-automatizaciones.e2e.cjs   # S21: aprobar, banco… (Playwright; ONLY=B para una parte)
VITE_API_URL=/api npm run build:spa && node test/s22-carnet.e2e.cjs   # S22: carnet de un agente, de principio a fin (Playwright, puertos 4411/4412)
VITE_API_URL=/api npm run build:spa && node test/s22-negociar.e2e.cjs   # S22: presupuesto con enlace, dueño y cliente (Playwright, puertos 4421/4422)
VITE_API_URL=/api npm run build:spa && node test/s22-acerte.e2e.cjs     # S22: ¿Acerté?, apuntar un cambio y ver su resultado (Playwright, puertos 4431/4432)
VITE_API_URL=/api npm run build:spa && node test/s22-vacaciones.e2e.cjs # S22: modo vacaciones, el dueño y su persona de confianza (Playwright, puertos 4441/4442)
VITE_API_URL=/api npm run build:spa && node test/s22-meta.e2e.cjs       # S22: ponle una meta, los pasos, Inicio y el día final (Playwright, puertos 4451/4452)
VITE_API_URL=/api npm run build:spa && node test/s23-fallos.e2e.cjs     # S23: /api-docs con todo lo que hay y el registro con la herramienta del MCP (Playwright, puertos 4501/4502)
VITE_API_URL=/api npm run build:spa && node test/s23-libro.e2e.cjs      # S23: lo que pide una IA (corregir un apunte, un cliente, enviar una factura, apuntar con documento), aprobado por el dueño (Playwright, puertos 4511/4512)
VITE_API_URL=/api npm run build:spa && node test/s23-chat.e2e.cjs       # S23: el permiso que pide una IA desde el chat, en /app/permiso (Playwright, puertos 4541/4542)
VITE_API_URL=/api npm run build:spa && node test/s23-n8n.e2e.cjs        # S23: las seis plantillas de n8n, su descarga en cada idioma y su sección en /api-docs (Playwright, puertos 4551/4552)
VITE_API_URL=/api npm run build:spa && node test/s24-desistir.e2e.cjs   # S24: contratar para el negocio o como particular, desistir con sesión y sin ella, 6 idiomas (Playwright, puertos 4561/4562; SHOTS=<carpeta>, AXE_PATH=<axe.min.js>)
VITE_API_URL=/api npm run build:spa && node test/s24-cuentas.e2e.cjs    # S24: verificación en dos pasos, contraseña otra vez y lo que entra sin ella, 6 idiomas; lee el QR de la pantalla con zbarimg (Playwright, puertos 4563/4564; SHOTS=<carpeta>, AXE_PATH=<axe.min.js>)
VITE_API_URL=/api npm run build:spa && node test/s24-fallos.e2e.cjs     # S24: volver tras cancelar, cambiar el email de la cuenta, reclamar a mano, un ingreso por varias facturas, borrar un archivo sin apunte, «ya lo he pagado» y que en Impuestos no se corte ninguna cifra (320 a 1280 px), 6 idiomas (Playwright, puertos 4583/4584; SHOTS=<carpeta>, AXE_PATH=<axe.min.js>)
VITE_API_URL=/api npm run build:spa && node test/s24-agentes.e2e.cjs   # S24: lo que deja puesto una clave o una IA (webhooks y emails), el tope de emails del día y el máximo al día de los agentes, 6 idiomas (Playwright, puertos 4567/4568; ONLY=A,B,D,G, SHOTS=<carpeta>, AXE_PATH=<axe.min.js>)
VITE_API_URL=/api npm run build:spa && node test/s22-version.e2e.cjs    # S22: «Recargar» trae la versión nueva aunque haya algo a medias (Playwright, SW activo; DIST=<carpeta> prueba otra compilación)
node test/s15b-cifras.test.mjs   # CSV del libro, trimestres traducidos, errores de XML (sin navegador)
VITE_API_URL=/api npx vite build && node test/s15b-cifras.e2e.cjs   # Impuestos, Cobros, Libro e Inicio en Chromium (Playwright)
node test/s15b-t4-cifras.test.mjs   # xlsx/ods del libro (fecha y 0,00), signo −, trimestres de lo importado, IRPF de sociedades, textos (sin navegador)
VITE_API_URL=/api npx vite build && node test/s15b-t4-cifras.e2e.cjs   # Libro (periodo vacío, filtro, Excel), Factur-X gratis, otro trimestre, 130 y onboarding (Playwright; puertos 4201/4202)
VITE_API_URL=/api npx vite build && node test/s15b-seguridad.e2e.cjs   # exportar informes sin innerHTML y un solo enlace de gestoría por envío (Playwright)
node test/s15b-peticiones.test.mjs   # planes de menor a mayor, «el equipo de Nokfi», textos de sociedad (sin navegador)
VITE_API_URL=/api npm run build && node test/s15b-t4.e2e.cjs   # modo de cada webhook e Idempotency-Key al emitir facturas (Playwright, puertos 4191-4192)
node test/s15b-ia.test.mjs       # botones del asistente a partir de «[enlace: clave]» (sin navegador)
VITE_API_URL=/api npx vite build && node test/s15b-ia.e2e.cjs   # Cuestionario, Reclamar, asistente e Historial con la IA simulada (Playwright)
node test/s15b-t4-ia.test.mjs    # cifras clave de análisis antiguos en el historial (sin navegador)
node test/s24-datos.test.mjs    # Excel preparado para hacer daño, versión de xlsx, fechas e importes de un «.xls» que es página web (sin navegador)
VITE_API_URL=/api npx vite build && node test/s15b-t4-ia.e2e.cjs   # Reclamar bajo demanda y cancelación en el servidor, progreso del cuestionario, historial, comparación y carpeta (Playwright, puertos 4211-4212)
VITE_API_URL=/api npx vite build && node test/s15b-visual.e2e.cjs   # móvil/tablet: sin scroll horizontal a 390/360/768/1366, táctiles ≥ 40 px, «sin conexión», plantillas n8n y manifest (Playwright; ~10 min; ONLY=V1,V4… CFGS=m390 LANGS=es para acotar)
npm i --prefix /tmp/a11y-tools axe-core@4.10.2   # una vez, FUERA del proyecto (no es dependencia)
VITE_API_URL=/api npm run build && AXE_PATH=/tmp/a11y-tools/node_modules/axe-core/axe.min.js node test/s15b-a11y.e2e.cjs
                                 # accesibilidad (Playwright): axe sin fallos serious/critical en 28 pantallas en claro y
                                 # oscuro, foco retenido y devuelto en modales, hoja «Más» y asistente, «Saltar al contenido»,
                                 # región viva de toasts y la landing pidiendo solo la captura visible en WebP (ONLY=axe|kbd|landing|misc)
VITE_API_URL=/api npm run build && node test/s15b-t4-front.e2e.cjs
                                 # foco del onboarding, landing sin desbordes y táctiles ≥ 40 px (6 idiomas), VERI*FACTU y
                                 # conceptos en el móvil, plantillas n8n por idioma, JS de la calculadora de IVA, capturas
                                 # «narrow» del manifest, demo-account/landing-screens y aviso sin VITE_API_URL
                                 # (Playwright, puertos 4221-4223; ONLY=F1,F2,F3,F4,F5,F7,F8,F10 para acotar)
VITE_API_URL=/api npm run build && node test/s18-packs.e2e.cjs
                                 # paquetes de créditos de /pricing: sin packsText, precios en el HTML prerenderizado,
                                 # tarjetas <button> con Tab, sin sesión → planes con aviso, con sesión → Configuración
                                 # con ?pack= resaltado, 390 px sin desbordes (Playwright, puertos 4231-4232; SHOTS=<dir> para capturas)
```

```bash
npm run build && node test/s18-checkout.e2e.cjs   # pago integrado: alta en la página /pago (C1-C4: montaje al entrar sin
                                 # email, se destruye al salir, respaldo a checkout_url si Stripe.js no carga, errores sin
                                 # respaldo, sin clave) y el panel de
                                 # cuenta bloqueada (C5, 390 px) y packs (C6, 1280 px): foco dentro, Tab atrapado, fondo sin
                                 # scroll, aria-modal y título, Escape y «Cerrar el pago» lo destruyen = «cancelado»
                                 # (Playwright; /api y js.stripe.com simulados con page.route, sin backend ni Stripe; puerto
                                 # libre al azar; SHOTS=<carpeta>)
npm run build && node test/s18b-pago.e2e.cjs      # página de pago /pago/<plan>: «Elegir plan» y /pricing?plan= llevan ahí,
                                 # ?cancelled=true (sin volver sola a Stripe si falta Stripe.js), logo y precio, Mini con 14
                                 # días, sin campo de email propio, la sesión se pide AL CARGAR sin interacción y sin email
                                 # (S18d), esqueleto desde el primer instante (quieto con prefers-reduced-motion), checkout
                                 # en la página (sin diálogo), respaldo con location.replace, errores del backend con
                                 # «Reintentar», plan inválido → /pricing, idioma de la página de origen (/en/pricing →
                                 # /en/pago, locale=en), foco en el título y tras un error, cambio de idioma con el pago
                                 # montado, <h1> sin catálogo, dos columnas en escritorio y 390 px en es/de/pl claro y
                                 # oscuro (mismo montaje que s18-checkout; SHOTS=<carpeta>); con la API de planes caída
                                 # y el plan ya conocido (HTML de /pricing), el pago sigue apareciendo; checkout_start
                                 # («página de pago abierta») una sola vez por visita, aunque cambie el idioma o se reintente;
                                 # la línea «Te enviaremos tu clave de licencia al email…» en 6 idiomas, a 390 y 1280 px
npm run build && node test/s18d-sw.e2e.cjs        # pago integrado con el service worker ACTIVO: dist con la CSP real de
                                 # deploy/nginx-nokfi.conf en todo (también sw.js), js.stripe.com y checkout.stripe.com en
                                 # un HTTPS local (certificado de un solo uso con openssl, --host-resolver-rules): 1.ª
                                 # visita, recarga y pestaña nueva controladas por el SW y «atrás» desde /reveal montan
                                 # el formulario incrustado, 1 sesión por carga, sin respaldo
npm run build && node test/s20-conectar-sesion.e2e.cjs  # S20: /conectar abierta por la app OAuth en una pestaña nueva
                                 # recibe la sesión de otra pestaña de Nokfi (BroadcastChannel); sin ninguna, pide
                                 # entrar; otras páginas no la reciben
npm run build && node test/s20-t3.e2e.cjs             # S20: teclado en /conectar, pestaña de Finanzas, desconectar, pasaporte no vigente, cajas de normas, panel del registro
```

Los tests con Playwright usan `playwright-core` y el Chromium de `~/.cache/ms-playwright` (no son
dependencias del proyecto) y necesitan el `dist` construido con `VITE_API_URL=/api` (llaman a `/api`
del mismo origen). Después de probar, vuelve a hacer el `npm run build` que vayas a subir.

Capturas de la landing (`public/screens/`): `<pantalla>-<tema>.jpg` (1920×1200) y sus versiones WebP
`<pantalla>-<tema>-{640,960,1280,1920}.webp`, que son las que pide la landing (`<picture>` con
`srcset`; el JPG queda de respaldo). Las capturas «narrow» del manifest de la PWA son
`<pantalla>-dark-narrow.webp` (780×1688, móvil). Todas las genera
`backend/scripts/landing-screens.js` con la cuenta de ejemplo (datos ficticios, BD temporal), con el
`dist` construido con `VITE_API_URL=/api`:
`cd backend && PLAYWRIGHT_CORE=<ruta>/playwright-core node scripts/landing-screens.js`
(`SHOTS_ONLY=narrow` para hacer solo las del manifest; `DEMO_PORT`/`DEMO_WEB_PORT` para otros puertos).

`npm run build` hace tres pasos (sesión 12, SEO): `vite build` (la SPA),
`vite build --ssr src/entry-server.jsx` y `scripts/prerender.mjs`, que renderiza
con React en Node cada página pública de `src/seo/routes.js` y escribe
`dist/<ruta>/index.html` (contenido + title, canonical, hreflang, JSON-LD) y
`dist/sitemap.xml`, además de `dist/llms.txt` (resumen de Nokfi para los asistentes
de IA, a partir de `src/seo/about.js`, con enlace a `public/skills/nokfi.md`, las instrucciones para agentes) y `dist/404.html` (la página NotFound con
`noindex` en el HTML, que Nginx sirve con estado 404 a las rutas que no existen; sin
`data-prerendered`, así que `main.jsx` la repinta en el idioma del visitante). Los precios los pide a `https://nokfi.app/api/payments/plans`
(`PRERENDER_API=<url>` para usar otro backend); los de los paquetes de créditos (S18) van
también en el HTML (`<script id="nokfi-packs">`), así que `/pricing` sale con ellos.

**Conectar con un clic (S20).** `/conectar?req=<id>` (`pages/Conectar.jsx`, no prerenderizada, `noindex`
y en `robots.txt`) es la pantalla de permiso del OAuth del MCP: la abre `GET /oauth/authorize`. Sin sesión
pide entrar (`/login?next=/conectar?req=…`; Login solo acepta ese destino, `/app/permiso?id=…` y `/app/desistir`) y vuelve. Dentro de un marco
intenta salir y, si no puede, no enseña los botones (además de `frame-ancestors 'none'` en Nginx). Como
toda ruta fuera de `/app`, está en el regex de la SPA de `deploy/nginx-nokfi.conf` y en
`navigateFallbackAllowlist` (`vite.config.js`). Las conexiones se gestionan en Agentes
(`components/dev/OAuthConnections.jsx`).

**El permiso desde el chat (S23).** `/app/permiso?id=<n>` (`pages/Permiso.jsx`, `noindex`) enseña lo mismo que `/app/aprobar`
(`ApprovalRequest`, en `components/Approvals.jsx`), pero con la sesión del dueño: la recibe de otra pestaña (`SHARE_PATHS`, en
`AuthContext.jsx`) o pide entrar y vuelve. Dentro de un marco no enseña ni la petición ni los botones.

**El email de la cuenta (S24).** `/app/correo#<token>` (`pages/CorreoCuenta.jsx`, pública, `noindex`) confirma el cambio desde el email nuevo o
lo para desde el de antes. Abrirla no hace nada: hay que pulsar el botón.

**Desistir del contrato (S24).** `/app/desistir` (`pages/Desistir.jsx`, pública, `noindex`) enseña a un particular de qué puede
desistir y cuánto se le devuelve, y lo hace con un botón; sin sesión, un formulario que solo avisa. A quien contrató para su negocio
le explica cómo cancelar. Llevan ahí el pie de las páginas públicas (`PublicChrome.jsx`), Configuración › Plan mientras dure el
plazo y el email de la clave. Los textos de los dos botones («desistir del contrato aquí» y «confirmar desistimiento») los fija la ley: no
cambiarlos. En `/pago`, `Buyer` (en `Pago.jsx`) pregunta quién contrata: un particular tiene que marcar la casilla para que salga el
formulario de pago.

**Pago integrado (sesión 18).** Los tres pagos (alta, packs de créditos en Configuración y
reanudar una cuenta bloqueada) se hacen dentro de Nokfi con el Embedded Checkout de Stripe. El alta
tiene su propia página, `/pago/<plan>` y `/en/pago/<plan>` (S18b, `pages/Pago.jsx`, no prerenderizada
y con `noindex`; el idioma va en la URL como en `/pricing` y `/en/pricing`, vía `LANG_ROUTES` de
`seo/routes.js`): «Elegir plan» de `/pricing` y de la landing llevan ahí y `/pricing?plan=<id>` redirige; el formulario de Stripe se
monta en la página nada más entrar (`<InlineCheckout>`, S18d), con un esqueleto mientras carga; no hay campo de
email propio: la sesión se crea sin email y lo pide el formulario de Stripe. Si hace falta el respaldo, en `/pago`
se usa `location.replace` y, al volver de Stripe con `?cancelled=true`, no se sale sola otra vez (queda
«Reintentar»). Los packs y la cuenta bloqueada lo abren
en un panel (`components/EmbeddedCheckout.jsx`). La carga, el montaje y el respaldo son el mismo
código para los dos: `hooks/useEmbeddedCheckout.js`. Dependencia: `@stripe/stripe-js` **8.11.0** fijada (MIT; la
última de la serie `clover` de Stripe.js, que aún tiene `initEmbeddedCheckout`: la 9.x y la 10.x lo
cambian por `createEmbeddedCheckoutPage`, pensado para `ui_mode=embedded_page`, que la versión de la API
fijada en el backend no acepta). Se usa `@stripe/stripe-js/pure` desde `utils/stripeEmbedded.js`, que solo se importa con
`import()` al ir a pagar: Stripe.js se pide a `https://js.stripe.com` en ese momento, nunca en la
landing ni en el HTML prerenderizado (`npm run check:stripe`). La clave publicable no va en el build:
se pide a `GET /api/payments/config`. Sin clave, o si Stripe.js no carga, se usa la redirección de
siempre a la página de Stripe.

Incluye el manifest de PWA y el service worker, que no toca `/api/` ni Stripe: con una respuesta suya en
camino, la versión vieja no se va. «Recargar» (`components/UpdatePrompt.jsx`) activa la nueva y, si a los 4 s
la vieja sigue con algo a medias, la quita. En producción el frontend y el
backend comparten origen (Nginx proxyea `/api` → `localhost:3001`), así el bundle
se construye con `VITE_API_URL=/api` y no lleva IP/dominio hardcodeado.

> Nota: se compila en local y se sube el `dist` (el build en el VPS puede dar OOM
> por falta de RAM del droplet). Ver [`docs/deploy.md`](../docs/deploy.md).

---

## Estructura

```
src/
├── main.jsx              punto de entrada (hidrata las páginas prerenderizadas)
├── entry-server.jsx      render en Node para el prerender (sesión 12)
├── App.jsx               todas las rutas (las públicas salen de seo/routes.js)
├── index.css             variables de tema + estilos base + fuente
├── context/              Auth, Theme, Lang (React Context)
├── seo/                  routes.js (páginas públicas es/en), useSeo, content/{es,en}.js (se cargan por idioma)
├── middleware/           api.js (único cliente del backend), sanitize, exports…
├── hooks/                useCompanyProfile, usePlans, usePageMeta…
├── components/           calculators.jsx, PublicChrome, Sidebar, PlanCards, AccountSecurity, TwoFactorStep, ConfirmPassword (S24)…
├── layouts/              DashboardLayout (sidebar + onboarding + outlet)
├── i18n/                 es (en el bundle), en, fr, it, de, pl (bajo demanda; main.jsx espera al idioma inicial);
│                         paginas/: textos que solo usa una pantalla, con los 6 idiomas juntos, para no pesar en las páginas públicas
├── utils/                fechas, importes, agentSummary (textos de la pestaña Agentes)…
└── pages/
    ├── Landing, Pricing, Pago, Legal, ApiDocs, Login, Reveal…   (públicas)
    ├── Verificar         /verificar/:id, pasaporte financiero (pública, noindex, sin prerender; S20)
    ├── finance/Passport  Finanzas → Pasaporte, /app/finanzas/pasaporte (crear, listar y revocar; S20)
    ├── seo/              herramientas (ToolPage), guías (GuidePage, GuidesIndex)
    ├── dev/DevAgents     pestaña Agentes, /app/dev/agentes (permisos, niveles, normas e historial; S19)
    └── Home, finance/, excel/, dev/, Historial, Calculadoras, Configuracion  (dentro de /app)
```

---

## Dependencia `xlsx` (SheetJS), guardada en `vendor/`

La versión de `xlsx` que hay en npm (0.18.5) tiene dos fallos conocidos (GHSA-4r6h-8v6p-xvw6 y GHSA-5pgg-2g8v-p4x9): un Excel
preparado puede colgar la pestaña o alterar los objetos de la página. SheetJS publica los arreglos solo en su web, así que desde
la S24 se usa la **0.20.3**, guardada en `vendor/xlsx-0.20.3.tgz` (Apache-2.0); `package.json` apunta a ese archivo y el lock
guarda su huella. El Excel se lee siempre en el navegador, nunca en el servidor.

**Para actualizarla** (npm no avisa de versiones nuevas: hay que mirar <https://cdn.sheetjs.com>):
1. Descargar `https://cdn.sheetjs.com/xlsx-X.Y.Z/xlsx-X.Y.Z.tgz` en `vendor/` y quitar el anterior.
2. Cambiar la ruta en `package.json` y ejecutar `npm install --ignore-scripts`.
3. Pasar `node test/s24-datos.test.mjs`, `s21-banco`, `s15b-cifras` y `s15b-t4-cifras`.

`npm audit --omit=dev` da 2 avisos, los de `react-router` 6: se arreglan en la 7, que es un cambio grande, y no alcanzan a Nokfi.

---

## Notas de sesión y autenticación

- El token de sesión vive en memoria + `sessionStorage` (se borra al cerrar la
  pestaña) — balance entre seguridad y no forzar login en cada refresco.
- **Verificación en dos pasos (S24).** `Login`, `ResetPassword` y `Recuperar` miran `two_factor_required` antes de dar la sesión por buena y enseñan
  `components/TwoFactorStep.jsx`, que repite la misma petición con el código. Activarla, cambiar los códigos de recuperación, quitarla y
  cortar las claves y apps con acceso está en `components/AccountSecurity.jsx` (Configuración › Seguridad).
- **La contraseña otra vez (S24).** Con un `403 confirm_required`, `middleware/api.js` abre `components/ConfirmPassword.jsx` (montado en
  `DashboardLayout`) y, con el sí, repite la petición; si se cancela, contesta `{ aborted: true }` y la pantalla no enseña ningún error. Quien
  llama a la API no tiene que hacer nada.
- El historial de análisis (`/api/analyses`) y el perfil de empresa (`/api/profile`)
  se persisten en el backend y se scopean por licencia — ya no hay estado de esas
  pantallas en `localStorage`.

## Regla de contraste (`docs/proyecto.md` §19)

Todo componente nuevo debe usar las variables CSS de `index.css`
(`var(--text-primary)`, `var(--surface-1)`, etc.), nunca colores hex fijos. Antes
de dar por terminada una pantalla, probarla visualmente en ambos temas (oscuro y
claro).