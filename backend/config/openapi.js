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
  'agent.entry_added': 'un agente añade apuntes', 'agent.approval_requested': 'un agente pide permiso', 'agent.approval_decided': 'el dueño decide'
};
const WEBHOOKS_DOC = [
  '**Webhooks.** Nokfi envía un POST JSON `{ id, type, created_at, livemode, data }` a tus endpoints.',
  `Eventos: ${require('../db/webhooks').EVENT_TYPES.map(t => `\`${t}\`${EVENT_WHEN[t] ? ` (${EVENT_WHEN[t]})` : ''}`).join(', ')}.`,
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
    customer: { ...Party, description: 'Cliente escrito a mano. Se guarda en la libreta salvo save_customer=false; si ya está (mismo NIF), se actualiza lo que envíes, lo que no envíes se conserva y su email guardado no se cambia desde la API' },
    save_customer: { type: 'boolean', default: true },
    lines: { type: 'array', minItems: 1, maxItems: 200, items: { $ref: '#/components/schemas/InvoiceLine' } },
    irpf_rate: { type: 'number', enum: [0, 1, 2, 7, 15, 19], default: 0 },
    equivalence_surcharge: { type: 'boolean', description: 'Recargo de equivalencia (cliente minorista)' },
    exemption: { type: 'string', enum: ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'N1', 'N2', 'S2'], description: 'Causa de las líneas al 0 % (exenta, no sujeta, inversión del sujeto pasivo)' },
    series: { type: 'string', description: 'F por defecto (las rectificativas, R)' },
    issue_date: { type: 'string', format: 'date', description: 'Hoy por defecto; nunca futura ni anterior a la última de la serie' },
    operation_date: { type: 'string', format: 'date', description: 'Si es distinta (no posterior a la de expedición)' },
    due_date: { type: 'string', format: 'date' },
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
    description: 'API de Nokfi para automatizaciones (n8n, Make, Zapier…). Claves reales (nk_live_) en los planes Pro y Max; cada análisis o extracción consume 1 de la cuota diaria del plan, igual que en la web. Claves de prueba (nk_test_) en todos los planes: devuelven datos de ejemplo con la misma forma, validan la entrada igual y no gastan cuota. El modo prueba está separado del real, como en Stripe: una clave nk_test_ no ve el historial de análisis, la libreta de clientes, el libro (los impuestos calculados desde el libro salen a cero), los trabajos ni los webhooks reales, y una clave real no ve los de prueba. Las herramientas fiscales (/tax/*) y la emisión de facturas (/invoices, /customers) no usan IA ni gastan cuota. Idempotency-Key: la admiten los POST de /analyze, /invoices/extract, /webhooks, /invoices (obligatoria), /invoices/{id}/rectify (obligatoria), /invoices/{id}/cancel, /invoices/{id}/status y /customers; las herramientas /tax/* y /webhooks/{id}/test la ignoran (no cambian nada). Un reintento con la misma clave y el mismo cuerpo devuelve la misma respuesta sin ejecutarse ni cobrarse dos veces; la clave dura 24 h, y 30 días al emitir facturas. Solo se guardan las respuestas correctas: tras un error (4xx o 5xx) el reintento con la misma clave se ejecuta de verdad. Los 429 llevan la cabecera Retry-After (segundos). ' + WEBHOOKS_DOC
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
        description: 'Hasta 5 documentos por petición. Las facturas electrónicas (Facturae 3.2.x/.xsig, UBL 2.x Invoice/CreditNote, CII y Factur-X/ZUGFeRD con el XML embebido en el PDF) se leen tal cual, sin IA: el resultado es exacto, lleva source_format y no gasta cuota (ai_used: false). Si hay algún documento que necesita la IA, la petición gasta 1 análisis de la cuota. PDF digital: el texto se extrae en el servidor; PDF escaneado: envíalo como imagen. No se guarda el archivo; en modo asíncrono el resultado se guarda 24 h para que puedas recogerlo.',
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
                      text: { type: 'string', description: 'Alternativa a data: texto ya extraído o el XML de la factura electrónica' }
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
            invoices: { type: 'array', items: { allOf: [{ $ref: '#/components/schemas/Invoice' }, { type: 'object', properties: { source_format: { type: 'string', enum: ['Facturae', 'UBL', 'Factur-X'], description: 'Solo en facturas electrónicas leídas sin IA' } } }] } },
            errors: { type: 'array', items: { type: 'object', properties: { file_name: { type: 'string' }, error: { type: 'string', enum: ['pdf_scanned', 'unsupported_type', 'unsupported_xml', 'file_too_large', 'empty_file', 'unreadable_file'] }, message: { type: 'string' } } } },
            ai_used: { type: 'boolean', description: 'false si todo eran facturas electrónicas: no se ha gastado cuota' }
          } } } } },
          202: { description: 'Trabajo en cola (?async=true)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Job' } } } },
          400: { description: 'invalid_input, too_many_files o no_readable_files (sin gastar cuota)' },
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
          { name: 'limit', in: 'query', schema: { type: 'integer', maximum: 500, default: 100 } }, Cursor
        ],
        responses: { 200: { description: '{ invoices: [...], next_cursor } (sin líneas)' }, 400: { description: 'invalid_cursor' } }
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
    403: { description: 'owner_approval_required (el dueño tiene que aprobarlo; después se repite la misma llamada), owner_rejected o agent_read_only', content: errorContent },
    404: { description: 'unknown_tool o no encontrado', content: errorContent } } } };

/* ── S20: pasaporte financiero (se crea en la web; aquí solo listar y comprobar) ── */
P['/passports'] = { get: { summary: 'Mis pasaportes financieros (vigentes, caducados y revocados) con su JSON firmado',
  description: 'Con una clave de prueba la lista está vacía (los pasaportes son reales).', responses: { 200: { description: '{ passports: [{ id, status, issued_at, expires_at, revoked_at, subject, claims, passport }] }' } } } };
P['/passports/verify'] = { post: { summary: 'Comprobar un pasaporte: por id o con el JSON firmado (firma, caducidad y revocación)',
  requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { id: { type: 'string', description: 'pp_…' }, passport: { type: 'object' } } } } } },
  responses: { 200: { description: '{ valid, status: valid|expired|revoked|inactive|invalid_signature|not_found, id, issued_at, expires_at, revoked_at? }' }, 400: { description: 'invalid_input' }, 404: { description: 'passport_not_found (por id)' } } } };

// Errores comunes en todas las operaciones con clave; 4xx sin esquema → Error.
for (const item of Object.values(P)) {
  for (const op of Object.values(item)) {
    if (op.security && !op.security.length) continue;
    Object.assign(op.responses, COMMON_RESPONSES);
    for (const [code, r] of Object.entries(op.responses)) if (code >= 400 && !r.content) r.content = errorContent;
  }
}

// S19: el 403 común más los de agentes.
P['/agent/{tool}'].post.responses[403] = { ...COMMON_RESPONSES[403], description: `${COMMON_RESPONSES[403].description}; owner_approval_required (el dueño tiene que aprobarlo y después se repite la misma llamada), owner_rejected o agent_read_only` };

module.exports = spec;
