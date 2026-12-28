/**
 * services/einvoice.js — sesión 11 (tanda 1): lectura EXACTA de facturas
 * electrónicas en la API, el MCP y n8n, sin IA y sin gastar cuota.
 *
 * El lector es el mismo que usa el navegador (shared/einvoice.mjs); aquí se le
 * da el DOMParser de @xmldom/xmldom, que no resuelve entidades externas (sin
 * XXE). Formatos: Facturae 3.2.x (.xml/.xsig), UBL 2.x, CII y Factur-X /
 * ZUGFeRD embebido en PDF.
 *
 * S24: lo que llega de fuera no se lee aquí en el proceso de la app, sino en
 * otro con tope de tiempo y de memoria (services/documentReader.js).
 */

'use strict';

const { DOMParser } = require('@xmldom/xmldom');

let sharedPromise = null;
const loadShared = () => (sharedPromise ||= import('../../shared/einvoice.mjs'));

let pdfjsPromise = null;
const loadPdfjs = () => (pdfjsPromise ||= import('pdfjs-dist/legacy/build/pdf.mjs'));

/** Un XML mal formado no debe colar datos a medias: cualquier aviso o error
 * de xmldom aborta (una etiqueta mal cerrada es solo un "warning" para él). */
function strictParser() {
  const fail = (msg) => { throw new Error(`xml: ${msg}`); };
  return new DOMParser({ errorHandler: { warning: fail, error: fail, fatalError: fail } });
}

/** Una factura sin número ni importes no se ha leído de verdad. */
const useful = (list) => (list?.length && list.every(i => i.invoice_number || i.total) ? list : null);

function decode(base64) {
  return Buffer.from(base64, 'base64').toString('utf8');
}

/** Texto XML → facturas, o null si no es un formato soportado. */
async function parseXml(xml, fileName) {
  const S = await loadShared();
  return S.parseEInvoiceXml(xml, fileName, strictParser());
}

/** PDF (base64) con XML embebido → facturas, o null si no lleva factura estructurada. */
async function parsePdf(base64, fileName) {
  const [S, pdfjs] = await Promise.all([loadShared(), loadPdfjs()]);
  const data = new Uint8Array(Buffer.from(base64, 'base64'));
  const doc = await pdfjs.getDocument({ data, isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise;
  try {
    const xml = S.pickEmbeddedXml(await doc.getAttachments());
    return xml ? S.parseEInvoiceXml(Buffer.from(xml).toString('utf8'), fileName, strictParser()) : null;
  } finally {
    await doc.destroy();
  }
}

const XML_MIMES = ['application/xml', 'text/xml'];
const XML_NAME = /\.(xml|xsig)$/i;
const MAX_INVOICES = 500; // por archivo

/** ¿Hay que abrirlo para saber qué es? Un PDF o un XML. Lo demás (una foto, un texto normal) va tal cual a la IA. */
async function mustOpen(f, name, mime) {
  if (typeof f?.text === 'string' && f.text.trim()) return (await loadShared()).looksLikeXml(f.text);
  return typeof f?.data === 'string' && !!f.data && (mime === 'application/pdf' || XML_MIMES.includes(mime) || XML_NAME.test(name));
}

/**
 * Intenta leer un documento de la API como factura electrónica.
 * Devuelve { invoices } si lo es, { error } si es XML pero no se entiende,
 * o null para seguir por el camino de la IA.
 */
async function readStructured(f, name, mime) {
  if (!(await mustOpen(f, name, mime))) return null;
  if (typeof f.text === 'string' && f.text.trim()) {
    const invoices = useful(await parseXml(f.text, name));
    return invoices ? { invoices } : { error: 'unsupported_xml' };
  }
  if (mime === 'application/pdf') {
    const invoices = useful(await parsePdf(f.data, name).catch(() => null));
    return invoices ? { invoices } : null;
  }
  const invoices = useful(await parseXml(decode(f.data), name));
  return invoices ? { invoices } : { error: 'unsupported_xml' };
}

module.exports = { readStructured, mustOpen, parseXml, parsePdf, XML_MIMES, MAX_INVOICES };
