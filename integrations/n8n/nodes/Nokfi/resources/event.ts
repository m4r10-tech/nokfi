import type { IDataObject, INodeProperties } from 'n8n-workflow';
import { EVENTS } from '../../events';
import type { Operations } from '../client';
import { toItems } from '../client';

const PAGE = 500;

export const eventProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['event'] } },
		options: [{ name: 'Get Many', value: 'getAll', action: 'Get many events', description: 'What happened in the account, oldest first. For n8n instances that cannot receive webhooks: run it on a schedule.' }],
		default: 'getAll',
	},
	{
		displayName: 'Events',
		name: 'eventTypes',
		type: 'multiOptions',
		displayOptions: { show: { resource: ['event'], operation: ['getAll'] } },
		options: EVENTS,
		default: [],
		description: 'Leave empty for all of them',
	},
	{
		displayName: 'Only New Since the Last Execution',
		name: 'onlyNew',
		type: 'boolean',
		displayOptions: { show: { resource: ['event'], operation: ['getAll'] } },
		default: false,
		description: 'Whether to go on from where the last execution of this workflow ended. n8n only remembers it while the workflow is active: executions started by hand do not move it.',
	},
	{
		displayName: 'Since',
		name: 'since',
		type: 'string',
		displayOptions: { show: { resource: ['event'], operation: ['getAll'] } },
		default: '',
		placeholder: '2026-12-24',
		description: 'A date, or a date and time with its zone (2026-12-24T09:00:00Z). The last 24 hours by default; Nokfi keeps 30 days. With "Only New Since the Last Execution" it only counts the first time.',
	},
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		displayOptions: { show: { resource: ['event'], operation: ['getAll'] } },
		default: false,
		description: 'Whether to return all results or only up to a given limit',
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		displayOptions: { show: { resource: ['event'], operation: ['getAll'], returnAll: [false] } },
		default: 50,
		description: 'Max number of results to return',
	},
];

export const eventOperations: Operations = {
	async getAll(nokfi, i) {
		const types = nokfi.param<string[]>('eventTypes', i, []);
		const since = nokfi.param<string>('since', i, '').trim();
		const limit = nokfi.limitOf(i);
		const memory = nokfi.param<boolean>('onlyNew', i, false) ? nokfi.ctx.getWorkflowStaticData('node') : null;
		const events: IDataObject[] = [];
		let cursor = memory ? String(memory.eventsCursor || '') : '';
		let more = true;
		while (more && (limit === null || events.length < limit)) {
			const qs = new URLSearchParams({ limit: String(limit === null ? PAGE : Math.min(PAGE, limit - events.length)) });
			if (types.length) qs.set('types', types.join(','));
			if (cursor) qs.set('cursor', cursor);
			else if (since) qs.set('since', since);
			const res = await nokfi.api('GET', `/events?${qs.toString()}`, undefined, i);
			events.push(...((res.events as IDataObject[]) || []));
			cursor = String(res.cursor || '');
			more = res.has_more === true;
		}
		// The cursor points right after the last event returned: with a limit, the rest comes next time.
		if (memory && cursor) memory.eventsCursor = cursor;
		return toItems(events, i);
	},
};
