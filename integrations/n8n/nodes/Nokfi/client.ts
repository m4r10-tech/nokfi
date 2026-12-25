import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	INodeExecutionData,
	INodeProperties,
} from 'n8n-workflow';
import { NodeOperationError, sleep } from 'n8n-workflow';

/** One operation: from one input item to its output items. */
export type Operation = (nokfi: NokfiClient, i: number) => Promise<INodeExecutionData[]>;
export type Operations = Record<string, Operation | undefined>;

interface Answer {
	status: number;
	headers: IDataObject;
	body: unknown;
}

interface Outgoing {
	method: IHttpRequestMethods;
	path: string;
	body?: IDataObject | Buffer;
	headers?: IDataObject;
	/** The answer is a file, not JSON. */
	file?: boolean;
}

const MAX_RETRY_AFTER_S = 60;
const APPROVAL_CALL_S = 45;
const APPROVAL_PAUSE_MS = 5000;
const MAX_WAIT_MIN = 60;

const isObject = (v: unknown): v is IDataObject => typeof v === 'object' && v !== null && !Array.isArray(v);

/** What Nokfi answered when something went wrong. The node shows it as a NodeOperationError. */
export class NokfiFailure extends Error {
	readonly status: number;
	readonly body: IDataObject;

	constructor(status: number, body: IDataObject, message?: string) {
		super(message || (typeof body.message === 'string' && body.message) || `Nokfi answered with status ${status}${body.error ? ` (${String(body.error)})` : ''}`);
		this.status = status;
		this.body = body;
	}

	get code(): string {
		return typeof this.body.error === 'string' ? this.body.error : '';
	}

	get field(): string {
		return typeof this.body.field === 'string' ? this.body.field : '';
	}
}

/** Error code and field, for the item that Continue On Fail puts out. */
export function failureDetails(error: unknown): IDataObject {
	const cause = (error as { cause?: unknown }).cause;
	const failure = error instanceof NokfiFailure ? error : cause instanceof NokfiFailure ? cause : null;
	if (!failure) return {};
	return { ...(failure.code ? { error_code: failure.code } : {}), ...(failure.field ? { field: failure.field } : {}) };
}

export class NokfiClient {
	readonly ctx: IExecuteFunctions;
	private readonly baseUrl: string;
	private sent = 0;

	constructor(ctx: IExecuteFunctions, baseUrl: string) {
		this.ctx = ctx;
		this.baseUrl = baseUrl;
	}

	param<T>(name: string, i: number, fallback?: unknown): T {
		return this.ctx.getNodeParameter(name, i, fallback as IDataObject) as T;
	}

	/** An ID as part of a path. */
	id(name: string, i: number): string {
		return encodeURIComponent(String(this.param(name, i)).trim());
	}

	private cancelled(): boolean {
		return this.ctx.getExecutionCancelSignal?.()?.aborted === true;
	}

	/** Waits, but gives up within a second when the execution is stopped. */
	private async pause(ms: number): Promise<void> {
		const end = Date.now() + ms;
		while (Date.now() < end) {
			if (this.cancelled()) throw new NokfiFailure(0, {}, 'The execution was cancelled');
			await sleep(Math.min(1000, end - Date.now()));
		}
	}

	private async send(out: Outgoing): Promise<Answer> {
		const options: IHttpRequestOptions = {
			method: out.method,
			url: `${this.baseUrl}/api/v1${out.path}`,
			json: !out.file && !Buffer.isBuffer(out.body),
			returnFullResponse: true,
			ignoreHttpStatusErrors: true,
		};
		if (out.body) options.body = out.body;
		if (out.headers) options.headers = out.headers;
		if (out.file) options.encoding = 'arraybuffer';
		const res = (await this.ctx.helpers.httpRequestWithAuthentication.call(this.ctx, 'nokfiApi', options)) as {
			statusCode: number;
			headers?: IDataObject;
			body: unknown;
		};
		return { status: res.statusCode, headers: res.headers || {}, body: res.body };
	}

	/** One request. A 429 that says when to come back (up to 60 s) is repeated once. */
	private async request(out: Outgoing): Promise<Answer> {
		let res = await this.send(out);
		const after = Number(res.headers['retry-after']);
		if (res.status === 429 && after > 0 && after <= MAX_RETRY_AFTER_S) {
			await this.pause(after * 1000);
			res = await this.send(out);
		}
		if (res.status < 400) return res;
		let body: unknown = res.body;
		if (out.file || typeof body === 'string') {
			try {
				body = JSON.parse(Buffer.from(body as ArrayBuffer).toString('utf8'));
			} catch {
				body = {};
			}
		}
		throw new NokfiFailure(res.status, isObject(body) ? body : {});
	}

	/** As the error n8n shows: Nokfi's message, its code and the field, if there is one. */
	fail(error: unknown, itemIndex: number): NodeOperationError {
		if (!(error instanceof NokfiFailure)) return new NodeOperationError(this.ctx.getNode(), error as Error, { itemIndex });
		const description = [error.code && `Nokfi error code: ${error.code}`, error.field && `Field: ${error.field}`].filter(Boolean).join('. ');
		const shown = new NodeOperationError(this.ctx.getNode(), error.message, { itemIndex, description: description || undefined });
		shown.cause = error;
		return shown;
	}

	/** Like `api`, but it throws a NokfiFailure, for whoever needs to look at the answer. */
	async raw(method: IHttpRequestMethods, path: string, body?: IDataObject, itemIndex = 0, idemKey?: string): Promise<IDataObject> {
		// Safe retries: n8n can repeat the request (Retry On Fail) without paying or issuing twice.
		const headers = method === 'POST'
			? { 'Idempotency-Key': idemKey || `n8n-${this.ctx.getExecutionId()}-${this.ctx.getNode().id}-${itemIndex}-${path}-${this.sent++}` }
			: undefined;
		return (await this.request({ method, path, body, headers })).body as IDataObject;
	}

	async api(method: IHttpRequestMethods, path: string, body?: IDataObject, itemIndex = 0, idemKey?: string): Promise<IDataObject> {
		try {
			return await this.raw(method, path, body, itemIndex, idemKey);
		} catch (error) {
			throw this.fail(error, itemIndex);
		}
	}

	/** Uploads a file and returns its file_id. */
	async upload(name: string, data: Buffer): Promise<string> {
		const res = await this.request({ method: 'POST', path: `/files?name=${encodeURIComponent(name)}`, body: data, headers: { 'Content-Type': 'application/octet-stream' } });
		const body = typeof res.body === 'string' ? (JSON.parse(res.body) as IDataObject) : (res.body as IDataObject);
		return String(body.file_id);
	}

	async download(path: string, itemIndex: number): Promise<{ data: Buffer; name: string; mime: string }> {
		try {
			const res = await this.request({ method: 'GET', path, file: true });
			const name = /filename="([^"]+)"/.exec(String(res.headers['content-disposition'] || ''))?.[1] || '';
			return { data: Buffer.from(res.body as ArrayBuffer), name, mime: String(res.headers['content-type'] || '').split(';')[0] };
		} catch (error) {
			throw this.fail(error, itemIndex);
		}
	}

	/** A list, page by page, up to `limit` rows (null: all of them). */
	async list(path: string, key: string, filters: IDataObject, limit: number | null, pageSize: number, i: number, from = ''): Promise<IDataObject[]> {
		const rows: IDataObject[] = [];
		let cursor = from;
		do {
			const qs = new URLSearchParams({ limit: String(limit === null ? pageSize : Math.min(pageSize, limit - rows.length)) });
			for (const [k, v] of Object.entries(filters)) if (v !== '' && v !== undefined && v !== null) qs.set(k, String(v));
			if (cursor) qs.set('cursor', cursor);
			const res = await this.api('GET', `${path}?${qs.toString()}`, undefined, i);
			rows.push(...((res[key] as IDataObject[]) || []));
			const next = (res.next_cursor as string) || '';
			cursor = next === cursor ? '' : next;
		} while (cursor && (limit === null || rows.length < limit));
		return limit === null ? rows : rows.slice(0, limit);
	}

	/** Limit, or null when Return All is on. */
	limitOf(i: number, name = 'limit', all = false): number | null {
		return this.param<boolean>('returnAll', i, all) ? null : this.param<number>(name, i, 50);
	}

	/**
	 * What the owner decided about an approval, waiting up to `minutes` for it. Each call waits 45 s at most, and
	 * Nokfi keeps few waits per key: when there is no room it answers at once, so there is always a pause in between.
	 */
	async approval(id: number, minutes: number, itemIndex: number): Promise<IDataObject> {
		const end = Date.now() + Math.min(Math.max(minutes, 0), MAX_WAIT_MIN) * 60_000;
		for (;;) {
			const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
			const asked = Date.now();
			let now: IDataObject | null = null;
			if (this.cancelled()) throw new NokfiFailure(0, {}, 'The execution was cancelled');
			try {
				now = await this.raw('POST', '/agent/get_approval', { approval_id: id, wait_seconds: Math.min(APPROVAL_CALL_S, left) }, itemIndex);
			} catch (error) {
				// A cut in the connection while waiting does not lose the approval: ask again.
				const status = error instanceof NokfiFailure ? error.status : 0;
				if (this.cancelled() || left <= 0 || (status > 0 && status < 500 && status !== 429)) throw this.fail(error, itemIndex);
			}
			if (now && (left <= 0 || !['pending', 'approved'].includes(String(now.status)))) return now;
			await this.pause(Math.max(0, Math.min(APPROVAL_PAUSE_MS - (Date.now() - asked), end - Date.now())));
		}
	}

	/** A request that writes: if the owner has to approve it, does what "If the Owner Must Approve" says. */
	async write(method: IHttpRequestMethods, path: string, body: IDataObject | undefined, i: number, idemKey?: string): Promise<IDataObject> {
		try {
			return await this.raw(method, path, body, i, idemKey);
		} catch (error) {
			if (!(error instanceof NokfiFailure) || error.code !== 'owner_approval_required') throw this.fail(error, i);
			const mode = this.param<string>('onApproval', i, 'stop');
			const ask = error.body;
			const link = ask.approve_url ? `: ${String(ask.approve_url)}` : ' in Nokfi';
			if (mode === 'stop') {
				throw this.fail(new NokfiFailure(error.status, ask, `The owner has to approve this first${link}. Nokfi does it as soon as they say yes.`), i);
			}
			const pending: IDataObject = {
				owner_approval: 'pending',
				approval_id: ask.approval_id,
				approve_url: ask.approve_url,
				expires_at: ask.expires_at,
				message: 'Waiting for the owner. Nokfi does it by itself as soon as they approve it: do not send it again.',
			};
			if (mode !== 'wait') return pending;
			const answer = await this.approval(Number(ask.approval_id), this.param<number>('approvalWait', i, 10), i);
			const result = isObject(answer.result) ? answer.result : null;
			if (answer.status === 'done') return result || { approval_id: ask.approval_id, status: 'done' };
			if (answer.status === 'pending' || answer.status === 'approved') return pending;
			const why: IDataObject = {
				rejected: 'The owner rejected this action. Nothing was done.',
				expired: 'The approval expired before the owner decided. Nothing was done.',
				failed: `The owner approved it, but it could not be done: ${String(result?.message || result?.error || 'unknown reason')}`,
			};
			throw this.fail(new NokfiFailure(403, { ...result, error: result?.error || `owner_${String(answer.status)}` }, String(why[String(answer.status)] || `Approval ${String(answer.status)}`)), i);
		}
	}

	/** The files of an item: names separated by commas, or * for all of them. */
	async files(i: number, wanted: string): Promise<Array<{ name: string; data: Buffer }>> {
		const binary = this.ctx.getInputData()[i].binary || {};
		const names = wanted.trim() === '*' ? Object.keys(binary) : wanted.split(',').map((s) => s.trim()).filter(Boolean);
		const out: Array<{ name: string; data: Buffer }> = [];
		for (const name of names) {
			const meta = this.ctx.helpers.assertBinaryData(i, name);
			out.push({ name: meta.fileName || name, data: await this.ctx.helpers.getBinaryDataBuffer(i, name) });
		}
		return out;
	}

	async fileItem(path: string, field: string, json: IDataObject, i: number, fallbackName: string): Promise<INodeExecutionData> {
		const file = await this.download(path, i);
		const binary = await this.ctx.helpers.prepareBinaryData(file.data, file.name || fallbackName, file.mime || undefined);
		return { json: { ...json, file_name: file.name || fallbackName }, binary: { [field || 'data']: binary }, pairedItem: { item: i } };
	}
}

export const toItems = (rows: IDataObject[], i: number): INodeExecutionData[] => rows.map((json) => ({ json, pairedItem: { item: i } }));
export const toItem = (json: IDataObject, i: number): INodeExecutionData[] => toItems([json], i);

/** Drops what was left empty. */
export const given = (fields: IDataObject): IDataObject =>
	Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== '' && v !== undefined && v !== null)) as IDataObject;

/** "If the Owner Must Approve" for the operations of a resource that write. */
export function approvalFields(resource: string, operation: string[], byDefault: 'pending' | 'stop'): INodeProperties[] {
	return [
		{
			displayName: 'If the Owner Must Approve',
			name: 'onApproval',
			type: 'options',
			displayOptions: { show: { resource: [resource], operation } },
			options: [
				{ name: 'Return It as Pending', value: 'pending', description: 'Outputs an item with owner_approval "pending" and the link to approve it, and the workflow goes on' },
				{ name: 'Stop With an Error', value: 'stop', description: 'The error has the link to approve it' },
				{ name: 'Wait for the Answer', value: 'wait', description: 'Waits for the owner and outputs the result, as if no approval had been needed' },
			],
			default: byDefault,
			description: 'Some actions need the approval of the owner of the Nokfi account, who gets an email. When they approve it, Nokfi does it by itself: do not repeat it.',
		},
		{
			displayName: 'Wait Up To (Minutes)',
			name: 'approvalWait',
			type: 'number',
			typeOptions: { minValue: 1, maxValue: 60 },
			displayOptions: { show: { resource: [resource], operation, onApproval: ['wait'] } },
			default: 10,
			description: 'After this time the item comes out as pending. The owner can still approve it later.',
		},
	];
}

/** "Return All" and "Limit" for the lists of a resource. */
export function listFields(resource: string, operation: string[], maxValue?: number): INodeProperties[] {
	return [
		{
			displayName: 'Return All',
			name: 'returnAll',
			type: 'boolean',
			displayOptions: { show: { resource: [resource], operation } },
			default: false,
			description: 'Whether to return all results or only up to a given limit',
		},
		{
			displayName: 'Limit',
			name: 'limit',
			type: 'number',
			typeOptions: { minValue: 1, ...(maxValue ? { maxValue } : {}) },
			displayOptions: { show: { resource: [resource], operation, returnAll: [false] } },
			default: 50,
			description: 'Max number of results to return',
		},
	];
}

export const LANGUAGES = [
	{ name: 'English', value: 'en' },
	{ name: 'French', value: 'fr' },
	{ name: 'German', value: 'de' },
	{ name: 'Italian', value: 'it' },
	{ name: 'Polish', value: 'pl' },
	{ name: 'Spanish', value: 'es' },
];
