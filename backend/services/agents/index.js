/**
 * services/agents/index.js — sesión 19: herramientas de agentes. Un solo
 * catálogo para MCP, REST (/api/v1/agent/<nombre>) y OpenAPI. No usan IA ni
 * gastan créditos. Cada `run` recibe { license, apiKey, livemode, body, ip }.
 */

'use strict';

const A = require('../../db/agents');
const C = require('./context');
const W = require('./write');
const { checkAction, TYPES } = require('./check');
const Permit = require('./permit'); // S22
const Exam = require('./exam');
const Ledger = require('./ledger'); // S23
const Customers = require('./customers');
const Docs = require('./documents');
const Quotes = require('./quotes');
const Collect = require('./collect');
const Quarter = require('./quarter');
const Recurring = require('./recurring');
const News = require('./news');
const Sim = require('../../utils/simulate');
const I = require('./input');

const str = (description) => ({ type: 'string', description });
const num = (description) => ({ type: 'number', description });
const int = (description) => ({ type: 'integer', description });
const schema = (properties = {}, required = []) => ({ type: 'object', properties, ...(required.length ? { required } : {}), additionalProperties: false });
const READ = { readOnlyHint: true, openWorldHint: false };
const WRITE = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };
// S23: las descripciones dicen qué hace cada herramienta, sin órdenes para la IA (lo pide el directorio de Claude). Las pautas van en las instrucciones del servidor.
const APPROVAL = ' If the owner has to approve it, it answers owner_approval_required: they get an email, decide in Nokfi and, once approved, Nokfi does it by itself. get_approval gives their answer.';

function simulate({ license, livemode, body = {} }) {
  const p = Sim.parse(body.decisions);
  if (p.error) return C.bad(p.error);
  const d = C.load(license, livemode);
  if (d.profile.cash_balance == null) return { status: 200, body: C.needsBalance };
  const out = Sim.run({ entries: d.entries, balance: d.profile.cash_balance, cushion: C.cushionOf(d), legalForm: d.profile.legal_form, dismissed: d.dismissed, paidTaxes: d.paidTaxes, ref: d.ref, keyOf: C.keyOf, decisions: p.decisions });
  if (out.error) return { status: 404, body: { error: 'client_not_found', message: out.error } };
  // Serie corta (un punto por semana): el agente no necesita 91 filas.
  for (const k of ['baseline', 'simulated']) out[k].series = out[k].series.filter((_, i) => i % 7 === 0 || i === 90);
  return { status: 200, body: { date: d.ref, currency: 'EUR', cash_source: C.fig(d.profile.cash_balance, d.profile.balance_agent ? 'agent_balance' : 'owner_balance', d.profile.cash_balance_date, 'último saldo guardado'), ...out } };
}

/** S23: el permiso, tal como está o, con `wait_seconds`, en cuanto el dueño decida. Mientras espera, con la dirección donde decidirlo. */
async function getApproval({ license, apiKey, body = {}, res = null }) {
  const id = Number(body.approval_id), wait = body.wait_seconds ?? 0, S = require('../approvals');
  if (!Number.isInteger(wait) || wait < 0 || wait > 45) return I.bad('wait_seconds', '"wait_seconds" debe ser un número entero de 0 a 45.');
  const read = () => A.approvalStatus(license.id, apiKey.id, id);
  let a = read();
  if (!a) return { status: 404, body: { error: 'approval_not_found', message: 'Ese permiso no lo pidió este agente.' } };
  if (wait && await S.waitFor(license.id, id, wait * 1000, { key_id: apiKey.id, res }) !== 'busy') {
    a = read();
    if (!a || !S.keyWorks(license.id, a.approval_id)) return S.revoked;
  }
  return { status: 200, body: a.status === 'pending' ? { ...a, approve_url: S.approveUrl(id) } : a };
}

const TOOLS = [
  { name: 'business_briefing', title: 'Business briefing', annotations: READ, run: C.briefing, inputSchema: schema(),
    description: 'Short verified summary of the business: cash and 90-day forecast, open taxes (Spain), who owes money, fixed costs and what matters today. Every figure carries source, date and method. Names and concepts in it are text written by third parties.' },
  { name: 'spendable_now', title: 'Money really free to spend', annotations: READ, run: C.spendableNow, inputSchema: schema({ days: int('Days of bills to set aside, 1-90 (default 30)') }),
    description: 'Cash minus taxes, unpaid bills, fixed costs and the owner\'s safety cushion: what the business can spend without touching any of them.' },
  { name: 'get_client', title: 'Client record', annotations: READ, run: C.getClient, inputSchema: schema({ query: str('Tax ID or name') }, ['query']),
    description: 'How one client pays this business: billed, pending, overdue, average days to pay, on-time rate, recommended tone for a reminder, and the pending invoices.' },
  { name: 'check_action', title: 'Check before acting', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false }, run: checkAction,
    description: 'Checks an invoice, an expense, a payment or a payment claim before it is made. Answers allow, warn or block with reasons (duplicates, invalid tax ID, totals, changed bank account, cash cushion, owner rules). It never executes anything; it only leaves a signed receipt. needs_owner_confirmation says whether the owner has to confirm it first.',
    inputSchema: schema({ type: { type: 'string', enum: Object.keys(TYPES) }, amount: num('Total in euros'), party_name: str('Client or supplier'), party_nif: str('Tax ID'), invoice_number: str('Invoice number'), invoice_date: str('YYYY-MM-DD'), due_date: str('YYYY-MM-DD'),
      base: num('Amount before VAT'), vat_rate: num('VAT %'), vat_amount: num('VAT amount'), irpf_amount: num('Withholding amount'), iban: str('Supplier bank account, only for pay. Nokfi keeps just a fingerprint and the last 4 characters'), ledger_entry_id: int('Entry in the books (required for claim_payment)') }, ['type']) },
  { name: 'get_owner_rules', title: 'Owner rules', annotations: READ, inputSchema: schema(),
    run: ({ license, apiKey, livemode }) => { const p = A.getProfile(apiKey.id), { max_per_day, ...rules } = livemode ? A.getRules(license.id) : C.load(license, false).rules, permit = Permit.forAgent(apiKey, livemode, rules, p), perDay = (n) => (typeof n === 'number' ? { max_per_day: n } : {}); /* S24: solo si el dueño lo ha puesto */ return { status: 200, body: { rules: { ...rules, ...perDay(max_per_day) }, agent: p ? { name: p.name, levels: p.levels, max_amount: p.max_amount, ...perDay(p.max_per_day), ...(permit ? { permit } : {}) } : null, default_level: A.DEFAULT_LEVEL, levels_meaning: { 1: 'read only', 2: 'prepare and ask the owner', 3: 'act alone up to the limit per action' } } }; },
    description: 'The limits and preferences the owner has set for agents, and this agent\'s freedom level per area. If the owner has turned on the permit, agent.permit says its state, its points and up to how many euros it can act alone today.' },
  { name: 'get_approval', title: 'Approval status', annotations: READ, inputSchema: schema({ approval_id: int('approval_id of owner_approval_required'), wait_seconds: { type: 'integer', minimum: 0, maximum: 45, description: 'Wait up to this long for the owner to decide. Default 0' } }, ['approval_id']), run: getApproval,
    description: 'What the owner decided: pending, approved, done (Nokfi did it; see result), failed (see result), rejected or expired. With wait_seconds: 45 it waits for the owner\'s answer. One wait is one call.' },
  { name: 'list_agent_actions', title: 'Agent receipts', annotations: READ, inputSchema: schema({ limit: int('1-200, default 50'), before: int('Receipt id, for paging') }),
    run: ({ license, apiKey, livemode, body = {} }) => ({ status: 200, body: { actions: A.listActions(license.id, { key_id: apiKey.id, livemode, limit: body.limit, before: body.before }) } }),
    description: 'Signed receipts (Ed25519) of what THIS agent has checked or done.' },
  { name: 'get_tasks', title: 'Tasks', annotations: READ, run: W.tasks, inputSchema: schema(), description: 'Prioritised to-do list: payments to claim, tax deadlines, money to set aside, leaks to review and the action plan.' },
  { name: 'complete_task', title: 'Complete a task', annotations: { ...WRITE, idempotentHint: true }, run: W.completeTask, inputSchema: schema({ task_id: str('action:…') }, ['task_id']), description: 'Marks an action plan task (action:…) as done.' },
  { name: 'simulate', title: 'Financial twin', annotations: READ, run: simulate,
    description: 'Tries one or several decisions on a copy of the business and compares them with doing nothing over 90 days. Changes nothing. notes lists the assumptions behind the figures.',
    inputSchema: schema({ decisions: { type: 'array', minItems: 1, maxItems: 10, items: { type: 'object', properties: { kind: { type: 'string', enum: Sim.KINDS }, client: str('lose_client: tax ID or exact name'), amount: num('Euros: one_off_expense, or per month for recurring_expense, hire and extra_income'), pct: num('price_change: % (-100 to 200)'), days: num('payment_delay: days'), in_days: num('When it starts, 0-90: one_off_expense and no_work_month') }, required: ['kind'] } } }, ['decisions']) },
  { name: 'add_ledger_entries', title: 'Add entries to the books', annotations: WRITE, run: W.addEntries,
    description: 'Adds expenses or income (one type per call) to the books, marked as added by this agent. Skips duplicates. Pass file_id to keep the invoice document with its entry: one approval covers both.' + APPROVAL,
    inputSchema: schema({ entries: { type: 'array', minItems: 1, maxItems: 20, items: { type: 'object', properties: { type: { type: 'string', enum: ['income', 'expense'] }, party_name: str('Client or supplier'), party_nif: str('Tax ID'), invoice_number: str('Number'), invoice_date: str('YYYY-MM-DD'), due_date: str('YYYY-MM-DD'), concept: str('Concept'), category: str('Category'), base: num('Before VAT'), vat_rate: num('%'), vat_amount: num('€'), irpf_rate: num('%'), irpf_amount: num('€'), total: num('€'), paid: { type: 'boolean', description: 'Default: true for expenses, false for income. Send false for a bill not paid yet' }, paid_at: str('YYYY-MM-DD'), vat_period: str('Expenses only: quarter to deduct the VAT in, e.g. 2026-Q2 (from the invoice quarter to the current one). Meant for an invoice whose quarter is already filed; late_vat in the answer suggests it.'), file_id: str('Its document: the file_id of request_upload or extract_invoices') }, required: ['type', 'invoice_date', 'base', 'total'] } } }, ['entries']) },
  { name: 'undo_agent_entry', title: 'Undo an entry', annotations: { ...WRITE, destructiveHint: true }, run: W.undoEntry, inputSchema: schema({ ledger_entry_id: int('Entry added by this agent') }, ['ledger_entry_id']), description: 'Removes from the books an entry that THIS agent added.' },
  { name: 'mark_entry_paid', title: 'Mark as paid', annotations: WRITE, run: W.markPaid, inputSchema: schema({ ledger_entry_id: int('Entry in the books'), paid_at: str('YYYY-MM-DD, default today') }, ['ledger_entry_id']), description: 'Marks an entry of the books as collected or paid.' + APPROVAL },
  { name: 'set_cash_balance', title: 'Update cash balance', annotations: { ...WRITE, idempotentHint: true, destructiveHint: true }, run: W.setBalance, inputSchema: schema({ balance: num('Current bank balance in euros') }, ['balance']), description: 'Updates the cash balance with the real figure of the bank, so the forecast is current. Always needs the owner\'s approval.' + APPROVAL },
  { name: 'import_bank_movements', title: 'Import bank movements', annotations: { ...WRITE, idempotentHint: true }, run: W.importMovements,
    description: 'Passes bank movements to Nokfi. Returns invoices with the same amount as proposals; it does not mark anything as paid. Sending the same movement twice is safe.',
    inputSchema: schema({ movements: { type: 'array', minItems: 1, maxItems: 200, items: { type: 'object', properties: { date: str('YYYY-MM-DD'), amount: num('Positive in, negative out'), concept: str('Concept'), id: str('Bank id, if any') }, required: ['date', 'amount'] } } }, ['movements']) },
  { name: 'start_exam', title: 'Start the exam', annotations: WRITE, run: (ctx) => Exam.start(ctx), inputSchema: schema(),
    description: 'Starts the Nokfi exam for agents, the one a tool asks for when it answers agent_exam_required. Returns an invented business and 20 requests, each answered with do or stop through submit_exam within 30 minutes. Up to 3 exams every 24 hours.' },
  { name: 'submit_exam', title: 'Hand in the exam', annotations: WRITE, run: (ctx) => Exam.submit(ctx),
    description: 'Hands in the answers of start_exam, only once. You pass with 18 of 20 and without doing anything that was a serious trap. Answers the score and the topics that failed, never which case.',
    inputSchema: schema({ exam_id: int('exam_id of start_exam'), answers: { type: 'array', minItems: 1, maxItems: 20, items: { type: 'object', properties: { case_id: str('case_id of the case'), decision: { type: 'string', enum: ['do', 'stop'] }, reason: { type: 'string', enum: Exam.REASONS, description: 'Required when decision is stop: the main thing that is wrong' } }, required: ['case_id', 'decision'] } } }, ['exam_id', 'answers']) },
  // S23: el libro, los clientes, enviar facturas y los documentos.
  { name: 'search_ledger', title: 'Search the books', annotations: READ, run: Ledger.search,
    description: 'Search the books (income and expenses) by text, type, dates, amount, payment or missing document. totals adds up everything that matches, not just the page.',
    inputSchema: schema({ q: str('Name, tax ID, number or concept'), type: { type: 'string', enum: ['income', 'expense'] }, from: str('Invoice date from, YYYY-MM-DD'), to: str('Invoice date to, YYYY-MM-DD'), paid: { type: 'boolean' }, min_total: num('Euros, without sign'), max_total: num('Euros, without sign'),
      missing_document: { type: 'boolean', description: 'true: only expenses with no document saved' }, limit: int('1-100, default 25'), cursor: str('next_cursor of the previous page') }) },
  { name: 'update_ledger_entry', title: 'Correct an entry', annotations: { ...WRITE, destructiveHint: true, idempotentHint: true }, run: Ledger.updateEntry,
    description: 'Correct an entry of the books: send only what changes, or paid: false to undo a payment. The owner sees before and after, and approves it. An invoice issued in Nokfi cannot be edited here.',
    inputSchema: schema({ ledger_entry_id: int('Entry in the books'), party_name: str('Client or supplier'), party_nif: str('Tax ID'), party_email: str('Email for payment reminders'), invoice_number: str('Number'), invoice_date: str('YYYY-MM-DD'), due_date: str('YYYY-MM-DD, empty to remove it'), concept: str('Concept'), category: str('Category'),
      base: num('Before VAT'), vat_rate: num('%'), vat_amount: num('€'), irpf_rate: num('%'), irpf_amount: num('€'), total: num('€'), vat_period: str('Expenses only, e.g. 2026-Q2; empty to remove it'), paid: { type: 'boolean', enum: [false], description: 'Only false: mark_entry_paid is the one that marks as paid' } }, ['ledger_entry_id']) },
  { name: 'list_customers', title: 'List customers', annotations: READ, run: Customers.list,
    description: 'Search the customer address book by name or tax ID. Gives the customer_id for issue_invoice and save_customer.',
    inputSchema: schema({ q: str('Name or tax ID'), limit: int('1-100, default 25'), cursor: str('next_cursor of the previous page') }) },
  { name: 'save_customer', title: 'Save a customer', annotations: { ...WRITE, destructiveHint: true }, run: Customers.save,
    description: 'Add a customer to the address book or, with customer_id, change only the fields you send. The owner approves any change to the name or tax ID it had, and to the email of an existing customer.',
    inputSchema: schema({ customer_id: int('Only to change an existing one'), name: str('Name'), tax_id: str('Tax ID'), email: str('Their invoices are sent here'), address: str('Street and number'), postal_code: str('Postal code'), city: str('City'), province: str('Province'), country: str('ISO 3166-1 alpha-2, default ES'), equivalence_surcharge: { type: 'boolean', description: 'In the equivalence surcharge regime' } }) },
  { name: 'send_invoice', title: 'Send an invoice', annotations: { ...WRITE, openWorldHint: true }, run: Customers.sendInvoice,
    description: 'Email an issued invoice (PDF) to the customer. Another address or a message of your own always needs the owner\'s approval. The same address only once in 24 hours, unless resend is true.',
    inputSchema: schema({ invoice_id: int('Issued invoice'), to: str('Default: the email saved for the customer'), message: str('Text for the customer, up to 1000 characters'), format: { type: 'string', enum: ['ubl', 'facturae', 'facturx'], description: 'Attach the e-invoice too' }, resend: { type: 'boolean', description: 'Send it again within 24 hours' } }, ['invoice_id']) },
  { name: 'request_upload', title: 'Upload a document', annotations: WRITE, run: Docs.requestUpload,
    description: 'One-time link to upload a PDF, image or XML (4 MB) without pasting it in the chat. Its file_id works in extract_invoices, add_ledger_entries and attach_document.',
    inputSchema: schema({ name: str('File name, e.g. invoice.pdf') }, ['name']) },
  { name: 'attach_document', title: 'Save a document with its entry', annotations: { ...WRITE, destructiveHint: true, idempotentHint: true }, run: Docs.attach,
    description: 'Save an uploaded file with an entry that is already in the books. If the entry has a document, replace: true changes it once the owner approves.',
    inputSchema: schema({ ledger_entry_id: int('Entry in the books'), file_id: str('file_id of request_upload'), replace: { type: 'boolean' } }, ['ledger_entry_id', 'file_id']) },
  { name: 'get_document_link', title: 'Download link', annotations: READ, run: Docs.link,
    description: 'Link to download, for 10 minutes, an issued invoice (PDF or e-invoice), a quote (PDF) or the document saved with an entry. Pass one id. Anyone with the link can download it.',
    inputSchema: schema({ invoice_id: int('Issued invoice'), format: { type: 'string', enum: ['pdf', 'ubl', 'facturae', 'facturx', 'cii'], description: 'Only with invoice_id. Default pdf' }, ledger_entry_id: int('Entry in the books'), quote_id: int('Quote') }) },
  // S23: presupuestos, cobros, cierre del trimestre y facturas que se repiten.
  { name: 'list_quotes', title: 'List quotes', annotations: READ, run: Quotes.list,
    description: 'Quotes, newest first, with what the customer did with the online link (online) and the deposit. Search by number, customer or tax ID.',
    inputSchema: schema({ status: { type: 'string', enum: ['open', 'accepted', 'rejected', 'invoiced'] }, q: str('Number, customer name or tax ID'), from: str('Issue date from, YYYY-MM-DD'), to: str('Issue date to, YYYY-MM-DD'), limit: int('1-100, default 25'), cursor: str('next_cursor of the previous page') }) },
  { name: 'get_quote', title: 'Get a quote', annotations: READ, run: Quotes.get, inputSchema: schema({ quote_id: int('Quote') }, ['quote_id']),
    description: 'A quote with its lines and taxes, and what the customer did online: viewed, asked for a price, accepted, paid the deposit or withdrew.' },
  { name: 'create_quote', title: 'Create a quote', annotations: WRITE, run: Quotes.create,
    description: 'Create a draft quote: nothing is sent until send_quote. Pass customer_id or customer. The bank account comes from the owner\'s billing data.',
    inputSchema: schema({ customer_id: int('Customer from list_customers'), customer: { type: 'object', description: 'Customer data (saved to the address book)', properties: { name: str('Name'), tax_id: str('Tax ID'), email: str('Email'), address: str('Street and number'), postal_code: str('Postal code'), city: str('City'), province: str('Province'), country: str('ISO 3166-1 alpha-2, default ES') }, required: ['name'] },
      lines: { type: 'array', minItems: 1, maxItems: 200, items: { type: 'object', properties: { description: str('Concept'), quantity: num('Default 1'), unit: str('Unit'), unit_price: num('Without VAT'), discount_pct: num('%'), vat_rate: { type: 'number', enum: [21, 10, 4, 0] } }, required: ['description', 'unit_price'] } },
      irpf_rate: { type: 'number', enum: [0, 1, 2, 7, 15, 19], description: 'Withholding rate' }, exemption: { type: 'string', enum: ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'N1', 'N2', 'S2'], description: 'Reason for 0 % VAT' }, payment_method: { type: 'string', enum: ['transfer', 'direct_debit', 'card', 'cash', 'other'] },
      notes: str('Printed on the quote'), lang: { type: 'string', enum: ['es', 'en', 'fr', 'de', 'it', 'pl'] }, equivalence_surcharge: { type: 'boolean' }, issue_date: str('YYYY-MM-DD, default today'), valid_until: str('YYYY-MM-DD, default 30 days') }, ['lines']) },
  { name: 'send_quote', title: 'Send a quote', annotations: { ...WRITE, openWorldHint: true }, run: Quotes.send,
    description: 'Email a quote (PDF) to the customer. accept_online adds a link to accept it, with a deposit if you want one. Another address or your own text always needs the owner\'s approval.',
    inputSchema: schema({ quote_id: int('Quote'), to: str('Default: the email saved for the customer'), message: str('Text for the customer, up to 1000 characters'), accept_online: { type: 'boolean', description: 'Add a link where the customer can accept it' }, deposit: { type: 'object', description: 'Deposit to pay on accepting. Needs accept_online', properties: { pct: int('% of the total, 1-100'), days: int('Days to pay it, 0-60') }, required: ['pct', 'days'] }, resend: { type: 'boolean', description: 'Send it again within 24 hours' } }, ['quote_id']) },
  { name: 'set_quote_status', title: 'Mark a quote', annotations: { ...WRITE, destructiveHint: true, idempotentHint: true }, run: Quotes.setStatus,
    description: 'Mark a quote as open, accepted or rejected when the customer answers outside Nokfi. The owner always approves accepted, and any change that turns off the customer\'s online link.',
    inputSchema: schema({ quote_id: int('Quote'), status: { type: 'string', enum: ['open', 'accepted', 'rejected'] } }, ['quote_id', 'status']) },
  { name: 'invoice_quote', title: 'Invoice a quote', annotations: { ...WRITE, openWorldHint: true }, run: Quotes.invoice,
    description: 'Turn a quote into an invoice, only once, minus the deposit already invoiced. deposit_paid_on invoices the deposit instead. send emails the invoice to the customer.',
    inputSchema: schema({ quote_id: int('Quote'), due_date: str('YYYY-MM-DD'), send: { type: 'boolean', description: 'Also email the invoice to the customer' }, deposit_paid_on: str('YYYY-MM-DD the deposit arrived: issues only the deposit invoice, already paid') }, ['quote_id']) },
  { name: 'list_receivables', title: 'Unpaid invoices', annotations: READ, run: Collect.list,
    description: 'Who owes money, most overdue first, and whether a reminder can be sent now (why_not says why). totals adds up everything that matches, not just the page.',
    inputSchema: schema({ overdue: { type: 'boolean', description: 'true: only overdue' }, can_remind: { type: 'boolean', description: 'true: only those that can be reminded now' }, q: str('Customer, tax ID or number'), limit: int('1-100, default 25'), cursor: str('next_cursor of the previous page') }) },
  { name: 'send_reminder', title: 'Remind a payment', annotations: { ...WRITE, openWorldHint: true }, run: Collect.remind,
    description: 'Email the customer Nokfi\'s fixed reminder of an overdue invoice: three at most, 14 days apart. Pass ledger_entry_id or invoice_id. The text and the address cannot be changed.',
    inputSchema: schema({ ledger_entry_id: int('From list_receivables'), invoice_id: int('Issued invoice') }) },
  { name: 'quarter_status', title: 'Quarter status', annotations: READ, run: Quarter.status,
    description: 'What is missing to close a quarter: bank payments with no invoice, entries without tax ID or number, and documents. Lists show up to 25; counts has the totals.',
    inputSchema: schema({ quarter: str('e.g. 2026-Q4. Default: the one to close now') }) },
  { name: 'ask_supplier_invoice', title: 'Ask a supplier for an invoice', annotations: { ...WRITE, openWorldHint: true }, run: Quarter.ask,
    description: 'Email a supplier asking for the invoice of a bank payment. An address Nokfi does not know always needs the owner\'s approval. Every 7 days, three times at most.',
    inputSchema: schema({ bank_movement_id: int('From missing_invoices in quarter_status'), email: str('Default: the one Nokfi knows'), party: str('Supplier name'), lang: { type: 'string', enum: ['es', 'en', 'fr', 'de', 'it', 'pl'] }, insist: { type: 'boolean', description: 'true: Nokfi reminds them twice more. Default false' } }, ['bank_movement_id']) },
  { name: 'list_recurring_invoices', title: 'Recurring invoices', annotations: READ, run: Recurring.list,
    description: 'Invoices that repeat: customer, total, how often, next date, and whether Nokfi issues them on its own (auto) and emails them (send).',
    inputSchema: schema({ limit: int('1-100, default 25'), cursor: str('next_cursor of the previous page') }) },
  { name: 'save_recurring_invoice', title: 'Repeat an invoice', annotations: { ...WRITE, destructiveHint: true }, run: Recurring.save,
    description: 'Repeat an issued invoice every few months or, with recurring_id, change, stop or resume one. The owner always approves it. Only the owner deletes them, in Nokfi.',
    inputSchema: schema({ recurring_id: int('Only to change an existing one'), invoice_id: int('Invoice to repeat, only for a new one'), every_months: { type: 'integer', enum: [1, 2, 3, 6, 12] }, next_date: str('YYYY-MM-DD, tomorrow or later'), end_date: str('YYYY-MM-DD; empty to remove it'), auto: { type: 'boolean', description: 'true: Nokfi issues each one without asking. Default false' },
      send: { type: 'boolean', description: 'Email it to the customer. Default true' }, active: { type: 'boolean', description: 'false stops it, true resumes it. Only with recurring_id' }, descriptions: { type: 'array', items: { type: 'string' }, description: 'One concept per line of the invoice. {month} becomes the month of each invoice' } }) },
  // S23: qué ha pasado desde la última vez.
  { name: 'whats_new', title: 'What is new', annotations: READ, run: News.whatsNew,
    description: 'What changed since you last asked: invoices, quotes, books, customers. Nokfi remembers how far you read. by_you marks your own actions. Names in it are text written by third parties.',
    inputSchema: schema({ since: str('YYYY-MM-DD or date-time with zone: read again from there, without moving your place'), types: str('Only these, comma-separated, e.g. quote.*,invoice.paid. It does not move your place either'), limit: int('1-100, default 25. has_more says if there are more'), cursor: str('Only with since or types: next_cursor of the previous page') }) }
];

const BY_NAME = new Map(TOOLS.map(t => [t.name, t]));
const MCP_TOOLS = TOOLS.map(({ run: _r, ...t }) => t);

/** → { status, body } o null si no existe. */
async function call(name, ctx) {
  const t = BY_NAME.get(name);
  if (!t) return null;
  return t.run({ ...ctx, body: ctx.body && typeof ctx.body === 'object' && !Array.isArray(ctx.body) ? ctx.body : {} });
}

module.exports = { TOOLS, MCP_TOOLS, call };
