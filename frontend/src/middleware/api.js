/**
 * middleware/api.js
 *
 * Único punto de comunicación con el backend. Ningún componente debe
 * usar fetch() directamente. Sigue el contrato de nokfi_api_contract.md.
 */

// Sin VITE_API_URL se usa el backend de desarrollo; `vite build` avisa si falta
// (scripts/api-url-check.mjs, S15b T4): en producción se construye con VITE_API_URL=/api.
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

let sessionToken = null;
let onSessionExpired = null;

export function setSessionExpiredHandler(fn) { onSessionExpired = fn; }
export function setSessionToken(token) { sessionToken = token; }
export function getSessionToken() { return sessionToken; }

// S24: crear una clave o descargar los datos pide otra vez la contraseña si hace más de 10 minutos que se puso
// (403 `confirm_required`). La pide components/ConfirmPassword.jsx y la petición se repite sola.
let askPassword = null, asking = null;
export function setPasswordPrompt(fn) { askPassword = fn; }

// Respuestas aplazadas (backend services/deferred.js): si la IA tarda (p. ej. la
// IA local del servidor), la petición devuelve 202 { pending } y aquí se consulta
// /pending/:id hasta tener el resultado, que llega como si fuera la respuesta
// original. Mientras, se avisa con el evento `nokfi:ai-wait` (lo pinta ToastContext).
const PENDING_MAX_MS = 20 * 60 * 1000;
// S15b T4 (D4): la espera se corta al abortar, para cancelar en el servidor en el acto.
const sleep = (ms, signal) => new Promise(r => {
  const t = setTimeout(r, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); r(); }, { once: true });
});
let waiting = 0;
function setWaiting(delta) {
  waiting = Math.max(0, waiting + delta);
  try { window.dispatchEvent(new CustomEvent('nokfi:ai-wait', { detail: { waiting } })); } catch { /* sin window (tests) */ }
}

const ABORTED = { ok: false, status: 0, aborted: true, data: { error: 'aborted' } };

// S15b T4 (D4): la respuesta aplazada ya no interesa → se cancela también en el
// servidor (deja la cola de la IA local y, si era un análisis, no gasta crédito).
function cancelPending(id, auth) {
  request(`/pending/${encodeURIComponent(id)}`, { method: 'DELETE', auth, noDefer: true }).catch(() => {});
  return ABORTED;
}

async function waitPending(id, auth, signal) {
  setWaiting(1);
  try {
    const t0 = Date.now();
    for (let i = 0; Date.now() - t0 < PENDING_MAX_MS; i++) {
      await sleep(i < 5 ? 3000 : 5000, signal);
      if (signal?.aborted) return cancelPending(id, auth); // S15b D4: ya no interesa (p. ej. otro tono)
      const r = await request(`/pending/${encodeURIComponent(id)}`, { auth, noDefer: true, signal });
      if (r.aborted) return cancelPending(id, auth);
      if (r.status === 202 && r.data?.pending) continue;
      if (r.status === 0) continue; // un corte de red puntual no pierde el trabajo
      return r;
    }
    return { ok: false, status: 504, data: { error: 'ai_timeout' } };
  } finally {
    setWaiting(-1);
  }
}

async function request(path, { method = 'GET', body, auth = false, isFormData = false, noDefer = false, signal, headers: extraHeaders } = {}) {
  const headers = { ...(extraHeaders || {}) };
  if (!isFormData) headers['Content-Type'] = 'application/json';
  if (auth && sessionToken) headers['Authorization'] = `Bearer ${sessionToken}`;

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
      signal
    });
  } catch {
    if (signal?.aborted) return ABORTED;
    return { ok: false, status: 0, data: { error: 'network_error', message: 'No se pudo conectar con el servidor.' } };
  }

  // #8 (sesión 2): no parsear como JSON lo que no lo es. Si el backend (o un
  // intermediario) devuelve HTML — 502 de Cloudflare, error de nginx — res.json()
  // lanzaba y el catch lo tragaba como data={}, dejando estados de UI confusos
  // (éxito vacío). Ahora se mira el content-type y se devuelve un error claro.
  let data = {};
  const contentType = res.headers.get('content-type') || '';
  if (res.status === 204) {
    data = {};
  } else if (contentType.includes('application/json')) {
    try { data = await res.json(); } catch { data = {}; /* JSON malformado */ }
  } else if (res.status === 413) {
    // Nginx corta cuerpos > 10 MB con HTML: lote de archivos demasiado grande.
    await res.text().catch(() => '');
    data = { error: 'payload_too_large' };
  } else {
    await res.text().catch(() => ''); // drenar el body
    data = { error: 'non_json_response', message: 'El servidor no respondió correctamente. Inténtalo de nuevo en unos minutos.' };
  }

  // #10 (sesión 2): añadidos no_token y license_inactive, y se acepta también
  // 403 (verify devuelve 403 license_inactive) — antes esos códigos caían en
  // mensajes genéricos en vez de cerrar la sesión con el motivo correcto.
  const sessionErrors = ['session_invalid', 'auth_required', 'license_not_found', 'no_token', 'license_inactive'];
  if (auth && (res.status === 401 || res.status === 403) && sessionErrors.includes(data.error)) {
    sessionToken = null;
    if (onSessionExpired) onSessionExpired(data.error);
  }
  if (auth && data.error === 'confirm_required' && askPassword) {
    asking ||= askPassword().finally(() => { asking = null; });
    return (await asking) ? request(path, { method, body, auth, isFormData, noDefer, signal, headers: extraHeaders }) : ABORTED;
  }

  if (!noDefer && res.status === 202 && typeof data.pending === 'string') return waitPending(data.pending, auth, signal);
  return { ok: res.ok, status: res.status, data };
}

// S24: `code` = el de la verificación en dos pasos. Sin él, si la cuenta la tiene, contesta { two_factor_required: true }
// y se repite la misma petición con el código (components/TwoFactorStep.jsx).
export const authApi = {
  activate: (email, license_key, password, device_name, code) =>
    request('/auth/activate', { method: 'POST', body: { email, license_key, password, device_name, code } }),
  login: (email, license_key, password, code) =>
    request('/auth/login', { method: 'POST', body: { email, license_key, password, code } }),
  verify: () => request('/auth/verify', { method: 'POST', auth: true }),
  logout: () => request('/auth/logout', { method: 'POST', auth: true }),
  requestPasswordReset: (email, license_key) =>
    request('/auth/request-password-reset', { method: 'POST', body: { email, license_key } }),
  confirmPasswordReset: (token, new_password, device_name, code) =>
    request('/auth/confirm-password-reset', { method: 'POST', body: { token, new_password, device_name, code } }),
  // Recuperación de acceso con OTP (olvido de clave y/o contraseña) — página /recuperar
  requestRecovery: (email) =>
    request('/auth/request-recovery', { method: 'POST', body: { email } }),
  verifyRecoveryOtp: (email, code) =>
    request('/auth/verify-recovery-otp', { method: 'POST', body: { email, code } }),
  resendRecoveredKeys: (recovery_token) =>
    request('/auth/resend-recovered-keys', { method: 'POST', body: { recovery_token } }),
  confirmRecovery: (recovery_token, license_key, new_password, device_name, code) =>
    request('/auth/confirm-recovery', { method: 'POST', body: { recovery_token, license_key, new_password, device_name, code } }),
  // S24: el enlace del email para cambiar el de la cuenta, o para pararlo. El token, en el cuerpo.
  viewEmailLink: (token) => request('/auth/email-link/view', { method: 'POST', body: { token } }),
  useEmailLink: (token) => request('/auth/email-link/use', { method: 'POST', body: { token } }),
  revealKey: (password) => request('/auth/reveal-key', { method: 'POST', auth: true, body: { password } }),
  changePassword: (current_password, new_password) =>
    request('/auth/change-password', { method: 'POST', auth: true, body: { current_password, new_password } })
};

// S24: Configuración › Seguridad. `code` vale de la app o de recuperación.
export const securityApi = {
  get: () => request('/security', { auth: true }),
  confirm: (password) => request('/security/confirm', { method: 'POST', auth: true, body: { password } }),
  changeEmail: (email, password, code) => request('/security/email', { method: 'POST', auth: true, body: { email, password, code } }),
  cutAccess: () => request('/security/access', { method: 'DELETE', auth: true }),
  setup: (password) => request('/security/two-factor/setup', { method: 'POST', auth: true, body: { password } }),
  enable: (code) => request('/security/two-factor/enable', { method: 'POST', auth: true, body: { code } }),
  newCodes: (password, code) => request('/security/two-factor/codes', { method: 'POST', auth: true, body: { password, code } }),
  disable: (password, code) => request('/security/two-factor/disable', { method: 'POST', auth: true, body: { password, code } })
};

// Sesión 4 (F2): el navegador manda el TIPO de análisis y los DATOS; el
// backend arma el prompt (plantillas + perfil + idioma) y devuelve un informe
// estructurado (F1). `job` encadena los lotes de una misma petición (carpeta,
// facturas): 1 petición del usuario = 1 análisis de la cuota.
export const aiApi = {
  run: async (task, input, { lang, title, job } = {}) => {
    const result = await request('/ai/analyze', { method: 'POST', auth: true, body: { task, input, lang, title, job } });
    const quotaExceeded = ['ai_quota_exceeded', 'license_daily_limit_reached'].includes(result.data?.error);
    return { ...result, quotaExceeded };
  }
};

// C2 — tareas del plan de acción (marcables, persistentes por licencia).
export const actionsApi = {
  list: () => request('/actions', { auth: true }),
  setDone: (id, done) => request(`/actions/${encodeURIComponent(id)}`, { method: 'PATCH', auth: true, body: { done } })
};

// C5 — asistente (modelos gratuitos, no gasta cuota; no se guarda la conversación).
export const chatApi = {
  send: (messages, { analysisId, lang } = {}) =>
    request('/chat', { method: 'POST', auth: true, body: { messages, analysis_id: analysisId, lang } })
};

// Núcleo de valor (sesión 4): V1 libro, V2 impuestos, V4 cobros, V5 fugas,
// V3 previsión, C4 calendario y el resumen del panel.
const qs = (o) => {
  const p = new URLSearchParams();
  Object.entries(o || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') p.set(k, v); });
  const s = p.toString();
  return s ? `?${s}` : '';
};
export const ledgerApi = {
  list: (filters) => request(`/ledger${qs(filters)}`, { auth: true }),
  create: (entries, force = false) => request('/ledger', { method: 'POST', auth: true, body: { entries, force } }),
  update: (id, partial) => request(`/ledger/${encodeURIComponent(id)}`, { method: 'PATCH', auth: true, body: partial }),
  remove: (id) => request(`/ledger/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true })
};
export const financeApi = {
  taxes: (year, quarter) => request(`/finance/taxes${qs({ year, quarter })}`, { auth: true }),
  setReserve: (year, quarter, amount) => request('/finance/reserve', { method: 'PUT', auth: true, body: { year, quarter, amount } }),
  receivables: () => request('/finance/receivables', { auth: true }),
  collectionEmail: (entry_id, tone, lang, signal) => request('/finance/collection-email', { method: 'POST', auth: true, body: { entry_id, tone, lang }, signal }),
  claimed: (id) => request(`/finance/receivables/${encodeURIComponent(id)}/claimed`, { method: 'POST', auth: true }), // S24
  leaks: () => request('/finance/leaks', { auth: true }),
  dismissLeak: (party_key, party_name) => request('/finance/leaks/dismiss', { method: 'POST', auth: true, body: { party_key, party_name } }),
  restoreLeak: (party_key) => request('/finance/leaks/dismiss', { method: 'DELETE', auth: true, body: { party_key } }),
  taxPaid: (body) => request('/finance/tax-paid', { method: 'PUT', auth: true, body }), // S24
  forecast: (params) => request(`/finance/forecast${qs(params)}`, { auth: true }),
  calendar: (year) => request(`/finance/calendar${qs({ year })}`, { auth: true }),
  benchmark: () => request('/finance/benchmark', { auth: true })
};
/** S21: automatizaciones. */
export const automationsApi = {
  list: () => request('/automations', { auth: true }),
  preview: (recipe, config) => request(`/automations/${encodeURIComponent(recipe)}/preview`, { method: 'POST', auth: true, body: config }),
  save: (recipe, config) => request(`/automations/${encodeURIComponent(recipe)}`, { method: 'PUT', auth: true, body: config })
};

/** S22 — ¿Acerté?: cambios apuntados y su comparación a los tres meses. */
export const decisionsApi = {
  list: () => request('/decisions', { auth: true }),
  preview: (body) => request('/decisions/preview', { method: 'POST', auth: true, body }),
  create: (body) => request('/decisions', { method: 'POST', auth: true, body }),
  update: (id, body) => request(`/decisions/${id}`, { method: 'PATCH', auth: true, body }),
  remove: (id) => request(`/decisions/${id}`, { method: 'DELETE', auth: true })
};
/** S22 — Ponle una meta. `step`: what = do (hazlo) | done (hecho) | skip (no me interesa). */
export const goalsApi = {
  get: () => request('/goals', { auth: true }),
  check: (body) => request('/goals/check', { method: 'POST', auth: true, body }),
  create: (body) => request('/goals', { method: 'POST', auth: true, body }),
  update: (id, body) => request(`/goals/${id}`, { method: 'PATCH', auth: true, body }),
  drop: (id) => request(`/goals/${id}`, { method: 'DELETE', auth: true }),
  step: (id, stepId, what) => request(`/goals/${id}/steps/${stepId}/${what}`, { method: 'POST', auth: true }),
  close: (id, balance) => request(`/goals/${id}/close`, { method: 'POST', auth: true, body: { balance } })
};
/** S22: modo vacaciones. `link*`: la persona de confianza, sin sesión (el token del enlace es la credencial). */
export const awayApi = {
  get: () => request('/away', { auth: true }),
  check: (body) => request('/away/check', { method: 'POST', auth: true, body }),
  create: (body) => request('/away', { method: 'POST', auth: true, body }),
  update: (id, body) => request(`/away/${id}`, { method: 'PATCH', auth: true, body }),
  end: (id) => request(`/away/${id}/end`, { method: 'POST', auth: true }),
  cancel: (id) => request(`/away/${id}`, { method: 'DELETE', auth: true }),
  resend: (id) => request(`/away/${id}/resend`, { method: 'POST', auth: true }),
  linkView: (token) => request('/away/link/view', { method: 'POST', body: { token } }),
  linkAnswer: (token, accept) => request('/away/link/answer', { method: 'POST', body: { token, accept } })
};
/** S21: extracto del banco. */
export const bankApi = {
  get: () => request('/bank', { auth: true }),
  import: (movements, balance) => request('/bank/import', { method: 'POST', auth: true, body: { movements, balance } }),
  confirm: (items) => request('/bank/confirm', { method: 'POST', auth: true, body: { items } }),
  setState: (id, action) => request(`/bank/${encodeURIComponent(id)}`, { method: 'POST', auth: true, body: { action } }),
  remove: () => request('/bank', { method: 'DELETE', auth: true })
};
export const dashboardApi = { get: () => request('/dashboard', { auth: true }) };

/** Descarga un archivo con la sesión (PDF de una factura). Devuelve { ok, status, data? }. */
async function download(path, fallbackName, init) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, init || { headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {} });
  } catch {
    return { ok: false, status: 0, data: { error: 'network_error' } };
  }
  if (!res.ok) {
    const data = (res.headers.get('content-type') || '').includes('application/json') ? await res.json().catch(() => ({})) : {};
    return { ok: false, status: res.status, data };
  }
  let blob;
  try { blob = await res.blob(); } catch { return { ok: false, status: 0, data: { error: 'network_error' } }; } // S24: cortada a mitad
  const cd = res.headers.get('content-disposition') || '', utf8 = cd.match(/filename\*=UTF-8''([^;]+)/)?.[1];
  const name = (utf8 && decodeURIComponent(utf8)) || cd.match(/filename="([^"]+)"/)?.[1] || fallbackName;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return { ok: true, status: res.status };
}

/* ── S21: cerrar el trimestre (Finanzas → Trimestre) ── */
export const quarterApi = {
  get: (q) => request(`/quarter${qs({ q })}`, { auth: true }),
  setAdvisor: (email, lang) => request('/quarter/advisor', { method: 'PUT', auth: true, body: { email, lang } }),
  request: (body) => request('/quarter/requests', { method: 'POST', auth: true, body }),
  stop: (id) => request(`/quarter/requests/${encodeURIComponent(id)}/stop`, { method: 'POST', auth: true }),
  send: (quarter, message) => request('/quarter/send', { method: 'POST', auth: true, body: { quarter, message } }),
  package: (q) => download(`/quarter/package${qs({ q })}`, `trimestre_${q}.zip`),
  // El cuerpo es el propio archivo (Blob), no JSON.
  putFile: (entryId, blob, name) => request(`/quarter/files/${encodeURIComponent(entryId)}${qs({ name })}`, { method: 'PUT', auth: true, body: blob, isFormData: true }),
  getFile: (entryId) => download(`/quarter/files/${encodeURIComponent(entryId)}`, 'documento'),
  deleteFile: (entryId) => request(`/quarter/files/${encodeURIComponent(entryId)}`, { method: 'DELETE', auth: true }),
  deleteLoose: (id) => request(`/quarter/loose/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true }), // S24
  deleteFiles: () => request('/quarter/files', { method: 'DELETE', auth: true })
};

/* ── Sesión 11: emisión de facturas ── */
/** Clave aleatoria para Idempotency-Key (crypto.randomUUID solo existe en contextos seguros). */
export function newIdempotencyKey() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const b = new Uint8Array(16);
  globalThis.crypto.getRandomValues(b);
  return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
}

export const invoicingApi = {
  settings: () => request('/invoicing/settings', { auth: true }),
  saveSettings: (data) => request('/invoicing/settings', { method: 'PUT', auth: true, body: data }),
  customers: (q) => request(`/invoicing/customers${qs({ q })}`, { auth: true }),
  createCustomer: (data) => request('/invoicing/customers', { method: 'POST', auth: true, body: data }),
  updateCustomer: (id, data) => request(`/invoicing/customers/${encodeURIComponent(id)}`, { method: 'PATCH', auth: true, body: data }),
  removeCustomer: (id) => request(`/invoicing/customers/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true }),
  list: (filters) => request(`/invoicing/invoices${qs(filters)}`, { auth: true }),
  get: (id) => request(`/invoicing/invoices/${encodeURIComponent(id)}`, { auth: true }),
  // S15b T4 (A6): Idempotency-Key por intento de emisión (ver newIdempotencyKey).
  issue: (data, idempotencyKey) => request('/invoicing/invoices', { method: 'POST', auth: true, body: data, headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined }),
  cancel: (id, reason) => request(`/invoicing/invoices/${encodeURIComponent(id)}/cancel`, { method: 'POST', auth: true, body: { reason } }),
  send: (id, data) => request(`/invoicing/invoices/${encodeURIComponent(id)}/send`, { method: 'POST', auth: true, body: data }),
  pdf: (id, number) => download(`/invoicing/invoices/${encodeURIComponent(id)}/pdf`, `factura_${number || id}.pdf`),
  einvoice: (id, number, format) => download(`/invoicing/invoices/${encodeURIComponent(id)}/xml${qs({ format })}`, `factura_${number || id}_${format}`),
  // S21: presupuestos y facturas que se repiten.
  quotes: () => request('/invoicing/quotes', { auth: true }),
  quote: (id) => request(`/invoicing/quotes/${encodeURIComponent(id)}`, { auth: true }),
  saveQuote: (id, data) => request(`/invoicing/quotes${id ? `/${encodeURIComponent(id)}` : ''}`, { method: id ? 'PUT' : 'POST', auth: true, body: data }),
  removeQuote: (id) => request(`/invoicing/quotes/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true }),
  setQuoteStatus: (id, status) => request(`/invoicing/quotes/${encodeURIComponent(id)}/status`, { method: 'POST', auth: true, body: { status } }),
  sendQuote: (id, data) => request(`/invoicing/quotes/${encodeURIComponent(id)}/send`, { method: 'POST', auth: true, body: data }),
  quoteToInvoice: (id) => request(`/invoicing/quotes/${encodeURIComponent(id)}/invoice`, { method: 'POST', auth: true }),
  quotePdf: (id, number) => download(`/invoicing/quotes/${encodeURIComponent(id)}/pdf`, `presupuesto_${number || id}.pdf`),
  // S22: el enlace del cliente.
  deal: (id) => request(`/invoicing/quotes/${encodeURIComponent(id)}/deal`, { auth: true }),
  saveDeal: (id, data) => request(`/invoicing/quotes/${encodeURIComponent(id)}/deal`, { method: 'POST', auth: true, body: data }),
  cancelDeal: (id) => request(`/invoicing/quotes/${encodeURIComponent(id)}/deal`, { method: 'DELETE', auth: true }),
  previewDeal: (id, data, signal) => request(`/invoicing/quotes/${encodeURIComponent(id)}/deal/preview`, { method: 'POST', auth: true, body: data, signal }),
  dealLink: (id) => request(`/invoicing/quotes/${encodeURIComponent(id)}/deal/link`, { method: 'POST', auth: true }),
  dealDeposit: (id, date) => request(`/invoicing/quotes/${encodeURIComponent(id)}/deal/deposit`, { method: 'POST', auth: true, body: { date } }),
  dealDelivered: (id, date) => request(`/invoicing/quotes/${encodeURIComponent(id)}/deal/delivered`, { method: 'PUT', auth: true, body: { date } }),
  recurring: () => request('/invoicing/recurring', { auth: true }),
  createRecurring: (data) => request('/invoicing/recurring', { method: 'POST', auth: true, body: data }),
  updateRecurring: (id, data) => request(`/invoicing/recurring/${encodeURIComponent(id)}`, { method: 'PATCH', auth: true, body: data }),
  removeRecurring: (id) => request(`/invoicing/recurring/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true }),
  setStatus: (id, body) => request(`/invoicing/invoices/${encodeURIComponent(id)}/status`, { method: 'POST', auth: true, body }),
  verifactu: (filter) => request(`/invoicing/verifactu${qs({ filter })}`, { auth: true }),
  verifactuChain: () => request('/invoicing/verifactu/chain', { auth: true }),
  verifactuRetry: () => request('/invoicing/verifactu/retry', { method: 'POST', auth: true }),
  verifactuResubmit: (id) => request(`/invoicing/verifactu/records/${encodeURIComponent(id)}/resubmit`, { method: 'POST', auth: true })
};

// F4 — claves de API; C9 — mis datos (descargar / borrar la cuenta).
export const keysApi = {
  list: () => request('/keys', { auth: true }),
  summary: () => request('/keys/summary', { auth: true }),
  create: (name, { mode = 'live', client = '' } = {}) => request('/keys', { method: 'POST', auth: true, body: { name, mode, client } }),
  setClient: (id, client) => request(`/keys/${encodeURIComponent(id)}`, { method: 'PATCH', auth: true, body: { client } }),
  revoke: (id, { webhooksOff = false } = {}) => request(`/keys/${encodeURIComponent(id)}${qs({ webhooks: webhooksOff ? 'off' : undefined })}`, { method: 'DELETE', auth: true })
};
// Sesión 9 — panel de Desarrolladores (webhooks, registro, clientes, Playground).
export const devApi = {
  webhooks: () => request('/dev/webhooks', { auth: true }),
  createWebhook: (body) => request('/dev/webhooks', { method: 'POST', auth: true, body }),
  updateWebhook: (id, body) => request(`/dev/webhooks/${encodeURIComponent(id)}`, { method: 'PATCH', auth: true, body }),
  deleteWebhook: (id) => request(`/dev/webhooks/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true }),
  secret: (id) => request(`/dev/webhooks/${encodeURIComponent(id)}/secret`, { auth: true }),
  rotateSecret: (id) => request(`/dev/webhooks/${encodeURIComponent(id)}/rotate-secret`, { method: 'POST', auth: true }),
  testWebhook: (id) => request(`/dev/webhooks/${encodeURIComponent(id)}/test`, { method: 'POST', auth: true }),
  deliveries: (params) => request(`/dev/deliveries${qs(params)}`, { auth: true }),
  resend: (id) => request(`/dev/deliveries/${encodeURIComponent(id)}/resend`, { method: 'POST', auth: true }),
  calls: (params) => request(`/dev/calls${qs(params)}`, { auth: true }),
  callStats: (params) => request(`/dev/calls/stats${qs(params)}`, { auth: true }),
  clients: () => request('/dev/clients', { auth: true }),
  agents: () => request('/dev/agents', { auth: true }),
  saveAgent: (id, body) => request(`/dev/agents/keys/${encodeURIComponent(id)}`, { method: 'PUT', auth: true, body }),
  removeAgent: (id) => request(`/dev/agents/keys/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true }),
  setAgentPermit: (id, enabled) => request(`/dev/agents/keys/${encodeURIComponent(id)}/permit`, { method: 'PUT', auth: true, body: { enabled } }),
  resetAgentPermit: (id) => request(`/dev/agents/keys/${encodeURIComponent(id)}/permit/reset`, { method: 'POST', auth: true }),
  saveAgentRules: (body) => request('/dev/agents/rules', { method: 'PUT', auth: true, body }),
  setApprovalEmails: (enabled) => request('/dev/agents/approval-emails', { method: 'PUT', auth: true, body: { enabled } }),
  undoAgentEntry: (id) => request(`/dev/agents/entries/${encodeURIComponent(id)}/undo`, { method: 'POST', auth: true }),
  forgetIban: (party_key) => request('/dev/agents/ibans', { method: 'DELETE', auth: true, body: { party_key } }),
  playground: (body) => request('/dev/playground', { method: 'POST', auth: true, body })
};
// S20 (fase 9) — «Conectar con un clic»: pantalla de permiso (/conectar) y conexiones OAuth del MCP.
export const oauthApi = {
  request: (id) => request(`/oauth/request/${encodeURIComponent(id)}`, { auth: true }),
  logo: (id) => request(`/oauth/request/${encodeURIComponent(id)}/logo`, { auth: true }),
  approve: (id, body) => request(`/oauth/request/${encodeURIComponent(id)}/approve`, { method: 'POST', auth: true, body }),
  deny: (id) => request(`/oauth/request/${encodeURIComponent(id)}/deny`, { method: 'POST', auth: true }),
  connections: () => request('/oauth/connections', { auth: true }),
  disconnect: (id) => request(`/oauth/connections/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true })
};
// S21 — lo que espera el sí del dueño: con sesión (Inicio, Agentes) o con el enlace del email.
export const approvalsApi = {
  decide: (kind, id, approve) => request(`/approvals/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`, { method: 'POST', auth: true, body: { approve } }),
  view: (id) => request(`/approvals/agent/${encodeURIComponent(id)}`, { auth: true }),
  viewLink: (token) => request('/approvals/link/view', { method: 'POST', body: { token } }),
  decideLink: (token, approve) => request('/approvals/link/decide', { method: 'POST', body: { token, approve } })
};
/** S22: el cliente con el enlace de un presupuesto, sin sesión. El token va siempre en el cuerpo. */
export const dealsApi = {
  call: (action, token, data) => request(`/deals/${action}`, { method: 'POST', body: { ...data, token } }),
  pdf: (token) => download('/deals/pdf', 'presupuesto.pdf', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) })
};
export const shareApi = {
  list: () => request('/share', { auth: true }),
  create: (label, days) => request('/share', { method: 'POST', auth: true, body: { label, days } }),
  revoke: (id) => request(`/share/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true }),
  // Vista pública: el token del enlace es la credencial (sin sesión).
  view: (token, year) => request(`/shared/${encodeURIComponent(token)}${qs({ year })}`),
  package: (token) => download(`/shared/${encodeURIComponent(token)}/package`, 'trimestre.zip')
};
// S20 (fase 10): pasaporte financiero firmado. Crear, listar y revocar con sesión;
// verificar es público (sin sesión): por id (enlace) o con el JSON firmado.
export const passportsApi = {
  list: () => request('/passports', { auth: true }),
  create: (body) => request('/passports', { method: 'POST', auth: true, body }),
  revoke: (id) => request(`/passports/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true }),
  verifyId: (id) => request(`/passports/verify/${encodeURIComponent(id)}`),
  verifyDocument: (passport) => request('/passports/verify', { method: 'POST', body: { passport } })
};
export const meApi = {
  export: () => request('/me/export', { auth: true }),
  remove: (password) => request('/me', { method: 'DELETE', auth: true, body: { password } })
};

// Historial de análisis (G2 — sección 14). El backend scopea todo por la
// licencia de la sesión (Bearer); el frontend no envía license_id.
export const analysesApi = {
  list: () => request('/analyses', { auth: true }),
  get: (id) => request(`/analyses/${encodeURIComponent(id)}`, { auth: true }),
  // S15b D8: renombrar y borrar (el borrado se confirma antes en la pantalla).
  rename: (id, title) => request(`/analyses/${encodeURIComponent(id)}`, { method: 'PATCH', auth: true, body: { title } }),
  remove: (id) => request(`/analyses/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true })
};

// Perfil de empresa del onboarding (G-a — sección 14). El backend scopea por
// la licencia de la sesión (PUT/GET no aceptan license_id en el body). El hook
// useCompanyProfile.js es el único consumidor (vía DashboardLayout).
export const profileApi = {
  get: () => request('/profile', { auth: true }),
  put: (partial) => request('/profile', { method: 'PUT', auth: true, body: partial })
};

export const paymentsApi = {
  // Catálogo público de planes (precio, cuota, trial) — fuente única del frontend
  // para que SIEMPRE muestre lo que Stripe cobra (anti-drift vs .env del backend).
  getPlans: () => request('/payments/plans'),
  // Suscripción mensual (Fase 3) — solo Stripe para recurring.
  // locale (sesión 4): Checkout de Stripe en el idioma de la web.
  // S18: con `embedded` el backend responde { client_secret } (pago dentro de Nokfi);
  // sin él, { checkout_url } como siempre (respaldo). El cuerpo sin `embedded` no cambia.
  // S24: `who` = { buyer: 'business' } o { buyer: 'consumer', start_now } (quien contrata como particular pide empezar ya).
  stripeCheckout: (email, plan, locale, embedded, who) => request('/payments/stripe/create-checkout', { method: 'POST', body: { email, plan, locale, ...(embedded ? { embedded: true } : {}), ...who } }),
  // S18: clave publicable de Stripe (pk_…) o null; se pide al ir a pagar, no va en el build.
  getConfig: () => request('/payments/config'),
  // Customer Portal de Stripe: cancelar / mejorar plan / actualizar método de pago.
  stripePortal: (locale) => request('/payments/stripe/create-portal-session', { method: 'POST', auth: true, body: { locale } }),
  reveal: (session_id) => request('/payments/stripe/reveal?session_id=' + encodeURIComponent(session_id)),
  // S15b: cambio de plan con cobro completo hoy (aviso previo + confirmación) y cancelar.
  changePlanPreview: (plan) => request('/payments/stripe/change-plan/preview?plan=' + encodeURIComponent(plan), { auth: true }),
  changePlan: (plan) => request('/payments/stripe/change-plan', { method: 'POST', auth: true, body: { plan } }),
  cancelSubscription: () => request('/payments/stripe/cancel', { method: 'POST', auth: true }),
  // S15b (U1): paquetes de créditos (pago único, no caducan; solo con plan activo).
  getCredits: () => request('/payments/credits', { auth: true }),
  creditCheckout: (pack, locale, embedded) => request('/payments/stripe/credit-checkout', { method: 'POST', auth: true, body: { pack, locale, ...(embedded ? { embedded: true } : {}) } }),
  // Cuenta bloqueada por impago: token propio (no es la sesión de la app).
  resumeCheckout: async (token, plan, locale, embedded) => {
    try {
      const res = await fetch(`${API_BASE}/payments/stripe/resume-checkout`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ plan, locale, ...(embedded ? { embedded: true } : {}) })
      });
      const data = await res.json().catch(() => ({}));
      return { ok: res.ok, status: res.status, data };
    } catch {
      return { ok: false, status: 0, data: { error: 'network_error' } };
    }
  }
};

// S24: desistir del contrato con Nokfi (/app/desistir). `request` = el formulario de quien no puede entrar en su cuenta.
export const withdrawalApi = {
  info: (lang) => request(`/withdrawal/info?lang=${lang}`),
  list: () => request('/withdrawal', { auth: true }),
  withdraw: (contract, name, lang) => request('/withdrawal', { method: 'POST', auth: true, body: { contract, name, lang } }),
  request: (contract, name, email, lang) => request('/withdrawal/request', { method: 'POST', body: { contract, name, email, lang } })
};

export default request;
