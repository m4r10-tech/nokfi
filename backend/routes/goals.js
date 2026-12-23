/**
 * routes/goals.js — S22 «Ponle una meta»: cuánto quieres tener en el banco el último día de un mes.
 *   GET    /api/goals                          la meta en marcha con su plan, o la última terminada
 *   POST   /api/goals/check                    { amount, month: "2027-06" } → dónde acabarías y los pasos; no guarda nada
 *   POST   /api/goals                          lo mismo; una en marcha como mucho
 *   PATCH  /api/goals/:id                      { amount?, month? }
 *   DELETE /api/goals/:id                      dejarla
 *   POST   /api/goals/:id/steps/:stepId/do     «Hazlo»: reclama el cobro o recuerda el presupuesto
 *   POST   /api/goals/:id/steps/:stepId/done   «Hecho» · /skip «No me interesa»
 *   POST   /api/goals/:id/close                { balance } al llegar el día
 */
'use strict';

const express = require('express');
const { requireLicense } = require('../middleware/requireLicense');
const G = require('../services/goals');

const router = express.Router();
router.use(requireLicense);
const num = (v) => (/^\d{1,15}$/.test(v || '') ? Number(v) : -1);
const input = (req) => ({ license: req.license, ip: req.ip, id: num(req.params.id), stepId: num(req.params.stepId), body: req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {} });
const handle = (fn) => async (req, res, next) => { try { const out = await fn(input(req)); res.status(out.status).json(out.body); } catch (e) { next(e); } };

router.get('/', handle(G.overview));
router.post('/check', handle(G.check));
router.post('/', handle(G.create));
router.patch('/:id', handle(G.update));
router.delete('/:id', handle(G.drop));
router.post('/:id/steps/:stepId/do', handle(G.act));
router.post('/:id/steps/:stepId/done', handle(x => G.mark({ ...x, status: 'done' })));
router.post('/:id/steps/:stepId/skip', handle(x => G.mark({ ...x, status: 'skipped' })));
router.post('/:id/close', handle(G.finish));

module.exports = router;
