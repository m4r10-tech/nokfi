/**
 * services/agents/documents.js — S23: subir un documento, unirlo a su apunte y bajarlo.
 *   Subir   enlace de un solo uso (15 minutos) o POST /files con la clave. Queda cifrado y sin apunte (db/uploads.js)
 *   Bajar   enlace firmado que caduca a los 10 minutos y vale para un solo documento
 * Los dos enlaces son la llave: van en la ruta, server.js los tapa en los registros y, si algo no cuadra, la
 * respuesta es siempre el mismo 404. Mueren al revocar la clave que los pidió o si la cuenta deja de estar activa.
 */
'use strict';

const crypto = require('crypto');
const DB = require('../../db/quarter');
const U = require('../../db/uploads');
const { getLicenseById } = require('../../db/database');
const S = require('../invoicing');
const Files = require('../files');
const Ctl = require('./control');
const I = require('./input');
const Ledger = require('./ledger');
const Quotes = require('./quotes');
const Sec = require('./secret');

const DOWNLOAD_MINUTES = 10;
const mb = (n) => `${n / 1024 / 1024} MB`;
const GONE = { status: 404, body: { error: 'link_not_valid', message: 'Este enlace ya no vale. Pide otro.' } };
const fileNotFound = { status: 404, body: { error: 'file_not_found', message: 'No existe ese archivo, o ya está unido a un apunte. Súbelo otra vez con request_upload.' } };
// Los mismos códigos que al subirlo en la web (routes/quarter.js).
const WHY = {
  file_too_big: [413, `El archivo pasa de ${mb(Files.MAX_BYTES)}. Envíalo más pequeño.`],
  file_type: [415, 'Solo se guardan PDF, imágenes (JPG, PNG o WebP) y facturas en XML.'],
  files_full: [409, `No queda sitio para documentos (${mb(Files.QUOTA_BYTES)} por cuenta). El dueño los quita en Finanzas › Trimestre: uno a uno en la lista de documentos, o todos con «Borrar los documentos».`],
  files_unavailable: [503, 'Ahora no se pueden guardar documentos. Prueba más tarde.']
};
const failed = (error) => (WHY[error] ? { status: WHY[error][0], body: { error, message: WHY[error][1] } } : I.bad('file', 'Falta el archivo: va entero en el cuerpo de la petición.'));

const url = (kind, token) => `${require('../../routes/oauth').issuer()}/api/v1/files/${kind}/${token}`;
/** La cuenta de un enlace si ella y la clave que lo pidió siguen valiendo, o null. */
function holder(license_id, key_id, livemode) {
  const license = getLicenseById(license_id);
  return license && require('../approvals').activeKey(license, { key_id, livemode }) ? license : null;
}

/* ── Subir ── */
const cleanName = (v) => (typeof v === 'string' ? Files.cleanName(v) : '');
/** El comando ya escrito. El nombre lo elige quien llama: si no es sencillo, no se pone en una línea de terminal. */
const curl = (name, link) => `curl -T "${/^[\p{L}\p{N}][\p{L}\p{N}._ -]*$/u.test(name) ? name : 'FILE'}" "${link}"`;

async function requestUpload(ctx) {
  const { license, apiKey, livemode, body = {} } = ctx;
  const err = I.check(body, { name: I.any }), name = cleanName(body.name);
  if (err) return err;
  if (!name) return I.bad('name', 'Falta "name": el nombre del archivo, por ejemplo factura.pdf.');
  return Ctl.guarded({ ...ctx, tool: 'request_upload', area: 'other', payload: { name }, summary: { document: name } }, () => {
    const { token, file_id, expires_at } = U.createLink({ license_id: license.id, key_id: apiKey.id, livemode, name }), upload_url = url('upload', token);
    return { status: 200, body: { file_id, upload_url, method: 'PUT', max_bytes: Files.MAX_BYTES, expires_at, how: curl(name, upload_url) } };
  });
}

/** Enlace de subida que aún vale, con su cuenta, o null. Se mira antes de recibir el archivo y otra vez al guardarlo. */
function uploadLink(token) {
  const link = U.findLink(token), license = link && holder(link.license_id, link.key_id, link.livemode);
  return license ? { ...link, license } : null;
}
/** PUT /files/upload/{token}. Si el archivo no vale, el enlace sigue sirviendo. */
function receive(token, buf) {
  const link = uploadLink(token);
  if (!link) return GONE;
  const out = Files.saveUpload(link.license.id, buf, { id: link.file_id, name: link.name, livemode: link.livemode, claim: () => U.useLink(link.token_hash) });
  return out.file ? { status: 201, body: U.view(out.file) } : out.error === 'link_used' ? GONE : failed(out.error);
}
/** POST /files?name=: lo mismo en un paso, con la clave. */
function upload(ctx, buf, rawName) {
  const name = cleanName(rawName);
  return Ctl.guarded({ ...ctx, tool: 'request_upload', area: 'other', payload: { name }, summary: { document: name } }, () => {
    const out = Files.saveUpload(ctx.license.id, buf, { name, livemode: ctx.livemode });
    return out.file ? { status: 201, body: U.view(out.file) } : failed(out.error);
  });
}

/** Lo subido, como lo lee extract_invoices, o null. */
function readUpload(license, livemode, file_id) {
  const u = U.get(license.id, livemode, file_id), data = u && Files.read(license.id, u);
  return data ? { name: u.name, mime: u.mime, data: data.toString('base64') } : null;
}

/* ── Unir a un apunte ── */
async function attach(ctx) {
  const { license, livemode, replay, body = {} } = ctx;
  // `_old`: el documento que vio el dueño que se quitaba. Solo cuenta al repetir la petición tras su sí.
  const { _old, ...rest } = body, b = I.given(replay || _old === undefined ? rest : { ...rest, _old });
  const err = I.check(b, { ledger_entry_id: I.any, file_id: I.rule('un texto', (v) => typeof v === 'string'), replace: I.bool });
  if (err) return err;
  if (!b.file_id) return I.bad('file_id', 'Falta "file_id": lo tienes al subir el archivo con request_upload.');
  const e = Ledger.entryOf(license, livemode, b.ledger_entry_id);
  if (!e) return Ledger.notFound;
  if (e.invoice_id) return { status: 409, body: { error: 'invoice_locked', invoice_id: e.invoice_id, message: 'Es el apunte de una factura emitida en Nokfi: su PDF ya lo hace Nokfi (get_document_link con invoice_id).' } };
  const done = (f) => ({ status: 200, body: { ledger_entry_id: e.id, document: { name: f.name, mime: f.mime, bytes: f.bytes }, saved: !!livemode } });
  const old = livemode ? DB.getFile(license.id, e.id) : null, u = U.get(license.id, livemode, b.file_id);
  if (!u) return livemode && holds(license, e.id, b.file_id) ? done(old) : fileNotFound; // ya está unido a este apunte: repetir la llamada no falla
  if (replay && (old?.id ?? null) !== _old) return { status: 409, body: { error: 'document_changed', message: 'El documento de este apunte ha cambiado desde que se pidió el permiso, así que no se ha tocado. Vuelve a pedirlo.' } };
  if (old && !b.replace) return { status: 409, body: { error: 'document_exists', document: { name: old.name, mime: old.mime, bytes: old.bytes }, message: 'Este apunte ya tiene un documento. Para cambiarlo, repite con replace: true (el dueño tiene que aprobarlo).' } };
  return Ctl.guarded({
    ...ctx, tool: 'attach_document', area: 'other', alwaysAsk: !!old, payload: { id: e.id, file_id: u.id, old: old?.id ?? null }, body: { ledger_entry_id: e.id, file_id: u.id, replace: !!old, _old: old?.id ?? null },
    summary: { party: e.party_name || e.party_nif, invoice_number: e.invoice_number, total: e.total, document: u.name, replaces: old?.name }
  }, () => (!livemode || Files.attach(license.id, e.id, u) ? done(u) : fileNotFound));
}

/* ── El documento de unos apuntes nuevos (add_ledger_entries, write.js) ── */
/** Por cada apunte pedido, null o { id, up }: `up` es el archivo, o null si no existe o ya está unido a otro. */
const requested = (license, livemode, entries) => entries.map(x => (x.file_id ? { id: x.file_id, up: U.get(license.id, livemode, x.file_id) } : null));
/** ¿Ese apunte ya tiene justo ese archivo? (la misma llamada, repetida) */
const holds = (license, id, file_id) => !!id && DB.getFile(license.id, id)?.disk_name === Files.diskNameOf(file_id);
/** El archivo va al primer apunte que lo nombra; los demás llevan una copia, hecha antes de tocar el libro. `save` va dentro de su transacción. */
function forEntries(license, ups) {
  const used = new Set();
  const plan = ups.map(up => { if (!up) return {}; if (used.has(up.id)) return { copy: Files.copy(license.id, up) }; used.add(up.id); return { up }; });
  return {
    save: (ids) => plan.map(({ up, copy }, i) => !!(up ? Files.attach(license.id, ids[i], up) : copy && DB.saveFile(license.id, ids[i], copy))),
    undo: () => { for (const { copy } of plan) if (copy) Files.unlink(copy.disk_name); }
  };
}

/* ── Bajar ── */
const noDocument = (e) => ({ status: 404, body: { error: 'document_not_found', message: e.invoice_id ? `Es el apunte de una factura emitida en Nokfi: su PDF se pide con invoice_id ${e.invoice_id}.` : 'Este apunte no tiene documento guardado. Se añade con attach_document.' } });

/** Documento de un apunte → { file } o el error. `file_id`: que siga siendo ese y no otro que lo sustituyó. */
function entryDocument({ license, livemode }, id, row_id) {
  const e = Ledger.entryOf(license, livemode, id);
  if (!e) return Ledger.notFound;
  const f = livemode ? DB.getFile(license.id, e.id) : null, data = f && (row_id === undefined || f.id === row_id) ? Files.read(license.id, f) : null;
  return data ? { status: 200, row_id: f.id, file: { body: data, contentType: f.mime, filename: f.name } } : noDocument(e);
}
const invoiceDocument = ({ license, livemode }, id, format) => (format === 'pdf' ? S.pdf({ license, id, livemode }) : S.einvoice({ license, id, format, livemode }));

const mac = (text) => crypto.createHmac('sha256', Sec.linksKey()).update(text).digest('base64url');
function seal(data) { const text = Buffer.from(JSON.stringify(data)).toString('base64url'); return `${text}.${mac(text)}`; }
function unseal(token) {
  const [text, sign, more] = String(token).split('.');
  const good = Buffer.from(mac(text)), got = Buffer.from(sign || '');
  if (more !== undefined || good.length !== got.length || !crypto.timingSafeEqual(good, got)) return null;
  const data = JSON.parse(Buffer.from(text, 'base64url').toString());
  return data.until > Date.now() ? data : null;
}

async function link({ license, apiKey, livemode, body = {} }) {
  const b = I.given(body), err = I.check(b, { invoice_id: I.any, ledger_entry_id: I.any, quote_id: I.any, format: I.oneOf('pdf', 'ubl', 'facturae', 'facturx', 'cii') });
  if (err) return err;
  const ofEntry = b.ledger_entry_id !== undefined, ofQuote = b.quote_id !== undefined;
  if ([ofEntry, ofQuote, b.invoice_id !== undefined].filter(Boolean).length !== 1) return I.bad('invoice_id', 'Envía "invoice_id" (una factura emitida), "quote_id" (un presupuesto) o "ledger_entry_id" (el documento de un apunte): uno de los tres.');
  if (!b.invoice_id && b.format) return I.bad('format', '"format" es para facturas emitidas: lo demás se baja como está.');
  const ctx = { license, livemode }, format = b.format || 'pdf';
  let out, what;
  if (ofEntry) { out = entryDocument(ctx, b.ledger_entry_id); what = { entry: I.idOf(b.ledger_entry_id), row: out.row_id }; }
  else if (ofQuote) { out = await Quotes.pdf(ctx, b.quote_id); what = { quote: I.idOf(b.quote_id) }; }
  else {
    const inv = S.find(license, I.idOf(b.invoice_id), livemode);
    if (!inv) return { status: 404, body: { error: 'not_found', message: 'No existe esa factura.' } };
    out = format === 'pdf' ? { file: { filename: S.pdfName(inv), contentType: 'application/pdf' } } : await S.renderFormat(license, inv, format);
    what = { invoice: inv.id, format };
  }
  if (!out.file) return out;
  const until = Date.now() + DOWNLOAD_MINUTES * 60_000;
  return { status: 200, body: { url: url('download', seal({ license: license.id, key: apiKey.id, live: !!livemode, ...what, until })), filename: out.file.filename, mime: out.file.contentType.split(';')[0], expires_at: new Date(until).toISOString() } };
}

/** GET /files/download/{token} → { file } o el 404 de siempre. Todo se vuelve a comprobar ahora. */
async function open(token) {
  const t = unseal(token), license = t && holder(t.license, t.key, t.live);
  if (!license) return GONE;
  const ctx = { license, livemode: t.live }, out = t.invoice ? await invoiceDocument(ctx, t.invoice, t.format) : t.quote ? await Quotes.pdf(ctx, t.quote) : entryDocument(ctx, t.entry, t.row);
  return out.file ? out : GONE;
}

/** Siempre se descarga con su nombre; nunca se abre en el dominio de Nokfi. */
function sendFile(res, out) {
  if (!out.file) return res.status(out.status).json(out.body);
  const { body, contentType, filename } = out.file, ascii = filename.normalize('NFD').replace(/[^\x20-\x7e]|["\\%]/g, '');
  res.set({ 'Content-Type': contentType, 'Content-Disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename).replace(/['()*]/g, c => `%${c.charCodeAt(0).toString(16)}`)}`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' });
  res.send(body);
}

/** Fallos al recibir el archivo o al leer la dirección. La dirección es la llave: no llega a ningún registro. */
function onError(err, _req, res, next) {
  const out = err instanceof URIError ? GONE : err.type === 'entity.too.large' ? failed('file_too_big') : err.status >= 400 && err.status < 500 ? failed() : null;
  return out ? res.status(out.status).json(out.body) : next(err);
}

module.exports = { requestUpload, uploadLink, receive, upload, readUpload, attach, requested, holds, forEntries, link, open, entryDocument, sendFile, onError, fileNotFound, GONE };
