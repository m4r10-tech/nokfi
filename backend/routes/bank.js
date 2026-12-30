/**
 * routes/bank.js — S21: extracto del banco (Finanzas → Banco).
 *   GET    /api/bank                  movimientos clasificados y saldo
 *   POST   /api/bank/import           { movements: [{ date, amount, concept }], balance?: { amount, date } }
 *   POST   /api/bank/confirm          { items: [{ id, ledger_entry_id }] }, o `ledger_entry_ids` si un ingreso paga varias facturas
 *   POST   /api/bank/:id              { action: 'ignore' | 'restore' }
 *   DELETE /api/bank                  borra los movimientos guardados (los cobros ya confirmados se quedan)
 */
'use strict';

const express = require('express');
const { requireLicense } = require('../middleware/requireLicense');
const { audit } = require('../db/database');
const Bank = require('../services/bank');

const router = express.Router();
router.use(requireLicense);

router.get('/', (req, res) => res.json(Bank.overview(req.license.id)));

router.post('/import', (req, res) => {
  const out = Bank.importRows(req.license.id, req.body?.movements, req.body?.balance);
  if (out.error) return res.status(400).json({ error: 'invalid_input', field: out.error, ...(out.index === undefined ? {} : { index: out.index }), message: out.error === 'movements' ? `Manda de 1 a ${Bank.MAX_ROWS} movimientos.` : `Movimiento ${out.index + 1}: fecha, importe o concepto no válido.` });
  audit('BANK_IMPORTED', { license_id: req.license.id, ip: req.ip, detail: `n=${out.added}` });
  res.status(201).json({ ...out, ...Bank.overview(req.license.id) });
});

router.post('/confirm', (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  if (!items.length || items.length > 500) return res.status(400).json({ error: 'invalid_input', message: 'Manda de 1 a 500 parejas.' });
  const out = Bank.confirm(req.license, items);
  if (out.confirmed) audit('BANK_CONFIRMED', { license_id: req.license.id, ip: req.ip, detail: `n=${out.confirmed}` });
  res.json({ ...out, ...Bank.overview(req.license.id) });
});

router.post('/:id', (req, res) => {
  const action = req.body?.action;
  if (!['ignore', 'restore'].includes(action)) return res.status(400).json({ error: 'invalid_input' });
  if (!Bank.setState(req.license, Number(req.params.id), action)) return res.status(404).json({ error: 'not_found' });
  res.json(Bank.overview(req.license.id));
});

router.delete('/', (req, res) => {
  const n = require('../db/bank').deleteMovements(req.license.id);
  audit('BANK_DELETED', { license_id: req.license.id, ip: req.ip, detail: `n=${n}` });
  res.json({ deleted: n });
});

module.exports = router;
