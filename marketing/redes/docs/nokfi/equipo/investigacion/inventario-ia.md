# Inventario: qué hace de verdad la IA de Nokfi (ronda 5, 2026-12-06)

Comprobado leyendo el código y los docs el 2026-12-06 (sin abrir ningún `.env`). Solo se apunta lo que existe, con el
archivo donde se ha visto. Lo que es de la API/MCP para agentes ya está contado en A1-A10, V1 y V2: aquí va sobre todo
lo que usa la persona en la web.

## Principio que lo atraviesa todo: «la IA lee e interpreta; Nokfi calcula»

- Las cifras del libro (impuestos 303/130, cobros, caja, fugas, plazos) salen de cálculos deterministas y se le pasan
  a la IA ya formateadas para que las **copie**, no para que las calcule: `backend/services/ai/financeContext.js`
  (comentario de cabecera: «la IA no calcula nada, solo copia las cifras»).
- En los Excel, Nokfi calcula sobre **todas** las filas (hasta 5.000) totales, agrupaciones, evolución mensual y
  margen; la IA solo ve una **muestra de 80 filas** y está obligada a copiar las «CIFRAS EXACTAS»:
  `backend/utils/tableStats.js` (cabecera: «los modelos abiertos… interpretan bien pero suman y dividen mal») y
  `backend/services/ai/prompts.js` (`MAX_ROWS_PER_FILE = 80`, `MAX_STATS_ROWS = 5000`, `FIGURE_RULES`: «No sumes, no
  multipliques ni calcules porcentajes nuevos tú»).
- La nota de salud del diagnóstico la calcula Nokfi con reglas fijas, no la IA: `backend/utils/healthScore.js`
  (`computeHealth`) y `prompts.js` («Nota de salud calculada por Nokfi con reglas fijas»).
- El resumen mensual por correo no usa IA: `backend/services/monthlySummary.js` («la IA no interviene»).

## Funciones de IA para el usuario de la web

| # | Función | Qué hace | Coste | Dónde |
|---|---|---|---|---|
| 1 | **Lectura de facturas** (libro) | Fotos JPG/PNG/WebP o PDF, sueltos o una carpeta, hasta 60 por lectura en lotes de 5. Extrae emisor, NIF, cliente, número, fechas, concepto, categoría, base, IVA, retención y total. El archivo **no se guarda**: solo los datos que el usuario revisa y confirma, con vista previa del documento | 1 crédito por lectura | `frontend/src/components/finance/InvoiceImport.jsx`; `backend/services/ai/analyze.js` (tarea `invoices`); `prompts.js` (`INVOICE_SCHEMA`, `buildInvoices`: «Si un dato no aparece… NO lo inventes») |
| 1b | **Comprobación de lo leído** (sin IA) | Marca **solo los campos dudosos**: base + IVA − retención ≠ total, cuota que no cuadra con el tipo, tipo de IVA raro, NIF con dígito de control mal o ausente, sin nombre, fecha inválida o futura, vencimiento antes de la fecha, sin número. Badge «Todo cuadra» o «N campos por revisar». Avisa de **duplicadas** ya en el libro | — | `frontend/src/utils/invoiceDoubts.js`; `backend/services/invoiceChecks.js`; textos en `frontend/src/i18n/es.js` (`finance.import.doubts`, `dupesFound`, `allGood`) |
| 1c | **Facturas electrónicas sin IA** | XML Facturae/UBL/CII y PDF Factur-X/ZUGFeRD se leen «al instante, de forma exacta y sin gastar créditos» | gratis | `InvoiceImport.jsx` (`XML_EXT`, `parseEInvoiceXml`, `parseEmbeddedPdfInvoice`); `es.js` `finance.import.xmlFree` |
| 2 | **Asistente (chat)** | Responde sobre las finanzas del negocio con las **cifras reales del libro** (impuestos del trimestre, quién debe y desde cuándo, caja a 30/90 días, próximo plazo) y termina con la **ruta de la pantalla** que lo resuelve. Puede preguntar sobre un informe concreto («Preguntar al asistente»). Responde en el idioma de la pregunta. Instrucción: «No inventes cifras: si no tienes el dato, dilo». Si el libro está vacío se le dice que no invente ninguna | **no gasta créditos**; 10 mensajes/min | `backend/routes/chat.js`; `backend/services/ai/chat.js` (`chatSystemPrompt`); `financeContext.js` |
| 2b | **Sugerencias del chat según tus datos** | Preguntas propuestas que cambian con el libro: «¿Cómo le reclamo a {cliente} los {importe} que me debe?», «¿Cuánto tengo que apartar para Hacienda este trimestre?», «¿Qué tengo que presentar antes del {fecha}?», «¿Por qué baja mi caja el {fecha}…?», «Me sale el IVA a compensar…» | — | `frontend/src/context/ChatContext.jsx` (líneas ~110-125); `es.js` `chat.sug*` |
| 3 | **Email de reclamación de una factura** | Redacta el correo para un cliente que no paga, en 3 tonos: **Amable, Firme, Formal** (el formal: «de no recibir el pago en 7 días, se valorarán otras medidas», sin amenazas ni lenguaje legal inventado). Sabe si es el primer aviso. Listo para copiar o abrir en el correo | no gasta créditos | `backend/routes/finance.js` (`/collection-email`, `TONES`); `frontend/src/pages/finance/Receivables.jsx` |
| 3b | Recordatorios automáticos (sin IA) | Con el email del cliente, a los 7, 30 y 60 días del vencimiento (amable → firme → formal), plantillas fijas | — | `backend/services/collections.js` |
| 4 | **Diagnóstico (cuestionario)** | 30 preguntas Sí/No en 5 bloques → nota de salud por reglas fijas + informe de IA con las cifras del libro. El prompt **prohíbe frases genéricas** («puede llevar a…», «es fundamental…», «problemas de liquidez» sin cifra): debe citar cliente, importe o plazo. Plan de acción de 30 días **marcable** | 1 crédito | `frontend/src/pages/Cuestionario.jsx`; `prompts.js` (`buildQuestionnaire`, líneas ~277-300); `backend/db/actions.js`, `GET/PATCH /api/actions` en `backend/routes/ai.js` |
| 5 | **Análisis de Excel/PDF** | 6 apartados (stock, ventas, servicios, entrada de productos, caja, profit total): informe con resumen, cifras clave, prioridades con gravedad, plan de acción y glosario; gráficas; exporta a PDF, Excel, Word, PowerPoint | 1 crédito | `prompts.js` (`EXCEL_MODULES`, `buildExcel`); `docs/proyecto.md` §10 y §18 |
| 5b | **Comparar dos periodos** | Periodo A frente a B: qué ha cambiado, con las variaciones calculadas | 1 crédito | `analyze.js` (tarea `compare`); `prompts.js` (`buildCompare`) |
| 6 | **Analizar una carpeta entera** | Hasta 200 archivos (PDF, Excel, CSV, ODS, texto) leídos en el navegador + una petición libre («Hazme un resumen de estas facturas: total por proveedor y cuáles están sin pagar»). Abrir la carpeta no gasta | 1 crédito aunque vaya por partes | `frontend/src/pages/FolderAnalysis.jsx`; `analyze.js` (`folder_map` + `folder`); `es.js` `folder.*` |
| 7 | **Filtro de cifras de la IA de respaldo** | Si responde la IA local, se comparan las cifras del informe (3+ dígitos) con las de los datos y **se quitan las frases con cifras que no estaban**; el informe lleva el aviso «IA de respaldo» | — | `prompts.js` (`guardFigures`, `numberKeys`); `analyze.js` línea ~219 (`ai_backup`); `frontend/src/components/ReportView.jsx` |
| 7b | Aviso de respaldo en chat y reclamación | «Respuesta de la IA de respaldo de Nokfi… Es más sencilla: contrasta las cifras con tus pantallas» | — | `ChatContext.jsx` (`backupAi`), `Receivables.jsx` |
| 8 | **Proveedores y privacidad** | Orden Groq → Cloudflare Workers AI → IA local en el propio servidor; se eligieron porque sus condiciones **no permiten entrenar** con los datos (decisión 2026-09-26). La conversación del chat **no se guarda**; los archivos de facturas no se guardan. Aviso fijo en el chat: «tus mensajes no se usan para entrenar modelos ni se guardan · no incluyas datos personales de terceros» | — | `chat.js` (cabecera), `es.js` `chat.privacyNote` y textos de privacidad (líneas ~838-839) |
| 9 | Cancelar sin pagar | Si el usuario cancela un análisis, no se descuenta el crédito | — | `analyze.js` (`ai_cancelled`) |

Créditos de IA al día: Mini 10, Pro 50, Max 130 (`docs/proyecto.md` §2). Packs de créditos aparte.

## Lo que NO hace (para no prometerlo en un vídeo)

- No calcula el Impuesto sobre Sociedades, el 202, el 111 ni el 115 (`financeContext.js`).
- El chat no guarda historial ni «aprende» del usuario: lo que sabe sale del perfil del onboarding y del libro en cada
  pregunta.
- La IA no detecta por sí sola errores de la factura: lo hacen las reglas fijas de `invoiceDoubts.js`/`invoiceChecks.js`.
- Que el chat diga «no lo sé» ante un cliente inexistente es una **instrucción** del prompt, no una garantía: probarlo
  en la réplica local con la cuenta demo antes de grabar.
- Los recordatorios automáticos de cobro no usan IA (plantillas fijas).

## Ángulos ya usados (no repetir)

A1 (MCP 31 herramientas), A2 (mapa), A3 (la IA lee, Nokfi comprueba: tres facturas «Leyendo…» con comprobaciones),
V1 (viaje del dato por la API), V2 (agente con/sin Nokfi, permisos), A4 (configura tu agente), A7-A10 (saldo gastable,
inspección antes de pagar, calculadora × 1,06, serie API). Ojo con A3: las fichas r032 y r041 tocan la lectura de
facturas, pero desde el problema del espectador (copiar a mano / qué formato pedir), no desde «la IA lee, Nokfi comprueba».
