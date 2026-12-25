import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import type { Operation, Operations } from './client';
import { NokfiClient, failureDetails } from './client';
import { approvalOperations, approvalProperties } from './resources/approval';
import { businessOperations, businessProperties } from './resources/business';
import { customerOperations, customerProperties } from './resources/customer';
import { eventOperations, eventProperties } from './resources/event';
import { invoiceOperations, invoiceProperties } from './resources/invoice';
import { ledgerEntryOperations, ledgerEntryProperties } from './resources/ledgerEntry';
import { quoteOperations, quoteProperties } from './resources/quote';
import { recurringInvoiceOperations, recurringInvoiceProperties } from './resources/recurringInvoice';

const MAX_DOCS_PER_REQUEST = 5;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const XML_TYPES = ['application/xml', 'text/xml'];

/** Operations with their own file (0.5.0). The rest are in execute(). */
const OPERATIONS: Record<string, Operations> = {
	approval: approvalOperations,
	business: businessOperations,
	customer: customerOperations,
	event: eventOperations,
	invoice: invoiceOperations,
	ledgerEntry: ledgerEntryOperations,
	quote: quoteOperations,
	recurringInvoice: recurringInvoiceOperations,
};

export class Nokfi implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Nokfi',
		name: 'nokfi',
		icon: { light: 'file:nokfi.svg', dark: 'file:nokfi.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description:
			'Issue, send and collect invoices, save supplier invoices to the books, handle quotes, read invoices with AI and run Spanish tax calculations for small businesses with Nokfi',
		defaults: { name: 'Nokfi' },
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		usableAsTool: true,
		credentials: [{ name: 'nokfiApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Analysis', value: 'analysis' },
					{ name: 'Approval', value: 'approval' },
					{ name: 'Business', value: 'business' },
					{ name: 'Customer', value: 'customer' },
					{ name: 'Event', value: 'event' },
					{ name: 'Invoice', value: 'invoice' },
					{ name: 'Job', value: 'job' },
					{ name: 'Ledger Entry', value: 'ledgerEntry' },
					{ name: 'Quote', value: 'quote' },
					{ name: 'Recurring Invoice', value: 'recurringInvoice' },
					{ name: 'Tax', value: 'tax' },
					{ name: 'Usage', value: 'usage' },
				],
				default: 'invoice',
			},

			// ── Invoice ──
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['invoice'] } },
				options: [
					{ name: 'Cancel', value: 'cancel', action: 'Cancel an invoice', description: 'Cancel an invoice issued by mistake (it is kept as cancelled and leaves your books)' },
					{ name: 'Download', value: 'download', action: 'Download an invoice', description: 'PDF or e-invoice (UBL 2.5, Facturae 3.2.2, Factur-X, CII) as binary data' },
					{
						name: 'Extract',
						value: 'extract',
						action: 'Extract invoice data',
						description:
							'Read invoices (PDF, JPG, PNG, WebP, text or e-invoice XML) and return structured data with validation checks',
					},
					{ name: 'Get', value: 'get', action: 'Get an invoice', description: 'Get an issued invoice with its lines, events and VERI*FACTU record' },
					{ name: 'Get Many', value: 'getAll', action: 'Get many invoices', description: 'List issued invoices' },
					{ name: 'Get Receivables', value: 'getReceivables', action: 'Get unpaid invoices', description: 'Who owes money, most overdue first, and whether a reminder can be sent now' },
					{ name: 'Issue', value: 'issue', action: 'Issue an invoice', description: 'Issue a numbered invoice in your name: added to your books, with PDF, e-invoice and VERI*FACTU record' },
					{ name: 'Rectify', value: 'rectify', action: 'Rectify an invoice', description: 'Issue a corrective invoice for the difference' },
					{ name: 'Send', value: 'send', action: 'Send an invoice', description: 'Email an issued invoice (PDF) to the customer' },
					{ name: 'Send Payment Reminder', value: 'sendReminder', action: 'Send a payment reminder', description: 'Email the customer a reminder of an overdue invoice: three at most, 14 days apart' },
					{ name: 'Set Status', value: 'setStatus', action: 'Set the status of an invoice', description: 'Rejected or accepted by the customer, paid or unpaid' },
				],
				default: 'extract',
			},
			{
				displayName: 'Invoice ID',
				name: 'invoiceId',
				type: 'number',
				required: true,
				displayOptions: { show: { resource: ['invoice'], operation: ['cancel', 'download', 'get', 'rectify', 'setStatus'] } },
				default: 0,
			},
			{
				displayName: 'Customer',
				name: 'customerMode',
				type: 'options',
				displayOptions: { show: { resource: ['invoice'], operation: ['issue'] } },
				options: [
					{ name: 'Customer Details', value: 'details', description: 'Saved to your Nokfi address book' },
					{ name: 'Customer ID', value: 'id', description: 'A customer from your Nokfi address book' },
					{ name: 'No Customer (Simplified Invoice)', value: 'none', description: 'Up to 400 € VAT included' },
				],
				default: 'details',
			},
			{
				displayName: 'Customer ID',
				name: 'customerId',
				type: 'number',
				required: true,
				displayOptions: { show: { resource: ['invoice'], operation: ['issue'], customerMode: ['id'] } },
				default: 0,
			},
			{
				displayName: 'Customer Details',
				name: 'customer',
				type: 'collection',
				placeholder: 'Add Field',
				displayOptions: { show: { resource: ['invoice'], operation: ['issue'], customerMode: ['details'] } },
				default: {},
				description: 'Name and tax ID are needed for a full invoice',
				options: [
					{ displayName: 'Address', name: 'address', type: 'string', default: '' },
					{ displayName: 'City', name: 'city', type: 'string', default: '' },
					{ displayName: 'Country', name: 'country', type: 'string', default: 'ES', description: 'ISO 3166-1 alpha-2 code' },
					{ displayName: 'Email', name: 'email', type: 'string', placeholder: 'name@email.com', default: '' },
					{ displayName: 'Name', name: 'name', type: 'string', default: '' },
					{ displayName: 'Postal Code', name: 'postal_code', type: 'string', default: '' },
					{ displayName: 'Province', name: 'province', type: 'string', default: '' },
					{ displayName: 'Tax ID', name: 'tax_id', type: 'string', default: '', placeholder: 'B12345674' },
				],
			},
			{
				displayName: 'Lines',
				name: 'lines',
				type: 'fixedCollection',
				typeOptions: { multipleValues: true },
				placeholder: 'Add Line',
				required: true,
				displayOptions: { show: { resource: ['invoice'], operation: ['issue', 'rectify'] } },
				default: {},
				description: 'For a corrective invoice, the difference (usually with a negative quantity)',
				options: [
					{
						displayName: 'Line',
						name: 'line',
						values: [
							{ displayName: 'Description', name: 'description', type: 'string', default: '' },
							{ displayName: 'Discount %', name: 'discount_pct', type: 'number', default: 0 },
							{ displayName: 'Quantity', name: 'quantity', type: 'number', typeOptions: { numberPrecision: 3 }, default: 1 },
							{ displayName: 'Unit', name: 'unit', type: 'string', default: '', placeholder: 'h' },
							{ displayName: 'Unit Price', name: 'unit_price', type: 'number', typeOptions: { numberPrecision: 4 }, default: 0, description: 'Without VAT' },
							{
								displayName: 'VAT Rate',
								name: 'vat_rate',
								type: 'options',
								options: [
									{ name: '0 %', value: 0 },
									{ name: '10 %', value: 10 },
									{ name: '21 %', value: 21 },
									{ name: '4 %', value: 4 },
								],
								default: 21,
							},
						],
					},
				],
			},
			{
				displayName: 'Rectification Reason',
				name: 'rectificationReason',
				type: 'string',
				required: true,
				displayOptions: { show: { resource: ['invoice'], operation: ['rectify'] } },
				default: '',
			},
			{
				displayName: 'Additional Fields',
				name: 'invoiceFields',
				type: 'collection',
				placeholder: 'Add Field',
				displayOptions: { show: { resource: ['invoice'], operation: ['issue', 'rectify'] } },
				default: {},
				options: [
					{ displayName: 'Due Date', name: 'due_date', type: 'string', default: '', placeholder: 'YYYY-MM-DD' },
					{ displayName: 'Equivalence Surcharge', name: 'equivalence_surcharge', type: 'boolean', default: false, description: 'Whether the customer is in the recargo de equivalencia regime' },
					{
						displayName: 'Exemption (0 % VAT Lines)',
						name: 'exemption',
						type: 'options',
						options: [
							{ name: 'E1 · Exempt (Art. 20)', value: 'E1' },
							{ name: 'E2 · Export (Art. 21)', value: 'E2' },
							{ name: 'E3 · Exempt (Art. 22)', value: 'E3' },
							{ name: 'E4 · Exempt (Arts. 23-24)', value: 'E4' },
							{ name: 'E5 · Intra-EU Supply (Art. 25)', value: 'E5' },
							{ name: 'E6 · Exempt (Other)', value: 'E6' },
							{ name: 'N1 · Not Subject', value: 'N1' },
							{ name: 'N2 · Not Subject (Place of Supply)', value: 'N2' },
							{ name: 'S2 · Reverse Charge', value: 'S2' },
						],
						default: 'E1',
					},
					{ displayName: 'Idempotency Key', name: 'idempotencyKey', type: 'string', default: '', description: 'E.g. the order ID: for 30 days, the same key returns the same invoice instead of issuing a new one, even across executions. After 30 days the key can be used again.' },
					{
						displayName: 'Invoice Language',
						name: 'lang',
						type: 'options',
						options: [
							{ name: 'English', value: 'en' },
							{ name: 'French', value: 'fr' },
							{ name: 'German', value: 'de' },
							{ name: 'Italian', value: 'it' },
							{ name: 'Polish', value: 'pl' },
							{ name: 'Spanish', value: 'es' },
						],
						default: 'es',
					},
					{ displayName: 'Issue Date', name: 'issue_date', type: 'string', default: '', placeholder: 'YYYY-MM-DD', description: 'Today by default' },
					{ displayName: 'Notes', name: 'notes', type: 'string', default: '' },
					{ displayName: 'Operation Date', name: 'operation_date', type: 'string', default: '', placeholder: 'YYYY-MM-DD' },
					{
						displayName: 'Payment Method',
						name: 'payment_method',
						type: 'options',
						options: [
							{ name: 'Bank Transfer', value: 'transfer' },
							{ name: 'Card', value: 'card' },
							{ name: 'Cash', value: 'cash' },
							{ name: 'Direct Debit', value: 'direct_debit' },
							{ name: 'Other', value: 'other' },
						],
						default: 'transfer',
					},
					{
						displayName: 'Rectification Type',
						name: 'rectification_kind',
						type: 'options',
						options: [
							{ name: 'R1 · Legal Error or Art. 80.1/80.2/80.6', value: 'R1' },
							{ name: 'R2 · Insolvency (Art. 80.3)', value: 'R2' },
							{ name: 'R3 · Bad Debt (Art. 80.4)', value: 'R3' },
							{ name: 'R4 · Other', value: 'R4' },
							{ name: 'R5 · Of a Simplified Invoice', value: 'R5' },
						],
						default: 'R1',
					},
					{ displayName: 'Series', name: 'series', type: 'string', default: '', placeholder: 'F' },
					{
						displayName: 'Withholding (IRPF)',
						name: 'irpf_rate',
						type: 'options',
						options: [
							{ name: '0 %', value: 0 },
							{ name: '1 %', value: 1 },
							{ name: '15 %', value: 15 },
							{ name: '19 %', value: 19 },
							{ name: '2 %', value: 2 },
							{ name: '7 %', value: 7 },
						],
						default: 0,
					},
				],
			},
			{
				displayName: 'Reason',
				name: 'cancelReason',
				type: 'string',
				displayOptions: { show: { resource: ['invoice'], operation: ['cancel'] } },
				default: '',
			},
			{
				displayName: 'Status',
				name: 'invoiceStatus',
				type: 'options',
				displayOptions: { show: { resource: ['invoice'], operation: ['setStatus'] } },
				options: [
					{ name: 'Accepted (Undo Rejection)', value: 'accepted' },
					{ name: 'Paid', value: 'paid' },
					{ name: 'Rejected by the Customer', value: 'rejected' },
					{ name: 'Unpaid (Undo Payment)', value: 'unpaid' },
				],
				default: 'paid',
			},
			{
				displayName: 'Rejection Reason',
				name: 'statusReason',
				type: 'string',
				required: true,
				displayOptions: { show: { resource: ['invoice'], operation: ['setStatus'], invoiceStatus: ['rejected'] } },
				default: '',
			},
			{
				displayName: 'Payment Date',
				name: 'statusDate',
				type: 'string',
				displayOptions: { show: { resource: ['invoice'], operation: ['setStatus'], invoiceStatus: ['paid'] } },
				default: '',
				placeholder: 'YYYY-MM-DD',
				description: 'Today by default',
			},
			{
				displayName: 'Format',
				name: 'format',
				type: 'options',
				displayOptions: { show: { resource: ['invoice'], operation: ['download'] } },
				options: [
					{ name: 'CII (XML)', value: 'cii' },
					{ name: 'Factur-X (PDF with XML)', value: 'facturx' },
					{ name: 'Facturae 3.2.2 (XML)', value: 'facturae' },
					{ name: 'PDF', value: 'pdf' },
					{ name: 'UBL 2.5 (XML)', value: 'ubl' },
				],
				default: 'pdf',
			},
			{
				displayName: 'Put Output File in Field',
				name: 'outputBinaryField',
				type: 'string',
				displayOptions: { show: { resource: ['invoice'], operation: ['download'] } },
				default: 'data',
				hint: 'The name of the output binary field to put the file in',
			},
			{
				displayName: 'Filters',
				name: 'invoiceFilters',
				type: 'collection',
				placeholder: 'Add Filter',
				displayOptions: { show: { resource: ['invoice'], operation: ['getAll'] } },
				default: {},
				options: [
					{ displayName: 'From', name: 'from', type: 'string', default: '', placeholder: 'YYYY-MM-DD' },
					{ displayName: 'Paid', name: 'paid', type: 'boolean', default: false, description: 'Whether they are paid. Off: only the ones still to be paid.' },
					{ displayName: 'Search', name: 'q', type: 'string', default: '', description: 'Invoice number, customer name or tax ID' },
					{
						displayName: 'Status',
						name: 'status',
						type: 'options',
						options: [
							{ name: 'Cancelled', value: 'cancelled' },
							{ name: 'Issued', value: 'issued' },
						],
						default: 'issued',
					},
					{ displayName: 'To', name: 'to', type: 'string', default: '', placeholder: 'YYYY-MM-DD' },
				],
			},
			{
				displayName: 'Limit',
				name: 'invoiceLimit',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 500 },
				displayOptions: { show: { resource: ['invoice'], operation: ['getAll'], returnAll: [false] } },
				default: 50,
				description: 'Max number of results to return',
			},
			{
				displayName: 'Input',
				name: 'inputMode',
				type: 'options',
				displayOptions: { show: { resource: ['invoice'], operation: ['extract'] } },
				options: [
					{ name: 'Binary File(s)', value: 'binary', description: 'E.g. email attachments or files from Drive.' },
					{ name: 'Text', value: 'text', description: 'Text you already extracted from the invoice' },
				],
				default: 'binary',
			},
			{
				displayName: 'Input Binary Field(s)',
				name: 'binaryPropertyName',
				type: 'string',
				displayOptions: { show: { resource: ['invoice'], operation: ['extract'], inputMode: ['binary'] } },
				default: 'data',
				hint: 'Comma-separated names, or * to use every binary field of the item (e.g. all email attachments)',
				description: 'Name of the binary field(s) that contain the invoices',
			},
			{
				displayName: 'Text',
				name: 'text',
				type: 'string',
				typeOptions: { rows: 4 },
				displayOptions: { show: { resource: ['invoice'], operation: ['extract'], inputMode: ['text'] } },
				default: '',
				description: 'Invoice text',
			},
			{
				displayName: 'Output',
				name: 'splitOutput',
				type: 'options',
				displayOptions: { show: { resource: ['invoice'], operation: ['extract'] } },
				options: [
					{ name: 'One Item per Invoice', value: true },
					{ name: 'Single Item with All Invoices', value: false },
				],
				default: true,
			},

			// ── Analysis ──
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['analysis'] } },
				options: [
					{ name: 'Create', value: 'create', action: 'Create an analysis', description: 'Run an AI financial analysis and get a structured report' },
					{ name: 'Delete', value: 'delete', action: 'Delete an analysis', description: 'Delete a saved analysis and its action plan (the credit is not returned)' },
					{ name: 'Get', value: 'get', action: 'Get an analysis', description: 'Get a report by ID' },
					{ name: 'Get Many', value: 'getAll', action: 'Get many analyses', description: 'List your latest analyses' },
					{ name: 'Rename', value: 'rename', action: 'Rename an analysis', description: 'Change the title of a saved analysis' },
				],
				default: 'create',
			},
			{
				displayName: 'Type',
				name: 'analysisType',
				type: 'options',
				displayOptions: { show: { resource: ['analysis'], operation: ['create'] } },
				options: [
					{ name: 'Spreadsheet (Excel/CSV Rows)', value: 'excel' },
					{ name: 'Compare Two Periods', value: 'compare' },
					{ name: 'Documents Folder', value: 'folder' },
					{ name: 'Business Questionnaire', value: 'cuestionario' },
				],
				default: 'excel',
			},
			{
				displayName: 'Module',
				name: 'module',
				type: 'options',
				displayOptions: { show: { resource: ['analysis'], operation: ['create'], analysisType: ['excel'] } },
				options: [
					{ name: 'Cash', value: 'caja' },
					{ name: 'Incoming Stock (Purchases)', value: 'entradas' },
					{ name: 'Profit After Taxes and Costs', value: 'total' },
					{ name: 'Sales', value: 'ventas' },
					{ name: 'Services', value: 'servicios' },
					{ name: 'Stock', value: 'stock' },
				],
				default: 'ventas',
			},
			{
				displayName: 'Data Source',
				name: 'dataSource',
				type: 'options',
				displayOptions: { show: { resource: ['analysis'], operation: ['create'], analysisType: ['excel'] } },
				options: [
					{ name: 'All Input Items as Rows', value: 'items', description: 'E.g. the output of a Google Sheets or Excel node.' },
					{ name: 'JSON', value: 'json' },
				],
				default: 'items',
			},
			{
				displayName: 'Data (JSON)',
				name: 'data',
				type: 'json',
				displayOptions: { show: { resource: ['analysis'], operation: ['create'], analysisType: ['excel'], dataSource: ['json'] } },
				default: '{}',
				description: 'The "data" object of POST /api/v1/analyze. See https://nokfi.app/api-docs.',
			},
			{
				displayName: 'Data (JSON)',
				name: 'data',
				type: 'json',
				displayOptions: { show: { resource: ['analysis'], operation: ['create'], analysisType: ['compare', 'cuestionario', 'folder'] } },
				default: '{}',
				description: 'The "data" object of POST /api/v1/analyze. See https://nokfi.app/api-docs.',
			},
			{
				displayName: 'Title',
				name: 'title',
				type: 'string',
				displayOptions: { show: { resource: ['analysis'], operation: ['create'] } },
				default: '',
				placeholder: 'September sales',
			},
			{
				displayName: 'Analysis ID',
				name: 'analysisId',
				type: 'number',
				required: true,
				displayOptions: { show: { resource: ['analysis'], operation: ['get', 'rename', 'delete'] } },
				default: 0,
				description: 'With a test key (nk_test_…) there are no saved analyses: Get, Rename and Delete return "not found" and never touch real data',
			},
			{
				displayName: 'New Title',
				name: 'newTitle',
				type: 'string',
				required: true,
				displayOptions: { show: { resource: ['analysis'], operation: ['rename'] } },
				default: '',
				placeholder: 'September sales',
				description: 'From 1 to 120 characters',
			},
			{
				displayName: 'Return All',
				name: 'returnAll',
				type: 'boolean',
				displayOptions: { show: { resource: ['analysis'], operation: ['getAll'] } },
				default: false,
				description: 'Whether to return all results or only up to a given limit',
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 100 },
				displayOptions: { show: { resource: ['analysis'], operation: ['getAll'], returnAll: [false] } },
				default: 50,
				description: 'Max number of results to return',
			},

			// ── Tax (sin IA, no gasta cuota) ──
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['tax'] } },
				options: [
					{ name: 'Calculate VAT', value: 'vat', action: 'Calculate VAT', description: 'Spanish VAT (IVA) with or without VAT included, and the equivalence surcharge' },
					{ name: 'Calculate Withholding', value: 'withholding', action: 'Calculate IRPF withholding', description: 'IRPF withholding for an invoice and the total to collect' },
					{ name: 'Estimate Modelo 130', value: 'model130', action: 'Estimate modelo 130', description: 'Quarterly IRPF payment, from your figures or from your Nokfi ledger' },
					{ name: 'Get Fiscal Calendar', value: 'calendar', action: 'Get upcoming tax deadlines', description: 'Upcoming Spanish tax deadlines with days left' },
					{ name: 'Get Quarter Summary', value: 'quarter', action: 'Get the quarter tax summary', description: 'VAT (303) and IRPF (130) of a quarter from your Nokfi ledger' },
					{ name: 'Validate Tax ID', value: 'taxId', action: 'Validate a spanish tax ID', description: 'NIF, NIE or CIF check digit, entity type and EU VAT number' },
				],
				default: 'taxId',
			},
			{
				displayName: 'Tax ID',
				name: 'taxId',
				type: 'string',
				required: true,
				displayOptions: { show: { resource: ['tax'], operation: ['taxId'] } },
				default: '',
				placeholder: 'B12345674',
			},
			{
				displayName: 'Amount',
				name: 'amount',
				type: 'number',
				typeOptions: { numberPrecision: 2 },
				required: true,
				displayOptions: { show: { resource: ['tax'], operation: ['vat', 'withholding'] } },
				default: 0,
				description: 'For VAT: the amount (net, or gross if VAT is included). For withholding: the invoice base.',
			},
			{
				displayName: 'VAT Rate',
				name: 'vatRate',
				type: 'options',
				displayOptions: { show: { resource: ['tax'], operation: ['vat', 'withholding'] } },
				options: [
					{ name: '0 %', value: 0 },
					{ name: '10 %', value: 10 },
					{ name: '21 %', value: 21 },
					{ name: '4 %', value: 4 },
				],
				default: 21,
			},
			{
				displayName: 'Amount Includes VAT',
				name: 'includesVat',
				type: 'boolean',
				displayOptions: { show: { resource: ['tax'], operation: ['vat'] } },
				default: false,
			},
			{
				displayName: 'Equivalence Surcharge',
				name: 'equivalenceSurcharge',
				type: 'boolean',
				displayOptions: { show: { resource: ['tax'], operation: ['vat'] } },
				default: false,
				description: 'Whether to add the recargo de equivalencia (5.2 / 1.4 / 0.5 %)',
			},
			{
				displayName: 'Withholding Type',
				name: 'withholdingType',
				type: 'options',
				displayOptions: { show: { resource: ['tax'], operation: ['withholding'] } },
				options: [
					{ name: 'Agricultural (2 %)', value: 'agricultural' },
					{ name: 'Modules (1 %)', value: 'modules' },
					{ name: 'New Professional (7 %)', value: 'new_professional' },
					{ name: 'Professional (15 %)', value: 'professional' },
					{ name: 'Rental (19 %)', value: 'rental' },
				],
				default: 'professional',
			},
			{
				displayName: 'Source',
				name: 'source',
				type: 'options',
				displayOptions: { show: { resource: ['tax'], operation: ['model130'] } },
				options: [
					{ name: 'My Figures', value: 'input' },
					{ name: 'My Nokfi Ledger', value: 'ledger' },
				],
				default: 'input',
			},
			{
				displayName: 'Year',
				name: 'year',
				type: 'number',
				displayOptions: { show: { resource: ['tax'], operation: ['model130', 'quarter'] } },
				default: 2026,
			},
			{
				displayName: 'Quarter',
				name: 'quarter',
				type: 'options',
				displayOptions: { show: { resource: ['tax'], operation: ['model130', 'quarter'] } },
				options: [
					{ name: 'Q1', value: 1 },
					{ name: 'Q2', value: 2 },
					{ name: 'Q3', value: 3 },
					{ name: 'Q4', value: 4 },
				],
				default: 1,
			},
			{
				displayName: 'Figures (Year to Date)',
				name: 'figures',
				type: 'collection',
				placeholder: 'Add Figure',
				displayOptions: { show: { resource: ['tax'], operation: ['model130'], source: ['input'] } },
				default: {},
				options: [
					{ displayName: 'Expenses', name: 'expenses', type: 'number', typeOptions: { numberPrecision: 2 }, default: 0 },
					{ displayName: 'Income', name: 'income', type: 'number', typeOptions: { numberPrecision: 2 }, default: 0 },
					{ displayName: 'Previous Payments', name: 'previous_payments', type: 'number', typeOptions: { numberPrecision: 2 }, default: 0 },
					{ displayName: 'Withholdings', name: 'withholdings', type: 'number', typeOptions: { numberPrecision: 2 }, default: 0 },
				],
			},
			{
				displayName: 'Legal Form',
				name: 'legalForm',
				type: 'options',
				displayOptions: { show: { resource: ['tax'], operation: ['calendar'] } },
				options: [
					{ name: 'From My Nokfi Profile', value: '' },
					{ name: 'Autónomo (Self-Employed)', value: 'autonomo' },
					{ name: 'Sociedad (Company)', value: 'sociedad' },
				],
				default: '',
			},
			{
				displayName: 'Limit',
				name: 'calendarLimit',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 24 },
				displayOptions: { show: { resource: ['tax'], operation: ['calendar'] } },
				default: 6,
				description: 'Max number of results to return',
			},

			// ── Customer (address book) ──
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['customer'] } },
				options: [
					{ name: 'Create', value: 'create', action: 'Create a customer', description: 'Add a customer to your Nokfi address book (with a test key it is only validated, not saved)' },
					{ name: 'Get', value: 'get', action: 'Get a customer', description: 'Get a customer of your address book by ID' },
					{ name: 'Get Many', value: 'getAll', action: 'Get many customers', description: 'List or search your address book (empty with a test key)' },
					{ name: 'Update', value: 'update', action: 'Update a customer', description: 'Change the details of a customer of your address book' },
				],
				default: 'getAll',
			},
			{
				displayName: 'Search',
				name: 'customerSearch',
				type: 'string',
				displayOptions: { show: { resource: ['customer'], operation: ['getAll'] } },
				default: '',
				description: 'Name or tax ID',
			},
			{
				displayName: 'Name',
				name: 'customerName',
				type: 'string',
				required: true,
				displayOptions: { show: { resource: ['customer'], operation: ['create'] } },
				default: '',
			},
			{
				displayName: 'Additional Fields',
				name: 'customerFields',
				type: 'collection',
				placeholder: 'Add Field',
				displayOptions: { show: { resource: ['customer'], operation: ['create'] } },
				default: {},
				options: [
					{ displayName: 'Address', name: 'address', type: 'string', default: '' },
					{ displayName: 'City', name: 'city', type: 'string', default: '' },
					{ displayName: 'Country', name: 'country', type: 'string', default: 'ES', description: 'ISO 3166-1 alpha-2 code' },
					{ displayName: 'Email', name: 'email', type: 'string', placeholder: 'name@email.com', default: '' },
					{ displayName: 'Equivalence Surcharge', name: 'equivalence_surcharge', type: 'boolean', default: false, description: 'Whether the customer is in the recargo de equivalencia regime' },
					{ displayName: 'Postal Code', name: 'postal_code', type: 'string', default: '' },
					{ displayName: 'Province', name: 'province', type: 'string', default: '' },
					{ displayName: 'Tax ID', name: 'tax_id', type: 'string', default: '', placeholder: 'B12345674' },
				],
			},

			// ── Job (Run in Background) ──
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['job'] } },
				options: [{ name: 'Get', value: 'get', action: 'Get a job', description: 'Status and, when finished, the result of a background job (kept 24 h)' }],
				default: 'get',
			},
			{
				displayName: 'Job ID',
				name: 'jobId',
				type: 'string',
				required: true,
				displayOptions: { show: { resource: ['job'], operation: ['get'] } },
				default: '',
				placeholder: 'job_3f9c…',
			},

			// ── Usage ──
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['usage'] } },
				options: [{ name: 'Get', value: 'get', action: 'Get today s usage', description: 'Plan, daily quota and analyses used today' }],
				default: 'get',
			},

			// ── 0.5.0: each resource in its own file ──
			...invoiceProperties,
			...customerProperties,
			...approvalProperties,
			...businessProperties,
			...eventProperties,
			...ledgerEntryProperties,
			...quoteProperties,
			...recurringInvoiceProperties,

			// ── Common ──
			{
				displayName: 'Run in Background',
				name: 'async',
				type: 'boolean',
				displayOptions: { show: { resource: ['analysis', 'invoice'], operation: ['create', 'extract'] } },
				default: false,
				description: 'Whether to return a job right away instead of waiting. Get the result with the Nokfi Trigger (Job Completed event) or the Job › Get operation.',
			},
			{
				displayName: 'Report Language',
				name: 'lang',
				type: 'options',
				displayOptions: { show: { resource: ['analysis', 'invoice'], operation: ['create', 'extract'] } },
				options: [
					{ name: 'English', value: 'en' },
					{ name: 'French', value: 'fr' },
					{ name: 'German', value: 'de' },
					{ name: 'Italian', value: 'it' },
					{ name: 'Polish', value: 'pl' },
					{ name: 'Spanish', value: 'es' },
				],
				default: 'es',
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const resource = this.getNodeParameter('resource', 0) as string;
		const operation = this.getNodeParameter('operation', 0) as string;
		const credentials = await this.getCredentials('nokfiApi');
		const baseUrl = String(credentials.baseUrl || 'https://nokfi.app').replace(/\/+$/, '');
		const out: INodeExecutionData[] = [];
		const nokfi = new NokfiClient(this, baseUrl);
		const api = nokfi.api.bind(nokfi);
		const write = nokfi.write.bind(nokfi);
		const own: Operation | undefined = OPERATIONS[resource]?.[operation];
		const asyncQs = (i: number) => (resource !== 'tax' && resource !== 'usage' && this.getNodeParameter('async', i, false) ? '?async=true' : '');

		// Analysis › Create with all input items as rows: a single request for the whole input.
		if (resource === 'analysis' && operation === 'create' && this.getNodeParameter('analysisType', 0) === 'excel'
			&& this.getNodeParameter('dataSource', 0) === 'items') {
			const rows = items.map((i) => i.json).slice(0, 5000);
			const body: IDataObject = {
				type: 'excel',
				lang: this.getNodeParameter('lang', 0) as string,
				title: (this.getNodeParameter('title', 0) as string) || undefined,
				data: { module: this.getNodeParameter('module', 0) as string, files: [{ name: 'n8n', rows, total_rows: items.length }] },
			};
			const res = await api('POST', `/analyze${asyncQs(0)}`, body);
			return [[{ json: res, pairedItem: items.map((_, i) => ({ item: i })) }]];
		}

		for (let i = 0; i < items.length; i++) {
			try {
				if (own) {
					out.push(...(await own(nokfi, i)));
				} else if (resource === 'usage') {
					out.push({ json: await api('GET', '/usage', undefined, i), pairedItem: { item: i } });
					if (i === 0) break; // la cuota no depende del ítem
				} else if (resource === 'customer' && operation === 'getAll') {
					const q = (this.getNodeParameter('customerSearch', i, '') as string).trim();
					const limit = nokfi.limitOf(i, 'limit', true);
					let rows: IDataObject[];
					if (limit === null) {
						// The same first request as always (500 rows); then, the following pages.
						const res = await api('GET', `/customers${q ? `?q=${encodeURIComponent(q)}` : ''}`, undefined, i);
						rows = (res.customers as IDataObject[]) || [];
						if (res.next_cursor) rows.push(...(await nokfi.list('/customers', 'customers', { q }, null, 500, i, String(res.next_cursor))));
					} else {
						rows = await nokfi.list('/customers', 'customers', { q }, limit, 500, i);
					}
					for (const c of rows) out.push({ json: c, pairedItem: { item: i } });
				} else if (resource === 'customer' && operation === 'create') {
					const body: IDataObject = { ...(this.getNodeParameter('customerFields', i, {}) as IDataObject), name: this.getNodeParameter('customerName', i) };
					out.push({ json: await write('POST', '/customers', body, i), pairedItem: { item: i } });
				} else if (resource === 'job') {
					const id = (this.getNodeParameter('jobId', i) as string).trim();
					out.push({ json: await api('GET', `/jobs/${encodeURIComponent(id)}`, undefined, i), pairedItem: { item: i } });
				} else if (resource === 'tax' && operation === 'quarter') {
					const qs = `year=${this.getNodeParameter('year', i)}&quarter=${this.getNodeParameter('quarter', i)}`;
					out.push({ json: await api('GET', `/tax/quarter?${qs}`, undefined, i), pairedItem: { item: i } });
				} else if (resource === 'tax') {
					let res: IDataObject;
					if (operation === 'taxId') {
						res = await api('GET', `/tax/nif?value=${encodeURIComponent(this.getNodeParameter('taxId', i) as string)}`, undefined, i);
					} else if (operation === 'vat') {
						res = await api('POST', '/tax/vat', {
							amount: this.getNodeParameter('amount', i), rate: this.getNodeParameter('vatRate', i),
							includes_vat: this.getNodeParameter('includesVat', i), equivalence_surcharge: this.getNodeParameter('equivalenceSurcharge', i),
						}, i);
					} else if (operation === 'withholding') {
						res = await api('POST', '/tax/withholding', {
							base: this.getNodeParameter('amount', i), type: this.getNodeParameter('withholdingType', i), vat_rate: this.getNodeParameter('vatRate', i),
						}, i);
					} else if (operation === 'model130') {
						const source = this.getNodeParameter('source', i) as string;
						res = await api('POST', '/tax/model-130', {
							source, year: this.getNodeParameter('year', i), quarter: this.getNodeParameter('quarter', i),
							...(source === 'input' ? (this.getNodeParameter('figures', i, {}) as IDataObject) : {}),
						}, i);
					} else {
						const lf = this.getNodeParameter('legalForm', i) as string;
						const limit = this.getNodeParameter('calendarLimit', i) as number;
						res = await api('GET', `/tax/calendar?limit=${limit}${lf ? `&legal_form=${lf}` : ''}`, undefined, i);
						for (const d of (res.deadlines as IDataObject[]) || []) out.push({ json: d, pairedItem: { item: i } });
						continue;
					}
					out.push({ json: res, pairedItem: { item: i } });
				} else if (resource === 'analysis' && operation === 'get') {
					const id = this.getNodeParameter('analysisId', i) as number;
					out.push({ json: await api('GET', `/analyses/${encodeURIComponent(String(id))}`, undefined, i), pairedItem: { item: i } });
				} else if (resource === 'analysis' && operation === 'rename') {
					const id = this.getNodeParameter('analysisId', i) as number;
					const title = (this.getNodeParameter('newTitle', i) as string).trim();
					out.push({ json: await api('PATCH', `/analyses/${encodeURIComponent(String(id))}`, { title }, i), pairedItem: { item: i } });
				} else if (resource === 'analysis' && operation === 'delete') {
					const id = this.getNodeParameter('analysisId', i) as number;
					out.push({ json: await api('DELETE', `/analyses/${encodeURIComponent(String(id))}`, undefined, i), pairedItem: { item: i } });
				} else if (resource === 'analysis' && operation === 'getAll') {
					for (const a of await nokfi.list('/analyses', 'analyses', {}, nokfi.limitOf(i), 100, i)) out.push({ json: a, pairedItem: { item: i } });
				} else if (resource === 'analysis' && operation === 'create') {
					const raw = this.getNodeParameter('data', i);
					const data = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw;
					const body: IDataObject = {
						type: this.getNodeParameter('analysisType', i) as string,
						lang: this.getNodeParameter('lang', i) as string,
						title: (this.getNodeParameter('title', i) as string) || undefined,
						data,
					};
					if (body.type === 'excel' && data && !data.module) (data as IDataObject).module = this.getNodeParameter('module', i);
					out.push({ json: await api('POST', `/analyze${asyncQs(i)}`, body, i), pairedItem: { item: i } });
				} else if (resource === 'invoice' && (operation === 'issue' || operation === 'rectify')) {
					const fields = { ...(this.getNodeParameter('invoiceFields', i, {}) as IDataObject) };
					const idemKey = (fields.idempotencyKey as string) || undefined;
					delete fields.idempotencyKey;
					const lines = ((this.getNodeParameter('lines', i, {}) as IDataObject).line as IDataObject[]) || [];
					if (!lines.length) throw new NodeOperationError(this.getNode(), 'Add at least one line', { itemIndex: i });
					const body: IDataObject = { ...fields, lines };
					if (operation === 'issue' && this.getNodeParameter('sendToCustomer', i, false)) body.send = true;
					let path = '/invoices';
					if (operation === 'issue') {
						const mode = this.getNodeParameter('customerMode', i) as string;
						if (mode === 'id') body.customer_id = this.getNodeParameter('customerId', i);
						if (mode === 'details') body.customer = this.getNodeParameter('customer', i, {}) as IDataObject;
						delete body.rectification_kind;
					} else {
						path = `/invoices/${encodeURIComponent(String(this.getNodeParameter('invoiceId', i)))}/rectify`;
						body.rectification_reason = this.getNodeParameter('rectificationReason', i);
					}
					out.push({ json: await write('POST', path, body, i, idemKey && `n8n-${idemKey}`), pairedItem: { item: i } });
				} else if (resource === 'invoice' && operation === 'get') {
					out.push({ json: await api('GET', `/invoices/${encodeURIComponent(String(this.getNodeParameter('invoiceId', i)))}`, undefined, i), pairedItem: { item: i } });
				} else if (resource === 'invoice' && operation === 'getAll') {
					const filters = this.getNodeParameter('invoiceFilters', i, {}) as IDataObject;
					for (const inv of await nokfi.list('/invoices', 'invoices', filters, nokfi.limitOf(i, 'invoiceLimit'), 500, i)) out.push({ json: inv, pairedItem: { item: i } });
				} else if (resource === 'invoice' && operation === 'cancel') {
					const id = encodeURIComponent(String(this.getNodeParameter('invoiceId', i)));
					out.push({ json: await write('POST', `/invoices/${id}/cancel`, { reason: this.getNodeParameter('cancelReason', i, '') }, i), pairedItem: { item: i } });
				} else if (resource === 'invoice' && operation === 'setStatus') {
					const id = encodeURIComponent(String(this.getNodeParameter('invoiceId', i)));
					const status = this.getNodeParameter('invoiceStatus', i) as string;
					const body: IDataObject = { status };
					if (status === 'rejected') body.reason = this.getNodeParameter('statusReason', i);
					if (status === 'paid') { const d = this.getNodeParameter('statusDate', i, '') as string; if (d) body.date = d; }
					out.push({ json: await write('POST', `/invoices/${id}/status`, body, i), pairedItem: { item: i } });
				} else if (resource === 'invoice' && operation === 'download') {
					const id = encodeURIComponent(String(this.getNodeParameter('invoiceId', i)));
					const format = this.getNodeParameter('format', i) as string;
					const field = (this.getNodeParameter('outputBinaryField', i) as string) || 'data';
					const path = format === 'pdf' ? `/invoices/${id}/pdf` : `/invoices/${id}/xml?format=${format}`;
					const file = (await nokfi.download(path, i)).data;
					const pdf = format === 'pdf' || format === 'facturx';
					const name = `invoice_${id}${format === 'pdf' ? '' : `_${format}`}.${pdf ? 'pdf' : 'xml'}`;
					out.push({
						json: { id: Number(id), format },
						binary: { [field]: await this.helpers.prepareBinaryData(file, name, pdf ? 'application/pdf' : 'application/xml') },
						pairedItem: { item: i },
					});
				} else if (resource === 'invoice' && operation === 'extract') {
					const lang = this.getNodeParameter('lang', i) as string;
					const split = this.getNodeParameter('splitOutput', i) as boolean;
					const docs: IDataObject[] = [];
					if (this.getNodeParameter('inputMode', i) === 'text') {
						docs.push({ name: `item-${i + 1}.txt`, text: this.getNodeParameter('text', i) as string });
					} else {
						const wanted = (this.getNodeParameter('binaryPropertyName', i) as string).trim();
						const binary = items[i].binary || {};
						const names = wanted === '*' ? Object.keys(binary) : wanted.split(',').map((s) => s.trim()).filter(Boolean);
						if (!names.length) throw new NodeOperationError(this.getNode(), 'The item has no binary data', { itemIndex: i });
						for (const name of names) {
							const meta = this.helpers.assertBinaryData(i, name);
							const mime = (meta.mimeType || '').toLowerCase();
							const buffer = await this.helpers.getBinaryDataBuffer(i, name);
							const fileName = meta.fileName || name;
							if (XML_TYPES.includes(mime) || /\.(xml|xsig)$/i.test(fileName)) {
								// E-invoice (Facturae, UBL, CII): read exactly, no AI, no quota.
								docs.push({ name: fileName, mime: 'application/xml', data: buffer.toString('base64') });
							} else if (mime === 'application/pdf' || IMAGE_TYPES.includes(mime)) {
								docs.push({ name: fileName, mime, data: buffer.toString('base64') });
							} else if (mime.startsWith('text/')) {
								docs.push({ name: fileName, text: buffer.toString('utf8') });
							} else {
								docs.push({ name: fileName, mime: mime || 'application/octet-stream', data: '' });
							}
						}
					}
					const invoices: IDataObject[] = [];
					const errors: IDataObject[] = [];
					for (let k = 0; k < docs.length; k += MAX_DOCS_PER_REQUEST) {
						const batch = docs.slice(k, k + MAX_DOCS_PER_REQUEST);
						const readable = batch.filter((d) => d.text || d.data);
						for (const d of batch.filter((x) => !x.text && !x.data)) {
							errors.push({ file_name: d.name, error: 'unsupported_type', message: `Unsupported file type: ${d.mime}` });
						}
						if (!readable.length) continue;
						const res = await api('POST', `/invoices/extract${asyncQs(i)}`, { files: readable, lang }, i);
						if (res.object === 'job') { invoices.push(res); continue; }
						invoices.push(...((res.invoices as IDataObject[]) || []));
						errors.push(...((res.errors as IDataObject[]) || []));
					}
					if (split) {
						for (const inv of invoices) out.push({ json: inv, pairedItem: { item: i } });
						for (const err of errors) out.push({ json: { ...err, is_invoice: false }, pairedItem: { item: i } });
					} else {
						out.push({ json: { invoices, errors }, pairedItem: { item: i } });
					}
				}
			} catch (error) {
				if (this.continueOnFail()) {
					out.push({ json: { error: (error as Error).message, ...(own ? failureDetails(error) : {}) }, pairedItem: { item: i } });
					continue;
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}
		return [out];
	}
}
