# Nokfi — Documento maestro del producto

> Última actualización: **2026-12-29 (sesión 24)**. Estado: **producción en vivo
> bajo HTTPS con Cloudflare (Full strict) y cobros reales Stripe**.
>
> Este es el documento de referencia del producto Nokfi. Para el contrato técnico
> Backend↔Frontend ver [`api.md`](api.md); para el despliegue y operación del VPS
> ver [`deploy.md`](deploy.md). Las secciones 20-23 son históricas (handoffs).

## 0. Estado actual (2026-12-29)

- **Producto**: diagnóstico y finanzas para autónomos y pymes de España. Libro de
  facturas (lectura con IA de PDF, fotos y facturas electrónicas), impuestos del
  trimestre (303 y 130; en sociedades solo el 303, con aviso de que el Impuesto
  sobre Sociedades, el 202 y los 111/115 aún no se calculan) y lo apartado, cobros con reclamación, fugas, previsión,
  comparación con el sector, calendario fiscal con avisos, **emisión de facturas
  con VERI*FACTU** (registros encadenados y QR; envío a la AEAT apagado) y
  factura electrónica (UBL 2.5, Facturae 3.2.2, Factur-X, CII), cuestionario y
  análisis de Excel con IA, asistente, calculadoras y enlaces para la gestoría.
- **Espacios**: Negocio y Desarrolladores (claves `nk_live_`/`nk_test_`,
  webhooks, Playground, agentes, registro con panel de estadísticas, clientes).
- **IA**: Groq → Cloudflare Workers AI → **IA local** (llama.cpp en el VPS,
  último respaldo desde 2026-10; ver `docs/deploy.md` «IA local»). Cerebras
  salió el 2026-10-22. Topes de gasto opcionales en `utils/aiBudget.js`. Gemini
  ya no se usa por defecto (queda como proveedor opcional en el código).
- **Integraciones**: API pública v1, servidor MCP 2.0.0, nodo n8n 0.5.0
  (publicado en npm; sin las herramientas de agentes). Está en el registro oficial de MCP
  (`app.nokfi/nokfi`; ficha en `integrations/mcp-registry/server.json`).
- **Automatizaciones (S21)**: recetas ya hechas con interruptor (reclamar cobros, enviar cada factura al emitirla, aviso
  de caja baja y de pagos que vencen). Antes de encenderlas se ve el ensayo con los datos del último mes; cada una
  pregunta siempre o lo hace sola hasta un importe. Se revisan cada 5 minutos, ningún caso se hace dos veces y, si algo
  deja de funcionar, lo dicen Inicio y la propia pantalla (`services/automations/`). «Reclamar cobros» sustituye, mientras
  está encendida, a la reclamación automática de Cobros. S24: aunque una lo haga sola, si el email del cliente lo puso una IA y el
  dueño no lo ha dado por bueno, pregunta antes; también la reclamación de Cobros, las facturas que se repiten y la meta. Lo que no
  cabe en el tope de emails del día (§7) espera y sale solo; la pantalla lo dice. Y si el dueño reclama a mano desde Cobros y dice que lo ha
  enviado, cuenta como el aviso que tocaba: nadie más escribe a ese cliente por esa factura en 14 días.
- **Presupuestos (S21)**: Finanzas → Facturas → Presupuestos. Mismo cálculo, PDF y email que una factura (6 idiomas), con
  número propio (P2026-0001) y fecha de validez; se cambian o se borran hasta que se convierten en factura, una sola vez.
  No van al libro ni a VERI*FACTU (`services/invoicing/quotes.js`).
- **Presupuestos que negocian solos (S22)**: apagado de serie; se enciende en cada presupuesto con «Preparar el enlace». El cliente
  lo abre en `/app/presupuesto#<token>` sin cuenta, y puede aceptarlo, rechazarlo o pedir otro precio. Contesta Nokfi con las
  normas del dueño (mínimo secreto y de 1 a 3 rebajas a cambio de señal; sin IA; tres respuestas como mucho; si la rebaja siguiente
  mejora menos de un 10 % la que ya ha visto, pasa a la de después); si no puede bajar más, el cliente propone un precio y lo decide el
  dueño desde Inicio o el email (permiso de tipo `deal`, que un agente no puede decidir). Si dice que sí, ese precio le llega ya elegido.
  La aceptación se guarda firmada, con los textos que vio y sin su IP. La señal lleva su factura el día que el dueño dice que ha
  llegado, y la final la resta (el dueño lee el importe antes de emitirla). Con un particular: información previa, casilla para empezar antes, botón para desistir durante el
  plazo y acuse por email. Cálculo puro en `services/invoicing/negotiate.js`, servicio en `deals.js`, textos legales en
  `dealTexts.js` (fuente única: el servidor los manda a la página), emails en `utils/dealEmails.js`, tablas en `db/quote-deals.js`.
  Los emails que fallan y los recordatorios de la señal van por la receta oculta `quote_deal` del motor de automatizaciones.
- **¿Acerté? (S22)**: Finanzas → Previsión → «¿Vas a cambiar algo?» (`/app/finanzas/prevision/decisiones`, sin pestaña propia; con
  `?kind=price_change&pct=5` se abre relleno). El dueño apunta un cambio de seis tipos, Nokfi propone lo que espera (se puede cambiar) y
  lo compara al mes, a los dos y a los tres meses (meses naturales desde el día del cambio). Lo ocurrido = lo facturado (o gastado, si es un gasto fijo) desde el cambio − la media de los 3 meses
  completos de antes, sin IVA; la media se guarda al apuntarlo. Acierta si la diferencia no pasa del 20 % de lo esperado. Dice cuánto ha
  cambiado, no por qué: como mucho, pistas (cliente que ha dejado de facturarse, cliente nuevo, temporada, otro cambio a la vez). Con 3
  terminados dice la puntería. De la caja solo se enseña la diferencia de `utils/simulate.js`, nunca el saldo. A los tres meses guarda el
  resultado y sale un email, por la receta oculta `decision_result`, que se enciende y se apaga sola (`services/decisions.js`, `db/decisions.js`).
- **«Ya lo he pagado» (S24)**: en Finanzas → Previsión, junto al impuesto del trimestre que ya acabó, mientras no venza su plazo. Deja de
  restarlo en todo lo que sale de la previsión (Inicio, metas, decisiones, avisos y lo que ve una IA). Antes pregunta si el saldo guardado ya
  cuenta ese pago y, si no, lo resta. Se puede deshacer. El cálculo del IVA y del IRPF no cambia.
- **Ponle una meta (S22)**: Finanzas → Previsión → «¿Cuánto quieres tener en el banco?» (`/app/finanzas/prevision/meta`, sin pestaña
  propia). Una meta a la vez: importe y mes (el último día, dentro de 180 días). `services/goals/plan.js`, puro, dice dónde acaba la caja:
  lo que ya sabe `forecast` + lo que se suele facturar hasta 30 días antes − lo que se suele gastar − el IRPF de lo que falta por facturar.
  Lo que se suele hacer se cuenta por meses naturales y a cada mes se le resta lo ya apuntado, para que una factura mensual no cuente dos
  veces ni desaparezca. Si el saldo es de otro día, suma los cobros y pagos apuntados desde entonces. El IVA futuro no se descuenta: se avisa.
  Pasos: `claim` (reclamar), `quote` (recordar un presupuesto: 2 veces como mucho, cada 7 días), `cut` (cargo repetido o subida), `sell` y
  `price`; `cut` + `sell` = lo que falta. Los dos primeros los hace Nokfi con el sí del dueño, en la página o en Inicio. Recetas ocultas
  `goal_weekly` (el email del lunes, desde las 8:00, y el del final) y `goal_step` (hasta 3 permisos por semana, `auto_goal_claim` y
  `auto_goal_quote`, sin email propio). Con «Reclamar cobros» encendida, los cobros los lleva ella. Al día siguiente de la fecha se cierra
  con un saldo de como mucho 3 días antes; si no lo hay, lo pide, y a los 14 días queda sin saber (`services/goals/index.js`, `db/goals.js`).
- **Facturas que se repiten (S21)**: «Repetir» en una factura emitida (cada 1, 2, 3, 6 o 12 meses, con `{mes}` en el concepto).
  El día que toca se pregunta en Inicio y por email y, con el sí, se emite y se envía; también puede emitirse sola si el dueño
  lo elige. Emitir y pasar al periodo siguiente van en la misma transacción: ningún periodo se emite dos veces
  (`services/invoicing/recurring.js`, sobre el motor de automatizaciones). S24: si sale sola y el email lo puso una IA, se emite en su
  fecha y se pregunta solo el envío, hasta una semana.
- **Extracto del banco (S21)**: Finanzas → Banco lee en el navegador el extracto (Excel, CSV o Norma 43),
  propone qué factura es cada movimiento (importe y nombre o número), separa los pagos sin factura y pone el
  saldo. Nada se marca como cobrado o pagado sin confirmarlo (`services/bank.js`, `middleware/bankFile.js`). S24: si un solo ingreso paga
  varias facturas del mismo cliente, las propone juntas, solo si hay una única combinación que suma exacto.
- **Cierre del trimestre (S21)**: Finanzas → Trimestre dice qué pagos del banco siguen sin factura y qué gastos no tienen
  NIF o número, pide la factura al proveedor por email (y se la recuerda a los 7 y 14 días) y manda a la gestoría un
  enlace de 90 días con un ZIP: libro, facturas emitidas en PDF, documentos guardados y lista de lo que falta. Dos
  recetas más en Automatizaciones: avisar de lo que falta y mandarlo solo (`services/quarter.js`). S24: el ZIP no se
  monta en memoria; cada documento se lee, se manda y se suelta, con una descarga a la vez por cuenta y dos en total.
- **Documentos guardados (S21)**: solo si el dueño los adjunta o lo marca al leer facturas (apagado por defecto). Cifrados
  con AES-256-GCM en `<DB_PATH>.files/`, 4 MB por archivo, 200 MB por cuenta, 15 meses (`services/files.js`). S23: también los
  que sube una IA o un flujo del dueño, con el mismo cifrado, plazo y espacio; Finanzas → Trimestre dice cuántos hay y cuántos
  siguen sin apunte (`db/uploads.js`); S24: esos se ven y se borran de uno en uno.
- **De principio a fin desde una IA o un flujo (S23)**: por el MCP y la API se puede leer la factura de un proveedor, ver que no está
  repetida y apuntarla **con su documento** (el dueño dice que sí una vez); buscar en el libro con sus totales y corregir un apunte
  (el dueño ve el antes y el después); llevar la libreta de clientes; y enviar una factura emitida. Cambiar a quién se envía algo
  (otra dirección, un texto propio, el email guardado de un cliente) pide permiso siempre: una IA puede estar engañada por un
  texto que ha leído. Los archivos se suben y se bajan con enlaces que caducan en minutos. Servicios: `services/agents/ledger.js`,
  `customers.js`, `documents.js` e `input.js`. Ver `docs/api.md` §11 y §13 bis.
- **De presupuesto a cobro desde una IA o un flujo (S23)**: hacer un presupuesto, enviarlo con un enlace para aceptarlo y una señal,
  saber qué ha hecho el cliente y facturarlo; emitir y enviar una factura con un solo sí; ver quién debe dinero y recordárselo; saber
  qué falta para cerrar el trimestre y pedir una factura a un proveedor; y repetir una factura cada mes. Las condiciones del dueño para
  negociar no salen nunca, y el enlace del cliente tampoco. Un email que escribió una IA pide permiso hasta que el dueño lo confirma
  (columna `email_unconfirmed`). Servicios: `services/agents/quotes.js`, `collect.js`, `quarter.js`, `recurring.js` y `delivery.js` (a quién
  llega cada envío). La web hace lo mismo que antes.
- **Avisos y «¿qué hay de nuevo?» (S23)**: 17 avisos nuevos (facturas enviadas, recordatorios, presupuestos, libro y clientes) que dicen
  quién lo ha hecho: el dueño, un agente, una automatización o el cliente. Salen por webhook, y también se pueden preguntar con
  `GET /api/v1/events` o la herramienta `whats_new`, que recuerda hasta dónde leyó cada clave. La lista (`event_log`) guarda 30 días y
  20.000 avisos por cuenta, solo si tiene una clave o un webhook: el tipo, la fecha, quién y números internos, con una **lista blanca**
  (`REF` en `services/events.js`); los nombres y los importes se leen al responder. Un aviso sale cuando lo hecho ya está guardado
  (`together`) y, si falla, no estropea nada. Un aviso nuevo se añade en `db/webhooks.js`, en `REF`, en la pantalla y en los 6 idiomas.
  Ver `docs/api.md` §11 y §12.
- **Agentes de IA (S19)**: 38 herramientas sin IA ni créditos (17 hasta la S23) para el agente del
  usuario (ver, revisar, simular y escribir), con permisos del dueño y comprobantes
  firmados. Lo que pide permiso llega al dueño por email y a Inicio; al aprobarlo, Nokfi lo hace
  en el momento (S21). Una factura con una cuenta que no es la suya la decide siempre él, viéndola entera (S23, `services/agents/otherIban.js`). Además del máximo por
  acción, puede poner uno al día, por agente o entre todos (S24, `services/agents/daily.js`; vacío de fábrica). 57 herramientas en total en el MCP (con `verify_passport` y `list_passports`, S20). Ver `docs/api.md` §13 bis y, sobre
  lo que aún no hace, sus «Límites conocidos».
- **El sí del dueño, sin salir del chat (S23)**: con el protocolo MCP 2026-07-28 y una app que sepa abrir direcciones, el permiso se abre
  en `/app/permiso` y la misma petición de la IA espera la respuesta y sigue. En las demás, la IA enseña `approve_url` y espera con
  `get_approval` y `wait_seconds`. La página pide la sesión del dueño: ni la dirección ni lo que conteste la app aprueban nada. Si a los
  3 minutos no se ha decidido, sale el email (`agent_approvals.notify_at`, repaso cada 30 s en `services/webhooks.js`). Las esperas
  (`waitFor` en `services/approvals.js`) son de 45 s como mucho y viven en memoria: vale porque el backend es un solo proceso.
  `routes/mcp.js` atiende las versiones con `initialize`; `services/mcp/modern.js`, la 2026-07-28; `services/mcp/groups.js`, los grupos de
  `?tools=`. Ver `docs/api.md` §13.
- **Carnet para tus IAs (S22)**: interruptor por agente en Desarrolladores → Agentes, apagado por defecto. Encendido, el agente
  no escribe nada hasta aprobar un examen de 20 casos con trampas (factura repetida, IBAN cambiado, órdenes escondidas…) sobre
  una empresa inventada; después pregunta siempre (prácticas) y, con 9 aciertos en 10 decisiones del dueño, actúa solo hasta una
  parte de su máximo que sube o baja con sus puntos (12 como mucho). Sin IA: preguntas al azar y corrección con reglas
  (`services/agents/permit.js`, `exam.js` y `exam-cases.js`; tablas `agent_permits`, `agent_exams` y `agent_permit_events`, que
  se exportan y se borran con la cuenta). Ver `docs/api.md` §13 bis.
- **Conectar por OAuth (S20, fase 9, backend)**: el MCP admite OAuth 2.1 (especificación
  MCP 2026-07-28): metadatos en `/.well-known/oauth-*`, clientes por CIMD (con anti-SSRF) o DCR,
  PKCE S256, tokens que rotan y conexiones que se cortan desde la web. Cada conexión es un perfil
  de agente (en Mini, de prueba). Pantalla de permiso `/conectar` (S20, frontend): quién pide acceso, el
  **dominio de vuelta** bien visible, niveles por área, máximo y nombre del agente, aviso de modo prueba (Mini) y
  de solo lectura; sin sesión pide entrar y vuelve; no se puede usar dentro de un marco. En Agentes, sección
  «Conexiones» para desconectar al momento. Ver `docs/api.md` §13 ter.
- **Pasaporte financiero firmado (S20, fase 10)**: el dueño (Pro y Max) elige afirmaciones y
  umbrales; Nokfi las calcula con su libro y firma (Ed25519, la clave de los comprobantes de la S19,
  formato compatible con `eddsa-jcs-2022`) solo las que se cumplen, sin la cifra exacta. Caduca a los
  30 días y se revoca al momento. Verificación pública por id o con el JSON, clave pública en
  `/.well-known/nokfi-keys.json`. Tabla `passports` (se exporta y se borra con la cuenta). Ver `docs/api.md` §15.
  Pantallas: **Finanzas → Pasaporte** (`/app/finanzas/pasaporte`: crear con afirmaciones, umbrales,
  nombre comercial y NIF opcional; lo firmado y lo «no incluido» con su motivo; lista con estado,
  copiar enlace, descargar el JSON y revocar. Mini ve y revoca, pero no crea) y la página pública
  **`/verificar/:id`** (sin sesión, `noindex`, sin prerender ni sitemap: válido, caducado, revocado o
  no existe, titular, afirmaciones como frases, aviso legal y verificar un JSON pegado o subido).
- **Web pública (sesión 12)**: landing, precios, 5 calculadoras, calendario
  fiscal, validador de NIF y 9 guías (la novena, una comparativa de programas de
  facturación), en castellano (raíz) e inglés (`/en/…`), prerenderizadas en el
  build y con `sitemap.xml` y `llms.txt`. Ver §24.
- **Idiomas de la app**: es, en, fr, it, de, pl.
- **Modo vacaciones (S22)**: Automatizaciones → «¿Te vas unos días?» (`/app/automatizaciones/vacaciones`). El dueño elige los días (60 como
  mucho, una ausencia a la vez), qué hacen esos días reclamar cobros, enviar facturas y enviar el trimestre, y, si quiere, una persona de
  confianza con un tope. «Antes de irte» avisa de impuestos, pagos, caja, presupuestos y facturas que caen en esas fechas, con el ensayo de los
  últimos 30 días. La persona acepta en `/app/ausencia#<token>`, sin cuenta (página pública, noindex); hasta entonces todo va al dueño. Después
  recibe las peticiones que puede decidir y las resuelve en `/app/aprobar`. **La lista es de lo permitido** (`ALLOWED` en
  `services/away.js`): reclamar un cobro, enviar una factura, emitir una que se repite y, de los agentes, emitir una factura, añadir apuntes y
  marcar como cobrada o pagada, siempre con importe y sin pasar del tope. Una acción nueva no entra sola. Se mira al mandar el email y otra
  vez al decidir. El dueño puede decidir siempre; gana el primero. Desde las 18:00 de España le llega una línea al día y, al volver, un resumen;
  las automatizaciones vuelven a como estaban, salvo las que él haya tocado mientras. El email de la persona se borra al terminar o si dice que no
  (`services/away.js`, `db/away.js`, `utils/awayEmails.js`; lo mueve el motor de automatizaciones).
- **Seguridad de la cuenta (S24)**: Configuración → Seguridad. La **verificación en dos pasos** es opcional y va con la app que prefiera el
  dueño (Google Authenticator, Authy, 1Password…): escanea un QR, o copia la clave, o la abre con un botón si ya está en el móvil; escribe
  el primer código y guarda 10 códigos de recuperación, que solo se ven esa vez. Desde entonces, para entrar, restablecer la contraseña o
  recuperar la cuenta hace falta también el código. Las claves de API y las apps ya conectadas no lo piden, y la pantalla lo dice: debajo salen
  cuántas hay, con un botón para cortarlas todas. Crear una clave o descargar los datos pide otra vez la contraseña si hace más de 10 minutos
  que se puso. Cada cambio de seguridad se avisa por email. Quien no la activa no nota nada. Ver §7.
  El **email de la cuenta** se cambia ahí mismo, con la contraseña: cambia cuando se confirma desde el nuevo, y desde el de antes se puede
  parar durante 7 días (`services/accountEmail.js`, `/app/correo`). **Volver después de cancelar:** quien canceló y se le acabó el plan entra
  con su contraseña (o poniendo otra), elige plan, paga y sigue con la misma clave y sus datos.
- **Tests**: `cd backend && node test/e2e.test.js` → **2815** (`node test/paralelo.js` pasa los mismos en procesos a la vez, en menos de 20 s; con un nombre de bloque, solo ese). Frontend:
  `npm run check:i18n`, `npm run check:seo`, `npm run check:stripe`, `npm run test:einvoice`
  y los e2e de Playwright de `frontend/test/` (pago: `s18-checkout`, `s18b-pago`, `s18-packs`, `s18d-sw` con el service worker activo; S20: `s20-conectar-sesion`, la sesión de otra pestaña en `/conectar`, y `s20-t3`, orden del teclado en `/conectar`, pestaña activa de Finanzas visible, nombre al desconectar, pasaporte no vigente, cajas de normas y panel del registro de llamadas; S22: `s22-carnet`, el carnet de un agente de principio a fin, y `s22-negociar`, un presupuesto con enlace visto por el dueño y por el cliente, `s22-acerte`, los cambios apuntados y su resultado, `s22-vacaciones`, una ausencia vista por el dueño y por su persona de confianza, `s22-meta`, una meta con sus pasos, la línea de Inicio y el día final, y `s22-version`, que «Recargar» trae la versión nueva aunque haya algo a medias; S23: `s23-fallos`, `/api-docs` completo y el registro de llamadas, y `s23-libro`, los permisos de corregir un apunte, cambiar un cliente, enviar una factura y apuntar una con su documento, vistos y aprobados por el dueño, y `s23-presupuestos`, los de enviar y facturar un presupuesto, emitir y enviar, repetir una factura y pedirla a un proveedor, y `s23-avisos`, los webhooks por grupos y la historia de un presupuesto hecha con clics y recibida en un receptor de verdad, y `s23-chat`, el permiso que pide una IA desde el chat, aprobado en `/app/permiso` mientras su petición espera, y `s23-n8n`, las seis plantillas de n8n y su descarga en cada idioma; S24: `s24-desistir`, contratar para el negocio o como particular y desistir, con la sesión iniciada y sin ella; `s24-cuentas`, la verificación en dos pasos de principio a fin, con el QR de la pantalla leído de verdad, y la contraseña que se pide otra vez, y `s24-agentes`, lo que una clave o una IA dejan puesto, webhooks y emails, el tope de emails del día y el máximo al día de los agentes).

---

## 1. Qué es Nokfi

SaaS de **diagnóstico financiero** para autónomos y pymes. Combina un **cuestionario
interactivo** (5 bloques × 6 preguntas Sí/No) con el **análisis de archivos
Excel/PDF** mediante IA (Groq / Cloudflare Workers AI), generando **informes estilo consultoría**
con cifras, gráficas y recomendaciones concretas exportables a PDF/Excel.

- Cuestionario de diagnóstico → salud financiera del negocio
- Análisis de Excel/PDF con IA — 6 subapartados: stock, ventas, servicios, entrada
  de productos, caja y profit total
- Informes exportables — PDF y Excel con cifras, gráficas y recomendaciones
- Calculadoras financieras — punto de equilibrio, margen, ROI

## 2. Modelo de negocio (Fase 3 — suscripción mensual Stripe)

**Suscripción mensual** vía Stripe, sin permanencia, cancelable a fin de periodo.
Cambiar de plan (subir o bajar) cobra hoy el precio completo del plan nuevo y
empieza un mes nuevo (S15b).
Tres tiers:

| Plan | Precio/mes | Créditos IA/día | Trial |
|------|-----------|-----------------|-------|
| **mini** | 5 € | 10 | **14 días gratis** (tarjeta obligatoria) |
| **pro** | 20 € | 50 | — |
| **max** | 50 € | 130 | — |

**Modelo de billing (decisión 2026-08-13, Deuda B — MIGRADO y DESPLEGADO):**
3 **Products separados** en Stripe (Nokfi Mini / Pro / Max), **un único Price
recurring mensual EUR** cada uno. NO se usa "1 Product con 3 Prices" — el Stripe
Customer Portal solo permite un price por (product, intervalo, moneda) para el
cambio de plan.

- **Precios cobrados** = `STRIPE_PRICE_{MINI,PRO,MAX}` (el `price_id` de Stripe).
  `create-checkout` referencia el `price_id` estable (`line_items[0][price]`), ya
  NO `price_data` inline efímero.
- **Precios mostrados** = `PLAN_PRICE_{MINI,PRO,MAX}_EUR` (catálogo público
  `GET /api/payments/plans`). Dos orígenes que deben mantenerse **sincronizados a
  mano** (drift caveat): si cambias el precio en Stripe sin tocar `.env` (o al
  revés) la web muestra 5€ y Stripe cobra 7€.
- **Modelo de cobro (S15b, 2026-11-07; sustituye a «Portal proration None»)**:
  cualquier cambio de plan (subida o bajada) cobra **hoy el precio completo** del
  plan nuevo y empieza un **periodo nuevo de un mes** desde ese día; sin
  prorrateos ni devoluciones. Si el cobro falla, el plan no cambia. Cambiar en el
  trial acaba el trial y cobra ese día. Se hace desde Ajustes › Plan
  (`change-plan`, con aviso previo de importe y fecha de fin); el Portal ya no
  permite cambiar de plan (solo tarjeta, facturas y cancelar). Cancelar = sigue
  hasta el fin del mes pagado.
- **Renovación rechazada**: la suscripción se para y la cuenta queda bloqueada
  («hasta que no renueves la suscripción no puedes usar la cuenta»); al entrar se
  ve la pantalla de bloqueo con opción de pagar un plan nuevo, que reactiva la
  misma cuenta con sus datos.
- **Un trial por tarjeta**: si la huella de la tarjeta (`card.fingerprint`) ya tuvo
  trial, la prueba se acaba en el alta y se cobra el primer mes. Si Stripe no contesta en
  ese momento, se vuelve a mirar cada hora (S24).
- **Para un negocio o como particular (S24)**: `/pago` da por hecho que se contrata para una actividad profesional o empresarial, y
  quien no, pulsa «Es para uso personal, no para un negocio». Un **negocio** no puede desistir: cancela cuando quiera y sigue hasta el fin del mes
  pagado. Quien ha emitido facturas con Nokfi cuenta como negocio, dijera lo que dijera al pagar. Un **particular** tiene 14 días
  (RDL 1/2007) y paga lo que haya usado: con el plan de 20 €, si desiste el cuarto día de un mes de 30, se le devuelven 17,34 €; de
  un paquete, los créditos sin gastar. Para eso marca antes una casilla en la que pide empezar ya; sin ella no hay formulario de
  pago. Lo hace en `/app/desistir` («Desistir del contrato aquí»: en Configuración › Plan, en el pie de la web y en el email de la
  clave) y se cierra en el momento. Sin entrar en la cuenta hay un formulario que avisa a Nokfi y no cierra nada: quien sabe un
  email no puede cerrar la cuenta de otro (`services/withdrawals.js`).
- **Devoluciones (S24)**: el dinero se devuelve siempre a mano, en el panel de Stripe. De cada desistimiento llega un email con la
  cifra exacta y el enlace al cobro, y el informe diario lo recuerda hasta que esté hecho. Una devolución **entera** del último
  cobro cierra la cuenta, y la de un paquete quita sus créditos; devolver una **parte** no cambia nada.
- **Paquetes de créditos (S15b, U1)**: 1 crédito = 1 análisis o lectura de facturas
  con IA (antes «análisis de IA»). Producto de Stripe «Paquetes de créditos» con 3
  Prices de pago único (`STRIPE_PRICE_PACK_50/220/550`): 50 créditos = 5 €, 220 =
  20 €, 550 = 50 €. No caducan; solo con un plan activo; se compran en Ajustes ›
  Plan (Checkout `mode=payment`) y el webhook `checkout.session.completed` los suma
  una sola vez por sesión (`credit_purchases`, saldo en `licenses.ai_credits`). Se
  gastan cuando se acaban los créditos del día del plan y el saldo es único para la
  web y `/api/v1`. Precios y /pricing van de menor a mayor (Mini → Pro → Max).
  En `/pricing` (S18) los paquetes se ven como tarjetas (créditos, precio, precio por
  crédito y la marca «Más rentable» en el de menor precio por crédito; si empatan, el
  de menor importe). Al pulsar una: con sesión lleva a `/app/configuracion?s=plan&pack=<id>`,
  que resalta ese paquete (no lanza el pago); sin sesión sube a los planes con el
  aviso «Primero elige un plan».
- **Anti-drift de precios**: el frontend SIEMPRE pasa por `GET /api/payments/plans`,
  nunca hardcodea. Lo que muestra la web == lo que cobra Stripe.
- **Trial**: `subscription_data[trial_period_days]=14` (tarjeta obligatoria, no
  cobra al instante; cobra el día 14). NO se manda
  `trial_settings[end_behavior][type]` — ese campo es de la API de Subscriptions,
  no de Checkout Sessions, y Stripe lo rechaza con "unknown parameter"
  (bug J, visto en prod 2026-08-04). El comportamiento por defecto al acabar el
  trial es empezar a cobrar (= el "release" querido).

**Auth y anti-sharing**: email + clave de licencia (`XXXX-XXXX-XXXX-XXXX`) +
contraseña (hash scrypt) y, si el dueño la activa, verificación en dos pasos (S24). El viejo modelo de device-fingerprint se eliminó
(`f9385af`); el anti-sharing es la **cuota diaria de IA por licencia** (una clave
compartida se agota entre sus usuarios).

**Pasarela única**: Stripe. PayPal / Revolut / Coinbase retirados (404).

## 3. Flujo de venta (end-to-end)

1. Landing pública `/` (Hero → Info → Planes → CTA) y `/pricing` muestran precios
   al día desde `/api/payments/plans`.
2. El usuario elige plan (en `/pricing` o en la landing) → página de pago `/pago/<plan>` (S18b; `/en/pago/<plan>` desde
   `/en/pricing` o `/en`; `/pricing?plan=<id>` redirige ahí, también la vuelta de Stripe con
   `&cancelled=true`) → nada más entrar, sin esperar a nada del usuario,
   `POST /api/payments/stripe/create-checkout` `{ plan, locale, embedded: true }` (S18d: sin
   email) → Stripe Checkout Session (suscripción; mini con trial 14d). El email lo pide el propio
   formulario de Stripe (el resumen de la página avisa: «Te enviaremos tu clave de licencia al email
   que pongas en el formulario») y el webhook lo toma de `customer_details.email`.
   **Pago integrado (S18):** el formulario de Stripe se monta en esa misma página (S18d: carga al
   entrar, con un esqueleto mientras tanto, porque el iframe de Stripe tarda unos 5 s en arrancar;
   antes se esperaba a escribir el email y pulsar «Continuar»); en los packs y la cuenta bloqueada,
   en un panel (Embedded Checkout, `ui_mode=embedded`, `embedded: true` → `client_secret`);
   la tarjeta va en un iframe de Stripe y Nokfi no la ve. Stripe.js solo se descarga
   al ir a pagar. Si no carga (bloqueador, red) o no hay `STRIPE_PUBLISHABLE_KEY`, se
   usa la redirección a Stripe de siempre (en `/pago`, con `location.replace` y, al volver con
   `?cancelled=true`, sin volver a salir sola a Stripe: queda «Reintentar»). Igual en los packs de créditos y en la
   reanudación de una cuenta bloqueada. El Portal de Stripe (tarjeta y facturas)
   sigue abriéndose en Stripe.
3. Stripe cobra (mini: a los 14 días; pro/max: al momento) y entrega
   `checkout.session.completed` al webhook.
4. El webhook **crea la licencia** (`webhooks.js createLicense`) — la clave solo
   existe tras el pago confirmado (nunca antes), y envía la clave por email (Resend).
5. El usuario aterriza en `/reveal?session_id=` → polling a
   `GET /api/payments/stripe/reveal` hasta 200 → ve su clave.
6. `/activate` (elige contraseña) → login → dashboard.
7. Cambiar de plan y cancelar se hace en Ajustes › Plan (`change-plan`, `cancel`);
   tarjeta y facturas, en el **Stripe Customer Portal** vía `create-portal-session`.
   `/reveal` muestra la clave una sola vez (margen de 2 min) y lleva al login con
   el email y la clave rellenados.

## 4. Principio clave

**"La clave nunca existe antes del pago confirmado"**: la generación real de la
licencia ocurre SOLO en `routes/webhooks.js` (desde el evento
`checkout.session.completed`). `create-checkout` únicamente crea la intención de
cobro en Stripe. Esto impide la farmación de claves sin pagar.

## 5. Arquitectura

| Capa | Tecnología |
|------|------------|
| Backend | Node.js 22 + Express + SQLite (`better-sqlite3` 13) |
| IA | Groq, Cloudflare Workers AI e IA local con llama.cpp (orden en `AI_PROVIDERS` / `CHAT_PROVIDERS`) |
| Frontend | React 18 + Vite 5 + Tailwind CSS + PWA; páginas públicas prerenderizadas (SSR en el build) |
| Gráficas | Recharts |
| Excel/PDF | `xlsx` (SheetJS), `jspdf`, `pdfjs-dist`, `docx`, `pptxgenjs` |
| Pagos | **Stripe** (suscripción mensual; PayPal/Revolut/Coinbase retirados) |
| Email | Resend |
| Analítica | Cloudflare Web Analytics (sin cookies) + recuentos propios en `web_events` |
| Despliegue | Ubuntu 24.04 + PM2 + Nginx + **Cloudflare (edge)** |

```
nokfi/
├── backend/            # API REST — Express + SQLite
│   ├── server.js       # Punto de entrada: Helmet, CORS, rate limiters, raw webhook
│   ├── config/         # plans.js, openapi.js, stripe-version.js
│   ├── db/             # database.js + schema4.js y módulos por área (finance, webhooks…)
│   ├── middleware/     # requireLicense, requireConfirmed (contraseña reciente, S24), requireApiKey, idempotency…
│   ├── routes/         # auth, payments, webhooks (Stripe), admin, profile, analyses,
│   │                   # ai, chat, finance, invoicing, account (keys, me, client-errors,
│   │                   # events), share, v1, mcp, dev, oauth y passports (S20), security y withdrawal (S24)
│   ├── services/       # agents/ (S19), oauth/ (S20), ai/, invoicing/ (PDF, XML), verifactu/, einvoice, taxTools,
│   │                   # webhooks, jobs, reminders, monthlySummary, opsReport, webEvents, passports (S20),
│   │                   # documentReader (PDF y XML recibidos, en un proceso aparte), signIn (quién entra en una
│   │                   # cuenta) y twoFactor (verificación en dos pasos) (S24)
│   ├── utils/          # password (scrypt), mailer (Resend), aiBudget, fiscalCalendar, finance,
│   │                   # simulate (gemelo financiero, S19), jcs (JSON canónico RFC 8785, S20), turns (turnos por
│   │                   # cuenta para lo pesado), keepAlive, rateLimit y securityEmails (S24)
│   └── test/           # e2e.test.js + session*.tests.js (2815)
├── frontend/           # PWA — React + Vite + Tailwind
│   ├── scripts/        # prerender.mjs (SEO), check-i18n, check-seo, test-einvoice
│   └── src/
│       ├── pages/      # Landing, Pricing, Login, app (Home, finance/, excel/, dev/…),
│       │               # seo/ (herramientas y guías públicas)
│       ├── seo/        # routes.js (páginas públicas), useSeo, content/{es,en}.js
│       ├── components/ # calculators.jsx (app y web pública), PublicChrome…
│       ├── entry-server.jsx  # render en Node para el prerender
│       └── i18n/       # es, en, fr, it, de, pl
├── shared/             # einvoice.mjs (lector de facturas electrónicas, navegador y Node)
├── deploy/             # nginx-nokfi.conf + nginx-cloudflare-realip.conf
└── docs/               # esta documentación
```

> Ubicación real y operación del VPS: ver [`deploy.md`](deploy.md).

## 6. Esquema de base de datos

**Tablas (2026-10-02):** `licenses`, `sessions`, `reset_tokens`, `otp_codes`,
`auth_request_log`, `audit_log`, `payment_events`, `company_profiles`,
`analyses`, `action_items`, `ai_usage`, `ai_provider_usage`, `ledger_entries`,
`tax_reserves`, `tax_payments` (S24), `leak_dismissals`, `reminders_sent`, `share_links`,
`client_errors`, `api_keys`, `api_calls`, `api_jobs`, `idempotency_keys`,
`webhook_endpoints`, `webhook_deliveries`, `event_marks`, `billing_profiles`,
`customers`, `invoice_series`, `invoices`, `invoice_lines`, `invoice_events`,
`verifactu_records`, `verifactu_flow` y `web_events` (sesión 12: día, evento,
ruta y recuento; sin datos personales). De la S23, `event_log` (lo que ha pasado, 30 días) y `event_cursors` (hasta dónde ha leído cada clave). Las de agentes (S19) están más abajo. Las de la sesión 4 en adelante se crean
con `CREATE TABLE IF NOT EXISTS` al arrancar (`db/schema4.js` y módulos).

Variables de entorno: ver `backend/.env.example` (IA, Stripe, Resend, R2,
VERI*FACTU…).

Copias de seguridad (activo en prod desde la S14, 2026-10-15): cron 03:30 →
`scripts/backup-db.sh` (copia local verificada, 14 días) → `scripts/offsite-backup.js`
la sube comprimida y cifrada (AES-256-GCM, `BACKUP_ENCRYPTION_KEY`, guardada
también en el gestor de contraseñas del usuario) al bucket R2 `nokfi-backups` (jurisdicción UE;
token solo de ese bucket y solo desde la IP del VPS). Desde la S24 se guardan la de cada noche 30 días,
una por semana 3 meses y una por mes 12 meses; los documentos de los usuarios también se copian, y se borran de R2
la noche en que se borran en Nokfi. Al restaurar, las cuentas borradas después de la copia se vuelven a borrar
(`db/erased.js`). El informe diario avisa si la última subida tiene más de 26 h o si algo falló, y un Worker de
Cloudflare (`deploy/vigilante/`) avisa si Nokfi se cae o no llega la copia. Detalle: `docs/deploy.md` §10 y §11.

Detalle de las tablas originales:

SQLite (`better-sqlite3`), db relativa a `backend/` (`DB_PATH=./db/nokfi.db`).
Tablas:

### `licenses`
La licencia = la cuenta de pago. Columnas (a Fase 3):
`id`, `key` (UNIQUE), `email`, `plan` (`mini|pro|max`), `status`
(`active|suspended|revoked|expired`), `billing_model` (`subscription|legacy`),
`password_hash` (scrypt), `stripe_customer_id`, `stripe_subscription_id`,
`current_period_ends_at`, `cancel_at_period_end`, `trial_ends_at`,
`blocked_reason` (`payment_failed` = bloqueada por renovación rechazada, S15b),
`key_revealed_at` (/reveal una vez), `device_name` (etiqueta legible, no participa en auth),
`notes`, `created_at`. De la S24 (`db/billing.js`): `buyer` (`business`, `consumer` o vacío), `contract_at` (desde cuándo
cuentan los 14 días), `stripe_event_at` y `paid_event_at` (último aviso de Stripe aplicado: uno más viejo no lo pisa) y `trial_check`
(falta mirar si la tarjeta ya tuvo una prueba). Una referencia de pago, una sola cuenta (`idx_licenses_payment`).
Tabla `trial_fingerprints` (huellas de tarjeta que ya tuvieron trial, y de qué suscripción).

### `withdrawals` (S24)
Los desistimientos: referencia, qué contrato, nombre y email de quien desiste, qué hay que devolver de cada cobro, hasta cuándo y si
ya está devuelto. Al borrar la cuenta se queda la fila sin el nombre ni el email.

### `sessions`
Tokens de sesión Bearer. De la S24 (`db/security.js`): `scope` (`full`, o `resume` = la de una cuenta bloqueada por impago, que dura 2
horas y solo sirve para pagar) y `confirmed_at` (la última vez que se puso la contraseña en esa sesión).

### `auth_failures`, `two_factor` y `two_factor_codes` (S24, `db/security.js`)
Fallos seguidos de cada cuenta (cuántos y cuándo fue el último); la verificación en dos pasos (su clave **cifrada**, desde cuándo está activa y
el último código usado) y los códigos de recuperación (**solo su hash** y si se han usado). Se borran con la licencia; en «descargar mis datos»
sale solo si la tiene y desde cuándo. La clave con la que se cifra no está en la base de datos: ver [`deploy.md`](deploy.md) §1.

### `email_changes` (S24, `db/security.js`)
Cambios de email de la cuenta: el de antes, el nuevo, el **hash** de los dos enlaces (confirmar y parar) y si falta decírselo a Stripe. Se borran
a los 8 días y con la licencia; salen en «descargar mis datos».

### `email_sends` (S24, `db/emails.js`)
Cuántos emails ha mandado cada cuenta a otras personas cada día, y cuántos entre todas. Solo el número, ni a quién ni qué, y una semana.

### `payment_events`
Idempotencia de webhooks: claves (provider, event_id), flag `processed`
(1 = ya procesado; 0 = pendiente/sin licencia → Stripe reintenta).

### `analyses`
Historial de análisis (autocreada en boot): `license_id` (FK), `kind`, `title`,
`prompt_chars` (**no** el prompt — no se duplica datos financieros),
`result_html`, `created_at` (UTC `YYYY-MM-DD HH:MM:SS`). Scopada por licencia.

### `company_profiles`
Perfil de empresa del onboarding (1 fila/licencia, PK `license_id` UNIQUE, FK
CASCADE): `company_name`, `sector`, `size`, `main_expenses` (JSON), booleans de
onboarding.

### Agentes de IA (S19, `db/agents.js`)
`agent_profiles` (nombre, nivel por área y máximos por acción y al día de cada clave), `owner_rules`
(normas del dueño), `agent_approvals` (permisos, con la huella del contenido y
7 días de caducidad), `agent_actions` (comprobantes firmados), `agent_entries`
(apuntes añadidos por agentes), `party_ibans` (huella y 4 últimos del IBAN de un proveedor,
nunca entero) y `ledger_files`, `invoice_requests` y `quarter_sends` (S21: documentos guardados, facturas pedidas y trimestres enviados, `db/quarter.js`), `quotes`, `quote_counters` y `recurring_invoices` (S21: presupuestos y facturas que se repiten, `db/billing-plans.js`), `quote_deals`, `quote_deal_links` (solo la huella de cada enlace), `quote_deal_events`, `quote_deal_proposals` y `quote_deal_mails` (S22: presupuestos con enlace, `db/quote-deals.js`), `decisions` (S22: ¿Acerté?, `db/decisions.js`), `away_periods` y `away_decisions` (S22: modo vacaciones y lo que decidió la persona de confianza, `db/away.js`), `goals`, `goal_steps` y `goal_weeks` (S22: la meta, sus pasos y a cuánto iba cada semana, `db/goals.js`), `automations` y `automation_runs` (S21: automatizaciones y sus casos), `uploads` y `upload_links` (S23: archivos subidos y aún sin apunte, y sus enlaces de un solo uso, de los que solo se guarda la huella, `db/uploads.js`), `bank_movements` (movimientos del extracto que sube el dueño, `key_id` 0, o que pasa el agente, con la factura con la que casan). Son tablas nuevas: las
anteriores no cambian. Se borran con la licencia y salen en «descargar mis datos» (de las listas largas,
5.000 filas como mucho; del IBAN, los 4 últimos caracteres, no la huella). El secreto que firma los
comprobantes y hace la huella **no está en la base de datos**: ver [`deploy.md`](deploy.md) §1.

### OAuth del MCP (S20, `db/oauth.js`)
`oauth_clients` (clientes registrados por DCR; los de CIMD solo se cachean en memoria),
`oauth_requests` (peticiones de permiso pendientes, 10 min), `oauth_connections` (una por cada
«sí»: cuenta, cliente, dominio de vuelta, ámbitos y su fila de `api_keys`), `oauth_codes` (un uso,
10 min) y `oauth_tokens` (acceso 1 h y refresco 90 días; solo el hash). Columna nueva
`api_keys.oauth` (1 = conexión OAuth, sin clave visible). Migración idempotente al arrancar. Las
conexiones se borran con la licencia (CASCADE) y salen en «descargar mis datos» (sin tokens).

### `reset_tokens` / `audit_log`
Resets de contraseña por email (1/año, expiración 30 min) y registro de
auditoría (eventos, IP real). S24: el registro se borra a los 2 años, y a los 90 días los intentos con un email
que no tiene cuenta. Lo hace `db/retention.js` cada hora, con los informes de error (30 días), las llamadas a la API (90 días)
y los códigos caducados.

> **`CHECK(payment_provider IN ('stripe','paypal','coinbase','revolut', NULL))`**
> se conserva a propósito como documentación histórica — no es deuda a limpiar.

## 7. Auth y seguridad

Email + clave + contraseña (scrypt), sesiones Bearer. Auditoría OWASP Top 10 +
ASVS completada con **14 hallazgos corregidos**. `npm audit` del backend:
**0 vulnerabilidades**. Devsu tramo: ver [`deploy.md`](deploy.md) §"Seguridad".

Cabeceras de seguridad servidas por Nginx (HSTS, CSP con `frame-ancestors 'none'`,
X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy). En el edge,
Cloudflare aporta anti-DDoS + WAF (ver `deploy.md`).

**Auditoría de seguridad (2026-09) — endurecimientos aplicados:**
- **Tokens hasheados en reposo**: las sesiones y los reset-tokens se persisten en
  la BD SOLO como su **SHA-256** (64 hex minúsculas), nunca en texto plano. El
  token crudo (64 hex MAYÚSCULAS) viaja solo una vez en la respuesta y vive en
  memoria del cliente. Migración in-place de las filas preexistentes
  (`hashTokensAtRest`) — idempotente y NO destructiva: no revoca sesiones activas
  ni enlaces de reset pendientes.
- **scrypt endurecido a N=2^16** (~65536): el hash de la contraseña es el único
  secreto real (la clave es semi-pública, va en el email de bienvenida). Requiere
  `maxmem` a scryptSync (Node v24/OpenSSL 3 usa >64MB; 256MB de tope). Los hashes
  viejos (N=2^14) siguen verificando — `verifyPassword` lee N/r/p del propio hash.
- **Límites de peticiones** (`server.js`), cada 15 min en producción: con sesión, 600 por cuenta; sin ella o con una que no
  vale, 200 por IP. La API y el MCP van aparte: 120 por minuto y clave (S23; antes 30), y 3000 por IP. Hasta la S22 todo contaba junto y por IP:
  una oficina, o una persona con su agente en la misma red, podía quedarse un cuarto de hora sin app. S24: se cuentan antes de
  leer el cuerpo de la petición, y los cuerpos de hasta 9 MB solo se leen con una sesión, clave o conexión que exista.
- **Una petición no puede parar la app** (S24). Node atiende a todos en un solo hilo, así que:
  - Los PDF y los XML que llegan por la API, el MCP o n8n se abren en un proceso aparte (`services/documentReader.js`), con 10 segundos
    y 400 MB por documento, dos procesos como mucho y uno por cuenta. Si uno se atasca o se infla, se cierra ese proceso y ese documento da
    `unreadable_file`. No recibe ninguna variable de entorno.
  - Los textos se acotan antes de pasarlos por expresiones que tardan mucho más cuanto más largos son (`utils/email.js`).
  - Toda ruta asíncrona va dentro de `utils/safeRoute.js`: un error acaba en un 500 y no cierra el proceso. Si aun así se escapa una promesa
    rota, `utils/keepAlive.js` la apunta en `client_errors` (`path = 'unhandledRejection'`) y la app sigue.
- **Quién entra en una cuenta** (S24):
  - Solo `services/signIn.js` abre sesiones, y con la verificación en dos pasos activada se niega si no se ha comprobado el código en esa misma
    petición. Una prueba falla si otra ruta las abre por su cuenta.
  - **Verificación en dos pasos** (`services/twoFactor.js`): RFC 6238 con el `crypto` de Node. El QR se dibuja en el servidor: la clave no pasa
    por ningún otro servicio. Cada código vale una sola vez, también con dos peticiones a la vez. No hay un paso intermedio que robar: falta el
    código, no se hace nada, y la web repite la petición entera con él.
  - **Fallos seguidos**, por cuenta y no solo por IP: al quinto se espera 30 segundos, y el doble con cada uno más, hasta 15 minutos (una hora con
    el código). Es espera y no bloqueo: quien sepa un correo y su clave no puede dejar fuera al dueño, que puede
    recuperar la cuenta por correo y entrar sin esperar.
  - Con una sesión abierta que no es suya, alguien no puede llevarse los datos ni crear una clave de API: piden la contraseña si hace más de 10
    minutos que se puso. La clave de licencia ya no viaja al entrar: solo se ve con la contraseña.
  - La sesión que se da a una cuenta bloqueada para que pague no sirve para nada más.
  - Al dueño le llega un email con cada cambio, sin enlaces ni botones, que es justo lo que imitan los que roban cuentas. La excepción es el
    cambio de email: al de antes le llega un botón para pararlo. Al pararlo vuelve el suyo, se cierran las sesiones y pone otra contraseña.
  - También cuando una clave de API pone un webhook a una dirección nueva: seguiría mandando datos fuera aunque se revocara la clave. Por eso
    se apunta quién lo puso (`webhook_endpoints.key_id`) y, al revocarla, se pueden apagar a la vez.
  - Los límites por IP cuentan juntas las IPv6 de un mismo bloque /64: una sola conexión tiene trillones.
- **Tope de emails por cuenta (S24, `services/emailQuota.js`)**: el proveedor admite un número de emails al día para todo Nokfi. Cada cuenta puede
  mandar a otras personas 30 por hora y la mitad de ese número al día, y al 80 % entre todas se para lo que va a otras personas: así una
  cuenta no deja sin emails a las demás y siempre se puede recuperar la contraseña. Ver [`deploy.md`](deploy.md) §5.
- **Rate-limiter dedicado a `create-checkout`** (6/min por IP, compartido con `resume-checkout`; S18d, antes 10): defensa en
  profundidad sobre el limiter general, evita abusar creando Checkout Sessions de
  Stripe (coste/ruido) en un endpoint pre-pago sin `requireLicense`.

Detalle de cada endpoint y sus códigos de error: ver [`api.md`](api.md).

## 8. Endpoints agrupados

| Área | Ruta | Auth |
|------|------|------|
| Auth | `/api/auth/{activate,login,verify,logout,reveal-key,change-password,request-password-reset,confirm-password-reset}` | según ruta |
| IA | `POST /api/ai/analyze`, `/api/actions`, `POST /api/chat` (`/api/proxy/ai` responde 410) | Bearer |
| Finanzas | `/api/ledger`, `/api/finance/*`, `/api/dashboard`, `/api/invoicing/*`, `/api/bank/*`, `/api/quarter/*`, `/api/automations/*`, `/api/decisions/*`, `/api/goals/*` | Bearer |
| Cuenta | `/api/keys`, `/api/me`, `/api/security/*` (S24), `/api/share`, `/api/dev/*` | Bearer |
| Público | `/api/shared/:token` (y `/package`), `/api/client-errors`, `/api/events`, `/api/geo` | sin auth (con límite) |
| API v1 / MCP | `/api/v1/*`, `/api/mcp` | clave `nk_live_` / `nk_test_` (sin clave: `openapi.json`, `agent/public-key`, `agent/verify-receipt` y, con su enlace, `files/upload/:token` y `files/download/:token`); en `/api/mcp`, también token OAuth (S20) |
| OAuth (S20) | `/.well-known/oauth-*`, `/oauth/{authorize,token,register,revoke}` · `/api/oauth/*` | público (con límite) · Bearer |
| Historial | `/api/analyses`, `/api/analyses/:id` | Bearer (scoped por licencia) |
| Perfil | `GET/PUT /api/profile` | Bearer (scoped por licencia) |
| Pagos | `GET /api/payments/plans`, `POST .../stripe/create-checkout`, `POST .../create-portal-session`, `GET/POST .../stripe/change-plan[/preview]`, `POST .../stripe/cancel`, `POST .../stripe/resume-checkout`, `GET .../stripe/reveal` | según ruta |
| Desistir (S24) | `GET/POST /api/withdrawal` · `GET .../info`, `POST .../request` | Bearer · público (con límite) |
| Webhooks | `POST /api/webhooks/stripe` | firma HMAC (solo Stripe) |
| Admin | `/api/admin/*` | `ADMIN_SECRET` |

## 9. UI / Dashboard

App PWA React. Áreas: Login / Activate / Reveal / ResetPassword (fuera de sesión);
Dashboard bajo `/app/*` (ProtectedRoute, solo licencia activa/trial) con:
Home, Cuestionario, ExcelHub (6 subapartados), Historial, Informes, Calculadoras,
Configuración (en su pestaña **Seguridad**, S24: sesión, verificación en dos pasos, contraseña, claves y apps con acceso y clave de licencia).
En Desarrolladores, la pestaña **Agentes** (`/app/dev/agentes`, S19):
permisos pendientes, nivel de cada agente, normas, apuntes que se pueden deshacer, IBAN
conocidos e historial, y la sección **Conexiones** (S20: apps conectadas por OAuth, con «Desconectar»).
Fuera de sesión, `/conectar` (S20) es la pantalla de permiso de «Conectar con un clic» (OAuth del MCP).
`/app/permiso?id=…` (S23) es la del permiso que pide una IA, abierta desde el chat: también con la sesión del dueño.
`/app/desistir` (S24) es la de desistir del contrato: también funciona sin sesión, con el formulario. `/app/correo#<token>` (S24), la de confirmar
o parar el cambio de email de la cuenta.
Como se abren en una pestaña nueva, las tres piden la sesión a las demás pestañas de
Nokfi abiertas (BroadcastChannel, mismo origen; solo contestan a esas tres páginas); si no hay ninguna, piden entrar.
Sidebar + onboarding modal + welcome-card. i18n ES/EN, tema
claro/oscuro.

## 10. Formato del informe de IA

Desde la sesión 4 el backend arma el prompt y pide a la IA un **JSON
estructurado** (resumen, puntuación de salud, hallazgos con cifras, plan de
acción marcable en `action_items`) que el frontend pinta con sus componentes y
exporta a PDF, Excel, Word y PowerPoint. Los informes antiguos en HTML se siguen
mostrando con `sanitizeAiHtml`.

## 11. Idiomas

ES/EN (namespace de i18n `landing.*`, `auth.*`, etc.). Selector en la top bar.

## 12. Landing (9 secciones → implementadas)

Hero, Info empresa / qué es Nokfi, Planes y precios (desde `/api/payments/plans`),
CTA final, footer. `pages/Landing.jsx` en ruta `/` (era redirección a `/login`);
`components/PlanCards.jsx` + `hooks/usePlans.js` reutilizados por Landing y
Pricing. Gating intacto: la app sigue en `/app/*`.

## 13. Onboarding

Modal al primer login: nombre de empresa, sector, tamaño, gastos principales.
Persistido en `company_profiles` vía `GET/PUT /api/profile` (merge parcial,
debounced acumulando partials). `welcomeCardDismissed` controla la welcome-card.

## 14. Política de licencias (6 escenarios)

Para una suscripción Stripe (Fase 3), los estados se ligan al ciclo de vida de la
sub:

1. **Trial (mini)**: `status='active'` + `trial_ends_at` futuro. Al día 14 Stripe
   cobra; si falla, igual que el punto 3.
2. **Cobro recurrente OK**: `invoice.paid` renueva (limpia `trial_ends_at` si
   `amount_paid>0`).
3. **Cobro fallido (S15b)**: `invoice.payment_failed` → `status='suspended'` +
   `blocked_reason='payment_failed'`, la suscripción se cancela ya en Stripe (→
   `expired`) y la cuenta queda bloqueada hasta pagar un plan nuevo
   (`resume-checkout`, misma licencia).
4. **Cancelación (Ajustes o Portal)**: `cancel_at_period_end=true` → sigue activo hasta el
   fin del periodo; al expirar `customer.subscription.deleted` → `expired` y
   sesiones cerradas.
5. **Desistimiento o devolución entera (S24)**: → `expired` en el momento, suscripción parada y sesiones cerradas.
6. **Revocada (a mano o por un contracargo)**: `revoked`, sesiones cerradas y, desde la S24, suscripción parada: a quien no
   puede entrar no se le cobra. Si aun así entra un cobro, sale en el informe diario para devolverlo.

> **`trialing` no es un `status` aparte**: una licencia en trial sigue siendo
> `status='active'` con `trial_ends_at` futuro. Las métricas lo distinguen por
> campos, no por estado.

## 15. Métricas de negocio

`/api/admin/stats?period=30` devuelve `billing: { subscription, legacy, trialing,
paying_subscribers, mrr_eur }`.

**Discriminador de MRR**: `billing_model='subscription' AND status='active' AND
trial_ends_at IS NULL` — el trial queda EXCLUIDO del MRR (se cuenta al primer
cobro real).

## 16. Proveedores de pago — historial de retiradas

- **Stripe**: única pasarela actual.
- **PayPal / Coinbase Commerce / Revolut**: retirados (`bbf10cb`) → sus endpoints
  devuelven 404. El CHECK de la columna se conserva como documentación histórica.
- **Pago único lifetime (€150)** → sustituido por suscripción mensual (Fase 3,
  `2bb4b40`).

## 17. Frontend — estructura

Ver el árbol en §5. Fuentes puntuales:
- `middleware/api.js`: único cliente HTTP (base URL + header Authorization).
- `middleware/sanitize.js`: `sanitizeAiHtml` (HTML de IA) + `sanitizeFreeText`.
- `pages/dev/DevAgents.jsx` y `utils/agentSummary.js`: pestaña Agentes y sus textos (S19).
- `pages/Conectar.jsx` y `components/dev/OAuthConnections.jsx`: pantalla de permiso de OAuth y sección
  «Conexiones» de Agentes (S20; `oauthApi` en `middleware/api.js`, textos en `connect.*`).
- `hooks/useCompanyProfile.js`: puente con `/api/profile`.

> Nota: las viejas "limitaciones conocidas" del frontend (perfil en `localStorage`,
> "sin historial" de análisis) quedaron **obsoletas** — ambas ya tienen endpoint
> real en el backend (`/api/profile`, `/api/analyses`). No reintroducirlas.

## 18. Submódulos Excel (6 subapartados)

Stock / Almacén, Ventas, Servicios, Entrada de productos, Caja, Profit total.
Cada uno: extracción (XLS/CSV/PDF en el cliente), análisis IA, gráficas, export
PDF/Excel. PDFs con sistema de 4 capas para extracción robusta. Estructura de
zonas 4 para identificar secciones de la hoja.

## 19. Identidad visual

- **Tipografía**: Plus Jakarta Sans.
- **Paleta**: definida en variables CSS de `frontend/src/index.css`.
- **Regla de contraste (clave)**: todo componente nuevo usa variables CSS
  (`var(--text-primary)`, `var(--surface-1)`, …), **nunca** colores hex fijos.
  Probar visualmente cada pantalla en ambos temas (oscuro y claro).
- Logo: `frontend/public/icons/`.

## 20. Estado y deudas (al 2026-08-16)

**Todo lo CRÍTICO está resuelto y verificado en producción:**

- ✅ **Producción HTTPS viva** — Nginx + Let's Encrypt (cert hasta 2026-11-01,
  autorenueva via `certbot.timer`), `https://nokfi.app/`.
- ✅ **Cloudflare (edge) Full strict EN PROD** — anti-DDoS/WAF/cache/canonical
  www→nokfi; real-IP chain verificado; Stripe webhook pasa; renewal HTTP-01 pasa.
  Detalle en `deploy.md`.
- ✅ **Cobros reales Stripe LIVE** — pago real verificado de punta a punta
  (licencia id=2, trial 14d → 0€ hoy, correo recibido, Portal abierto). Webhook
  LIVE con los eventos de `deploy.md` §4, entrega OK a través de CF.
- ✅ **Deuda I** (validar plan antes de llamar a Stripe) — `400 invalid_plan`.
- ✅ **Deuda K** (1er `invoice.paid` del trial huérfano ya no queda `processed:false`).
- ✅ **Deuda B** (billing 3 Products con `price_id` + Portal proration=None).
- ✅ **Deuda H** (cuota IA ATOMICA anti-TOCTOU, 2026-08-17) — detalle en `deploy.md`.
- ✅ **Mailer Resend** — dominio `nokfi.app` verificado, `noreply@nokfi.app`
  funcionando (probe real `sent:true`).
- ✅ **Historial de análisis** (`/api/analyses`), **perfil de empresa**
  (`/api/profile`), e2e **107/107 PASS**.
- ✅ **Auditoría de seguridad (2026-09)** — 3 endurecimientos aplicados y
  verificados (107/107 PASS): tokens hasheados en reposo (sesión + reset),
  scrypt a N=2^16, y rate-limiter dedicado a `create-checkout`. Detalle en §7.
- ✅ **Correo de `info@`, `soporte@` y `admin@nokfi.app`**: se reenvía con Cloudflare Email
  Routing (comprobado el 2026-12-26; `deploy.md` §0). Deuda H (cuota IA TOCTOU bajo concurrencia) documentada en `deploy.md` §Deudas.

---

## 21. Últimos cambios realizados (handoff 2026-09-14)

**Trabajo en curso**: auditoría de seguridad del backend. Estado: **COMPLETADO y
verificado (107/107 e2e PASS)**. Todo lo de abajo está aplicado en el working tree
y validado con el suite completo; falta commit/deploy (decisión del usuario).

**Cambios (3 archivos backend):**

1. **`backend/db/database.js` — tokens hasheados en reposo (sesión + reset).**
   - `hashToken()`: SHA-256 del token → 64 hex minúsculas.
   - `createSession`, `createResetToken`: persisten `hashToken(token)`, devuelven
     el token crudo una sola vez.
   - `getSession`, `deleteSession`, `consumeResetToken`: hashean el token entrante
     antes del lookup (los clientes siguen enviando el token crudo).
   - Migración `hashTokensAtRest()` (idempotente, NO destructiva): hashea in-place
     las filas planas preexistentes. Discriminador plano vs hasheado: 64 hex
     MAYÚSCULAS = plano; minúsculas = ya hasheado (`GLOB '*[A-Z]*'`).
2. **`backend/utils/password.js` — scrypt endurecido a N=2^16 (65536).**
   - `SCRYPT_N = 16384 → 65536`. `hashPassword` y `verifyPassword` pasan
     `maxmem` a `scryptSync`.
   - ⚠️ **Gotcha de Node v24/OpenSSL 3**: `128*r*N` (64MB) NO basta → "memory
     limit exceeded". Usar 256MB de tope (`Math.max(256MB, 128*r*N)` en verify).
   - Hashes viejos siguen verificando (leen N/r/p del propio hash).
3. **`backend/routes/payments.js` — rate-limiter dedicado a `create-checkout`.**
   - `checkoutLimiter`: 6 req/min por IP (S18d; antes 10), aplicado al POST de `create-checkout` y de `resume-checkout`
     (endpoint pre-pago sin `requireLicense`, abusable para crear Checkout
     Sessions de Stripe). Mensaje `rate_limited` en español, consistente con la API.

**Nota de entorno (no es cambio de código)**: hubo que `npm rebuild better-sqlite3`
en `backend/` porque el `better_sqlite3.node` estaba compilado para Node 22 (ABI
127) y el Node activo ahora es v24 (ABI 137) → la carga fallaba con
`ERR_DLOPEN_FAILED`. Tras el rebuild carga OK. Esto es un artefacto local de la
máquina de dev, no un cambio que haya que deployar.

**Cómo validar en la próxima sesión:**
```bash
cd backend && node test/e2e.test.js   # esperado: 107 OK / 0 FAIL
```

**Pendiente (decisión del usuario, no bloqueante):**
- Commit + push de los 3 archivos (+ este doc).
- Deploy al VPS (flujo estándar de `deploy.md` §8): `git pull` + `pm2 restart`.
  ⚠️ En producción, al reiniciar el backend correrá `hashTokensAtRest()` la
  primera vez → hasheará las sesiones/reset-tokens planos existentes (no revoca
  nada). El scrypt N=2^16 es ~0.3-0.6s por hash, aceptable en auth de bajo volumen.
## 22. Handoff 2026-09-19 — auditoría before-deploy (60 puntos)

**Trabajo en curso**: auditoría pre-deploy de 60 puntos (20 seguridad / 20
performance-APIs-robustez / 20 SEO-páginas). Estado: **COMPLETADO y verificado**
(backend e2e 107/107 PASS, `npm run build` frontend OK). Falta commit/deploy
(decisión del usuario). El informe completo punto a punto se entregó en la sesión;
aquí queda el resumen operativo.

**Cambios aplicados:**

1. **`backend/utils/http.js` (nuevo) — `fetchWithTimeout(url, opts, ms)`.**
   Wrapper de `fetch` con `AbortSignal.timeout`. Sin él, una llamada colgada a
   Gemini/Stripe/Resend podía retener el socket de Express y (en el caso de
   Gemini) un slot de cuota IA indefinidamente.
   - `routes/proxy.js`: Gemini → 60s (default; el timeout libera el slot de
     cuota reservado al abortar).
   - `routes/payments.js`: `checkout/sessions` y `billing_portal/sessions` → 30s.
   - `routes/webhooks.js`: `fetchStripeSubscription` → 30s.
   - `utils/mailer.js`: Resend → 15s.
2. **`backend/scripts/backup-db.sh` (nuevo, +x)** — backup consistente en caliente
   con `sqlite3 "$DB" ".backup ..."`, verificación `PRAGMA integrity_check`
   (borra la copia si falla), retención 14 días. Listo para cron:
   `30 3 * * * /home/deploy/nokfi/backend/scripts/backup-db.sh >> /home/deploy/nokfi/backend/db/backups/backup.log 2>&1`
3. **`.gitignore`** — ignorados `backend/db/*.db`, `*.db-wal/-shm/-journal` y
   `backend/db/backups/` (antes ni tracked ni ignorados → riesgo de commitear
   datos reales).
4. **`backend`: `npm audit fix`** → 0 vulnerabilidades (morgan ≥1.12, qs vía
   body-parser/express).
5. **SEO/páginas públicas (frontend):**
   - `src/hooks/usePageMeta.js` (nuevo): `document.title` + meta description por
     página. Aplicado en Landing, Pricing, Login, ResetPassword, Reveal.
   - `src/pages/NotFound.jsx` (nuevo): 404 real en vez de redirect a `/login`
     (soft-404). Ruta `*` en `App.jsx`.
   - `src/pages/Privacidad.jsx` (nuevo) + ruta `/privacidad`: política de
     privacidad con contenido **solo real** (datos que sí se guardan, parseo
     local de archivos, terceros Stripe/Gemini/Resend/Cloudflare, RGPD).
   - `Landing.jsx`: sección FAQ (5 Q&A reales, i18n) + enlace a privacidad en
     footer.
   - `index.html`: canonical + OG/Twitter card (hoy `og-image-square.png` 512×512, el
     logo del favicon; `og-image.png` quedó como copia de la cuadrada, S15b).
   - `public/robots.txt`: permite `/`, `/pricing`, `/privacidad`; disallow
     `/app`, `/login`, `/reset-password`, `/reveal`, `/api/`.
   - i18n `es.js`/`en.js`: claves `meta.*`, `landing.faq*`, `privacy.*`,
     `notFound.*`.

**Regla respetada**: nada inventado (sin métricas, testimonios, equipo, fotos,
tiempos de respuesta ni datos de contacto que no existan).

**Cómo validar:**
```bash
cd backend && node test/e2e.test.js   # 107 OK / 0 FAIL
cd frontend && npm run build          # build OK; dist incluye robots.txt y og-image-square.png
```

**Pendiente tras este handoff (no bloqueante):**
- Commit + push (usuario) → VPS: `git pull --ff-only`, `pm2 restart nokfi-backend --update-env`,
  rebuild frontend, y opcional `npm audit fix` en el backend del VPS.
- Activar el cron de backup en el VPS (línea de arriba).
- Upgrades de majors del frontend (breaking, NO aplicados a propósito):
  react-router-dom 6→7.18, vite 5→8 + vite-plugin-pwa. Hechos en la S24: jspdf 4,
  jspdf-autotable 5, DOMPurify 3.5 y xlsx 0.20.3 (`frontend/README.md`).
  Quedan los 2 avisos de `react-router`/`react-router-dom` 6 (se arreglan en la 7): no
  alcanzan a Nokfi, porque las direcciones a las que salta salen de listas cerradas.
- ~~Forwarding `info@nokfi.app`~~ → ✅ hecho con Cloudflare Email Routing.
- Monitor externo (UptimeRobot free) sobre `/health` — requiere cuenta del usuario.
- Redirect `www → apex` 301 en Nginx (anotado en `deploy/nginx-nokfi.conf`).

## 23. Handoff 2026-09-21 — Recuperación de acceso con OTP

**Trabajo en curso**: flujo de recuperación para usuarios que olvidan la clave
de licencia (y/o la contraseña). Estado: **COMPLETADO y verificado (120/120 e2e
PASS, build frontend OK)**. Falta commit/deploy (decisión del usuario).

**Motivación**: el reset de contraseña clásico exige la clave de licencia;
quien la olvida queda bloqueado sin vía de recuperación.

**Diseño** (aprobado por el usuario, decisiones 1-4):
- Un solo punto de entrada: `/recuperar` pide solo el **email**.
- Backend envía **OTP de 6 dígitos** (10 min, máx. 5 intentos, máx. 3
  solicitudes/hora por email, hasheado SHA-256 en reposo, un solo OTP vivo por
  email). Respuesta siempre genérica (anti-enumeración).
- Tras verificar: pantalla muestra **todas las claves activas del email** +
  botón "reenviar por email" + cambio de contraseña **opcional** en el mismo
  viaje (el OTP ya demuestra posesión del buzón). El email NUNCA lleva la clave.
- El flujo clásico (`/reset-password`, email+clave+enlace) queda **intacto**.

**Multi-licencia** (decisión 2026-09-21, opción 2 del usuario): un email puede
tener varias licencias activas. El `recovery_token` se ancla a la primera (FK
obligatoria en `reset_tokens`), pero `confirm-recovery` recibe `license_key` y
aplica la nueva contraseña SOLO a esa licencia (validando que pertenece al
email verificado). Si hay varias, la UI muestra un selector de clave.

**Cambios:**

1. **`backend/db/database.js`** (aditivo):
   - Tabla `otp_codes` (email, code_hash, attempts, used, expires_at) + índice.
   - Migración `runRecoveryPurposeMigration`: amplía el CHECK de
     `reset_tokens.purpose` con `'recovery'` (patrón RENAME/copy ya usado;
     copia TODAS las filas). En DBs frescas el CREATE ya lo incluye.
   - Helpers: `createOtp`, `verifyOtp` (reasons: no_code/burned/mismatch),
     `countRecentOtps`, `getActiveLicensesByEmail`, `peekResetToken`
     (validar sin consumir — para el reenvío de claves).
2. **`backend/utils/mailer.js`**: `sendRecoveryOtpEmail` (solo el código) y
   `sendRecoveredKeysEmail` (solo a petición tras verificar).
3. **`backend/routes/auth.js`**: 4 endpoints nuevos (`request-recovery`,
   `verify-recovery-otp`, `resend-recovered-keys`, `confirm-recovery`), todos
   bajo el `authLimiter` existente. Ningún endpoint existente tocado.
4. **`backend/test/e2e.test.js`**: 13 tests nuevos (anti-enumeración, intentos,
   quemado, hash en reposo, flujo completo, token de un solo uso, límite 3/hora,
   aislamiento por licencia y license_key ajena → 400).
   **107 → 123 tests, todos PASS.**
5. **Frontend**:
   - `src/pages/Recuperar.jsx` (nueva): 3 pasos (email → código → claves +
     cambio opcional de contraseña), estilo Shell de Login/Reveal.
   - `src/middleware/api.js`: 4 métodos nuevos en `authApi`.
   - `src/App.jsx`: ruta `/recuperar`. `Login.jsx`: enlace "¿Olvidaste tu clave
     o contraseña?". i18n `recovery.*` + `meta.recoveryTitle` + `login.forgotKey`
     en es/en. `robots.txt`: Disallow `/recuperar`.

**Cómo validar:**
```bash
cd backend && node test/e2e.test.js   # 123 OK / 0 FAIL
cd frontend && npm run build          # OK
```

**Nota de deploy**: al arrancar en el VPS, `runRecoveryPurposeMigration`
reconstruirá `reset_tokens` (copia íntegra de filas, no destructivo). Los
emails de OTP salen por Resend con el dominio ya verificado — sin config nueva.

---

## 24. Sesión 12 — SEO (2026-10-02)

- **Páginas públicas** en `frontend/src/seo/routes.js` (lista única): castellano
  en la raíz e inglés bajo `/en/…`, enlazadas con `hreflang`. fr/it/de/pl siguen
  en la app sin URL propia. En estas páginas manda el idioma de la URL
  (`effectiveLang`); en la landing y precios, si el visitante usa fr/it/de/pl,
  se le muestra su idioma.
- **Prerender**: `npm run build` = `vite build` + `vite build --ssr
  src/entry-server.jsx` + `scripts/prerender.mjs`, que renderiza cada ruta con
  React en Node y escribe `dist/<ruta>/index.html` con title, description,
  canonical, hreflang, Open Graph y JSON-LD, más `dist/sitemap.xml`. El navegador
  hidrata ese HTML (`main.jsx`). Nginx: `try_files $uri $uri/index.html =404`; lo
  que no existe da 404 con `dist/404.html` (S17) y solo `/`, `/app`, el acceso,
  `/conectar`, `/compartido/` y `/verificar` (S20) van a la SPA (ver `docs/deploy.md`).
- **Contenido** en `src/seo/content/{es,en}.js` (herramientas, guías, FAQ).
  Cifras de cotización de 2027 (RDL 46/2026 y Noticias RED 17/2026) en `utils/spainRates.js`:
  revisar cada año; la base máxima (5.341,20 €) es la del proyecto de orden hasta que salga
  en el BOE. `npm run check:seo` comprueba que los textos dicen esas cifras, avisa si la tabla
  es de un año pasado y compara las dos copias del calendario fiscal.
- **Año del calendario público**: es el del build (`__BUILD_YEAR__`), no el del reloj del visitante;
  se publican ese año y el siguiente, y los anteriores (desde 2026) llevan al del año en curso.
  Cada enero hace falta un build nuevo; mientras tanto todo sigue abierto, con el año anterior.
- **Medición**: Cloudflare Web Analytics (visitas, sin cookies; se activa en el
  panel de Cloudflare) y `POST /api/events` (clics en «Probar gratis», pagos
  empezados y usos de herramientas) en el informe diario.
- **Rendimiento**: React aparte de las librerías pesadas y fuente alojada en
  Nokfi; Lighthouse móvil: SEO, accesibilidad y buenas prácticas 100.
- **Asistentes de IA (2026-11-12)**: `src/seo/about.js` es la descripción única
  de Nokfi (frase y funciones, es/en); va en `Organization.description` y en
  `/llms.txt`, que el prerender escribe en `dist/` con esa descripción, los
  planes del catálogo y los enlaces a todas las páginas públicas. La guía
  «Programa de facturación para autónomos» compara Nokfi con Holded, Quipu y la
  hoja de cálculo: los datos ajenos son solo los publicados en sus webs en la
  fecha que indica la página (revisarlos al menos una vez al año) y los precios
  de Nokfi salen del catálogo (`{mini}`, `{pro}`, `{max}`). `npm run indexnow`
  avisa a Bing por IndexNow tras cada despliegue (clave pública en
  `public/<clave>.txt`).

## 25. Sesión 20 — arreglos fiscales (2026-12)

- **N2 a empresa de la UE**: una factura «No sujeta por reglas de localización» a un
  cliente con NIF de otro país de la UE (no ES ni XI) lleva en el PDF «Inversión del
  sujeto pasivo» en su idioma (art. 6.1.m del Reglamento de facturación). El XML
  (UBL/CII) se queda con la categoría `O`.
- **Gastos metidos tarde (art. 99 LIVA)**: columna `ledger_entries.vat_period`
  (`'2026-Q2'`; `NULL` = el trimestre de la fecha). Si el plazo del 303 del trimestre
  de un gasto ya acabó, el formulario del libro avisa y propone (casilla marcada en los
  gastos nuevos) desgravar el IVA en el trimestre actual; al importar facturas, una
  casilla para todos los gastos de trimestres cerrados. El 303 cuenta ese IVA en el
  trimestre elegido; el 130 no cambia. La lista del libro y la página compartida
  marcan «IVA en 2T». La API devuelve `late_vat` en `POST /api/ledger` y en
  `add_ledger_entries` (ver `docs/api.md` §8). El plazo del 303 está en
  `quarterlyDueDate` de las dos copias de `fiscalCalendar.js` (comprobadas con
  `npm run check:seo`, junto con `lateVatPeriod`). En la pantalla del libro, «IVA a pagar»
  cuenta cada gasto en su trimestre del IVA (con `vat_moved_in` de `GET /api/ledger`), y las
  exportaciones del libro y de la página compartida llevan la columna «Trimestre del IVA».
  MCP 1.4.1 por el campo nuevo de `add_ledger_entries`.
- **Zona horaria del libro**: el «hoy» de `db/finance.js` (fecha de cobro por defecto) es el de
  España (`todayMadrid`), como la fecha de emisión de las facturas. Con UTC, entre las 00:00 y la
  01:00 (02:00 en verano) marcar como cobrada una factura emitida ese día daba 400 `paid_at`.
- **Tarifa plana**: la calculadora de cuota de autónomos muestra 89,60 €/mes (80 € +
  MEI 1 % en 2027); `AUTONOMO_FLAT_BASE` y `AUTONOMO_FLAT_MEI` en `utils/spainRates.js`.
