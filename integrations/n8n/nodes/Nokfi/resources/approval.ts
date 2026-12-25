import type { INodeProperties } from 'n8n-workflow';
import type { Operations } from '../client';
import { toItem } from '../client';

export const approvalProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['approval'] } },
		options: [{ name: 'Get', value: 'get', action: 'Get an approval', description: 'What the owner decided about an action that needed their approval, and its result' }],
		default: 'get',
	},
	{
		displayName: 'Approval ID',
		name: 'approvalId',
		type: 'number',
		required: true,
		displayOptions: { show: { resource: ['approval'], operation: ['get'] } },
		default: 0,
		description: 'The approval_id of the item that came out as pending. It has to be the same API key that asked for it.',
	},
	{
		displayName: 'Wait Up To (Minutes)',
		name: 'waitMinutes',
		type: 'number',
		typeOptions: { minValue: 0, maxValue: 60 },
		displayOptions: { show: { resource: ['approval'], operation: ['get'] } },
		default: 0,
		description: 'How long to wait for the owner to decide. With 0 it answers at once. Status can be pending, approved, done (see result), failed (see result), rejected or expired.',
	},
];

export const approvalOperations: Operations = {
	async get(nokfi, i) {
		return toItem(await nokfi.approval(Number(nokfi.param('approvalId', i)), nokfi.param<number>('waitMinutes', i, 0), i), i);
	},
};
