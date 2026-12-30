/**
 * S24, bloque 5: leer los Excel que sube la gente. Uso: node test/s24-datos.test.mjs   (sin navegador)
 *   un Excel hecho a mala idea no toca los objetos de la página (CVE-2023-30533, en xlsx hasta la 0.19.2)
 *   un texto enorme no cuelga la lectura (CVE-2024-22363, hasta la 0.20.1)
 *   las fechas no cambian de día en ninguna zona horaria, y el «.xls» que es una página web se lee con sus comas y sus fechas
 */
import { build } from 'esbuild';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(path.join(root, 'package.json'));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 's24-datos-')), out = path.join(dir, 'lector.cjs');
await build({
  stdin: { contents: "export { readTabular } from './src/middleware/fileReaders.js'; export { readBankFile } from './src/middleware/bankFile.js'; export { exportOdt } from './src/middleware/exports/office.js'; export * as XLSX from 'xlsx'; export { default as JSZip } from 'jszip';", resolveDir: root, loader: 'js' },
  bundle: true, format: 'cjs', platform: 'node', external: ['pdfjs-dist'], outfile: out, logLevel: 'error', define: { 'import.meta.env': '{}' }
});
const { readTabular, readBankFile, exportOdt, XLSX, JSZip } = require(out);
fs.rmSync(dir, { recursive: true });

let bad = 0;
const check = (name, ok, extra = '') => { if (!ok) bad++; console.log(ok ? '✅' : '❌', name, ok ? '' : extra); };
const file = (data, name) => new File([data], name);
const book = (aoa, bookType) => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Hoja'); return XLSX.write(wb, { bookType, type: 'array' }); };
const rows = [['Fecha', 'Concepto', 'Importe', 'Saldo'], [46082, 'Luz', -60.25, 939.75], [46083, 'Abono', 1250.75, 2190.5]]; // 1 y 2 de marzo de 2026
const dated = (type) => { const ws = XLSX.utils.aoa_to_sheet(rows); for (const c of ['A2', 'A3']) ws[c].z = 'dd/mm/yyyy'; const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Hoja'); return XLSX.write(wb, { bookType: type, type: 'array' }); };

// ── Archivos hechos a mala idea ──
{
  const zip = await JSZip.loadAsync(book([['a'], [1]], 'xlsx')), XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  zip.file('xl/comments1.xml', `${XML}<comments xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><authors><author>x</author></authors><commentList><comment ref="__proto__" authorId="0"><text><t>x</t></text></comment></commentList></comments>`);
  zip.file('xl/worksheets/_rels/sheet1.xml.rels', `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments" Target="../comments1.xml"/></Relationships>`);
  zip.file('[Content_Types].xml', (await zip.file('[Content_Types].xml').async('string')).replace('</Types>', '<Override PartName="/xl/comments1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.comments+xml"/></Types>'));
  const data = await zip.generateAsync({ type: 'uint8array' }), before = Object.getOwnPropertyNames(Object.prototype).join();
  await readTabular(file(data, 'x.xlsx')).catch(() => null);
  const after = Object.getOwnPropertyNames(Object.prototype), added = after.filter(k => !before.split(',').includes(k));
  for (const k of added) delete Object.prototype[k];
  check('un Excel con un comentario trampa no toca los objetos de la página', !added.length, `añadió: ${added}`);
}
{
  const [major, minor, patch] = XLSX.version.split('.').map(Number);
  check('el lector de Excel es el arreglado (0.20.2 o más)', major > 0 || minor > 20 || (minor === 20 && patch >= 2), XLSX.version);
}

// ── Las fechas, en cualquier zona horaria ──
for (const tz of ['Europe/Madrid', 'Atlantic/Canary', 'America/New_York', 'Pacific/Auckland']) {
  process.env.TZ = tz;
  const got = await Promise.all(['xlsx', 'ods', 'biff8'].map(async (type) => {
    const f = () => file(dated(type), `x.${type === 'biff8' ? 'xls' : type}`);
    return JSON.stringify([(await readTabular(f())).map(r => [r.Fecha, r.Importe]), (await readBankFile(f(), '2026-12-31')).movements.map(m => [m.date, m.amount])]);
  }));
  const want = '[["2026-03-01",-60.25],["2026-03-02",1250.75]]';
  check(`xlsx, ods y xls: la fecha no cambia de día (${tz})`, got.every(g => g === `[${want},${want}]`), got.join(' · '));
}
process.env.TZ = 'Europe/Madrid';

// ── El «.xls» que es una página web ──
{
  const html = (start) => `${start}<html><body><table><tr><td>Fecha</td><td>Concepto</td><td>Importe</td><td>Saldo</td></tr><tr><td>01/03/2026</td><td>Recibo Peña</td><td>-60,25</td><td>939,75</td></tr><tr><td>02/03/2026</td><td>Abono</td><td>1.250,75</td><td>2.190,50</td></tr></table></body></html>`;
  for (const [name, start] of [['', ''], [' con marca al principio', '\ufeff<!DOCTYPE html>\n']]) {
    const [t, b] = [await readTabular(file(html(start), 'banco.xls')), await readBankFile(file(html(start), 'banco.xls'), '2026-12-31')];
    check(`«.xls» que es una página web${name}: 1 de marzo y −60,25 €, no 3 de enero y −6.025 €`, JSON.stringify(t.map(r => [r.Fecha, r.Importe, r.Saldo])) === '[["2026-03-01",-60.25,939.75],["2026-03-02",1250.75,2190.5]]', JSON.stringify(t));
    check(`y al importarlo del banco, lo mismo${name}`, b?.movements.map(m => `${m.date} ${m.amount}`).join() === '2026-03-01 -60.25,2026-03-02 1250.75');
  }
  // Los bancos los guardan en Windows-1252, y lo dicen o no.
  const win = await readTabular(file(Buffer.from(html('').replace('Abono', 'Abono 5 €'), 'latin1').map((b, i, a) => (b === 0xac && a[i - 1] === 0x20 ? 0x80 : b)), 'banco.xls'));
  check('y con las tildes de Windows, «Recibo Peña» sale bien', win[0].Concepto === 'Recibo Peña' && win[1].Concepto === 'Abono 5 €', JSON.stringify(win));
  const text = await readTabular(file(book([['Código', 'Nota'], ['01/03/2026', '1.250,75']], 'xlsx'), 'x.xlsx'));
  check('en un Excel de verdad, una celda de texto se queda como texto', text[0]['Código'] === '01/03/2026' && text[0].Nota === '1.250,75');
}
// ── El documento de LibreOffice ──
{
  let blob; const real = { document: globalThis.document, create: URL.createObjectURL };
  globalThis.document = { createElement: () => ({ click() {}, remove() {}, style: {} }), body: { appendChild() {}, removeChild() {} } }; URL.createObjectURL = (b) => { blob = b; return 'blob:x'; };
  await exportOdt({ title: 'Informe\u0001 <a> & b', blocks: [{ type: 'text', heading: 'Uno', text: 'antes\u0000\u000b\u001fdespués\ttab' }], tables: [] }, 'x.odt');
  globalThis.document = real.document; URL.createObjectURL = real.create;
  const xml = await (await JSZip.loadAsync(await blob.arrayBuffer())).file('content.xml').async('string');
  check('un carácter de control en un texto no deja el .odt sin poder abrirse', !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(xml) && xml.includes('antesdespués\ttab') && xml.includes('Informe &lt;a&gt; &amp; b'));
}
console.log(bad ? `\n❌ ${bad} fallos` : '\n✅ todo bien');
process.exit(bad ? 1 : 0);
