import type { IDataObject, INodeProperties } from 'n8n-workflow';
import type { Operations } from '../client';
import { LANGUAGES, approvalFields, given, toItem } from '../client';

export const businessProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['business'] } },
		options: [
			{ name: 'Ask Supplier for an Invoice', value: 'askSupplier', action: 'Ask a supplier for an invoice', description: 'Email a supplier asking for the invoice of a bank payment that has none' },
			{ name: 'Check Before Acting', value: 'checkAction', action: 'Check before acting', description: 'Check a payment, invoice, expense or claim before doing it: changed bank account, repeated invoice, wrong totals or tax ID, low cash' },
			{ name: 'Get Briefing', value: 'getBriefing', action: 'Get the business briefing', description: 'Cash and 90-day forecast, open taxes, who owes money and what matters today' },
			{ name: 'Get Quarter Status', value: 'getQuarterStatus', action: 'Get the quarter status', description: 'What is missing to close a quarter: payments without invoice, incomplete entries and documents' },
			{ name: 'Get Spendable Money', value: 'getSpendable', action: 'Get the money free to spend', description: 'Cash minus taxes, unpaid bills, fixed costs and the safety cushion' },
		],
		default: 'getBriefing',
	},

	// ── Check Before Acting ──
	{
		displayName: 'Action to Check',
		name: 'checkType',
		type: 'options',
		displayOptions: { show: { resource: ['business'], operation: ['checkAction'] } },
		options: [
			{ name: 'Claim a Payment', value: 'claim_payment' },
			{ name: 'Issue an Invoice', value: 'issue_invoice' },
			{ name: 'Pay', value: 'pay' },
			{ name: 'Record an Expense', value: 'record_expense' },
		],
		default: 'pay',
		description: 'Nokfi only checks: it never pays or sends anything. The verdict is allow, warn or block, with its reasons.',
	},
	{
		displayName: 'Ledger Entry ID',
		name: 'checkEntryId',
		type: 'number',
		required: true,
		displayOptions: { show: { resource: ['business'], operation: ['checkAction'], checkType: ['claim_payment'] } },
		default: 0,
		description: 'The entry of the unpaid invoice',
	},
	{
		displayName: 'Amount',
		name: 'checkAmount',
		type: 'number',
		typeOptions: { numberPrecision: 2 },
		required: true,
		displayOptions: { show: { resource: ['business'], operation: ['checkAction'], checkType: ['issue_invoice', 'pay', 'record_expense'] } },
		default: 0,
		description: 'Total in euros',
	},
	{
		displayName: 'Customer or Supplier',
		name: 'checkParty',
		type: 'string',
		displayOptions: { show: { resource: ['business'], operation: ['checkAction'], checkType: ['issue_invoice', 'pay', 'record_expense'] } },
		default: '',
		description: 'Its name. The name or the tax ID is needed.',
	},
	{
		displayName: 'Additional Fields',
		name: 'checkFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['business'], operation: ['checkAction'], checkType: ['issue_invoice', 'pay', 'record_expense'] } },
		default: {},
		options: [
			{ displayName: 'Base', name: 'base', type: 'number', typeOptions: { numberPrecision: 2 }, default: 0, description: 'Amount before VAT' },
			{ displayName: 'Due Date', name: 'due_date', type: 'string', default: '', placeholder: 'YYYY-MM-DD' },
			{ displayName: 'IBAN', name: 'iban', type: 'string', default: '', description: 'Bank account of the supplier, only to pay. Nokfi says if it changed since last time; it keeps only a fingerprint and the last 4 characters.' },
			{ displayName: 'Invoice Date', name: 'invoice_date', type: 'string', default: '', placeholder: 'YYYY-MM-DD' },
			{ displayName: 'Invoice Number', name: 'invoice_number', type: 'string', default: '', description: 'To find out if the invoice is repeated or already paid' },
			{ displayName: 'Tax ID', name: 'party_nif', type: 'string', default: '', placeholder: 'B12345674' },
			{ displayName: 'VAT Amount', name: 'vat_amount', type: 'number', typeOptions: { numberPrecision: 2 }, default: 0 },
			{ displayName: 'VAT Rate', name: 'vat_rate', type: 'number', default: 21 },
			{ displayName: 'Withholding Amount', name: 'irpf_amount', type: 'number', typeOptions: { numberPrecision: 2 }, default: 0 },
		],
	},

	// ── Get Spendable Money ──
	{
		displayName: 'Days',
		name: 'spendableDays',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 90 },
		displayOptions: { show: { resource: ['business'], operation: ['getSpendable'] } },
		default: 30,
		description: 'How many days of bills to set aside',
	},

	// ── Get Quarter Status ──
	{
		displayName: 'Quarter',
		name: 'quarterId',
		type: 'string',
		displayOptions: { show: { resource: ['business'], operation: ['getQuarterStatus'] } },
		default: '',
		placeholder: '2026-Q4',
		description: 'Leave empty for the one to close now',
	},

	// ── Ask Supplier for an Invoice ──
	{
		displayName: 'Bank Movement ID',
		name: 'bankMovementId',
		type: 'number',
		required: true,
		displayOptions: { show: { resource: ['business'], operation: ['askSupplier'] } },
		default: 0,
		description: 'The bank_movement_id of missing_invoices, in Get Quarter Status',
	},
	{
		displayName: 'Additional Fields',
		name: 'askFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['business'], operation: ['askSupplier'] } },
		default: {},
		options: [
			{ displayName: 'Email', name: 'email', type: 'string', placeholder: 'name@email.com', default: '', description: 'The one Nokfi knows by default. Another one always needs the approval of the owner.' },
			{ displayName: 'Insist', name: 'insist', type: 'boolean', default: false, description: 'Whether Nokfi reminds them twice more if they do not answer' },
			{ displayName: 'Language', name: 'lang', type: 'options', options: LANGUAGES, default: 'es' },
			{ displayName: 'Supplier Name', name: 'party', type: 'string', default: '' },
		],
	},
	...approvalFields('business', ['askSupplier'], 'pending'),
];

export const businessOperations: Operations = {
	async getBriefing(nokfi, i) {
		return toItem(await nokfi.api('POST', '/agent/business_briefing', {}, i), i);
	},
	async getSpendable(nokfi, i) {
		return toItem(await nokfi.api('POST', '/agent/spendable_now', { days: nokfi.param('spendableDays', i, 30) }, i), i);
	},
	async checkAction(nokfi, i) {
		const type = nokfi.param<string>('checkType', i);
		const body: IDataObject = type === 'claim_payment'
			? { type, ledger_entry_id: nokfi.param('checkEntryId', i) }
			: given({ type, amount: nokfi.param('checkAmount', i), party_name: nokfi.param('checkParty', i, ''), ...nokfi.param<IDataObject>('checkFields', i, {}) });
		return toItem(await nokfi.api('POST', '/agent/check_action', body, i), i);
	},
	async getQuarterStatus(nokfi, i) {
		const quarter = nokfi.param<string>('quarterId', i, '').trim();
		return toItem(await nokfi.api('GET', `/quarter${quarter ? `?quarter=${encodeURIComponent(quarter)}` : ''}`, undefined, i), i);
	},
	async askSupplier(nokfi, i) {
		const body = { ...given(nokfi.param<IDataObject>('askFields', i, {})), bank_movement_id: nokfi.param('bankMovementId', i) } as IDataObject;
		return toItem(await nokfi.write('POST', '/quarter/ask-supplier', body, i), i);
	},
};
