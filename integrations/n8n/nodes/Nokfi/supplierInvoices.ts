import type { IDataObject, INodeExecutionData } from 'n8n-workflow';
import type { NokfiClient } from './client';
import { NokfiFailure, given, toItems } from './client';

const DOCS_PER_READ = 5;
const ENTRIES_PER_REQUEST = 20; // The most POST /ledger takes: up to 20 invoices per email, one approval.
/** The file is no good: that one is left out and the others go on. */
const BAD_FILE = [400, 413, 415];

const isDate = (v: unknown): v is string => {
	const d = new Date(`${String(v)}T00:00:00Z`);
	return /^\d{4}-\d{2}-\d{2}$/.test(String(v)) && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};
const notSaved = (reason: string, message: string, of: IDataObject = {}): IDataObject => ({
	saved: false,
	reason,
	message,
	ledger_entry_id: null,
	file_name: of.file_name || '',
	party_name: of.issuer_name || '',
	invoice_number: of.invoice_number || '',
	invoice_date: of.invoice_date || '',
	total: of.total ?? null,
	warnings: of.warnings || [],
});

/** Why an invoice that was read is not saved, or null if it can be. */
function problem(inv: IDataObject, onlyIfTotalsMatch: boolean): [string, string] | null {
	const checks = (inv.checks || {}) as IDataObject;
	if (inv.is_invoice === false) return ['not_an_invoice', 'This document is not an invoice.'];
	if (!Number(inv.total) && !Number(inv.base)) return ['amounts_missing', 'The amounts could not be read.'];
	if (onlyIfTotalsMatch && checks.totals_ok !== true) return ['totals_mismatch', 'Base + VAT - withholding is not the total. Check it and save it by hand.'];
	if (!isDate(inv.invoice_date)) return ['date_missing', 'The date of the invoice could not be read.'];
	if (!inv.issuer_name && !inv.issuer_nif) return ['supplier_missing', 'The supplier could not be read.'];
	return null;
}

function toEntry(inv: IDataObject, options: IDataObject): IDataObject {
	return {
		...given({
			party_name: inv.issuer_name,
			party_nif: inv.issuer_nif,
			invoice_number: inv.invoice_number,
			due_date: isDate(inv.due_date) ? inv.due_date : '',
			concept: inv.concept,
			category: options.category || inv.category,
			file_id: inv.file_id,
		}),
		type: 'expense',
		invoice_date: inv.invoice_date,
		base: Number(inv.base) || 0,
		vat_rate: Number(inv.vat_rate) || 0,
		vat_amount: Number(inv.vat_amount) || 0,
		irpf_rate: Number(inv.irpf_rate) || 0,
		irpf_amount: Number(inv.irpf_amount) || 0,
		total: Number(inv.total) || 0,
		paid: options.paid === true,
	};
}

/** Ledger Entry > Save Supplier Invoices: upload, read and save every file of the item. One item out per invoice. */
export async function saveSupplierInvoices(nokfi: NokfiClient, i: number): Promise<INodeExecutionData[]> {
	const options = nokfi.param<IDataObject>('supplierOptions', i, {});
	const onlyIfTotalsMatch = nokfi.param<boolean>('onlyIfTotalsMatch', i, true);
	const files = await nokfi.files(i, nokfi.param<string>('binaryPropertyName', i, '*'));
	if (!files.length) return toItems([notSaved('no_files', 'The item has no files.')], i);

	// 1. Upload.
	const rows: IDataObject[] = [];
	const uploaded: Array<{ file_id: string; name: string }> = [];
	for (const file of files) {
		try {
			uploaded.push({ file_id: await nokfi.upload(file.name, file.data), name: file.name });
		} catch (error) {
			if (!(error instanceof NokfiFailure) || !BAD_FILE.includes(error.status)) throw nokfi.fail(error, i);
			rows.push(notSaved(error.code || 'unreadable_file', error.message, { file_name: file.name }));
		}
	}

	// 2. Read, 5 at a time. The file_id changes on every try, so it goes in the key: same key, same body.
	const read: IDataObject[] = [];
	for (let k = 0; k < uploaded.length; k += DOCS_PER_READ) {
		const batch = uploaded.slice(k, k + DOCS_PER_READ);
		let res: IDataObject;
		try {
			res = await nokfi.raw('POST', '/invoices/extract', { files: batch, lang: options.lang || 'es' }, i, `n8n-${nokfi.ctx.getExecutionId()}-read-${batch[0].file_id}`);
		} catch (error) {
			const errors = error instanceof NokfiFailure && error.code === 'no_readable_files' ? error.body.errors : null;
			if (Array.isArray(errors)) res = { invoices: [], errors };
			// No credits left halfway: what was read is saved, and the rest says why it was not.
			else if (read.length && error instanceof NokfiFailure) res = { invoices: [], errors: batch.map((f) => ({ file_name: f.name, error: error.code || 'not_read', message: error.message })) };
			else throw nokfi.fail(error, i);
		}
		read.push(...((res.invoices as IDataObject[]) || []));
		for (const e of (res.errors as IDataObject[]) || []) rows.push(notSaved(String(e.error || 'unreadable_file'), String(e.message || 'The file could not be read.'), e));
	}
	const good: IDataObject[] = [];
	for (const inv of read) {
		const why = problem(inv, onlyIfTotalsMatch);
		if (why) rows.push(notSaved(why[0], why[1], inv));
		else good.push(inv);
	}

	// 3. Save them, all in one request: the owner is asked once.
	const used = new Set<unknown>();
	let done = 0;
	for (let k = 0; k < good.length; k += ENTRIES_PER_REQUEST) {
		const batch = good.slice(k, k + ENTRIES_PER_REQUEST);
		// A file joined to an entry in an earlier request is no longer there to be joined to another.
		const entries = batch.map((inv) => toEntry(used.has(inv.file_id) ? { ...inv, file_id: '' } : inv, options));
		let res: IDataObject;
		try {
			res = await nokfi.write('POST', '/ledger', { entries }, i, `n8n-${nokfi.ctx.getExecutionId()}-save-${String(batch[0].file_id)}-${k}`);
		} catch (error) {
			if (!done) throw nokfi.fail(error, i);
			const cause = (error as { cause?: unknown }).cause;
			rows.push(...batch.map((inv) => notSaved((cause instanceof NokfiFailure && cause.code) || 'not_saved', (error as Error).message, inv)));
			continue;
		}
		done++;
		for (const inv of batch) used.add(inv.file_id);
		if (res.owner_approval) {
			const { message, ...approval } = res;
			rows.push(...batch.map((inv) => ({ ...notSaved('owner_approval_pending', String(message), inv), ...approval })));
			continue;
		}
		const repeated = new Map(((res.duplicates as IDataObject[]) || []).map((d) => [d.index, d.ledger_entry_id]));
		const late = new Map(((res.late_vat as IDataObject[]) || []).map((d) => [d.index, d.suggested_vat_period]));
		const ids = [...((res.ledger_entry_ids as number[]) || [])];
		batch.forEach((inv, index) => {
			if (repeated.has(index)) {
				rows.push({ ...notSaved('duplicate', 'This invoice was already in the books.', inv), ledger_entry_id: repeated.get(index) ?? null });
				return;
			}
			const warnings = [...((inv.warnings as IDataObject[]) || [])];
			if (late.has(index)) warnings.push({ code: 'late_vat', message: `The VAT return of that quarter is already due. You can deduct it in ${String(late.get(index))} (VAT Quarter).` });
			// With a test key nothing is saved: it says so instead of making up an ID.
			const saved = res.saved !== false;
			rows.push({ ...notSaved(saved ? '' : 'test_mode', saved ? '' : 'Test key: everything was checked, nothing was saved.', inv), saved, ledger_entry_id: ids.shift() ?? null, warnings });
		});
	}
	return toItems(rows, i);
}
