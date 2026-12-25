import type { IDataObject, INodeProperties } from 'n8n-workflow';
import type { Operations } from '../client';
import { approvalFields, toItem } from '../client';

/** Only what is new in 0.5.0: Create and Get Many are in Nokfi.node.ts. */
export const customerProperties: INodeProperties[] = [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		displayOptions: { show: { resource: ['customer'], operation: ['getAll'] } },
		// Before 0.5.0 it always returned all of them.
		default: true,
		description: 'Whether to return all results or only up to a given limit',
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		displayOptions: { show: { resource: ['customer'], operation: ['getAll'], returnAll: [false] } },
		default: 50,
		description: 'Max number of results to return',
	},
	{
		displayName: 'Customer ID',
		name: 'addressBookId',
		type: 'number',
		required: true,
		displayOptions: { show: { resource: ['customer'], operation: ['get', 'update'] } },
		default: 0,
		description: 'With a test key (nk_test_…) it always returns "not found"',
	},
	{
		displayName: 'Update Fields',
		name: 'customerUpdate',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['customer'], operation: ['update'] } },
		default: {},
		description: 'Only what you add changes. An empty field is deleted.',
		options: [
			{ displayName: 'Address', name: 'address', type: 'string', default: '' },
			{ displayName: 'City', name: 'city', type: 'string', default: '' },
			{ displayName: 'Country', name: 'country', type: 'string', default: 'ES', description: 'ISO 3166-1 alpha-2 code' },
			{ displayName: 'Email', name: 'email', type: 'string', placeholder: 'name@email.com', default: '', description: 'Their invoices are sent here. Setting or changing it always needs the approval of the owner.' },
			{ displayName: 'Equivalence Surcharge', name: 'equivalence_surcharge', type: 'boolean', default: false, description: 'Whether the customer is in the recargo de equivalencia regime' },
			{ displayName: 'Name', name: 'name', type: 'string', default: '', description: 'Changing it always needs the approval of the owner' },
			{ displayName: 'Postal Code', name: 'postal_code', type: 'string', default: '' },
			{ displayName: 'Province', name: 'province', type: 'string', default: '' },
			{ displayName: 'Tax ID', name: 'tax_id', type: 'string', default: '', placeholder: 'B12345674', description: 'Changing it always needs the approval of the owner' },
		],
	},
	...approvalFields('customer', ['create'], 'stop'),
	...approvalFields('customer', ['update'], 'pending'),
];

export const customerOperations: Operations = {
	async get(nokfi, i) {
		return toItem(await nokfi.api('GET', `/customers/${nokfi.id('addressBookId', i)}`, undefined, i), i);
	},
	async update(nokfi, i) {
		return toItem(await nokfi.write('PATCH', `/customers/${nokfi.id('addressBookId', i)}`, nokfi.param<IDataObject>('customerUpdate', i, {}), i), i);
	},
};
