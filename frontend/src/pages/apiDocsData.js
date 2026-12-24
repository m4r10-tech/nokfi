/**
 * S23 — Lo que enseña /api-docs: rutas de la API, herramientas del MCP y avisos, cada cosa una vez.
 * backend/test/session23-fallos.tests.js lo compara con lo que hay de verdad (openapi.json, catálogo del MCP y
 * tipos de evento) y falla si aquí falta o sobra algo, o si no está en docs/api.md.
 *
 * Cada grupo: [métodos, ruta, texto] y [herramienta, texto]. El texto es la clave apiDocs.ep_* o apiDocs.tool_*
 * (sin él, tool_<herramienta>). Los avisos usan los nombres de Desarrolladores › Webhooks (dev.ev_*).
 */
export const GROUPS = [
  {
    id: 'money',
    endpoints: [['POST', '/agent/{tool}', 'ep_agent_tool'], ['GET', '/receivables', 'tool_list_receivables'], ['POST', '/receivables/{id}/remind', 'tool_send_reminder']],
    tools: [['business_briefing'], ['spendable_now'], ['simulate'], ['get_tasks'], ['complete_task'], ['set_cash_balance'], ['import_bank_movements'], ['list_receivables'], ['send_reminder'], ['whats_new']]
  },
  {
    id: 'invoices',
    endpoints: [
      ['POST', '/invoices', 'ep_issue'], ['GET', '/invoices', 'tool_list_invoices'], ['GET', '/invoices/{id}', 'ep_invoice_get'],
      ['POST', '/invoices/{id}/rectify', 'ep_rectify'], ['POST', '/invoices/{id}/cancel', 'ep_cancel'], ['POST', '/invoices/{id}/status', 'ep_status'],
      ['GET', '/invoices/{id}/pdf', 'ep_pdf'], ['GET', '/invoices/{id}/xml', 'ep_xml'], ['POST', '/invoices/{id}/send', 'tool_send_invoice'],
      ['GET POST', '/customers', 'ep_customers'], ['GET PATCH', '/customers/{id}', 'ep_customer'],
      ['GET POST', '/recurring', 'ep_recurring'], ['PATCH', '/recurring/{id}', 'ep_recurring_change']
    ],
    tools: [
      ['issue_invoice'], ['list_invoices'], ['get_invoice', 'ep_invoice_get'], ['set_invoice_status', 'ep_status'], ['cancel_invoice', 'ep_cancel'], ['send_invoice'], ['list_customers'], ['save_customer'], ['get_client'],
      ['list_recurring_invoices'], ['save_recurring_invoice']
    ]
  },
  {
    id: 'quotes',
    endpoints: [
      ['GET POST', '/quotes', 'ep_quotes'], ['GET', '/quotes/{id}', 'tool_get_quote'], ['GET', '/quotes/{id}/pdf', 'ep_quote_pdf'], ['POST', '/quotes/{id}/send', 'tool_send_quote'],
      ['POST', '/quotes/{id}/status', 'tool_set_quote_status'], ['POST', '/quotes/{id}/invoice', 'tool_invoice_quote']
    ],
    tools: [['list_quotes'], ['get_quote'], ['create_quote'], ['send_quote'], ['set_quote_status'], ['invoice_quote']]
  },
  {
    id: 'books',
    endpoints: [
      ['POST', '/invoices/extract', 'ep_invoices'], ['GET POST', '/ledger', 'ep_ledger'], ['GET PATCH', '/ledger/{id}', 'ep_ledger_entry'], ['GET POST', '/ledger/{id}/document', 'ep_ledger_document'],
      ['POST', '/files', 'ep_files'], ['PUT', '/files/upload/{token}', 'ep_upload_link'], ['GET', '/files/download/{token}', 'ep_download_link'],
      ['GET', '/quarter', 'tool_quarter_status'], ['POST', '/quarter/ask-supplier', 'tool_ask_supplier_invoice']
    ],
    tools: [
      ['extract_invoices', 'ep_invoices'], ['check_action'], ['add_ledger_entries'], ['search_ledger'], ['update_ledger_entry'], ['mark_entry_paid'], ['undo_agent_entry'],
      ['request_upload'], ['attach_document'], ['get_document_link'], ['quarter_status'], ['ask_supplier_invoice']
    ]
  },
  {
    id: 'taxes',
    endpoints: [
      ['GET POST', '/tax/nif', 'ep_tax_nif'], ['POST', '/tax/vat', 'ep_tax_vat'], ['POST', '/tax/withholding', 'ep_tax_withholding'],
      ['POST', '/tax/model-130', 'ep_tax_130'], ['GET', '/tax/quarter', 'ep_tax_quarter'], ['GET', '/tax/calendar', 'ep_tax_calendar']
    ],
    tools: [['validate_tax_id', 'ep_tax_nif'], ['calculate_vat', 'ep_tax_vat'], ['calculate_withholding', 'ep_tax_withholding'], ['estimate_model_130', 'ep_tax_130'], ['fiscal_calendar', 'ep_tax_calendar']]
  },
  {
    id: 'analysis',
    endpoints: [['POST', '/analyze', 'ep_analyze'], ['GET', '/analyses', 'ep_list'], ['GET', '/analyses/{id}', 'ep_get'], ['PATCH', '/analyses/{id}', 'ep_rename'], ['DELETE', '/analyses/{id}', 'ep_delete']],
    tools: [['analyze', 'ep_analyze'], ['list_analyses', 'ep_list'], ['get_analysis', 'ep_get'], ['rename_analysis', 'ep_rename'], ['delete_analysis', 'ep_delete']]
  },
  {
    id: 'trust',
    endpoints: [['GET', '/passports', 'ep_passports'], ['POST', '/passports/verify', 'ep_passport_verify'], ['GET', '/agent/public-key', 'ep_public_key'], ['POST', '/agent/verify-receipt', 'ep_verify_receipt']],
    tools: [['get_owner_rules'], ['get_approval'], ['list_agent_actions'], ['start_exam'], ['submit_exam'], ['list_passports', 'ep_passports'], ['verify_passport', 'ep_passport_verify']]
  },
  {
    id: 'system',
    endpoints: [
      ['GET', '/usage', 'ep_usage'], ['GET', '/events', 'ep_events'], ['GET', '/jobs', 'ep_jobs'], ['GET', '/jobs/{id}', 'ep_job'], ['GET POST', '/webhooks', 'ep_webhooks'],
      ['GET PATCH DELETE', '/webhooks/{id}', 'ep_webhook'], ['POST', '/webhooks/{id}/test', 'ep_webhook_test'], ['GET', '/openapi.json', 'ep_openapi']
    ],
    tools: [['get_usage', 'ep_usage']]
  }
];

/** Los avisos por grupos: aquí y en Desarrolladores › Webhooks. El título de cada grupo es dev.evg_<id>. */
export const EVENT_GROUPS = [
  { id: 'invoices', events: ['invoice.issued', 'invoice.sent', 'invoice.paid', 'invoice.unpaid', 'invoice.overdue', 'invoice.reminder_sent', 'invoice.rejected', 'invoice.accepted', 'invoice.cancelled', 'verifactu.accepted', 'verifactu.rejected'] },
  { id: 'quotes', events: ['quote.created', 'quote.sent', 'quote.viewed', 'quote.proposal', 'quote.accepted', 'quote.declined', 'quote.deposit_paid', 'quote.invoiced', 'quote.withdrawn'] },
  { id: 'ledger', events: ['ledger.entries_created', 'ledger.entry_updated', 'ledger.entry_deleted'] },
  { id: 'customers', events: ['customer.created', 'customer.updated', 'customer.deleted'] },
  { id: 'money', events: ['cash.low', 'fiscal.deadline', 'leak.detected'] },
  { id: 'agents', events: ['agent.approval_requested', 'agent.approval_decided', 'agent.entry_added'] },
  { id: 'jobs', events: ['analysis.completed', 'job.completed', 'job.failed', 'quota.threshold'] }
];
export const EVENTS = EVENT_GROUPS.flatMap(g => g.events);

export const toolText = ([name, key]) => `apiDocs.${key || `tool_${name}`}`;
export const eventText = (type) => `dev.ev_${type.replace('.', '_')}`;
