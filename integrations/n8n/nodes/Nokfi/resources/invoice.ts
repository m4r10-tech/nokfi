import type { IDataObject, INodeProperties } from 'n8n-workflow';
import type { Operations } from '../client';
import { approvalFields, given, listFields, toItem, toItems } from '../client';

/** Only what is new in 0.5.0: the rest is in Nokfi.node.ts. */
export const invoiceProperties: INodeProperties[] = [
	// ── Issue ──
	{
		displayName: 'Send to the Customer',
		name: 'sendToCustomer',
		type: 'boolean',
		displayOptions: { show: { resource: ['invoice'], operation: ['issue'] } },
		default: false,
		description: 'Whether to email the invoice (PDF) to the customer too. It goes to the email saved in your address book or, if there is none, to the one in Customer Details. With no email nothing is issued. If the email fails, the invoice is already issued: the item has sent = false and send_error; do not issue it again.',
	},

	// ── Send ──
	{
		displayName: 'Invoice ID',
		name: 'invoiceId',
		type: 'number',
		required: true,
		displayOptions: { show: { resource: ['invoice'], operation: ['send'] } },
		default: 0,
	},
	{
		displayName: 'Additional Fields',
		name: 'sendFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['invoice'], operation: ['send'] } },
		default: {},
		options: [
			{
				displayName: 'Attach E-Invoice',
				name: 'format',
				type: 'options',
				options: [
					{ name: 'Factur-X (PDF with XML)', value: 'facturx' },
					{ name: 'Facturae 3.2.2 (XML)', value: 'facturae' },
					{ name: 'UBL 2.5 (XML)', value: 'ubl' },
				],
				default: 'ubl',
			},
			{ displayName: 'Message', name: 'message', type: 'string', typeOptions: { rows: 3 }, default: '', description: 'Up to 1000 characters. A message of your own always needs the approval of the owner.' },
			{ displayName: 'Resend', name: 'resend', type: 'boolean', default: false, description: 'Whether to send it again to the same address within 24 hours' },
			{ displayName: 'To', name: 'to', type: 'string', placeholder: 'name@email.com', default: '', description: 'The email saved for the customer by default. Another address always needs the approval of the owner.' },
		],
	},

	// ── Send Payment Reminder ──
	{
		displayName: 'Find By',
		name: 'reminderBy',
		type: 'options',
		displayOptions: { show: { resource: ['invoice'], operation: ['sendReminder'] } },
		options: [
			{ name: 'Invoice ID', value: 'invoice', description: 'An invoice issued in Nokfi' },
			{ name: 'Ledger Entry ID', value: 'entry', description: 'The ledger_entry_id of Get Receivables' },
		],
		default: 'entry',
	},
	{
		displayName: 'Ledger Entry ID',
		name: 'reminderEntryId',
		type: 'number',
		required: true,
		displayOptions: { show: { resource: ['invoice'], operation: ['sendReminder'], reminderBy: ['entry'] } },
		default: 0,
	},
	{
		displayName: 'Invoice ID',
		name: 'reminderInvoiceId',
		type: 'number',
		required: true,
		displayOptions: { show: { resource: ['invoice'], operation: ['sendReminder'], reminderBy: ['invoice'] } },
		default: 0,
	},

	// ── Get Receivables ──
	...listFields('invoice', ['getReceivables']),
	{
		displayName: 'Filters',
		name: 'receivableFilters',
		type: 'collection',
		placeholder: 'Add Filter',
		displayOptions: { show: { resource: ['invoice'], operation: ['getReceivables'] } },
		default: {},
		options: [
			{ displayName: 'Can Be Reminded Now', name: 'can_remind', type: 'boolean', default: false, description: 'Whether a reminder can be sent now. Off: only those that cannot, with the reason in why_not.' },
			{ displayName: 'Overdue', name: 'overdue', type: 'boolean', default: false, description: 'Whether they are overdue. Off: only those that are not due yet.' },
			{ displayName: 'Search', name: 'q', type: 'string', default: '', description: 'Customer, tax ID or invoice number' },
		],
	},

	// ── Get Many ──
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		displayOptions: { show: { resource: ['invoice'], operation: ['getAll'] } },
		default: false,
		description: 'Whether to return all results or only up to a given limit',
	},

	...approvalFields('invoice', ['cancel', 'issue', 'rectify', 'setStatus'], 'stop'),
	...approvalFields('invoice', ['send', 'sendReminder'], 'pending'),
];

export const invoiceOperations: Operations = {
	async send(nokfi, i) {
		return toItem(await nokfi.write('POST', `/invoices/${nokfi.id('invoiceId', i)}/send`, given(nokfi.param<IDataObject>('sendFields', i, {})), i), i);
	},
	async getReceivables(nokfi, i) {
		return toItems(await nokfi.list('/receivables', 'receivables', nokfi.param<IDataObject>('receivableFilters', i, {}), nokfi.limitOf(i), 100, i), i);
	},
	async sendReminder(nokfi, i) {
		const res = nokfi.param<string>('reminderBy', i, 'entry') === 'invoice'
			? await nokfi.write('POST', '/agent/send_reminder', { invoice_id: nokfi.param('reminderInvoiceId', i) as number }, i)
			: await nokfi.write('POST', `/receivables/${nokfi.id('reminderEntryId', i)}/remind`, {}, i);
		return toItem(res, i);
	},
};
