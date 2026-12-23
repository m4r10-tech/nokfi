/**
 * routes/quarter.js — S21: cerrar el trimestre (Finanzas → Trimestre).
 *   GET    /api/quarter?q=2026-Q4        qué falta, qué hay y a quién se envía
 *   PUT    /api/quarter/advisor          { email, lang } de la gestoría ('' = quitarla)
 *   POST   /api/quarter/requests         { movement_id, email, party?, lang?, message?, insist? } pide la factura
 *   POST   /api/quarter/requests/:id/stop   deja de insistir
 *   GET    /api/quarter/package?q=       ZIP con el libro y los documentos
 *   POST   /api/quarter/send             { quarter, message? } lo manda a la gestoría (enlace que caduca)
 *   PUT    /api/quarter/files/:entryId?name=   guarda el documento de un apunte (cuerpo = el archivo, máx. 4 MB)
 *   GET    /api/quarter/files/:entryId   · DELETE lo mismo · DELETE /api/quarter/files (todos)
 */
'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const { requireLicense } = require('../middleware/requireLicense');
const { audit } = require('../db/database');
const F = require('../db/finance');
const safe = require('../utils/safeRoute');
const DB = require('../db/quarter');
const Files = require('../services/files');
const Q = require('../services/quarter');

const router = express.Router();
router.use(requireLicense);
const obj = (req) => (req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {});
const send = (res, out) => res.status(out.status).json(out.body);
const idOf = (v) => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : 0; };
const limit = (max) => rateLimit({ windowMs: 15 * 60 * 1000, max: process.env.NODE_ENV === 'production' ? max : 5000, keyGenerator: (req) => `l${req.license.id}`, standardHeaders: true, legacyHeaders: false, message: { error: 'rate_limited' } });

router.get('/', (req, res) => {
  const out = Q.overview(req.license, req.query.q);
  if (!out) return res.status(400).json({ error: 'invalid_input', field: 'q' });
  res.json(out);
});
router.put('/advisor', (req, res) => send(res, Q.setAdvisor({ license: req.license, body: obj(req) })));
router.post('/requests', safe(async (req, res) => send(res, await Q.request({ license: req.license, body: obj(req), ip: req.ip }))));
router.post('/requests/:id/stop', (req, res) => send(res, Q.stop({ license: req.license, id: idOf(req.params.id) })));
router.post('/send', safe(async (req, res) => send(res, await Q.sendPackage({ license: req.license, quarter: obj(req).quarter, message: obj(req).message, ip: req.ip }))));

function sendZip(res, z) {
  res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${z.filename}"`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.send(z.body);
}
router.get('/package', limit(30), safe(async (req, res) => {
  const q = Q.parse(req.query.q);
  if (!q) return res.status(400).json({ error: 'invalid_input', field: 'q' });
  sendZip(res, await Q.buildPackage(req.license, q));
}));

/* Documentos. El tipo lo decide el contenido; siempre se descargan, nunca se abren en el dominio. */
const ERR = { file_too_big: 413, file_type: 415, files_full: 409, files_unavailable: 503 };
router.put('/files/:entryId', limit(300), express.raw({ type: () => true, limit: Files.MAX_BYTES + 1024 }), (req, res) => {
  const e = F.getEntry(req.license.id, idOf(req.params.entryId));
  if (!e) return res.status(404).json({ error: 'not_found' });
  if (e.invoice_id) return res.status(409).json({ error: 'invoice_locked' }); // el PDF de una factura de Nokfi ya lo hace Nokfi
  const out = Files.save(req.license.id, e.id, req.body, req.query.name);
  if (out.error) return res.status(ERR[out.error] || 400).json({ error: out.error });
  const { name, bytes } = out.file;
  res.status(201).json({ file: { name, bytes } });
});
router.get('/files/:entryId', (req, res) => {
  const f = DB.getFile(req.license.id, idOf(req.params.entryId)), data = f && Files.read(req.license.id, f);
  if (!data) return res.status(404).json({ error: 'not_found' });
  res.set({ 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="documento.${Files.EXT[f.mime]}"; filename*=UTF-8''${encodeURIComponent(f.name)}`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.send(data);
});
router.delete('/files/:entryId', (req, res) => (Files.remove(req.license.id, idOf(req.params.entryId)) ? res.json({ success: true }) : res.status(404).json({ error: 'not_found' })));
router.delete('/files', (req, res) => {
  const n = Files.removeAll(req.license.id);
  audit('FILES_DELETED', { license_id: req.license.id, ip: req.ip, detail: `n=${n}` });
  res.json({ deleted: n });
});

module.exports = router;
module.exports.sendZip = sendZip;
