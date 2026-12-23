/**
 * routes/decisions.js — S22 «¿Acerté?»: apuntar un cambio y compararlo a los tres meses.
 *   GET    /api/decisions           las decisiones con lo que llevan, la puntería y los clientes que se pueden elegir
 *   POST   /api/decisions/preview   { kind, pct | amount | client, start_date?, expected_monthly? } → lo que se espera; no guarda nada
 *   POST   /api/decisions           lo mismo y { label }
 *   PATCH  /api/decisions/:id       { label?, expected_monthly? } mientras está en marcha
 *   DELETE /api/decisions/:id
 */
'use strict';

const express = require('express');
const { requireLicense } = require('../middleware/requireLicense');
const D = require('../services/decisions');

const router = express.Router();
router.use(requireLicense);
const reply = (res, out) => res.status(out.status).json(out.body);
const input = (req) => ({ license: req.license, ip: req.ip, id: /^\d{1,15}$/.test(req.params.id || '') ? Number(req.params.id) : -1, body: req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {} });

router.get('/', (req, res) => reply(res, D.list(input(req))));
router.post('/preview', (req, res) => reply(res, D.preview(input(req))));
router.post('/', (req, res) => reply(res, D.create(input(req))));
router.patch('/:id', (req, res) => reply(res, D.update(input(req))));
router.delete('/:id', (req, res) => reply(res, D.remove(input(req))));

module.exports = router;
