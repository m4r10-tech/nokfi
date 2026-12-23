/**
 * S21 — lector de extractos: los formatos de cada banco, sin navegador.
 * Uso: node test/s21-banco.test.mjs
 */
import * as XLSX from 'xlsx';
import { bankDate, bankAmount, csvRows, parseBankRows, parseNorma43, readBankFile, chunksByDay } from '../src/middleware/bankFile.js';

const T = '2026-12-23';
let ok = 0, fail = 0;
const check = (label, cond, extra) => { if (cond) { ok++; console.log('✅', label); } else { fail++; console.log('❌', label, extra === undefined ? '' : JSON.stringify(extra)); } };
const csv = (s) => parseBankRows(csvRows(s), T);
const is = (r, list, bal, date) => !!r && JSON.stringify(r.movements.map(m => [m.date, m.amount])) === JSON.stringify(list) && (bal === undefined ? r.balance === null : r.balance?.amount === bal && r.balance.date === date);

check('importes', [['-1.234,56 €', -1234.56], ['1,234.56', 1234.56], ['12,50-', -12.5], ['(12,50)', -12.5], ['1.100', 1100], ['1.234.567', 1234567], ['−5,00', -5], ['+7.5', 7.5], ['3 EUR', 3], ['0,125', 125], ["1'200.50", 1200.5], ['ABC', null], ['', null], ['12/05', null]].every(([a, b]) => bankAmount(a) === b));
check('fechas', bankDate('01/12/2026') === '2026-12-01' && bankDate('1-2-26') === '2026-02-01' && bankDate('2026-12-01 10:22:33') === '2026-12-01' && bankDate('31/02/2026') === null && bankDate('hola') === null && bankDate(new Date(2026, 11, 1)) === '2026-12-01');

let r = csv('Titular;Taller García\nIBAN;ES91 2100 0418 4502 0005 1332\n\nFecha;Fecha valor;Movimiento;Más datos;Importe;Saldo\n03/12/2026;03/12/2026;TRANSF.;LOPEZ SL F-2026-041;1.210,00;5.210,00\n02/12/2026;02/12/2026;RECIBO LUZ;;-60,50;4.000,00\n');
check('CaixaBank: cabecera a media hoja y lo más nuevo arriba', is(r, [['2026-12-03', 1210], ['2026-12-02', -60.5]], 5210, '2026-12-03') && r.movements[0].concept === 'TRANSF. · LOPEZ SL F-2026-041', r);
r = csv('F. Contable;F. Valor;Concepto;Movimiento;Importe;Divisa;Disponible;Divisa;Observaciones\n01/12/2026;01/12/2026;Pago;Tarjeta;-10,00;EUR;90,00;EUR;X\n01/12/2026;02/12/2026;Abono;Transf;+20,00;EUR;110,00;EUR;Y');
check('BBVA: «Disponible» es el saldo y el más nuevo está abajo', is(r, [['2026-12-01', -10], ['2026-12-01', 20]], 110, '2026-12-01'), r);
r = csv('Fecha,Concepto,Cargo,Abono,Saldo\n01/12/2026,"Compra, tienda","1.000,50",,"500,00"\n02/12/2026,Cobro,,"200,00","700,00"');
check('cargo y abono en columnas distintas, con comas y comillas', is(r, [['2026-12-01', -1000.5], ['2026-12-02', 200]], 700, '2026-12-02') && r.movements[0].concept === 'Compra, tienda', r);
r = csv('Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance\nTRANSFER,Current,2026-12-01 10:00:00,2026-12-01 10:00:02,Payment from Lopez,100.00,1.00,EUR,COMPLETED,99.00\nCARD,Current,2026-12-02 10:00:00,,Cafe,-3.00,0.00,EUR,PENDING,\nCARD,Current,2026-12-02 11:00:00,2026-12-02 11:00:00,Dolares,-3.00,0.00,USD,COMPLETED,96.00');
check('Revolut: resta la comisión y salta lo pendiente y lo que no es en euros', is(r, [['2026-12-01', 99]], 99, '2026-12-01') && r.skipped === 2, r);
r = csv('"Booking Date","Value Date","Partner Name","Partner Iban",Type,"Payment Reference","Amount (EUR)"\n2026-12-01,2026-12-01,"Bar Pepe",ES9121000418450200051332,Credit,"F-12",55.5');
check('N26: nombre y referencia en el concepto, sin el IBAN y sin saldo', is(r, [['2026-12-01', 55.5]]) && r.movements[0].concept === 'Bar Pepe · F-12', r);
r = csv('Buchungstag;Valuta;Verwendungszweck;Betrag;Währung;Saldo\n01.12.2026;01.12.2026;Miete;-950,00;EUR;50,00');
check('alemán', is(r, [['2026-12-01', -950]], 50, '2026-12-01'), r);
r = csv('01/12/2026;PAGO TARJETA;-10,00;90,00\n02/12/2026;NOMINA;1.000,00;1.090,00');
check('sin títulos: reconoce fecha, concepto e importe', is(r, [['2026-12-01', -10], ['2026-12-02', 1000]]) && r.movements[0].concept === 'PAGO TARJETA', r);
r = csv('Fecha;Concepto;Importe\n01/12/2026;A;5,00\n30/12/2026;Futuro;5,00\n;Total;10,00');
check('los movimientos con fecha futura y los totales no entran', is(r, [['2026-12-01', 5]]) && r.skipped === 1 + 1, r);
check('algo que no es un extracto → null', csv('Producto;Stock\nTornillo;5') === null && csv('') === null && parseNorma43('hola', T) === null);

const p = (s, n) => String(s).padEnd(n).slice(0, n), z = (n, l) => String(n).padStart(l, '0');
const n43 = [
  `11${'2100'}${'0418'}${'0200051332'}${'261201'}${'261210'}2${z(100000, 14)}978${'3'}${p('TALLER GARCIA', 26)}`,
  `22${'    '}0418${'261203'}${'261203'}${'02'}${'000'}2${z(121000, 14)}${z(0, 10)}${z(0, 12)}${p('', 16)}`, `2301${p('TRANSF LOPEZ', 38)}${p('F-2026-041', 38)}`,
  `22${'    '}0418${'261209'}${'261209'}${'03'}${'000'}1${z(6050, 14)}${z(0, 10)}${z(0, 12)}${p('REC LUZ 99', 16)}`,
  `33${'2100'}${'0418'}${'0200051332'}${z(1, 5)}${z(6050, 14)}${z(1, 5)}${z(121000, 14)}2${z(214950, 14)}978`, `88${'9'.repeat(18)}${z(5, 6)}`].join('\r\n');
r = parseNorma43(n43, T);
check('Norma 43: importes con signo, concepto y saldo final con su fecha', is(r, [['2026-12-03', 1210], ['2026-12-09', -60.5]], 2149.5, '2026-12-10') && r.movements[0].concept === 'TRANSF LOPEZ F-2026-041' && /REC LUZ 99/.test(r.movements[1].concept), r);

const file = (name, data) => ({ name, size: 10, arrayBuffer: async () => { const b = Buffer.from(data); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); } });
const ws = XLSX.utils.aoa_to_sheet([['Extracto'], [], ['FECHA OPERACIÓN', 'FECHA VALOR', 'CONCEPTO', 'IMPORTE EUR', 'SALDO'], [new Date(2026, 11, 2), new Date(2026, 11, 2), 'Cobro', 1210, 2000], ['01/12/2026', '01/12/2026', 'Luz', '-1.060,50', '790,00']], { cellDates: true });
const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Portada']]), 'P'); XLSX.utils.book_append_sheet(wb, ws, 'M');
r = await readBankFile(file('x.xlsx', XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })), T);
check('Excel (Santander): segunda hoja, fechas de verdad y texto mezclados', is(r, [['2026-12-02', 1210], ['2026-12-01', -1060.5]], 2000, '2026-12-02'), r);
r = await readBankFile(file('x.xls', '<html><table><tr><td>Fecha</td><td>Concepto</td><td>Importe</td></tr><tr><td>01/12/2026</td><td>Café</td><td>-1.234,56</td></tr></table></html>'), T);
check('«.xls» que en realidad es una página HTML', is(r, [['2026-12-01', -1234.56]]), r);
r = await readBankFile(file('x.csv', Buffer.from('Fecha;Concepto;Importe\n01/12/2026;Camión;5,00', 'latin1')), T);
check('CSV en Windows-1252: tildes bien', r?.movements[0].concept === 'Camión', r);
const many = Array.from({ length: 6000 }, (_, i) => ({ date: `2026-01-${String(1 + (i % 28)).padStart(2, '0')}`, amount: i + 1, concept: '' }));
const ch = chunksByDay(many);
check('tandas: caben, no falta ninguno y ningún día queda partido', ch.every(c => c.length <= 3000) && ch.flat().length === 6000 && ch.every((c, i) => !i || ch[i - 1].at(-1).date !== c[0].date));
console.log(`${ok} OK  ${fail} FAIL`);
process.exit(fail ? 1 : 0);
