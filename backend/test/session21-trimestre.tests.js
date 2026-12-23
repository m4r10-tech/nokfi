/**
 * test/session21-trimestre.tests.js — S21: cerrar el trimestre. Qué falta, pedir facturas e
 * insistir, documentos guardados (cifrados, con tope y borrado) y el paquete para la gestoría.
 */
'use strict';

module.exports = async function session21TrimestreTests({ call, check, getDB }) {
  const crypto = require('crypto'), fs = require('fs'), path = require('path');
  const db = require('../db/database');
  const Q = require('../services/quarter'), DBQ = require('../db/quarter'), Files = require('../services/files'), Bank = require('../services/bank'), F = require('../db/finance'), D = require('../db/invoicing'), DB = require('../db/automations');
  const Auto = require('../services/automations'), S = require('../services/invoicing');
  const { zip, crc32 } = require('../utils/zip'), Mails = require('../utils/supplierEmails'), { NOTICE, ACTIONS, buildNoticeEmail } = require('../utils/ownerEmails');
  const { addDays } = require('../utils/finance');
  const base = `http://localhost:${process.env.PORT || process.env.E2E_PORT}`;
  let n = 0;
  const account = () => {
    n++;
    const id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'mini', 'active', 'x')").run(`S21Q-BBBB-CCCC-${1000 + n}`, `s21q-${n}@example.com`).lastInsertRowid);
    db.upsertCompanyProfile(id, { company_name: 'Taller', lang: 'es' });
    return { id, license: db.getLicenseById(id), tok: db.createSession(id, crypto.randomBytes(8).toString('hex')).token };
  };
  const api = (a, method, p = '', body) => call(method, `/api/quarter${p}`, { body, headers: { Authorization: `Bearer ${a.tok}` } });
  const expense = (o) => F.normalizeEntry({ type: 'expense', party_name: 'Ferretería El Tornillo', party_nif: 'B12345674', invoice_number: 'T-1', base: 100, vat_rate: 21, vat_amount: 21, total: 121, paid: true, ...o }).entry;
  const PDF = Buffer.from('%PDF-1.4\nhola\n%%EOF');
  const today = F.todayIso(), q = Q.parse(`${today.slice(0, 4)}-Q${Math.floor((Number(today.slice(5, 7)) - 1) / 3) + 1}`), prev = Q.previous(q);

  const saved = { fetch: global.fetch, key: process.env.RESEND_API_KEY }, mails = [];
  let broken = false;
  process.env.RESEND_API_KEY = 're_test';
  global.fetch = async (u, o) => { if (!/api\.resend\.com/.test(String(u))) return saved.fetch(u, o); if (broken) return { ok: false, status: 500, text: async () => 'x' }; mails.push(JSON.parse(o.body)); return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; };
  const raw = async (a, method, p, body) => { const r = await saved.fetch(`${base}/api/quarter${p}`, { method, body, headers: { Authorization: `Bearer ${a.tok}`, 'Content-Type': 'application/pdf' } }); return { status: r.status, headers: r.headers, body: Buffer.from(await r.arrayBuffer()) }; };
  /** Nombres y contenido de un ZIP leyendo su directorio (comprueba también los CRC). */
  const unzip = (b) => {
    const out = {}; let at = b.readUInt32LE(b.length - 6);
    for (let i = b.readUInt16LE(b.length - 12); i > 0; i--) {
      const nl = b.readUInt16LE(at + 28), size = b.readUInt32LE(at + 20), off = b.readUInt32LE(at + 42), name = b.subarray(at + 46, at + 46 + nl).toString('utf8');
      const start = off + 30 + b.readUInt16LE(off + 26) + b.readUInt16LE(off + 28), body = b.subarray(start, start + size), data = b.readUInt16LE(at + 10) ? require('zlib').inflateRawSync(body) : body;
      if (crc32(data) !== b.readUInt32LE(at + 16) || data.length !== b.readUInt32LE(at + 24)) throw new Error(`crc ${name}`);
      out[name] = data; at += 46 + nl;
    }
    return out;
  };
  try {
    check('S21 trimestre: fechas y plazos', () => { const x = Q.parse('2026-Q4'), y = Q.parse('2026-Q2'); return x.from === '2026-10-01' && x.to === '2026-12-31' && x.deadline === '2027-02-01' && y.to === '2026-06-30' && y.deadline === '2026-07-20' && !Q.parse('2026-Q5') && !Q.parse('x'); });
    check('S21 trimestre: el que toca es el anterior hasta que acaba su plazo', () => Q.current('2027-01-15').id === '2026-Q4' && Q.current('2027-02-02').id === '2027-Q1' && Q.current('2026-12-23').id === '2026-Q4');
    check('S21 trimestre: el CRC del ZIP es el estándar', () => crc32(Buffer.from('123456789')) === 0xcbf43926 && Object.keys(unzip(zip([{ name: 'ñ.txt', data: 'á' }, { name: 'b/c.pdf', data: PDF }]))).join() === 'ñ.txt,b/c.pdf');

    const a = account(), b = account();
    const [e1, e2] = F.insertEntries(a.id, [expense({ invoice_date: q.from, party_email: 'tornillo@prov.es' }), expense({ invoice_date: q.from, party_name: 'Papelería Sol', party_nif: '', invoice_number: '', total: 60.5, base: 50, vat_amount: 10.5 })]);
    Bank.importRows(a.id, [{ date: q.from, amount: -88.4, concept: 'COMPRA FERRETERIA EL TORNILLO' }, { date: q.from, amount: -45, concept: 'PAGO DESCONOCIDO' }, { date: addDays(q.from, -1), amount: -30, concept: 'DEL ANTERIOR' }, { date: q.from, amount: -300, concept: 'TGSS CUOTA AUTONOMOS' }], null);
    let r = await api(a, 'GET', `?q=${q.id}`);
    const miss = r.data.missing;
    check('S21 trimestre: dice los pagos sin factura de ese trimestre (ni impuestos ni otros trimestres)', () => r.status === 200 && miss.length === 2 && miss.every(m => m.date >= q.from) && !miss.some(m => /TGSS|ANTERIOR/.test(m.concept)));
    check('S21 trimestre: propone el proveedor y su email por el concepto', () => miss.find(m => /TORNILLO/.test(m.concept)).guess.email === 'tornillo@prov.es' && miss.find(m => /DESCONOCIDO/.test(m.concept)).guess.name === '');
    check('S21 trimestre: gastos sin NIF o sin número', () => r.data.incomplete.length === 1 && r.data.incomplete[0].id === e2 && r.data.incomplete[0].lacks.join() === 'nif,number');
    const st = [(await api(a, 'GET', '?q=2026-Q9')).status, (await call('GET', '/api/quarter', {})).status, (await api(b, 'GET')).data.missing.length];
    check('S21 trimestre: trimestre no válido → 400, sin sesión → 401, otra cuenta no ve nada', () => st.join() === '400,401,0');

    /* Pedir facturas */
    const m1 = miss.find(m => /TORNILLO/.test(m.concept)), m2 = miss.find(m => /DESCONOCIDO/.test(m.concept));
    const bad = [(await api(a, 'POST', '/requests', { movement_id: m1.id, email: 'no' })).status, (await api(b, 'POST', '/requests', { movement_id: m1.id, email: 'x@y.es' })).status, (await api(a, 'POST', '/requests', { movement_id: 999999, email: 'x@y.es' })).status];
    check('S21 trimestre: email no válido → 400; movimiento de otro o que no falta → 404', () => bad.join() === '400,404,404' && mails.length === 0);
    broken = true; r = await api(a, 'POST', '/requests', { movement_id: m1.id, email: 'tornillo@prov.es' }); broken = false;
    check('S21 trimestre: si el email falla lo dice y no queda como pedida', () => r.status === 502 && DBQ.listRequests(a.id).length === 0 && !DB.isOn(a.id, 'ask_supplier'));
    r = await api(a, 'POST', '/requests', { movement_id: m1.id, email: 'Tornillo@prov.es', party: 'El Tornillo', message: 'Es la del 3 de <b>mayo</b>' });
    check('S21 trimestre: pide la factura en nombre del dueño', () => r.status === 200 && mails.length === 1 && mails[0].to[0] === 'tornillo@prov.es' && mails[0].reply_to === a.license.email && /88,40/.test(mails[0].subject) && /&lt;b&gt;/.test(mails[0].html) && !/COMPRA FERRETERIA/.test(mails[0].html));
    const req = DBQ.listRequests(a.id)[0], run = (x, recipe, at) => { DB.sweep(at); return Auto.runOne(x.license, DB.get(x.id, recipe), at); };
    const at = (d) => new Date(`${addDays(new Date().toISOString().slice(0, 10), d)}T10:00:00Z`);
    await run(a, 'ask_supplier', at(1)); const early = mails.length;
    await run(a, 'ask_supplier', at(8)); await run(a, 'ask_supplier', at(8)); const second = mails.length;
    await run(a, 'ask_supplier', at(16)); await run(a, 'ask_supplier', at(16)); const third = mails.length;
    check('S21 trimestre: insiste a la semana, dos veces como mucho, y para', () => early === 1 && second === 2 && third === 3 && /otra vez/.test(mails[1].html) && DBQ.getRequest(a.id, req.id).sent_count === 3 && !DB.isOn(a.id, 'ask_supplier'));
    r = await api(a, 'POST', '/requests', { movement_id: m1.id, email: 'tornillo@prov.es' });
    check('S21 trimestre: a la cuarta no se deja', () => r.status === 409 && mails.length === 3);
    await api(a, 'POST', '/requests', { movement_id: m2.id, email: 'otro@prov.es' });
    F.insertEntries(a.id, [expense({ invoice_date: q.from, party_name: 'Desconocido', invoice_number: 'D1', base: 45, vat_rate: 0, vat_amount: 0, total: 45 })]);
    await run(a, 'ask_supplier', at(8));
    r = await api(a, 'GET', `?q=${q.id}`);
    check('S21 trimestre: si la factura ya ha llegado, no insiste y deja de faltar', () => mails.length === 4 && r.data.missing.length === 1);
    const stopOther = (await api(b, 'POST', `/requests/${req.id}/stop`)).status, stopMine = (await api(a, 'POST', `/requests/${DBQ.requestFor(a.id, m2.id).id}/stop`)).status;
    check('S21 trimestre: dejar de insistir (solo lo propio)', () => stopOther === 404 && stopMine === 200 && !DB.isOn(a.id, 'ask_supplier'));

    /* Documentos */
    r = await raw(a, 'PUT', `/files/${e1}?name=${encodeURIComponent('../../factura ñ.pdf')}`, PDF);
    const f1 = DBQ.getFile(a.id, e1), disk = fs.readFileSync(path.join(Files.DIR, f1.disk_name));
    check('S21 trimestre: guarda el documento cifrado, con permisos cerrados y nombre limpio', () => r.status === 201 && !disk.includes('hola') && (fs.statSync(path.join(Files.DIR, f1.disk_name)).mode & 0o777) === 0o600 && (fs.statSync(Files.DIR).mode & 0o777) === 0o700 && !/[/\\]/.test(f1.name) && Files.read(a.id, f1).equals(PDF));
    const got = await raw(a, 'GET', `/files/${e1}`), other = [(await raw(b, 'GET', `/files/${e1}`)).status, (await raw(b, 'PUT', `/files/${e1}`, PDF)).status, (await raw(b, 'DELETE', `/files/${e1}`)).status];
    check('S21 trimestre: se descarga igual y siempre como archivo; otra cuenta no llega', () => got.body.equals(PDF) && /^attachment/.test(got.headers.get('content-disposition')) && got.headers.get('content-type') === 'application/octet-stream' && other.join() === '404,404,404');
    const badFiles = [(await raw(a, 'PUT', `/files/${e2}`, Buffer.from('<html><script>'))).status, (await raw(a, 'PUT', `/files/${e2}`, Buffer.alloc(Files.MAX_BYTES + 10, 1))).status, (await raw(a, 'PUT', `/files/${e2}`, Buffer.concat([PDF, Buffer.alloc(Files.MAX_BYTES + 5000)]))).status];
    check('S21 trimestre: no acepta otros tipos ni más de 4 MB', () => badFiles.join() === '415,413,413' && !DBQ.getFile(a.id, e2));
    getDB().prepare('UPDATE ledger_files SET bytes = ? WHERE license_id = ?').run(Files.QUOTA_BYTES, a.id);
    const full = (await raw(a, 'PUT', `/files/${e2}`, PDF)).status; getDB().prepare('UPDATE ledger_files SET bytes = ? WHERE license_id = ?').run(PDF.length, a.id);
    check('S21 trimestre: tope por cuenta', () => full === 409);
    await raw(a, 'PUT', `/files/${e1}?name=nueva.pdf`, PDF);
    check('S21 trimestre: cambiarlo no deja el anterior en el disco', () => !fs.existsSync(path.join(Files.DIR, f1.disk_name)) && DBQ.getFile(a.id, e1).name === 'nueva.pdf');

    /* Paquete y gestoría */
    D.saveBillingProfile(a.id, { legal_name: 'Taller Prueba SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid', province: 'Madrid' });
    const inv = S.issue({ license: a.license, body: { customer: { name: '=HYPERLINK("x")', tax_id: 'A58818501' }, lines: [{ description: 'Trabajo', quantity: 1, unit_price: 100, vat_rate: 21 }] } }).body;
    r = await raw(a, 'GET', `/package?q=${q.id}`);
    const z = unzip(r.body);
    check('S21 trimestre: el ZIP lleva el libro, las emitidas en PDF y las recibidas', () => r.status === 200 && z['LEEME.txt'] && z['libro_ingresos.csv'] && z['libro_gastos.csv'] && z[`facturas_emitidas/${inv.number}.pdf`].subarray(0, 5).toString() === '%PDF-' && Object.keys(z).some(k => /^facturas_recibidas\/.*Tornillo_T-1\.pdf$/.test(k) && z[k].equals(PDF)));
    check('S21 trimestre: el LEEME dice qué falta y el CSV no deja fórmulas', () => /PAGOS DEL BANCO SIN FACTURA \(1\)/.test(z['LEEME.txt']) && /SIN EL DOCUMENTO \(2\)/.test(z['LEEME.txt']) && z['libro_ingresos.csv'].toString().includes("'=HYPERLINK") && /121,00/.test(z['libro_gastos.csv']));
    r = await api(a, 'POST', '/send', { quarter: q.id });
    const badAdv = await api(a, 'PUT', '/advisor', { email: 'nada' });
    check('S21 trimestre: sin email de la gestoría no se envía', () => r.status === 409 && r.data.error === 'no_advisor' && badAdv.status === 400);
    await api(a, 'PUT', '/advisor', { email: 'gestor@ia.es', lang: 'es' }); mails.length = 0;
    db.upsertCompanyProfile(a.id, { company_name: 'Taller', lang: 'es' });
    r = await Promise.all([1, 2].map(() => api(a, 'POST', '/send', { quarter: q.id })));
    const token = () => /compartido\/([\w-]+)/.exec(mails[mails.length - 1].html)[1], t1 = token();
    check('S21 trimestre: manda el enlace una sola vez aunque se pulse dos', () => r.map(x => x.status).sort().join() === '200,409' && mails.length === 1 && mails[0].to[0] === 'gestor@ia.es' && DBQ.getAdvisor(a.id).email === 'gestor@ia.es');
    const pub = await saved.fetch(`${base}/api/shared/${t1}/package`), pz = unzip(Buffer.from(await pub.arrayBuffer()));
    check('S21 trimestre: la gestoría descarga el paquete sin cuenta', () => pub.status === 200 && Object.keys(pz).length === Object.keys(z).length && /noindex/.test(pub.headers.get('x-robots-tag')));
    const plain = require('../db/shares').createShareLink(a.id, { label: 'viejo', days: 30 });
    const noPack = (await call('GET', `/api/shared/${plain.token}/package`, {})).status;
    check('S21 trimestre: un enlace normal no da los documentos', () => noPack === 404);
    const later = () => getDB().prepare("UPDATE quarter_sends SET created_at = datetime('now', '-1 minute') WHERE license_id = ?").run(a.id);
    later(); await api(a, 'POST', '/send', { quarter: q.id }); later();
    const old = (await call('GET', `/api/shared/${t1}`, {})).status, fresh = (await call('GET', `/api/shared/${token()}`, {})).data;
    check('S21 trimestre: volver a enviar anula el enlace anterior', () => old === 404 && fresh.package_quarter === q.id && mails.length === 2);
    broken = true; r = await api(a, 'POST', '/send', { quarter: q.id }); broken = false;
    check('S21 trimestre: si el email falla, no cuenta como enviado', () => r.status === 502 && DBQ.listSends(a.id, q.id).length === 2);

    /* Recetas: con la fecha puesta en el plazo del trimestre anterior */
    const c = account(), when = new Date(`${addDays(prev.deadline, -5)}T10:00:00Z`);
    const movs = [prev.from, addDays(prev.from, 40), prev.to].map((date, i) => ({ date, amount: -10 - i, concept: `PROVEEDOR ${i}` }));
    Bank.importRows(c.id, movs, null);
    Auto.save(c.license, 'quarter_missing', { enabled: true }, null, when); Auto.save(c.license, 'quarter_send', { enabled: true, mode: 'auto' }, null, when);
    mails.length = 0;
    check('S21 trimestre: sin email de la gestoría, la automatización lo dice', () => Auto.issueOf(c.license, DB.get(c.id, 'quarter_send'), when)?.code === 'no_advisor');
    await run(c, 'quarter_missing', when); await run(c, 'quarter_missing', when);
    check('S21 trimestre: avisa una vez de lo que falta, con el plazo', () => mails.length === 1 && mails[0].subject === `Te faltan 3 facturas del ${prev.label}` && /PROVEEDOR 1/.test(mails[0].html));
    DBQ.setAdvisor(c.id, { email: 'gestor@ia.es', lang: 'es' }); mails.length = 0;
    await run(c, 'quarter_send', when); const wait = mails.length;
    for (const m of Bank.overview(c.id).movements) Bank.setState(c.license, m.id, 'ignore');
    await run(c, 'quarter_send', when); await run(c, 'quarter_send', when);
    check('S21 trimestre: lo envía solo cuando no falta nada, y una vez', () => wait === 0 && mails.length === 1 && /compartido/.test(mails[0].html) && DBQ.listSends(c.id, prev.id).length === 1);
    const d = account(); Bank.importRows(d.id, movs, null); DBQ.setAdvisor(d.id, { email: 'gestor@ia.es', lang: 'es' }); Auto.save(d.license, 'quarter_send', { enabled: true }, null, when); mails.length = 0;
    await run(d, 'quarter_send', new Date(`${addDays(prev.deadline, -2)}T10:00:00Z`));
    check('S21 trimestre: a 3 días del plazo pregunta aunque falten', () => DB.listRuns(d.id).filter(x => x.status === 'pending' && x.tool === 'auto_quarter_send').length === 1 && mails.length === 1);
    await run(d, 'quarter_send', new Date(`${addDays(prev.deadline, 2)}T10:00:00Z`));
    const sim = Auto.preview(d.license, 'quarter_missing', {}, when), sim2 = Auto.preview(b.license, 'quarter_send', {}, when);
    check('S21 trimestre: el ensayo dice cuándo y qué', () => sim.notes.some(x => x.code === 'q_missing' && x.n === 3) && sim.notes.some(x => x.code === 'q_when' && x.date) && sim2.notes[0].code === 'q_no_advisor');

    check('S21 trimestre: textos en los 6 idiomas', () => ['es', 'en', 'fr', 'de', 'it', 'pl'].every(l => {
      const x = [0, 1].map(stage => Mails.buildInvoiceRequest({ lang: l, party: 'P', from: { name: 'Yo', tax_id: 'B1', address: '' }, date: '2026-12-01', amount: 5, stage })), y = Mails.buildQuarterEmail({ lang: l, company: 'Yo', quarter: q, token: 't', expires: '2026-12-01 00:00:00', missing: 2 });
      const w = [true, false].map(covers => buildNoticeEmail({ lang: l, kind: 'quarter_missing', items: [{ number: '4T 2026', deadline: '2027-02-01', covers, n: 2, list: [] }] }));
      return NOTICE[l].quarter_missing && ACTIONS[l].auto_quarter_send && x[0].html !== x[1].html && [...x, y, ...w].every(m => m.subject && !/undefined|null|NaN|\{/.test(m.subject + m.html.replace(/<[^>]+>/g, '')));
    }));

    /* Borrado */
    const exp = await call('GET', '/api/me/export', { headers: { Authorization: `Bearer ${a.tok}` } });
    check('S21 trimestre: «descargar mis datos» lista documentos, peticiones y envíos', () => exp.data.quarter.documents.length === 1 && !exp.data.quarter.documents[0].disk_name && exp.data.quarter.requests.length === 2 && exp.data.quarter.advisor.email === 'gestor@ia.es');
    const p1 = path.join(Files.DIR, DBQ.getFile(a.id, e1).disk_name);
    F.deleteEntry(a.id, e1); Files.sweep();
    check('S21 trimestre: al borrar el apunte se borra su documento', () => !fs.existsSync(p1));
    await raw(a, 'PUT', `/files/${e2}`, PDF); const p2 = path.join(Files.DIR, DBQ.getFile(a.id, e2).disk_name);
    getDB().prepare("UPDATE ledger_files SET created_at = datetime('now', '-456 days') WHERE license_id = ?").run(a.id); Files.sweep();
    check('S21 trimestre: a los 15 meses se borra solo', () => !fs.existsSync(p2) && !DBQ.getFile(a.id, e2));
    await raw(a, 'PUT', `/files/${e2}`, PDF); const p3 = path.join(Files.DIR, DBQ.getFile(a.id, e2).disk_name);
    const { hashPassword } = require('../utils/password'); getDB().prepare('UPDATE licenses SET password_hash = ? WHERE id = ?').run(await hashPassword('clave-larga-1'), a.id);
    r = await call('DELETE', '/api/me', { body: { password: 'clave-larga-1' }, headers: { Authorization: `Bearer ${a.tok}` } });
    check('S21 trimestre: al borrar la cuenta se borran los documentos del disco', () => r.status === 200 && !fs.existsSync(p3) && DBQ.listFiles(a.id).length === 0);
  } finally { fs.rmSync(Files.DIR, { recursive: true, force: true }); global.fetch = saved.fetch; if (saved.key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = saved.key; }
};
