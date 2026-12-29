/**
 * config/openapi.js — F4: especificación OpenAPI 3.0 de la API pública v1.
 * Servida en GET /api/v1/openapi.json y documentada en /api-docs (frontend).
 */

'use strict';

const Report = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    key_figures: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, value: { type: 'string' }, note: { type: 'string' } } } },
    strengths: { type: 'array', items: { type: 'string' } },
    priorities: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, detail: { type: 'string' }, severity: { type: 'string', enum: ['high', 'medium', 'low'] }, link: { type: 'string', description: 'URL absoluta de la pantalla de Nokfi que lo resuelve (vacío si no hay)' } } } },
    action_plan: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, detail: { type: 'string' }, timeframe: { type: 'string' }, due_in_days: { type: 'integer' }, link: { type: 'string', description: 'URL absoluta de la pantalla de Nokfi que lo resuelve (vacío si no hay)' } } } },
    glossary: { type: 'array', items: { type: 'object', properties: { term: { type: 'string' }, definition: { type: 'string' } } } }
  }
};

const FileInput = {
  type: 'object',
  description: 'Un archivo: filas (hoja de cálculo) o texto (PDF/documento).',
  properties: {
    name: { type: 'string', example: 'ventas-septiembre.xlsx' },
    rows: { type: 'array', items: { type: 'object' }, description: 'Hasta 80 filas (objetos columna → valor).' },
    total_rows: { type: 'integer' },
    text: { type: 'string', description: 'Texto extraído (máx. 30.000 caracteres).' }
  }
};

// Sesión 7 — facturas extraídas + validaciones deterministas del backend.
const Invoice = {
  type: 'object',
  properties: {
    file_name: { type: 'string' }, is_invoice: { type: 'boolean' },
    issuer_name: { type: 'string' }, issuer_nif: { type: 'string' },
    recipient_name: { type: 'string' }, recipient_nif: { type: 'string' },
    invoice_number: { type: 'string' },
    invoice_date: { type: 'string', format: 'date' }, due_date: { type: 'string', description: 'YYYY-MM-DD o vacío' },
    concept: { type: 'string' }, category: { type: 'string' },
    base: { type: 'number' }, vat_rate: { type: 'number' }, vat_amount: { type: 'number' },
    irpf_rate: { type: 'number' }, irpf_amount: { type: 'number' }, total: { type: 'number' },
    checks: {
      type: 'object',
      description: 'Calculado por Nokfi, no por la IA.',
      properties: {
        totals_ok: { type: 'boolean', description: 'base + IVA − retención = total (±0,05 €)' },
        nif_valid: { type: 'boolean', description: 'NIF/NIE/CIF del emisor con dígito de control correcto' },
        recipient_nif_valid: { type: 'boolean', nullable: true, description: 'null si no aparece' },
        date_valid: { type: 'boolean', description: 'Fecha válida, desde 2000 y no futura' },
        vat_rate_valid: { type: 'boolean', description: 'Tipo de IVA/IGIC habitual (0, 3, 4, 5, 7, 9,5, 10, 15, 21)' }
      }
    },
    warnings: { type: 'array', items: { type: 'object', properties: { code: { type: 'string' }, message: { type: 'string' } } } }
  }
};

// Sesión 9 — Bloque 2: parámetros comunes, trabajos, webhooks y herramientas sin IA.
const AsyncParams = [
  { name: 'async', in: 'query', schema: { type: 'boolean' }, description: 'true → responde 202 con un trabajo (Job) al momento. Equivale a la cabecera Prefer: respond-async.' },
  { name: 'Prefer', in: 'header', schema: { type: 'string', example: 'respond-async' } },
  { $ref: '#/components/parameters/IdempotencyKey' }
];

const Job = {
  type: 'object',
  properties: {
    id: { type: 'string', example: 'job_3f9c…' },
    object: { type: 'string', example: 'job' },
    kind: { type: 'string', enum: ['analyze', 'invoices.extract'] },
    status: { type: 'string', enum: ['queued', 'running', 'succeeded', 'failed'] },
    livemode: { type: 'boolean' },
    created_at: { type: 'string' }, finished_at: { type: 'string', nullable: true },
    result: { type: 'object', nullable: true, description: 'La misma respuesta que la llamada síncrona. Se guarda 24 h.' },
    result_expired: { type: 'boolean' },
    error: { type: 'object', nullable: true, properties: { code: { type: 'string' }, message: { type: 'string' } } },
    poll_after_seconds: { type: 'integer' }
  }
};

const WebhookEndpoint = {
  type: 'object',
  properties: {
    id: { type: 'integer' }, url: { type: 'string' },
    events: { type: 'array', items: { type: 'string', enum: ['*', ...require('../db/webhooks').EVENT_TYPES] } },
    description: { type: 'string' }, enabled: { type: 'boolean' }, disabled_reason: { type: 'string', nullable: true },
    livemode: { type: 'boolean', description: 'false: creado con una clave de prueba, solo recibe eventos de prueba' },
    secret: { type: 'string', description: 'Solo al crear: whsec_… para comprobar la firma.' }
  }
};

// S23: los tipos salen de EVENT_TYPES (el texto se había quedado en 13 de 19); aquí solo cuándo llega cada uno.
const EVENT_WHEN = {
  'analysis.completed': 'informe terminado, también los de la web', 'job.completed': 'trabajo asíncrono terminado', 'job.failed': 'trabajo asíncrono fallido',
  'quota.threshold': '80 % y 100 % de la cuota del día', 'fiscal.deadline': '7 días y 1 día antes de cada plazo',
  'invoice.issued': 'factura emitida, también desde la web', 'invoice.cancelled': 'factura anulada', 'invoice.rejected': 'el cliente la rechaza', 'invoice.accepted': 'rechazo deshecho',
  'invoice.paid': 'factura cobrada', 'invoice.unpaid': 'cobro deshecho', 'invoice.overdue': 'factura vencida sin cobrar',
  'verifactu.accepted': 'la AEAT acepta el registro', 'verifactu.rejected': 'la AEAT rechaza el registro',
  'cash.low': 'la caja prevista baja del colchón', 'leak.detected': 'cargo repetido o subida de precio',
  'agent.entry_added': 'un agente añade apuntes', 'agent.approval_requested': 'un agente pide permiso', 'agent.approval_decided': 'el dueño decide',
  // S23: los que llevan `source`.
  'invoice.sent': 'factura enviada al cliente por email', 'invoice.reminder_sent': 'recordatorio de cobro enviado',
  'quote.created': 'presupuesto creado', 'quote.sent': 'presupuesto enviado al cliente', 'quote.viewed': 'el cliente abre su enlace por primera vez', 'quote.proposal': 'el cliente propone otro precio', 'quote.accepted': 'presupuesto aceptado, con el enlace o a mano',
  'quote.declined': 'presupuesto rechazado', 'quote.withdrawn': 'el cliente se echa atrás en plazo', 'quote.deposit_paid': 'señal cobrada y con su factura', 'quote.invoiced': 'presupuesto facturado',
  'ledger.entries_created': 'apuntes nuevos en el libro, uno por tanda', 'ledger.entry_updated': 'apunte cambiado, con changed', 'ledger.entry_deleted': 'apunte borrado',
  'customer.created': 'cliente nuevo', 'customer.updated': 'cliente cambiado, con changed', 'customer.deleted': 'cliente borrado'
};
const WEBHOOKS_DOC = [
  '**Webhooks.** Nokfi envía un POST JSON `{ id, type, created_at, livemode, data }` a tus endpoints.',
  `Eventos: ${require('../db/webhooks').EVENT_TYPES.map(t => `\`${t}\`${EVENT_WHEN[t] ? ` (${EVENT_WHEN[t]})` : ''}`).join(', ')}.`,
  'Los de presupuestos (`quote.*`), libro (`ledger.*`) y clientes (`customer.*`), `invoice.sent` e `invoice.reminder_sent` llevan `source` en `data`: `owner` (el dueño en la web), `agent` (una clave: API, MCP o n8n; con `agent`, su nombre), `automation` o `customer`. Para no entrar en bucle, ignora los que haya hecho tu propia clave.',
  'Firma: cabecera `Nokfi-Signature: t=<unix>,v1=<hex>` con v1 = HMAC-SHA256(secreto, "<t>.<cuerpo tal cual>"); rechaza firmas de más de 5 min.',
  'Otras cabeceras: `Nokfi-Event`, `Nokfi-Event-Id` (úsalo para descartar duplicados) y `Nokfi-Delivery`.',
  'Responde 2xx en menos de 10 s; si no, se reintenta 6 veces en ~20 h (1 min, 5 min, 30 min, 2 h, 6 h, 12 h). Tras 20 avisos seguidos sin entregar, el webhook se desactiva y se avisa al dueño por email. Solo https y direcciones públicas.'
].join(' ');

const num = { type: 'number' };

const Party = {
  type: 'object',
  properties: {
    name: { type: 'string' }, tax_id: { type: 'string', description: 'NIF/CIF/NIE (España) o NIF-IVA' }, email: { type: 'string' },
    address: { type: 'string' }, postal_code: { type: 'string', description: '5 cifras en España' }, city: { type: 'string' }, province: { type: 'string' },
    country: { type: 'string', description: 'ISO 3166-1 alfa-2 (ES por defecto)' }
  }
};

const InvoiceLine = {
  type: 'object',
  required: ['description', 'unit_price'],
  properties: {
    description: { type: 'string' }, quantity: { type: 'number', default: 1 }, unit: { type: 'string', example: 'h' },
    unit_price: { type: 'number', description: 'Sin IVA (hasta 4 decimales)' }, discount_pct: { type: 'number', default: 0 },
    vat_rate: { type: 'number', enum: [21, 10, 4, 0], default: 21 }
  }
};

const InvoiceInput = {
  type: 'object',
  required: ['lines'],
  description: 'Tipo automático: F1 con NIF del cliente; F2 (simplificada, máx. 400 € IVA incluido) sin él. El IVA se calcula por tipo sobre la suma de bases (EN 16931).',
  properties: {
    customer_id: { type: 'integer', description: 'Cliente de la libreta (GET /customers)' },
    customer: { ...Party, description: 'Cliente escrito a mano. Se guarda en la libreta salvo save_customer=false; si ya está (mismo NIF), se actualiza lo que envíes, lo que no envíes se conserva y su email guardado no se cambia al emitir (para eso, PATCH /customers/{id})' },
    save_customer: { type: 'boolean', default: true },
    lines: { type: 'array', minItems: 1, maxItems: 200, items: { $ref: '#/components/schemas/InvoiceLine' } },
    taxes: { type: 'array', maxItems: 4, description: 'La cuota de IVA de cada tipo, para que el total sea justo lo que ya pagó el cliente con el IVA incluido. A 0,01 € como mucho de base × tipo; si no, 400 invalid_input (field: taxes). Los tipos que falten se calculan', items: { type: 'object', required: ['vat_rate', 'vat_amount'], properties: { vat_rate: { type: 'number', enum: [21, 10, 4, 0] }, vat_amount: num } } },
    irpf_rate: { type: 'number', enum: [0, 1, 2, 7, 15, 19], default: 0 },
    equivalence_surcharge: { type: 'boolean', description: 'Recargo de equivalencia (cliente minorista)' },
    exemption: { type: 'string', enum: ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'N1', 'N2', 'S2'], description: 'Causa de las líneas al 0 % (exenta, no sujeta, inversión del sujeto pasivo)' },
    series: { type: 'string', description: 'F por defecto (las rectificativas, R)' },
    issue_date: { type: 'string', format: 'date', description: 'Hoy por defecto; nunca futura ni anterior a la última de la serie' },
    operation_date: { type: 'string', format: 'date', description: 'Si es distinta (no posterior a la de expedición)' },
    due_date: { type: 'string', format: 'date' },
    send: { type: 'boolean', default: false, description: 'true: además se envía por email al cliente. Si no tiene email, no se emite (409 customer_email_missing). Pide un solo permiso para las dos cosas, también con una clave sin configurar como agente. La respuesta añade to y sent; si el email falla, la factura queda emitida, sent es false y send_error dice por qué' },
    payment_method: { type: 'string', enum: ['transfer', 'direct_debit', 'card', 'cash', 'other'] },
    iban: { type: 'string', description: 'Por defecto, el de tus datos de facturación. Con otro, un agente necesita siempre el permiso del dueño' }, notes: { type: 'string' }, lang: { type: 'string', enum: ['es', 'en', 'fr', 'it', 'de', 'pl'] }
  }
};

const IssuedInvoice = {
  type: 'object',
  properties: {
    id: { type: 'integer' }, number: { type: 'string', example: 'F2026-0001' }, series: { type: 'string' },
    kind: { type: 'string', enum: ['F1', 'F2', 'R1', 'R2', 'R3', 'R4', 'R5'] }, status: { type: 'string', enum: ['issued', 'cancelled'] },
    issue_date: { type: 'string' }, operation_date: { type: 'string', nullable: true }, due_date: { type: 'string', nullable: true },
    issuer: Party, customer: { ...Party, nullable: true }, customer_id: { type: 'integer', nullable: true },
    lines: { type: 'array', items: { $ref: '#/components/schemas/InvoiceLine' } },
    taxes: { type: 'array', items: { type: 'object', properties: { vat_rate: num, re_rate: num, base: num, vat_amount: num, re_amount: num } } },
    base: num, vat_amount: num, re_amount: num, irpf_rate: num, irpf_amount: num, total: num, currency: { type: 'string' },
    customer_status: { type: 'string', enum: ['accepted', 'rejected'] }, paid: { type: 'boolean' }, paid_at: { type: 'string', nullable: true },
    rectifies_id: { type: 'integer', nullable: true }, rectified_by: { type: 'array', items: { type: 'object' } },
    livemode: { type: 'boolean', description: 'false: factura de prueba (clave nk_test_, numeración TEST-…)' }, source: { type: 'string', enum: ['web', 'api', 'mcp'] },
    verifactu: { type: 'array', description: 'Solo en GET /invoices/{id}: registros de alta/anulación con su huella y el estado del envío a la AEAT', items: { type: 'object' } }
  }
};

const INVOICING_DOC = 'Emite facturas en nombre de tu cuenta con la misma lógica que la app: numeración correlativa sin huecos, libro, PDF, factura electrónica (UBL 2.5, Facturae 3.2.2, Factur-X) y registro VERI*FACTU con huella encadenada. Una factura emitida no se edita ni se borra: se rectifica o se anula. Con claves nk_test_ son facturas de prueba (TEST-…) que no entran en el libro ni van a la AEAT. Los datos del emisor se completan en la app (Finanzas › Facturas › Mis datos); si faltan, 422 issuer_incomplete.';

const idPath = { name: 'id', in: 'path', required: true, schema: { type: 'integer' } };
const IdemRequired = { name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string', maxLength: 255 }, description: 'OBLIGATORIA: evita emitir dos veces la misma factura al reintentar. Sin ella → 400 idempotency_key_required. En la emisión la clave dura 30 días (en el resto de POST, 24 h).' };
const invoiceResp = (code, desc) => ({ [code]: { description: desc, content: { 'application/json': { schema: { $ref: '#/components/schemas/IssuedInvoice' } } } } });
const invoiceErrors = { 400: { description: 'invalid_input (field: line_description, customer_tax_id, issue_date…)' }, 404: { description: 'No existe (o es del otro modo: real/prueba)' }, 409: { description: 'Estado incompatible (anulada, con rectificativas…)' }, 422: { description: 'issuer_incomplete, customer_tax_id_required…' } };


const taxOk = (desc) => ({ 200: { description: desc }, 400: { description: 'invalid_input (con el motivo en message)' } });

// S15: esquema de error común y respuestas que puede dar cualquier operación con clave.
const ErrorSchema = {
  type: 'object', required: ['error'],
  properties: {
    error: { type: 'string', description: 'Código estable para programar (invalid_input, not_found, rate_limited…)' },
    message: { type: 'string', description: 'Explicación para personas (en español)' },
    field: { type: 'string', description: 'Campo con el problema, si aplica' },
    retry_after: { type: 'integer', description: 'Solo en rate_limited: segundos de espera (igual que la cabecera Retry-After)' }
  }
};
const errorContent = { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } };
const RetryAfter = { description: 'Segundos que hay que esperar antes de reintentar', schema: { type: 'integer' } };
const Cursor = { name: 'cursor', in: 'query', schema: { type: 'string' }, description: 'next_cursor de la página anterior (null en la última)' };
const COMMON_RESPONSES = {
  401: { description: 'invalid_api_key (clave inexistente o sin cabecera Bearer) o api_key_revoked', content: errorContent },
  403: { description: 'license_inactive (licencia no activa) o api_plan_required (clave real en un plan sin API: la clave es válida pero el plan no da acceso)', content: errorContent },
  429: { description: 'rate_limited (120 peticiones por minuto y clave; las cabeceras RateLimit-Limit, RateLimit-Remaining y RateLimit-Reset de cada respuesta dicen cómo vas; en el MCP cuenta cada herramienta usada) o license_daily_limit_reached (cuota diaria agotada; Retry-After hasta las 00:00 UTC)', headers: { 'Retry-After': RetryAfter }, content: errorContent }
};

const spec = {
  openapi: '3.0.3',
  info: {
    title: 'Nokfi API',
    version: '1.4.0',
    description: 'API de Nokfi para automatizaciones (n8n, Make, Zapier…). Claves reales (nk_live_) en los planes Pro y Max; cada análisis o extracción consume 1 de la cuota diaria del plan, igual que en la web. Claves de prueba (nk_test_) en todos los planes: devuelven datos de ejemplo con la misma forma, validan la entrada igual y no gastan cuota. El modo prueba está separado del real, como en Stripe: una clave nk_test_ no ve el historial de análisis, la libreta de clientes, el libro (los impuestos calculados desde el libro salen a cero), los trabajos ni los webhooks reales, y una clave real no ve los de prueba. Las herramientas fiscales (/tax/*), la emisión de facturas (/invoices, /customers), el libro (/ledger) y los documentos (/files) no usan IA ni gastan cuota. Idempotency-Key: la admiten los POST de /analyze, /invoices/extract, /webhooks, /invoices (obligatoria), /invoices/{id}/rectify (obligatoria), /invoices/{id}/cancel, /invoices/{id}/status, /invoices/{id}/send, /customers, /ledger y /ledger/{id}/document; las herramientas /tax/* y /webhooks/{id}/test la ignoran (no cambian nada). Un reintento con la misma clave y el mismo cuerpo devuelve la misma respuesta sin ejecutarse ni cobrarse dos veces; la clave dura 24 h, y 30 días al emitir facturas. Solo se guardan las respuestas correctas: tras un error (4xx o 5xx) el reintento con la misma clave se ejecuta de verdad. Los 429 llevan la cabecera Retry-After (segundos). ' + WEBHOOKS_DOC
  },
  servers: [{ url: 'https://nokfi.app/api/v1' }],
  components: {
    securitySchemes: { bearer: { type: 'http', scheme: 'bearer', description: 'Clave de API (nk_live_… o nk_test_…) creada en Desarrolladores → Claves.' } },
    parameters: {
      IdempotencyKey: { name: 'Idempotency-Key', in: 'header', schema: { type: 'string', maxLength: 255 }, description: 'Hasta 255 caracteres; dura 24 h. Misma clave + mismo cuerpo → misma respuesta (Idempotent-Replayed: true). Otro cuerpo → 422 idempotency_key_reused; aún en curso → 409 idempotency_in_progress. Los errores (4xx/5xx) no se guardan: el reintento se ejecuta de verdad. Las claves de prueba y las reales no comparten claves.' }
    },
    schemas: { Report, FileInput, Invoice, Job, WebhookEndpoint, InvoiceLine, InvoiceInput, IssuedInvoice, Customer: Party, Error: ErrorSchema }
  },
  security: [{ bearer: [] }],
  paths: {
    '/usage': {
      get: { summary: 'Créditos de hoy y de paquetes', responses: { 200: { description: 'OK', content: { 'application/json': { schema: { type: 'object', properties: { plan: { type: 'string' }, mode: { type: 'string', enum: ['live', 'test'], description: 'Modo de la clave usada' }, daily_quota: { type: 'integer', description: 'Igual que daily_credits (se mantiene por compatibilidad)' }, used_today: { type: 'integer', description: 'Igual que daily_credits_used (se mantiene por compatibilidad)' }, daily_credits: { type: 'integer', description: 'Créditos al día del plan' }, daily_credits_used: { type: 'integer', description: 'Créditos del día gastados hoy (se renuevan a las 00:00 UTC)' }, daily_credits_left: { type: 'integer' }, pack_credits: { type: 'integer', description: 'Saldo de paquetes de créditos (no caducan; el mismo en la web y en la API). Se gastan cuando se acaban los del día' }, credits_available: { type: 'integer', description: 'daily_credits_left + pack_credits' } } } } } } } }
    },
    '/analyze': {
      post: {
        summary: 'Lanzar un análisis',
        parameters: AsyncParams,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['type', 'data'],
                properties: {
                  type: { type: 'string', enum: ['excel', 'compare', 'folder', 'cuestionario'] },
                  lang: { type: 'string', enum: ['es', 'en', 'fr', 'it', 'de', 'pl'], default: 'es' },
                  title: { type: 'string' },
                  data: {
                    type: 'object',
                    description: 'excel: { module: stock|ventas|servicios|entradas|caja|total, context?, files: FileInput[] } · compare: { module, periodA: { label, files }, periodB: { label, files }, stats? } · folder: { instruction, folder_name?, files: FileInput[] } · cuestionario: { answers: { <id>: true|false } }'
                  }
                }
              },
              example: { type: 'excel', lang: 'es', title: 'Ventas de septiembre', data: { module: 'ventas', files: [{ name: 'ventas.csv', rows: [{ producto: 'A', unidades: 12, importe: 240 }] }] } }
            }
          }
        },
        responses: {
          200: { description: 'Informe', content: { 'application/json': { schema: { type: 'object', properties: { id: { type: 'integer' }, type: { type: 'string' }, title: { type: 'string' }, report: { $ref: '#/components/schemas/Report' } } } } } },
          202: { description: 'Trabajo en cola (?async=true)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Job' } } } },
          400: { description: 'Datos no válidos' },
          401: { description: 'Clave no válida/revocada o plan sin API (api_plan_required)' },
          429: { description: 'Cuota diaria agotada (license_daily_limit_reached) o límite por minuto' }
        }
      }
    },
    '/invoices/extract': {
      post: {
        summary: 'Extraer facturas (PDF, imagen, texto o factura electrónica XML) con validaciones',
        description: 'Hasta 5 documentos por petición. Las facturas electrónicas (Facturae 3.2.x/.xsig, UBL 2.x Invoice/CreditNote, CII y Factur-X/ZUGFeRD con el XML embebido en el PDF) se leen tal cual, sin IA: el resultado es exacto, lleva source_format y no gasta cuota (ai_used: false). Si hay algún documento que necesita la IA, la petición gasta 1 análisis de la cuota. PDF digital: el texto se extrae en el servidor; PDF escaneado: envíalo como imagen. Un archivo que no se puede abrir en 10 segundos, o con más de 500 facturas, sale en errors como unreadable_file. No se guarda el archivo; en modo asíncrono el resultado se guarda 24 h para que puedas recogerlo.',
        parameters: AsyncParams,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object', required: ['files'],
                properties: {
                  files: {
                    type: 'array', maxItems: 5,
                    items: { type: 'object', properties: {
                      name: { type: 'string' },
                      mime: { type: 'string', enum: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'application/xml', 'text/xml'] },
                      data: { type: 'string', description: 'Archivo en base64 (máx. 5 MB)' },
                      text: { type: 'string', description: 'Alternativa a data: texto ya extraído o el XML de la factura electrónica' },
                      file_id: { type: 'string', description: 'Alternativa a data: un archivo ya subido (POST /files). La factura leída lo devuelve, para apuntarla con su documento' }
                    } }
                  },
                  lang: { type: 'string', enum: ['es', 'en', 'fr', 'it', 'de', 'pl'] }
                }
              },
              example: { files: [{ name: 'factura-017.pdf', mime: 'application/pdf', data: 'JVBERi0xLjQK…' }] }
            }
          }
        },
        responses: {
          200: { description: 'Facturas y documentos no leídos', content: { 'application/json': { schema: { type: 'object', properties: {
            invoices: { type: 'array', items: { allOf: [{ $ref: '#/components/schemas/Invoice' }, { type: 'object', properties: { source_format: { type: 'string', enum: ['Facturae', 'UBL', 'Factur-X'], description: 'Solo en facturas electrónicas leídas sin IA' }, file_id: { type: 'string', description: 'Solo si se envió con file_id' } } }] } },
            errors: { type: 'array', items: { type: 'object', properties: { file_name: { type: 'string' }, error: { type: 'string', enum: ['pdf_scanned', 'unsupported_type', 'unsupported_xml', 'file_too_large', 'empty_file', 'unreadable_file', 'file_not_found'] }, message: { type: 'string' } } } },
            ai_used: { type: 'boolean', description: 'false si todo eran facturas electrónicas: no se ha gastado cuota' }
          } } } } },
          202: { description: 'Trabajo en cola (?async=true)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Job' } } } },
          400: { description: 'invalid_input, too_many_files o no_readable_files (sin gastar cuota)' },
          413: { description: 'payload_too_large: la petición entera pasa de 9 MB' },
          401: { description: 'Clave no válida/revocada o plan sin API' },
          429: { description: 'Cuota diaria agotada o límite por minuto' }
        }
      }
    },
    '/analyses': { get: { summary: 'Listar análisis', parameters: [{ name: 'limit', in: 'query', schema: { type: 'integer', maximum: 100, default: 50 } }, Cursor], responses: { 200: { description: '{ analyses: [...], next_cursor }' }, 400: { description: 'invalid_cursor' } } } },
    '/analyses/{id}': { get: { summary: 'Obtener un análisis', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' }, 404: { description: 'No encontrado' } } } },

    '/jobs': { get: { summary: 'Últimos trabajos (sin el resultado)', parameters: [{ name: 'limit', in: 'query', schema: { type: 'integer', maximum: 100 } }], responses: { 200: { description: 'OK' } } } },
    '/jobs/{id}': {
      get: {
        summary: 'Estado y resultado de un trabajo',
        description: 'Consulta cada pocos segundos (poll_after_seconds) o, mejor, suscríbete a job.completed / job.failed.',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'OK', content: { 'application/json': { schema: { $ref: '#/components/schemas/Job' } } } }, 404: { description: 'No encontrado' } }
      }
    },

    '/webhooks': {
      get: { summary: 'Listar webhooks', responses: { 200: { description: 'OK' } } },
      post: {
        summary: 'Crear un webhook',
        description: WEBHOOKS_DOC,
        parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }],
        requestBody: { required: true, content: { 'application/json': {
          schema: { type: 'object', required: ['url'], properties: { url: { type: 'string', example: 'https://n8n.midominio.com/webhook/abc' }, events: { oneOf: [{ type: 'string', example: '*' }, { type: 'array', items: { type: 'string' } }] }, description: { type: 'string' } } },
          example: { url: 'https://n8n.midominio.com/webhook/abc', events: ['analysis.completed', 'fiscal.deadline'] }
        } } },
        responses: { 201: { description: 'Creado (con el secreto)', content: { 'application/json': { schema: { $ref: '#/components/schemas/WebhookEndpoint' } } } }, 400: { description: 'invalid_url, invalid_events o too_many_endpoints (máx. 10 por modo: 10 reales y 10 de prueba)' } }
      }
    },
    '/webhooks/{id}': {
      get: { summary: 'Obtener un webhook', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' }, 404: { description: 'No encontrado' } } },
      patch: { summary: 'Cambiar url, eventos, descripción o activarlo', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
      delete: { summary: 'Borrar un webhook', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Borrado' } } }
    },
    '/webhooks/{id}/test': { post: { summary: 'Enviar un evento ping de prueba', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: '{ ok, status, error, ms }' } } } },

    '/invoices': {
      get: {
        summary: 'Listar facturas emitidas', description: INVOICING_DOC,
        parameters: [
          { name: 'from', in: 'query', schema: { type: 'string', format: 'date' } }, { name: 'to', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['issued', 'cancelled'] } }, { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Número, cliente o NIF' },
          { name: 'paid', in: 'query', schema: { type: 'boolean' }, description: 'true: cobradas. false: pendientes de cobro (ni anuladas ni rectificativas)' },
          { name: 'limit', in: 'query', schema: { type: 'integer', maximum: 500, default: 100 } }, Cursor
        ],
        responses: { 200: { description: '{ invoices: [...], next_cursor } (sin líneas)' }, 400: { description: 'invalid_cursor o invalid_input (field: paid)' } }
      },
      post: {
        summary: 'Emitir una factura', description: INVOICING_DOC,
        parameters: [IdemRequired],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/InvoiceInput' },
          example: { customer: { name: 'Bodegas Sur SA', tax_id: 'A58818501', email: 'pagos@bodegassur.es', address: 'Ctra. Jerez 4', postal_code: '11401', city: 'Jerez' }, irpf_rate: 15, lines: [{ description: 'Diseño de etiqueta', quantity: 1, unit_price: 800, vat_rate: 21 }] } } } },
        responses: { ...invoiceResp(201, 'Emitida'), ...invoiceErrors }
      }
    },
    '/invoices/{id}': { get: { summary: 'Obtener una factura (líneas, eventos y VERI*FACTU)', parameters: [idPath], responses: { ...invoiceResp(200, 'OK'), 404: invoiceErrors[404] } } },
    '/invoices/{id}/rectify': {
      post: {
        summary: 'Emitir una rectificativa', description: 'Por diferencias: las líneas son la corrección (normalmente en negativo). Va a la serie R y al cliente de la original salvo que indiques otro.',
        parameters: [idPath, IdemRequired],
        requestBody: { required: true, content: { 'application/json': { schema: { allOf: [{ $ref: '#/components/schemas/InvoiceInput' }, { type: 'object', required: ['rectification_reason'], properties: { rectification_reason: { type: 'string' }, rectification_kind: { type: 'string', enum: ['R1', 'R2', 'R3', 'R4', 'R5'], description: 'R1 por defecto (R5 si la original es simplificada)' } } }] },
          example: { rectification_reason: 'Descuento pactado', lines: [{ description: 'Descuento', quantity: -1, unit_price: 100, vat_rate: 21 }] } } } },
        responses: { ...invoiceResp(201, 'Emitida'), ...invoiceErrors }
      }
    },
    '/invoices/{id}/cancel': {
      post: {
        summary: 'Anular una factura emitida por error', description: 'No se borra: queda anulada, sale del libro y genera el registro de anulación de VERI*FACTU. No se puede si tiene rectificativas.',
        parameters: [idPath, { $ref: '#/components/parameters/IdempotencyKey' }],
        requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { reason: { type: 'string' } } } } } },
        responses: { ...invoiceResp(200, 'Anulada'), ...invoiceErrors }
      }
    },
    '/invoices/{id}/status': {
      post: {
        summary: 'Estado para el cliente: rechazada / aceptada, cobrada / no cobrada', description: 'Las facturas se consideran aceptadas por defecto (RD 238/2026). Para cambiar un estado primero se revierte el anterior.',
        parameters: [idPath, { $ref: '#/components/parameters/IdempotencyKey' }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ['rejected', 'accepted', 'paid', 'unpaid'] }, reason: { type: 'string', description: 'Obligatorio al rechazar' }, date: { type: 'string', format: 'date', description: 'Fecha del cobro (hoy por defecto)' } } } } } },
        responses: { ...invoiceResp(200, 'OK'), ...invoiceErrors }
      }
    },
    '/invoices/{id}/pdf': { get: { summary: 'PDF de la factura (con el QR tributario si se remite a la AEAT)', parameters: [idPath], responses: { 200: { description: 'application/pdf' }, 404: invoiceErrors[404] } } },
    '/invoices/{id}/xml': {
      get: {
        summary: 'Factura electrónica', parameters: [idPath, { name: 'format', in: 'query', schema: { type: 'string', enum: ['ubl', 'facturae', 'facturx', 'cii'], default: 'ubl' } }],
        responses: { 200: { description: 'XML (UBL 2.5, Facturae 3.2.2 sin firmar, CII) o PDF Factur-X' }, 404: invoiceErrors[404], 422: { description: 'customer_incomplete, format_unsupported' } }
      }
    },
    '/customers': {
      get: { summary: 'Libreta de clientes', parameters: [{ name: 'q', in: 'query', schema: { type: 'string' }, description: 'Nombre o NIF' }, { name: 'limit', in: 'query', schema: { type: 'integer', maximum: 500, default: 500 } }, Cursor], responses: { 200: { description: '{ customers: [...], next_cursor }' }, 400: { description: 'invalid_cursor' } } },
      post: {
        summary: 'Añadir un cliente', description: 'Con clave nk_test_ valida y devuelve el cliente sin guardarlo (200, id null).',
        parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }],
        requestBody: { required: true, content: { 'application/json': { schema: { allOf: [{ $ref: '#/components/schemas/Customer' }, { type: 'object', required: ['name'], properties: { equivalence_surcharge: { type: 'boolean' } } }] } } } },
        responses: { 201: { description: 'Creado' }, 400: { description: 'invalid_input (field: customer_name, customer_tax_id, customer_postal_code)' } }
      }
    },

    '/tax/nif': {
      get: {
        summary: 'Validar NIF, NIE o CIF (sin IA, no gasta cuota)',
        description: 'Formato y dígito de control, tipo de entidad (por la letra del CIF) y NIF-IVA intracomunitario. No consulta el censo de la AEAT ni VIES.',
        parameters: [{ name: 'value', in: 'query', required: true, schema: { type: 'string', example: 'B12345674' } }],
        responses: taxOk('{ value, normalized, valid, type: nif|nie|cif|null, entity, vat_number, reason: null|format|check_digit }')
      }
    },
    '/tax/vat': {
      post: {
        summary: 'Calcular IVA y recargo de equivalencia (sin IA)',
        requestBody: { required: true, content: { 'application/json': {
          schema: { type: 'object', required: ['amount'], properties: { amount: num, rate: { type: 'number', enum: [0, 4, 10, 21], default: 21 }, includes_vat: { type: 'boolean' }, equivalence_surcharge: { type: 'boolean', description: 'Recargo: 5,2 / 1,4 / 0,5 %' } } },
          example: { amount: 1210, includes_vat: true }
        } } },
        responses: taxOk('{ base, vat_rate, vat_amount, surcharge_rate, surcharge_amount, total }')
      }
    },
    '/tax/withholding': {
      post: {
        summary: 'Calcular la retención de IRPF de una factura (sin IA)',
        requestBody: { required: true, content: { 'application/json': {
          schema: { type: 'object', required: ['base'], properties: { base: num, type: { type: 'string', enum: ['professional', 'new_professional', 'rental', 'agricultural', 'modules'], default: 'professional' }, rate: { type: 'number', description: 'Tipo propio (sustituye a type)' }, vat_rate: { type: 'number', default: 21 } } },
          example: { base: 1000, type: 'professional' }
        } } },
        responses: taxOk('{ base, withholding_rate, withholding_amount, vat_rate, vat_amount, total_invoice }')
      }
    },
    '/tax/model-130': {
      post: {
        summary: 'Estimar el modelo 130 (sin IA)',
        description: '20 % del rendimiento neto acumulado del año − pagos fraccionados anteriores − retenciones. Con source "ledger" se calcula con tu libro de Nokfi.',
        requestBody: { required: true, content: { 'application/json': {
          schema: { type: 'object', properties: { year: { type: 'integer' }, quarter: { type: 'integer', minimum: 1, maximum: 4 }, source: { type: 'string', enum: ['input', 'ledger'] }, income: num, expenses: num, previous_payments: num, withholdings: num } },
          example: { year: 2026, quarter: 3, income: 42000, expenses: 18500, previous_payments: 2900, withholdings: 600 }
        } } },
        responses: taxOk('{ income, expense, net, gross, previous_payments, withholdings, result, due_date }')
      }
    },
    '/tax/quarter': {
      get: {
        summary: 'Resumen del trimestre desde tu libro: 303 y 130 (sin IA)',
        description: 'vat.result es el 303 a ingresar: vat.quarter_result (repercutido − soportado del trimestre) − vat.previous_compensation (cuota a compensar de trimestres anteriores del mismo año).',
        parameters: [{ name: 'year', in: 'query', schema: { type: 'integer' } }, { name: 'quarter', in: 'query', schema: { type: 'integer' } }],
        responses: taxOk('{ vat, irpf130, total_estimated, reserved, missing, vat_refund, due_date }')
      }
    },
    '/tax/calendar': {
      get: {
        summary: 'Calendario fiscal: próximos plazos (sin IA)',
        parameters: [
          { name: 'legal_form', in: 'query', schema: { type: 'string', enum: ['autonomo', 'sociedad'] }, description: 'Por defecto, la de tu perfil' },
          { name: 'limit', in: 'query', schema: { type: 'integer', maximum: 24 } },
          { name: 'year', in: 'query', schema: { type: 'integer' }, description: 'Todos los plazos de ese año' }
        ],
        responses: taxOk('{ deadlines: [{ key, date, days_left, models, period, kind, conditional }] }')
      }
    }
  }
};

/* ── S15: lo que faltaba para que la especificación cuadre con la API real ── */
const P = spec.paths;
const notFound = { description: 'not_found (no existe o es del otro modo: real/prueba)', content: errorContent };

P['/openapi.json'] = { get: { summary: 'Esta especificación (pública, sin clave)', security: [], responses: { 200: { description: 'OpenAPI 3.0 en JSON' } } } };
P['/tax/nif'].post = { ...P['/tax/nif'].get, summary: 'Validar NIF, NIE o CIF (igual que el GET, con el valor en el cuerpo)', parameters: undefined,
  requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['value'], properties: { value: { type: 'string', example: 'B12345674' } } } } } } };
delete P['/tax/nif'].post.parameters;

P['/analyses'].get.description = 'Con una clave de prueba la lista está vacía: los análisis de prueba no se guardan y el historial real no se ve.';
P['/analyses/{id}'].get.responses[404] = notFound;
// S15b D8: renombrar y borrar (con una clave de prueba, 404: los análisis de prueba no se guardan).
P['/analyses/{id}'].patch = { summary: 'Renombrar un análisis', parameters: P['/analyses/{id}'].get.parameters,
  requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['title'], properties: { title: { type: 'string', minLength: 1, maxLength: 120 } } } } } },
  responses: { 200: { description: '{ id, title }' }, 400: { description: 'invalid_title', content: errorContent }, 404: notFound } };
P['/analyses/{id}'].delete = { summary: 'Borrar un análisis y su plan de acción (no devuelve cuota)', parameters: P['/analyses/{id}'].get.parameters,
  responses: { 200: { description: '{ deleted: true, id }' }, 404: notFound } };
P['/jobs'].get.description = 'Solo los trabajos del modo de la clave (real o prueba).';
P['/jobs/{id}'].get.responses[404] = notFound;
P['/customers'].get.description = 'Con una clave de prueba la lista está vacía (la libreta es real).';
P['/customers'].post.responses[200] = { description: 'Clave de prueba: cliente validado, no se guarda (id null)' };
P['/webhooks'].get.description = 'Solo los webhooks del modo de la clave: los creados con una clave de prueba solo reciben eventos de prueba (livemode false) y los creados con una real, solo eventos reales.';
P['/webhooks/{id}'].get.responses[404] = notFound;
P['/webhooks/{id}'].patch.requestBody = { required: true, content: { 'application/json': { schema: { type: 'object', properties: {
  url: { type: 'string' }, events: { oneOf: [{ type: 'string', example: '*' }, { type: 'array', items: { type: 'string' } }] }, description: { type: 'string' },
  enabled: { type: 'boolean', description: 'true reactiva uno desactivado (pone a cero la racha de fallos)' } } } } } };
Object.assign(P['/webhooks/{id}'].patch.responses, { 400: { description: 'invalid_url, invalid_events o invalid_enabled (enabled no es booleano)', content: errorContent }, 404: notFound });
P['/webhooks/{id}'].delete.responses[404] = notFound;
P['/webhooks/{id}/test'].post.responses[404] = notFound;
P['/invoices/{id}/status'].post.responses = { ...P['/invoices/{id}/status'].post.responses,
  409: { description: 'status_conflict (p. ej. cobrar una rechazada), invoice_cancelled, o test_invoice_not_in_ledger (paid/unpaid en una factura de prueba, que no tiene asiento en el libro)', content: errorContent } };

// 202 asíncrono: Location del trabajo y Preference-Applied si se pidió con Prefer.
for (const p of ['/analyze', '/invoices/extract']) {
  P[p].post.responses[202].headers = {
    Location: { description: '/api/v1/jobs/{id}', schema: { type: 'string' } },
    'Preference-Applied': { description: 'respond-async, si la petición llevaba Prefer: respond-async (RFC 7240)', schema: { type: 'string' } }
  };
}

/* ── S19: herramientas para agentes de IA ── */
P['/agent/public-key'] = { get: { summary: 'Clave pública Ed25519 de los comprobantes (pública, sin clave)', security: [], responses: { 200: { description: '{ key, algorithm, public_key_pem }' } } } };
P['/agent/verify-receipt'] = { post: { summary: 'Comprobar un comprobante (pública, sin clave)', security: [],
  requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['receipt', 'signature'], properties: { receipt: { type: 'object' }, signature: { type: 'string' } } } } } },
  responses: { 200: { description: '{ valid }' } } } };
P['/agent/{tool}'] = { post: {
  summary: 'Herramientas para agentes de IA (sin IA ni créditos)',
  description: 'Las mismas que por MCP. Herramientas y cuerpo de cada una:\n\n' + require('../services/agents').MCP_TOOLS.map(t => `- \`${t.name}\`: ${t.description}`).join('\n'),
  parameters: [{ name: 'tool', in: 'path', required: true, schema: { type: 'string', enum: require('../services/agents').MCP_TOOLS.map(t => t.name) } }],
  requestBody: { content: { 'application/json': { schema: { oneOf: require('../services/agents').MCP_TOOLS.map(t => ({ title: t.name, ...t.inputSchema })) } } } },
  responses: { 200: { description: 'Resultado' }, 400: { description: 'invalid_input', content: errorContent },
    403: { description: 'owner_approval_required (el dueño tiene que aprobarlo: enséñale approve_url y espera con get_approval; después se repite la misma llamada), owner_rejected o agent_read_only', content: errorContent },
    404: { description: 'unknown_tool o no encontrado', content: errorContent } } } };

/* ── S20: pasaporte financiero (se crea en la web; aquí solo listar y comprobar) ── */
P['/passports'] = { get: { summary: 'Mis pasaportes financieros (vigentes, caducados y revocados) con su JSON firmado',
  description: 'Con una clave de prueba la lista está vacía (los pasaportes son reales).', responses: { 200: { description: '{ passports: [{ id, status, issued_at, expires_at, revoked_at, subject, claims, passport }] }' } } } };
P['/passports/verify'] = { post: { summary: 'Comprobar un pasaporte: por id o con el JSON firmado (firma, caducidad y revocación)',
  requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { id: { type: 'string', description: 'pp_…' }, passport: { type: 'object' } } } } } },
  responses: { 200: { description: '{ valid, status: valid|expired|revoked|inactive|invalid_signature|not_found, id, issued_at, expires_at, revoked_at? }' }, 400: { description: 'invalid_input' }, 404: { description: 'passport_not_found (por id)' } } } };

/* ── S23: el libro, los clientes, enviar facturas y los documentos. Son las herramientas de los agentes: el cuerpo sale de su catálogo. ── */
const bodyOf = (tool, idField, more = {}) => {
  const s = require('../services/agents').MCP_TOOLS.find(t => t.name === tool).inputSchema, { [idField]: _id, ...properties } = s.properties, required = (s.required || []).filter(k => k !== idField);
  return { required: true, content: { 'application/json': { schema: { type: 'object', properties: { ...properties, ...more }, ...(required.length ? { required } : {}), additionalProperties: false } } } };
};
const ok = (description, schema) => ({ 200: { description, ...(schema ? { content: { 'application/json': { schema } } } : {}) } });
const file = { schema: { type: 'string', format: 'binary' } };
const rawFile = { required: true, description: 'El archivo tal cual (PDF, JPG, PNG, WebP o XML), hasta 4 MB. El tipo lo decide su contenido', content: { 'application/octet-stream': file } };
const Idem = { $ref: '#/components/parameters/IdempotencyKey' };
const uploadErrors = { 400: { description: 'invalid_input (field: file): falta el archivo' }, 409: { description: 'files_full: se han llenado los 200 MB de documentos de la cuenta. Se quitan en Finanzas › Trimestre' }, 413: { description: 'file_too_big (más de 4 MB)' }, 415: { description: 'file_type: no es PDF, JPG, PNG, WebP ni XML' }, 503: { description: 'files_unavailable: prueba más tarde' } };
const linkPath = [{ name: 'token', in: 'path', required: true, schema: { type: 'string' } }];
const linkGone = { description: 'link_not_valid: caducado, ya usado o de una clave revocada. La respuesta es siempre la misma', content: errorContent };
const linkLimited = { description: 'rate_limited (límite por IP)', content: errorContent };
Object.assign(spec.components.schemas, {
  LedgerEntry: { type: 'object', description: 'Apunte del libro de ingresos y gastos', properties: {
    ledger_entry_id: { type: 'integer' }, type: { type: 'string', enum: ['income', 'expense'] }, invoice_date: { type: 'string', format: 'date' }, due_date: { type: 'string', format: 'date', nullable: true },
    party_name: { type: 'string', description: 'Cliente o proveedor' }, party_nif: { type: 'string' }, party_email: { type: 'string' }, invoice_number: { type: 'string' }, concept: { type: 'string' }, category: { type: 'string' },
    base: num, vat_rate: num, vat_amount: num, irpf_rate: num, irpf_amount: num, total: num, paid: { type: 'boolean' }, paid_at: { type: 'string', format: 'date', nullable: true },
    vat_period: { type: 'string', nullable: true, description: 'Trimestre en el que se desgrava el IVA, si no es el suyo (2026-Q2)' }, needs_review: { type: 'boolean', description: 'base + IVA − retención no cuadra con el total' },
    has_document: { type: 'boolean' }, invoice_id: { type: 'integer', nullable: true, description: 'Factura emitida en Nokfi de la que sale' }, added_by_agent: { type: 'string', nullable: true, description: 'Agente que lo añadió' } } },
  UploadedFile: { type: 'object', properties: { file_id: { type: 'string', example: 'file_3f9c0a1b2c3d4e5f60718293' }, name: { type: 'string' }, mime: { type: 'string' }, bytes: { type: 'integer' }, expires_at: { type: 'string', format: 'date-time', description: 'Hasta cuándo se guarda si no se une a un apunte (15 meses)' } } }
});
const Entry = { $ref: '#/components/schemas/LedgerEntry' }, Uploaded = { $ref: '#/components/schemas/UploadedFile' };
const day = (name, description) => ({ name, in: 'query', schema: { type: 'string', format: 'date' }, description });
P['/ledger'] = {
  get: { summary: 'Buscar en el libro de ingresos y gastos, con sus totales', description: 'Del más reciente al más antiguo. totals suma todo lo que encaja, no solo la página: { income: { count, base, vat, total }, expense: { … } }. Un filtro que no vale da 400: nunca se ignora.',
    parameters: [{ name: 'q', in: 'query', schema: { type: 'string', maxLength: 100 }, description: 'Nombre, NIF, número o concepto, sin importar mayúsculas ni acentos' }, { name: 'type', in: 'query', schema: { type: 'string', enum: ['income', 'expense'] } }, day('from', 'Fecha de la factura, desde'), day('to', 'Fecha de la factura, hasta'),
      { name: 'paid', in: 'query', schema: { type: 'boolean' } }, { name: 'min_total', in: 'query', schema: { type: 'number', minimum: 0 }, description: 'Total mínimo, sin signo' }, { name: 'max_total', in: 'query', schema: { type: 'number', minimum: 0 }, description: 'Total máximo, sin signo' },
      { name: 'missing_document', in: 'query', schema: { type: 'boolean' }, description: 'true: solo gastos sin documento guardado' }, { name: 'limit', in: 'query', schema: { type: 'integer', maximum: 100, default: 25 } }, Cursor],
    responses: { ...ok('{ entries, totals, next_cursor }', { type: 'object', properties: { entries: { type: 'array', items: Entry }, totals: { type: 'object' }, next_cursor: { type: 'string', nullable: true } } }), 400: { description: 'invalid_input (con field) o invalid_cursor' } } },
  post: { summary: 'Añadir apuntes al libro, con su documento si se quiere', description: 'Igual que la herramienta add_ledger_entries: mismos permisos. Con file_id, el documento queda guardado con su apunte.', parameters: [Idem], requestBody: bodyOf('add_ledger_entries'),
    responses: { ...ok('{ added, ledger_entry_ids, duplicates, needs_review, late_vat, documents?, saved }. documents: [{ index, attached }], solo si algún apunte llevaba file_id'), 400: { description: 'invalid_input' }, 404: { description: 'file_not_found (con index)' } } }
};
P['/ledger/{id}'] = {
  get: { summary: 'Un apunte del libro', parameters: [idPath], responses: { ...ok('OK', Entry), 404: { description: 'ledger_entry_not_found' } } },
  patch: { summary: 'Corregir un apunte, o marcarlo como cobrado o pagado', description: 'Envía solo lo que cambia. Con { paid: true, paid_at? } y nada más, lo marca como cobrado o pagado; paid: false lo deshace. Si el apunte no lo añadió esta misma clave, siempre pide permiso al dueño, que ve el antes y el después.', parameters: [idPath],
    requestBody: bodyOf('update_ledger_entry', 'ledger_entry_id', { paid: { type: 'boolean' }, paid_at: { type: 'string', format: 'date', description: 'Solo con paid: true. Hoy por defecto' } }),
    responses: { ...ok('{ ledger_entry_id, changed, entry, saved }, o { ledger_entry_id, paid, paid_at, saved } al marcarlo como pagado'), 400: { description: 'invalid_input (con field)' }, 404: { description: 'ledger_entry_not_found' }, 409: { description: 'invoice_locked (es de una factura emitida en Nokfi: se rectifica), entry_changed (cambió desde que se pidió el permiso) o already_paid' } } }
};
P['/ledger/{id}/document'] = {
  get: { summary: 'Descargar el documento guardado con un apunte', parameters: [idPath], responses: { 200: { description: 'El archivo', content: { 'application/pdf': file, 'image/*': file, 'application/xml': file } }, 404: { description: 'ledger_entry_not_found o document_not_found' } } },
  post: { summary: 'Guardar un archivo ya subido con un apunte', description: 'Con replace: true sustituye al que tenía, cuando el dueño lo aprueba.', parameters: [idPath, Idem], requestBody: bodyOf('attach_document', 'ledger_entry_id'),
    responses: { ...ok('{ ledger_entry_id, document: { name, mime, bytes }, saved }'), 400: { description: 'invalid_input (con field)' }, 404: { description: 'ledger_entry_not_found o file_not_found' }, 409: { description: 'document_exists, invoice_locked o document_changed' } } }
};
P['/customers/{id}'] = {
  get: { summary: 'Un cliente de la libreta', parameters: [idPath], responses: { ...ok('OK', { $ref: '#/components/schemas/Customer' }), 404: { description: 'customer_not_found (siempre, con una clave de prueba)' } } },
  patch: { summary: 'Cambiar los datos de un cliente', description: 'Envía solo lo que cambia. Cambiar el nombre o el NIF que ya tenía, o poner o cambiar su email, siempre pide permiso al dueño: a ese email se le envían sus facturas.', parameters: [idPath], requestBody: bodyOf('save_customer', 'customer_id'),
    responses: { ...ok('{ customer_id, customer, created, changed, saved }'), 400: { description: 'invalid_input (field: name, tax_id, email, postal_code…)' }, 404: { description: 'customer_not_found' }, 409: { description: 'customer_exists (ese NIF ya es de otro, con su customer_id) o customer_changed' } } }
};
P['/invoices/{id}/send'] = { post: { summary: 'Enviar una factura al cliente por email', description: 'Va el PDF y, con format, también la factura electrónica. Por defecto, al email guardado del cliente. A otra dirección, o con un texto tuyo, siempre pide permiso al dueño. A la misma dirección, una vez cada 24 horas salvo resend: true. Máximo 30 envíos por hora.', parameters: [idPath, Idem],
  requestBody: { ...bodyOf('send_invoice', 'invoice_id'), required: false }, responses: { ...ok('{ sent: true, invoice_id, number, to }. Con una clave de prueba no se envía: { sent: false, to, test: true }'), 400: { description: 'invalid_input (con field)' }, 404: invoiceErrors[404],
    409: { description: 'already_sent (con sent_at), customer_email_missing, customer_email_changed o invoice_cancelled' }, 422: { description: 'customer_incomplete, format_unsupported' }, 502: { description: 'email_failed' }, 503: { description: 'email_unavailable' } } } };

/* Presupuestos, cobros, trimestre y facturas que se repiten. */
const ABOUT = { status: 'Estado', q: 'Cliente, NIF o número', from: 'Desde esta fecha, AAAA-MM-DD', to: 'Hasta esta fecha, AAAA-MM-DD', overdue: 'true: solo las vencidas', can_remind: 'true: solo las que se pueden recordar ahora', quarter: 'Por ejemplo, 2026-Q4. Por defecto, el que toca cerrar' };
const query = (tool, ...names) => names.map(name => ({ name, in: 'query', schema: (({ description: _d, ...x }) => x)(require('../services/agents').MCP_TOOLS.find(t => t.name === tool).inputSchema.properties[name]), description: ABOUT[name] }));
const Limit = { name: 'limit', in: 'query', schema: { type: 'integer', maximum: 100, default: 25 } }, int = { type: 'integer' }, text = { type: 'string' }, flag = { type: 'boolean' }, dateOrNull = { type: 'string', format: 'date', nullable: true };
Object.assign(spec.components.schemas, {
  Quote: { type: 'object', description: 'Presupuesto', properties: {
    quote_id: int, number: { type: 'string', example: 'P2026-0001' }, status: { type: 'string', enum: ['open', 'accepted', 'rejected', 'invoiced'] }, expired: flag, issue_date: { type: 'string', format: 'date' }, valid_until: dateOrNull,
    customer_id: { ...int, nullable: true }, customer_name: text, base: num, total: num, sent_at: { ...text, nullable: true }, invoice_id: { ...int, nullable: true }, invoice_number: { ...text, nullable: true },
    online: { type: 'object', nullable: true, description: 'Lo que ha hecho el cliente con su enlace, o null si no tiene: status, viewed_at, accepted_at y deposit ({ amount, state }: requested, pending, paid o closed). En GET /quotes/{id} trae también lo que ha pedido, quién lo aceptó, los datos de la señal y si se echó atrás' } } },
  Receivable: { type: 'object', description: 'Factura por cobrar', properties: {
    ledger_entry_id: int, invoice_id: { ...int, nullable: true }, invoice_number: text, party_name: text, party_nif: text, party_email: text, invoice_date: { type: 'string', format: 'date' }, total: { ...num, description: 'Lo que queda por cobrar, tras sus rectificativas' }, due_date: { type: 'string', format: 'date' },
    due_date_assumed: { ...flag, description: 'true: no tenía vencimiento y se cuentan 30 días' }, days_overdue: int, reminders_sent: int, last_reminder_on: dateOrNull, can_remind_now: flag, next_reminder_on: dateOrNull,
    why_not: { ...text, nullable: true, enum: ['no_email', 'not_due_yet', 'too_soon', 'all_sent', 'too_old', 'blocked_by_owner', null], description: 'Por qué no se puede recordar ahora' } } },
  RecurringInvoice: { type: 'object', description: 'Factura que se repite', properties: {
    recurring_id: int, customer_id: { ...int, nullable: true }, customer_name: text, customer_email: text, concept: text, total: num, every_months: { type: 'integer', enum: [1, 2, 3, 6, 12] }, next_date: { type: 'string', format: 'date' }, end_date: dateOrNull,
    auto: { ...flag, description: 'true: Nokfi la emite sin preguntar' }, send: { ...flag, description: 'true: se la envía al cliente' }, active: flag, last_invoice_id: { ...int, nullable: true }, last_invoice_number: { ...text, nullable: true } } }
});
const ref = (name) => ({ $ref: `#/components/schemas/${name}` }), pageOf = (key, name, more = {}) => ({ type: 'object', properties: { [key]: { type: 'array', items: ref(name) }, ...more, next_cursor: { type: 'string', nullable: true } } });
const made = (description, schema) => ({ 201: { description, ...(schema ? { content: { 'application/json': { schema } } } : {}) }, 200: { description: 'Clave de prueba: solo se comprueba, no se guarda (saved: false)' } });
const invalid = { description: 'invalid_input (con field)' }, badList = { description: 'invalid_input (con field) o invalid_cursor' }, noQuote = { description: 'quote_not_found (siempre, con una clave de prueba)' };
const mailErrors = { 429: { description: 'send_rate_limited (30 envíos por hora y 50 al día) o el límite de la clave' }, 502: { description: 'email_failed' }, 503: { description: 'email_unavailable' } };
P['/quotes'] = {
  get: { summary: 'Listar los presupuestos', description: 'Del más reciente al más antiguo. Con una clave de prueba la lista está vacía (los presupuestos son reales).', parameters: [...query('list_quotes', 'status', 'q', 'from', 'to'), Limit, Cursor], responses: { ...ok('{ quotes, next_cursor }', pageOf('quotes', 'Quote')), 400: badList } },
  post: { summary: 'Crear un presupuesto', description: 'Un borrador: no se envía nada. La cuenta para pagar sale de tus datos de facturación (iban da 400). Un cliente nuevo queda en la libreta; de uno que ya estaba solo se rellena lo que le falte.', parameters: [Idem], requestBody: bodyOf('create_quote'),
    responses: { ...made('{ quote_id, number, base, total, valid_until, customer_id, saved }'), 400: invalid, 404: { description: 'customer_not_found' }, 422: { description: 'issuer_incomplete' } } }
};
P['/quotes/{id}'] = { get: { summary: 'Un presupuesto, con sus líneas y lo que ha hecho el cliente', parameters: [idPath], responses: { ...ok('El presupuesto con customer, lines, taxes, notes y online', ref('Quote')), 404: noQuote } } };
P['/quotes/{id}/pdf'] = { get: { summary: 'PDF del presupuesto', parameters: [idPath], responses: { 200: { description: 'application/pdf', content: { 'application/pdf': file } }, 404: noQuote, 422: { description: 'issuer_incomplete' } } } };
P['/quotes/{id}/send'] = { post: { summary: 'Enviar un presupuesto al cliente por email', description: 'Va el PDF y, con accept_online: true, un enlace para aceptarlo (con señal, si se pide). El enlace solo lo recibe el cliente. A otra dirección, con un texto tuyo, o con enlace a quien no tenga un CIF, siempre pide permiso al dueño. Una vez cada 24 horas salvo resend: true.', parameters: [idPath, Idem],
  requestBody: { ...bodyOf('send_quote', 'quote_id'), required: false }, responses: { ...ok('{ sent: true, quote_id, number, to, accept_online }'), 400: invalid, 404: noQuote,
    409: { description: 'already_sent (con sent_at), customer_email_missing, customer_email_changed, quote_accepted, quote_answered, quote_expired, quote_invoiced, quote_withdrawn, quote_cancelled, quote_changed, deal_open (ya hay un enlace con otras condiciones: envíalo sin deposit) o iban_required' }, 422: { description: 'issuer_incomplete' }, ...mailErrors } } };
P['/quotes/{id}/status'] = { post: { summary: 'Marcar un presupuesto: abierto, aceptado o rechazado', description: 'Marcarlo como aceptado siempre pide permiso al dueño. Si el cliente tiene un enlace para aceptarlo, marcarlo lo apaga y también lo pide.', parameters: [idPath, Idem], requestBody: bodyOf('set_quote_status', 'quote_id'),
  responses: { ...ok('{ quote_id, number, status, changed }'), 400: invalid, 404: noQuote, 409: { description: 'quote_invoiced (con invoice_id), quote_accepted, quote_withdrawn o quote_cancelled (el cliente respondió con su enlace)' } } } };
P['/quotes/{id}/invoice'] = { post: { summary: 'Facturar un presupuesto, o su señal', description: 'Una sola vez. Resta la señal que ya tenga factura. Con deposit_paid_on emite solo la factura de la señal, ya cobrada. Si el cliente aún no lo ha aceptado, siempre pide permiso al dueño.', parameters: [idPath, Idem], requestBody: { ...bodyOf('invoice_quote', 'quote_id'), required: false },
  responses: { 201: { description: '{ quote_id, invoice_id, number, issue_date, due_date, total, paid, to?, sent?, send_error? }' }, 400: invalid, 404: noQuote, 409: { description: 'quote_invoiced o deposit_done (con invoice_id), no_deposit, customer_email_missing, customer_email_changed, quote_changed, quote_withdrawn o quote_cancelled' }, 422: { description: 'issuer_incomplete o customer_tax_id_required' } } } };
P['/receivables'] = { get: { summary: 'Facturas por cobrar', description: 'La más vencida primero. totals suma todo lo que encaja, no solo la página, y coincide con business_briefing. auto_reminders: true si Nokfi ya envía los recordatorios solo.', parameters: [...query('list_receivables', 'overdue', 'can_remind', 'q'), Limit, Cursor],
  responses: { ...ok('{ receivables, totals: { count, total, overdue_count, overdue_total }, auto_reminders, next_cursor }', pageOf('receivables', 'Receivable', { totals: { type: 'object' }, auto_reminders: flag })), 400: badList } } };
P['/receivables/{id}/remind'] = { post: { summary: 'Recordar un cobro al cliente por email', description: 'id: el ledger_entry_id. Texto fijo de Nokfi, tres avisos como mucho y 14 días entre ellos, contando los que envían las automatizaciones.', parameters: [idPath, Idem],
  responses: { ...ok('{ sent: true, ledger_entry_id, invoice_number, to, stage }. Con una clave de prueba no se envía: { sent: false, test: true, to, stage }'), 404: { description: 'ledger_entry_not_found' }, 409: { description: 'cannot_remind, con reason (no_email, paid, not_due_yet, too_soon, all_sent, too_old, customer_rejected, blocked_by_owner, nothing_owed) y next_reminder_on; o receivable_changed' }, ...mailErrors } } };
P['/quarter'] = { get: { summary: 'Qué falta para cerrar un trimestre', description: 'Cada lista trae 25 como mucho; en counts está el total.', parameters: query('quarter_status', 'quarter'),
  responses: { ...ok('{ quarter, from, to, deadline, days_left, closed, bank, missing_invoices, incomplete_entries, missing_documents, counts, package }'), 400: { description: 'invalid_input (field: quarter)' } } } };
P['/quarter/ask-supplier'] = { post: { summary: 'Pedir a un proveedor la factura de un pago', description: 'Los pagos salen en missing_invoices de GET /quarter. A una dirección que Nokfi no conoce, siempre pide permiso al dueño. Cada 7 días y tres veces como mucho.', parameters: [Idem], requestBody: bodyOf('ask_supplier_invoice'),
  responses: { ...ok('{ sent: true, to, times, insist }. Con una clave de prueba no se envía: { sent: false, test: true, to }'), 400: invalid, 404: { description: 'bank_movement_not_found' }, 409: { description: 'supplier_email_missing, already_asked (con next_date), too_many_requests_sent o supplier_changed' }, ...mailErrors } } };
P['/recurring'] = {
  get: { summary: 'Facturas que se repiten', parameters: [Limit, Cursor], responses: { ...ok('{ recurring, next_cursor }', pageOf('recurring', 'RecurringInvoice')), 400: badList } },
  post: { summary: 'Repetir una factura ya emitida', description: 'Siempre pide permiso al dueño.', parameters: [Idem], requestBody: (({ content, ...r }) => ({ ...r, content: { 'application/json': { schema: { ...content['application/json'].schema, required: ['invoice_id', 'every_months', 'next_date'] } } } }))(bodyOf('save_recurring_invoice', 'recurring_id')),
    responses: { ...made('La factura que se repite, con saved: true', ref('RecurringInvoice')), 400: invalid, 404: { description: 'not_found' }, 409: { description: 'not_repeatable (anulada o rectificativa), too_many o recurring_changed' } } }
};
P['/recurring/{id}'] = { patch: { summary: 'Cambiar, parar o reanudar una factura que se repite', description: 'Envía solo lo que cambia. Siempre pide permiso al dueño, que ve el antes y el después. Borrarla, solo en Nokfi.', parameters: [idPath], requestBody: bodyOf('save_recurring_invoice', 'recurring_id'),
  responses: { ...ok('La factura que se repite, con changed y saved', ref('RecurringInvoice')), 400: invalid, 404: { description: 'recurring_not_found' }, 409: { description: 'recurring_changed' } } } };

Object.assign(spec.components.schemas, {
  Event: { type: 'object', description: 'Algo que ha pasado en la cuenta. No trae el cuerpo del webhook: object son los datos de ahora', properties: {
    id: { type: 'string', example: 'evt_3f9c0a1b2c3d4e5f60718293', description: 'El mismo que el del webhook: úsalo para no tratarlo dos veces' }, type: { type: 'string', example: 'quote.accepted' }, created_at: { type: 'string', format: 'date-time' }, livemode: flag,
    source: { type: 'string', enum: ['owner', 'agent', 'automation', 'customer'], nullable: true, description: 'Quién lo ha hecho. null: nadie, es un aviso de Nokfi (un plazo, una factura que vence…)' }, agent: { type: 'string', description: 'Solo con source agent: su nombre' }, by_you: { type: 'boolean', description: 'Lo ha hecho la clave que pregunta' },
    object: { type: 'object', nullable: true, description: 'Cómo está ahora: type (invoice, quote, ledger_entries, customer, approval, job o analysis), id y lo principal. null si el aviso no es de nada en concreto o si se ha borrado' }, deleted: { type: 'boolean', description: 'true: ya no existe' },
    ref: { type: 'object', description: 'Los números del aviso: invoice_id, quote_id, ledger_entry_ids (los 100 primeros) y count, customer_id, approval_id, job_id, analysis_id, changed, key y date de un plazo, threshold' } } }
});
P['/events'] = { get: { summary: 'Lo que ha pasado en la cuenta (para sondear sin webhook)', description: 'Del más antiguo al más nuevo. Guarda cursor, que viene siempre, y mándalo la próxima vez: no se repite ni se salta nada. Sin cursor ni since, las últimas 24 horas. La lista guarda 30 días, y solo desde que la cuenta tiene una clave o un webhook. Una clave de prueba solo ve lo de prueba.',
  parameters: [{ name: 'cursor', in: 'query', schema: { type: 'string' }, description: 'El cursor de la respuesta anterior. Con él, since no se usa' }, { name: 'since', in: 'query', schema: { type: 'string' }, description: 'Fecha (2026-12-24, desde que empieza ese día en España) o fecha y hora con su zona (2026-12-24T09:00:00Z)' },
    { name: 'types', in: 'query', schema: { type: 'string' }, description: 'Separados por comas. Admite una familia entera: quote.*', example: 'quote.*,invoice.paid' }, { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 500, default: 100 } }],
  responses: { ...ok('{ events, cursor, has_more }', { type: 'object', properties: { events: { type: 'array', items: ref('Event') }, cursor: { type: 'string', description: 'Siempre, también sin novedades' }, has_more: { type: 'boolean', description: 'true: pide ya la siguiente página' } } }), 400: badList } } };

P['/files'] = { post: { summary: 'Subir un documento', description: 'El cuerpo es el archivo. Devuelve su file_id, que vale para /invoices/extract, /ledger y /ledger/{id}/document con cualquier clave de la misma cuenta y modo. Se guarda cifrado 15 meses, cuenta en los 200 MB de documentos de la cuenta y al unirlo a un apunte su file_id deja de existir.',
  parameters: [{ name: 'name', in: 'query', schema: { type: 'string', maxLength: 120 }, description: 'Nombre del archivo', example: 'factura.pdf' }], requestBody: rawFile, responses: { 201: { description: 'Subido', content: { 'application/json': { schema: Uploaded } } }, ...uploadErrors } } };
P['/files/upload/{token}'] = { put: { summary: 'Subir un documento con el enlace de request_upload (sin clave)', security: [], description: 'El enlace dura 15 minutos y vale para un solo archivo. Si el archivo no vale, se puede repetir con el mismo enlace.', parameters: linkPath, requestBody: rawFile,
  responses: { 201: { description: 'Subido', content: { 'application/json': { schema: Uploaded } } }, ...Object.fromEntries(Object.entries(uploadErrors).map(([code, r]) => [code, { ...r, content: errorContent }])), 404: linkGone, 429: linkLimited } } };
P['/files/download/{token}'] = { get: { summary: 'Descargar un documento con el enlace de get_document_link (sin clave)', security: [], description: 'El enlace dura 10 minutos y vale para un solo documento.', parameters: linkPath,
  responses: { 200: { description: 'El archivo, siempre para descargar', content: { 'application/pdf': file, 'image/*': file, 'application/xml': file } }, 404: linkGone, 429: linkLimited } } };

// Errores comunes en todas las operaciones con clave; 4xx sin esquema → Error.
for (const item of Object.values(P)) {
  for (const op of Object.values(item)) {
    if (op.security && !op.security.length) continue;
    Object.assign(op.responses, COMMON_RESPONSES);
    for (const [code, r] of Object.entries(op.responses)) if (code >= 400 && !r.content) r.content = errorContent;
  }
}

// S19: el 403 común más los de agentes (S23: también en las rutas que son esas mismas herramientas).
for (const op of [P['/agent/{tool}'].post, P['/ledger'].post, P['/ledger/{id}'].patch, P['/ledger/{id}/document'].post, P['/customers/{id}'].patch, P['/invoices/{id}/send'].post, P['/files'].post, P['/quotes'].post, P['/quotes/{id}/send'].post, P['/quotes/{id}/status'].post, P['/quotes/{id}/invoice'].post,
  P['/receivables/{id}/remind'].post, P['/quarter/ask-supplier'].post, P['/recurring'].post, P['/recurring/{id}'].patch]) {
  op.responses[403] = { ...COMMON_RESPONSES[403], description: `${COMMON_RESPONSES[403].description}; owner_approval_required (el dueño tiene que aprobarlo: enséñale approve_url y espera con get_approval; después se repite la misma llamada), owner_rejected o agent_read_only` };
}

module.exports = spec;
