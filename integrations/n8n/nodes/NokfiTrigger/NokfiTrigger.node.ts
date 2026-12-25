import { createHmac, timingSafeEqual } from 'crypto';
import type {
	IDataObject,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeApiError } from 'n8n-workflow';
import { EVENTS } from '../events';

const TOLERANCE_S = 300;

/** Nokfi-Signature: t=<unix>,v1=<hex HMAC-SHA256(secret, "<t>.<raw body>")> */
function validSignature(secret: string, header: string, rawBody: string): boolean {
	const parts: Record<string, string> = {};
	for (const p of header.split(',')) {
		const [k, v] = p.split('=');
		if (k && v) parts[k.trim()] = v.trim();
	}
	const t = Number(parts.t);
	if (!t || !parts.v1 || Math.abs(Date.now() / 1000 - t) > TOLERANCE_S) return false;
	const expected = Buffer.from(createHmac('sha256', secret).update(`${t}.${rawBody}`).digest('hex'));
	const got = Buffer.from(parts.v1);
	return expected.length === got.length && timingSafeEqual(expected, got);
}

export class NokfiTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Nokfi Trigger',
		name: 'nokfiTrigger',
		icon: { light: 'file:nokfi.svg', dark: 'file:nokfi.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Starts the workflow when something happens in Nokfi: a customer accepts a quote, an invoice is issued, sent, paid or overdue, the books or a customer change, an approval is decided, cash runs low, a Spanish tax deadline is near or a job finishes',
		defaults: { name: 'Nokfi Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'nokfiApi', required: true }],
		webhooks: [{ name: 'default', httpMethod: 'POST', responseMode: 'onReceived', path: 'webhook' }],
		properties: [
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				options: EVENTS,
				default: ['analysis.completed'],
			},
			{
				displayName: 'Only Live Events',
				name: 'onlyLive',
				type: 'boolean',
				default: true,
				description: 'Whether to ignore test events (livemode false). A webhook created with a test key (nk_test_) only receives test events, so turn this off while you build with a test key.',
			},
			{
				displayName: 'Only Changes Made By',
				name: 'madeBy',
				type: 'multiOptions',
				options: [
					{ name: 'API Key or AI', value: 'agent', description: 'This node, the API or an AI connected to Nokfi' },
					{ name: 'Automation', value: 'automation', description: 'An automation of Nokfi' },
					{ name: 'Customer', value: 'customer', description: 'Your customer, with the link of a quote' },
					{ name: 'Owner', value: 'owner', description: 'You, in the web app' },
				],
				default: [],
				description: 'Leave empty for all of them. If this workflow changes something in Nokfi, leave API Key or AI out: otherwise it would start itself again and again. Events that do not say who did it (e.g. Fiscal: Deadline Near or Invoice: Paid) always pass.',
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				if (!data.webhookId) return false;
				let endpoint: IDataObject;
				try {
					endpoint = await nokfiApi.call(this, 'GET', `/webhooks/${data.webhookId}`);
				} catch (error) {
					// Only a 404 means it is gone. Any other error (429, network…) keeps the saved
					// webhook: creating a new one would leave the old one orphaned in Nokfi.
					if (httpStatus(error) !== 404) {
						this.logger.warn(`Nokfi: could not check webhook ${data.webhookId}, keeping it: ${(error as Error).message}`);
						return true;
					}
					delete data.webhookId;
					delete data.secret;
					return false;
				}
				// Disabled after too many failed deliveries, or the events changed: reactivate and update it.
				const events = this.getNodeParameter('events') as string[];
				const current = (endpoint.events as string[]) || [];
				const sameEvents = current.length === events.length && events.every((e) => current.includes(e));
				if (endpoint.enabled === false || !sameEvents || endpoint.url !== this.getNodeWebhookUrl('default')) {
					await nokfiApi.call(this, 'PATCH', `/webhooks/${data.webhookId}`, { enabled: true, events, url: this.getNodeWebhookUrl('default') });
				}
				return true;
			},
			async create(this: IHookFunctions): Promise<boolean> {
				const url = this.getNodeWebhookUrl('default');
				const events = this.getNodeParameter('events') as string[];
				const res = await nokfiApi.call(this, 'POST', '/webhooks', {
					url,
					events,
					description: `n8n · ${this.getWorkflow().name || 'workflow'}`.slice(0, 120),
				});
				const data = this.getWorkflowStaticData('node');
				data.webhookId = res.id;
				data.secret = res.secret;
				return true;
			},
			async delete(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				if (data.webhookId) {
					try {
						await nokfiApi.call(this, 'DELETE', `/webhooks/${data.webhookId}`);
					} catch (error) {
						// Already gone (404): nothing left to delete.
						if (httpStatus(error) === 404) {
							delete data.webhookId;
							delete data.secret;
							return true;
						}
						this.logger.warn(`Nokfi: could not delete webhook ${data.webhookId}: ${(error as Error).message}`);
						return false;
					}
				}
				delete data.webhookId;
				delete data.secret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const req = this.getRequestObject();
		const secret = String(this.getWorkflowStaticData('node').secret || '');
		const raw = (req as unknown as { rawBody?: Buffer }).rawBody;
		const rawBody = raw ? raw.toString('utf8') : JSON.stringify(req.body);
		const header = String(req.headers['nokfi-signature'] || '');
		if (!secret || !validSignature(secret, header, rawBody)) {
			const res = this.getResponseObject();
			res.status(401).json({ error: 'invalid_signature' });
			return { noWebhookResponse: true };
		}
		const event = req.body as IDataObject;
		const events = this.getNodeParameter('events') as string[];
		const onlyLive = this.getNodeParameter('onlyLive') as boolean;
		// "ping" (Enviar prueba) y eventos no elegidos: se aceptan (200) pero no arrancan el flujo.
		if (!events.includes(String(event.type)) || (onlyLive && event.livemode === false)) return {};
		const madeBy = this.getNodeParameter('madeBy', []) as string[];
		const source = (event.data as IDataObject | undefined)?.source;
		if (madeBy.length && source && !madeBy.includes(String(source))) return {};
		return { workflowData: [this.helpers.returnJsonArray(event)] };
	}
}

/** HTTP status of a failed request (NodeApiError or the raw request error), or 0 if unknown. */
function httpStatus(error: unknown): number {
	const e = error as { httpCode?: string; cause?: { httpCode?: string; statusCode?: number; response?: { status?: number } }; statusCode?: number; response?: { status?: number } };
	return Number(e?.httpCode || e?.statusCode || e?.response?.status || e?.cause?.httpCode || e?.cause?.statusCode || e?.cause?.response?.status || 0);
}

async function nokfiApi(this: IHookFunctions, method: IHttpRequestMethods, path: string, body?: IDataObject): Promise<IDataObject> {
	const credentials = await this.getCredentials('nokfiApi');
	const baseUrl = String(credentials.baseUrl || 'https://nokfi.app').replace(/\/+$/, '');
	const options: IHttpRequestOptions = { method, url: `${baseUrl}/api/v1${path}`, json: true };
	if (body) options.body = body;
	try {
		return (await this.helpers.httpRequestWithAuthentication.call(this, 'nokfiApi', options)) as IDataObject;
	} catch (error) {
		throw new NodeApiError(this.getNode(), error as never);
	}
}
