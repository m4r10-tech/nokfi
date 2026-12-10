/**
 * services/passports.js — S20 (fase 10): pasaporte financiero firmado.
 *
 * El dueño elige qué afirmar y con qué umbral; Nokfi lo calcula con su libro
 * (F.allEntries) y firma SOLO lo que se cumple. Nunca va la cifra exacta: solo
 * «al menos X» y que se cumple. Lo que no se cumple vuelve como «no incluido».
 *
 * Afirmaciones (periodo: los últimos 12 meses hasta hoy, fecha de España):
 *  - revenue_12m: suma de la BASE (sin IVA) de los ingresos del libro ≥ umbral (€).
 *    Las rectificativas emitidas en Nokfi son apuntes propios (en negativo si restan),
 *    así que ya descuentan, igual que en el modelo 130. Las facturas rechazadas por el
 *    cliente no cuentan (criterio prudente).
 *  - on_time_payments: % de facturas de ingreso cobradas a tiempo ≥ umbral. «A tiempo» =
 *    paid_at ≤ vencimiento + 7 días de gracia; sin due_date, vencimiento = fecha + 30 días
 *    (como el recordatorio automático). Cuentan las cobradas con fecha de cobro y las
 *    pendientes cuyo plazo (con gracia) ya pasó (estas, como tarde). No cuentan las que aún
 *    no han vencido, las rectificativas, las rechazadas ni las anuladas del todo por
 *    rectificativas. Hacen falta al menos 10; si no, «no incluido» (not_enough_invoices).
 *  - history: meses distintos con apuntes (ingresos o gastos, hasta hoy) ≥ umbral, y el mes
 *    del primer apunte (data_since, «cliente desde»).
 *
 * Firma: Ed25519 con la clave de los comprobantes de la S19 (services/agents/secret.js).
 * Formato compatible con la cryptosuite W3C `eddsa-jcs-2022` (Data Integrity):
 *   hash = SHA-256(JCS(proof sin proofValue)) ‖ SHA-256(JCS(documento sin proof))
 *   proofValue = 'z' + base58btc(Ed25519(hash))
 * Falta solo el @context de una Verifiable Credential para pasar a W3C VC.
 */

'use strict';

const crypto = require('crypto');
const F = require('../db/finance');
const P = require('../db/passports');
const Sec = require('./agents/secret');
const { canonicalize } = require('../utils/jcs');
const { addDays, r2 } = require('../utils/finance');
const { sanitizeFreeText } = require('../utils/sanitize');
const { getCompanyProfile } = require('../db/database');

const VERSION = 1;
const VALIDITY_DAYS = 30;
const GRACE_DAYS = 7;
const DEFAULT_TERMS_DAYS = 30;
const MIN_INVOICES = 10;
const MAX_ACTIVE = 20;
const CLAIM_TYPES = ['revenue_12m', 'on_time_payments', 'history'];

// Aviso legal (aprobado por el usuario el 2026-12-10).
const NOTICE = {
  es: 'Afirmaciones calculadas automáticamente por Nokfi con los datos que el titular ha registrado en su libro de ingresos y gastos. Nokfi no las audita ni las contrasta con Hacienda ni con bancos. No es un certificado oficial ni un informe de solvencia, y no dice la cifra exacta: solo si se cumple cada umbral. Compruebe la firma, la caducidad y si está revocado en Nokfi antes de fiarse.',
  en: 'Statements computed automatically by Nokfi from the data the holder has recorded in their income and expense books. Nokfi does not audit them or check them against the tax agency or banks. This is not an official certificate or a credit report, and it never states the exact figure: only whether each threshold is met. Check the signature, the expiry date and whether it has been revoked in Nokfi before relying on it.',

  fr: 'Affirmations calculées automatiquement par Nokfi à partir des données que le titulaire a enregistrées dans son livre des recettes et des dépenses. Nokfi ne les audite pas et ne les recoupe ni avec l’administration fiscale ni avec les banques. Il ne s’agit pas d’un certificat officiel ni d’un rapport de solvabilité, et le montant exact n’y figure jamais : seulement si chaque seuil est atteint. Vérifiez la signature, la date d’expiration et s’il a été révoqué dans Nokfi avant de vous y fier.',
  de: 'Aussagen, die Nokfi automatisch aus den Daten berechnet, die der Inhaber in seinen Einnahmen- und Ausgabenbüchern erfasst hat. Nokfi prüft sie nicht und gleicht sie weder mit der Steuerbehörde noch mit Banken ab. Dies ist weder eine amtliche Bescheinigung noch eine Bonitätsauskunft, und der genaue Betrag wird nie genannt: nur, ob jeder Schwellenwert erreicht ist. Prüfen Sie die Signatur, das Ablaufdatum und ob es in Nokfi widerrufen wurde, bevor Sie sich darauf verlassen.',
  it: 'Affermazioni calcolate automaticamente da Nokfi con i dati che il titolare ha registrato nel suo libro delle entrate e delle uscite. Nokfi non le sottopone a revisione né le confronta con l’amministrazione fiscale o con le banche. Non è un certificato ufficiale né un rapporto di solvibilità, e non indica mai la cifra esatta: solo se ogni soglia è raggiunta. Verifichi la firma, la scadenza e se è stato revocato in Nokfi prima di farvi affidamento.',
  pl: 'Stwierdzenia obliczone automatycznie przez Nokfi na podstawie danych, które posiadacz zapisał w swojej księdze przychodów i wydatków. Nokfi ich nie audytuje ani nie porównuje z danymi urzędu skarbowego czy banków. Nie jest to oficjalne zaświadczenie ani raport o wypłacalności i nigdy nie podaje dokładnej kwoty: tylko to, czy każdy próg został osiągnięty. Przed zaufaniem mu należy sprawdzić podpis, datę ważności i to, czy nie został unieważniony w Nokfi.'
};

const issuer = () => (process.env.APP_PUBLIC_URL || 'https://nokfi.app').replace(/\/+$/, '');
const keysUrl = () => `${issuer()}/.well-known/nokfi-keys.json`;
const isoSec = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');

/* ── base58btc (alfabeto de Bitcoin), para el proofValue multibase 'z…' ── */
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function base58encode(buf) {
  let n = BigInt(`0x${Buffer.from(buf).toString('hex') || '0'}`), out = '';
  while (n > 0n) { out = B58[Number(n % 58n)] + out; n /= 58n; }
  for (const b of buf) { if (b !== 0) break; out = `1${out}`; }
  return out;
}
function base58decode(str) {
  if (typeof str !== 'string' || !/^[1-9A-HJ-NP-Za-km-z]*$/.test(str)) return null;
  let n = 0n;
  for (const c of str) n = n * 58n + BigInt(B58.indexOf(c));
  let hex = n === 0n ? '' : n.toString(16);
  if (hex.length % 2) hex = `0${hex}`;
  const zeros = str.match(/^1*/)[0].length;
  return Buffer.concat([Buffer.alloc(zeros), Buffer.from(hex, 'hex')]);
}

/* ── Hechos del libro ── */
function yearBefore(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y - 1, m - 1, d)).toISOString().slice(0, 10);
}

/** Cifras exactas (solo en memoria; nunca salen del servidor). */
function facts(entries, today) {
  const period = { from: addDays(yearBefore(today), 1), to: today };
  const inPeriod = (e) => e.invoice_date >= period.from && e.invoice_date <= today;
  const incomes = entries.filter(e => e.type === 'income' && inPeriod(e) && !e.invoice_rejected);
  const revenue = r2(incomes.reduce((s, e) => s + (Number(e.base) || 0), 0));
  let onTime = 0, counted = 0;
  for (const e of incomes) {
    if (e.is_rectification || r2(e.total + (e.rectified_total || 0)) <= 0) continue;
    const deadline = addDays(e.due_date || addDays(e.invoice_date, DEFAULT_TERMS_DAYS), GRACE_DAYS);
    if (e.paid) {
      if (!e.paid_at) continue;
      counted++;
      if (String(e.paid_at).slice(0, 10) <= deadline) onTime++;
    } else if (today > deadline) counted++;
  }
  const dates = entries.map(e => e.invoice_date).filter(d => d && d <= today).sort();
  return { period, revenue, onTime, counted, since: dates.length ? dates[0].slice(0, 7) : null, months: new Set(dates.map(d => d.slice(0, 7))).size };
}

/* ── Petición del dueño ── */
const intIn = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

function parseRequest(raw) {
  const c = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null;
  if (!c) return { error: 'claims' };
  const keys = Object.keys(c);
  if (!keys.length || keys.some(k => !CLAIM_TYPES.includes(k))) return { error: 'claims' };
  const req = {};
  if (c.revenue_12m !== undefined) {
    if (!intIn(c.revenue_12m?.threshold, 1, 1e9)) return { error: 'revenue_12m.threshold' };
    req.revenue_12m = c.revenue_12m.threshold;
  }
  if (c.on_time_payments !== undefined) {
    if (!intIn(c.on_time_payments?.threshold_pct, 1, 100)) return { error: 'on_time_payments.threshold_pct' };
    req.on_time_payments = c.on_time_payments.threshold_pct;
  }
  if (c.history !== undefined) {
    if (!intIn(c.history?.min_months, 1, 600)) return { error: 'history.min_months' };
    req.history = c.history.min_months;
  }
  return { req };
}

/** → { claims (se firman), not_included [{ type, reason }] }. Sin cifras exactas en ninguno. */
function evaluate(req, f) {
  const claims = [], not_included = [];
  const no = (type, reason) => not_included.push({ type, reason });
  if (req.revenue_12m !== undefined) {
    if (f.revenue >= req.revenue_12m) claims.push({ type: 'revenue_12m', met: true, operator: 'at_least', threshold: req.revenue_12m, currency: 'EUR', basis: 'income_tax_base', period: f.period });
    else no('revenue_12m', 'below_threshold');
  }
  if (req.on_time_payments !== undefined) {
    if (f.counted < MIN_INVOICES) no('on_time_payments', 'not_enough_invoices');
    else if (f.onTime * 100 >= req.on_time_payments * f.counted) claims.push({ type: 'on_time_payments', met: true, operator: 'at_least', threshold_pct: req.on_time_payments, grace_days: GRACE_DAYS, min_invoices: MIN_INVOICES, period: f.period });
    else no('on_time_payments', 'below_threshold');
  }
  if (req.history !== undefined) {
    if (!f.months) no('history', 'no_data');
    else if (f.months >= req.history) claims.push({ type: 'history', met: true, operator: 'at_least', min_months_with_data: req.history, data_since: f.since });
    else no('history', 'below_threshold');
  }
  return { claims, not_included };
}

/* ── Firma (eddsa-jcs-2022) ── */
const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest();
const hashData = (proofConfig, unsecured) => Buffer.concat([sha256(canonicalize(proofConfig)), sha256(canonicalize(unsecured))]);

function signDocument(unsecured) {
  const proofConfig = { type: 'DataIntegrityProof', cryptosuite: 'eddsa-jcs-2022', created: unsecured.issued_at, verificationMethod: `${keysUrl()}#${Sec.secretId()}`, proofPurpose: 'assertionMethod' };
  return { ...unsecured, proof: { ...proofConfig, proofValue: `z${base58encode(Sec.signBytes(hashData(proofConfig, unsecured)))}` } };
}

/** Solo la firma: true si el documento lo firmó esta clave y no se ha tocado. */
function signatureValid(doc) {
  try {
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return false;
    const { proof, ...unsecured } = doc;
    if (!proof || typeof proof !== 'object' || proof.type !== 'DataIntegrityProof' || proof.cryptosuite !== 'eddsa-jcs-2022') return false;
    if (typeof proof.verificationMethod !== 'string' || !proof.verificationMethod.endsWith(`#${Sec.secretId()}`)) return false;
    const { proofValue, ...proofConfig } = proof;
    // Una firma Ed25519 (64 bytes) en base58 son como mucho 88 caracteres. Más largo no vale y no se
    // decodifica: base58decode es cuadrático y un proofValue de megas bloquearía el servidor.
    if (typeof proofValue !== 'string' || proofValue[0] !== 'z' || proofValue.length > 90) return false;
    const sig = base58decode(proofValue.slice(1));
    if (!sig || sig.length !== 64) return false;
    return Sec.verifyBytes(hashData(proofConfig, unsecured), sig);
  } catch { return false; }
}

/* ── Casos de uso ── */
function create(license, body = {}) {
  const parsed = parseRequest(body.claims);
  if (parsed.error) return { status: 400, body: { error: 'invalid_input', field: parsed.error, message: 'Elige al menos una afirmación (revenue_12m.threshold, on_time_payments.threshold_pct o history.min_months) con un umbral entero válido.' } };
  if (body.include_tax_id !== undefined && typeof body.include_tax_id !== 'boolean') return { status: 400, body: { error: 'invalid_input', field: 'include_tax_id', message: 'include_tax_id tiene que ser true o false.' } };
  if (body.name !== undefined && typeof body.name !== 'string') return { status: 400, body: { error: 'invalid_input', field: 'name', message: 'El nombre tiene que ser texto.' } };
  const profile = getCompanyProfile(license.id) || {};
  const billing = require('../db/invoicing').getBillingProfile(license.id) || {};
  const name = sanitizeFreeText(body.name || profile.company_name || billing.legal_name || '').slice(0, 120);
  if (!name) return { status: 400, body: { error: 'name_required', field: 'name', message: 'Pon el nombre comercial (o rellénalo en tu perfil de empresa).' } };
  let taxId = null;
  if (body.include_tax_id === true) {
    taxId = sanitizeFreeText(billing.tax_id || profile.tax_id || '').toUpperCase().replace(/[\s-]/g, '').slice(0, 20);
    if (!taxId) return { status: 400, body: { error: 'tax_id_missing', field: 'include_tax_id', message: 'No hay NIF en tu perfil: añádelo o crea el pasaporte sin NIF.' } };
  }
  if (P.countActive(license.id) >= MAX_ACTIVE) return { status: 409, body: { error: 'too_many_passports', message: `Como mucho ${MAX_ACTIVE} pasaportes vigentes a la vez: revoca alguno.` } };

  const { claims, not_included } = evaluate(parsed.req, facts(F.allEntries(license.id), F.todayIso()));
  if (!claims.length) return { status: 422, body: { error: 'no_claims_met', message: 'Ninguna afirmación se cumple con los umbrales elegidos: no se ha creado el pasaporte.', not_included } };
  const now = Date.now();
  const doc = signDocument({
    version: VERSION, id: P.newId(), issuer: issuer(), issued_at: isoSec(now), expires_at: isoSec(now + VALIDITY_DAYS * 86400000),
    subject: { name, ...(taxId ? { tax_id: taxId } : {}) }, claims, notice: NOTICE
  });
  P.insertPassport(license.id, doc);
  return { status: 201, body: { passport: doc, not_included } };
}

const statusBody = (row) => ({ id: row.id, issued_at: row.issued_at, expires_at: row.expires_at, ...(row.revoked_at ? { revoked_at: row.revoked_at } : {}) });

/** Por id (enlace compartido): estado y, si es válido, el pasaporte firmado. */
function verifyById(id) {
  const row = P.findPassport(id);
  if (!row) return { status: 404, body: { error: 'passport_not_found', valid: false, status: 'not_found' } };
  const status = P.statusOf(row, Date.now(), P.holderActive(row.license_id));
  return { status: 200, body: { valid: status === 'valid', status, ...statusBody(row), ...(status === 'valid' ? { passport: JSON.parse(row.document_json) } : {}) } };
}

/** Un JSON pegado: firma, caducidad y revocación. */
function verifyDocument(doc) {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return { status: 400, body: { error: 'invalid_input', message: 'Envía el pasaporte (JSON) en "passport".' } };
  const id = typeof doc.id === 'string' ? doc.id : null;
  if (!signatureValid(doc)) return { status: 200, body: { valid: false, status: 'invalid_signature', signature_valid: false, id } };
  const row = P.findPassport(id);
  // Firma buena pero ya no existe (p. ej. la cuenta se borró): no vale.
  if (!row) return { status: 200, body: { valid: false, status: 'not_found', signature_valid: true, id } };
  const status = row.revoked_at ? 'revoked' : Date.parse(doc.expires_at) <= Date.now() ? 'expired' : P.statusOf(row, Date.now(), P.holderActive(row.license_id));
  return { status: 200, body: { valid: status === 'valid', status, signature_valid: true, ...statusBody(row) } };
}

/** Lo que piden los endpoints públicos y la herramienta MCP: { id } o { passport }. */
function verify(input = {}) {
  if (input && typeof input.id === 'string') return verifyById(input.id);
  if (input && input.passport !== undefined) return verifyDocument(input.passport);
  return { status: 400, body: { error: 'invalid_input', message: 'Pasa "id" (el del pasaporte) o "passport" (el JSON firmado).' } };
}

/** JWKS con la clave pública (para /.well-known/nokfi-keys.json). */
let jwksCache = null;
const jwks = () => (jwksCache && jwksCache.kid === Sec.secretId() ? jwksCache.body : (jwksCache = { kid: Sec.secretId(), body: { keys: [Sec.publicJwk()] } }).body);

module.exports = { create, verify, verifyById, verifyDocument, signatureValid, facts, evaluate, parseRequest, jwks, base58encode, base58decode, NOTICE, VALIDITY_DAYS, GRACE_DAYS, MIN_INVOICES, MAX_ACTIVE };
