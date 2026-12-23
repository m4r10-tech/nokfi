/**
 * test/session21-banco.tests.js — S21: extracto del banco. Casar movimientos con
 * facturas, sin marcar nada sin confirmar ni duplicar al subir dos veces.
 */
'use strict';

module.exports = async function session21BancoTests({ call, check, getDB }) {
  const crypto = require('crypto');
  const db = require('../db/database');
  const F = require('../db/finance');
  const Bank = require('../services/bank');
  const { addDays } = require('../utils/finance');
  const today = require('../services/invoicing/model').todayMadrid();
  const ago = (n) => addDays(today, -n);
  let n = 0;
  const account = () => {
    n++;
    const id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'pro', 'active', 'x')").run(`S21K-BBBB-CCCC-${1000 + n}`, `s21k-${n}@example.com`).lastInsertRowid);
    return { id, tok: db.createSession(id, crypto.randomBytes(8).toString('hex')).token };
  };
  const entry = (o) => F.normalizeEntry({ type: 'income', party_name: 'Transportes López SL', invoice_date: ago(40), base: 100, vat_rate: 21, vat_amount: 21, total: 121, ...o }).entry;
  const send = (a, method, path, body) => call(method, `/api/bank${path}`, { body, headers: { Authorization: `Bearer ${a.tok}` } });
  const row = (r, concept) => r.data.movements.find(m => m.concept.includes(concept));

  check('S21 banco: el número de factura se reconoce aunque el banco quite guiones, y no dentro de otro número', () =>
    Bank.hasNumber('PAGO FRA F2026041 LOPEZ', 'F-2026-041') && !Bank.hasNumber('PAGO F-2026-0415', 'F-2026-041') && Bank.hasNumber('Factura nº 12', '12') && !Bank.hasNumber('TRANSF 12 DE MAYO', '12') && !Bank.hasNumber('LO QUE SEA', 'ABC'));
  check('S21 banco: el nombre exige algo más que una palabra genérica', () =>
    Bank.hasName('TRANSF DE TRANSPORTES LOPEZ S.L.', 'Transportes López, S.L.') && !Bank.hasName('TRANSPORTES GARCIA', 'Transportes López') && Bank.hasName('RECIBO ENDESA', 'Endesa, S.A.') && !Bank.hasName('ALGO', 'S.L.'));

  const a = account();
  F.insertEntries(a.id, [
    entry({ invoice_number: 'F-2026-041' }),                                                   // por número
    entry({ party_name: 'Bar Pepe', invoice_number: 'F-2026-050', total: 300, base: 300, vat_amount: 0 }), // por nombre
    entry({ party_name: 'Cliente Raro', invoice_number: 'F-2026-051', total: 77, base: 77, vat_amount: 0 }), // solo importe
    entry({ party_name: 'Gemelo Uno', invoice_number: 'G-0001', total: 500, base: 500, vat_amount: 0 }),
    entry({ party_name: 'Gemelo Uno', invoice_number: 'G-0002', total: 500, base: 500, vat_amount: 0 }),   // dos iguales del mismo cliente
    entry({ type: 'expense', party_name: 'Inmobiliaria Sur', invoice_number: 'A-9', total: 950, base: 950, vat_amount: 0 }), // ya pagado
    entry({ type: 'expense', party_name: 'Imprenta Rápida', invoice_number: 'IR-77', total: 60, base: 60, vat_amount: 0, paid: false }),
    entry({ party_name: 'Futuro SA', invoice_number: 'F-2026-099', invoice_date: ago(1), total: 42, base: 42, vat_amount: 0 }) // emitida después del movimiento
  ]);
  const movements = [
    { date: ago(10), amount: 121, concept: 'TRANSF F2026041' }, { date: ago(9), amount: 300, concept: 'BIZUM BAR PEPE' },
    { date: ago(8), amount: 77, concept: 'TRANSFERENCIA RECIBIDA' }, { date: ago(8), amount: 500, concept: 'GEMELO UNO' },
    { date: ago(35), amount: -950, concept: 'RECIBO INMOBILIARIA SUR' }, { date: ago(7), amount: -60, concept: 'IMPRENTA RAPIDA' },
    { date: ago(6), amount: -88.4, concept: 'COMPRA FERRETERIA' }, { date: ago(6), amount: -310, concept: 'RECIBO TGSS CUOTA AUTONOMOS' },
    { date: ago(5), amount: 42, concept: 'FUTURO SA' }, { date: ago(4), amount: -3, concept: 'CAFE' }, { date: ago(4), amount: -3, concept: 'CAFE' },
    { date: ago(3), amount: -20, concept: 'TRANSF A ES91 2100 0418 4502 0005 1332' }
  ];
  let r = await send(a, 'POST', '/import', { movements, balance: { amount: 4321.5, date: ago(3) } });
  check('S21 banco: importar guarda todos (dos cafés iguales son dos) y pone el saldo con su fecha', () => r.status === 201 && r.data.added === 12 && r.data.balance_updated && r.data.balance.amount === 4321.5 && r.data.balance.date === ago(3));
  check('S21 banco: cada movimiento, en su grupo', () => row(r, 'F2026041').group === 'sure' && row(r, 'BAR PEPE').group === 'sure' && row(r, 'IMPRENTA').group === 'sure' && row(r, 'RECIBIDA').group === 'doubt'
    && row(r, 'GEMELO').group === 'doubt' && row(r, 'GEMELO').candidates.length === 2 && row(r, 'INMOBILIARIA').group === 'already' && row(r, 'FERRETERIA').group === 'missing' && row(r, 'TGSS').group === 'other' && row(r, 'FUTURO').group === 'income' && r.data.counts.missing === 4);
  check('S21 banco: del IBAN solo se guardan los 4 últimos', () => !JSON.stringify(r.data).includes('2100') && r.data.movements.some(m => m.concept.endsWith('····1332')));
  check('S21 banco: importar no marca nada como cobrado', () => F.allEntries(a.id).filter(e => e.type === 'income').every(e => !e.paid));

  const again = await send(a, 'POST', '/import', { movements: [...movements, { date: ago(4), amount: -3, concept: 'CAFE' }], balance: { amount: 1, date: ago(30) } });
  check('S21 banco: subirlo otra vez no duplica, y un saldo más viejo no pisa el actual', () => again.data.added === 1 && again.data.already_known === 12 && !again.data.balance_updated && again.data.balance.amount === 4321.5);

  const id = (num) => F.allEntries(a.id).find(e => e.invoice_number === num).id;
  const mv = (c) => row(r, c).id;
  let k = await send(a, 'POST', '/confirm', { items: [{ id: mv('F2026041'), ledger_entry_id: id('F-2026-041') }, { id: mv('BAR PEPE'), ledger_entry_id: id('F-2026-041') }, { id: mv('GEMELO'), ledger_entry_id: id('G-0002') }, { id: mv('IMPRENTA'), ledger_entry_id: id('IR-77') }, { id: 999999, ledger_entry_id: 1 }, null] });
  check('S21 banco: confirmar marca cobradas y pagadas el día del movimiento, y rechaza parejas que no cuadran', () => {
    const e = (num) => F.getEntry(a.id, id(num));
    return k.status === 200 && k.data.confirmed === 3 && k.data.failed.length === 3 && e('F-2026-041').paid_at === ago(10) && e('G-0002').paid_at === ago(8) && e('IR-77').paid_at === ago(7) && !e('F-2026-050').paid && !e('G-0001').paid;
  });
  const twice = await send(a, 'POST', '/confirm', { items: [{ id: mv('GEMELO'), ledger_entry_id: id('G-0001') }] });
  check('S21 banco: un movimiento ya usado no paga otra factura', () => twice.data.confirmed === 0 && !F.getEntry(a.id, id('G-0001')).paid);
  await send(a, 'POST', `/${mv('GEMELO')}`, { action: 'restore' });
  check('S21 banco: deshacer devuelve la factura a pendiente', () => !F.getEntry(a.id, id('G-0002')).paid && Bank.overview(a.id).movements.find(m => m.id === mv('GEMELO')).group === 'doubt');
  const ig = await send(a, 'POST', `/${mv('FERRETERIA')}`, { action: 'ignore' });
  check('S21 banco: «no lleva factura» lo saca de la lista', () => row(ig, 'FERRETERIA').group === 'ignored' && ig.data.counts.missing === 4);
  const imp = id('IR-77'); F.deleteEntry(a.id, imp);
  check('S21 banco: si se borra el apunte, el movimiento vuelve a estar pendiente', () => Bank.overview(a.id).movements.find(m => m.concept.includes('IMPRENTA')).group === 'missing');

  const b = account();
  const other = [await send(b, 'POST', `/${mv('FERRETERIA')}`, { action: 'restore' }), await send(b, 'POST', '/confirm', { items: [{ id: mv('BAR PEPE'), ledger_entry_id: id('F-2026-050') }] }), await send(b, 'GET', '')];
  check('S21 banco: otra cuenta no ve ni toca nada', () => other[0].status === 404 && other[1].data.confirmed === 0 && other[2].data.movements.length === 0 && !F.getEntry(a.id, id('F-2026-050')).paid);
  const bad = [];
  for (const m of [undefined, [], [{ date: '2026-02-30', amount: 1 }], [{ date: ago(1), amount: 0 }], [{ date: ago(1), amount: '5' }], [{ date: '2099-01-01', amount: 1 }], [{ date: ago(1), amount: 1, concept: {} }], [null]]) bad.push((await send(b, 'POST', '/import', { movements: m })).status);
  check('S21 banco: datos no válidos → 400 y no se guarda nada', () => bad.every(s => s === 400) && Bank.overview(b.id).movements.length === 0);
  const anon = await call('GET', '/api/bank', {});
  check('S21 banco: hace falta sesión', () => anon.status === 401);
  const exp = await call('GET', '/api/me/export', { headers: { Authorization: `Bearer ${a.tok}` } });
  check('S21 banco: los movimientos van en «descargar mis datos»', () => JSON.stringify(exp.data).includes('COMPRA FERRETERIA'));
  const del = await send(a, 'DELETE', '');
  check('S21 banco: borrar los movimientos deja los cobros confirmados', () => del.data.deleted === 13 && F.getEntry(a.id, id('F-2026-041')).paid);
  // Los que manda un agente también se pueden confirmar aquí.
  const A = require('../db/agents');
  F.insertEntries(b.id, [entry({ invoice_number: 'F-2026-200' })]);
  A.insertMovement(b.id, 77, { date: ago(2), amount: 121, concept: 'F-2026-200', fingerprint: 'x' });
  check('S21 banco: los movimientos de un agente aparecen igual', () => Bank.overview(b.id).counts.sure === 1);
  // Rendimiento: 3000 movimientos contra 2000 apuntes.
  const c = account();
  F.insertEntries(c.id, Array.from({ length: 2000 }, (_, i) => entry({ party_name: `Empresa Número${i}`, invoice_number: `X-${10000 + i}`, total: 100 + (i % 50), base: 100 + (i % 50), vat_amount: 0, paid: i % 2 === 0 })));
  Bank.importRows(c.id, Array.from({ length: 3000 }, (_, i) => ({ date: ago(i % 38), amount: 100 + (i % 50), concept: `TRANSF ${i}` })));
  const t0 = Date.now(); Bank.overview(c.id); const ms = Date.now() - t0;
  check(`S21 banco: un año entero de movimientos se clasifica rápido (${ms} ms)`, () => ms < 1500);
};
