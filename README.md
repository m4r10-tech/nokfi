# Nokfi — Finanzas claras para autónomos y pymes

Nokfi lee tus facturas, te dice cuánto apartar para Hacienda, quién te debe y
cómo irá tu caja, y te da un diagnóstico del negocio con un plan de acción.
Web (PWA) en 6 idiomas y API para automatizaciones.

**En producción** 🟢 — `https://nokfi.app/` (HTTPS, Cloudflare, cobros reales con
Stripe).

## Qué hace Nokfi

**Para el negocio** (`/app`)
- **Libro de facturas** — a mano o **leídas por IA** (fotos y PDF, revisión en
  tarjetas junto al documento). Las **facturas electrónicas** (Facturae, UBL,
  Factur-X/ZUGFeRD) se leen al instante, sin IA.
- **Impuestos** — estimación del modelo 303 (IVA) y 130 (IRPF), lo que llevas
  apartado y el **calendario fiscal** con avisos por email.
- **Cobros** — facturas vencidas, email de reclamación redactado por IA y
  recordatorios automáticos.
- **Emisión de facturas** — PDF con QR, factura electrónica (UBL, Facturae, Factur-X y CII) y registros
  **VERI\*FACTU** encadenados (el envío a la AEAT está apagado). **Presupuestos** que se convierten en
  factura una sola vez y **facturas que se repiten** cada 1, 2, 3, 6 o 12 meses.
- **Presupuestos que negocian solos** — el cliente abre un enlace, pide otro precio, Nokfi contesta con las
  normas del dueño (nunca por debajo de su mínimo) y acepta sin crear cuenta. Señal con su factura, y
  derecho de desistimiento si es un particular.
- **Extracto del banco** — se lee en el navegador (Excel, CSV o Norma 43), propone qué factura es cada
  movimiento y pone el saldo. Nada se marca como cobrado o pagado sin confirmarlo.
- **Cierre del trimestre** — qué facturas faltan, pedírselas al proveedor por email y mandar a la gestoría un
  enlace con el ZIP (libro, facturas emitidas, documentos guardados y lista de lo que falta).
- **¿Acerté?** — en Previsión se apunta un cambio («subir precios un 5 %»), Nokfi dice lo que espera y a los
  tres meses lo compara con las facturas: «Esperabas 900 € más. Han sido 640 € más.»
- **Ponle una meta** — «quiero 6.000 € en junio»: Nokfi dice a cuánto llegarás y de dónde sale la cifra, propone los
  pasos con importe y fecha, reclama cobros y recuerda presupuestos con tu sí, y cada lunes hace otra vez la cuenta.
- **Automatizaciones con interruptor** — reclamar cobros, enviar cada factura al emitirla, avisar de caja baja, de
  pagos que vencen y de lo que falta del trimestre, y mandárselo a la gestoría. Antes de encenderlas se ve qué
  habrían hecho el último mes; preguntan siempre (en Inicio y por email) o actúan solas hasta un importe.
- **Modo vacaciones** — se eligen los días, qué automatizaciones siguen y, si se quiere, quién decide por el dueño (cobros,
  facturas y apuntes hasta un importe, por email y sin cuenta). Cada tarde llega una línea con lo que ha pasado y, al
  volver, todo queda como estaba.
- **Fugas, previsión de caja a 90 días y comparativa con tu sector** (datos INE).
- **Diagnóstico** — 30 preguntas (Sí / A medias / No / No aplica) → nota de salud
  calculada con reglas fijas + informe con prioridades y plan enlazado a la app.
- **Análisis de Excel, carpetas y comparación de periodos** con IA.
- **Asistente** con el contexto de tu libro.
- **Calculadoras españolas** — IVA, retención IRPF, cuota de autónomos, coste de
  un empleado, precio por hora, punto de equilibrio, márgenes y ROI.
- **Enlace de solo lectura para la gestoría** y exportación a PDF, Excel, Word,
  CSV, ODS, ODT, PowerPoint y JSON.

**Para desarrolladores** (`/app/dev`, planes Pro y Max)
- **API REST** `/api/v1` (análisis, lectura y emisión de facturas, presupuestos, cobros, libro, clientes, documentos y herramientas
  fiscales sin IA: NIF, IVA, retención, 130, trimestre, calendario), con modo asíncrono,
  `Idempotency-Key` y claves de prueba `nk_test_`.
- **Webhooks firmados** (HMAC, reintentos; 36 avisos y quién ha hecho cada cosa), `GET /events` para preguntar qué ha pasado y servidor **MCP** (`/api/mcp`), con clave `nk_` o
  **conectar con un clic** (OAuth 2.1, S20): la app abre `/conectar`, el dueño elige qué puede hacer
  el agente y aprueba; las conexiones se ven y se cortan en Agentes › Conexiones. Ver
  [`docs/api.md`](docs/api.md) §13 ter.
- **Ayudante de agentes de IA** (pestaña Agentes): 38 herramientas sin IA ni créditos, por
  MCP (57 en total) o REST. Resumen del negocio, revisión antes de actuar, gemelo financiero,
  permisos del dueño (los aprueba en Inicio, desde el email o, si la app lo permite, sin salir del chat) y comprobantes firmados. MCP 2026-07-28 y anteriores. Detalle y
  límites en [`docs/api.md`](docs/api.md) §13 bis.
- **De principio a fin desde una IA o un flujo** (S23): apuntar la factura de un proveedor con su documento, buscar y sumar en el
  libro, corregir un apunte, guardar un cliente y enviar una factura. El dueño aprueba viendo el antes y el después, el destino y el
  texto; enviar a una dirección que no es la guardada pide permiso siempre. Ver [`docs/api.md`](docs/api.md) §11.
- **De presupuesto a cobro** (S23): la IA o el flujo hace un presupuesto, lo envía con un enlace para aceptarlo y una señal, lo
  factura y recuerda el cobro; también cierra el trimestre y repite facturas. Un email que ha escrito una IA pide permiso hasta que el
  dueño lo confirma.
- **Carnet para tus IAs** (S22, pestaña Agentes, apagado por defecto): la IA hace un examen con trampas sobre una empresa
  inventada; si aprueba, pregunta siempre, y con cada acierto con el dueño puede hacer más sola, sin pasar de su máximo.
  Si le rechazan o le deshacen algo, pierde puntos. También se le puede poner un máximo al día (S24). Ver [`docs/api.md`](docs/api.md) §13 bis.
- **Pasaporte financiero firmado** (S20, Pro y Max): el dueño elige qué afirmar (facturación de 12 meses,
  cobros a tiempo, meses con datos) y el umbral; Nokfi firma con Ed25519 solo lo que se cumple, sin la
  cifra exacta, válido 30 días y revocable. Cualquiera lo comprueba en `/verificar` o en `/api/passports/verify`. Ver
  [`docs/api.md`](docs/api.md) §15.
- **Nodo de n8n**: [`n8n-nodes-nokfi`](https://www.npmjs.com/package/n8n-nodes-nokfi)
  (código en `integrations/n8n`): facturas de proveedores al libro, presupuestos, emitir y enviar, cobros y trimestre, con 36
  avisos para arrancar flujos y el permiso del dueño dentro del flujo. Y seis plantillas para importar sin instalar nada.
- Panel con claves, Playground, registro de llamadas (con estadísticas y gráfico por día) y clientes.

## Modelo de negocio

**Suscripción mensual** vía Stripe (sin permanencia; cambiar de plan cobra hoy el
plan nuevo completo y empieza un mes nuevo; cancelar dura hasta fin de periodo).
Se paga dentro de Nokfi: al elegir plan se abre su página de pago (`/pago/<plan>`, `/en/pago/<plan>` en inglés), con el
formulario de Stripe incrustado (Embedded Checkout), que empieza a cargar nada más entrar y pide
él mismo el email; la tarjeta la guarda Stripe y Nokfi nunca la ve:

| Plan | Precio/mes | Créditos IA/día | Extra |
|------|-----------|-----------------|-------|
| **Mini** | 5 € | 10 | **14 días gratis** |
| **Pro** | 20 € | 50 | API para automatizaciones |
| **Max** | 50 € | 130 | API + soporte prioritario (< 4 h laborables) |

- Stripe: **3 Products** (Mini/Pro/Max), un Price mensual EUR cada uno; cambio de
  plan y cancelación desde Ajustes, Customer Portal para tarjeta y facturas. El catálogo público
  `GET /api/payments/plans` evita que la web y Stripe muestren precios distintos.
- **Créditos**: 1 crédito = 1 análisis o lectura de facturas con IA. **Paquetes de
  créditos** (pago único, no caducan, solo con plan activo): 50 créditos = 5 €,
  220 = 20 €, 550 = 50 €. Se gastan cuando se acaban los del día y el saldo es el
  mismo en la web y en la API (producto de Stripe «Paquetes de créditos»).
- **Negocio o particular**: quien contrata como particular puede desistir en 14 días y paga los días y los créditos que haya usado
  (`/app/desistir`); un negocio cancela cuando quiera. Ver [`docs/proyecto.md`](docs/proyecto.md) §2.
- **Acceso**: email + clave de licencia (`XXXX-XXXX-XXXX-XXXX`) + contraseña
  (scrypt) y, si quieres, verificación en dos pasos con la app de tu móvil. Tokens hasheados en reposo.

## Stack

| Capa | Tecnología |
|------|------------|
| Backend | Node.js 22 + Express + SQLite (`better-sqlite3`) |
| IA | Groq → Cloudflare Workers AI → IA local en el VPS (llama.cpp; en cadena; nada entrena con los datos) |
| Frontend | React + Vite + Tailwind CSS + PWA, i18n (es, en, fr, it, de, pl) |
| Gráficas | Recharts |
| Archivos | `xlsx` (SheetJS), `jspdf`, `pdfjs-dist`, `docx`, `pptxgenjs` |
| Pagos | Stripe |
| Email | Resend |
| Infra | Ubuntu 24.04 · PM2 · Nginx · Cloudflare (Full strict) · copia diaria de la BD |

## Estructura

```
nokfi/
├── backend/            # API — Express + SQLite; test/ (e2e 2815/2815)
├── frontend/           # PWA — React + Vite + Tailwind (build same-origin /api)
├── integrations/n8n/   # nodo de n8n (publicado en npm)
├── integrations/mcp-registry/ # server.json del registro oficial de MCP y su script para publicarlo
├── deploy/             # nginx-nokfi.conf + nginx-cloudflare-realip.conf; vigilante/ (aviso si Nokfi se cae)
├── docs/               # proyecto, API, despliegue
└── README.md
```

## Documentación

| Doc | Contenido |
|-----|-----------|
| [`docs/proyecto.md`](docs/proyecto.md) | Visión de producto, modelo de negocio, esquema de DB, seguridad |
| [`docs/api.md`](docs/api.md) | Contrato backend ↔ frontend |
| [`docs/deploy.md`](docs/deploy.md) | Despliegue, Cloudflare, Stripe y operación del VPS |
| `https://nokfi.app/api-docs` | Documentación pública de la API v1 (OpenAPI en `/api/v1/openapi.json`) |

## Arranque rápido (desarrollo local)

### Backend
```bash
cd backend
cp .env.example .env   # ADMIN_SECRET (≥32), claves de IA, Stripe, Resend, PLAN_PRICE_*_EUR
npm install --omit=optional
npm run dev            # → http://localhost:3001
```
Tests: `cd backend && node test/e2e.test.js` (**2815/2815**, sin red: la IA se simula). `node test/paralelo.js`
pasa los mismos en varios procesos a la vez, en menos de 20 s; con un nombre de bloque, solo ese.

### Frontend
```bash
cd frontend
npm install
npm run dev            # → http://localhost:5173
```

> El `.env` nunca se sube al repositorio. **`DB_PATH=./db/nokfi.db` es
> relativa**: arranca el backend desde su carpeta. Las capturas de la landing se
> regeneran con `node backend/scripts/landing-screens.js` (cuenta de ejemplo local).

## Estado (diciembre de 2026)

- ✅ En producción con pagos reales, emails y copia diaria de la base de datos
- ✅ Libro, impuestos, cobros, previsión, diagnóstico, asistente con datos, API v1 + webhooks + MCP
  (con OAuth) + nodo n8n, agentes con permisos y pasaporte financiero firmado
- ✅ Emisión de facturas con factura electrónica y registros VERI\*FACTU, en la app y en la API
- ✅ Automatizaciones, extracto del banco, presupuestos, facturas que se repiten y cierre del trimestre
- ✅ Carnet de los agentes y presupuestos que el cliente negocia y acepta con un enlace
- ✅ ¿Acerté?: cambios apuntados y comparados con las facturas a los tres meses
- ✅ Modo vacaciones: el negocio sigue unos días sin el dueño, con una persona de confianza que decide hasta un importe
- ✅ Ponle una meta: cuánto tener en el banco un mes, a cuánto vas y los pasos para llegar
- ✅ Desde una IA o un flujo: apuntar una factura con su documento, buscar y corregir en el libro, y enviar facturas
- ✅ Avisos de todo lo que pasa en el negocio, por webhook, por API o preguntando a la IA «¿qué hay de nuevo?»
- ✅ Verificación en dos pasos para entrar, con la app que prefiera cada uno, y aviso por email de cada cambio de seguridad
- ✅ e2e **2815/2815**
- 🔜 Encender el envío de VERI\*FACTU a la AEAT (hoy los registros se generan y quedan pendientes)
- 🔜 Probar las herramientas de agentes en clientes reales de Claude y ChatGPT
- 🔜 Posicionamiento y apps para Play Store y App Store

## Donaciones — Apoya el proyecto

Si Nokfi te resulta útil y quieres contribuir al desarrollo, aceptamos donaciones
en cripto *(direcciones personales, no relacionadas con el producto de pago)*:

| Cripto | Red | Dirección |
|--------|-----|-----------|
| **Bitcoin** (BTC) | Bitcoin | `bc1qdndnce0d9t75r5thmerz3m85fnk2pa3jax95qk` |
| **Ethereum** (ETH) | Ethereum / L2 | `0x8Ea6a5261112cf459d584F68D0410f2995Af0241` |
| **Litecoin** (LTC) | Litecoin | `ltc1qk75rl0letzmy88yh6cm86tju8k5g526lu2zmt0` |

## Licencia

Software propietario. Todos los derechos reservados. Política de licencias y
estado en [`docs/proyecto.md`](docs/proyecto.md).