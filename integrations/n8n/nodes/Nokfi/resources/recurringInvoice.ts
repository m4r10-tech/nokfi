import type { IDataObject, INodeProperties } from 'n8n-workflow';
import type { Operations } from '../client';
import { approvalFields, given, listFields, toItem, toItems } from '../client';

const EVERY = [
	{ name: '12 Months', value: 12 },
	{ name: '2 Months', value: 2 },
	{ name: '3 Months', value: 3 },
	{ name: '6 Months', value: 6 },
	{ name: 'Month', value: 1 },
];
const ISSUE_ALONE = 'Whether Nokfi issues each one without asking. Off: it asks the owner every time.';
const CONCEPTS = 'One concept per line of the invoice, one per row. {month} becomes the month of each invoice.';

export const recurringInvoiceProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['recurringInvoice'] } },
		options: [
			{ name: 'Create', value: 'create', action: 'Create a recurring invoice', description: 'Repeat an issued invoice every few months. The owner always approves it.' },
			{ name: 'Get Many', value: 'getAll', action: 'Get many recurring invoices', description: 'Invoices that repeat, with their next date' },
			{ name: 'Update', value: 'update', action: 'Update a recurring invoice', description: 'Change, stop or resume an invoice that repeats. The owner always approves it.' },
		],
		default: 'getAll',
	},
	{
		displayName: 'Recurring Invoice ID',
		name: 'recurringId',
		type: 'number',
		required: true,
		displayOptions: { show: { resource: ['recurringInvoice'], operation: ['update'] } },
		default: 0,
	},
	{
		displayName: 'Invoice ID',
		name: 'recurringInvoiceId',
		type: 'number',
		required: true,
		displayOptions: { show: { resource: ['recurringInvoice'], operation: ['create'] } },
		default: 0,
		description: 'The issued invoice to repeat',
	},
	{
		displayName: 'Every',
		name: 'recurringEvery',
		type: 'options',
		displayOptions: { show: { resource: ['recurringInvoice'], operation: ['create'] } },
		options: EVERY,
		default: 1,
	},
	{
		displayName: 'Next Date',
		name: 'recurringNext',
		type: 'string',
		required: true,
		displayOptions: { show: { resource: ['recurringInvoice'], operation: ['create'] } },
		default: '',
		placeholder: 'YYYY-MM-DD',
		description: 'Tomorrow or later',
	},
	{
		displayName: 'Additional Fields',
		name: 'recurringFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['recurringInvoice'], operation: ['create'] } },
		default: {},
		options: [
			{ displayName: 'Concepts', name: 'descriptions', type: 'string', typeOptions: { rows: 3 }, default: '', description: CONCEPTS },
			{ displayName: 'End Date', name: 'end_date', type: 'string', default: '', placeholder: 'YYYY-MM-DD' },
			{ displayName: 'Issue Without Asking', name: 'auto', type: 'boolean', default: false, description: ISSUE_ALONE },
			{ displayName: 'Send to the Customer', name: 'send', type: 'boolean', default: false, description: 'Whether to email each invoice to the customer. If you do not add this field, it is sent.' },
		],
	},
	{
		displayName: 'Update Fields',
		name: 'recurringUpdate',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['recurringInvoice'], operation: ['update'] } },
		default: {},
		options: [
			{ displayName: 'Active', name: 'active', type: 'boolean', default: false, description: 'Whether it goes on. Off stops it; on resumes it.' },
			{ displayName: 'Concepts', name: 'descriptions', type: 'string', typeOptions: { rows: 3 }, default: '', description: CONCEPTS },
			{ displayName: 'End Date', name: 'end_date', type: 'string', default: '', placeholder: 'YYYY-MM-DD', description: 'Leave it empty to remove the end date' },
			{ displayName: 'Every', name: 'every_months', type: 'options', options: EVERY, default: 1 },
			{ displayName: 'Issue Without Asking', name: 'auto', type: 'boolean', default: false, description: ISSUE_ALONE },
			{ displayName: 'Next Date', name: 'next_date', type: 'string', default: '', placeholder: 'YYYY-MM-DD' },
			{ displayName: 'Send to the Customer', name: 'send', type: 'boolean', default: false, description: 'Whether to email each invoice to the customer' },
		],
	},
	...listFields('recurringInvoice', ['getAll']),
	...approvalFields('recurringInvoice', ['create', 'update'], 'pending'),
];

/** The concepts come one per row. */
function withConcepts(fields: IDataObject): IDataObject {
	const { descriptions, ...rest } = fields;
	const rows = String(descriptions || '').split('\n').map((s) => s.trim()).filter(Boolean);
	return { ...rest, ...(rows.length ? { descriptions: rows } : {}) };
}

export const recurringInvoiceOperations: Operations = {
	async getAll(nokfi, i) {
		return toItems(await nokfi.list('/recurring', 'recurring', {}, nokfi.limitOf(i), 100, i), i);
	},
	async create(nokfi, i) {
		const body = {
			...given(withConcepts(nokfi.param<IDataObject>('recurringFields', i, {}))),
			invoice_id: nokfi.param('recurringInvoiceId', i),
			every_months: nokfi.param('recurringEvery', i),
			next_date: nokfi.param('recurringNext', i),
		} as IDataObject;
		return toItem(await nokfi.write('POST', '/recurring', body, i), i);
	},
	async update(nokfi, i) {
		return toItem(await nokfi.write('PATCH', `/recurring/${nokfi.id('recurringId', i)}`, withConcepts(nokfi.param<IDataObject>('recurringUpdate', i, {})), i), i);
	},
};
