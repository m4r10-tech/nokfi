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
- **API REST** `/api/v1` (análisis, lectura de facturas, herramientas fiscales sin
  IA: NIF, IVA, retención, 130, trimestre, calendario), con modo asíncrono,
  `Idempotency-Key` y claves de prueba `nk_test_`.
- **Webhooks firmados** (HMAC, reintentos) y servidor **MCP** (`/api/mcp`), con clave `nk_` o
  **conectar con un clic** (OAuth 2.1, S20): la app abre `/conectar`, el dueño elige qué puede hacer
  el agente y aprueba; las conexiones se ven y se cortan en Agentes › Conexiones. Ver
  [`docs/api.md`](docs/api.md) §13 ter.
- **Ayudante de agentes de IA** (pestaña Agentes): 14 herramientas sin IA ni créditos, por
  MCP (33 en total) o REST. Resumen del negocio, revisión antes de actuar, gemelo financiero,
  permisos del dueño y comprobantes firmados. Detalle y límites en [`docs/api.md`](docs/api.md) §13 bis.
- **Pasaporte financiero firmado** (S20, Pro y Max): el dueño elige qué afirmar (facturación de 12 meses,
  cobros a tiempo, meses con datos) y el umbral; Nokfi firma con Ed25519 solo lo que se cumple, sin la
  cifra exacta, válido 30 días y revocable. Cualquiera lo comprueba en `/verificar` o en `/api/passports/verify`. Ver
  [`docs/api.md`](docs/api.md) §15.
- **Nodo de n8n**: [`n8n-nodes-nokfi`](https://www.npmjs.com/package/n8n-nodes-nokfi)
  (código en `integrations/n8n`).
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
- **Acceso**: email + clave de licencia (`XXXX-XXXX-XXXX-XXXX`) + contraseña
  (scrypt). Tokens hasheados en reposo.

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
├── backend/            # API — Express + SQLite; test/ (e2e 1239/1239)
├── frontend/           # PWA — React + Vite + Tailwind (build same-origin /api)
├── integrations/n8n/   # nodo de n8n (publicado en npm)
├── integrations/mcp-registry/ # server.json del registro oficial de MCP
├── deploy/             # nginx-nokfi.conf + nginx-cloudflare-realip.conf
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
Tests: `cd backend && node test/e2e.test.js` (**1239/1239**, sin red: la IA se simula).

### Frontend
```bash
cd frontend
npm install
npm run dev            # → http://localhost:5173
```

> El `.env` nunca se sube al repositorio. **`DB_PATH=./db/nokfi.db` es
> relativa**: arranca el backend desde su carpeta. Las capturas de la landing se
> regeneran con `node backend/scripts/landing-screens.js` (cuenta de ejemplo local).

## Estado (octubre de 2026)

- ✅ En producción con pagos reales, emails y copia diaria de la base de datos
- ✅ Sesiones 6-10 completadas: libro, impuestos, cobros, previsión, diagnóstico,
  asistente con datos, API v1 + webhooks + MCP + nodo n8n, pulido de la interfaz
- ✅ e2e **1239/1239**
- 🔜 Probar las herramientas de agentes en clientes reales de Claude y ChatGPT
- 🔜 Factura electrónica B2B y VERI\*FACTU (app y API), posicionamiento, y
  apps para Play Store y App Store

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