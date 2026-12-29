/**
 * services/ai/analyze.js — ejecutor ÚNICO de análisis de Nokfi (F2).
 *
 * Lo usan la web (routes/ai.js) y la API pública (routes/v1.js, F4): mismo
 * contrato, mismas plantillas, misma cuota. Devuelve { status, body } para
 * que cada ruta solo tenga que responder.
 *
 * Tareas:
 *   cuestionario  { answers }                                   → informe + nota de salud (C1)
 *   excel         { module, context, files }                    → informe
 *   compare       { module, context, periodA, periodB, stats }  → informe (C3)
 *   folder_map    { instruction, files, total_batches }         → notas de un lote (F3, job)
 *   folder        { instruction, folder_name, files|notes, file_count } → informe (F3)
 *   invoices      { files, total_batches }                      → facturas extraídas (V1, job)
 */

'use strict';

const { AiError } = require('./gemini');
const { generate, providerOrder } = require('./providers');
const P = require('./prompts');
const { acquire, QuotaError, quotaMessage } = require('./quota');
const { computeHealth, cleanAnswers } = require('../../utils/healthScore');
const { audit, createAnalysis, getCompanyProfile } = require('../../db/database');
const { createActionsForAnalysis, listActionsForAnalysis } = require('../../db/actions');
const { financeContext } = require('./financeContext');

const REPORT_TASKS = ['cuestionario', 'excel', 'compare', 'folder'];
const ALL_TASKS = [...REPORT_TASKS, 'folder_map', 'invoices'];

const MAX_FOLDER_BATCHES = 12;     // tope técnico por petición (≈ 200 documentos)
const MAX_INVOICE_BATCHES = 12;    // 12 lotes × 5 = 60 facturas por petición
const MAX_INVOICES_PER_CALL = 5;
const MAX_INLINE_BYTES = 7 * 1024 * 1024; // base64 total por llamada
// Los PDF escaneados se convierten a imagen en el navegador (los modelos
// abiertos no leen PDF inline); se admite PDF solo si Gemini está activo.
const INLINE_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

const DEFAULT_TITLES = {
  cuestionario: 'Diagnóstico de negocio',
  excel: 'Análisis Excel',
  compare: 'Comparación de periodos',
  folder: 'Resumen de carpeta'
};

/** Sesión 10: nombres de archivo y meses que cubren (para el título del historial). */
function filesMeta(files) {
  const periods = files.map(f => f.period).filter(Boolean);
  return {
    files: files.map(f => f.name).slice(0, 5),
    period: periods.length ? { from: periods.map(p => p.from).sort()[0], to: periods.map(p => p.to).sort().pop() } : null
  };
}

function bad(code, message, status = 400) {
  return { status, body: { error: code, message } };
}

const AI_ERROR_RESPONSES = {
  ai_not_configured: [500, 'El servicio de análisis no está disponible ahora mismo. Contacta con soporte si esto continúa.'],
  ai_quota_exceeded: [503, 'El servicio de análisis ha alcanzado su límite diario global. Inténtalo de nuevo en unas horas.'],
  ai_provider_error: [502, 'Ha fallado la conexión con el servicio de análisis. Inténtalo de nuevo en unos minutos.'],
  ai_empty_response: [502, 'El análisis no pudo generarse ahora mismo (la IA devolvió una respuesta vacía). Inténtalo de nuevo.'],
  ai_bad_output: [502, 'La IA devolvió una respuesta incompleta. Inténtalo de nuevo: no se ha descontado de tu cuota.'],
  // Solo quedaba la IA local y la petición era demasiado grande para ella.
  prompt_too_long: [503, 'Hay demasiados datos para un solo análisis ahora mismo. Prueba con menos archivos o con uno más pequeño.'],
  // S15b T4 (D4): el navegador la canceló (nadie lee esta respuesta; el crédito se devuelve).
  ai_cancelled: [499, 'Análisis cancelado: no se ha descontado de tus créditos.']
};

/** Respuesta de un fallo de la IA. S24 (C12): si el crédito no se devuelve (un trabajo de varios pasos del que ya había partes
 *  hechas), se dice, en vez de «no se ha descontado». */
function aiFailure(code, refunded) {
  const [status, message] = AI_ERROR_RESPONSES[code];
  if (refunded) return { status, body: { error: code, message } };
  return { status, body: { error: code, credit_used: true, message: 'La IA no ha podido terminar. Inténtalo de nuevo. Esta vez sí ha contado 1 crédito, porque ya había leído parte de los documentos.' } };
}

/** Valida la entrada y prepara la llamada. Devuelve { error } o { plan }. */
function prepare(task, input, profile, lang, licenseId) {
  input = input && typeof input === 'object' ? input : {};
  switch (task) {
    case 'cuestionario': {
      const answers = cleanAnswers(input.answers);
      if (Object.keys(answers).length < 10) return { error: bad('invalid_input', 'Faltan respuestas del cuestionario.') };
      const health = computeHealth(answers);
      const { text: finance } = financeContext(licenseId, { lang: P.normLang(lang) });
      const { text, chars } = P.buildQuestionnaire({ answers, health, finance });
      return { plan: { parts: [{ text }], chars, schema: P.REPORT_SCHEMA, meta: { answers, health }, family: 'single' } };
    }
    case 'excel': {
      if (!P.EXCEL_MODULES[input.module]) return { error: bad('invalid_input', 'Módulo de análisis desconocido.') };
      const files = P.sanitizeFiles(input.files, 3, lang);
      if (!files.length) return { error: bad('invalid_input', 'Falta el contenido a analizar.') };
      const { text, chars } = P.buildExcel({ module: input.module, context: input.context, files });
      return { plan: { parts: [{ text }], chars, schema: P.REPORT_SCHEMA, meta: { module: input.module, ...filesMeta(files) }, family: 'single' } };
    }
    case 'compare': {
      const module = P.EXCEL_MODULES[input.module] ? input.module : 'total';
      const a = { label: input.periodA?.label, files: P.sanitizeFiles(input.periodA?.files, 3, lang) };
      const b = { label: input.periodB?.label, files: P.sanitizeFiles(input.periodB?.files, 3, lang) };
      if (!a.files.length || !b.files.length) return { error: bad('invalid_input', 'Faltan los datos de alguno de los dos periodos.') };
      const { text, chars } = P.buildCompare({ module, context: input.context, periodA: a, periodB: b, stats: input.stats });
      return {
        plan: {
          parts: [{ text }], chars, schema: P.REPORT_SCHEMA, family: 'single',
          meta: { module, stats: input.stats || null, ...filesMeta([...a.files, ...b.files]), periods: [P.clean(a.label, 40), P.clean(b.label, 40)] }
        }
      };
    }
    case 'folder_map': {
      const files = P.sanitizeFiles(input.files, 60, lang);
      if (!files.length) return { error: bad('invalid_input', 'El lote no tiene documentos legibles.') };
      const { text, chars } = P.buildFolderMap({ instruction: input.instruction, files });
      const batches = Math.min(Math.max(Number(input.total_batches) || 1, 1), MAX_FOLDER_BATCHES);
      return { plan: { parts: [{ text }], chars, schema: null, family: 'folder', calls: batches + 1, maxTokens: 4096 } };
    }
    case 'folder': {
      const notes = Array.isArray(input.notes) ? input.notes.slice(0, MAX_FOLDER_BATCHES).map(n => String(n || '')) : null;
      const files = notes ? [] : P.sanitizeFiles(input.files, 60, lang);
      if (!notes && !files.length) return { error: bad('invalid_input', 'La carpeta no tiene documentos legibles.') };
      const fileCount = Math.min(Number(input.file_count) || files.length, 1000);
      const { text, chars } = P.buildFolder({ instruction: input.instruction, folderName: input.folder_name, files, notes, fileCount });
      return {
        plan: {
          parts: [{ text }], chars, schema: P.REPORT_SCHEMA, family: 'folder',
          meta: { folder_name: P.clean(input.folder_name, 80), instruction: P.clean(input.instruction, 500), file_count: fileCount }
        }
      };
    }
    case 'invoices': {
      const raw = Array.isArray(input.files) ? input.files.slice(0, MAX_INVOICES_PER_CALL) : [];
      const files = [];
      let inlineBytes = 0;
      for (const f of raw) {
        const name = P.clean(f?.name, 120) || `factura-${files.length + 1}`;
        if (typeof f?.data === 'string' && f.data) {
          if (!INLINE_MIMES.includes(f.mime)) return { error: bad('invalid_input', `Formato no soportado en "${name}".`) };
          inlineBytes += f.data.length;
          files.push({ name, mime: f.mime, data: f.data });
        } else if (typeof f?.text === 'string' && f.text.trim()) {
          files.push({ name, text: f.text });
        }
      }
      if (!files.length) return { error: bad('invalid_input', 'No hay facturas legibles en el lote.') };
      if (inlineBytes > MAX_INLINE_BYTES) return { error: bad('prompt_too_long', 'Las imágenes del lote pesan demasiado. Prueba con menos facturas por lote.') };
      const { parts, chars } = P.buildInvoices({ files });
      const batches = Math.min(Math.max(Number(input.total_batches) || 1, 1), MAX_INVOICE_BATCHES);
      return { plan: { parts, chars, schema: P.INVOICE_SCHEMA, family: 'invoices', calls: batches, files, inline: true } };
    }
    default:
      return { error: bad('invalid_task', 'Tipo de análisis desconocido.') };
  }
}

/**
 * @param {object} o
 * @param {object} o.license
 * @param {string} o.task
 * @param {object} o.input
 * @param {string} [o.lang]
 * @param {string} [o.title]
 * @param {string} [o.jobId]
 * @param {string} [o.ip]
 * @param {string} [o.source]  'web' | 'api'
 * @param {AbortSignal} [o.signal] S15b T4 (D4): cancelación desde el navegador
 */
async function runAnalysis({ license, task, input, lang, title, jobId, ip, source = 'web', signal }) {
  if (!ALL_TASKS.includes(task)) return bad('invalid_task', 'Tipo de análisis desconocido.');
  if (!providerOrder().length) {
    console.error('⚠️  Ningún proveedor de IA configurado (GROQ_API_KEY / CF_ACCOUNT_ID+CF_AI_TOKEN)');
    return { status: 500, body: { error: 'ai_not_configured', message: AI_ERROR_RESPONSES.ai_not_configured[1] } };
  }

  const profile = getCompanyProfile(license.id);
  const { error, plan } = prepare(task, input, profile, lang, license.id);
  if (error) return error;
  if (!plan.inline && plan.chars > P.MAX_INPUT_CHARS) {
    return bad('prompt_too_long', `El contenido supera el límite permitido (${P.MAX_INPUT_CHARS} caracteres).`);
  }

  let permit;
  try {
    permit = acquire(license, { jobId, family: plan.family, calls: plan.calls || 1, ip });
  } catch (e) {
    if (e instanceof QuotaError) return { status: 429, body: { error: 'license_daily_limit_reached', message: quotaMessage(e.limit) } };
    if (e.code === 'invalid_job') return bad('invalid_job', 'El trabajo de análisis ha caducado. Vuelve a lanzarlo.', 409);
    throw e;
  }
  const jobOut = permit.job ? { job: permit.job.id } : {};

  let result;
  try {
    result = await generate({
      system: P.systemPrompt({ profile, lang }),
      parts: plan.parts,
      schema: plan.schema,
      maxTokens: plan.maxTokens || 8000,
      lang,
      signal // S15b T4 (D4): cancelada por el usuario → se devuelve el crédito (onFailure)
    });
  } catch (e) {
    const refunded = permit.onFailure();
    audit('AI_ANALYSIS_FAILED', { license_id: license.id, ip, detail: `task=${task} error=${e.code || e.message}`.slice(0, 200) });
    if (e instanceof AiError && AI_ERROR_RESPONSES[e.code]) return aiFailure(e.code, refunded);
    console.error('[AI] Excepción:', e.message);
    return { status: 500, body: { error: 'internal_error', message: 'Ha ocurrido un error inesperado. Inténtalo de nuevo en unos minutos.' } };
  }
  // El crédito se da por gastado cuando ya hay algo que entregar (S24, C12): antes, un informe vacío también lo gastaba.
  const generated = () => {
    permit.onSuccess();
    audit('AI_ANALYSIS_GENERATED', {
      license_id: license.id, ip,
      detail: `task=${task}, chars=${plan.chars}, source=${source}, provider=${result.model}`
    });
  };

  if (task === 'folder_map') {
    generated();
    return { status: 200, body: { notes: P.clean(result.text, 12000), ...jobOut } };
  }
  if (task === 'invoices') {
    generated();
    return { status: 200, body: { invoices: P.normalizeInvoices(result.json, plan.files), ...jobOut } };
  }

  let report = P.normalizeReport(result.json, { dropHealth: task === 'cuestionario' });
  // IA de respaldo (local, 2026-10): fuera las cifras que no estén en los datos y
  // marca para que la pantalla avise de que conviene contrastarlo.
  if (String(result.model || '').startsWith('local:')) {
    const source = [P.systemPrompt({ profile, lang }), ...plan.parts.map(p => p.text || '')].join('\n');
    const guarded = P.guardFigures(report, source);
    if (guarded.removed) console.warn(`[AI] IA local: ${guarded.removed} elementos quitados por cifras no presentes en los datos`);
    report = { ...guarded.report, ai_backup: true };
  }
  if (!report.summary && !report.priorities.length) {
    audit('AI_ANALYSIS_FAILED', { license_id: license.id, ip, detail: `task=${task} error=informe_vacio` });
    return aiFailure('ai_bad_output', permit.onFailure());
  }
  generated();
  const finalTitle = P.clean(title, 120) || DEFAULT_TITLES[task];
  const kind = task === 'compare' ? 'excel' : task;
  const meta = { ...(plan.meta || {}), task, lang: P.normLang(lang), source };

  // Historial: best-effort (un fallo de escritura NUNCA bloquea el análisis).
  let analysisId = null;
  let actions = [];
  try {
    analysisId = createAnalysis({
      license_id: license.id, kind, title: finalTitle,
      result_json: report, meta, prompt_chars: plan.chars
    });
    createActionsForAnalysis(license.id, analysisId, report.action_plan);
    actions = listActionsForAnalysis(license.id, analysisId);
  } catch (persistErr) {
    console.error('[AI] No se pudo persistir el análisis en el historial:', persistErr.message);
  }

  // Sesión 9: evento para los webhooks (también con los análisis hechos en la web).
  if (analysisId) {
    require('../webhooks').emit(license.id, 'analysis.completed', require('./financeContext').absoluteLinks({
      id: analysisId, type: kind, title: finalTitle, source, report, health: plan.meta?.health || null
    }));
  }

  return {
    status: 200,
    body: {
      analysis_id: analysisId,
      kind,
      title: finalTitle,
      format: 'json',
      report,
      meta: { ...meta, answers: undefined },
      health: plan.meta?.health || null,
      actions,
      ...jobOut
    }
  };
}

/**
 * Sesión 9: solo la validación de la entrada (sin IA ni cuota). La usan las
 * claves de prueba (misma respuesta de error que en real) y los trabajos
 * asíncronos (los errores de entrada se devuelven al momento, no en job.failed).
 * Devuelve null si la entrada es válida, o { status, body }.
 */
function checkInput({ license, task, input, lang }) {
  if (!ALL_TASKS.includes(task)) return bad('invalid_task', 'Tipo de análisis desconocido.');
  const { error, plan } = prepare(task, input, getCompanyProfile(license.id), lang, license.id);
  if (error) return error;
  if (!plan.inline && plan.chars > P.MAX_INPUT_CHARS) {
    return bad('prompt_too_long', `El contenido supera el límite permitido (${P.MAX_INPUT_CHARS} caracteres).`);
  }
  return null;
}

module.exports = { runAnalysis, checkInput, REPORT_TASKS, ALL_TASKS, MAX_INVOICES_PER_CALL, MAX_FOLDER_BATCHES, MAX_INVOICE_BATCHES };
