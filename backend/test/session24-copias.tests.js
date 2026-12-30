/**
 * test/session24-copias.tests.js — S24, pieza 6: copias fuera del servidor que duran, documentos incluidos, y restaurarlas.
 * Contra un almacén de mentira que habla como R2 (dos objetos por página, para que se note si no se pide la siguiente).
 */
'use strict';

module.exports = async function session24CopiasTests({ call, check, getDB }) {
  const crypto = require('crypto'), fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
  const { spawn } = require('child_process');
  const db = require('../db/database'), Files = require('../services/files'), Offsite = require('../scripts/offsite-backup'), R2 = require('../utils/r2');
  const { backupStatus, buildOpsReport } = require('../services/opsReport'), { purgeOld } = require('../db/retention');

  const store = new Map(); let broken = () => false, puts = [];
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x'), k = decodeURIComponent(u.pathname.replace(/^\/cubo\/?/, '')), body = [];
    req.on('data', d => body.push(d)).on('end', () => {
      if (!/^AWS4-HMAC-SHA256 /.test(req.headers.authorization || '') || broken(req.method, k)) { res.writeHead(500); return res.end('roto'); }
      if (req.method === 'PUT') { store.set(k, Buffer.concat(body)); puts.push(k); return res.end(); }
      if (req.method === 'DELETE') { store.delete(k); res.writeHead(204); return res.end(); }
      if (k) { if (!store.has(k)) { res.writeHead(404); return res.end(); } return res.end(store.get(k)); }
      const all = [...store.keys()].filter(x => x.startsWith(u.searchParams.get('prefix'))).sort(), from = Number((u.searchParams.get('continuation-token') || 'a&0').split('&')[1]), page = all.slice(from, from + 2), more = from + 2 < all.length;
      return res.end(`<R><IsTruncated>${more}</IsTruncated>${page.map(x => `<Contents><Key>${x}</Key><Size>${store.get(x).length}</Size></Contents>`).join('')}${more ? `<NextContinuationToken>a&amp;${from + 2}</NextContinuationToken>` : ''}</R>`);
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const ENV = { R2_ENDPOINT: `http://127.0.0.1:${server.address().port}`, R2_ACCOUNT_ID: 'x', R2_ACCESS_KEY_ID: 'x', R2_SECRET_ACCESS_KEY: 'x', R2_BUCKET: 'cubo', BACKUP_ENCRYPTION_KEY: 'ab'.repeat(32) };
  const old = Object.fromEntries(Object.keys(ENV).map(k => [k, process.env[k]])); Object.assign(process.env, ENV);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nokfi-copias-'));
  const keys = (p) => [...store.keys()].filter(k => k.startsWith(p)).sort();
  /** Copia de la BD de pruebas con el nombre de ese día, como hace backup-db.sh. */
  const night = async (day) => { const f = path.join(tmp, `nokfi-${day}-033001.db`); fs.rmSync(f, { force: true }); await getDB().backup(f); puts = []; return Offsite.backup(f); };
  let n = 0;
  const account = () => { n++; const id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'pro', 'active', 'x')").run(`S24K-BBBB-CCCC-${1000 + n}`, `s24k-${n}@example.com`).lastInsertRowid); return { id, tok: db.createSession(id, '203.0.113.7').token }; };
  const entry = (a) => Number(getDB().prepare("INSERT INTO ledger_entries (license_id, type, party_name, invoice_date, base, total) VALUES (?, 'expense', 'Proveedor', '2026-03-01', 1, 1)").run(a.id).lastInsertRowid);
  const doc = (a, text) => { const e = entry(a), r = Files.save(a.id, e, Buffer.from(`%PDF-1.4 ${text}`), 'f.pdf'); if (r.error) throw new Error(r.error); return { e, disk: getDB().prepare('SELECT disk_name d FROM ledger_files WHERE ledger_entry_id = ?').get(e).d }; };

  try {
    getDB().exec('DELETE FROM ledger_files; DELETE FROM uploads'); Files.sweep(); // los de otros bloques, si va la batería seguida
    const ana = account(), luis = account();
    const d1 = doc(ana, 'uno'), d2 = doc(ana, 'dos'), d3 = doc(luis, 'tres');

    /* ── 1. Cada noche una; la primera de cada semana y de cada mes se guarda más tiempo ── */
    const first = await night('20261230'); // miércoles
    check('S24C copias: la primera noche sube la diaria, la semanal y la mensual', () => first.weekly && first.monthly && !first.problems.length && ['db/', 'semanal/', 'mensual/'].every(p => keys(p).join() === `${p}nokfi-20261230-033001.db.gz.enc`));
    check('S24C copias: lo que sale del servidor va cifrado', () => [...store].filter(([k]) => !k.startsWith('documentos/')).every(([, v]) => v.subarray(0, 4).toString() === 'NKB1' && !v.includes('SQLite format') && !v.includes('s24k-')));
    const r2 = await night('20261231'), r3 = await night('20270101'), r4 = await night('20270104'), r5 = await night('20270105');
    check('S24C copias: la misma semana y el mismo mes no se repiten; el día 1 hay mensual y el lunes, semanal', () => !r2.weekly && !r2.monthly && !r3.weekly && r3.monthly && r4.weekly && !r4.monthly && !r5.weekly && !r5.monthly && keys('db/').length === 5 && keys('semanal/').length === 2 && keys('mensual/').length === 2);
    check('S24C copias: la semana es de lunes a domingo, también a caballo de dos años', () => Offsite.weekOf('nokfi-20270103-1') === '2026-12-28' && Offsite.weekOf('nokfi-20270104-1') === '2027-01-04' && Offsite.weekOf('nokfi-20261228-1') === '2026-12-28');
    broken = (m, k) => m === 'PUT' && k.startsWith('mensual/');
    const bad = await night('20270201'); broken = () => false; const next = await night('20270202');
    check('S24C copias: si falla la mensual, la diaria y la semanal suben, se dice, y se hace la noche siguiente', () => !bad.monthly && bad.weekly && bad.problems.length === 1 && /mensual/.test(bad.problems[0]) && store.has('db/nokfi-20270201-033001.db.gz.enc') && next.monthly && !next.problems.length && store.has('mensual/nokfi-20270202-033001.db.gz.enc'));
    broken = (m, k) => m === 'PUT' && k.startsWith('db/');
    const daily = await night('20270203').then(() => 'bien', e => e.message); broken = () => false;
    check('S24C copias: si falla la diaria, la noche entera cuenta como fallo', () => /500/.test(daily));
    check('S24C copias: al subir una mensual se baja, se abre y se cuenta; las demás noches, no', () => first.rehearsal.length === 3 && /mensual\/.*cuentas y \d+ apuntes/.test(first.rehearsal[1]) && /documento/.test(first.rehearsal[2]) && r2.rehearsal === null);
    check('S24C copias: no deja archivos sueltos junto a las copias', () => fs.readdirSync(tmp).every(f => /^nokfi-\d+-\d+\.db$/.test(f)));

    /* ── 2. Documentos: una sola vez, y se van cuando se borran en Nokfi ── */
    const dk = (d) => `documentos/${d.disk}`;
    check('S24C documentos: suben los tres, ya cifrados, y solo una vez', () => first.files.uploaded === 3 && first.files.total === 3 && [d1, d2, d3].every(d => store.get(dk(d)).equals(fs.readFileSync(path.join(Files.DIR, d.disk))) && !store.get(dk(d)).includes('PDF')) && r2.files.uploaded === 0);
    Files.remove(ana.id, d1.e); const d4 = doc(ana, 'cuatro'), gone = await night('20270204');
    check('S24C documentos: el que se borra en Nokfi se borra esa noche, y sube solo el nuevo', () => gone.files.removed === 1 && !store.has(dk(d1)) && gone.files.uploaded === 1 && store.has(dk(d4)) && store.has(dk(d2)) && !gone.problems.length);
    const away = `${Files.DIR}.fuera`; fs.renameSync(Files.DIR, away);
    const lost = await night('20270205');
    check('S24C documentos: si se pierde la carpeta del servidor, su copia no se toca y se avisa', () => lost.files.removed === 0 && [d2, d3, d4].every(d => store.has(dk(d))) && lost.problems.some(p => /3 documentos faltan en el servidor pero están en R2/.test(p)));
    const back = await Offsite.restoreFiles(Files.DIR);
    check('S24C documentos: se recuperan de la copia y se abren', () => back === 3 && Files.read(ana.id, { disk_name: d2.disk }).toString() === '%PDF-1.4 dos');
    fs.rmSync(away, { recursive: true, force: true });
    broken = (m, k) => k === dk(d4) || (m === 'PUT' && k.startsWith('documentos/'));
    const d5 = doc(luis, 'cinco'), half = await night('20270206'); broken = () => false;
    check('S24C documentos: si uno no sube, se avisa y sube la noche siguiente', () => half.problems.some(p => /1 documentos no se han podido subir/.test(p)) && !store.has(dk(d5)));
    await night('20270207'); store.delete(dk(d5)); fs.unlinkSync(path.join(Files.DIR, d5.disk)); store.set('documentos/' + 'f'.repeat(32), Buffer.from('x'));
    const odd = await night('20270208');
    check('S24C documentos: dice si uno no está en ningún sitio o si sobra', () => odd.problems.some(p => /1 documentos no están ni en el servidor ni en R2/.test(p)) && odd.problems.some(p => /1 documentos de R2 ya no son de nadie/.test(p)) && store.has('documentos/' + 'f'.repeat(32)));
    store.delete('documentos/' + 'f'.repeat(32));

    /* ── 3. Quien borró su cuenta no vuelve al restaurar una copia de antes ── */
    db.setPasswordHash(ana.id, require('../utils/password').hashPassword('clave-larga-1'));
    const out = await call('DELETE', '/api/me', { body: { password: 'clave-larga-1' }, headers: { Authorization: `Bearer ${ana.tok}` } });
    const erased = await night('20270209');
    check('S24C cuentas borradas: esa noche se van sus documentos', () => out.status === 200 && erased.files.removed === 2 && !store.has(dk(d2)) && !store.has(dk(d4)) && store.has(dk(d3)));
    check('S24C cuentas borradas: se guarda solo el número y la fecha, cifrado', () => { const l = JSON.parse(Offsite.decrypt(store.get('borradas/cuentas.enc'))), mine = l.filter(x => x.id === ana.id); return mine.length === 1 && Object.keys(mine[0]).sort().join() === 'at,id' && !store.get('borradas/cuentas.enc').includes('"id"'); });
    await night('20270210');
    check('S24C cuentas borradas: sin cambios no se vuelve a subir la lista', () => !puts.includes('borradas/cuentas.enc'));
    // La restauración, como la hace una persona: otro proceso y un archivo nuevo.
    const cli = (...args) => new Promise((resolve) => { const c = spawn(process.execPath, [path.join(__dirname, '../scripts/offsite-backup.js'), ...args], { env: { ...process.env, DB_PATH: process.env.DB_PATH } }); let t = ''; c.stdout.on('data', d => { t += d; }); c.stderr.on('data', d => { t += d; }); c.on('close', code => resolve({ code, t })); });
    const target = path.join(tmp, 'restaurada.db'), done = await cli('--restore', 'mensual/nokfi-20261230-033001.db.gz.enc', target);
    const Database = require('better-sqlite3'), read = (f, fn) => { const x = new Database(f); try { return fn(x); } finally { x.close(); } };
    check('S24C restaurar: la copia vieja vuelve con Luis y sin Ana, que borró su cuenta después', () => done.code === 0 && read(target, x => x.pragma('integrity_check', { simple: true }) === 'ok' && x.prepare('SELECT COUNT(*) c FROM licenses WHERE id = ?').get(luis.id).c === 1
      && x.prepare('SELECT COUNT(*) c FROM licenses WHERE id = ?').get(ana.id).c === 0 && x.prepare('SELECT COUNT(*) c FROM ledger_entries WHERE license_id = ?').get(ana.id).c === 0 && x.prepare('SELECT COUNT(*) c FROM ledger_entries WHERE license_id = ?').get(luis.id).c === 1));
    check('S24C restaurar: en la copia sí estaba (si no, la prueba no probaría nada)', () => { const f = path.join(tmp, 'cruda.db'); fs.writeFileSync(f, Offsite.decrypt(store.get('mensual/nokfi-20261230-033001.db.gz.enc'))); return read(f, x => x.prepare('SELECT COUNT(*) c FROM licenses WHERE id = ?').get(ana.id).c === 1); });
    const again = await cli('--restore', 'latest', target);
    check('S24C restaurar: no pisa un archivo que ya existe', () => again.code === 1 && /ya existe/.test(again.t));
    store.set('borradas/cuentas.enc', Offsite.encrypt(Buffer.from(JSON.stringify([{ id: luis.id, at: '2020-01-01 00:00:00' }]))));
    const later = path.join(tmp, 'otra.db'), reused = await cli('--restore', 'latest', later);
    check('S24C restaurar: si ese número es ahora de una cuenta más nueva, no la borra', () => reused.code === 0 && read(later, x => x.prepare('SELECT COUNT(*) c FROM licenses WHERE id = ?').get(luis.id).c === 1));
    broken = (m, k) => k.startsWith('borradas/'); const none = path.join(tmp, 'nada.db'), unsure = await cli('--restore', 'latest', none); broken = () => false;
    check('S24C restaurar: si no se puede saber qué cuentas se borraron, no restaura', () => unsure.code === 1 && !fs.existsSync(none));
    const pages = await R2.list('db/');
    check('S24C listar: todas las páginas, y «latest» es la última', () => pages.length === keys('db/').length && pages.length > 6 && pages[pages.length - 1].key === 'db/nokfi-20270210-033001.db.gz.enc');

    /* ── 4. El informe diario lo dice, y lo apuntado caduca ── */
    const dir = path.join(__dirname, '../db/backups'), f = path.join(dir, 'offsite.json'), was = fs.existsSync(f) ? fs.readFileSync(f) : null;
    fs.mkdirSync(dir, { recursive: true });
    const copy = path.join(dir, 'nokfi-20990101-000000.db'); fs.writeFileSync(copy, 'x');
    try {
      fs.writeFileSync(f, JSON.stringify({ problems: ['copia mensual en R2: roto'], files: { total: 7, bytes: 9 * 1024 ** 3 }, rehearsal: null }));
      const st = backupStatus(), rep = buildOpsReport(new Date());
      check('S24C informe: avisa de lo que falló y de que se acaba el sitio gratis', () => st.problems.length === 2 && rep.alerts.some(a => /mensual en R2: roto/.test(a)) && rep.alerts.some(a => /9\.0 GB/.test(a)) && /7 documentos/.test(st.text));
    } finally { fs.rmSync(copy, { force: true }); if (was) fs.writeFileSync(f, was); else fs.rmSync(f, { force: true }); }
    getDB().prepare("INSERT INTO deleted_accounts VALUES (900001, datetime('now', '-401 days')), (900002, datetime('now', '-399 days'))").run();
    getDB().prepare("INSERT INTO deleted_files VALUES ('viejo', datetime('now', '-91 days')), ('nuevo', datetime('now', '-89 days'))").run();
    purgeOld();
    check('S24C plazos: las cuentas borradas se olvidan a los 400 días y los documentos, a los 90', () => getDB().prepare('SELECT license_id i FROM deleted_accounts WHERE license_id > 900000').all().map(r => r.i).join() === '900002' && getDB().prepare("SELECT disk_name n FROM deleted_files WHERE disk_name IN ('viejo', 'nuevo')").all().map(r => r.n).join() === 'nuevo');
  } finally {
    server.close(); fs.rmSync(tmp, { recursive: true, force: true });
    for (const [k, v] of Object.entries(old)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
};
