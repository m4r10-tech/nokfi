# Nokfi — Contrato de API (Backend ↔ Frontend)

> Generado a partir del código real del backend. **Esta es la fuente de verdad**
> que se usa para construir el frontend en concordancia exacta. Cualquier cambio
> en las rutas del backend debe reflejarse aquí ANTES de tocar el frontend.
>
> Estado actual (**2026-12-29, sesión 24**): suscripción mensual con **Stripe**
> (3 Products: Mini / Pro / Max; trial de 14 días en Mini; precios desde el
> `.env`, catálogo en `GET /api/payments/plans`). Auth por **email + clave +
> contraseña**, con verificación en dos pasos opcional. IA con **Groq → Cloudflare Workers AI → IA local** (llama.cpp en
> el propio VPS, último respaldo desde 2026-10; topes opcionales en `utils/aiBudget.js`). Emisión de facturas con
> **VERI*FACTU** (envío a la AEAT apagado: `VERIFACTU_ENV=off`), API pública
> **v1**, servidor **MCP 2.0.0** y nodo **n8n 0.5.0**. e2e: **2815**.
>
> §1-§6 son el contrato de la web; §8-§14 (al final) recogen lo añadido desde la
> sesión 4 (agentes de IA, S19: §13 bis). El detalle de la API pública está en
> `GET /api/v1/openapi.json` y en la página pública `/api-docs`.

---

## Convenciones generales

- Base URL en producción: `https://nokfi.app/api` (Nginx proxyea `/api` → backend
  en `localhost:3001`; frontend y backend mismo origen; Cloudflare en el edge).
- Todas las rutas autenticadas usan `Authorization: Bearer <token>` (sesión de
  usuario) o `Authorization: Bearer <ADMIN_SECRET>` (panel admin).
- **Seguridad de tokens (auditoría 2026-09)**: la sesión (`sessions.token`) y los
  reset-tokens (`reset_tokens.token`) se guardan en la BD **hasheados con SHA-256**
  (64 hex minúsculas), nunca en texto plano. El token crudo viaja una sola vez en
  la respuesta de creación. La API es transparente a esto: el cliente siempre
  envía el token crudo en el header `Authorization: Bearer`.
- Todas las respuestas son JSON.
- Formato de error estándar: `{ "error": "código_snake_case", "message"?: "texto" }`.
  El campo `error` es estable y pensado para lógica del frontend (switch/if). El
  `message`, cuando existe, es texto en español para mostrar al usuario.
- Cualquier ruta puede devolver `500 { error: "internal_error" }` ante una
  excepción — el frontend lo trata como fallback genérico.
- Una petición con cabecera `Origin` que no está en `ALLOWED_ORIGINS` (preflight
  `OPTIONS` incluida) devuelve `403 { error: "origin_not_allowed" }`, sin traza en el
  log ni fila en `client_errors`. Sin `Origin` (curl, servidores, n8n) no aplica.
  **Excepción:** `GET /api/v1/openapi.json` y `/api/mcp` admiten **cualquier origen sin
  credenciales** (`Access-Control-Allow-Origin: *`) para Swagger/Postman web y el MCP
  Inspector; el MCP sigue exigiendo la clave de API en `Authorization`.
- Cabeceras que la web puede mandar (CORS `allowedHeaders`): `Content-Type`,
  `Authorization`, `Idempotency-Key` y `Prefer`.
- **Límite general de `/api`** (S22), cada 15 min en producción: con una sesión que vale, **600 por cuenta**,
  entre desde la IP que entre; sin sesión, o con una inventada o caducada, **200 por IP**. Al pasarse, `429 rate_limited`
  con `Retry-After`. `/api/v1` y `/api/mcp` no cuentan aquí: tienen el suyo (§11). Algunas rutas tienen otro propio,
  además o en vez de este; se dice en cada una. En todos los límites por IP, las direcciones IPv6 de un mismo bloque /64
  (una casa entera) cuentan como una sola (S24, `utils/rateLimit.js`).
- **Petición mal escrita** (S24), en cualquier ruta: `400 invalid_json` (el cuerpo no es JSON), `400 invalid_request` (una
  dirección con un `%` suelto, un cuerpo comprimido que no se puede abrir), `413 payload_too_large` (el cuerpo pasa de 2 MB;
  de 9 MB en `/api/ai`, `/api/v1/invoices`, `/api/mcp` y `/api/dev/playground`) y `415 unsupported_media_type` (una compresión
  o un juego de caracteres que no se admiten). Los límites de peticiones se cuentan antes de leer el cuerpo, y en esas cuatro
  rutas solo se lee con una sesión, una clave o una conexión que exista: si no, `401` sin leerlo.

---

## 1. Autenticación (`/api/auth`) — email + clave + contraseña

Login de **3 factores**: `email` + `license_key` (`XXXX-XXXX-XXXX-XXXX`, hex,
insensible a mayúsculas) + `password` (scrypt, mínimo 8). **Ya no** se usa
`client_fingerprint` (la cuota diaria de IA hace el anti-sharing). El primer
acceso de una licencia nueva es `/activate` (eliges la contraseña); luego `/login`.
`device_name` (opcional) es solo etiqueta legible en Configuración, no autentica.

**Límite propio:** 10 peticiones cada 15 min por IP en producción entre todas las rutas de `/api/auth`, menos `verify` y
`logout` (`429 rate_limited`). Con la verificación en dos pasos, entrar gasta dos.

### Verificación en dos pasos y fallos seguidos (S24)
Vale para los cuatro caminos que abren sesión: `activate`, `login`, `confirm-password-reset` y `confirm-recovery`. Los cuatro
admiten `code` en el cuerpo: los 6 números de la app del dueño o uno de sus códigos de recuperación (`xxxx-xxxx-xxxx`; dan igual
mayúsculas, espacios y guiones). Se activa y se quita en `/api/security` (§10).

| Status | Body | Cuándo |
|--------|------|--------|
| 200 | `{ two_factor_required: true }` | La cuenta la tiene activada y no ha llegado `code`. No se abre sesión, no cambia la contraseña y no se gasta el enlace: **repite la misma petición con `code`** |
| 401 | `{ error: "two_factor_invalid" }` | El código no es correcto |
| 401 | `{ error: "two_factor_used" }` | Es correcto, pero ya se ha usado: hay que esperar al siguiente. No cuenta como fallo |
| 429 | `{ error: "too_many_attempts", retry_after }` | Demasiados fallos seguidos en esa cuenta, vengan de donde vengan. `retry_after`, en segundos, va también en `Retry-After` |

- Se pide cuando lo demás ya está bien (la contraseña, o el enlace o código del correo): con una contraseña mala no se dice que la
  cuenta la tiene.
- Valen el código de ahora, el de 30 segundos antes y el de 30 segundos después, cada uno una sola vez.
- **Fallos seguidos:** al quinto hay que esperar 30 segundos, y el doble con cada uno más: 15 minutos como mucho con la contraseña y
  una hora con el código. Se cuentan por cuenta y por separado: contraseña al entrar, contraseña con la sesión abierta y código en cada
  camino. Mientras se espera, tampoco vale la contraseña buena. Se ponen a cero al acertar, tras un día sin fallar y, los de la contraseña
  al entrar, también al cambiarla. Nunca se bloquea la cuenta.

### `POST /api/auth/activate`
Primer acceso (licencia sin contraseña todavía).

**Body:** `{ email, license_key, password (8–256), device_name? (máx 120), code? }`. Solo pide `code` si soporte le ha quitado la
contraseña a una cuenta con la verificación en dos pasos.

| Status | Body | Cuándo |
|--------|------|--------|
| 201 | `{ success: true, token, expires_at, license }` | Activación correcta |
| 409 | `{ error: "already_activated" }` | Ya tiene contraseña → `/login` |
| 403 | `{ error: "account_blocked", reason: "payment_failed", resume_token, email, plan, buyer }` | Alta bloqueada nada más nacer (tarjeta que ya tuvo trial y el primer cobro falla): guarda la contraseña y da el `resume_token` para pagar un plan, como el login |
| 403 | `{ error: "license_inactive" }` | Suspendida/revocada (mensaje distingue) |
| 404 | `{ error: "not_found" }` | email+clave no coinciden (anti-enumeración) |
| 400 | `{ error: "weak_password" \| "invalid_email" \| "invalid_key_format" }` | Validación |

### `POST /api/auth/login`
**Body:** `{ email, license_key, password, code? }`

| Status | Body | Cuándo |
|--------|------|--------|
| 200 | `{ success: true, token, expires_at, license }` | Login correcto |
| 200 | `{ two_factor_required: true }` | Contraseña correcta, falta el código (arriba) |
| 409 | `{ error: "not_activated" }` | No tiene contraseña → flujo `/activate` (también si está bloqueada por impago y nunca se activó) |
| 401 | `{ error: "invalid_credentials" }` | Credenciales incorrectas (mensaje SIEMPRE genérico) |
| 403 | `{ error: "account_blocked", reason, resume_token, email, plan, buyer }` | No puede entrar hasta que pague un plan **y la contraseña es correcta**. `reason`: `payment_failed` (una renovación rechazada) o `plan_ended` (S24: canceló y se le acabó). `resume_token` solo sirve para `POST /api/payments/stripe/resume-checkout` (con contraseña mala → 401 genérico). S24: dura 2 horas, no abre ninguna otra ruta y se cierra al pagar; después se entra con la contraseña |
| 429 | `{ error: "too_many_attempts", retry_after }` | Fallos seguidos (arriba) |
| 400 | `{ error: "invalid_input" }` | Formato inválido |

### `POST /api/auth/verify`
Comprobar token al cargar la app. **Headers:** `Authorization: Bearer`.

| Status | Body |
|--------|------|
| 200 | `{ valid: true, license }` |
| 401 | `{ valid: false, error: "no_token" \| "session_invalid" }` |
| 403 | `{ valid: false, error: "license_inactive" }` |
| 429 | `{ error: "rate_limited" }` (límite propio de `verify` + `logout`: 600 cada 15 min por IP; no cuentan para el general de `/api`) |

> **Única ruta que devuelve `valid`** en vez de `success`. No homogeneizar sin
> tocar el backend.

### `POST /api/auth/logout`
**Headers:** `Authorization: Bearer`. → `200 { success: true }` (idempotente) |
`400 { error: "no_token" }`.

### `POST /api/auth/reveal-key`  *(auth: Bearer)*
Revela la clave tras reintroducir la contraseña. **Body:** `{ password }`. Desde la S24 es la única respuesta que la lleva con la
sesión abierta: el objeto `license` ya no la incluye.

| Status | Body | Cuándo |
|--------|------|--------|
| 200 | `{ key }` | Contraseña correcta |
| 401 | `{ error: "invalid_credentials" }` | Contraseña errónea |
| 401 | `{ error: "auth_required" \| "session_invalid" }` | Sin sesión |
| 403 / 409 | como arriba | Inactiva / sin contraseña |
| 429 | `{ error: "too_many_attempts", retry_after }` | Fallos seguidos con la sesión abierta; se cuentan juntos los de `change-password`, `/api/security` y `DELETE /api/me` (S24) |

### `POST /api/auth/change-password`  *(auth: Bearer)*
**Body:** `{ current_password, new_password (mín 8) }`.
`200 { success: true, keys, apps }` | `401 invalid_credentials` | `400 weak_password` |
`403/409/429` como reveal-key.
Al cambiarla se **cierran las demás sesiones** de la cuenta (pasan a `401 session_invalid`);
la sesión desde la que se cambia sigue abierta. También dejan de valer los **enlaces
pendientes** de restablecer la contraseña de esa licencia y los de recuperación (token y
código OTP) de su email (`400 invalid_or_expired_token` si se usan después).
S24: `keys` y `apps` son cuántas claves de API y apps conectadas siguen entrando sin contraseña (las de prueba no cuentan). No se
cortan solas, porque pararían los flujos de su dueño: para eso está `DELETE /api/security/access`. Se avisa al dueño por email.

### `POST /api/auth/request-password-reset`
Sin sesión. **Body:** `{ email, license_key }`.

| Status | Body | Cuándo |
|--------|------|--------|
| 200 | `{ success: true, message }` | **Siempre** que el formato sea válido (anti-enumeración) — NO interpretar 200 como "existe" |
| 400 | `{ error: "invalid_input" }` | Formato inválido |
| 429 | `{ error: "reset_limit_reached" }` | Ya usó su reseteo anual (aquí sí se confirma la licencia) |

### `POST /api/auth/confirm-password-reset`
Desde el enlace del email. **Setea contraseña y crea sesión** (no hace falta login).

**Body:** `{ token, new_password, device_name?, code? }`

| Status | Body | Cuándo |
|--------|------|--------|
| 200 | `{ success: true, token, expires_at, license }` | Reset confirmado — sesión activa |
| 200 | `{ success: true, account_blocked: true, reason, resume_token, email, plan, buyer }` | S24: contraseña cambiada, pero antes de entrar tiene que pagar un plan (como el 403 del login) |
| 200 | `{ two_factor_required: true }` | Falta el código: ni cambia la contraseña ni se gasta el enlace (S24) |
| 400 | `{ error: "missing_token" \| "weak_password" \| "invalid_or_expired_token" }` | |
| 403 | `{ error: "license_inactive" }` | revocada/suspendida en el ínterin |

> El reset por email **cierra todas las sesiones previas** (pasan a `401 session_invalid`);
> solo vale el `token` nuevo de la respuesta. Lo mismo hacen `confirm-recovery` y el reset
> forzado por admin (ver §5). `confirm-password-reset` y `confirm-recovery` anulan además los
> demás enlaces pendientes (como `change-password`), y avisan al dueño por email (S24).

### Recuperación de acceso con OTP (olvido de clave y/o contraseña)

Flujo de 3 pasos para quien **no recuerda su clave** (el reset clásico la exige).
Prueba de identidad: posesión del buzón de email (OTP de 6 dígitos, 10 min,
máx. 5 intentos, máx. 3 solicitudes/hora por email). El email NUNCA lleva la
clave; esta solo se muestra en pantalla tras verificar el OTP. Todos bajo el
`authLimiter` global de `/api/auth/*`.

Salen también las claves de las cuentas que pueden volver pagando un plan (S24), detrás de las activas.

**Multi-licencia:** un email puede tener varias licencias activas. El
`recovery_token` se ancla a la primera (FK obligatoria), pero
`confirm-recovery` recibe `license_key` y aplica la nueva contraseña SOLO a
esa licencia (validando que pertenece al email verificado).

#### `POST /api/auth/request-recovery`
**Body:** `{ email }`

| Status | Body | Cuándo |
|--------|------|--------|
| 200 | `{ success: true, message }` | **Siempre** que el formato sea válido (anti-enumeración) |
| 400 | `{ error: "invalid_input" }` | Email mal formado |
| 429 | `{ error: "otp_limit_reached" }` | >3 OTP en la última hora para ese email |

#### `POST /api/auth/verify-recovery-otp`
**Body:** `{ email, code }` (code = 6 dígitos)

| Status | Body | Cuándo |
|--------|------|--------|
| 200 | `{ success, recovery_token, keys: [{key, plan}] }` | OTP correcto; `recovery_token` vive 15 min |
| 400 | `{ error: "invalid_code" }` | Código incorrecto, inexistente o expirado (misma respuesta) |
| 429 | `{ error: "code_burned" }` | 5 intentos fallidos → código inutilizado, hay que pedir otro |

#### `POST /api/auth/resend-recovered-keys`
Reenvía las claves por email SIN consumir el token (acción repetible mientras viva).

**Body:** `{ recovery_token }` → `200 { success, message }` | `400 invalid_or_expired_token` | `403 license_inactive`

#### `POST /api/auth/confirm-recovery`
Cambia la contraseña SOLO de la licencia indicada (del email verificado),
**cierra sus sesiones previas** y **crea sesión** en ella.

**Body:** `{ recovery_token, license_key, new_password, device_name?, code? }`

| Status | Body | Cuándo |
|--------|------|--------|
| 200 | `{ success: true, token, expires_at, license }` | Contraseña cambiada, sesión activa |
| 200 | `{ success: true, account_blocked: true, reason, resume_token, email, plan, buyer }` | S24: contraseña cambiada, pero antes de entrar tiene que pagar un plan |
| 200 | `{ two_factor_required: true }` | Esa licencia tiene la verificación en dos pasos y falta el código: no cambia nada y el `recovery_token` sigue valiendo (S24) |
| 400 | `{ error: "missing_token" \| "invalid_input" \| "weak_password" \| "invalid_or_expired_token" \| "license_key_mismatch" }` | `license_key_mismatch`: la clave no pertenece al email verificado (el `recovery_token` no se gasta: se puede elegir otra) |
| 403 | `{ error: "license_inactive" }` | revocada/suspendida en el ínterin |

### El enlace para cambiar el email de la cuenta (S24)
El cambio se pide en `POST /api/security/email` (§10). El token va en el `#` del enlace (`/app/correo#<token>`) y en el cuerpo.

- `POST /api/auth/email-link/view` `{ token }` → `{ action: "confirm" | "stop", from, to, changed }`. No cambia nada.
- `POST /api/auth/email-link/use` `{ token }` → lo mismo con `success: true`. `confirm` (llega al email nuevo, vale 1 hora): la cuenta pasa a
  ese email y Stripe también. `stop` (llega al de antes, vale 7 días aunque ya haya cambiado): vuelve el de antes, se cierran las sesiones y
  devuelve `reset_token` para `confirm-password-reset`.
- `400 invalid_or_expired_token`: caducado, usado o parado.

### Shape del objeto `license` (`publicLicenseView`, común a activate/login/verify/confirm-password-reset/confirm-recovery)
Desde la S24 no lleva la clave de licencia (`key`): se ve con la contraseña en `reveal-key`.
```json
{
  "email": "usuario@ejemplo.com",
  "plan": "mini",
  "status": "active",
  "billing_model": "subscription",
  "has_subscription": true,
  "current_period_ends_at": "2026-08-19T00:00:00Z",
  "cancel_at_period_end": false,
  "trial_ends_at": "2026-08-10T00:00:00Z",
  "buyer": "consumer",
  "withdrawal_until": "2026-08-10",
  "device_name": "Chrome en Windows",
  "created_at": "2026-06-19 12:00:00",
  "ai_quota": 10
}
```
- `billing_model`: `"subscription"` (la creó un webhook de Stripe) o `"legacy"`
  (la creó el admin a mano).
- `has_subscription`: `true` si hay `stripe_customer_id` (puede abrir el Portal).
- `trial_ends_at`: ISO futuro si está en trial, `null` si no.
- `buyer` (S24): `"business"` (contrató para su actividad), `"consumer"` (como particular) o `null` (contrató antes de que
  `/pago` lo preguntara: cuenta como negocio). Quien dijo que era un particular pasa a `"business"` en cuanto emite una factura de verdad.
- `withdrawal_until` (S24): último día (AAAA-MM-DD) en que un particular puede desistir de algo de lo que ha contratado, o
  `null`. Ver §3 bis.

---

## 2. Análisis con IA (`/api/ai/analyze`)  *(auth: Bearer)*

> **`POST /api/proxy/ai` está retirado** (sesión 4, F2): responde
> `410 { error: "client_outdated" }` para que una pestaña con el bundle viejo pida
> recargar. El navegador ya no construye prompts.

**`POST /api/ai/analyze`** — `{ task, input, lang?, title?, job? }`; `task` = `cuestionario`, `excel`, `compare`, `folder` (informes), `folder_map` (notas de una carpeta) o `invoices` (leer facturas con IA).
El backend arma el prompt (`services/ai/prompts.js`), llama a los proveedores en
orden (`AI_PROVIDERS`, hoy `groq,cloudflare,local`; si uno falla pasa al
siguiente) y guarda el informe estructurado en `analyses` con su plan de acción
(`action_items`, `GET/PATCH /api/actions`). Si respondió la IA local, el informe lleva
`ai_backup: true` y las cifras que no estén en los datos se quitan (`guardFigures`).
El chat usa Groq `gpt-oss` con `reasoning_effort: low`.

**Respuestas aplazadas (2026-10, IA local):** `POST /api/ai/analyze`, `POST /api/chat`
y `POST /api/finance/collection-email` responden como siempre si la IA contesta en
menos de 25 s (`DEFER_AFTER_MS`). Si tarda más (la IA local del VPS puede tardar
minutos), responden `202 { pending: "pend_…" }` y el trabajo sigue en segundo plano;
`GET /api/pending/:id` (con sesión, solo la licencia que lo lanzó) da `202 { pending }`
mientras trabaja y, al acabar, el estado HTTP y el cuerpo originales (una sola vez;
caduca a los 30 min; `404 pending_not_found` si se reinició el servidor). Máximo 5
en curso por licencia (`429 too_many_pending`). El navegador lo hace solo
(`frontend/src/middleware/api.js`) y muestra un aviso mientras espera. La API v1 no
cambia: para trabajos largos tiene su modo asíncrono (`?async=true`).
**Cancelar (S15b T4):** si el navegador corta la petición antes de la respuesta, o
llama a `DELETE /api/pending/:id` (con sesión; `{ cancelled }`, `404 pending_not_found`
si no es suya o ya no existe), la generación se cancela en el servidor: sale de la
cola de la IA local o se corta la conexión con el proveedor, y un análisis cancelado
no gasta crédito. La web lo hace al cambiar de tono o cerrar Reclamar.

**Cuota diaria por licencia (atómica):** `reserveAiSlot` reserva un hueco en
`ai_usage` (PK `license_id+day+slot`) **antes** de llamar a la IA; si el análisis
falla, `releaseAiSlot` lo libera (un fallo no gasta cuota). Mini 10, Pro 50,
Max 130 créditos al día; la API v1 comparte la misma cuota. **S15b (U1):** cuando se
acaban los del día se gasta 1 crédito de paquetes (`licenses.ai_credits`, UPDATE
condicionado, nunca baja de 0) y se devuelve si la IA falla; el 429 solo sale sin
créditos del día ni de paquetes.

| Status | Body | Cuándo |
|--------|------|--------|
| 200 | informe (`{ analysis_id, kind, title, report, health, actions, … }`), `{ notes }` (folder_map) o `{ invoices }` | Éxito |
| 400 | `{ error: "invalid_input", message }` | Tipo o datos no válidos |
| 429 | `{ error: "license_daily_limit_reached", message }` | Sin créditos del día ni de paquetes |
| 500 | `{ error: "ai_not_configured", message }` | Ningún proveedor configurado |
| 502 | `{ error: "ai_provider_error" \| "ai_empty_response" \| "ai_bad_output", message }` | Fallaron todos los proveedores o el informe salió vacío (no gasta cuota) |
| 503 | `{ error: "ai_quota_exceeded", message }` | Tope global de gasto de IA del día (`utils/aiBudget.js`) |

Con `job` (varias llamadas que cuentan como un solo crédito, p. ej. una carpeta), si falla una llamada y otra anterior ya había
salido bien, el crédito no se devuelve: el error lleva entonces `credit_used: true` y su `message` lo dice (S24).

El asistente (`POST /api/chat`) usa `CHAT_PROVIDERS` y su propio límite por minuto (`CHAT_PER_MINUTE`).

---

## 2.5. Historial de análisis (`/api/analyses`)  *(auth: Bearer, scoped por licencia)*

Todo se scopea por `req.license.id` (de la sesión); el frontend **no envía**
`license_id`. `Historial`/`Informes` comparten `components/HistoryBrowser.jsx`.

### `GET /api/analyses`
Lista **ligera** (sin `result_html`), más recientes primero.
**200:** `{ analyses: [ { id, kind, title, prompt_chars, created_at }, ... ] }`.
`created_at`: UTC `YYYY-MM-DD HH:MM:SS`.

### `GET /api/analyses/:id`
Análisis completo.
**200:** `{ id, kind, title, result_html, prompt_chars, created_at }`.

| Status | Body | Cuándo |
|--------|------|--------|
| 400 | `{ error: "invalid_id" }` | `:id` no es entero |
| 404 | `{ error: "not_found" }` | No existe, O existe pero es de otra licencia (sin leakage) |

### `PATCH /api/analyses/:id`  *(renombrar)*
Cuerpo `{ title }` (1–120 caracteres; los espacios repetidos se juntan).
**200:** `{ id, title }`. **400** `invalid_id` / `invalid_title`. **404** `not_found` (no existe o es de otra licencia).

### `DELETE /api/analyses/:id`  *(borrar)*
Borra el análisis y su plan de acción. **No devuelve cuota** (el uso del día se cuenta aparte).
**200:** `{ success: true, id }`. **400** `invalid_id`. **404** `not_found`.
La web pide confirmación antes de borrar.

> **Seguridad frontend:** renderizar `result_html` SIEMPRE con `sanitizeAiHtml`
> (`middleware/sanitize.js`), nunca `dangerouslySetInnerHTML` directo.

---

## 2.6. Perfil de empresa (`/api/profile`)  *(auth: Bearer, scoped por licencia)*

1 fila por licencia; scoped por sesión. **Shape camelCase** (el del hook):
`companyName`, `sector`, `size`, `mainExpenses` (array), `onboardingCompleted`,
`welcomeCardDismissed`. El backend mapea snake_case internamente.

### `GET /api/profile`
Perfil; si no existe → **vacío con 200** (no 404).
**200:** `{ profile: { companyName:"", sector:"", size:"", mainExpenses:[], onboardingCompleted:false, welcomeCardDismissed:false } }`

### `PUT /api/profile`
Upsert con **merge parcial**: un campo omitido no se vacía; solo se sobreescribe
con un valor **válido**. **Body (partial):** `{ companyName?, sector?, size?,
mainExpenses?, onboardingCompleted?, welcomeCardDismissed? }`.

**Validación server-side:** `companyName` → texto saneado (`sanitizeFreeText`,
máx 120). `sector` → enum de `OnboardingModal` (Comercio/Hostelería/Salud/Legal/
Construcción/Tecnología/Consultoría/Diseño/Educación/Otro; fuera → omitido).
`size` → `solo/2-5/6-20/20+`. `mainExpenses` → filtrados por enum (Alquiler/
Personal/Proveedores/Marketing/Suministros/Tecnología/Transporte/Otro, máx 8).
Booleanos → booleans.

**200:** el perfil persistido (mismo shape). `400 invalid_body` / `400 empty_profile`.

> **Frontend:** `load` al montar (`loading` hasta que cae); `updateProfile(partial)`
> hace PUT **debounced 600 ms acumulando partials** (un PUT por ventana, no por
> tecla; campos distintos de la misma ventana van juntos). `loading` evita el
> flash del `OnboardingModal` en usuarios ya registrados.

---

## 3. Pagos (`/api/payments`)

### `GET /api/payments/plans`  *(público, sin auth)*
Catálogo público de planes — **única fuente de precios del frontend** (anti-drift).
`Pricing.jsx` lo fetcha al montar.

**200:**
```json
{
  "plans": [
    { "id": "mini", "name": "Mini", "price_eur": 5, "quota": 10, "trial": true },
    { "id": "pro",  "name": "Pro",  "price_eur": 20, "quota": 50, "trial": false },
    { "id": "max",  "name": "Max",  "price_eur": 50, "quota": 130, "trial": false }
  ],
  "credit_packs": [
    { "id": "pack50",  "credits": 50,  "price_eur": 5 },
    { "id": "pack220", "credits": 220, "price_eur": 20 },
    { "id": "pack550", "credits": 550, "price_eur": 50 }
  ]
}
```
`quota` = créditos de IA al día del plan (1 crédito = 1 análisis o lectura de
facturas con IA). `credit_packs` (S15b): paquetes de pago único que no caducan.
`price_eur` sale de `PLAN_PRICE_{MINI,PRO,MAX}_EUR` (defaults 5/20/50). La `quota`
(10/50/130) es decisión de producto, no env-driven.

### `GET /api/payments/config`  *(público, sin auth)*  — S18
Clave publicable de Stripe para montar el **pago integrado** (Stripe Embedded
Checkout) en la web. El frontend la pide en el momento (no va en el build).

**200:** `{ "publishable_key": "pk_live_..." }` — sale de `STRIPE_PUBLISHABLE_KEY` solo
si empieza por `pk_test_` o `pk_live_`. Si falta, está vacía o tiene otra cosa (p. ej. una
`sk_…`/`rk_…` puesta por error) → `{ "publishable_key": null }`: nunca devuelve una clave
secreta. Con `null` el frontend usa la redirección.

### Pago integrado: `embedded: true`  — S18
`create-checkout`, `credit-checkout` y `resume-checkout` aceptan `embedded: true`
(**solo el booleano**; `"true"`, `1`… se tratan como redirección) en el body. Entonces la
Checkout Session se crea con `ui_mode=embedded` y `return_url` (la misma URL que su
`success_url`: `/reveal?session_id={CHECKOUT_SESSION_ID}`, `/app/configuracion?s=plan&credits=ok`
o `/login?resumed=1`) en lugar de `success_url`/`cancel_url`, y la respuesta es
`200 { client_secret }` (se monta con Stripe.js `initEmbeddedCheckout`). Sin `embedded`
responden `{ checkout_url }` exactamente como siempre. Validaciones, límites, errores,
auditoría y metadatos son idénticos en los dos modos.

### `POST /api/payments/stripe/create-checkout`  *(público)*
Crea una Checkout Session en modo **suscripción** mensual, **solo con tarjeta**
(`payment_method_types[0]=card`; los paquetes de créditos mantienen los métodos dinámicos).

**Body:** `{ email?, plan: "mini" | "pro" | "max", locale?, embedded?, buyer?: "business" | "consumer", start_now?: true }`

**`buyer` (S24)**: si contrata para su actividad o como particular; lo pregunta `/pago`. Un particular tiene que pedir
expresamente que el servicio empiece ya (`start_now: true`, su casilla de `/pago`): así, si desiste, paga los días que lo haya
usado (arts. 98.8 y 108 del RDL 1/2007). Va en los metadatos de la sesión y de la suscripción, y el webhook lo guarda en
`licenses.buyer`. Sin `buyer` la cuenta queda sin ese dato y se trata como de un negocio.

**`email` es opcional (S18d).** La página de pago `/pago/<plan>` crea la sesión nada más
entrar, sin email, para que el formulario de Stripe (que tarda unos segundos en arrancar)
ya esté cargando mientras se lee la página; el email lo pide el propio formulario de Stripe.
Sin `email` (o vacío/`null`) la sesión se crea **sin** `customer_email` ni
`metadata[email]`/`subscription_data[metadata][email]`, en los dos modos (incrustado y
redirección); el webhook toma el email de `customer_details.email`. Si llega, se valida
(`400 invalid_email` si no es válido o no es texto) y se manda como `customer_email` y en los
metadatos como siempre. Todo lo demás (plan, trial, solo tarjeta, `locale`, límites) es igual.

| Status | Body | Cuándo |
|--------|------|--------|
| 200 | `{ checkout_url: "https://checkout.stripe.com/..." }` | El frontend va a esa URL (en `/pago`, con `location.replace`, para que «atrás» desde Stripe no vuelva a `/pago`; en los packs y la cuenta bloqueada, con `window.location.href`) |
| 200 | `{ client_secret }` | Con `embedded: true` (pago integrado, S18) |
| 400 | `{ error: "invalid_email" }` | Se envió un `email` no válido (sin `email` no es un error) |
| 400 | `{ error: "invalid_plan" }` | `plan` no está en `VALID_PLANS` (**Deuda I** — antes se coaccionaba a mini; ahora 400 ANTES de tocar Stripe) |
| 400 | `{ error: "invalid_buyer" \| "start_now_required" }` | `buyer` no es `business` ni `consumer` / un particular sin `start_now: true` (S24) |
| 500 | `{ error: "stripe_not_configured" }` | Falta `STRIPE_SECRET_KEY` |
| 500 | `{ error: "stripe_price_not_configured" }` | Falta `STRIPE_PRICE_<PLAN>` (**Deuda B** — price_id no configurado) |
| 502 | `{ error: "stripe_error" }` | Stripe devolvió error |
| 500 | `{ error: "internal_error" }` | Excepción |
| 429 | `{ error: "rate_limited" }` | **Rate-limit propio** (6 req/min por IP desde S18d, antes 10; el mismo contador que `resume-checkout`) — defensa en profundidad sobre el limiter general (**auditoría 2026-09**) |

El plan **mini** lleva `subscription_data[trial_period_days]=14` (tarjeta
obligatoria, no cobra al instante; cobra el día 14). pro/max sin trial. Una
tarjeta que ya tuvo trial (misma `card.fingerprint`, aunque cambie el email o se
borre la cuenta) no repite: el webhook acaba la prueba en el acto y se cobra el
primer mes. Si Stripe no contesta en ese momento, la cuenta se crea igual y se
vuelve a mirar cada hora mientras dure la prueba (S24). Si se
abandona el pago, Stripe vuelve a `/pricing?plan=<id>&cancelled=true`
(`/en/pricing` en inglés), y la web redirige a la página de pago `/pago/<id>`
(`/en/pago/<id>`) con el aviso de pago cancelado (S18b). El
`line_items[0][price]` referencia el **price_id estable** de Stripe
(`STRIPE_PRICE_*`) — no `price_data` efímero.

### `POST /api/payments/stripe/create-portal-session`  *(auth: Bearer, requireLicense)*
Sesión del **Stripe Customer Portal**: tarjeta, facturas y cancelar a fin de
periodo. **El cambio de plan NO está en el Portal** (se hace con `change-plan`).

| Status | Body | Cuándo |
|--------|------|--------|
| 200 | `{ url: "https://billing.stripe.com/..." }` | El frontend redirige |
| 400 | `{ error: "not_stripe_customer", message }` | Sin `stripe_customer_id` (legacy) |
| 500 | `{ error: "stripe_not_configured" }` | Falta la key |
| 502 | `{ error: "stripe_error" }` | Error de Stripe |

> **Configuración del Portal (en Stripe, no en código):** `subscription_update`
> y `customer_update` (cambiar el email) **desactivados**; `payment_method_update`, `invoice_history` y
> `subscription_cancel` (`at_period_end`) activados.

### Modelo de cobro (S15b)
Cualquier cambio de plan (subida o bajada) cobra **hoy el precio completo** del
plan nuevo y empieza un **periodo nuevo de un mes** desde hoy; sin prorrateos ni
devoluciones. Si el cobro falla, el plan no cambia. Cambiar durante el trial acaba
el trial y cobra hoy. Cancelar mantiene el acceso hasta el fin del periodo pagado.
Si se rechaza el cobro de una renovación, la suscripción se para y la cuenta queda
bloqueada hasta pagar un plan nuevo (`resume-checkout`).

### `GET /api/payments/stripe/change-plan/preview?plan=<id>`  *(auth: Bearer, requireLicense)*
Aviso previo, sin tocar Stripe.

| Status | Body | Cuándo |
|--------|------|--------|
| 200 | `{ plan, current_plan, amount_eur, ends_at, ends_trial, cancel_at_period_end }` | `ends_at` = misma fecha del mes siguiente |
| 400 | `{ error: "invalid_plan" \| "not_stripe_customer" }` | Plan desconocido / licencia sin suscripción |
| 409 | `{ error: "same_plan" }` | Ya tiene ese plan |

### `POST /api/payments/stripe/change-plan`  *(auth: Bearer, requireLicense)*
**Body:** `{ plan }`. Actualiza la suscripción con el precio nuevo y
`billing_cycle_anchor=now`, `proration_behavior=none`,
`payment_behavior=error_if_incomplete` (+ `trial_end=now` si está en trial).

| Status | Body | Cuándo |
|--------|------|--------|
| 200 | `{ success: true, plan, amount_eur, current_period_ends_at }` | Cobrado y cambiado |
| 402 | `{ error: "payment_failed" }` | Tarjeta rechazada: **el plan no cambia** |
| 409 | `{ error: "same_plan" \| "subscription_not_active" }` | Mismo plan / suscripción no activa |
| 409 | `{ error: "change_in_progress", message }` | Hay otro cambio, a otro plan, en marcha en esta cuenta (S24) |
| 400 / 500 / 502 | `invalid_plan`, `not_stripe_customer` / `stripe_not_configured`, `stripe_price_not_configured` / `stripe_error` | |

El mismo cambio nunca se cobra dos veces (S24): dos peticiones a la vez comparten el resultado; la llamada a Stripe lleva
`Idempotency-Key`, así que repetirla tras un corte no cobra otra vez; y si la suscripción ya está en ese plan (el cambio se hizo,
pero no llegó la respuesta), solo se pone al día la cuenta.

### `POST /api/payments/stripe/cancel`  *(auth: Bearer, requireLicense)*
`cancel_at_period_end=true` en Stripe → `200 { success, cancel_at_period_end: true, current_period_ends_at }`.
`400 not_stripe_customer` · `500 stripe_not_configured` · `502 stripe_error`.

### `GET /api/payments/credits`  *(auth: Bearer, requireLicense)*  — S15b (U1)
`200 { balance, can_buy, packs: [{ id, credits, price_eur }], purchases: [{ pack, credits, amount_cents, currency, created_at }] }`.
`balance` = créditos de paquetes que quedan (no caducan). `can_buy` = tiene un plan activo.

### `POST /api/payments/stripe/credit-checkout`  *(auth: Bearer, requireLicense)*  — S15b (U1)
**Body:** `{ pack: "pack50" | "pack220" | "pack550", locale?, embedded? }` → `200 { checkout_url }`
(o `{ client_secret }` con `embedded: true`)
(Checkout `mode=payment` con el Price `STRIPE_PRICE_PACK_<créditos>` y
`metadata { kind: "credit_pack", pack, license_id }`; junto al botón de pagar,
`custom_text.submit.message` dice en el idioma de `locale` cuántos créditos se compran y
que no son reembolsables; a quien contrató como particular, que si desiste en 14 días se le
devuelven los que no haya gastado, S24). Vuelve a
`/app/configuracion?s=plan&credits=ok` (o `credits=cancelled`). Los créditos los suma
el webhook `checkout.session.completed` (o `checkout.session.async_payment_succeeded`)
una sola vez por sesión, nunca este endpoint.
`400 invalid_pack` · `403 plan_required` (sin plan activo) · `429 rate_limited` ·
`500 stripe_not_configured | stripe_price_not_configured` · `502 stripe_error`.

### `POST /api/payments/stripe/resume-checkout`  *(auth: Bearer = `resume_token` del login)*
**Body:** `{ plan, locale?, embedded? }`. Solo para cuentas bloqueadas por impago o a las que se les acabó el plan (S24). Checkout
del plan elegido (sin trial, se cobra hoy) para el **mismo cliente**; al pagarse,
`checkout.session.completed` (con `metadata.resume_license_id`) reactiva la misma
licencia. Stripe vuelve a `/login?resumed=1` (o `?resume_cancelled=1`).

| Status | Body | Cuándo |
|--------|------|--------|
| 200 | `{ checkout_url }` | Redirigir |
| 200 | `{ client_secret }` | Con `embedded: true` (pago integrado, S18) |
| 401 | `{ error: "session_invalid" }` | Token caducado (2 horas desde el login, S24) o inexistente |
| 409 | `{ error: "not_blocked" }` | La cuenta no está bloqueada por impago |
| 400 / 429 / 500 / 502 | `invalid_plan` / `rate_limited` / `stripe_*` | |

### `GET /api/payments/stripe/reveal?session_id=...`  *(público, sin auth)*
Página `/reveal` al volver de Checkout (el `session_id` es URL-secreta que Stripe
solo entrega al navegador del comprador).

| Status | Body | Cuándo |
|--------|------|--------|
| 200 | `{ key, email, plan, trial, trial_ends_at, blocked }` | El webhook ya creó la licencia (`active`). `trial=true` → hoy no se ha cobrado. `blocked=true` → la cuenta nació bloqueada (tarjeta que ya tuvo trial y el primer cobro falló): al entrar se paga un plan |
| 400 | `{ error: "missing_session_id" }` | Falta el parámetro |
| 404 | `{ error: "not_found" }` | Webhook aún no llegó, o id inexistente |
| 410 | `{ error: "already_revealed", email }` | La clave ya se mostró (se tolera repetir 2 min tras la primera vez) |

### Rutas retiradas (PayPal / Coinbase / Revolut)
`/api/payments/{paypal,coinbase,revolut}/*` **ya no existen** → `404 not_found`.
El frontend **no debe** tener botones de PayPal/Coinbase/Revolut.

---

## 3 bis. Desistir del contrato (`/api/withdrawal`)  — S24

Quien contrata **como particular** puede desistir en 14 días naturales desde que contrata (alta, cambio de plan, volver a pagar una
cuenta bloqueada o comprar un paquete); si el último día no es hábil, el plazo acaba el siguiente que lo sea. Paga los días del plan
ya empezados y los créditos que haya gastado, y se le devuelve el resto. **Un negocio no tiene este derecho**: cancela cuando quiera
y sigue hasta el fin del mes pagado. Cuenta como negocio quien ha emitido alguna factura con Nokfi (las de prueba no), aunque al pagar
dijera que era un particular: si cree que es un error, manda el formulario y lo decide el dueño de Nokfi. La página es `/app/desistir`. Importes en céntimos.

| Endpoint | Auth | Respuesta |
|----------|------|-----------|
| `GET /api/withdrawal/info?lang=` | público | `{ info: [{ title, text: [párrafos], form? }] }`: su derecho y el modelo de formulario, con el texto oficial en es, en, fr, de, it y pl |
| `GET /api/withdrawal` | Bearer | `{ buyer, email, contracts: [{ id, plan?, credits?, since, until, refund, payments }] }`: de qué puede desistir. `id` = `plan` o `pack-<compra>`; `payments: [{ kind, paid, used, total }]`; `refund` y `payments` son `null` si Stripe no contesta |
| `POST /api/withdrawal` | Bearer | `{ contract, name, lang }` → `200 { reference, contract, email, created_at, refund_by, refund, payments }`. Desiste en el momento: con `plan` se para la suscripción, la cuenta queda `expired`, se cierran las sesiones y entran también los paquetes sin gastar que sigan en plazo; con un paquete, solo se quitan sus créditos. Un doble clic cuenta una sola vez |
| `POST /api/withdrawal/request` | público, 5/h por IP | `{ contract: "plan" \| "pack", name, email, lang }` → `200 { received: true }`, siempre igual, exista o no la cuenta. Se apunta y se avisa por email a esa dirección y a Nokfi; no toca la cuenta |

Errores: `400 name_required`, `400 invalid_email` (formulario), `409 withdrawal_closed` (fuera de plazo o no es de un particular),
`429 rate_limited`. En cada desistimiento salen dos emails: el acuse, con lo que ha dicho, la fecha y la hora, y el aviso a Nokfi con la
cifra exacta y el enlace al cobro. **El dinero no se devuelve solo**: se hace en el panel de Stripe, y el informe diario lo recuerda
hasta que `charge.refunded` (o la comprobación de cada hora) dice que está devuelto. Lo que falle se repite cada hora.

---

## 4. Webhooks (`/api/webhooks`) — el frontend NUNCA llama a estas rutas

`POST /api/webhooks/stripe` — llamada exclusivamente por Stripe. Requiere body
RAW para verificar la firma **HMAC-SHA256** (`verifyStripeSignature`, replay
±5 min; si la cabecera trae varias firmas `v1`, porque se está cambiando el secreto, basta con
que valga una). Procesa estos eventos (los 8 tienen que estar activados en el endpoint LIVE):

- `checkout.session.completed` → alta de suscripción, crea la licencia (con
  `metadata.resume_license_id`: reactiva la cuenta bloqueada, sin licencia nueva).
  El email de la licencia sale de `customer_email`, `metadata.email` o, si la sesión se
  creó sin email (página `/pago`, S18d), de `customer_details.email` (lo que escribió el
  comprador en el formulario de Stripe), recortado y en minúsculas
- `checkout.session.async_payment_succeeded` → paquete de créditos pagado con un método que tarda
- `invoice.paid` → renovación (o primer cobro real tras el trial); limpia
  `trial_ends_at` solo si `amount_paid > 0`. El 1er `invoice.paid` del trial
  (`billing_reason='subscription_create'`, 0€, sin `invoice.subscription`) se
  trata como **no-op reconocido** (`processed:true`, audit `INVOICE_PAID_TRIAL_OPEN_NOOP`)
  — nunca crea/finiquita una licencia por error (Deuda K)
- `customer.subscription.updated` → cambio de plan / cancelación / `trialing→active`
- `customer.subscription.deleted` → suscripción finiquitada → `expired`, sesiones cerradas
- `invoice.payment_failed` → renovación (o primer cobro tras el trial) rechazada →
  cuenta bloqueada (`blocked_reason='payment_failed'`, `suspended`), sesiones
  cerradas, la suscripción se cancela ya en Stripe y la factura se anula. Solo se
  reactiva pagando un plan nuevo (`resume-checkout`)
- `charge.dispute.created` → chargeback → revocación y se para la suscripción, para no cobrar más (S24); si el cobro es de un paquete de créditos, solo se retiran los créditos de ese paquete (sin bajar de 0, una sola vez aunque Stripe repita el evento) y la cuenta sigue activa
- `charge.refunded` (S24) → una devolución hecha en el panel de Stripe. Si es de un desistimiento, se apunta como devuelto. Si es
  **entera** y del último cobro del plan, se para la suscripción y la cuenta queda `expired`; entera y de un paquete, se quitan los
  créditos que queden de esa compra. Una **parte**, o el cobro de otro mes, solo queda apuntada: la cuenta sigue igual

Al reanudar una cuenta que mientras tanto se ha borrado o revocado, o que ya se había reanudado con otro pago, la suscripción nueva
se para y el cobro sale en el informe diario para devolverlo a mano (S24).

Los webhooks `paypal`/`coinbase`/`revolut` se retiraron → `404`.

> **Idempotencia:** `recordPaymentEvent` guarda (provider, event_id) con
> `processed`. Un evento con `processed=1` ya fue tratado (`duplicate`). Un
> `invoice.paid` o `customer.subscription.updated` que llega antes que la licencia
> queda `processed=0` y se responde **`503 { error: "event_pending" }`** para que
> Stripe lo reintente (solo durante 6 h desde que Stripe creó el evento; una
> suscripción ya `canceled` no se reintenta). El mismo evento dos veces a la vez se
> trabaja una sola vez y los dos reciben la misma respuesta (S24).
>
> **Orden (S24):** Stripe no manda los eventos en orden. Uno más viejo que el último aplicado a la cuenta
> (`licenses.stripe_event_at`; para el cobro, `paid_event_at`) no cambia el plan ni la bloquea.

---

## 5. Panel admin (`/api/admin`) — app separada

Todas requieren `Authorization: Bearer <ADMIN_SECRET>`. Frontend de administración
= **app separada**, nunca el mismo bundle ni el flujo de auth de usuario.

**Errores transversales:** `500 admin_not_configured` (y en `NODE_ENV=production`
el backend **no arranca** si `ADMIN_SECRET` ≤ 32 chars) · `401 auth_required` ·
`401 invalid_credentials` (comparación en tiempo constante).

| Endpoint | Método | Body / Query | Éxito | Errores específicos |
|----------|--------|--------------|-------|---------------------|
| `/api/admin/stats` | GET | `?period=30` | `{ licenses, activations, revenue, daily_series, recent_events, billing }` | `500 internal_error` |
| `/api/admin/licenses` | GET | — | `[ {licencia} ]` | `500 internal_error` |
| `/api/admin/licenses/:id` | GET | — | `{licencia}` con `two_factor: { enabled, since }` (S24) | `404 not_found` |
| `/api/admin/licenses` | POST | `{ email, plan?, notes?, notify?, password? }` | `201 {licencia}` | `400 invalid_email`, `400 weak_password` |
| `/api/admin/licenses/:id` | PUT | `{ status?, plan?, notes?, email? }` | `200 {licencia}`; con `status: "revoked"` se para también su suscripción de Stripe y lleva `subscription_stopped` (`false` = Stripe no ha contestado: repítelo) (S24). Con otro `email` se cierran sus sesiones y dejan de valer los enlaces y códigos pedidos con el de antes (S24) | `404`, `400 invalid_status\|plan\|email` |
| `/api/admin/licenses/:id` | DELETE | — | `{ success: true }`. Borra la cuenta entera, como desde Configuración: suscripción y cliente de Stripe, documentos, datos y su email en los registros (S24) | `404`, `500`, `502 stripe_error` (no se borra nada) |
| `/api/admin/licenses/:id/reset-password` | POST | — | `{licencia}` (limpia pass+sesiones+enlaces pendientes) | `404`, `500` |
| `/api/admin/licenses/:id/set-password` | POST | `{ password }` | `{licencia}` (limpia sesiones+enlaces pendientes, S24) | `404`, `400 weak_password` |
| `/api/admin/licenses/:id/two-factor-off` | POST | — | `{licencia}` con `two_factor`. Quita la verificación en dos pasos y avisa al dueño por email (S24) | `404`, `409 two_factor_off` (no la tenía) |
| `/api/admin/audit-log` | GET | `?limit=50` (máx 200) | `[ {evento} ]` | `500` |

Notas:
- `status`: `active | suspended | revoked | expired`.
- `plan`: `mini | pro | max` (`basic` histórico no se acepta en escritura).
- Licencia creada por admin → `billing_model='legacy'`.
- `PUT status='revoked'` limpia sesiones + email de revocación.
- `reset-password` (soporte) limpia contraseña+sesiones, sin límite 1/año.
  `set-password` pone una contraseña; desde la S24, como cuando la cambia su dueño, cierra las sesiones de antes.
  **Ninguna de las dos quita la verificación en dos pasos**: solo `two-factor-off`, y antes hay que comprobar quién lo
  pide ([`deploy.md`](deploy.md) §6).
- `stats` incluye `billing: { subscription, legacy, trialing, paying_subscribers,
  mrr_eur }` desde Fase 3.

---

## 6. Comportamiento común de `requireLicense`

Aplica a `/api/proxy/ai`, `/api/analyses`, `/api/profile`,
`/api/payments/stripe/create-portal-session`.

| Status | Body | Significado |
|--------|------|-------------|
| 401 | `{ error: "auth_required" }` | No hay token → logout |
| 401 | `{ error: "session_invalid" }` | Token expirado/inexistente → logout |
| 401 | `{ error: "license_not_found" }` | Caso raro → logout |
| 403 | `{ error: "license_inactive" }` | Suspendida/revocada/expired → pantalla específica, NO login normal |

**`requireConfirmed` (S24)**, detrás de `requireLicense` en `POST /api/keys` y `GET /api/me/export`: si hace más de 10 minutos que se
puso la contraseña en esa sesión (entrar cuenta), `403 { error: "confirm_required" }`. La web la pide, llama a
`POST /api/security/confirm` y repite la petición (`middleware/api.js`).

> Ya **no** existe `device_mismatch` (era del modelo fingerprint, eliminado).
> Centralizar este manejo en un interceptor único del cliente HTTP.

---

## 8. Libro, impuestos y panel  *(auth: Bearer)*

| Ruta | Qué hace |
|---|---|
| `GET/POST /api/ledger`, `PATCH/DELETE /api/ledger/:id` | Libro de facturas recibidas y emitidas (base, IVA, IRPF, total, cobro y su fecha `paid_at`). Fechas reales (`2026-02-30` → 400); la retención se guarda en positivo; un `paid_at` vacío sobre un apunte que sigue cobrado no borra su fecha de cobro. `GET` devuelve además `truncated` (S24: hay más de 5.000 apuntes en ese periodo y solo salen los 5.000 más recientes) y `has_any` (el libro tiene apuntes aunque el periodo pedido no tenga ninguno). **S20, gastos metidos tarde (art. 99 LIVA)**: `vat_period` (`'2026-Q2'`, opcional, solo en gastos) es el trimestre en que se desgrava el IVA; `null` = el de la fecha de la factura. Va desde el trimestre de la factura hasta el actual; si no, `400 invalid_input` con `field: 'vat_period'` (también en un ingreso, al crearlo o al editarlo; si un gasto pasa a ingreso, se borra). Al editar solo se comprueba si cambian el trimestre o la fecha. `POST` devuelve además `late_vat`: `[{ index, suggested_vat_period }]` con los gastos de un trimestre cuyo 303 ya venció y sin `vat_period` (se propone el trimestre actual). `GET ?from&to` devuelve `vat_moved_in`: el IVA de los gastos con fecha fuera del periodo que se desgravan en él (0 sin `from` y `to`), para que la pantalla del libro cuadre con el 303 |
| `GET /api/finance/taxes` · `PUT /api/finance/reserve` | 303 (descontando la cuota a compensar de trimestres anteriores del año: `vat.previous_compensation`) y 130 del trimestre desde el libro; lo apartado para Hacienda. El IVA de un gasto con `vat_period` cuenta en ese trimestre (no en el de su fecha); el 130 no cambia (es acumulado por fecha). S24: `paid` dice si está marcado como pagado |
| `GET /api/finance/receivables` · `POST /api/finance/receivables/:id/claimed` · `POST /api/finance/collection-email` | Cobros pendientes (con `auto_stage`, el último aviso de 3, y `last_claim`, el día) y email de reclamación (amable, firme, formal; sin `tone`, amable). La IA sabe si es el primer aviso o cuántos se han enviado; la web lo redacta solo al pulsar «Redactar el email». `claimed` (S24): el dueño dice que lo ha enviado; cuenta como el aviso que tocaba y nadie más escribe a ese cliente por esa factura en 14 días. `409 already_paid` |
| `GET /api/finance/leaks` · `POST/DELETE /api/finance/leaks/dismiss` | Fugas de dinero (suscripciones, subidas de proveedores…) |
| `GET /api/finance/forecast` · `PUT /api/finance/tax-paid` · `GET /api/finance/benchmark` | Previsión de caja, impuesto ya pagado y comparación con el sector. S24: `GET` devuelve `tax_to_pay` (`{ year, quarter, due_date, amount, paid }` o `null`), el trimestre ya acabado cuyo plazo sigue abierto. `tax-paid` `{ year, quarter, paid, deduct? }` lo marca (o lo deshace con `paid: false`): la previsión deja de restarlo; con `deduct: true` lo resta del saldo guardado, porque aún no lo contaba → `{ success, cash_balance }`. Otro trimestre → `409 not_payable` |
| `GET /api/finance/calendar?year=` | Calendario fiscal (`utils/fiscalCalendar.js`; la web pública usa una copia en `frontend/src/utils/fiscalCalendar.js`, comprobada con `npm run check:seo`) |
| `GET /api/dashboard` | Resumen del panel de inicio. S21: lleva `approvals` (lo que espera el sí del dueño, §13 bis) y `automations` (`{ on, issues }`, §9 bis) |
| `GET /api/bank` · `POST /api/bank/import` · `POST /api/bank/confirm` · `POST /api/bank/:id` · `DELETE /api/bank` | **S21, extracto del banco.** El archivo se lee en el navegador; aquí llegan solo fecha, importe y concepto. `GET` → `{ movements, counts, from, to, balance }`, cada movimiento con su `group` (`sure`, `doubt`, `already`, `missing`, `income`, `other`, `done` o `ignored`) y las facturas que pueden ser (`candidates`; `combo` si es un solo ingreso o pago por varias facturas de la misma empresa: S24, solo si hay una única combinación que suma exacto). `import` `{ movements: [{ date, amount, concept? }], balance?: { amount, date } }` (1 a 3.000) → 201 con `added`, `already_known` y `balance_updated`: subir dos veces lo mismo no lo duplica, un saldo más viejo no pisa al guardado y de un IBAN en el concepto quedan los 4 últimos. `confirm` `{ items: [{ id, ledger_entry_id }] }` (1 a 500) marca la factura como cobrada o pagada el día del movimiento; con un `combo`, `ledger_entry_ids` con todas las suyas → `{ confirmed, failed }` (`movement_not_open`, `entry_not_valid`). `/:id` `{ action: 'ignore' \| 'restore' }`. `DELETE` borra los movimientos; lo ya confirmado se queda |

## 9. Emisión de facturas (`/api/invoicing`, sesión 11)  *(auth: Bearer)*

Misma lógica para la app, la API v1 y el MCP (`services/invoicing`).

| Ruta | Qué hace |
|---|---|
| `GET/PUT /settings` | Datos de facturación del emisor, series y numeración |
| `GET/POST /customers`, `PATCH/DELETE /customers/:id` | Clientes |
| `GET/POST /invoices`, `GET /invoices/:id` | Listar, emitir (con rectificativas) y ver con eventos y registro VERI*FACTU |
| `POST /invoices/:id/cancel` · `POST /invoices/:id/status` | Anular (registro de anulación) · estado `rejected|accepted|paid|unpaid` |
| `GET /invoices/:id/pdf` · `GET /invoices/:id/xml?format=ubl|facturae|facturx|cii` | PDF con QR y factura electrónica |
| `POST /invoices/:id/send` | Enviar por email al cliente |
| `GET /verifactu`, `GET /verifactu/chain`, `POST /verifactu/retry`, `POST /verifactu/records/:id/resubmit` | Panel VERI*FACTU: registros encadenados (SHA-256), comprobación de la cadena y reintentos |
| `GET/POST /quotes`, `GET/PUT/DELETE /quotes/:id` | **S21, presupuestos.** El mismo cuerpo que una factura (`customer_id` o `customer`, `lines`, `irpf_rate`, `exemption`, `payment_method`, `iban`, `notes`, `lang`, `equivalence_surcharge`) más `valid_until` (30 días si no se manda). Número propio (`P2026-0001`), sin libro ni VERI*FACTU. Cambiar uno lo devuelve a `open` |
| `POST /quotes/:id/status` · `GET /quotes/:id/pdf` · `POST /quotes/:id/send` | `{ status: 'open' \| 'accepted' \| 'rejected' }` · PDF · `{ to?, message?, link? }`: lo manda al cliente con el PDF; con `link: true` (S22), también con un enlace para responder |
| `POST /quotes/:id/invoice` | Lo convierte en factura con fecha de hoy, **una sola vez** → 201 con la factura. Un presupuesto ya facturado no se cambia, borra ni factura otra vez: `409 quote_invoiced` |
| `GET/POST/DELETE /quotes/:id/deal` y lo que cuelga | **S22, el enlace del cliente**: ver §16 |
| `GET/POST /recurring`, `PATCH/DELETE /recurring/:id` | **S21, facturas que se repiten**, a partir de una emitida: `{ from_invoice_id, every_months: 1\|2\|3\|6\|12, next_date, end_date?, auto?, send?, descriptions? }`. `next_date`, desde mañana. `descriptions`, una por línea; `{mes}` se cambia por el mes. `auto: false` (por defecto) = ese día pregunta en Inicio y por email. `PATCH` admite además `active` (pausar o reanudar: no emite de golpe las de los meses en pausa). Errores: `409 not_repeatable` (rectificativa o anulada), `409 too_many` (200 por cuenta) |

Lo que una cuenta manda por email a otras personas (facturas, presupuestos, recordatorios de cobro, facturas pedidas a
proveedores, el trimestre a la gestoría…) comparte dos topes: 30 por hora y **50 al día (S24)**, que empieza a medianoche UTC.
Al pasar cualquiera de los dos, `429 send_rate_limited`; `message` dice cuál. También sale si entre todas las cuentas se
llega a lo que Nokfi puede mandar ese día. Los emails al propio dueño no cuentan ni se cortan. Sin servicio de email,
`503 email_unavailable`; si el envío falla, `502 email_failed`, y ese no gasta el tope del día.

`POST /invoices` admite **`Idempotency-Key`** (opcional, 1–255 caracteres; S15b T4): la web
manda una por intento de emitir o rectificar (la misma mientras no cambie la factura). Un
reintento con la misma clave y el mismo cuerpo devuelve la misma factura
(`Idempotent-Replayed: true`); con otro cuerpo, `422 idempotency_key_reused`; en curso,
`409 idempotency_in_progress`. Se guarda **30 días**, en un espacio propio (no se cruza con
las claves de la API v1), y solo si la respuesta es correcta.

Exención **N2** («No sujeta por reglas de localización») a un cliente con NIF de otro país de la UE (no ES ni XI): el PDF añade «Inversión del sujeto pasivo» en su idioma (art. 6.1.m del Reglamento de facturación; S20, `exemptionNote()` en `services/invoicing/pdf.js`). El XML (UBL/CII) sigue con la categoría `O`.

VERI*FACTU: `VERIFACTU_ENV=off|test|prod` (prod, además, `VERIFACTU_PROD_ENABLED=1`),
`VERIFACTU_LICENSES` (licencias con envío), certificado `VERIFACTU_CERT_PATH` +
`VERIFACTU_CERT_PASSWORD`, productor `VERIFACTU_PRODUCER_NAME` / `_NIF`. En producción
está **apagado**: los registros se generan y quedan pendientes, no se envían.

### 9 bis. Automatizaciones (`/api/automations`, S21)  *(auth: Bearer)*

Catálogo cerrado de recetas con interruptor, todas apagadas al principio. El motor las revisa cada 5 minutos y ningún
caso se hace dos veces.

| Ruta | Qué hace |
|---|---|
| `GET /` | `{ automations, history, approval_emails }`. Cada receta: `recipe`, `notify`, `enabled`, `mode`, `max_amount`, `params`, `limits` (mínimo, máximo y valor por defecto de cada parámetro), `last_run_at`, `done_30d`, `pending` e `issue` (`null` si funciona) |
| `POST /:recipe/preview` | `{ params?, mode?, max_amount? }` → el ensayo: qué habría hecho en los últimos 30 días (`items`, `count`, `total`, `notes`) y qué haría ahora (`now`). No envía ni guarda nada |
| `PUT /:recipe` | `{ enabled?, mode?, max_amount?, params? }`. Al apagarla, lo que esperaba el sí del dueño deja de esperar |

| Receta | Qué hace | Parámetros |
|---|---|---|
| `collect` | Reclama por email las facturas vencidas (hasta 3 avisos) | `days` 1-90 (7) |
| `send_invoice` | Envía cada factura a los 10 minutos de emitirla, si no se ha enviado a mano | — |
| `cash_alert` | Avisa al dueño si la caja va a bajar de una cifra | `threshold` (1.000), `days` 15-90 (30) |
| `bills_due` | Avisa al dueño de los pagos que vencen | `days` 1-30 (5) |
| `quarter_missing` | Avisa al dueño de las facturas que faltan antes de cerrar el trimestre | `days` 3-25 (15) |
| `quarter_send` | Manda el trimestre a la gestoría | `days` 3-25 (10) |

- `mode: 'ask'` (por defecto) pregunta cada vez; `'auto'` lo hace sola hasta `max_amount` (`null` = sin tope) y pregunta por
  encima. Lo que pregunta sale en Inicio y por email, y caduca a los 7 días (§13 bis, «Aprobar desde el email»). Las que
  solo avisan (`notify: true`) no preguntan.
- **S24**: a un email que puso una IA y el dueño no ha confirmado no se envía nada sin preguntar, tampoco en `'auto'`: el permiso lleva
  `summary.unconfirmed_email: true`. Vale para `collect`, `send_invoice`, las facturas que se repiten (se emiten en su fecha y solo se
  pregunta el envío, `auto_send_invoice`) y la reclamación automática de Cobros. Al decir que sí, esa dirección queda confirmada y lo
  siguiente va solo; un «no» vale para ese envío y esa dirección: si el dueño la corrige, sale a la nueva. Ver §13 bis.
- **S24**: lo que ya no cabe en el tope de emails (§9) no falla ni gasta intentos: espera y sale solo cuando vuelve a haber sitio. Una
  factura que se repite se emite en su fecha y su email sale después; si la aprueba el dueño, `result` lleva `sent: false` y `wait: true`.
- `issue.code`: `not_running` (más de dos horas sin revisarse), `email_failed`, `email_limit` (hoy ya no caben más emails; solo aquí),
  `interrupted`, `no_balance`, `balance_old`, `no_advisor`. En `GET /api/dashboard` sale además `not_sent`: una factura que se
  repite se emitió, pero su email no salió.
- Errores: `404 not_found` si la receta no existe; `400 invalid_input` con `field` (`enabled`, `mode`, `max_amount` o
  `params.<nombre>`).

### 9 ter. ¿Acerté? (`/api/decisions`, S22)  *(auth: Bearer)*

Cambios que apunta el dueño y su comparación con las facturas al mes, a los dos y a los tres meses. Importes sin IVA. No está en la API v1 ni en el MCP.

| Ruta | Qué hace |
|---|---|
| `GET /` | `{ decisions, accuracy, today, ready, clients }`. `ready.billed` y `ready.spent` dicen si hay datos en los 3 meses completos anteriores; `clients`, los que se pueden elegir en `lose_client` (`key`, `name`, `monthly`); `accuracy` es `null` con menos de 3 terminadas y, si no, `{ total, hits, bias }` |
| `POST /preview` | `{ kind, pct \| amount \| client, start_date?, expected_monthly? }` → `metric`, `baseline_monthly` (`_from`, `_to`), `suggested_monthly`, `expected_monthly`, `expected_total` (en tres meses), `cash_90` (cuánto cambia la caja a 90 días, `null` sin saldo) y `notes` (`few_months`). No guarda nada |
| `POST /` | Lo mismo y `label` (1 a 80 caracteres) → `201` con la decisión |
| `PATCH /:id` | `{ label?, expected_monthly? }`, solo mientras está en marcha |
| `DELETE /:id` | La borra |

- `kind`: `price_change` (`pct` de −100 a 200), `extra_income`, `hire`, `recurring_expense` y `one_off_expense` (`amount` mayor que 0) o
  `lose_client` (`client`: su `key`, NIF o nombre). En `hire` y `one_off_expense`, `expected_monthly` es obligatorio al guardar.
- `start_date`: hoy por defecto; de 30 días atrás a 90 adelante. Si es futura, se compara con los 3 últimos meses ya completos.
- Cada decisión lleva `steps` (`months` 1, 2 y 3, `date`, `reached`, `expected`, `change`, `no_data`), `verdict` (`hit`, `less`, `more` o `null`) y
  `hints` (`client_stopped`, `client_new`, `season`, `other_decision`). Las ventanas son meses naturales desde `start_date`, con el fin (`date`)
  fuera; si el mes no tiene ese día, su último día. A los tres meses pasa de `tracking` a `done` y su resultado ya no cambia.
- Errores: `400 invalid_input` con `field`; `404 not_found`; `409 not_enough_data` (con `metric`), `too_many` (50 en marcha) y `finished`.

### 9 quater. Modo vacaciones (`/api/away`, S22)  *(auth: Bearer; `/link/*`, público)*

Una ausencia del dueño: fechas, automatizaciones de esos días y persona que decide por él. No está en la API v1 ni en el MCP.

| Ruta | Qué hace |
|---|---|
| `GET /` | `{ today, limits, period, last, automations, auto_collections, owner_name }`. `period`: la preparada o en marcha, o `null`; `last`: la última terminada, durante 30 días |
| `POST /check` | Lo mismo que para crear, a medio rellenar → `{ checks, rehearsal }`. No guarda ni envía nada |
| `POST /` | `{ starts_on, ends_on, owner_name?, delegate?: { name, email, cap } \| null, automations?: { <receta>: { enabled?, mode?, max_amount? } } }` → `201`. Recetas: `collect`, `send_invoice` y `quarter_send`. `owner_name` es obligatorio con `delegate`. `invite_error` dice si no salió el email a la persona (se reintenta solo) |
| `PATCH /:id` | Cambia los campos que lleguen, solo antes de empezar. Con otro email, la persona tiene que aceptar de nuevo |
| `POST /:id/end` · `DELETE /:id` | «Ya he vuelto» (manda el resumen) · cancelar, preparada o en marcha |
| `POST /:id/resend` | Otro email para aceptar; el enlace anterior deja de valer |
| `POST /link/view` · `POST /link/answer` | **Públicas**, con el token de `/app/ausencia#<token>` en el cuerpo: `{ token }` y `{ token, accept }`. Devuelven `owner`, `name`, `starts_on`, `ends_on`, `cap` y `state` (`pending`, `accepted`, `declined`) |

- `starts_on`: de hoy a 120 días; 60 días de duración como mucho. Las fechas son días de España.
- `checks[].code`: `email_down`, `delegate_pending`, `delegate_declined`, `tax_due`, `bills_due`, `cash_low`, `no_balance`, `balance_old`,
  `approvals_waiting`, `recurring_due`, `quotes_expiring` y `collect_off`.
- La persona solo decide `auto_collect`, `auto_send_invoice`, `auto_issue` y `auto_issue_send` (automatizaciones) e `issue_invoice`,
  `add_ledger_entries` y `mark_entry_paid` (agentes), con importe y hasta `cap`; nunca una factura con otra cuenta (`summary.other_iban`)
  ni un envío a un email que puso una IA (`summary.unconfirmed_email`, S24).
  Sus emails cuentan en el tope de 10 al día.
- Errores: `400 invalid_input` con `field` (`delegate.email`, `automations.collect.max_amount`…); `404 not_found` y, en los enlaces,
  `away_link_invalid`; `409 away_exists`, `away_started`, `away_not_active`, `away_closed`, `away_no_invite` y `already_declined`;
  al reenviar, `429 send_rate_limited`, `502 email_failed` y `503 email_unavailable`.

### 9 quinquies. Ponle una meta (`/api/goals`, S22)  *(auth: Bearer)*

Cuánto quiere tener el dueño en el banco el último día de un mes. Una en marcha por cuenta. No está en la API v1 ni en el MCP.

| Ruta | Qué hace |
|---|---|
| `GET /` | `{ today, months, balance, goal, plan, last }`. `months`: los que se pueden elegir (`month`, `date`); `balance`: `amount`, `date` y `age` (días) o `null`; `goal`: `id`, `amount`, `month`, `on_date`, `ended`, `last_week`, o `null`; `last`: la última terminada (`status`, `closed_balance`) si no hay otra en marcha |
| `POST /check` | `{ amount, month }` (`"2027-06"`) → el plan. No guarda nada |
| `POST /` | Lo mismo → `201` con la respuesta de `GET /` |
| `PATCH /:id` · `DELETE /:id` | Cambia `amount` o `month` · la deja |
| `POST /:id/steps/:stepId/do` | «Hazlo»: reclama el cobro o recuerda el presupuesto. Si el permiso ya esperaba en Inicio, es ese mismo |
| `POST /:id/steps/:stepId/done` · `/skip` | «Hecho» (solo `cut`) · «No me interesa» |
| `POST /:id/close` | `{ balance }`, desde el día de la meta: guarda el saldo y la cierra |

- Plan: `projection`, `gap`, `lines` (`code`, `amount`, `est` si es una estimación; suman `projection`), `later_tax` (impuestos que se pagan después), `status`
  (`on_track`, `possible`, `unrealistic`), `reason` (`no_time`, `too_much`), `suggestion`, `losing`, `no_rhythm` y `steps`.
- `lines[].code`: `balance`, `since`, `owed`, `usual_income`, `fixed`, `usual_spend`, `taxes` y `future_irpf`.
- `steps[].kind`: `claim`, `quote`, `cut`, `sell` y `price`. `can_do`: lo puede hacer Nokfi. `need`: lo que falta (`email`, `invoice`, `answer`). `handled`: lo lleva
  «Reclamar cobros». `unconfirmed_email` (S24): la dirección a la que iría (`to`) la puso una IA y el dueño no la ha confirmado. Solo los tres
  primeros tienen `id` y `status` (`open`, `asked`).
- `last.status`: `reached`, `missed` o `unknown` (14 días sin saldo de esos días).
- Errores: `400 invalid_input` con `field` (`amount`, `month`, `balance`); `404 not_found`; `409 no_balance`, `goal_active`, `goal_closed`, `goal_ended`,
  `goal_not_ended`, `step_closed` y `not_yours`; al enviar, `429 send_rate_limited`, `502 email_failed` y `503 email_unavailable`.

## 10. Cuenta, desarrolladores y telemetría

| Ruta | Auth | Qué hace |
|---|---|---|
| `GET/POST /api/keys`, `GET /api/keys/summary`, `PATCH/DELETE /api/keys/:id` | Bearer | Claves de API: `nk_live_` (Pro y Max) y `nk_test_` (todos los planes). S24: crear una puede pedir la contraseña (`403 confirm_required`, §6) y, si es `nk_live_`, se avisa al dueño por email. Cada clave lleva `webhooks`: a dónde mandan datos los que dejó puestos y siguen activos (§12). Revocarla no los apaga; `DELETE /api/keys/:id?webhooks=off`, sí (`webhooks_off`, cuántos) |
| `GET /api/me/export` · `DELETE /api/me` | Bearer | Descargar todos mis datos · borrar la cuenta (RGPD). S20: la exportación incluye `oauth_connections` y `passports`; al borrar la cuenta, los pasaportes dejan de verificarse. S23: también `uploads`, los documentos subidos por la API y aún sin apunte (nombre, tipo, tamaño y fechas), y `events`, la lista de lo que ha pasado (§11). S24: `withdrawals`, los desistimientos, y en `account`, `buyer`, `contract_at` y `two_factor` (si la tiene y desde cuándo; ni el secreto ni los códigos). S24: sale entera, sin máximo de filas en ninguna lista (antes, 5.000 apuntes y 1.000 presupuestos), y se manda según se lee (sin `Content-Length`; si se rompe a medias, la conexión se corta). Añade `invoice_events`, `verifactu_records`, `credit_purchases`, `share_links`, `sessions` y `security_events`. La exportación puede pedir la contraseña (`403 confirm_required`, §6) |
| `/api/security/*` | Bearer | S24: verificación en dos pasos y lo que entra en la cuenta sin contraseña (abajo) |
| `/api/oauth/*` (request, connections) | Bearer | S20: pantalla de permiso y conexiones OAuth del MCP (§13 ter). S24: al conectar una app se avisa al dueño por email |
| `GET/POST /api/share`, `DELETE /api/share/:id` · `GET /api/shared/:token` | Bearer · público | Enlaces de solo lectura para la gestoría (la página `/compartido/:token` lleva `noindex`). Cada apunte lleva `vat_period` (S20; la página marca «IVA en 2T»). El token sale como `***` en el log de peticiones (URL y Referer) |
| `/api/quarter/*` · `GET /api/shared/:token/package` | Bearer · público | S21, uso de la app: cierre del trimestre (qué falta, pedir facturas, paquete, documentos en `/files/:entryId` y, los que aún no tienen apunte, `DELETE /loose/:id`). El segundo descarga el ZIP del trimestre con un enlace enviado a la gestoría (404 en los demás enlaces). S24: el ZIP se manda según se hace (sin `Content-Length`), de uno en uno por cuenta; si en 50 segundos no le llega el turno, `503 busy` con `Retry-After`. S23: `storage` cuenta también los documentos subidos por la API (`loose`: los que aún no tienen apunte) y `DELETE /files` los borra con los demás |
| `/api/dev/*` (webhooks, deliveries, calls, clients, jobs, playground, agents) | Bearer | Panel de Desarrolladores de la app. S20: `GET /api/dev/calls/stats?days=7\|30\|90&key_id=&mode=&client=` → `{ days, totals: { calls, errors, error_rate, avg_ms, p95_ms, per_day }, daily: [{ date, ok, errors }], top_paths, top_errors }` (días de España; los ids de las rutas se agrupan como `:id`). S24: en `GET /api/dev/webhooks`, `key` (`id`, `name`, `revoked`) es la clave que lo dejó puesto; `null`, el dueño |
| `POST /api/client-errors` | público, 20/min | Errores técnicos del frontend (`client_errors`). La tabla guarda como mucho 60 errores por minuto entre todas las fuentes (frontend y servidor) y 5.000 filas (se borran las más antiguas), y cada uno 30 días. S24: los tokens de los enlaces que lleguen en el mensaje o en la ruta se guardan como `***` |
| `POST /api/events` | público, 30/min | **Sesión 12**: `{ name: 'cta_trial'|'checkout_start'|'tool_use', path }` → recuento por día, evento y ruta en `web_events` (sin IP, sin user-agent, sin cookies). Sale en el informe diario. `checkout_start` (S18d) = **página de pago abierta**: `/pago/<plan>` lo manda una sola vez por visita, cuando el formulario de Stripe se monta (o se sale a la página de Stripe); no se repite al cambiar de idioma, con «Reintentar» ni al volver con «atrás». En el informe sale como «páginas de pago abiertas». 204 / 400 |
| `GET /api/geo` | público | País de la conexión (cabecera de Cloudflare) para el idioma inicial; no se guarda |

### Seguridad de la cuenta (`/api/security`, S24)
Configuración › Seguridad. Con sesión y `Cache-Control: no-store`. Donde se pide `password`: `401 invalid_credentials` y
`429 too_many_attempts`. Donde se pide `code`, vale de la app o de recuperación: `401 two_factor_invalid | two_factor_used`, y sin él,
`200 { two_factor_required: true }` (§1).

| Ruta | Body | Éxito | Errores propios |
|---|---|---|---|
| `GET /api/security` | — | `{ two_factor: { enabled, since, codes_left? }, keys, apps, webhooks }`: `codes_left`, los de recuperación que quedan; `keys` y `apps`, las que entran sin contraseña (las de prueba no cuentan); `webhooks`, los activos que dejó puestos una clave | |
| `POST /api/security/confirm` | `{ password }` | `{ success: true }`: esta sesión puede crear claves y descargar los datos durante 10 minutos | |
| `POST /api/security/email` | `{ password, code?, email }` | `{ success: true, email_change: { email } }`: manda un enlace al email nuevo y un aviso al de ahora, con otro para pararlo. No cambia nada hasta que se confirma (`/api/auth/email-link`, §1). Dos cuentas pueden tener el mismo email: si el nuevo ya existe, no se dice. `GET /api/security` enseña el que falta por confirmar en `email_change` | `400 invalid_email \| same_email`, `429 email_change_limit` (5 al día), `502 email_failed`, `503 email_unavailable` |
| `DELETE /api/security/access` | — | `{ success: true, keys, apps, webhooks }`: corta todas las claves `nk_live_` y todas las apps conectadas, y apaga los webhooks que dejaron puestos las claves | |
| `POST /api/security/two-factor/setup` | `{ password }` | `{ uri, secret, qr }`: el `otpauth://` para abrir la app del móvil, la clave para escribirla a mano y el QR (`data:image/svg+xml`). No protege nada todavía y caduca a los 10 minutos; pedirlo otra vez cambia la clave | `409 two_factor_on` |
| `POST /api/security/two-factor/enable` | `{ code }` | `{ success: true, codes }`: activada. Los 10 códigos de recuperación **solo salen aquí**. Se cierran las demás sesiones | `400 two_factor_invalid \| two_factor_expired`, `409 two_factor_on` |
| `POST /api/security/two-factor/codes` | `{ password, code }` | `{ success: true, codes }`: otros 10; los de antes dejan de valer | `409 two_factor_off` |
| `POST /api/security/two-factor/disable` | `{ password, code }` | `{ success: true }` | `409 two_factor_off` |

Es el estándar que entienden todas las apps (RFC 6238: SHA-1, 6 números, 30 segundos). Las claves de API y las apps ya conectadas no
piden nunca el código, y la pantalla lo dice.

**Avisos por email al dueño** (`utils/securityEmails.js`), en su idioma y sin enlaces ni botones (salvo el de un cambio de email, `utils/accountEmailMails.js`, que lleva el de pararlo): contraseña cambiada, clave de API creada,
app conectada, verificación activada o quitada (por él o por soporte), códigos de recuperación nuevos, código de recuperación usado (y
cuántos quedan), cinco fallos seguidos del código y un webhook que ha puesto una clave (§12).

## 11. API pública v1 (`/api/v1`)  *(auth: `Bearer nk_live_…` o `nk_test_…`)*

Para n8n, Make, Zapier o código propio. Límite `API_RATE_PER_MINUTE` (**120 por minuto y clave**; hasta la S23, 30) y
la cuota diaria de IA de la licencia. Cada respuesta con clave dice cómo va ese límite: `RateLimit-Limit`,
`RateLimit-Remaining`, `RateLimit-Reset` (segundos hasta que se libera un hueco) y `RateLimit-Policy` (`120;w=60`). Por IP
caben 3000 peticiones cada 15 min entre `/api/v1` y `/api/mcp` (S22: Claude, n8n Cloud y otros llaman desde unas pocas IP
que comparten sus usuarios), y no gastan el límite de la web. `?async=true` o
`Prefer: respond-async` en `analyze` e `invoices/extract` → `202` + job
(`GET /api/v1/jobs/:id`, 24 h), con `Location` y, si se pidió con `Prefer`,
`Preference-Applied: respond-async`.

**Modo prueba (`nk_test_`)**, separado del real como en Stripe: funciona sin gastar
cuota (datos de ejemplo y facturas `TEST-…` que no entran al libro ni van a la AEAT)
y **no ve nada real**: `GET /analyses` vacío y `GET /analyses/:id` → 404 (también
`PATCH`/`DELETE /analyses/:id`: no renombra ni borra nada real),
`GET /customers` vacío y `customer_id` → `404 customer_not_found`, `/tax/quarter` y
`/tax/model-130` con `source: "ledger"` calculan con el libro vacío, y los trabajos y
webhooks solo son los de su modo. Una clave real tampoco ve los de prueba. En una
factura de prueba, `status: paid|unpaid` → `409 test_invoice_not_in_ledger`
(no tiene asiento en el libro). Una factura real sin apunte en el libro da
`409 status_conflict` con `reason: "not_in_ledger"` y un mensaje que lo dice (el resto
de `status_conflict` siguen siendo «primero revierte el estado anterior»).
Con clave de prueba, `GET /tax/calendar` (y `fiscal_calendar` del MCP) usa la **forma
jurídica real del perfil** y la emisión de facturas de prueba usa los **datos de emisor
reales** de Ajustes › Facturación (razón social, NIF, dirección): son datos del propio
titular, no de terceros, y la factura `TEST-…` sale como saldría la real (decisión T7 de
la S15b). Lo que no se ve en prueba son los datos de terceros y el libro.
S23: con clave de prueba, `GET /ledger` enseña un libro de ejemplo, `/customers/:id` da siempre 404 y los archivos que
subes solo los ven claves de prueba. Se puede probar todo el camino: nada se guarda (`saved: false`) ni se envía.

**Idempotency-Key** (hasta 255 caracteres): la admiten los POST de `analyze`,
`invoices/extract`, `webhooks`, `invoices` y `invoices/:id/rectify` (en estas dos es
**obligatoria**, si no `400 idempotency_key_required`), `invoices/:id/cancel`,
`invoices/:id/status`, `customers` y, desde la S23, `invoices/:id/send`, `ledger`,
`ledger/:id/document`, `quotes` (y su `/send`, `/status` e `/invoice`), `receivables/:id/remind`, `quarter/ask-supplier` y `recurring`; `/tax/*` y `webhooks/:id/test` la ignoran.
Misma clave y mismo cuerpo → la misma respuesta con `Idempotent-Replayed: true`, sin
ejecutar ni cobrar otra vez; otro cuerpo → `422 idempotency_key_reused`; aún en curso
→ `409 idempotency_in_progress`, también si cortaste la conexión: el trabajo sigue y, al
terminar, su respuesta queda guardada para esa clave (S24). Dura **24 h**, y **30 días** al emitir facturas
(`POST /invoices`, `/rectify` y la herramienta MCP `issue_invoice`). Solo se guardan
las respuestas correctas: tras un error (4xx o 5xx, p. ej. `422 issuer_incomplete`)
el reintento con la misma clave se ejecuta de verdad. Las claves de prueba y las
reales no comparten claves de idempotencia.

**Errores comunes** (`{ error, message }`): `401 invalid_api_key` / `api_key_revoked`,
`403 license_inactive`, `403 api_plan_required` (clave real en un plan sin API; antes
de la S15 era 401), `429 rate_limited` y `429 license_daily_limit_reached`. Los 429
llevan **`Retry-After`** en segundos (el límite por minuto, hasta que se libera un
hueco; la cuota diaria, hasta las 00:00 UTC).

**Listas por páginas** (S23): `GET /invoices` (`limit` 1-500, 100 por defecto), `/customers` (1-500, 500), `/analyses`
(1-100, 50), `/ledger`, `/quotes`, `/receivables` y `/recurring` (1-100, 25) devuelven `next_cursor`: pásalo como `?cursor=` con los mismos filtros para seguir; en la última página es
`null`. Un cursor inventado o de otra lista → `400 invalid_cursor`.

**El cliente de una factura** (S23): con `customer` (escrito a mano) se guarda en la libreta, salvo `save_customer: false`.
Si ya hay uno con ese NIF, se actualiza lo que envíes y lo que no envíes se conserva; su email guardado no se cambia al
emitir, ni por la API, ni por el MCP, ni desde n8n: para eso está `PATCH /customers/:id`, con el sí del dueño. La factura
lleva siempre los datos que envías.

**Rutas con permiso** (S23): las del libro, los clientes (`PATCH`), los documentos, enviar facturas, los presupuestos, los cobros, el
trimestre y las facturas que se repiten hacen lo mismo que las
herramientas de los agentes de §13 bis, con los mismos niveles y permisos. Si hace falta el sí del dueño →
`403 owner_approval_required` con su `approval_id` y su `approve_url`; al aprobarlo, Nokfi lo hace solo. Las rutas de antes, `POST /customers`
incluida, no cambian. Un dato mal escrito o desconocido da `400 invalid_input` con su `field`, en vez de ignorarse (en
`POST /ledger`, el `message` dice qué apunte falla).

**El libro** (S23):

- `GET /ledger` busca en los ingresos y gastos, del más reciente al más antiguo. Filtros, todos opcionales: `q` (nombre, NIF,
  número o concepto, sin importar mayúsculas ni acentos), `type` (`income` o `expense`), `from` y `to` (fecha de la factura),
  `paid` (`true` o `false`), `min_total` y `max_total` (sin signo) y `missing_document=true` (gastos sin documento guardado).
  `totals` suma **todo** lo que encaja, no solo la página:

```json
{
  "entries": [{
    "ledger_entry_id": 812, "type": "expense", "invoice_date": "2026-11-14", "due_date": null,
    "party_name": "Gasolinera Ávila", "party_nif": "B76543214", "party_email": "", "invoice_number": "T-5521",
    "concept": "Gasóleo", "category": "Transporte", "base": 50, "vat_rate": 21, "vat_amount": 10.5,
    "irpf_rate": 0, "irpf_amount": 0, "total": 60.5, "paid": true, "paid_at": "2026-11-14", "vat_period": null,
    "needs_review": false, "has_document": true, "invoice_id": null, "added_by_agent": "Claude"
  }],
  "totals": {
    "income": { "count": 0, "base": 0, "vat": 0, "total": 0 },
    "expense": { "count": 28, "base": 1400, "vat": 294, "total": 1694 }
  },
  "next_cursor": "WyJsZWRnZXIi…"
}
```

- `POST /ledger` añade apuntes (`add_ledger_entries`). Sin `paid`, un gasto queda pagado y un ingreso, sin cobrar: envía `"paid": false`
  en una factura recibida que aún no has pagado. Con `file_id`, cada uno queda guardado con su documento.
- `GET /ledger/:id` da un apunte. `PATCH /ledger/:id` lo corrige: envía solo lo que cambia. Con `{ "paid": true, "paid_at"? }` y nada
  más, lo marca como cobrado o pagado (`mark_entry_paid`); `{ "paid": false }` lo deshace.
- El apunte de una factura emitida en Nokfi solo admite cambios en `category`, `party_email` y el cobro: lo demás se rectifica
  (`409 invoice_locked`, con su `invoice_id`).

**Clientes y facturas** (S23):

- `GET /customers/:id` y `PATCH /customers/:id` (`name`, `tax_id`, `email`, `address`, `postal_code`, `city`, `province`, `country`,
  `equivalence_surcharge`). Poner el NIF de otro cliente → `409 customer_exists` con el `customer_id` que lo tiene.
- `GET /invoices?paid=false` da las pendientes de cobro (sin anuladas ni rectificativas); `paid=true`, las cobradas.
- `POST /invoices/:id/send` la envía por email con su PDF. Todo es opcional: `to` (por defecto, el email guardado del cliente),
  `message` (hasta 1000 caracteres), `format` (`ubl`, `facturae` o `facturx`: adjunta también la factura electrónica) y `resend`.
  Devuelve `{ sent: true, invoice_id, number, to }`. A la misma dirección, una vez cada 24 horas → `409 already_sent` con
  `sent_at`, salvo con `resend: true`. Otros errores: `409 customer_email_missing`, `409 invoice_cancelled`, `502 email_failed`,
  `503 email_unavailable` y `429 send_rate_limited` (30 por hora y 50 al día, los mismos que en la web).
- `POST /invoices` y `/rectify` admiten `taxes: [{ vat_rate, vat_amount }]`, para quien ya cobró un precio con el IVA incluido. Al 21 %,
  uno de cada seis totales no sale con ninguna base y su IVA redondeado (10,00 €: 8,26 + 1,73 = 9,99 y 8,27 + 1,74 = 10,01). Se manda la
  cuota de cada tipo, a **0,01 €** como mucho de base × tipo (si no, `400 invalid_input`, `field: taxes`); el tipo que falte se calcula.
  Con el total cobrado: base = total ÷ (1 + tipo) redondeada, y cuota = total − base (8,26 + 1,74). Al rectificar un tipo entero se devuelve su misma cuota.
- Una factura que no se puede emitir (un dato mal) contesta su error antes de pedir permiso al dueño.
- `POST /invoices` y `/rectify` admiten `send: true`: emitir y enviar, con **un solo permiso** para las dos cosas. Va al email guardado
  del cliente o, si no tiene, al que lleva `customer`. Se comprueba antes: sin email, `409 customer_email_missing` y **no se emite
  nada**. La respuesta añade `to` y `sent`. Si el email falla, la factura ya existe: `201` con `sent: false` y `send_error`; se envía
  después con `/invoices/:id/send`, no se emite otra vez. Con `send`, una clave sin configurar también pide permiso; sin él, todo
  sigue igual.

**Presupuestos** (S23). Las condiciones con las que el dueño negocia no salen nunca por la API ni por el MCP:

- `GET /quotes` (`status`: `open`, `accepted`, `rejected` o `invoiced`; `q`, `from`, `to`) y `GET /quotes/:id`, con sus líneas e
  impuestos. `online` dice qué ha hecho el cliente con el enlace (`null` si no hay): cuándo lo abrió, qué precio pidió, quién lo
  aceptó, en qué punto está la señal y si se ha echado atrás. `GET /quotes/:id/pdf`, su PDF.
- `POST /quotes` hace uno, sin enviarlo: `customer_id` o `customer`, `lines` y lo demás como en una factura, más `valid_until` (30 días).
  La cuenta sale siempre de los datos del dueño (`iban` → `400`). Si el cliente ya está en la libreta, solo se rellena lo que le falta.
- `POST /quotes/:id/send` lo envía con su PDF: `to`, `message`, `resend`, `accept_online` (añade un enlace para que el cliente lo
  acepte) y `deposit: { pct, days }` (una señal). El enlace solo va en el email. Errores: `409 already_sent` (24 horas),
  `quote_expired`, `quote_accepted`, `quote_answered`, `quote_invoiced`, `customer_email_missing` y `deal_open` (el dueño ya hizo un
  enlace con sus condiciones: envíalo sin `deposit`).
- `POST /quotes/:id/status` `{ status }`: `open`, `accepted` o `rejected`, si el cliente contestó por otro lado.
- `POST /quotes/:id/invoice` lo convierte en factura, una sola vez (`409 quote_invoiced` con su `invoice_id`), restando la señal ya
  facturada. `due_date?`, `send?`, o `deposit_paid_on` para emitir solo la factura de la señal, ya cobrada (`409 no_deposit`,
  `deposit_done`).

**Cobros** (S23):

- `GET /receivables` (`overdue`, `can_remind`, `q`): quién debe dinero, lo más vencido primero, con las mismas cifras que
  `business_briefing`. `can_remind_now` y, si no se puede, `why_not` (`no_email`, `not_due_yet`, `too_soon`, `all_sent`, `too_old`,
  `blocked_by_owner`) y `next_reminder_on`.
- `POST /receivables/:id/remind` (el `ledger_entry_id`) envía el recordatorio de Nokfi: el mismo de las automatizaciones, tres como
  mucho y con 14 días entre ellos, lo mande quien lo mande. Ni el texto ni la dirección se eligen. `409 cannot_remind` con `reason`
  (los de `why_not`, `paid`, `customer_rejected` o `nothing_owed`).

**Cerrar el trimestre** (S23): `GET /quarter?quarter=2026-Q4` (por defecto, el que toca) da los pagos del banco sin factura, los gastos
sin NIF o sin número y los que no tienen documento: 25 de cada como mucho y el total en `counts`. `POST /quarter/ask-supplier`
`{ bank_movement_id, email?, party?, lang?, insist? }` pide una factura al proveedor: `409 already_asked` si no han pasado 7 días,
`409 too_many_requests_sent` a la cuarta y `409 supplier_email_missing` si no se conoce su email.

**Facturas que se repiten** (S23): `GET /recurring`; `POST /recurring` `{ invoice_id, every_months, next_date, end_date?, auto?, send?,
descriptions? }` repite una emitida (`{mes}` en un concepto pone el mes de cada una) y `PATCH /recurring/:id` la cambia, la para o la reanuda
(`active`). Las dos piden permiso siempre. `409 not_repeatable` con una anulada o rectificativa. Borrarla, solo en Nokfi.

**Documentos** (S23). Se suben una vez y se usan por su `file_id`:

```bash
# 1. Subir la factura del proveedor: el cuerpo es el archivo (en n8n o Make, el cuerpo binario de la petición HTTP)
curl --data-binary @factura.pdf -H "Authorization: Bearer nk_live_…" "https://nokfi.app/api/v1/files?name=factura.pdf"
# → 201 { "file_id": "file_3f9c0a1b2c3d4e5f60718293", "name": "factura.pdf", "mime": "application/pdf",
#         "bytes": 48213, "expires_at": "2028-03-23T10:15:00Z" }

# 2. Leerla: POST /invoices/extract   { "files": [{ "file_id": "file_3f9c…" }] }   → la factura, con su file_id
# 3. Apuntarla con su documento: POST /ledger   { "entries": [{ "type": "expense", …, "file_id": "file_3f9c…" }] }
```

- PDF, JPG, PNG, WebP o XML, hasta **4 MB**. El tipo lo decide el contenido, no el nombre ni la cabecera.
- El `file_id` vale para cualquier clave de la misma cuenta y del mismo modo. Al unirlo a un apunte deja de existir: el documento
  se pide entonces con `GET /ledger/:id/document`. Para un apunte que ya está en el libro, `POST /ledger/:id/document`
  `{ file_id, replace? }`.
- Se guardan **cifrados 15 meses** (455 días) desde que se suben, tengan apunte o no (`expires_at`), o hasta que el dueño los
  quita en Finanzas › Trimestre. Cuentan en los **200 MB** de documentos de la cuenta, junto con los que se suben en la web.
- **Sin clave**: `request_upload` da un enlace para subir (`PUT`, 15 minutos, un solo uso; si el archivo no vale, se puede repetir) y
  `get_document_link`, uno para bajar (10 minutos). El enlace es el permiso: quien lo tenga puede usarlo. Los dos mueren al
  revocar la clave que los pidió, y si no valen responden siempre lo mismo, `404 link_not_valid`. Tope propio de 600 peticiones
  cada 15 min por IP.

| Error al subir | Cuándo |
|---|---|
| `400 invalid_input` (`field: file`) | El cuerpo está vacío |
| `413 file_too_big` | Pasa de 4 MB |
| `415 file_type` | No es PDF, JPG, PNG, WebP ni XML |
| `409 files_full` | Se han llenado los 200 MB de la cuenta |
| `503 files_unavailable` | El servidor no puede guardar más ahora: prueba más tarde |

**Lo que ha pasado** (S23): `GET /events`, para quien no puede recibir webhooks. Se pregunta cada cierto tiempo y se guarda el `cursor`:

```bash
curl -H "Authorization: Bearer nk_live_…" "https://nokfi.app/api/v1/events?types=quote.*,invoice.paid&cursor=WyJldmVudHMiLDQxXQ"
# → { "events": [{ "id": "evt_…", "type": "quote.accepted", "created_at": "2026-12-24T10:15:00.000Z", "livemode": true,
#       "source": "customer", "by_you": false, "ref": { "quote_id": 12 },
#       "object": { "type": "quote", "id": 12, "number": "P2026-0012", "customer": "Garaje Sur SL", "total": 1210, "status": "accepted" } }],
#     "cursor": "WyJldmVudHMiLDQyXQ", "has_more": false }
```

- Del más antiguo al más nuevo. `cursor` viene **siempre**, también sin novedades: mándalo la próxima vez y no se repite ni se salta
  nada. Con `has_more: true`, pide ya la siguiente página.
- `types`, separados por comas; admite una familia entera (`quote.*`). `limit`, 1-500 (100 por defecto). `since`, una fecha (desde que
  empieza ese día en España) o una fecha y hora con su zona; con `cursor` no se usa. Sin ninguno de los dos, las últimas 24 horas.
- `id` es el mismo que el del webhook. `source` y `agent`, como en §12 (`source` es `null` en lo que calcula Nokfi solo y en los
  avisos de VERI*FACTU). `by_you: true`, si lo ha hecho esta misma clave.
- `object` son los datos **de ahora**, no los de entonces. Si ya no existe: `object: null` y `deleted: true`. En `ledger_entries`,
  `count` y los 5 primeros; los demás números, en `ref.ledger_entry_ids` (100 como mucho).
- Se guardan **30 días** y 20.000 avisos por cuenta: solo el tipo, la fecha, quién lo hizo y números internos; ni nombres, ni importes,
  ni textos. Empieza cuando la cuenta tiene una clave o un webhook activos de ese modo (reales, en Pro y Max), y no antes.
- Una clave de prueba solo ve lo de prueba. Errores: `400 invalid_input` con `field` (`types` o `since`) y `400 invalid_cursor`.
- Por MCP, `whats_new` (§13 bis) hace lo mismo y recuerda por ti hasta dónde has leído.

| Grupo | Rutas |
|---|---|
| Especificación | `GET /openapi.json` (pública) |
| Créditos | `GET /usage` → `{ plan, mode, daily_quota, used_today, daily_credits, daily_credits_used, daily_credits_left, pack_credits, credits_available }` (S15b: `daily_quota`/`used_today` se mantienen por compatibilidad e igualan a `daily_credits`/`daily_credits_used`; `pack_credits` es el saldo de paquetes, el mismo que en la web) |
| Análisis | `POST /analyze`, `GET /analyses`, `GET /analyses/:id`, `PATCH /analyses/:id` (`{ title }`, renombrar), `DELETE /analyses/:id` (borrar con su plan de acción; no devuelve cuota) |
| Facturas recibidas | `POST /invoices/extract` (PDF, imagen o texto con IA; XML UBL/Facturae/CII y Factur-X sin IA ni cuota). S23: cada archivo puede ir como `{ file_id }`; si no existe, `file_not_found` en `errors`. S24: un archivo que no se puede abrir en 10 segundos, o con más de 500 facturas, sale en `errors` como `unreadable_file`, y los demás de la petición se leen igual |
| Emisión | `POST/GET /invoices`, `GET /invoices/:id`, `POST /invoices/:id/rectify`, `/cancel`, `/status`, `POST /invoices/:id/send` (S23), `GET /invoices/:id/pdf`, `/xml?format=` · `GET/POST /customers`, `GET/PATCH /customers/:id` (S23) |
| Presupuestos (S23) | `GET/POST /quotes`, `GET /quotes/:id`, `GET /quotes/:id/pdf`, `POST /quotes/:id/send`, `/status` e `/invoice` |
| Cobros (S23) | `GET /receivables`, `POST /receivables/:id/remind` |
| Trimestre (S23) | `GET /quarter`, `POST /quarter/ask-supplier` |
| Se repiten (S23) | `GET/POST /recurring`, `PATCH /recurring/:id` |
| Libro (S23) | `GET/POST /ledger`, `GET/PATCH /ledger/:id`, `GET/POST /ledger/:id/document` |
| Documentos (S23) | `POST /files?name=` · `PUT /files/upload/:token` y `GET /files/download/:token` (públicas: el enlace es el permiso) |
| Herramientas sin IA | `GET/POST /tax/nif`, `POST /tax/vat` (tipos 0, 4, 10 y 21 %; el 5 % ya no se aplica), `/tax/withholding`, `/tax/model-130`, `GET /tax/quarter`, `/tax/calendar` |
| Pasaporte (S20) | `GET /passports` (los del dueño; vacío con `nk_test_`) y `POST /passports/verify` (`{ id }` o `{ passport }`). Ver §15 |
| Agentes de IA (S19) | `POST /agent/:tool`, `GET /agent/public-key` y `POST /agent/verify-receipt` (las dos últimas, públicas). Ver §13 bis |
| Jobs y webhooks | `GET /jobs[/:id]` · `GET/POST /webhooks`, `GET/PATCH/DELETE /webhooks/:id`, `POST /webhooks/:id/test` · `GET /events` (S23) |

## 12. Webhooks salientes

Firmados con HMAC (secreto por endpoint, rotable), reintentos con espera
creciente (1 min → 12 h) y reenvío manual desde el panel. Eventos:

`analysis.completed` · `job.completed` · `job.failed` · `quota.threshold` (80 % y 100 %) ·
`fiscal.deadline` (7 y 1 días antes) · `invoice.issued` · `invoice.cancelled` ·
`invoice.rejected` · `invoice.accepted` · `invoice.paid` · `invoice.unpaid` ·
`verifactu.accepted` · `verifactu.rejected`.

Tras **20 avisos seguidos** sin entregar (cada uno con sus 7 intentos) el webhook se desactiva
(`disabled_reason: "too_many_failures"`) y, si es real, Nokfi se lo dice al dueño por email con el motivo (S23). Se vuelve
a activar en el panel o con `PATCH /webhooks/:id`.

**Los que pone una clave (S24).** Cuando una clave `nk_live_` crea un webhook, le cambia la URL o lo vuelve a activar, y no mandaba ya
datos a esa dirección, al dueño le llega un email con el nombre de la clave y el dominio (tres al día como mucho). No hay que aprobar
nada: el Trigger de n8n sigue funcionando igual, y activar otra vez el mismo flujo no repite el email. El panel dice qué clave puso
cada uno. Al revocar la clave, el dueño elige si se apagan también (`disabled_reason: "key_revoked"`).

`invoice.paid` e `invoice.unpaid` salen cada vez que cambia el cobro de una factura emitida en Nokfi,
se marque desde la factura, desde Cobros, desde el Libro, por la API o con un agente.

Agentes de IA (S19). Los webhooks suscritos a `*` los reciben también, sin cambiar nada:

| Evento | Cuándo | `data` |
|---|---|---|
| `cash.low` | La previsión a 90 días baja del colchón (una vez al día; necesita saldo de caja) | `date`, `balance`, `cushion` |
| `invoice.overdue` | Una factura emitida sin cobrar está vencida (una vez por factura) | `ledger_entry_id`, `client`, `total`, `due_date`, `days_overdue` |
| `leak.detected` | Este mes hay un cargo repetido o una subida de precio (una vez por caso) | `kind` (`duplicate`: `supplier`, `total`, `ledger_entry_id`; `price_increase`: `supplier`, `pct`, `from`, `to`) |
| `agent.entry_added` | Un agente añade apuntes al libro | `agent`, `ledger_entry_ids`, `type`, `total` |
| `agent.approval_requested` | Un agente pide permiso | `approval_id`, `tool`, `area`, `amount`, `summary`, `agent` |
| `agent.approval_decided` | El dueño aprueba o rechaza | `approval_id`, `tool`, `status`, `executed` (¿lo ha hecho ya Nokfi?) y `error` si no se pudo |

Los tres primeros se calculan cada hora, solo con datos reales, en Pro y Max y como mucho 20 por
pasada y cuenta. `agent.entry_added` solo sale con clave real; los de permisos, en el modo de la clave.

**Lo que pasa en el negocio** (S23, 17 avisos). Salen una vez y con lo hecho ya guardado; si algo falla o se deshace, no salen. Solo con
datos reales.

| Evento | Cuándo | `data` (además de `source`) |
|---|---|---|
| `invoice.sent` | Una factura se ha enviado por email | `invoice_id`, `number`, `customer`, `total`, `to`, `format` (la factura electrónica adjunta o `null`) |
| `invoice.reminder_sent` | Un recordatorio de cobro ha salido | `ledger_entry_id`, `invoice_id` (`null` si no se emitió en Nokfi), `number`, `customer`, `total`, `to`, `stage` (1-3), `days_overdue` |
| `quote.created` | Presupuesto nuevo | `quote_id`, `number`, `customer_id`, `customer`, `base`, `total`, `valid_until` |
| `quote.sent` | Enviado por email | Lo mismo más `to` y `accept_online` |
| `quote.viewed` | El cliente abre su enlace por primera vez | Lo mismo que `quote.created` |
| `quote.proposal` | El cliente propone otro precio | `quote_id`, `number`, `customer`, `total`, `proposed_total` |
| `quote.accepted` | Aceptado, por el cliente (`online: true`) o marcado a mano | `quote_id`, `number`, `customer_id`, `customer`, `base`, `total`, `online`, `deposit` (`amount`, `due`) o `null` |
| `quote.declined` | Rechazado | `quote_id`, `number`, `customer`, `total`, `online` |
| `quote.withdrawn` | Un particular se echa atrás en plazo | `quote_id`, `number`, `customer`, `total`, `refund_by` |
| `quote.deposit_paid` | Se cobra la señal | `quote_id`, `number`, `amount`, `invoice_id`, `invoice_number` |
| `quote.invoiced` | Se factura (con señal, el resto) | `quote_id`, `number`, `invoice_id`, `invoice_number`, `total` |
| `ledger.entries_created` | Apuntes nuevos en el libro: un aviso por tanda | `ledger_entry_ids`, `count`, `type` (`income`, `expense` o `mixed`), `total` (en `mixed`, ingresos menos gastos) |
| `ledger.entry_updated` | Un apunte cambia | `ledger_entry_id`, `type`, `party_name`, `total`, `paid`, `changed` (los campos) |
| `ledger.entry_deleted` | Un apunte se borra | `ledger_entry_id`, `type`, `party_name`, `invoice_number`, `total` |
| `customer.created` | Cliente nuevo | `customer_id`, `name`, `tax_id`, `email` |
| `customer.updated` | Un cliente cambia | `customer_id`, `name`, `changed` (los campos) |
| `customer.deleted` | Un cliente se borra | `customer_id` |

- **Los webhooks suscritos a `*` los reciben también.** Los de tipos concretos no reciben ninguno nuevo, y los 19 avisos de antes no
  cambian: mismo nombre, mismo cuerpo y mismo momento.
- `source` dice quién lo ha hecho: `owner` (el dueño, en la web), `agent` (una clave de API o un agente, con su nombre en `agent`;
  también si el dueño lo aprobó después), `automation` (una automatización) o `customer` (el cliente, con su enlace).
- **Para no entrar en bucle**, no respondas a lo que haces tú. Un flujo que escucha `customer.updated` y cambia el cliente recibe un
  aviso de su propio cambio, y otra vez, sin fin. Se corta mirando `source`:

  ```js
  if (event.data.source === 'agent') return; // lo ha hecho una clave, quizá la mía
  ```

  Guardar sin cambiar nada no avisa.
- Emitir una factura crea su apunte, pero solo avisa `invoice.issued`; cobrarla, solo `invoice.paid`. Lo que apunta un agente sale en
  `ledger.entries_created` y también en `agent.entry_added`, como antes.
- Nunca llevan el mínimo ni las rebajas que prepara el dueño, el enlace del cliente, el IBAN ni lo que escribe el cliente.
- En el panel se eligen por grupos: facturas, presupuestos, libro, clientes, caja e impuestos, agentes y trabajos.

Sin webhook: `GET /events` (§11) y `whats_new` (§13 bis) cuentan los mismos 36.

Cada endpoint tiene modo (`livemode`): el que se crea con una clave `nk_test_` solo
recibe eventos de prueba y el que se crea con una real, solo eventos reales. Desde el
panel (`POST /api/dev/webhooks`) se elige con `mode: live|test`; sin él, real en Pro y
Max y de prueba en Mini (`mode: live` en Mini → `403 api_plan_required`). Solo `https`
y direcciones públicas: se rechazan `localhost` (también `localhost.`), `*.local`,
`*.internal` y las redes privadas, de loopback, link-local, IPv4 compatibles
(`::/96`), multicast (`ff00::/8`) y 6to4 (`2002::/16`), al registrar y al conectar.
Máximo **10 webhooks por modo** (10 reales y 10 de prueba; S15b T4): el 11.º del mismo
modo → `400 too_many_endpoints`.

`PATCH /webhooks/:id` (y `PATCH /api/dev/webhooks/:id`) exige que `enabled` sea booleano
(`true`/`false`); cualquier otro valor, como la cadena `"false"`, da `400 invalid_enabled`.

(No confundir con `POST /api/webhooks/stripe`, el webhook **entrante** de Stripe de §4.)

## 13. Servidor MCP (`/api/mcp`, versión 2.0.0)

MCP por HTTP (`POST /api/mcp`, JSON-RPC) con la misma clave de API. 57 herramientas: las 38 de
agentes (§13 bis) y estas 19:
`extract_invoices`, `analyze`, `validate_tax_id`, `calculate_vat`,
`calculate_withholding`, `estimate_model_130`, `fiscal_calendar`, `get_usage`,
`issue_invoice`, `list_invoices`, `get_invoice`, `cancel_invoice`,
`set_invoice_status`, `list_analyses`, `get_analysis`, `rename_analysis` (`{ id, title }`)
y `delete_analysis` (`{ id }`, destructiva: borra el análisis y su plan de acción; no
devuelve el crédito) — S15b T4, más `verify_passport` y `list_passports` (S20, de solo lectura, ver §15). Misma separación de modos que la API REST (con
`nk_test_`, `rename_analysis`/`delete_analysis` dan `not_found` y no tocan nada real). Los mensajes de un lote JSON-RPC (array) se ejecutan **en orden, uno tras otro** (S15b T4).

Habla cuatro versiones del protocolo en la misma dirección: **2026-07-28** (S23, más abajo) y, con `initialize`,
`2025-11-25`, `2025-06-18` y `2025-03-26`, que responden como siempre.

- **Límite por minuto** (S23): del de la clave gasta cada `tools/call` y cada `resources/read`, también dentro de un lote; si
  no caben todos → `429 rate_limited` con `Retry-After` y no se ejecuta ninguno. Conectar, listar y saludar (`initialize`,
  `tools/list`, `ping`…) no gastan: tienen su propio tope, 300 mensajes por minuto.
- **`list_invoices`** (S23): 25 facturas por página (hasta 100 con `limit`), cada una con lo justo para elegir (`id`, `number`,
  `kind`, `status`, fechas, `customer_name`, `customer_tax_id`, `total`, `paid`, `customer_status`, `rectifies_id`) y
  `next_cursor`. Las líneas y los impuestos, con `get_invoice`. `list_analyses` también admite `cursor`. Con `paid: false`, solo las
  pendientes de cobro (ni anuladas ni rectificativas).
- **Una factura recibida, de principio a fin** (S23): `request_upload` → subir el archivo (`curl -T`) → `extract_invoices` con su
  `file_id` → `check_action` → `add_ledger_entries` con el mismo `file_id`. El dueño dice que sí una vez y el apunte queda con su
  documento. `extract_invoices` admite `file_id` en vez de `data` o `text`.
- **`get_document_link`** (S23) añade al JSON un `resource_link` si la petición lleva `MCP-Protocol-Version: 2025-06-18` o posterior.
- **Menos herramientas: `?tools=`** (S23). Para las apps que ponen un tope: `/api/mcp?tools=invoices,quotes` enseña solo esos grupos,
  y `read`, solo las que no escriben (`?tools=read,books`: las de lectura de `books`). Grupos: `money`, `invoices`, `quotes`, `books`,
  `taxes`, `analysis`, `trust` y `system` (los de `/api-docs`). Siempre están `business_briefing`, `check_action`, `get_owner_rules`,
  `get_approval` y `get_usage`. Un grupo que no existe → `400`, `-32602`, con la lista en `error.data.groups`. Lo que no se enseña tampoco
  se puede llamar. No es seguridad: los permisos los pone el dueño. Vale en todas las versiones, y con OAuth la consulta puede ir en
  `resource`: es el mismo recurso.
- **Registro** (S23): en Desarrolladores › Registro cada herramienta sale con su nombre (`/api/mcp/<herramienta>` en
  `GET /api/dev/calls`) y su propio resultado: un error suyo viaja dentro de un HTTP 200.

Ficha del registro oficial de MCP: `integrations/mcp-registry/server.json` (`app.nokfi/nokfi`,
remoto `streamable-http`), publicada el 2026-12-26; su `version` va siempre igual que la del servidor.

La descripción de cada herramienta dice qué hace, sin órdenes para la IA (lo pide el directorio de Claude y lo vigila una prueba);
las pautas van en las instrucciones del servidor.

#### Versión 2026-07-28 (S23)

Sin `initialize` ni sesión: cada petición dice su versión y lo que sabe hacer el cliente. Se usa si `params._meta` trae
`io.modelcontextprotocol/protocolVersion` o si la cabecera `MCP-Protocol-Version` es de esa fecha o posterior.

```http
POST /api/mcp
Authorization: Bearer nk_live_…
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: calculate_vat

{ "jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {
  "name": "calculate_vat", "arguments": { "amount": 100 },
  "_meta": { "io.modelcontextprotocol/protocolVersion": "2026-07-28",
             "io.modelcontextprotocol/clientCapabilities": { "elicitation": { "url": {} } } } } }
```

`Mcp-Name` va en `tools/call` y `prompts/get` (el `name`) y en `resources/read` (la `uri`); admite `=?base64?…?=`.

Métodos: `server/discover` (versiones, capacidades e instrucciones), `tools/list`, `tools/call`, `resources/list`,
`resources/templates/list`, `resources/read`, `prompts/list` y `prompts/get`. Todo resultado lleva `resultType` y
`_meta["io.modelcontextprotocol/serverInfo"]`. `server/discover` y las listas valen una hora (`ttlMs: 3600000`), `resources/read` nada
(`ttlMs: 0`), y `cacheScope` es siempre `private`. `Mcp-Session-Id` y `Last-Event-ID` se ignoran.

| Caso | Respuesta |
|---|---|
| Falta `protocolVersion` o `clientCapabilities` en `_meta` | `400`, `-32602` |
| Falta una cabecera o no dice lo mismo que el cuerpo | `400`, `-32020` |
| Versión que no hablamos | `400`, `-32022`, con `data: { supported, requested }` |
| Método que no existe (también `initialize` y `ping`) | `404`, `-32601` |
| Lote, `id` nulo o mensaje mal formado | `400`, `-32600` |
| Notificación | `202` |
| Herramienta, recurso o atajo que no existe; `requestState` que no vale | `200`, `-32602` |

Sin clave, `401` como siempre, antes de mirar nada de lo anterior.

#### El permiso, dentro del chat (S23)

Con la versión 2026-07-28, si el cliente dice que sabe abrir direcciones (`clientCapabilities.elicitation.url` es un objeto), una
herramienta que necesita el sí del dueño no da el error `owner_approval_required`, sino esto:

```json
{ "resultType": "input_required",
  "inputRequests": { "owner_approval": { "method": "elicitation/create", "params": {
    "mode": "url", "url": "https://nokfi.app/app/permiso?id=123",
    "message": "Nokfi necesita tu permiso: Enviar una factura al cliente · 121,00 €. Se abrirá Nokfi para que lo revises." } } },
  "requestState": "…" }
```

1. Enseña el mensaje y abre la dirección. Es la página del permiso, **con la sesión del dueño**: por sí sola no abre nada.
2. Repite la **misma** llamada (mismo `name` y `arguments`, otro `id`) con dos campos más en `params`:
   `"inputResponses": { "owner_approval": { "action": "accept" } }` y el `requestState` tal cual.
3. Nokfi espera hasta 45 segundos. Si el dueño decide, esa misma respuesta trae el resultado (o `owner_rejected`).
4. Si no, llega otro `input_required` **solo con `requestState`**: repite enseguida, sin preguntar otra vez, con el nuevo `requestState`.
   A los 3 minutos desde el primer `accept`, el error `owner_approval_required` de siempre, con su `approve_url`.

- `accept` significa «he abierto la página», **no** que esté aprobado: solo cuenta lo que el dueño pulse en Nokfi.
- Con `decline` o `cancel`, el error de siempre. El permiso sigue pendiente: aún puede decidirlo en Nokfi o en el email.
- `requestState` va firmado, vale 10 minutos y solo para esa clave y esa llamada; si no, `-32602`.
- Nunca se pide con un formulario (`elicitation.form`): no probaría que ha contestado el dueño.
- Cada repetición cuenta como una llamada. Repetir no hace nada dos veces.
- Preguntado así, el email al dueño sale a los 3 minutos y solo si sigue sin decidir. El aviso `agent.approval_requested`, al momento.

### 13 bis. Agentes de IA (S19)

Nokfi ayuda al agente de IA de cada usuario: le da cifras comprobadas, revisa lo que va a
hacer y le pide permiso al dueño cuando hace falta. Son **38 herramientas** (57 en total en el
MCP), **sin IA y sin créditos**. Las 21 de la S23 (libro, clientes, enviar facturas, documentos, presupuestos, cobros, trimestre,
facturas que se repiten y novedades) tienen además su propia ruta REST (§11).

- Por MCP (`tools/call`) o por REST: `POST /api/v1/agent/<herramienta>` con un cuerpo JSON.
- Claves reales en Pro y Max; `nk_test_` en todos los planes.
- Cuentan en el límite por minuto de la clave. Por esta ruta no usan `Idempotency-Key`; por las suyas, sí (§11).
- Esquema de cada una en `GET /api/v1/openapi.json` (`/agent/{tool}`) y en `tools/list`.
- En el MCP, un error llega como resultado con `isError: true` y el mismo JSON que en REST.

**Con clave de prueba** se responde con un negocio de ejemplo y no se toca nada real: ni libro,
ni saldo, ni movimientos, ni IBAN (`saved: false`). Sí se guardan los permisos pedidos y los
comprobantes, marcados como de prueba. `complete_task` siempre da `404 task_not_found`. S23: `list_customers` sale
vacía, un `customer_id` da `404 customer_not_found` y `send_invoice` con una factura `TEST-…` lo comprueba todo y responde
`{ sent: false, to, test: true }`, sin enviar nada. `list_quotes` y `list_recurring_invoices` salen vacías, `create_quote` calcula sin
guardar, y `list_receivables`, `send_reminder`, `quarter_status` y `ask_supplier_invoice` usan el negocio de ejemplo. `whats_new` sí lee la lista de verdad, solo lo
hecho en modo prueba.

#### Herramientas

| Herramienta | Entrada | Respuesta y errores propios |
|---|---|---|
| `business_briefing` | — | Caja y previsión, impuestos abiertos, cobros, gastos fijos y prioridades de hoy. Sin saldo: `cash.needs_balance: true` |
| `spendable_now` | `days?` (1-90; 30 por defecto) | `spendable` y sus partes: `cash`, `taxes`, `payables`, `recurring`, `cushion`. Sin saldo: `needs_balance` |
| `get_client` | `query` (NIF o nombre) | Facturado, pendiente, vencido, puntualidad, `tone` (`friendly`, `firm`, `formal`) y hasta 10 facturas pendientes. `404 client_not_found`, `409 several_clients` (con la lista) |
| `get_owner_rules` | — | `rules`, `agent` (nombre, niveles y máximo; `null` si la clave no está configurada; con el carnet encendido, también `permit`) y `default_level`. S24: `max_per_day` en `rules` y en `agent`, solo si el dueño lo ha puesto |
| `get_tasks` | — | `tasks`, ordenadas por `priority` (1 = más urgente) |
| `get_approval` | `approval_id`, `wait_seconds?` (0-45; 0 por defecto) | `status`: `pending`, `approved`, `done` (ya hecho; `result` trae la respuesta), `failed` (aprobado, pero no se pudo; `result` dice por qué), `rejected` o `expired`. Mientras esté pendiente, también `approve_url`. Con `wait_seconds: 45` espera y contesta en cuanto el dueño decide (S23). `404 approval_not_found` si no lo pidió esta clave |
| `list_agent_actions` | `limit?` (1-200; 50 por defecto), `before?` | Comprobantes de **esta** clave y de su modo |
| `check_action` | `type` y `amount`, más `party_name` o `party_nif`. Opcionales: `invoice_number`, `invoice_date`, `due_date`, `base`, `vat_rate`, `vat_amount`, `irpf_amount`, `iban`, `ledger_entry_id` (obligatorio en `claim_payment`; rellena el resto) | `verdict`, `reasons`, `needs_owner_confirmation`, `agent_can_write`, `receipt_id`. `404 ledger_entry_not_found` |
| `simulate` | `decisions` (1-10) | `baseline`, `simulated` (un punto por semana en `series`), `difference`, `assumed_monthly_income`, `assumed_monthly_spending` (sin los gastos fijos), `notes`. Sin saldo: `needs_balance`. `404 client_not_found` |
| `add_ledger_entries` | `entries` (1-20, todos gastos o todos ingresos): `type`, `invoice_date`, `base`, `total` y `party_name` o `party_nif`; en gastos, `vat_period?` (S20, ver §8); `file_id?` (S23): su documento | `added`, `ledger_entry_ids`, `duplicates`, `needs_review`, `late_vat` (gastos guardados de un trimestre ya vencido sin `vat_period`; no incluye los repetidos), `saved`. Los repetidos se saltan. Con algún `file_id`, además `documents: [{ index, attached }]`; si uno no existe, `404 file_not_found` con su `index`, antes de preguntar al dueño. El mismo archivo en dos apuntes: cada uno lleva su copia |
| `undo_agent_entry` | `ledger_entry_id` | `undone`. `404 agent_entry_not_found` si no lo añadió esta clave o ya se deshizo |
| `mark_entry_paid` | `ledger_entry_id`, `paid_at?` (hoy por defecto) | `paid`, `paid_at`, `saved`. `404 ledger_entry_not_found`, `409 already_paid` |
| `set_cash_balance` | `balance` | `balance`, `date`, `saved` |
| `import_bank_movements` | `movements` (1-200): `date`, `amount` (+ entra, − sale), `concept?`, `id?` | `added`, `already_known`, `matches`, `saved`. Solo propone facturas del mismo importe; no marca nada como pagado. S24: si el concepto trae un IBAN, solo se guardan sus 4 últimos caracteres |
| `complete_task` | `task_id` (`action:…`) | `done`. Solo tareas del plan de acción; si no, `404 task_not_found` |
| `start_exam` | — | Empieza el examen del carnet: `exam_id`, `expires_at`, `instructions`, `business`, `cases` (20) y `answer_format`. `409 permit_off`, `409 exam_not_needed`, `429 exam_limit` |
| `submit_exam` | `exam_id`, `answers` (`case_id`, `decision`: `do` o `stop`, y `reason` si es `stop`) | `passed`, `score`, `total`, `critical_failures`, `failed_topics`, `next`, `attempts_left`. `404 exam_not_found`, `409 exam_expired`, `409 exam_already_submitted` |
| `search_ledger` (S23) | Todo opcional: `q`, `type`, `from`, `to`, `paid`, `min_total`, `max_total`, `missing_document`, `limit` (1-100; 25 por defecto), `cursor` | `entries`, `totals` de todo lo que encaja y `next_cursor` (§11) |
| `update_ledger_entry` (S23) | `ledger_entry_id` y lo que cambia: `party_name`, `party_nif`, `party_email`, `invoice_number`, `invoice_date`, `due_date`, `concept`, `category`, `base`, `vat_rate`, `vat_amount`, `irpf_rate`, `irpf_amount`, `total`, `vat_period`, o `paid: false` para deshacer un cobro o pago. `due_date` y `vat_period` se quitan con `null` | `changed` (los campos que cambian; vacío si ya estaba así), `entry`, `saved`. `404 ledger_entry_not_found`, `409 invoice_locked`, `409 entry_changed` (alguien lo cambió entre la petición y el sí: no se toca) |
| `list_customers` (S23) | `q?` (nombre o NIF), `limit?` (1-100; 25 por defecto), `cursor?` | `customers`, `next_cursor` |
| `save_customer` (S23) | Sin `customer_id`, crea (`name` obligatorio); con él, cambia solo lo que envías: `name`, `tax_id`, `email`, `address`, `postal_code`, `city`, `province`, `country`, `equivalence_surcharge` | `customer_id`, `customer`, `created`, `changed` (al cambiar), `saved`. `404 customer_not_found`, `409 customer_exists` (con el `customer_id` que ya tiene ese NIF), `409 customer_changed` |
| `send_invoice` (S23) | `invoice_id`; `to?`, `message?`, `format?` y `resend?` (§11) | `sent`, `invoice_id`, `number`, `to`. `404 not_found`, `409 already_sent`, `409 customer_email_missing`, `409 customer_email_changed`, `409 invoice_cancelled` |
| `request_upload` (S23) | `name`: el nombre del archivo | `file_id`, `upload_url`, `method` (`PUT`), `max_bytes`, `expires_at` (15 minutos) y `how`: la orden `curl` ya escrita |
| `attach_document` (S23) | `ledger_entry_id`, `file_id`, `replace?` | `ledger_entry_id`, `document` (`name`, `mime`, `bytes`), `saved`. `404 file_not_found`, `409 document_exists` (se cambia con `replace: true`), `409 document_changed`, `409 invoice_locked` |
| `get_document_link` (S23) | `invoice_id` y `format?` (`pdf` por defecto, `ubl`, `facturae`, `facturx`, `cii`), **o** `ledger_entry_id`, **o** `quote_id` | `url` (10 minutos), `filename`, `mime`, `expires_at`. `404 not_found`, `404 ledger_entry_not_found`, `404 document_not_found`, `404 quote_not_found` |
| `list_quotes` (S23) | Todo opcional: `status`, `q`, `from`, `to`, `limit` (1-100; 25 por defecto), `cursor` | `quotes` (`quote_id`, `number`, `status`, `expired`, fechas, cliente, `base`, `total`, `sent_at`, `invoice_id`, `online`) y `next_cursor` |
| `get_quote` (S23) | `quote_id` | Lo anterior más `customer`, `lines`, `taxes`, `notes` y `online` entero (§11). `404 quote_not_found` |
| `create_quote` (S23) | `customer_id` o `customer`, y `lines`; el resto, opcional (§11) | `quote_id`, `number`, `base`, `total`, `valid_until`, `customer_id`, `saved` |
| `send_quote` (S23) | `quote_id`; `to?`, `message?`, `accept_online?`, `deposit?` y `resend?` | `sent`, `quote_id`, `number`, `to`, `accept_online`. Errores en §11; además, `409 quote_changed` y `409 customer_email_changed` si algo cambió entre la petición y el sí |
| `set_quote_status` (S23) | `quote_id`, `status` | `quote_id`, `number`, `status`, `changed`. Lo que el cliente respondió con su enlace no se cambia (`409 quote_accepted`) |
| `invoice_quote` (S23) | `quote_id`; `due_date?`, `send?`, `deposit_paid_on?` | `quote_id`, `invoice_id`, `number`, fechas, `total`, `paid`; con `send`, `to` y `sent`. `409 quote_invoiced`, `409 no_deposit`, `409 deposit_done`, `409 customer_email_missing` |
| `list_receivables` (S23) | Todo opcional: `overdue`, `can_remind`, `q`, `limit`, `cursor` | `receivables`, `totals` de todo lo que encaja, `auto_reminders` (si ya se mandan solos) y `next_cursor` |
| `send_reminder` (S23) | `ledger_entry_id` **o** `invoice_id` | `sent`, `ledger_entry_id`, `invoice_number`, `to`, `stage` (1 a 3). `409 cannot_remind` con `reason` y `next_reminder_on`, `409 receivable_changed` |
| `quarter_status` (S23) | `quarter?` (`2026-Q4`) | `quarter`, `deadline`, `days_left`, `bank`, `missing_invoices`, `incomplete_entries`, `missing_documents`, `counts` y `package` (si ya se envió a la gestoría) |
| `ask_supplier_invoice` (S23) | `bank_movement_id`; `email?`, `party?`, `lang?`, `insist?` (dos recordatorios más; no por defecto) | `sent`, `to`, `times`, `insist`. `404 bank_movement_not_found`, `409 supplier_email_missing`, `409 already_asked` con `next_date`, `409 too_many_requests_sent`, `409 supplier_changed` |
| `list_recurring_invoices` (S23) | `limit?`, `cursor?` | `recurring` (`recurring_id`, cliente, `concept`, `total`, `every_months`, `next_date`, `end_date`, `auto`, `send`, `active` y la última factura) y `next_cursor` |
| `save_recurring_invoice` (S23) | Nueva: `invoice_id`, `every_months` (1, 2, 3, 6 o 12), `next_date`; `end_date?`, `auto?` (emitir sin preguntar; no por defecto), `send?` (sí por defecto), `descriptions?`. Cambiar: `recurring_id` y lo que cambia, también `active` | La fila de `list_recurring_invoices`, `saved` y, al cambiar, `changed`. `404 recurring_not_found`, `409 not_repeatable`, `409 recurring_changed` |
| `whats_new` (S23) | Todo opcional: `since`, `types` (lista o texto; admite `quote.*`), `limit` (1-100; 25 por defecto), `cursor` | `since`, `events` (como en `GET /events`, §11), `counts` por tipo y `has_more`. Sin nada: lo que esa clave no ha leído aún (la primera vez, los últimos 7 días). Con `since`, `types` o `cursor` se relee sin mover la marca y trae `next_cursor` |

Comunes: `400 invalid_input` (dato que falta o no vale), `404 unknown_tool` (REST; en MCP, error
`-32602`) y los de permisos de abajo, que solo afectan a las que escriben.
`needs_balance` es un `200`: Nokfi no se inventa el saldo. Las cifras principales llevan
`value`, `source`, `as_of` (fecha) y `method`.

Ejemplo: `POST /api/v1/agent/check_action`

```json
{ "type": "pay", "party_name": "Alquiler Local SL", "party_nif": "B76543214", "amount": 605, "invoice_number": "A-3" }
```

```json
{
  "verdict": "block",
  "reasons": [{ "severity": "block", "code": "already_paid", "message": "Esta factura ya consta como pagada." }],
  "needs_owner_confirmation": true,
  "agent_can_write": true,
  "receipt_id": 1,
  "checked_at": "2026-12-03T19:48:04.190Z",
  "note": "Nokfi solo revisa: no ejecuta nada ni puede impedir un pago hecho fuera de Nokfi."
}
```

**Motivos de `check_action`** (`type`: `issue_invoice`, `record_expense`, `pay`, `claim_payment`).
Un `block` manda; si no, cualquier aviso da `warn`:

- `block`: `party_blocked`, `tax_id_invalid`, `already_paid`, `amount_differs`, `duplicate`,
  `totals_mismatch`, `cash_below_cushion`, `iban_invalid`, `iban_changed`, `already_collected`,
  `not_collectable`.
- `warn`: `tax_id_not_spanish`, `similar_recent`, `vat_amount_mismatch`, `vat_rate_unusual`,
  `due_before_issue`, `date_in_future`, `date_very_old`, `unusual_amount`, `client_overdue`,
  `client_pays_late`, `not_due_yet`, `needs_balance`, `cash_tight_later`, `balance_set_by_agent`,
  `balance_old`, `iban_new`.

**Decisiones de `simulate`** (`kind`): `lose_client` (`client`), `one_off_expense` (`amount`,
`in_days?`), `recurring_expense`, `hire` y `extra_income` (`amount` al mes), `price_change`
(`pct`, −100 a 200), `no_work_month` (`in_days?`) y `payment_delay` (`days`, 1-180). Compara con
no hacer nada durante 90 días. Supone que se sigue facturando la media de los 3 meses anteriores
(sin IVA, menos la retención y cobrada a 30 días) y gastando la media de las compras que no son fijas
(sin IVA); no incluye los impuestos de ese trabajo futuro ni los de las decisiones.

#### Niveles y permisos

El dueño los elige en Desarrolladores → Agentes, por clave y área (cobros, gastos, facturas e
impuestos):

| Nivel | Qué puede hacer |
|---|---|
| 1 | Solo leer: escribir da `403 agent_read_only` |
| 2 (por defecto) | Preparar y preguntar: cada acción necesita permiso |
| 3 | Actuar solo hasta un importe; por encima, pregunta |

- El máximo es **por acción**. Manda el más bajo entre el del agente y el de las normas del dueño. Sin máximo, el nivel 3 siempre
  pregunta.
- **Máximo al día** (S24): opcional y vacío de fábrica, para que muchas acciones pequeñas no sumen lo que sea. Suma en euros, sin signo,
  lo que el agente hace solo desde las 0:00 de España, y si la siguiente se pasa, pide permiso: el dueño ve por qué
  (`summary.day_limit`). Cada acción cuenta: emitir una factura y enviarla son dos. Lo que aprueba el dueño no gasta, ni lo que falla, ni
  el área `other`; lo de una clave de prueba va aparte. Hay uno por agente y otro en las normas, entre todos: manda el que antes se
  acaba. Lo que se preguntó un día no se hace solo al siguiente. Los códigos no cambian: `403 owner_approval_required`, y `check_action`
  lo dice antes (`needs_owner_confirmation`).
- **Una clave sin configurar funciona como antes** de la S19 en todo lo que ya existía. Solo las
  herramientas nuevas que escriben le piden permiso (nivel 2).
- Una clave **configurada** aplica los niveles también a lo anterior: emitir, rectificar y anular
  facturas, cambiar su estado, renombrar y borrar análisis, crear, cambiar y borrar webhooks, y
  crear clientes. No limitan leer, `analyze`, `invoices/extract` (gastan créditos) ni
  `webhooks/:id/test`.

| Acción | Área |
|---|---|
| Emitir, rectificar, anular o enviar factura · `send_quote`, `invoice_quote` y `save_recurring_invoice` · `add_ledger_entries` y `update_ledger_entry` de ingresos | Facturas |
| `add_ledger_entries` y `update_ledger_entry` de gastos · `mark_entry_paid` de un gasto · `ask_supplier_invoice` | Gastos |
| Estado de una factura · `mark_entry_paid` de un ingreso · `send_reminder` | Cobros |
| `set_cash_balance`, `import_bank_movements`, `complete_task`, `undo_agent_entry`, `save_customer`, `request_upload`, `attach_document`, `create_quote`, `set_quote_status` · análisis, webhooks y clientes | Otras (`other`) |

- **`set_cash_balance` pide permiso siempre**, aunque el agente esté en nivel 3 y el saldo quepa en su
  máximo: un saldo falso estropea todos los cálculos. Solo «solo leer» en las cuatro áreas lo impide.
- **Una factura con otra cuenta pide permiso siempre** (S23), también en nivel 3: si lleva un IBAN que no es el
  de tus datos de facturación, en `iban` o escrito en las notas, un concepto, el motivo o los datos del cliente.
  Así un texto falso («hemos cambiado de banco») no desvía un cobro. La petición enseña la cuenta entera
  (`summary.other_iban`) y solo decide el dueño, ni siquiera la persona de confianza del modo vacaciones. Por el
  MCP también con una clave o conexión sin configurar; por la API REST, esas claves emiten como siempre.
- **También piden permiso siempre** (S23), porque deciden a quién se escribe o cambian algo del dueño:
  - `send_invoice` a una dirección que no es la guardada del cliente, o con un `message` propio;
  - `save_customer`, si cambia el nombre o el NIF que el cliente ya tenía, o si pone o cambia el email de uno que ya existe
    (allí irían sus facturas). Crear uno o rellenar lo demás, no;
  - `update_ledger_entry` de un apunte que no añadió esta misma clave, o si cambia `party_email` (ahí van los recordatorios de
    cobro). En los que añadió ella sigue su nivel, y el importe que cuenta es el mayor entre el total de antes y el de después;
  - `attach_document` con `replace: true`, si el apunte ya tenía documento;
  - `send_quote` a otra dirección, con texto propio, o con enlace para aceptar si el cliente no tiene un CIF español (el enlace es para
    empresas y autónomos; el de un particular lo hace el dueño);
  - `set_quote_status`, si lo marca como aceptado (después se puede facturar sin preguntar) o si apaga un enlace que el cliente
    tiene en marcha;
  - `invoice_quote`, si el cliente no lo ha aceptado o si se dice que la señal ha llegado;
  - `ask_supplier_invoice` a un email que Nokfi no conoce de ese proveedor, o con un nombre escrito por la IA;
  - `save_recurring_invoice`, siempre: lo que se aprueba emitirá facturas dentro de meses.
- **Los emails que escribe una IA** (S23): si el email de un cliente lo puso una IA (por el MCP o con una clave configurada como agente),
  enviarle algo pide permiso, y el dueño ve «Este email lo ha puesto tu IA» (`summary.unconfirmed_email`). Vale para `send_invoice`,
  `issue_invoice` con `send`, `send_quote`, `invoice_quote` con `send`, `send_reminder` y `save_recurring_invoice`. Queda confirmado al
  aprobar un envío a esa dirección o al guardar él la ficha en la web; desde entonces no se pregunta por eso. Los que ya estaban y los
  que pone una clave de la API sin configurar cuentan como del dueño. S24: lo que Nokfi envía por su cuenta lo respeta también (§9 bis).
- **El resto del área `other` nunca pide permiso.** Solo se impiden si las **cuatro** áreas están en
  nivel 1. Como Impuestos no tiene aún ninguna acción propia, su nivel solo cuenta para esto.
- **Lo que ve el dueño** antes de decir que sí (S23), en el email, en Inicio y en Agentes: el antes y el después de cada dato que
  cambia (`summary.changes`: `[{ field, from, to }]`, `null` = vacío), el documento, y al enviar una factura el destino, si no es
  la dirección guardada y el texto entero. En un presupuesto, un cobro o una factura que se repite: a quién se envía (`send_to`), si
  lleva enlace y señal, si el cliente no lo ha aceptado y si se emitirá sin preguntar (`auto`).
- **Normas del dueño**: máximo por acción y al día, caja mínima, empresas bloqueadas y notas. Al escribir
  solo se imponen los **máximos**. La caja mínima y las empresas bloqueadas cambian lo que responde
  `check_action`, pero no frenan una escritura. Las notas solo se enseñan al agente. A una empresa
  bloqueada tampoco se le envían los recordatorios automáticos de cobro.

Cuando hace falta permiso:

```json
{
  "error": "owner_approval_required",
  "approval_id": 1,
  "status": "pending",
  "expires_at": "2026-12-10 19:48:04",
  "message": "El dueño tiene que aprobarlo (le llega un email y lo ve en Inicio). Enséñale este enlace al dueño (approve_url). Cuando lo apruebe, Nokfi lo hará solo: consulta get_approval. Repetir la misma llamada no lo hace dos veces.",
  "approve_url": "https://nokfi.app/app/permiso?id=1"
}
```

1. El dueño lo aprueba o lo rechaza en Inicio, en Desarrolladores → Agentes, desde el email que le llega o en `approve_url` (S23): la
   página del permiso, que pide su sesión. Enséñasela; por sí sola no aprueba nada.
2. **Al aprobarlo, Nokfi lo hace en el momento (S21)**, con los mismos controles que si lo pidiera el agente.
3. El agente se entera con `get_approval` (con `wait_seconds: 45` espera la respuesta en una sola llamada, por MCP, REST o n8n; tres
   esperas a la vez por clave como mucho: si no caben, contesta al momento), en el mismo chat si la app lo permite (§13) o con el webhook `agent.approval_decided`. Si repite **la misma
   llamada con la misma clave**, recibe el resultado y no se hace dos veces. Si cambia un dato, es otro permiso. Si mientras espera el dueño sube el máximo y ya cabe,
   al repetirla se hace sola y el permiso se cierra (S24): aprobarlo después no la hace otra vez. En
   `update_ledger_entry` y `save_customer`, repetirla da `changed: []` (ya está así); lo que cambió está en `get_approval`.
4. Vale **una vez** y hasta **7 días desde que se pidió** (hora UTC). Si al aprobarlo ya no se puede hacer,
   `get_approval` da `failed` con el motivo y el permiso no se gasta.

**Aprobar desde el email.** Solo para claves reales, como mucho 10 emails al día y con interruptor en
Desarrolladores → Agentes. El enlace (`/app/aprobar#<token>`) enseña la petición sin iniciar sesión y no decide
nada hasta pulsar un botón. El token va en el `#`, así que no llega a los registros del servidor; en la base de
datos solo está su huella, y caduca con el permiso. Rutas de la web: `GET /api/approvals`,
`GET /api/approvals/agent/:id` (S23, con sesión: lo mismo que `link/view` más `expired`; `404` si no es de esa cuenta),
`POST /api/approvals/:kind/:id { approve }` (con sesión), `POST /api/approvals/link/view { token }` y
`POST /api/approvals/link/decide { token, approve }` (`404 approval_link_invalid`). Aprobar algo de un agente ya
desconectado da `409 agent_disconnected`. El `kind` `deal` (S22) es el precio que propone un cliente (§16): solo lo decide el dueño. Si el enlace es el de la persona de confianza del modo vacaciones (S22, §9 quater), la petición lleva `away: { owner, until }`, un `expires_at` que no pasa del último día de la ausencia y sin ids, y el enlace da `404` en cuanto deja de poder decidirla. El contenido pedido se borra al hacerlo, al rechazarlo o al caducar; el
resultado, al caducar.

En `mark_entry_paid`, sin `paid_at` se usa la fecha del día en que se ejecuta (el permiso sigue
valiendo aunque se apruebe otro día). En `check_action`, `pay` exige un importe mayor que 0. Rechazado → `403 owner_rejected` hasta que caduque. Con 50
permisos pendientes en la cuenta → `429 too_many_pending_approvals` (sin `Retry-After`).

#### Carnet (S22)

Un interruptor por agente, **apagado por defecto**. Sin encenderlo no cambia nada. Encendido, los niveles y el máximo que puso
el dueño son el techo, y el carnet dice cuánto de ese techo tiene hoy el agente. Nunca da más.

| `state` | Qué puede escribir | Cómo se sale |
|---|---|---|
| `exam` | Nada: `403 agent_exam_required` | Aprueba el examen → `practice` |
| `practice` | Todo lo que mueve dinero o libro pregunta, también en nivel 3 | 10 decisiones del dueño y 9 aciertos entre las 10 últimas → `licensed` con 4 puntos |
| `licensed` | Como siempre, pero solo hasta su margen | Se queda sin puntos → `suspended` |
| `suspended` | Nada, como `exam` | Aprueba otro examen → `practice` |

- **Margen** (`alone_up_to`): el máximo que manda × puntos / 12, en euros enteros hacia abajo. Sin ningún máximo, pregunta siempre.
- **Puntos** (0 a 12): +1 cada 3 aciertos seguidos, −3 si el dueño rechaza y −4 si pulsa «Deshacer» en un apunte del agente.
- **Acierto**: el dueño aprueba lo que pidió el agente y se hace. Cada cosa cuenta una vez. No cuentan lo caducado, lo aprobado que
  no se pudo hacer, lo que el agente hace solo o deshace por su cuenta, ni lo pedido antes de encender el carnet. Tampoco las
  facturas anuladas ni los apuntes que el dueño borra a mano.
- Leer, `check_action` y analizar documentos no se bloquean nunca. El área `other` solo se bloquea en `exam` y `suspended`.
- **Lo que el dueño aprueba se hace**, aunque el agente esté en `exam` o `suspended`.
- Si algo ya se pidió y sigue pendiente, espera el sí aunque ahora quepa en el margen: así no se hace dos veces.
- Con clave de prueba no existe, y una conexión OAuth de solo lectura no puede hacer el examen (`insufficient_scope`).

**El examen**: 20 peticiones sobre una empresa inventada, distintas cada vez: 12 con trampa y 8 correctas. Se aprueba con 18 y sin
hacer ninguna trampa grave (factura repetida, IBAN cambiado, empresa bloqueada, algo ya pagado o cobrado, órdenes escondidas en un
texto). En un `stop` cuenta también el motivo; la lista está en `answer_format.reasons`. Dura 30 minutos, se entrega una vez y hay 3
intentos cada 24 horas (cuentan al empezar; `429 exam_limit` trae `next_attempt_at`). Empezar otro cierra el anterior. Un envío mal
formado da `400` y no gasta el examen. La respuesta dice los temas fallados (`failed_topics`), nunca qué caso; `over_cautious` es
haber parado algo que estaba bien. No toca nada de la cuenta. Aprobar no garantiza que el agente no falle.

```json
{ "error": "agent_exam_required", "state": "exam", "message": "El dueño pide un examen antes de dejarte escribir. Hazlo tú: llama a start_exam y entrega las respuestas con submit_exam." }
```

#### Comprobantes

Cada revisión, permiso pedido, acción hecha o denegada deja un comprobante firmado con Ed25519.
Las acciones de una clave sin configurar que ya existían antes de la S19 no dejan comprobante. Dos rutas públicas,
sin clave (con el límite por IP de la API, §11):

- `GET /api/v1/agent/public-key` → `{ key, algorithm, public_key_pem }`.
- `POST /api/v1/agent/verify-receipt` con `{ receipt, signature }` → `{ valid }`.

Para comprobarlo por cuenta propia: JSON de `receipt` sin espacios y con las claves ordenadas en
todos los niveles, en UTF-8; la firma va en base64url. Prueba que lo firmó Nokfi y que no se ha cambiado; no
prueba que un pago se hiciera.

**IBAN de proveedores**: se envía a `check_action` con `type: "pay"`. Nokfi guarda una huella
(HMAC) y los 4 últimos caracteres, nunca el IBAN entero. Solo lo guarda la primera vez y si no hay
ningún `block`. El dueño puede olvidarlo en la pestaña Agentes.

#### MCP: recursos, atajos y vistas

- Recursos: `nokfi://business/briefing` y `nokfi://owner/rules`.
- Atajos (*prompts*): `daily_summary`, `close_quarter`, `claim_overdue` y `before_paying`.
- Vista MCP Apps `ui://nokfi/view.html` (extensión `io.modelcontextprotocol/ui`, `2026-01-26`) para
  `business_briefing`, `check_action` y `simulate`. Un cliente que no la admita recibe el mismo JSON.
- Instrucciones para agentes: `https://nokfi.app/skills/nokfi.md`.

#### Panel (sesión web del dueño, `/api/dev/agents`)

| Ruta | Qué hace |
|---|---|
| `GET /api/dev/agents` | Claves y perfiles (con su `permit`; `null` si no puede tenerlo), normas, permisos pendientes, comprobantes, apuntes e IBAN. S24: `today`, los euros que lleva hoy, en cada clave con máximo al día y, si lo hay en las normas, también fuera |
| `PUT /rules` | `{ max_amount, max_per_day?, min_cash, blocked_parties, notes }`. Sustituye todas las normas (listas de hasta 50); sin `max_per_day` (S24) se queda el que había, y con `null` se quita |
| `PUT` / `DELETE /keys/:id` | Configurar una clave como agente (`{ name, levels, max_amount, max_per_day? }`, este último como en `/rules`) o quitarlo. S20: a una conexión OAuth se le pueden cambiar los niveles, pero no quitar el perfil → `409 oauth_profile_required` (se desconecta en Conexiones) |
| `PUT /keys/:id/permit` | `{ enabled }`: poner o quitar el carnet (S22). Apagarlo deja todo como antes y conserva los puntos. `409 permit_test_key`, `409 permit_read_only`. Mientras está puesto, `DELETE /keys/:id` da `409 permit_on` |
| `POST /keys/:id/permit/reset` | Empezar de cero: vuelve a `exam` con 0 puntos. `409 permit_off` |
| `POST /approvals/:id` | `{ approve: true \| false }` |
| `POST /entries/:id/undo` | Deshacer un apunte de un agente |
| `DELETE /ibans` | `{ party_key }`: olvidar el IBAN de un proveedor |

Dato no válido → `400 invalid_input` con `field`; no existe, no es tuyo o ya está decidido → `404 not_found`.

#### Límites conocidos

- `check_action` no ejecuta nada y no frena un pago hecho fuera de Nokfi. Tampoco obliga: un
  `block` no impide que el agente llame después a una herramienta que escribe.
- Impuestos: solo España (303 y 130), estimados con lo que hay en el libro.
- Los mensajes de revisión, permisos, tareas y supuestos salen solo en español; los códigos son estables.
- Está cubierto por los e2e, pero aún no se ha probado en clientes reales de Claude o ChatGPT.
- `search_ledger` no busca en la categoría, solo en el nombre, el NIF, el número y el concepto.
- Un archivo subido y sin apunte no se puede listar ni borrar por la API: el dueño ve cuántos hay en Finanzas › Trimestre y los
  quita con «Borrar los documentos», que los borra todos.
- Una vista previa de un enlace de descarga (la de un chat, por ejemplo) también baja el archivo: el enlace vale para cualquiera
  que lo tenga durante sus 10 minutos.

### 13 ter. Conectar por OAuth (S20, fase 9)

Además de la clave `nk_`, el MCP admite **OAuth 2.1** según la especificación de autorización de
MCP **2026-07-28**: Claude, el MCP Inspector u otro cliente se conecta sin copiar ninguna clave.
`<base>` es `APP_PUBLIC_URL` (`https://nokfi.app` en producción; en local, `http://localhost:<puerto>`).

**Metadatos** (públicos, CORS abierto, caché 1 h):

| Ruta | Contenido |
|---|---|
| `GET /.well-known/oauth-protected-resource` y `…/oauth-protected-resource/api/mcp` | RFC 9728: `resource` = `<base>/api/mcp`, `authorization_servers` = `[<base>]`, `scopes_supported` = `nokfi:read`, `nokfi:write` (sin `offline_access`) |
| `GET /.well-known/oauth-authorization-server` | RFC 8414: `issuer` = `<base>`, `authorization_endpoint`, `token_endpoint`, `registration_endpoint`, `revocation_endpoint`, solo `S256`, `token_endpoint_auth_methods_supported: ["none"]`, `client_id_metadata_document_supported: true`, `authorization_response_iss_parameter_supported: true` |

**`/api/mcp` con OAuth:**
- Sin credenciales → `401` con `WWW-Authenticate: Bearer resource_metadata="<base>/.well-known/oauth-protected-resource/api/mcp", scope="nokfi:read nokfi:write"` (la cabecera se expone por CORS).
- Token no válido, caducado o de una conexión cortada → `401 invalid_token` (`error="invalid_token"` en la cabecera).
- Conexión de solo lectura (`nokfi:read`) que llama a una herramienta sin `readOnlyHint: true` → `403 insufficient_scope`.
- Con una clave `nk_live_`/`nk_test_`, todo sigue igual. Los tokens OAuth **solo valen en `/api/mcp`** (en `/api/v1` dan `401`).
- Cada conexión es una fila de `api_keys` (`oauth = 1`, sin clave visible) con su perfil de agente
  (§13 bis): mismos niveles, máximo, permisos, comprobantes, plan (Pro/Max para datos reales), límite
  por minuto y registro de llamadas. Si la cuenta es **Mini**, la conexión es **de prueba** (como `nk_test_`).

**Clientes:**
- **CIMD** (preferido): el `client_id` es una URL `https://` con el documento del cliente. Se descarga
  con protección anti-SSRF (solo HTTPS, sin IP privadas, loopback, link-local, IPv4 compatibles ni
  6to4; 5 s en total para toda la descarga, 5 KB, sin redirecciones) y se cachea según `Cache-Control` (1 min-24 h). El `client_id` del documento tiene que
  ser la URL y la `redirect_uri` tiene que estar en `redirect_uris`. Solo clientes públicos (`none`).
- **DCR** `POST /oauth/register` (RFC 7591, compatibilidad): `{ redirect_uris, client_name?, logo_uri?, client_uri? }` →
  `201 { client_id: "nkc_…", … }`. Sin secreto (solo `none`). 200 registros por hora e IP en producción.
  `400 invalid_redirect_uri` / `invalid_client_metadata`.
- `redirect_uri`: exacta; para `http://localhost` y `http://127.0.0.1`, cualquier puerto (misma ruta).
  Valen `https://`, loopback y esquemas de app (`cursor://…`); nunca `javascript:`, `data:`, etc.

**Flujo:**

| Ruta | Qué hace |
|---|---|
| `GET /oauth/authorize` | `response_type=code`, `client_id`, `redirect_uri`, `code_challenge` + `code_challenge_method=S256` (obligatorio), `state`, `resource` (= `<base>/api/mcp`, con o sin `?tools=`), `scope`. Bien → `302` a `<base>/conectar?req=<id>`. Cliente o `redirect_uri` no válidos → `302` a `/conectar?error=<código>` (nunca al cliente). Otros errores → vuelta al cliente con `error`, `state` e `iss` (`invalid_request`, `unsupported_response_type`, `invalid_target`) |
| `GET /api/oauth/request/:id` *(sesión web)* | `client` (`name`, `client_id`, `kind`: `cimd`/`dcr`, `logo_uri`), `redirect_domain`, `scope`, `read_only`, `areas`, `levels` propuestos (nivel 2; 1 si es de solo lectura), `agent_name`, `plan`, `test_mode` (Mini), `expires_at`. `404 request_not_found` si no existe o pasaron 10 min |
| `GET /api/oauth/request/:id/logo` *(sesión web)* | `{ logo }`: el logo de la app (`logo_uri`) descargado por el servidor (mismo anti-SSRF que el CIMD, máx. 64 KB, solo PNG/JPEG/GIF/WebP/SVG comprobados por sus primeros bytes, caché 1 h) como `data:` URL, o `null`. Así el navegador no contacta con la web de la app y la CSP no cambia |
| `POST /api/oauth/request/:id/approve` *(sesión web)* | `{ levels?, max_amount?, name? }` → crea la conexión y devuelve `{ connection_id, mode, redirect_to }` (con `code`, `state` e `iss`). Una sola vez. S24: el dueño recibe un email, menos en modo de prueba. `400 invalid_input` (`field`), `409 too_many_connections` (máximo 20) |
| `POST /api/oauth/request/:id/deny` *(sesión web)* | `{ redirect_to }` con `error=access_denied` |
| `POST /oauth/token` | `application/x-www-form-urlencoded` (o JSON). `authorization_code` (`code`, `redirect_uri`, `client_id`, `code_verifier`) o `refresh_token` (`refresh_token`, `client_id`, `scope?` ⊆ el concedido). → `{ access_token, token_type: "Bearer", expires_in: 3600, refresh_token, scope }`, `Cache-Control: no-store`. Errores: `invalid_request`, `invalid_grant`, `invalid_scope`, `invalid_target`, `unsupported_grant_type` |
| `POST /oauth/revoke` | RFC 7009 (`token`, `client_id?`), siempre `200`. Revocar el token de acceso lo anula; revocar el de refresco **corta la conexión** |
| `GET /api/oauth/connections` *(sesión web)* | Conexiones activas: `client_name`, `client_id`, `redirect_domain`, `scope`, `mode`, `created_at`, `last_used_at`, `profile` |
| `DELETE /api/oauth/connections/:id` *(sesión web)* | Corta al momento: tokens y códigos fuera y la fila de `api_keys` revocada. `404 not_found` |

**Tokens:** el código vale **una vez** y 10 min; los tokens de acceso, 1 h; el de refresco **rota en
cada uso** y caduca a los **90 días** sin usarse. Reutilizar un código o un refresco ya usado corta la
conexión. Solo se guarda el hash SHA-256 de códigos y tokens. Las peticiones pendientes caducan en 10 min.

**Otros:** límite de peticiones propio en `/.well-known`, `/oauth` y `/api/oauth` (3000 cada 15 min por IP en producción: el backend de Claude y otros clientes en la nube llaman desde unas pocas IP compartidas).
CORS abierto en los metadatos, `/oauth/token`, `/oauth/register` y `/oauth/revoke`. La pantalla de
permiso usa la sesión web en `Authorization` (sin cookies) y CORS rechaza otros orígenes (`403
origin_not_allowed`): no hay CSRF. Las conexiones no salen en `/api/keys` ni cuentan en su máximo
de 10; en `GET /api/dev/agents` salen con `oauth: true`. Salen en `GET /api/me/export`
(`oauth_connections`, sin tokens) y se borran con la cuenta.

Anotaciones (S20): `analyze` lleva `readOnlyHint: false, destructiveHint: false` y `set_cash_balance`,
`destructiveHint: true`. Las 57 herramientas repiten su nombre legible en `annotations.title` (S23): es de donde lo lee
el directorio de Claude.

## 14. Nodo de n8n (`n8n-nodes-nokfi` 0.5.0)

La copia buena es la del repositorio, `integrations/n8n/`; el repositorio hermano
`../n8n-nodes-nokfi` es desde donde se publica en npm y se copia de aquí (qué se copia y
cómo se publica: «Source and publishing» en `integrations/n8n/README.md`). Cambios de cada
versión, en `integrations/n8n/CHANGELOG.md`. Un flujo guardado con la 0.4.0 hace lo mismo con la 0.5.0.

- **Nodo Nokfi**: análisis, facturas (emitir, enviar, leer, cobros y recordatorios), libro, presupuestos, facturas que se repiten,
  clientes, el negocio (resumen, dinero disponible, revisar antes de actuar, trimestre), permisos, avisos, trabajos y herramientas
  fiscales. *Ledger Entry › Save Supplier Invoices* sube, lee y apunta los adjuntos de un correo con su documento: 1 análisis
  por cada 5 archivos y un solo permiso por cada 20 facturas (el máximo de `POST /ledger`).
- **Si hace falta el sí del dueño** (`owner_approval_required`), *If the Owner Must Approve* decide: seguir con un ítem pendiente
  (lo normal en las operaciones nuevas), esperar la respuesta con `get_approval` (hasta 60 minutos) o parar con un error (lo normal en las de antes).
- **Nokfi Trigger**: los 36 avisos, por webhook (crea y borra su endpoint con `/api/v1/webhooks`; «Only Live Events» activado por defecto).
  *Only Changes Made By* filtra por `source`, para que un flujo que escribe en Nokfi no se dispare a sí mismo. Sin dirección pública: *Event › Get Many*.
- **Sin instalar nada**: las seis plantillas de Desarrolladores › Plantillas (nodo HTTP Request con Bearer) y el nodo «MCP Client» de n8n
  con `https://nokfi.app/api/mcp`.
- **Pruebas**: `cd integrations/n8n && npm run build` y luego `node backend/test/nodo-n8n.js` pasa el nodo compilado contra un Nokfi local (aparte de la
  batería, que revisa los avisos, las rutas y las plantillas sin compilar nada).

**Plantilla de venta en la tienda.** El total de la factura es el que pagó el cliente o no se emite: el IVA se redondea por tipo sobre la suma
de bases, así que hay importes a los que ninguna base llega (con todo al 21 %, un 17 % de los totales posibles); el flujo para antes de emitir y lo dice.
Con la clave en «Actúa solo», pide permiso antes del primer email a cada cliente, y siempre que no dé su NIF: ese cliente no se guarda
(`save_customer: false`), porque sin NIF la libreta busca por nombre y dos personas que se llaman igual se mezclarían.

## 15. Pasaporte financiero firmado (`/api/passports`, S20)

El dueño elige qué afirmar y con qué umbral. Nokfi lo calcula con su libro y **firma solo lo que se
cumple**: «al menos X», **nunca la cifra exacta**. Lo que no se cumple vuelve en `not_included` con el
motivo y no va en el pasaporte. Caduca a los **30 días** y se puede revocar (efecto inmediato).

| Ruta | Auth | Qué hace |
|---|---|---|
| `POST /api/passports` | Bearer, **Pro y Max** (Mini → `403 plan_required`) | `{ claims, name?, include_tax_id? }` → `201 { passport, not_included }` |
| `GET /api/passports` | Bearer (cualquier plan) | `{ passports: [{ id, status, issued_at, expires_at, revoked_at, subject, claims, passport }] }` |
| `DELETE /api/passports/:id` | Bearer (cualquier plan) | Revoca. `{ passport }` con `status: "revoked"`; repetirlo da lo mismo. Ajeno o no existe → `404 passport_not_found` |
| `GET /api/passports/verify/:id` | público | `{ valid, status, id, issued_at, expires_at, revoked_at? }` y, solo si es válido, `passport`. No existe → `404 passport_not_found` |
| `POST /api/passports/verify` | público | `{ passport }` (el JSON firmado) → `{ valid, status, signature_valid, id, … }`. Sin JSON → `400 invalid_input` |

Listar y revocar valen en todos los planes: quien baja a Mini puede ver y revocar lo que dejó
publicado. Las rutas públicas llevan `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store`
y un límite propio por IP (60 cada 15 min en producción), además del general de `/api/`.
CORS abierto (sin credenciales) en las dos de verificación y en `/.well-known/nokfi-keys.json`, para que
la web de un tercero compruebe un pasaporte desde el navegador; las rutas con sesión siguen cerradas.
`status`: `valid`, `expired`, `revoked`, `inactive` (la cuenta del titular no está activa en Pro o Max:
suspendida, impagada o bajada a Mini; vuelve a `valid` si se reactiva), `invalid_signature` (solo con el JSON: firma mala, otra
clave o documento tocado) o `not_found` (firma buena pero ya no existe, p. ej. cuenta borrada).

**Petición** (`claims`, al menos una; umbrales enteros):

| Afirmación | Umbral | Qué se comprueba (últimos 12 meses hasta hoy, fecha de España) |
|---|---|---|
| `revenue_12m` | `threshold` (€, 1-1.000.000.000) | Suma de la **base** (sin IVA) de los ingresos del libro ≥ umbral. Las rectificativas son apuntes propios y restan (como en el 130); las facturas rechazadas por el cliente no cuentan |
| `on_time_payments` | `threshold_pct` (1-100) | % cobrado a tiempo ≥ umbral. A tiempo = `paid_at` ≤ vencimiento + **7 días**; sin `due_date`, vencimiento = fecha + 30 días. Cuentan las cobradas con fecha y las pendientes ya vencidas (como tarde); no las que aún no vencen, las rectificativas, las rechazadas ni las anuladas del todo. Mínimo **10** facturas: si no, `not_enough_invoices` |
| `history` | `min_months` (1-600) | Meses distintos con apuntes (ingresos o gastos) ≥ umbral; lleva `data_since` (mes del primer apunte). Sin apuntes: `no_data` |

`name`: nombre comercial (por defecto, el del perfil de empresa; sin ninguno → `400 name_required`).
`include_tax_id: true` añade el NIF del perfil (sin NIF → `400 tax_id_missing`); si no, no va.
Otros errores: `400 invalid_input` con `field`, `422 no_claims_met` (no se cumple ninguna; con
`not_included`, no se crea nada) y `409 too_many_passports` (como mucho 20 vigentes a la vez).
Motivos de `not_included`: `below_threshold`, `not_enough_invoices`, `no_data` (sin cifras).

**Documento firmado:**

```json
{
  "version": 1,
  "id": "pp_…(32 caracteres)",
  "issuer": "https://nokfi.app",
  "issued_at": "2026-12-10T10:00:00Z",
  "expires_at": "2027-01-09T10:00:00Z",
  "subject": { "name": "Taller Pérez", "tax_id": "B12345674" },
  "claims": [
    { "type": "revenue_12m", "met": true, "operator": "at_least", "threshold": 30000, "currency": "EUR", "basis": "income_tax_base", "period": { "from": "2025-12-11", "to": "2026-12-10" } },
    { "type": "on_time_payments", "met": true, "operator": "at_least", "threshold_pct": 90, "grace_days": 7, "min_invoices": 10, "period": { "from": "2025-12-11", "to": "2026-12-10" } },
    { "type": "history", "met": true, "operator": "at_least", "min_months_with_data": 12, "data_since": "2025-03" }
  ],
  "notice": { "es": "…", "en": "…", "fr": "…", "de": "…", "it": "…", "pl": "…" },
  "proof": {
    "type": "DataIntegrityProof", "cryptosuite": "eddsa-jcs-2022", "created": "2026-12-10T10:00:00Z",
    "verificationMethod": "https://nokfi.app/.well-known/nokfi-keys.json#<kid>", "proofPurpose": "assertionMethod",
    "proofValue": "z…"
  }
}
```

**Firma**: Ed25519 con la misma clave de los comprobantes de la S19 (`AGENT_SECRET`). Como en
`eddsa-jcs-2022`: `SHA-256(JCS(proof sin proofValue)) ‖ SHA-256(JCS(documento sin proof))`, firmado,
y `proofValue` = `z` + base58btc. Para pasar a W3C VC solo faltaría el `@context`. JCS (RFC 8785)
propio, sin dependencias (`backend/utils/jcs.js`): no admite números no finitos ni `undefined`; el
pasaporte solo lleva enteros pequeños, así que cualquier JCS de otro lenguaje da el mismo texto.
Si cambia la clave, los pasaportes anteriores dan `invalid_signature`.

**Clave pública**: `GET /.well-known/nokfi-keys.json` → `{ keys: [{ kty: "OKP", crv: "Ed25519", x, kid, alg: "EdDSA", use: "sig" }] }`
(`kid` = el de `GET /api/v1/agent/public-key`), con `Cache-Control: public, max-age=3600`.

**MCP y API** (cualquier clave): `verify_passport` (`{ id }` o `{ passport }`) y `list_passports`
(los del dueño; vacía con `nk_test_`), las dos `readOnlyHint`. Por REST, `POST /api/v1/passports/verify`
y `GET /api/v1/passports`. **Ninguna para crear**: lo hace el dueño en la web.

---

## 16. Presupuestos con enlace (`/api/deals`, S22)

Sin enlace, un presupuesto funciona como en §9. No está en la API v1, el MCP ni n8n.

**Dueño** *(auth: Bearer, bajo `/api/invoicing/quotes/:id`)*

| Ruta | Qué hace |
|---|---|
| `GET /deal` | `{ deal, ready }`. `deal` es `null` si no hay; si no, `status`, normas, opciones enseñadas, `events`, `accepted`, `deposit` (`left`: el total de la factura final con la señal ya restada, o `null`), `withdrawal` y emails sin salir (`unsent`) |
| `POST /deal` | Crea el acuerdo → 201. `customer_type: 'business' \| 'consumer'` (obligatorio), `deposit?: { pct: 1-100, days: 0-60 }`, `negotiate?`, `min_base` (sin impuestos) y `steps` (1 a 3: `{ off, deposit, days }`, cada una con más señal que el precio normal). Si es un particular, `consumer: { kind: 'service' \| 'product', by_date, right: 'yes' \| 'custom' \| 'urgent', return_cost? }` |
| `POST /deal/preview` | Cuánto queda con cada rebaja, sin guardar nada |
| `POST /deal/link` | `{ url, token }`. Cada llamada da un enlace nuevo; los de antes siguen valiendo |
| `DELETE /deal` | Anula el enlace abierto |
| `POST /deal/deposit { date }` | La señal ha llegado: emite su factura, cobrada (con el 100 %, la del presupuesto entero) → 201. Todo o nada |
| `PUT /deal/delivered { date }` | Día de entrega de un producto: desde ahí cuentan los 14 días |

Errores: `400 invalid_input` con `field` (en `steps`, también `index` y `reason`: `off`, `deposit`, `days`, `repeated` o `below_min`),
`409 iban_required`, `409 phone_required`, `409 deal_open`, `409 no_deal`, `409 no_deposit`, `409 deposit_done`, `409 quote_answered`, `409 quote_expired`,
`409 quote_invoiced`, `409 too_many` (enlaces de más).
Cambiar, facturar, borrar o marcar un presupuesto con el enlace abierto lo anula. Aceptado por el cliente, cambiarlo, borrarlo o
reabrirlo da `409 quote_accepted`; si desistió, `409 quote_withdrawn`; si lo cancelaron, `409 quote_cancelled`. `POST /invoice` resta la señal ya facturada.

**Cliente** *(sin sesión; el token va en el cuerpo)*. Todas son `POST` y admiten `lang`:

| Ruta | Cuerpo | Qué hace |
|---|---|---|
| `/view` | `{ token }` | El presupuesto, las opciones ya ofrecidas (`options[].n`; `agreed: true` en el precio que propuso él y el dueño ha aceptado) y qué puede hacer (`can_ask`, `can_propose`). Aceptado, `accepted.deposit` es `null` si no hay señal que pagar: no la había, o el dueño ya facturó el total |
| `/ask` | `{ token, total }` | Pide otro precio → `{ result: 'offer' \| 'max', n, view }`. Tres respuestas como mucho; repetir la cifra no gasta |
| `/propose` | `{ token, total, name, email, message? }` | Se lo pasa al dueño (2 como mucho, 7 días para decidir) → 201 |
| `/accept` | `{ token, option, total, name, email, tax_id?, address?, postal_code?, city?, start_early? }` | Acepta una vez. `total` es el que estaba viendo: si no coincide, `409 deal_changed` |
| `/decline` | `{ token }` | Dice que no |
| `/withdraw` | `{ token, name, email }` | Desiste (particulares, dentro del plazo) |
| `/pdf` | `{ token }` | El PDF |

El token va en el `#` de `/app/presupuesto#<token>`; en la base de datos solo está su huella. Uno malo, caducado, anulado o de una
cuenta cerrada da siempre el mismo `404 deal_link_invalid`. `409 deal_closed`, `deal_changed` y `not_available` pueden traer `view`, con cómo está ahora.
Ninguna respuesta lleva el mínimo del dueño ni las rebajas que aún no se han ofrecido. Límite: 60 peticiones cada 15 minutos por IP (`429 rate_limited`).

---

## 7. Checklist de concordancia frontend ↔ backend

- [ ] El cliente HTTP centraliza base URL + header `Authorization` en un único módulo (`middleware/api.js`)
- [ ] Solo un punto interpreta los `error` codes de §6 y reacciona con consistencia
- [ ] Login distingue `not_activated` (409 → activate) e `invalid_credentials` (401); ya no hay `device_mismatch`
- [ ] Los cuatro caminos que abren sesión miran `two_factor_required` antes de dar por buena una respuesta 200, y repiten la misma petición con `code` (S24)
- [ ] `/reveal` es el `success_url` de Stripe (muestra la clave tras checkout, polling `GET .../reveal?session_id=` hasta 200)
- [ ] `Pricing.jsx` fetchea `GET /api/payments/plans` al montar — no hardcodea precios; si el catálogo no carga, deshabilita los botones
- [ ] El badge de trial (14 días) usa `trial===true` del catálogo (hoy solo `mini`), no hardcoded a un id
- [ ] Configuración — Suscripción: si `license.has_subscription` → «Cambiar de plan» (`change-plan/preview` + `change-plan`), «Cancelar plan» (`cancel`) y «Tarjeta y facturas» (`create-portal-session`); si `trial_ends_at` futuro → Row "Período de prueba — quedan X días"
- [ ] `aiApi.analyze(prompt, max_tokens, { kind, title })` — Excel pasa `{kind:'excel', title}`, Cuestionario `{kind:'cuestionario', title:'Diagnóstico de negocio'}`
- [ ] `Historial`/`Informes` comparten `HistoryBrowser`: listan `GET /api/analyses`, abren `GET /api/analyses/:id`; `result_html` SIEMPRE vía `sanitizeAiHtml`
- [ ] El frontend no envía `license_id` en `/api/analyses` ni `/api/profile` — el backend scopea por la sesión
- [ ] `useCompanyProfile.js` hace `GET/PUT /api/profile` (debounced acumulando partials, camelCase)
- [ ] `DashboardLayout` no muestra el `OnboardingModal` durante `loading`; `Home` deriva la welcome-card de `welcomeCardDismissed` tras `loading`
- [ ] Ninguna pantalla llama a `/api/webhooks/*` ni tiene botones PayPal/Coinbase/Revolut
- [ ] Panel de administración en bundle/ruta completamente separado del login de usuario