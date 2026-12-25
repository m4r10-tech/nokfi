import type { IDataObject, INodeProperties } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import type { Operations } from '../client';
import { LANGUAGES, approvalFields, given, toItem, toItems } from '../client';
import { saveSupplierInvoices } from '../supplierInvoices';

const WRITES = ['attachFile', 'create', 'markPaid', 'saveSupplierInvoices', 'update'];
const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const ledgerEntryProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['ledgerEntry'] } },
		options: [
			{ name: 'Attach File', value: 'attachFile', action: 'Attach a file to a ledger entry', description: 'Save the document of an entry that is already in the books' },
			{ name: 'Create', value: 'create', action: 'Create a ledger entry', description: 'Add an expense or income to the books' },
			{ name: 'Download File', value: 'downloadFile', action: 'Download the file of a ledger entry', description: 'The document saved with an entry, as binary data' },
			{ name: 'Get', value: 'get', action: 'Get a ledger entry', description: 'One income or expense of the books' },
			{ name: 'Get Many', value: 'getAll', action: 'Get many ledger entries', description: 'Search income and expenses, or add them up' },
			{ name: 'Mark as Paid', value: 'markPaid', action: 'Mark a ledger entry as paid', description: 'Mark an income as collected or an expense as paid' },
			{ name: 'Save Supplier Invoices', value: 'saveSupplierInvoices', action: 'Save supplier invoices to the books', description: 'Read the invoices attached to an email or from Drive and save each one in the books with its document' },
			{ name: 'Update', value: 'update', action: 'Update a ledger entry', description: 'Correct an entry: only what you send changes' },
		],
		default: 'getAll',
	},
	{
		displayName: 'Ledger Entry ID',
		name: 'ledgerEntryId',
		type: 'number',
		required: true,
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['attachFile', 'downloadFile', 'get', 'markPaid', 'update'] } },
		default: 0,
	},

	// ── Save Supplier Invoices ──
	{
		displayName: 'Input Binary Field(s)',
		name: 'binaryPropertyName',
		type: 'string',
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['saveSupplierInvoices'] } },
		default: '*',
		hint: 'Comma-separated names, or * to use every binary field of the item (e.g. all email attachments)',
		description: 'Name of the binary field(s) that contain the invoices: PDF, JPG, PNG, WebP or e-invoice XML, up to 4 MB each. Every file is uploaded to Nokfi, also the ones that turn out not to be invoices, and kept encrypted for up to 15 months or until you delete it.',
	},
	{
		displayName: 'Only Save if the Totals Match',
		name: 'onlyIfTotalsMatch',
		type: 'boolean',
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['saveSupplierInvoices'] } },
		default: true,
		description: 'Whether to leave out the invoices where base + VAT - withholding is not the total. They come out with saved = false, so nothing is lost.',
	},
	{
		displayName: 'Options',
		name: 'supplierOptions',
		type: 'collection',
		placeholder: 'Add Option',
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['saveSupplierInvoices'] } },
		default: {},
		options: [
			{ displayName: 'Category', name: 'category', type: 'string', default: '', description: 'The same for all of them. By default, the one Nokfi reads in each invoice.' },
			{ displayName: 'Mark as Paid', name: 'paid', type: 'boolean', default: false, description: 'Whether to save them as already paid, on the date of the invoice' },
			{ displayName: 'Report Language', name: 'lang', type: 'options', options: LANGUAGES, default: 'es', description: 'For the texts Nokfi writes, such as the concept' },
		],
	},

	// ── Create ──
	{
		displayName: 'Type',
		name: 'entryType',
		type: 'options',
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['create'] } },
		options: [
			{ name: 'Expense', value: 'expense' },
			{ name: 'Income', value: 'income' },
		],
		default: 'expense',
	},
	{
		displayName: 'Customer or Supplier',
		name: 'entryParty',
		type: 'string',
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['create'] } },
		default: '',
		description: 'Its name. The name or the tax ID is needed.',
	},
	{
		displayName: 'Invoice Date',
		name: 'entryDate',
		type: 'string',
		required: true,
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['create'] } },
		default: '',
		placeholder: 'YYYY-MM-DD',
	},
	{
		displayName: 'Base',
		name: 'entryBase',
		type: 'number',
		typeOptions: { numberPrecision: 2 },
		required: true,
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['create'] } },
		default: 0,
		description: 'Amount before VAT',
	},
	{
		displayName: 'VAT Rate',
		name: 'entryVatRate',
		type: 'number',
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['create'] } },
		default: 21,
		description: 'In %',
	},
	{
		displayName: 'Paid',
		name: 'entryPaid',
		type: 'boolean',
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['create'] } },
		default: false,
		description: 'Whether it is already collected or paid',
	},
	{
		displayName: 'Additional Fields',
		name: 'entryFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['create'] } },
		default: {},
		options: [
			{ displayName: 'Category', name: 'category', type: 'string', default: '' },
			{ displayName: 'Concept', name: 'concept', type: 'string', default: '' },
			{ displayName: 'Due Date', name: 'due_date', type: 'string', default: '', placeholder: 'YYYY-MM-DD' },
			{ displayName: 'Invoice Number', name: 'invoice_number', type: 'string', default: '', description: 'It avoids saving the same invoice twice' },
			{ displayName: 'Payment Date', name: 'paid_at', type: 'string', default: '', placeholder: 'YYYY-MM-DD', description: 'Only if it is paid' },
			{ displayName: 'Tax ID', name: 'party_nif', type: 'string', default: '', placeholder: 'B12345674' },
			{ displayName: 'Total', name: 'total', type: 'number', typeOptions: { numberPrecision: 2 }, default: 0, description: 'If you do not add it: base + VAT - withholding' },
			{ displayName: 'VAT Amount', name: 'vat_amount', type: 'number', typeOptions: { numberPrecision: 2 }, default: 0, description: 'If you do not add it: base x VAT rate' },
			{ displayName: 'VAT Quarter', name: 'vat_period', type: 'string', default: '', placeholder: '2026-Q4', description: 'Expenses only: the quarter to deduct the VAT in, when the one of the invoice is already filed' },
			{ displayName: 'Withholding Rate', name: 'irpf_rate', type: 'number', default: 0, description: 'IRPF, in %' },
		],
	},

	// ── Update ──
	{
		displayName: 'Update Fields',
		name: 'entryUpdate',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['update'] } },
		default: {},
		description: 'Only what you add changes. Correcting an entry that this API key did not add always needs the approval of the owner.',
		options: [
			{ displayName: 'Base', name: 'base', type: 'number', typeOptions: { numberPrecision: 2 }, default: 0 },
			{ displayName: 'Category', name: 'category', type: 'string', default: '' },
			{ displayName: 'Concept', name: 'concept', type: 'string', default: '' },
			{ displayName: 'Customer or Supplier', name: 'party_name', type: 'string', default: '' },
			{ displayName: 'Due Date', name: 'due_date', type: 'string', default: '', placeholder: 'YYYY-MM-DD', description: 'Leave it empty to remove it' },
			{ displayName: 'Email', name: 'party_email', type: 'string', placeholder: 'name@email.com', default: '', description: 'Payment reminders are sent here. Changing it always needs the approval of the owner.' },
			{ displayName: 'Invoice Date', name: 'invoice_date', type: 'string', default: '', placeholder: 'YYYY-MM-DD' },
			{ displayName: 'Invoice Number', name: 'invoice_number', type: 'string', default: '' },
			{ displayName: 'Tax ID', name: 'party_nif', type: 'string', default: '', placeholder: 'B12345674' },
			{ displayName: 'Total', name: 'total', type: 'number', typeOptions: { numberPrecision: 2 }, default: 0 },
			{ displayName: 'Undo Payment', name: 'undo_payment', type: 'boolean', default: true, description: 'Whether to mark it as not paid again. To mark it as paid, use the Mark as Paid operation.' },
			{ displayName: 'VAT Amount', name: 'vat_amount', type: 'number', typeOptions: { numberPrecision: 2 }, default: 0 },
			{ displayName: 'VAT Quarter', name: 'vat_period', type: 'string', default: '', placeholder: '2026-Q4', description: 'Expenses only. Leave it empty to remove it.' },
			{ displayName: 'VAT Rate', name: 'vat_rate', type: 'number', default: 21 },
			{ displayName: 'Withholding Amount', name: 'irpf_amount', type: 'number', typeOptions: { numberPrecision: 2 }, default: 0 },
			{ displayName: 'Withholding Rate', name: 'irpf_rate', type: 'number', default: 0 },
		],
	},

	// ── Mark as Paid ──
	{
		displayName: 'Payment Date',
		name: 'entryPaidAt',
		type: 'string',
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['markPaid'] } },
		default: '',
		placeholder: 'YYYY-MM-DD',
		description: 'Today by default',
	},

	// ── Attach File ──
	{
		displayName: 'Input Binary Field',
		name: 'attachBinaryField',
		type: 'string',
		required: true,
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['attachFile'] } },
		default: 'data',
		hint: 'The name of the input binary field containing the file',
		description: 'PDF, JPG, PNG, WebP or XML, up to 4 MB. Kept encrypted for up to 15 months or until you delete it.',
	},
	{
		displayName: 'Replace the Current File',
		name: 'replaceFile',
		type: 'boolean',
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['attachFile'] } },
		default: false,
		description: 'Whether to replace the document the entry already has. It always needs the approval of the owner.',
	},

	// ── Download File ──
	{
		displayName: 'Put Output File in Field',
		name: 'outputBinaryField',
		type: 'string',
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['downloadFile'] } },
		default: 'data',
		hint: 'The name of the output binary field to put the file in',
	},

	// ── Get Many ──
	{
		displayName: 'Output',
		name: 'ledgerOutput',
		type: 'options',
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['getAll'] } },
		options: [
			{ name: 'Entries', value: 'entries', description: 'One item per entry' },
			{ name: 'Totals', value: 'totals', description: 'One item that adds up everything that matches: income and expense, with count, base, VAT and total' },
		],
		default: 'entries',
	},
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['getAll'], ledgerOutput: ['entries'] } },
		default: false,
		description: 'Whether to return all results or only up to a given limit',
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['getAll'], ledgerOutput: ['entries'], returnAll: [false] } },
		default: 50,
		description: 'Max number of results to return',
	},
	{
		displayName: 'Filters',
		name: 'ledgerFilters',
		type: 'collection',
		placeholder: 'Add Filter',
		displayOptions: { show: { resource: ['ledgerEntry'], operation: ['getAll'] } },
		default: {},
		options: [
			{ displayName: 'From', name: 'from', type: 'string', default: '', placeholder: 'YYYY-MM-DD', description: 'Invoice date' },
			{ displayName: 'Maximum Total', name: 'max_total', type: 'number', typeOptions: { minValue: 0, numberPrecision: 2 }, default: 0, description: 'Without sign' },
			{ displayName: 'Minimum Total', name: 'min_total', type: 'number', typeOptions: { minValue: 0, numberPrecision: 2 }, default: 0, description: 'Without sign' },
			{ displayName: 'Missing Document', name: 'missing_document', type: 'boolean', default: true, description: 'Whether to return only the expenses with no document saved' },
			{ displayName: 'Paid', name: 'paid', type: 'boolean', default: false, description: 'Whether they are paid. Off: only the unpaid ones.' },
			{ displayName: 'Search', name: 'q', type: 'string', default: '', description: 'Name, tax ID, number or concept' },
			{ displayName: 'To', name: 'to', type: 'string', default: '', placeholder: 'YYYY-MM-DD', description: 'Invoice date' },
			{
				displayName: 'Type',
				name: 'type',
				type: 'options',
				options: [
					{ name: 'Expense', value: 'expense' },
					{ name: 'Income', value: 'income' },
				],
				default: 'expense',
			},
		],
	},
	...approvalFields('ledgerEntry', WRITES, 'pending'),
];

/** The answer of POST /ledger, with the ID of the only entry at hand. */
function oneEntry(res: IDataObject): IDataObject {
	if (res.owner_approval || !Array.isArray(res.ledger_entry_ids)) return res;
	const twin = (res.duplicates as IDataObject[] | undefined)?.[0]?.ledger_entry_id;
	return { ledger_entry_id: (res.ledger_entry_ids as number[])[0] ?? twin ?? null, ...res };
}

export const ledgerEntryOperations: Operations = {
	saveSupplierInvoices,
	async create(nokfi, i) {
		const more = given(nokfi.param<IDataObject>('entryFields', i, {}));
		const base = nokfi.param<number>('entryBase', i);
		const vatRate = nokfi.param<number>('entryVatRate', i, 21);
		const vat = (more.vat_amount as number) ?? round((base * vatRate) / 100);
		const irpf = round((base * Number(more.irpf_rate || 0)) / 100);
		const entry = {
			...given({ party_name: nokfi.param('entryParty', i, '') }),
			...more,
			type: nokfi.param('entryType', i, 'expense'),
			invoice_date: nokfi.param('entryDate', i),
			base,
			vat_rate: vatRate,
			vat_amount: vat,
			irpf_amount: irpf,
			total: more.total ?? round(base + vat - irpf),
			paid: nokfi.param<boolean>('entryPaid', i, false),
		} as IDataObject;
		return toItem(oneEntry(await nokfi.write('POST', '/ledger', { entries: [entry] }, i)), i);
	},
	async get(nokfi, i) {
		return toItem(await nokfi.api('GET', `/ledger/${nokfi.id('ledgerEntryId', i)}`, undefined, i), i);
	},
	async getAll(nokfi, i) {
		const filters = nokfi.param<IDataObject>('ledgerFilters', i, {});
		if (nokfi.param<string>('ledgerOutput', i, 'entries') === 'totals') {
			const qs = new URLSearchParams({ limit: '1' });
			for (const [k, v] of Object.entries(given(filters))) qs.set(k, String(v));
			return toItem((await nokfi.api('GET', `/ledger?${qs.toString()}`, undefined, i)).totals as IDataObject, i);
		}
		return toItems(await nokfi.list('/ledger', 'entries', filters, nokfi.limitOf(i), 100, i), i);
	},
	async update(nokfi, i) {
		const { undo_payment: undo, ...fields } = nokfi.param<IDataObject>('entryUpdate', i, {});
		return toItem(await nokfi.write('PATCH', `/ledger/${nokfi.id('ledgerEntryId', i)}`, { ...fields, ...(undo ? { paid: false } : {}) }, i), i);
	},
	async markPaid(nokfi, i) {
		const body = given({ paid: true, paid_at: nokfi.param<string>('entryPaidAt', i, '') });
		return toItem(await nokfi.write('PATCH', `/ledger/${nokfi.id('ledgerEntryId', i)}`, body, i), i);
	},
	async attachFile(nokfi, i) {
		const id = nokfi.id('ledgerEntryId', i);
		const [file] = await nokfi.files(i, nokfi.param<string>('attachBinaryField', i, 'data'));
		if (!file) throw new NodeOperationError(nokfi.ctx.getNode(), 'The item has no binary data', { itemIndex: i });
		let fileId: string;
		try {
			fileId = await nokfi.upload(file.name, file.data);
		} catch (error) {
			throw nokfi.fail(error, i);
		}
		const body: IDataObject = { file_id: fileId, ...(nokfi.param<boolean>('replaceFile', i, false) ? { replace: true } : {}) };
		return toItem(await nokfi.write('POST', `/ledger/${id}/document`, body, i, `n8n-${nokfi.ctx.getExecutionId()}-${fileId}`), i);
	},
	async downloadFile(nokfi, i) {
		const id = nokfi.id('ledgerEntryId', i);
		return [await nokfi.fileItem(`/ledger/${id}/document`, nokfi.param('outputBinaryField', i, 'data'), { ledger_entry_id: Number(id) }, i, `document_${id}`)];
	},
};
