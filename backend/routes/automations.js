/**
 * routes/automations.js — S21: automatizaciones con interruptor y ensayo.
 *   GET  /api/automations                   catálogo con su estado, historial y problemas
 *   POST /api/automations/:recipe/preview   { params?, mode?, max_amount? } → qué habría hecho el último mes
 *   PUT  /api/automations/:recipe           { enabled?, mode?, max_amount?, params? }
 */
'use strict';

const express = require('express');
const { requireLicense } = require('../middleware/requireLicense');
const Auto = require('../services/automations');

const router = express.Router();
router.use(requireLicense);
router.param('recipe', (req, res, next, id) => (Auto.inCatalog(id) ? next() : res.status(404).json({ error: 'not_found' })));
const reply = (res, out) => (out.error ? res.status(400).json({ error: 'invalid_input', field: out.error }) : res.json(out));
const body = (req) => (req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {});

router.get('/', (req, res) => res.json(Auto.list(req.license)));
router.post('/:recipe/preview', (req, res) => reply(res, Auto.preview(req.license, req.params.recipe, body(req))));
router.put('/:recipe', (req, res) => reply(res, Auto.save(req.license, req.params.recipe, body(req), req.ip)));

module.exports = router;
