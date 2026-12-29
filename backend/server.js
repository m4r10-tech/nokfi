/**
 * server.js — Nokfi Backend
 * Node.js + Express + SQLite (better-sqlite3)
 *
 * ORDEN DE MIDDLEWARES — CRÍTICO, no reordenar sin entender por qué:
 *
 *   1. helmet() y cors()              → seguridad base, debe ir primero
 *   2. express.raw() en /api/webhooks/stripe
 *                                      → esta ruta necesita el body SIN parsear
 *                                        para verificar la firma HMAC (ver
 *                                        routes/webhooks.js). Si express.json()
 *                                        la tocara antes, el body ya vendría
 *                                        transformado a objeto JS y la firma
 *                                        no coincidiría nunca, rompiendo el
 *                                        webhook por completo.
 *   3. Rate limiters                  → antes de leer ningún otro cuerpo (S24): quien se
 *                                        pasa del límite no gasta memoria ni procesador
 *   4. express.json()                 → para TODO lo demás. Los cuerpos de 9 MB, solo con
 *                                        una sesión, clave o conexión que exista (S24)
 *   5. Rutas de la aplicación
 */

'use strict';

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('./utils/rateLimit');
const morgan = require('morgan');

const { initDB, cleanExpiredSessions, getDB, sessionLicenseId } = require('./db/database');

const app = express();
const PORT = process.env.PORT || 3001;

/* ════════════════════════════════════════════════════════════
   1. Seguridad base
════════════════════════════════════════════════════════════ */
// Nivel 1 = un solo proxy entre Express e Internet. Hoy Nginx es ese proxy;
// Cloudflare está delante de Nginx pero Express NO lo ve: Nginx reescribe su
// $remote_addr con la IP real (cabecera CF-Connecting-IP) en
// deploy/nginx-cloudflare-realip.conf (módulo realip, anti-spoof) y reenvía la
// IP real al backend vía X-Real-IP/X-Forwarded-For. Así req.ip sigue siendo la
// IP del visitante real y los rate-limiters de server.js no banean el sitio por
// colisionar todos con la IP del edge CF. Si Cloudflare se quitara, Express
// sigue viendo solo a Nginx → trust proxy:1 sigue correcto.
app.set('trust proxy', 1);

/**
 * ⚠️ AUDITORÍA DE SEGURIDAD — helmet configurado explícitamente en vez de
 * usar solo los defaults:
 *   - HSTS reforzado a 1 año + subdominios. Los defaults de helmet (180
 *     días, sin includeSubDomains) son razonables pero cortos para un
 *     dominio que va a servir Nokfi bajo HTTPS de forma permanente.
 *   - crossOriginResourcePolicy en 'cross-origin': decisión histórica de
 *     cuando frontend y API vivían en subdominios distintos (app. vs
 *     api.nokfi.app) y el frontend leía la API cross-origin; el default
 *     'same-origin' de helmet bloqueaba esa lectura. Hoy el dominio es
 *     único (nokfi.app) y frontend y API comparten origen (Nginx proxyea
 *     /api → :3001), así que 'same-origin' ya sería seguro y algo más
 *     estricto — se MANTIENE 'cross-origin' como margen seguro y por si
 *     en el futuro se sirve desde un CDN/en otro origen; endurecerlo a
 *     'same-origin' es un cambio opcional fuera de este deploy.
 *   - contentSecurityPolicy desactivada aquí a propósito: esta app es una
 *     API JSON pura, no sirve HTML — la CSP real que protege al usuario
 *     vive en el FRONTEND (frontend/index.html), donde sí se renderiza
 *     contenido. Mantener la CSP por defecto de helmet aquí no aporta
 *     protección real y puede interferir con clientes no-navegador.
 */
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  hsts: {
    maxAge: 31536000, // 1 año
    includeSubDomains: true,
    preload: false // activar 'preload: true' solo cuando TODOS los subdominios sirvan HTTPS permanentemente
  },
  referrerPolicy: { policy: 'no-referrer' },
  // S15b (sub7 A3): DENY, igual que Nginx; con SAMEORIGIN (el default) /api salía
  // con dos X-Frame-Options contradictorios. Quitar los duplicados es de Nginx.
  frameguard: { action: 'deny' }
}));

/**
 * ⚠️ AUDITORÍA DE SEGURIDAD — CORS corregido.
 *
 * Bug original: pasar ALLOWED_ORIGINS="*" producía el array ['*'], y la
 * librería `cors` hace comparación EXACTA de string contra el header
 * Origin real (ej. "http://localhost:5173") — "*" nunca coincide con eso,
 * así que en la práctica CORS bloqueaba silenciosamente todas las
 * peticiones del navegador con ese valor mal usado.
 *
 * Corrección: función de validación explícita que:
 *   - En desarrollo (NODE_ENV !== 'production'): permite "*" literal como
 *     comodín real (conveniente para probar en local).
 *   - En producción: EXIGE una lista concreta de dominios, nunca "*".
 *     Si detecta "*" en producción, rechaza el arranque del servidor —
 *     mejor fallar rápido en el despliegue que servir con CORS abierto
 *     a cualquier origen por un descuido de configuración.
 *   - Peticiones sin header Origin (curl, webhooks de proveedores de pago,
 *     apps móviles) siempre se permiten — esas no las protege CORS, que
 *     es una política exclusivamente del navegador.
 */
const rawOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);

const isProduction = process.env.NODE_ENV === 'production';
const hasWildcard = rawOrigins.includes('*');

if (isProduction && hasWildcard) {
  console.error('❌ ALLOWED_ORIGINS="*" no está permitido en producción. Configura los dominios exactos separados por coma.');
  process.exit(1);
}

function corsOriginValidator(origin, callback) {
  // Sin header Origin (curl, webhooks, servidor-a-servidor) → permitir
  if (!origin) return callback(null, true);

  // Desarrollo con comodín explícito → permitir cualquier origen
  if (!isProduction && hasWildcard) return callback(null, true);

  if (rawOrigins.includes(origin)) return callback(null, true);

  // S15b (sub7 A2 / sub5 #3): antes un Error genérico → 500 + traza en el log y una
  // fila en client_errors por petición (antes de los limitadores). Ahora se marca y el
  // manejador de errores responde 403 origin_not_allowed sin registrar nada.
  const err = new Error('Origen no permitido por CORS');
  err.code = 'cors_origin_not_allowed';
  return callback(err);
}

const corsOptions = {
  origin: corsOriginValidator,
  credentials: false, // no usamos cookies de sesión — el token va en Authorization header, nunca ambient credentials
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  // S15b T4: Idempotency-Key (emisión de facturas desde la web) y Prefer (202 asíncrono).
  allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'Prefer'],
};

/**
 * S15b T4 (sub5 #3): la especificación OpenAPI y el servidor MCP se abren a
 * CUALQUIER origen y sin credenciales, para Swagger/Postman web y el MCP
 * Inspector. Es seguro: la especificación es pública y el MCP solo acepta la
 * clave de API en Authorization (el navegador nunca la añade solo). El resto de
 * la API sigue limitado a ALLOWED_ORIGINS.
 */
function isOpenCorsRequest(req) {
  const p = req.path;
  if (p === '/api/v1/openapi.json') return ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  // S20: metadatos OAuth y los puntos que llama el cliente (no los de la sesión web).
  if (p.startsWith('/.well-known/oauth-') || ['/oauth/token', '/oauth/register', '/oauth/revoke'].includes(p)) return true;
  // S20: clave pública y verificación del pasaporte, para que la web de un tercero lo compruebe (sin sesión).
  if (p === '/.well-known/nokfi-keys.json' || /^\/api\/passports\/verify\/[^/]+$/.test(p)) return ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  if (p === '/api/passports/verify') return ['POST', 'OPTIONS'].includes(req.method);
  return p === '/api/mcp' || p === '/api/mcp/';
}
const openCorsOptions = {
  origin: '*',
  credentials: false,
  methods: ['GET', 'POST', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'Mcp-Session-Id', 'Mcp-Protocol-Version', 'Mcp-Method', 'Mcp-Name'],
  exposedHeaders: ['Retry-After', 'Mcp-Session-Id', 'WWW-Authenticate'],
  maxAge: 600,
};

app.use(cors((req, callback) => callback(null, isOpenCorsRequest(req) ? openCorsOptions : corsOptions)));

/**
 * ⚠️ AUDITORÍA DE SEGURIDAD — análisis de CSRF (Cross-Site Request Forgery).
 * CSRF explota "ambient credentials" — cookies o autenticación HTTP básica
 * que el navegador adjunta AUTOMÁTICAMENTE a cualquier petición hacia un
 * dominio, incluso iniciada por una página maliciosa de otro origen.
 *
 * Este backend NO usa cookies para autenticación en ningún endpoint — la
 * sesión viaja exclusivamente en la cabecera `Authorization: Bearer <token>`,
 * que un navegador NUNCA adjunta automáticamente a peticiones cross-origin;
 * solo se envía si el código JavaScript de la propia página lo añade
 * explícitamente (confirmado en frontend/src/middleware/api.js). Por tanto,
 * una página maliciosa en otro dominio no puede forjar una petición
 * autenticada contra esta API sin conocer ya el token — que vive en
 * memoria/sessionStorage del origen legítimo y no es accesible desde otro
 * origen por la Same-Origin Policy del navegador.
 * Conclusión: CSRF no es aplicable a este diseño y no se implementan
 * tokens anti-CSRF (serían redundantes). Si en el futuro se introdujera
 * autenticación por cookies (ej. para simplificar el frontend), esta
 * conclusión dejaría de ser válida y habría que añadir protección CSRF
 * (cookie SameSite=Strict + token anti-CSRF) en ese momento.
 */


/* S15b (sub7 A5): el token de un enlace de gestoría (/api/shared/<token>) es la
   credencial; en la BD solo está su hash, así que en el log no puede ir en claro.
   :safe-url sustituye a :url en los dos formatos (combined en prod, dev en local), y
   :safe-referrer a :referrer: la página /compartido/<token> manda su URL como Referer.
   S23: igual los enlaces para subir y bajar un documento (/api/v1/files/upload|download/<token>). */
function maskLogUrl(url) {
  return String(url || '')
    .replace(/^\/api\/shared\/[^/?#]+/, '/api/shared/***')
    .replace(/\/compartido\/[^/?#]+/, '/compartido/***')
    .replace(/(\/files\/(?:upload|download)\/)[^/?#]+/i, '$1***');
}
morgan.token('safe-url', (req) => maskLogUrl(req.originalUrl || req.url));
morgan.token('safe-referrer', (req) => maskLogUrl(req.headers.referer || req.headers.referrer || '-'));
const LOG_COMBINED = ':remote-addr - :remote-user [:date[clf]] ":method :safe-url HTTP/:http-version" :status :res[content-length] ":safe-referrer" ":user-agent"';
const LOG_DEV = ':method :safe-url :status :response-time ms - :res[content-length]';
app.use(morgan(process.env.NODE_ENV === 'production' ? LOG_COMBINED : LOG_DEV));

/* ════════════════════════════════════════════════════════════
   2. Cuerpo SIN parsear para los webhooks que lo requieren (el resto, en el punto 4)
════════════════════════════════════════════════════════════ */
// Límite explícito (antes se confiaba en el default de Express de 100kb sin
// documentarlo — un payload de webhook legítimo nunca supera unos pocos KB).
app.use('/api/webhooks/stripe', express.raw({ type: 'application/json', limit: '512kb' }));

/* ════════════════════════════════════════════════════════════
   3. Rate limiting
════════════════════════════════════════════════════════════ */
/* S22: con sesión, el límite es de cada cuenta; sin ella, o con una que no vale, de cada IP. Contándolo todo
   por IP, una oficina, o una persona con su agente en la misma red, agotaba las 200 y la app decía
   «Demasiados intentos» durante un cuarto de hora. */
const bearer = (req) => { const h = req.headers.authorization || ''; return h.startsWith('Bearer ') ? h.slice(7).trim() : ''; };
function accountOf(req) {
  if (req.limitAccount === undefined) req.limitAccount = (bearer(req) && sessionLicenseId(bearer(req))) || null;
  return req.limitAccount;
}
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: (req) => (accountOf(req) ? (isProduction ? 600 : 4000) : (isProduction ? 200 : 2000)),
  keyGenerator: (req) => (accountOf(req) ? `cuenta:${accountOf(req)}` : rateLimit.ipKey(req.ip)),
  // Consultas de respuestas aplazadas (services/deferred.js): baratas, con sesión,
  // y un análisis lento hace decenas mientras espera.
  // S15b V4: /auth/verify y /auth/logout van aparte (sessionLimiter): con 200/15 min
  // compartidos, un 429 en verify dejaba la app en un spinner sin fin.
  // Subir los documentos de un trimestre son muchas peticiones seguidas: tienen su propio límite (routes/quarter.js).
  // S22: la API y el MCP también van aparte (apiLimiter).
  skip: (req) => (req.method === 'PUT' && req.path.startsWith('/quarter/files/')) || req.path.startsWith('/pending/') || req.path === '/auth/verify' || req.path === '/auth/logout' || /^\/(v1|mcp)(\/|$)/.test(req.path),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'rate_limited', message: 'Demasiadas peticiones. Inténtalo en unos minutos.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  // sección 5 del proyecto: "máximo 5 intentos fallidos... bloqueo temporal" — 10 de margen total (éxitos+fallos).
  // En desarrollo/test se relaja (probar el flujo de auth manualmente con npm run dev choca
  // enseguida contra 10/15min); en producción se mantiene estricto como defensa anti-fuerza-bruta.
  max: isProduction ? 10 : 1000,
  // Sesión 4 (QA en producción): /verify y /logout se llaman en CADA carga de
  // página con un token de sesión (256 bits, inviable de adivinar); contarlos
  // bloqueaba con 429 a usuarios que simplemente recargaban. El límite sigue
  // aplicando a login, activación, recuperación y resets (lo que se ataca).
  skip: (req) => req.path === '/verify' || req.path === '/logout',
  message: { error: 'rate_limited', message: 'Demasiados intentos. Espera 15 minutos.' }
});

// S15b V4: límite propio para comprobar la sesión (una llamada por carga de página):
// holgado para una NAT compartida, pero sigue frenando un bucle o un abuso.
const sessionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProduction ? 600 : 5000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'rate_limited', message: 'Demasiadas peticiones. Inténtalo en unos minutos.' }
});

// Sesión 4: 40/min en producción (una carpeta grande o un lote de facturas son
// hasta 13 llamadas de UNA petición del usuario — la cuota diaria por licencia
// sigue siendo el control de coste). Relajado fuera de producción (e2e).
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isProduction ? 40 : 1000,
  message: { error: 'rate_limited', message: 'Límite de análisis alcanzado. Espera un momento.' }
});

const webhookLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100, // generoso: los webhooks vienen del proveedor de pago, no de usuarios finales
  message: { error: 'rate_limited' }
});

/**
 * ⚠️ AUDITORÍA DE SEGURIDAD — rate limit dedicado para el panel admin.
 * Antes compartía el límite general (200/15min) con el resto de la API.
 * Aunque ADMIN_SECRET es inviable de fuerza bruta (64 hex = 256 bits),
 * es buena práctica de defensa en profundidad que la superficie más
 * sensible tenga un límite propio, más estricto, y separado del tráfico
 * normal de usuarios — así un pico de tráfico legítimo en la app no
 * "gasta" cuota que debería proteger el panel, y viceversa.
 */
const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'rate_limited', message: 'Demasiadas peticiones al panel admin. Espera unos minutos.' }
});

app.use('/api/auth/', authLimiter);
app.use(['/api/auth/verify', '/api/auth/logout'], sessionLimiter);
app.use('/api/proxy/', aiLimiter);
app.use('/api/ai/', aiLimiter);
app.use('/api/webhooks/', webhookLimiter);
app.use('/api/admin/', adminLimiter);
// S20: OAuth del MCP (metadatos, autorización, tokens, pantalla de permiso).
const oauthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProduction ? require('./routes/oauth').LIMITS.oauthPer15min : 5000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'rate_limited', message: 'Demasiadas peticiones. Inténtalo en unos minutos.' }
});
app.use(['/oauth', '/api/oauth', '/.well-known'], oauthLimiter);
/* S22: API y MCP. El límite que manda es el de cada clave (120/min, requireApiKey.js); por IP va tan holgado como
   OAuth y por lo mismo: Claude, n8n Cloud y demás llaman desde unas pocas IP que comparten todos sus usuarios. */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProduction ? require('./routes/oauth').LIMITS.oauthPer15min : 5000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'rate_limited', message: 'Demasiadas peticiones. Inténtalo en unos minutos.' }
});
app.use(['/api/v1', '/api/mcp'], apiLimiter);
/* Sesión 13 (redes): imágenes y vídeos de las publicaciones programadas en
   Buffer, que solo acepta URLs públicas (no tiene subida de archivos). Carpeta
   fuera del repo (SOCIAL_MEDIA_DIR, por defecto ../media-redes), que se llena
   con rsync desde marketing/publicar/para-subir. Solo <pieza>/<archivo>.png|jpg|mp4. */
const SOCIAL_MEDIA_DIR = process.env.SOCIAL_MEDIA_DIR || require('path').join(__dirname, '../media-redes');
app.use('/api/redes-media', (req, res, next) => {
  if (!/^\/[a-z0-9-]{1,80}\/[a-z0-9-]{1,80}\.(png|jpe?g|mp4)$/.test(req.path)) return res.status(404).json({ error: 'not_found' });
  next();
}, express.static(SOCIAL_MEDIA_DIR, { index: false, dotfiles: 'deny', maxAge: '7d', redirect: false }),
  (_req, res) => res.status(404).json({ error: 'not_found' }));

app.use('/api/', generalLimiter);

/* ════════════════════════════════════════════════════════════
   4. Lectura del cuerpo
════════════════════════════════════════════════════════════ */
/* Aquí caben 9 MB (facturas en base64, ya comprimidas en el navegador; Nginx corta en 10 MB). En el resto, 2 MB.
   S24: solo se lee si la petición trae una sesión, una clave o una conexión que existe; si no, la ruta contesta su 401
   de siempre sin haber leído nada. Lo demás (clave revocada, plan, límite por clave) lo sigue mirando la ruta. */
const BIG_BODY = [
  '/api/ai',             // lotes de facturas en imagen (V1)
  '/api/v1/invoices',    // sesión 7: hasta 5 facturas
  '/api/mcp',            // sesión 7: servidor MCP (mismas herramientas)
  '/api/dev/playground'  // sesión 9
];
const json = express.json({ limit: '2mb' }), bigJson = express.json({ limit: '9mb' });
const { findApiKey } = require('./db/apikeys'), { findAccessToken } = require('./db/oauth');
const known = (req) => !!(accountOf(req) || findApiKey(bearer(req)) || findAccessToken(bearer(req)));
app.use(BIG_BODY, (req, res, next) => {
  if (known(req)) return bigJson(req, res, next);
  req.unread = true;
  next();
});
app.use('/oauth', express.urlencoded({ extended: false, limit: '16kb' })); // S20: /oauth/token y /oauth/revoke (form-urlencoded)
app.use((req, res, next) => (req.unread ? next() : json(req, res, next)));

/* ════════════════════════════════════════════════════════════
   5. Rutas
════════════════════════════════════════════════════════════ */
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const proxyRoutes = require('./routes/proxy');
const analysesRoutes = require('./routes/analyses');
const profileRoutes = require('./routes/profile');
const paymentsRoutes = require('./routes/payments');
const webhooksRoutes = require('./routes/webhooks');
const { aiRouter, actionsRouter } = require('./routes/ai');
const chatRoutes = require('./routes/chat');
const financeRoutes = require('./routes/finance');
const accountRoutes = require('./routes/account');
const shareRoutes = require('./routes/share');
const v1Routes = require('./routes/v1');

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/proxy', proxyRoutes);
app.use('/api/ai', aiRouter);               // análisis con plantillas de backend (sesión 4, F1/F2)
app.use('/api/actions', actionsRouter);     // plan de acción marcable (C2)
app.use('/api/chat', chatRoutes);           // asistente con modelos gratuitos (C5)
app.get('/api/pending/:id', require('./middleware/requireLicense').requireLicense, require('./services/deferred').pendingHandler); // respuestas de IA que tardan (IA local)
app.delete('/api/pending/:id', require('./middleware/requireLicense').requireLicense, require('./services/deferred').cancelHandler); // S15b T4 (D4): cancelar la que ya no interesa
app.use('/api/ledger', financeRoutes.ledger);       // libro de facturas (V1)
app.use('/api/finance', financeRoutes.finance);     // impuestos, cobros, fugas, previsión, calendario (V2-V5, C4)
app.use('/api/dashboard', financeRoutes.dashboard); // resumen del panel de inicio
app.use('/api/invoicing', require('./routes/invoicing')); // sesión 11: emisión de facturas
app.use('/api/keys', accountRoutes.keys);           // claves de API (F4)
app.use('/api/me', accountRoutes.me);               // descargar / borrar mis datos (C9)
app.use('/api/security', require('./routes/security')); // S24: verificación en dos pasos y accesos de la cuenta
app.use('/api/client-errors', accountRoutes.telemetry); // errores del frontend (C8)
app.use('/api/events', accountRoutes.webEvents);       // eventos de la web pública, sin cookies (sesión 12)
app.use('/api/approvals', require('./routes/approvals')); // S21: lo que espera el sí del dueño (sesión o enlace del email)
app.use('/api/automations', require('./routes/automations')); // S21
app.use('/api/deals', require('./routes/deals')); // S22: el cliente ve, negocia y acepta un presupuesto con su enlace
app.use('/api/decisions', require('./routes/decisions')); // S22: ¿Acerté?
app.use('/api/goals', require('./routes/goals')); // S22: ponle una meta
app.use('/api/away', require('./routes/away')); // S22: modo vacaciones (el dueño, y la persona de confianza con su enlace)
app.use('/api/bank', require('./routes/bank'));           // S21: extracto del banco
app.use('/api/quarter', require('./routes/quarter'));     // S21: cerrar el trimestre
app.use('/api/share', shareRoutes.share);          // enlaces de solo lectura para la gestoría
app.use('/api/shared', shareRoutes.shared);        // vista pública del enlace (token)
app.use('/api/v1', v1Routes);                       // API pública para automatizaciones (F4)
app.use('/api/mcp', require('./routes/mcp'));        // servidor MCP remoto (sesión 7)
app.use('/api/dev', require('./routes/dev'));        // panel de Desarrolladores: webhooks, registro, Playground (sesión 9)
const oauthRoutes = require('./routes/oauth');       // S20: OAuth 2.1 del servidor MCP
app.use('/.well-known', oauthRoutes.wellKnown);
app.use('/oauth', oauthRoutes.oauth);
app.use('/api/oauth', oauthRoutes.api);
app.use('/api/analyses', analysesRoutes);   // historial de análisis (sección 14)
app.use('/api/profile', profileRoutes);      // perfil de empresa del onboarding (sección 14)
app.use('/api/payments', paymentsRoutes);   // checkout: /api/payments/stripe/*
app.use('/api/withdrawal', require('./routes/withdrawal')); // S24: desistir del contrato con Nokfi
app.use('/api/webhooks', webhooksRoutes);   // confirmación: /api/webhooks/stripe
app.use('/api/passports', require('./routes/passports')); // S20: pasaporte financiero firmado

/* S20: clave pública Ed25519 del pasaporte (JWKS, kid = el de la clave). Sin datos de nadie. */
app.get('/.well-known/nokfi-keys.json', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=3600');
  res.json(require('./services/passports').jwks());
});

/* ════════════════════════════════════════════════════════════
   Health check — usado por monitorización externa si se añade en el futuro
════════════════════════════════════════════════════════════ */
app.get('/health', (_req, res) => res.json({ status: 'ok', ts: Date.now() }));

/* Monitor de caídas (UptimeRobot o similar): pasa por Nginx (/api/) y comprueba
   la BD de verdad. 200 = todo bien; 503 = el backend responde pero la BD no.
   Si el backend está caído, Nginx/Cloudflare devuelven 502/521 → alerta. */
app.get('/api/health', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    getDB().prepare('SELECT 1').get();
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'db_error' });
  }
});

/* Sesión 4 (§5.1) — país de la conexión para elegir el idioma inicial.
   Cloudflare añade CF-IPCountry a cada petición (Nginx la reenvía tal cual).
   No se guarda ni se registra: solo se devuelve al navegador. */
app.get('/api/geo', (req, res) => {
  const c = String(req.headers['cf-ipcountry'] || '').toUpperCase();
  res.set('Cache-Control', 'private, max-age=3600');
  res.json({ country: /^[A-Z]{2}$/.test(c) && c !== 'XX' && c !== 'T1' ? c : null });
});

/* ════════════════════════════════════════════════════════════
   404 y manejador de errores — SIEMPRE al final
════════════════════════════════════════════════════════════ */
app.use((_req, res) => res.status(404).json({ error: 'not_found' }));

app.use((err, req, res, _next) => {
  // Cuerpo demasiado grande o JSON mal formado → 4xx claros (no son fallos del servidor).
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'payload_too_large' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'invalid_json' });
  // Origin ajeno (ver corsOriginValidator): 403 claro, sin traza ni fila en client_errors.
  if (err.code === 'cors_origin_not_allowed') return res.status(403).json({ error: 'origin_not_allowed' });
  // S24: lo demás que venga mal en la petición (una dirección con un «%» suelto, una compresión que no se admite o rota, una conexión
  // cortada a medias) tampoco es un fallo del servidor. Solo los errores de leerla: el 4xx de un servicio externo sigue siendo un 500.
  if ((err.expose || err instanceof URIError) && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.status === 415 ? 'unsupported_media_type' : 'invalid_request' });
  }
  console.error('[UNHANDLED ERROR]', err);
  // C8: queda registrado (sin cuerpo de la petición → sin datos del usuario).
  accountRoutes.recordError({ source: 'server', message: err.message, stack: err.stack, path: maskLogUrl(req.path), version: 'backend' });
  if (res.headersSent) return res.destroy(); // a mitad de una descarga (S24): se corta, para que no parezca entera
  res.status(500).json({ error: 'internal_error' });
});

/* ════════════════════════════════════════════════════════════
   Arranque
════════════════════════════════════════════════════════════ */
// No en tests: allí una promesa rota tiene que verse (la prueba arranca un servidor aparte).
if (process.env.NODE_ENV !== 'test') {
  require('./utils/keepAlive')((e) => accountRoutes.recordError({ source: 'server', message: e.message, stack: e.stack, path: 'unhandledRejection', version: 'backend' }));
}

initDB()
  .then(() => {
    // Limpieza periódica de sesiones expiradas — cada hora
    setInterval(() => {
      const removed = cleanExpiredSessions();
      if (removed > 0) console.log(`[CLEANUP] ${removed} sesiones expiradas eliminadas`);
      require('./db/security').cleanPendingTwoFactor(); // S24: verificación en dos pasos sin terminar de activar
    }, 60 * 60 * 1000);

    // C4 — avisos del calendario fiscal por email (cada 6 h; no en tests).
    require('./services/reminders').startReminderScheduler();

    // S21 — automatizaciones de cada cuenta, cada 5 minutos (no en tests).
    require('./services/automations').startScheduler();

    // Sesión 9 — API: trabajos que quedaron a medias, reintentos de webhooks,
    // eventos fiscales y limpieza de datos con caducidad (no en tests).
    if (process.env.NODE_ENV !== 'test') {
      const n = require('./services/jobs').failInterruptedJobs();
      if (n) console.log(`[JOBS] ${n} trabajos interrumpidos por el reinicio marcados como fallidos`);
    }
    require('./services/webhooks').startApiScheduler();
    // Sesión 11 — cola de envío de VERI*FACTU (no hace nada con VERIFACTU_ENV=off).
    require('./services/verifactu').startScheduler();

    const HOST = require('./utils/listenHost').listenHost();
    app.listen(PORT, HOST, () => {
      console.log(`\n✅  Nokfi Backend corriendo en ${HOST || '*'}:${PORT}`);
      console.log(`    Health check: http://localhost:${PORT}/health\n`);
    });
  })
  .catch(err => {
    console.error('❌ Error fatal al inicializar la base de datos:', err);
    process.exit(1);
  });

module.exports = app;
