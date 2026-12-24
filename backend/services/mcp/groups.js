/**
 * services/mcp/groups.js — S23: ?tools= en la dirección del MCP, para las apps que ponen tope de herramientas.
 *
 *   /api/mcp?tools=invoices,quotes   solo esos grupos
 *   /api/mcp?tools=read              solo las que no escriben (y se combina: ?tools=read,books)
 *
 * El grupo de cada herramienta se dice solo aquí; una prueba comprueba que coincide con /api-docs.
 * No es seguridad: lo que un agente puede hacer lo dice el dueño (services/agents/control.js).
 */
'use strict';

const GROUPS = {
  money: ['business_briefing', 'spendable_now', 'simulate', 'get_tasks', 'complete_task', 'set_cash_balance', 'import_bank_movements', 'list_receivables', 'send_reminder', 'whats_new'],
  invoices: ['issue_invoice', 'list_invoices', 'get_invoice', 'cancel_invoice', 'set_invoice_status', 'send_invoice', 'list_customers', 'save_customer', 'get_client', 'list_recurring_invoices', 'save_recurring_invoice'],
  quotes: ['list_quotes', 'get_quote', 'create_quote', 'send_quote', 'set_quote_status', 'invoice_quote'],
  books: ['extract_invoices', 'check_action', 'add_ledger_entries', 'search_ledger', 'update_ledger_entry', 'mark_entry_paid', 'undo_agent_entry', 'request_upload', 'attach_document', 'get_document_link', 'quarter_status', 'ask_supplier_invoice'],
  taxes: ['validate_tax_id', 'calculate_vat', 'calculate_withholding', 'estimate_model_130', 'fiscal_calendar'],
  analysis: ['analyze', 'list_analyses', 'get_analysis', 'rename_analysis', 'delete_analysis'],
  trust: ['get_owner_rules', 'get_approval', 'list_agent_actions', 'start_exam', 'submit_exam', 'list_passports', 'verify_passport'],
  system: ['get_usage']
};
const ALWAYS = ['business_briefing', 'check_action', 'get_owner_rules', 'get_approval', 'get_usage'];
const NAMES = [...Object.keys(GROUPS), 'read'];

/** Lo que dice la dirección → { list } con las herramientas que se enseñan (las de siempre si no dice nada), o { unknown }. */
function choose(raw, tools) {
  const asked = [raw ?? []].flat().flatMap(v => String(v).split(',')).map(s => s.trim().toLowerCase()).filter(Boolean);
  if (!asked.length) return { list: tools };
  const unknown = asked.filter(g => !NAMES.includes(g));
  if (unknown.length) return { unknown };
  const names = asked.filter(g => g !== 'read').flatMap(g => GROUPS[g]), readOnly = asked.includes('read');
  return { list: tools.filter(t => ALWAYS.includes(t.name) || ((!names.length || names.includes(t.name)) && (!readOnly || t.annotations?.readOnlyHint === true))) };
}

module.exports = { GROUPS, ALWAYS, NAMES, choose };
