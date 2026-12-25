import type { IDataObject, INodeProperties } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import type { Operations } from '../client';
import { LANGUAGES, approvalFields, given, listFields, toItem, toItems } from '../client';

export const quoteProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['quote'] } },
		options: [
			{ name: 'Convert to Invoice', value: 'convertToInvoice', action: 'Convert a quote to an invoice', description: 'Issue the invoice of a quote, only once, minus the deposit already invoiced' },
			{ name: 'Create', value: 'create', action: 'Create a quote', description: 'Create a draft quote. Nothing is sent to the customer.' },
			{ name: 'Download', value: 'download', action: 'Download a quote', description: 'The PDF of a quote as binary data' },
			{ name: 'Get', value: 'get', action: 'Get a quote', description: 'A quote with its lines and what the customer did online: viewed, accepted, paid the deposit' },
			{ name: 'Get Many', value: 'getAll', action: 'Get many quotes', description: 'List or search quotes, newest first' },
			{ name: 'Send', value: 'send', action: 'Send a quote', description: 'Email a quote (PDF) to the customer, with a link to accept it if you want' },
			{ name: 'Set Status', value: 'setStatus', action: 'Set the status of a quote', description: 'Open, accepted or rejected, when the customer answers outside Nokfi' },
		],
		default: 'getAll',
	},
	{
		displayName: 'Quote ID',
		name: 'quoteId',
		type: 'number',
		required: true,
		displayOptions: { show: { resource: ['quote'], operation: ['convertToInvoice', 'download', 'get', 'send', 'setStatus'] } },
		default: 0,
	},

	// ── Create ──
	{
		displayName: 'Customer',
		name: 'customerMode',
		type: 'options',
		displayOptions: { show: { resource: ['quote'], operation: ['create'] } },
		options: [
			{ name: 'Customer Details', value: 'details', description: 'Saved to your Nokfi address book' },
			{ name: 'Customer ID', value: 'id', description: 'A customer from your Nokfi address book' },
		],
		default: 'details',
	},
	{
		displayName: 'Customer ID',
		name: 'customerId',
		type: 'number',
		required: true,
		displayOptions: { show: { resource: ['quote'], operation: ['create'], customerMode: ['id'] } },
		default: 0,
	},
	{
		displayName: 'Customer Details',
		name: 'customer',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['quote'], operation: ['create'], customerMode: ['details'] } },
		default: {},
		description: 'The name is needed',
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
		displayOptions: { show: { resource: ['quote'], operation: ['create'] } },
		default: {},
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
		displayName: 'Additional Fields',
		name: 'quoteFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['quote'], operation: ['create'] } },
		default: {},
		options: [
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
			{ displayName: 'Issue Date', name: 'issue_date', type: 'string', default: '', placeholder: 'YYYY-MM-DD', description: 'Today by default' },
			{ displayName: 'Notes', name: 'notes', type: 'string', default: '', description: 'Printed on the quote' },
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
			{ displayName: 'Quote Language', name: 'lang', type: 'options', options: LANGUAGES, default: 'es' },
			{ displayName: 'Valid Until', name: 'valid_until', type: 'string', default: '', placeholder: 'YYYY-MM-DD', description: '30 days by default' },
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

	// ── Send ──
	{
		displayName: 'Let the Customer Accept Online',
		name: 'acceptOnline',
		type: 'boolean',
		displayOptions: { show: { resource: ['quote'], operation: ['send'] } },
		default: false,
		description: 'Whether to add a link where the customer can accept the quote. The Nokfi Trigger tells you when they do (Quote: Accepted). It needs the approval of the owner if the customer is not a Spanish company.',
	},
	{
		displayName: 'Deposit %',
		name: 'depositPct',
		type: 'number',
		typeOptions: { minValue: 0, maxValue: 100 },
		displayOptions: { show: { resource: ['quote'], operation: ['send'], acceptOnline: [true] } },
		default: 0,
		description: 'Part of the total to pay when accepting. 0 for no deposit.',
	},
	{
		displayName: 'Days to Pay the Deposit',
		name: 'depositDays',
		type: 'number',
		typeOptions: { minValue: 0, maxValue: 60 },
		displayOptions: { show: { resource: ['quote'], operation: ['send'], acceptOnline: [true] } },
		default: 7,
		description: 'Only if there is a deposit',
	},
	{
		displayName: 'Additional Fields',
		name: 'quoteSendFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['quote'], operation: ['send'] } },
		default: {},
		options: [
			{ displayName: 'Message', name: 'message', type: 'string', typeOptions: { rows: 3 }, default: '', description: 'Up to 1000 characters. A message of your own always needs the approval of the owner.' },
			{ displayName: 'Resend', name: 'resend', type: 'boolean', default: false, description: 'Whether to send it again to the same address within 24 hours' },
			{ displayName: 'To', name: 'to', type: 'string', placeholder: 'name@email.com', default: '', description: 'The email saved for the customer by default. Another address always needs the approval of the owner.' },
		],
	},

	// ── Set Status ──
	{
		displayName: 'Status',
		name: 'quoteStatus',
		type: 'options',
		displayOptions: { show: { resource: ['quote'], operation: ['setStatus'] } },
		options: [
			{ name: 'Accepted', value: 'accepted', description: 'It always needs the approval of the owner' },
			{ name: 'Open', value: 'open' },
			{ name: 'Rejected', value: 'rejected' },
		],
		default: 'accepted',
	},

	// ── Convert to Invoice ──
	{
		displayName: 'Additional Fields',
		name: 'convertFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['quote'], operation: ['convertToInvoice'] } },
		default: {},
		options: [
			{ displayName: 'Deposit Paid On', name: 'deposit_paid_on', type: 'string', default: '', placeholder: 'YYYY-MM-DD', description: 'The day the deposit arrived. It issues only the invoice of the deposit, already paid.' },
			{ displayName: 'Due Date', name: 'due_date', type: 'string', default: '', placeholder: 'YYYY-MM-DD' },
			{ displayName: 'Send to the Customer', name: 'send', type: 'boolean', default: false, description: 'Whether to email the invoice to the customer too. If the email fails, the invoice is already issued (sent = false).' },
		],
	},

	// ── Download ──
	{
		displayName: 'Put Output File in Field',
		name: 'outputBinaryField',
		type: 'string',
		displayOptions: { show: { resource: ['quote'], operation: ['download'] } },
		default: 'data',
		hint: 'The name of the output binary field to put the file in',
	},

	// ── Get Many ──
	...listFields('quote', ['getAll']),
	{
		displayName: 'Filters',
		name: 'quoteFilters',
		type: 'collection',
		placeholder: 'Add Filter',
		displayOptions: { show: { resource: ['quote'], operation: ['getAll'] } },
		default: {},
		options: [
			{ displayName: 'From', name: 'from', type: 'string', default: '', placeholder: 'YYYY-MM-DD', description: 'Issue date' },
			{ displayName: 'Search', name: 'q', type: 'string', default: '', description: 'Number, customer name or tax ID' },
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				options: [
					{ name: 'Accepted', value: 'accepted' },
					{ name: 'Invoiced', value: 'invoiced' },
					{ name: 'Open', value: 'open' },
					{ name: 'Rejected', value: 'rejected' },
				],
				default: 'open',
			},
			{ displayName: 'To', name: 'to', type: 'string', default: '', placeholder: 'YYYY-MM-DD', description: 'Issue date' },
		],
	},
	...approvalFields('quote', ['convertToInvoice', 'create', 'send', 'setStatus'], 'pending'),
];

export const quoteOperations: Operations = {
	async create(nokfi, i) {
		const lines = (nokfi.param<IDataObject>('lines', i, {}).line as IDataObject[]) || [];
		if (!lines.length) throw new NodeOperationError(nokfi.ctx.getNode(), 'Add at least one line', { itemIndex: i });
		const body: IDataObject = { ...given(nokfi.param<IDataObject>('quoteFields', i, {})), lines };
		if (nokfi.param<string>('customerMode', i, 'details') === 'id') body.customer_id = nokfi.param('customerId', i);
		else body.customer = given(nokfi.param<IDataObject>('customer', i, {}));
		return toItem(await nokfi.write('POST', '/quotes', body, i), i);
	},
	async get(nokfi, i) {
		return toItem(await nokfi.api('GET', `/quotes/${nokfi.id('quoteId', i)}`, undefined, i), i);
	},
	async getAll(nokfi, i) {
		return toItems(await nokfi.list('/quotes', 'quotes', nokfi.param<IDataObject>('quoteFilters', i, {}), nokfi.limitOf(i), 100, i), i);
	},
	async send(nokfi, i) {
		const body = given(nokfi.param<IDataObject>('quoteSendFields', i, {}));
		if (nokfi.param<boolean>('acceptOnline', i, false)) {
			body.accept_online = true;
			const pct = nokfi.param<number>('depositPct', i, 0);
			if (pct > 0) body.deposit = { pct, days: nokfi.param<number>('depositDays', i, 7) };
		}
		return toItem(await nokfi.write('POST', `/quotes/${nokfi.id('quoteId', i)}/send`, body, i), i);
	},
	async setStatus(nokfi, i) {
		return toItem(await nokfi.write('POST', `/quotes/${nokfi.id('quoteId', i)}/status`, { status: nokfi.param<string>('quoteStatus', i) }, i), i);
	},
	async convertToInvoice(nokfi, i) {
		return toItem(await nokfi.write('POST', `/quotes/${nokfi.id('quoteId', i)}/invoice`, given(nokfi.param<IDataObject>('convertFields', i, {})), i), i);
	},
	async download(nokfi, i) {
		const id = nokfi.id('quoteId', i);
		return [await nokfi.fileItem(`/quotes/${id}/pdf`, nokfi.param('outputBinaryField', i, 'data'), { quote_id: Number(id) }, i, `quote_${id}.pdf`)];
	},
};
