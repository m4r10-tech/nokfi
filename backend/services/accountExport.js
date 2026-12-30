/**
 * services/accountExport.js — «Descargar mis datos» (GET /api/me/export): todo lo que hay de una cuenta, sin recortar.
 *
 * S24: antes se cortaba en 5000 apuntes sin decirlo. Ahora sale entero y por trozos: cada lista se escribe de 200 en 200 filas y
 * entre medias se atiende a los demás. Una tabla nueva con datos de la cuenta se añade aquí; si no, falla session24-datos.
 * No salen secretos: contraseñas, claves, enlaces ni códigos (solo si existen y sus fechas).
 */
'use strict';

const { getDB, getAnalysis, listAnalyses, getCompanyProfile } = require('../db/database');
const ALL = -1; // LIMIT de SQLite: sin tope

/** Filas que se leen de una en una al escribirlas. */
class Rows { constructor(ids, read) { this.ids = ids; this.read = read; } }

function sections(l) {
  const db = getDB(), id = l.id, all = (sql) => db.prepare(sql).all(id);
  return {
    exported_at: () => new Date().toISOString(),
    account: () => ({
      email: l.email, plan: l.plan, status: l.status, billing_model: l.billing_model, created_at: l.created_at,
      current_period_ends_at: l.current_period_ends_at, cancel_at_period_end: !!l.cancel_at_period_end, trial_ends_at: l.trial_ends_at,
      device_name: l.device_name, buyer: l.buyer, contract_at: l.contract_at,
      two_factor: require('../db/security').twoFactorStatus(id) // S24: si la tiene y desde cuándo (ni el secreto ni los códigos)
    }),
    withdrawals: () => require('../db/billing').exportWithdrawals(id), // S24: desistimientos
    email_changes: () => all('SELECT old_email, new_email, created_at, confirmed_at, stopped_at FROM email_changes WHERE license_id = ? ORDER BY id'), // S24
    company_profile: () => getCompanyProfile(id),
    analyses: () => new Rows(listAnalyses(id, ALL), a => {
      const full = getAnalysis(id, a.id);
      return full && { id: a.id, kind: a.kind, title: a.title, created_at: a.created_at, report: full.result_json || undefined, html: full.result_json ? undefined : full.result_html };
    }),
    action_items: () => require('../db/actions').listActions(id, { limit: ALL }),
    ledger_entries: () => require('../db/finance').listLedger(id, {}, ALL),
    // Sesión 11: facturación.
    billing_profile: () => require('../db/invoicing').getBillingProfile(id),
    customers: () => require('../db/invoicing').listCustomers(id, '', { limit: ALL }),
    invoices: () => new Rows(all('SELECT id FROM invoices WHERE license_id = ? ORDER BY livemode DESC, issue_date DESC, id DESC'), i => require('../db/invoicing').getInvoice(id, i.id)),
    tax_reserves: () => all('SELECT year, quarter, amount, updated_at FROM tax_reserves WHERE license_id = ?'),
    tax_payments: () => all('SELECT year, quarter, deducted, created_at FROM tax_payments WHERE license_id = ?'),
    leak_dismissals: () => all('SELECT party_key, party_name, created_at FROM leak_dismissals WHERE license_id = ?'),
    agents: () => require('../db/agents').exportAgents(id), // S19
    ...Object.fromEntries(['quotes', 'recurring_invoices'].map(k => [k, () => require('../db/billing-plans').exportPlans(id)[k]])), // S21
    quote_deals: () => require('../db/quote-deals').exportDeals(id), // S22: acuerdos con su aceptación firmada (sin enlaces)
    quarter: () => require('../db/quarter').exportQuarter(id), // S21: gestoría, facturas pedidas y lista de documentos
    uploads: () => require('../db/uploads').exportUploads(id), // S23: documentos subidos y sin unir a un apunte
    automations: () => require('../db/automations').exportAutomations(id), // S21
    events: () => require('../db/events').exportEvents(id), // S23: lista de lo que ha pasado (30 días, solo números internos)
    agent_permits: () => require('../db/agent-permits').exportPermits(id), // S22
    decisions: () => require('../db/decisions').exportDecisions(id), // S22: ¿Acerté?
    goals: () => require('../db/goals').exportGoals(id), // S22: ponle una meta
    away: () => require('../db/away').exportAway(id), // S22: ausencias y lo que decidió la persona de confianza (sin enlaces)
    oauth_connections: () => require('../db/oauth').exportConnections(id), // S20: apps conectadas por OAuth (sin tokens)
    passports: () => require('../db/passports').listPassports(id, { withDocument: true }), // S20
    api_calls: () => all('SELECT key_id, method, path, status, error_code, ms, created_at FROM api_calls WHERE license_id = ? ORDER BY id DESC'),
    api_keys: () => require('../db/apikeys').listApiKeys(id),
    webhook_endpoints: () => all('SELECT id, url, events, description, enabled, key_id, created_at FROM webhook_endpoints WHERE license_id = ?'),
    webhook_deliveries: () => all('SELECT endpoint_id, event_id, event_type, status, attempts, last_status, created_at FROM webhook_deliveries WHERE license_id = ? ORDER BY id DESC'),
    api_jobs: () => all('SELECT id, kind, status, error_code, created_at, finished_at FROM api_jobs WHERE license_id = ? ORDER BY created_at DESC'),
    // S24: lo que faltaba.
    invoice_events: () => all('SELECT invoice_id, type, detail, created_at FROM invoice_events WHERE license_id = ? ORDER BY id'),
    verifactu_records: () => all('SELECT invoice_id, type, number, issue_date, data_json, hash, generated_at, status, sent_at FROM verifactu_records WHERE license_id = ? ORDER BY id').map(({ data_json, ...r }) => ({ ...r, data: JSON.parse(data_json) })),
    credit_purchases: () => all('SELECT pack, credits, amount_cents, currency, created_at FROM credit_purchases WHERE license_id = ? ORDER BY id'),
    share_links: () => all('SELECT label, prefix, package_quarter, created_at, expires_at, last_used_at, revoked_at FROM share_links WHERE license_id = ? ORDER BY id'),
    sessions: () => all('SELECT created_at, last_used, expires_at, ip FROM sessions WHERE license_id = ? ORDER BY id'),
    security_events: () => all('SELECT event, ip, detail, ts AS created_at FROM audit_log WHERE license_id = ? ORDER BY id')
  };
}

const pause = () => new Promise(r => setImmediate(r));
/** El JSON por trozos: el mismo que daría JSON.stringify. `deep`: hasta qué nivel se miran por dentro los objetos. */
async function* write(value, deep) {
  if (value instanceof Rows || (Array.isArray(value) && deep > 0)) {
    const rows = value.ids || value, read = value.read || (x => x);
    let first = true;
    yield '[';
    for (let i = 0; i < rows.length; i += 200) {
      const part = rows.slice(i, i + 200).map(read).filter(r => r != null).map(r => JSON.stringify(r)).join(',');
      if (part) { yield (first ? '' : ',') + part; first = false; }
      await pause();
    }
    yield ']';
  } else if (deep > 0 && value && Object.getPrototypeOf(value) === Object.prototype) {
    let first = true;
    yield '{';
    for (const [k, v] of Object.entries(value)) {
      const x = typeof v === 'function' ? v() : v;
      if (x === undefined) continue;
      yield `${first ? '' : ','}${JSON.stringify(k)}:`; first = false;
      yield* write(x, deep - 1);
    }
    yield '}';
  } else yield JSON.stringify(value) ?? 'null';
}

const exportAccount = (license) => write(sections(license), 3);

module.exports = { exportAccount, sections };
