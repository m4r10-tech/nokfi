/**
 * test/session24-caidas.tests.js — S24, bloque 1: que nadie pueda tirar Nokfi.
 *   · Un texto o un archivo enorme o raro no deja el servidor sin contestar (correos, etiquetas, XML, logos).
 *   · Ninguna ruta puede cerrar el proceso, y si algo se escapa, se apunta y la app sigue.
 *   · Los PDF y los XML se abren en otro proceso, con tiempo, memoria y turnos: si uno se atasca o se infla, solo falla ese.
 *   · El ZIP del trimestre se manda según se hace, uno por cuenta.
 *   · Sin sesión ni clave no se lee un cuerpo grande, y quien se pasa del límite no hace leer ninguno.
 *   · Una petición mal escrita es un 4xx, no un fallo del servidor.
 */
'use strict';

const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const childProcess = require('child_process');

const wait = (ms) => new Promise(r => setTimeout(r, ms));
/** { out, ms }: lo que devuelve y lo que tarda. */
const timed = async (fn) => { const t = Date.now(), out = await fn(); return { out, ms: Date.now() - t }; };
const FAST = 400; // sin el arreglo, cada uno de estos casos pasa de un segundo

/** PDF mínimo de una página con ese contenido (comprimido). */
function pdf(content) {
  const z = zlib.deflateSync(content), parts = [], at = []; let size = 0;
  const add = (b) => { parts.push(Buffer.from(b)); size += b.length; };
  const obj = (dict, stream) => { at.push(size); add(`${at.length} 0 obj\n${dict}\n`); if (stream) { add('stream\n'); add(stream); add('\nendstream\n'); } add('endobj\n'); };
  add('%PDF-1.4\n');
  obj('<< /Type /Catalog /Pages 2 0 R >>');
  obj('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>');
  obj(`<< /Length ${z.length} /Filter /FlateDecode >>`, z);
  obj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const xref = size;
  add(`xref\n0 6\n0000000000 65535 f \n${at.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer << /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return Buffer.concat(parts).toString('base64');
}
const invoicePdf = pdf('BT /F1 12 Tf 50 700 Td (Factura F-7 de Uno SL a Dos SL: base 100, IVA 21, total 121 euros) Tj ET');

module.exports = async function session24CaidasTests({ call, check, getDB }) {
  const app = require('../server'), db = require('../db/database'), { createApiKey } = require('../db/apikeys');
  const Reader = require('../services/documentReader'), E = require('../services/einvoice'), { pdfText } = require('../utils/pdfText'), { turns } = require('../utils/turns');
  const X = require('./fixtures/einvoices');
  const port = Number(process.env.PORT);
  let n = 0;
  const account = (plan = 'pro') => {
    n++;
    const id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, ?, 'active', 'x')").run(`S24C-BBBB-CCCC-${1000 + n}`, `s24c-${n}@example.com`, plan).lastInsertRowid);
    db.upsertCompanyProfile(id, { company_name: 'Taller', lang: 'es' });
    return { id, license: db.getLicenseById(id), session: db.createSession(id, crypto.randomBytes(8).toString('hex')).token, key: createApiKey(id, 'prueba', { mode: 'test' }).key };
  };
  /** Petición a mano. `half`: anuncia el cuerpo entero y solo manda el principio; se espera la respuesta sin mandar el resto. `late`: bytes que llegan un momento después. */
  function send(method, p, { to = port, auth, headers = {}, body = Buffer.alloc(0), half = false, late = null, ms = 5000 } = {}) {
    return new Promise((resolve) => {
      const h = { 'Content-Type': 'application/json', 'Content-Length': body.length + (late ? late.length : 0), ...(auth ? { Authorization: `Bearer ${auth}` } : {}), ...headers }, t = Date.now();
      const r = http.request({ host: '127.0.0.1', port: to, path: p, method, headers: h, agent: false }, (res) => {
        const parts = []; res.on('data', d => parts.push(d)); res.on('error', () => {});
        const end = (cut) => { const b = Buffer.concat(parts); let json = null; try { json = JSON.parse(b); } catch { /* no es JSON */ } r.destroy(); resolve({ status: res.statusCode, headers: res.headers, body: b, json, cut, ms: Date.now() - t }); };
        res.on('end', () => end(false)); res.on('aborted', () => end(true));
      });
      r.on('error', (e) => resolve({ status: 0, error: e.message, ms: Date.now() - t }));
      r.setTimeout(ms, () => { r.destroy(); resolve({ status: 'sin respuesta', ms: Date.now() - t }); });
      if (half) { r.flushHeaders(); r.write(body.subarray(0, 100)); } else if (late) { r.write(body); setTimeout(() => r.end(late), 100); } else r.end(body);
    });
  }
  const json = (o) => Buffer.from(JSON.stringify(o));
  const healthy = async () => (await send('GET', '/api/health', { ms: 3000 })).status === 200;
  const A = account(), B = account(), C = account();

  /* ── Correos larguísimos ── */
  {
    const { isEmail } = require('../utils/email'), before = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const normal = ['a@b.co', 'nombre.apellido+x@sub.dominio.es', 'ñ@ñ.es', 'a@b', '@b.co', 'a b@c.d', 'a@b@c.d', '', 'a@b.', `${'a'.repeat(248)}@b.co`];
    check('S24 correos: los normales valen o no valen igual que antes; más de 254 caracteres, no', () => normal.every(e => isEmail(e) === before.test(e)) && isEmail(normal[9].slice(0, 254)) === (normal[9].length <= 254) && !isEmail(`${'a'.repeat(250)}@b.co`) && !isEmail(null) && !isEmail(['a@b.co']));
    const long = `a@${'.'.repeat(40000)}@`, body = { email: long, license_key: 'AAAA-BBBB-CCCC-DDDD', password: 'Una-clave-1', code: '123456', plan: 'mini' };
    const routes = [['POST', '/api/auth/activate'], ['POST', '/api/auth/login'], ['POST', '/api/auth/request-password-reset'], ['POST', '/api/auth/request-recovery'], ['POST', '/api/auth/verify-recovery-otp'], ['POST', '/api/payments/stripe/create-checkout'], ['POST', '/api/admin/licenses', process.env.ADMIN_SECRET], ['PUT', `/api/admin/licenses/${A.id}`, process.env.ADMIN_SECRET]];
    const slow = [];
    for (const [method, p, auth] of routes) { const r = await send(method, p, { auth, body: json(body) }); if (r.status !== 400 || r.ms > FAST) slow.push(`${p}: ${r.status}, ${r.ms} ms`); }
    check(`S24 correos: uno de 40 000 caracteres se rechaza al momento en las ${routes.length} rutas que piden un correo ${slow.join(' · ')}`, () => !slow.length);
  }

  /* ── Etiquetas, XML y logos ── */
  {
    const { clean } = require('../services/ai/prompts'), before = (v, max = 600) => String(v ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
    const texts = ['Hola', ' a  <b>b</b>\n c ', 'x < y y z > w', '<p>uno</p><script>dos</script>', '<', '>', '<>', 'a<b', 'a>b', '<<b>>', '<a href="x>y">z</a>', 'fin <sin cerrar', '<b>uno</b> y <otro', null, undefined, 12, 'ñ'.repeat(700)];
    const big = await timed(() => clean('<'.repeat(50000)));
    check(`S24 textos de la IA: se limpian igual que antes, y uno enorme no para el servidor (${big.ms} ms)`, () => texts.every(v => clean(v) === before(v)) && big.out === '<'.repeat(600) && big.ms < FAST);

    const { sniff } = require('../services/files'), xml = '<?xml version="1.0"?><a/>', bom = '\ufeff';
    const good = [xml, `${bom}${xml}`, ` \r\n\t${xml}`, `${bom}\n ${xml}`], bad = [`a${xml}`, '<a/>', '<html>', `${bom}${bom}`, ''];
    const odd = await timed(() => sniff(Buffer.from(`${bom.repeat(29)}x`)));
    check(`S24 documentos: un XML se reconoce con marca BOM, espacios o sin nada delante, y uno raro no para el servidor (${odd.ms} ms)`, () => good.every(s => sniff(Buffer.from(s)) === 'application/xml') && bad.every(s => sniff(Buffer.from(s)) === null) && odd.out === null && odd.ms < FAST);

    const Cl = require('../services/oauth/clients');
    const logos = {
      'svg.svg': '<svg xmlns="http://www.w3.org/2000/svg"></svg>', 'xml.svg': '<?xml version="1.0"?>\n<svg></svg>', 'comentado.svg': '<?xml version="1.0"?><!-- uno --> <!-- dos -->\n<!DOCTYPE svg PUBLIC "x"><svg width="1"></svg>', 'bom.svg': `${bom}<!-- a -->\n<SVG></SVG>`,
      'html.svg': '<!-- a --><html><svg></svg></html>', 'abierto.svg': '<!-- sin cerrar <svg></svg>', 'texto.svg': 'hola <svg></svg>', 'raro.svg': `${'<!---->'.repeat(29)}x`
    };
    Cl.setFetcherForTests(async (url) => ({ status: 200, headers: { 'content-type': 'image/svg+xml' }, body: Buffer.from(logos[url.split('/').pop()]) }));
    const seen = {}; let ms = 0;
    try { for (const name of Object.keys(logos)) { const r = await timed(() => Cl.fetchLogo(`https://logos.example/${name}`)); seen[name] = !!r.out; ms = Math.max(ms, r.ms); } } finally { Cl.setFetcherForTests(null); }
    check(`S24 logos: los SVG de siempre siguen valiendo, y uno lleno de comentarios no para el servidor (${ms} ms)`, () => Object.entries(seen).map(([k, v]) => `${k}:${v}`).join() === 'svg.svg:true,xml.svg:true,comentado.svg:true,bom.svg:true,html.svg:false,abierto.svg:false,texto.svg:false,raro.svg:false' && ms < FAST);
  }

  /* ── Ninguna ruta puede cerrar el proceso ── */
  {
    const safe = require('../utils/safeRoute'), wrapped = String(safe(() => {}));
    const errors = []; await safe(async () => { throw new Error('a'); })({}, {}, e => errors.push(e.message)); await safe(() => { throw new Error('b'); })({}, {}, e => errors.push(e.message));
    // Se llama a cada función de cada ruta y lo primero que toca, de la petición o de la respuesta, falla. O el error salta al momento
    // (Express lo recoge) o lo recoge ella: nunca se queda en una promesa rota.
    function trap() {
      let failed = false; const fail = () => { if (!failed) { failed = true; throw new Error('a propósito'); } }, stub = new Proxy(() => {}, { get: (_t, k) => (k === 'then' || typeof k === 'symbol' ? undefined : stub), apply: () => stub });
      return new Proxy({}, { get: () => { fail(); return stub; }, set: () => { fail(); return true; } });
    }
    const loose = []; let total = 0, covered = 0;
    async function walk(stack, where) {
      for (const layer of stack) {
        const at = `${where}${layer.route ? layer.route.path : ''}`;
        if (layer.route) { await walk(layer.route.stack, `${at} `); continue; }
        if (layer.handle.stack) { await walk(layer.handle.stack, `${at}${layer.regexp?.source.replace(/\\\/\?\(\?=\\\/\|\$\)|[\\^]/g, '') || ''}`); continue; }
        if (layer.handle.length > 3) continue;
        total++;
        if (String(layer.handle) === wrapped) { covered++; continue; } // envuelta: ya recoge lo suyo
        let out; try { const x = trap(); out = layer.handle(x, x, () => {}); } catch { continue; }
        if (typeof out?.then !== 'function') continue;
        const broken = await Promise.race([out.then(() => null, e => e), wait(500).then(() => new Error('no termina'))]);
        if (broken) loose.push(`${layer.method?.toUpperCase() || 'USE'} ${at.trim()}: ${broken.message}`);
      }
    }
    await walk(app._router.stack, '');
    check(`S24 rutas: ninguna de las ${total} funciones deja un error sin recoger (${covered} van con safeRoute) ${loose.join(' · ')}`, () => !loose.length && total > 400 && covered > 50 && errors.join() === 'a,b');
  }

  /* ── Peticiones mal escritas ── */
  {
    const Account = require('../routes/account'), record = Account.recordError, noted = []; Account.recordError = (e) => noted.push(e.message);
    const gz = zlib.gzipSync(json({ email: 'a@b.co' }));
    const r = [
      await send('GET', '/api/shared/%'), await send('GET', '/api/v1/jobs/%E0%A4%A', { auth: A.key }),
      await send('POST', '/api/auth/login', { body: json({}), headers: { 'Content-Encoding': 'x-otra' } }),
      await send('POST', '/api/auth/login', { body: Buffer.from('esto no es gzip'), headers: { 'Content-Encoding': 'gzip' } }),
      await send('POST', '/api/auth/login', { body: json({}), headers: { 'Content-Type': 'application/json; charset=x-otra' } }),
      await send('POST', '/api/auth/login', { body: Buffer.from('{mal') }),
      await send('POST', '/api/auth/login', { body: gz, headers: { 'Content-Encoding': 'gzip' } })
    ];
    check('S24 mal escrito: dirección rota 400, compresión o juego de letras que no se admite 415, compresión rota 400, y sin apuntarlo como fallo', () => r.map(x => `${x.status} ${x.json?.error}`).join() === '400 invalid_request,400 invalid_request,415 unsupported_media_type,400 invalid_request,415 unsupported_media_type,400 invalid_json,400 invalid_input' && !noted.length);
    // Un 4xx de un servicio de fuera no es culpa de quien pide: sigue siendo un 500, y apuntado.
    const last = app._router.stack.at(-1).handle, res = { status(s) { this.code = s; return this; }, json(b) { this.sent = b; } }, log = console.error; console.error = () => {};
    try { last(Object.assign(new Error('Stripe dice que no'), { status: 404 }), { path: '/api/x' }, res, () => {}); } finally { console.error = log; Account.recordError = record; }
    check('S24 mal escrito: un fallo de verdad sigue siendo un 500 y queda apuntado', () => last.length === 4 && res.code === 500 && res.sent.error === 'internal_error' && noted.join() === 'Stripe dice que no');
  }

  /* ── Los cuerpos grandes ── */
  {
    const big = json({ type: 'x', operation: 'x', files: [], relleno: 'x'.repeat(3 * 1024 * 1024) }), huge = Buffer.concat([Buffer.from('{"a":"'), Buffer.alloc(9.5 * 1024 * 1024, 120), Buffer.from('"}')]);
    const paths = ['/api/ai/analyze', '/api/v1/invoices/extract', '/api/mcp', '/api/dev/playground'];
    const ghost = [];
    for (const p of paths) for (const auth of [undefined, 'inventada', 'nk_live_inventada']) ghost.push(await send('POST', p, { auth, body: big, half: true, ms: 2000 }));
    check(`S24 cuerpos: sin una sesión o una clave que exista, 401 sin leer el cuerpo [${ghost.map(r => r.status).join()}]`, () => ghost.every(r => r.status === 401));
    const mine = [await send('POST', paths[0], { auth: A.session, body: big }), await send('POST', paths[1], { auth: A.key, body: big }), await send('POST', paths[2], { auth: A.key, body: json({ jsonrpc: '2.0', id: 1, method: 'ping', params: { relleno: 'x'.repeat(3 * 1024 * 1024) } }), headers: { Accept: 'application/json, text/event-stream' } }), await send('POST', paths[3], { auth: A.session, body: big })];
    check(`S24 cuerpos: con ella, 3 MB entran como siempre [${mine.map(r => `${r.status} ${r.json?.error || ''}`.trim()).join()}]`, () => mine[1].json?.error === 'invalid_input' && mine[2].status === 200 && mine[3].json?.error === 'invalid_operation' && mine.every(r => r.status !== 413 && r.status !== 401));
    const over = [await send('POST', paths[1], { auth: A.key, body: huge }), await send('PUT', '/api/profile', { auth: A.session, body: big }), await send('POST', '/api/auth/login', { body: big })];
    check('S24 cuerpos: los topes son los de siempre, 9 MB ahí y 2 MB en el resto', () => over.every(r => r.status === 413 && r.json.error === 'payload_too_large'));
  }

  /* ── Leer documentos en otro proceso ── */
  {
    const fork = childProcess.fork, kids = [], limits = { ...Reader.LIMITS };
    for (const c of Reader._idle) c.kill('SIGKILL'); // los que hayan dejado abiertos otras pruebas
    while (Reader._idle.size) await wait(10);
    childProcess.fork = (...a) => { const c = fork(...a); kids.push({ c, env: a[2].env }); return c; };
    const direct = async (f, name, mime) => { try { return (await E.readStructured(f, name, mime)) || (mime === 'application/pdf' && f.data ? { text: await pdfText(f.data) } : null); } catch { return 'ilegible'; } };
    const reader = (f, name, mime, owner = A.id, bytes) => Reader.read(f, name, mime, { owner, bytes }).catch(e => (e.code === 'busy' ? 'sin sitio' : 'ilegible'));
    const extract = (who, files) => call('POST', '/api/v1/invoices/extract', { auth: who.key, body: { files } });
    const PDF = { name: 'f.pdf', mime: 'application/pdf', data: invoicePdf }, alive = () => kids.filter(k => k.c.exitCode === null && k.c.signalCode === null);
    try {
      const docs = [
        [{ text: X.facturae }, 'a.xml', ''], [{ data: X.b64(X.ubl) }, 'a.xml', 'application/xml'], [{ data: X.b64(X.ublCredit) }, 'a.xsig', ''], [{ data: X.b64(X.cii) }, 'a', 'text/xml'],
        [{ data: X.pdfWithAttachment('factur-x.xml', X.cii).toString('base64') }, 'fx.pdf', 'application/pdf'], [{ data: invoicePdf }, 'f.pdf', 'application/pdf'], [{ data: pdf('') }, 'vacio.pdf', 'application/pdf'],
        [{ data: X.b64('no soy un PDF') }, 'f.pdf', 'application/pdf'], [{ text: '<?xml version="1.0"?><a><b></a>' }, 'a.xml', ''], [{ text: '<?xml version="1.0"?><a/>' }, 'a.xml', ''],
        [{ data: 'AAAA' }, 'a.jpg', 'image/jpeg'], [{ text: 'Factura 7' }, 'a.txt', ''], [{ data: '' }, 'a.pdf', 'application/pdf'], [{}, 'a', ''], [null, 'a', '']
      ];
      const same = [];
      for (const [f, name, mime] of docs) { const x = JSON.stringify(await reader(f, name, mime)), y = JSON.stringify(await direct(f, name, mime)); if (x !== y) same.push(`${name}: ${x} / ${y}`.slice(0, 200)); }
      check(`S24 lector: lee lo mismo que antes (${docs.length} documentos: Facturae, UBL, CII, Factur-X, PDF, rotos, fotos y textos) ${same.join(' · ')}`, () => !same.length);
      check('S24 lector: un solo proceso para todos, y sin ninguna variable de entorno (no hay secretos a su alcance)', () => kids.length === 1 && Object.keys(kids[0].env).length === 0);

      // Se atasca: se para el lector a propósito. Los demás ni se enteran.
      Reader.LIMITS.timeMs = 700;
      kids[0].c.kill('SIGSTOP');
      const stuck = extract(A, [PDF]); await wait(100);
      const [health, other] = [await timed(healthy), await extract(B, [PDF])], bad = await stuck; await wait(50);
      check(`S24 lector: si un documento lo atasca, ese da «no se ha podido leer», y mientras la app contesta (${health.ms} ms) y otra cuenta lee los suyos`, () => bad.status === 400 && bad.data.errors[0].error === 'unreadable_file' && health.out && health.ms < FAST && other.status === 200 && kids[0].c.signalCode === 'SIGKILL');
      Reader.LIMITS.timeMs = limits.timeMs;
      const after = await extract(A, [PDF]);
      check('S24 lector: el siguiente de la misma cuenta se lee bien', () => after.status === 200 && after.data.invoices.length === 1);

      // Se infla: 600 KB que por dentro son 600 MB.
      const bomb = pdf(Buffer.alloc(600 * 1024 * 1024, 32)), rss = process.memoryUsage.rss(); let peak = 0, worst = 0, last = Date.now();
      const beat = setInterval(() => { const now = Date.now(); worst = Math.max(worst, now - last - 20); last = now; peak = Math.max(peak, process.memoryUsage.rss()); }, 20);
      const inflated = await extract(A, [{ ...PDF, data: bomb }, PDF]); clearInterval(beat);
      check(`S24 lector: si un documento se infla, solo falla ese; la app no gasta memoria (${Math.max(0, Math.round((peak - rss) / 1048576))} MB) ni se para (${worst} ms)`, () => inflated.status === 200 && inflated.data.errors.length === 1 && inflated.data.errors[0].error === 'unreadable_file' && inflated.data.invoices.length === 1 && peak - rss < 150 * 1048576 && worst < FAST);
      // Se cierra a mitad (falta memoria en el servidor, o lo cierra Linux).
      for (const k of alive()) k.c.kill('SIGSTOP');
      const gone = reader(PDF, 'f.pdf', 'application/pdf'); await wait(50); for (const k of alive()) k.c.kill('SIGKILL');
      const [x, y] = [await gone, await reader(PDF, 'f.pdf', 'application/pdf')];
      check('S24 lector: si se cierra a mitad de un documento, falla ese y se abre otro para el siguiente', () => x === 'ilegible' && /Factura F-7/.test(y.text));

      const many = (k) => X.facturae.replace(/<Invoice>[\s\S]*<\/Invoice>/, (one) => one.repeat(k));
      const [max, ...over] = [await extract(A, [{ name: 'a.xml', text: many(500) }]), await extract(A, [{ name: 'a.xml', text: many(501) }]), await extract(A, [{ name: 'a.xml', text: many(1500) }])]; // con 1500, antes: medio minuto parado
      check('S24 lector: 500 facturas en un archivo entran; con más, dice que lo dividan', () => max.status === 200 && max.data.invoices.length === 500 && over.every(r => r.status === 400 && r.data.errors[0].error === 'unreadable_file' && /más de 500 facturas/.test(r.data.errors[0].message)));

      // Lo que espera ocupa memoria en la app: cada cuenta tiene un tope, y no cuenta para las demás.
      Reader.LIMITS.accountBytes = 1000;
      const [first, second, neighbour] = await Promise.all([reader(PDF, 'f.pdf', 'application/pdf', A.id, 900), reader(PDF, 'f.pdf', 'application/pdf', A.id, 900), reader(PDF, 'f.pdf', 'application/pdf', B.id, 900)]);
      Reader.LIMITS.accountBytes = limits.accountBytes; Reader.LIMITS.totalBytes = 1000;
      const [mine, theirs] = await Promise.all([reader(PDF, 'f.pdf', 'application/pdf', A.id, 900), reader(PDF, 'f.pdf', 'application/pdf', B.id, 900)]);
      const alone = await reader(PDF, 'f.pdf', 'application/pdf', A.id, 900);
      Reader.LIMITS.totalBytes = limits.totalBytes;
      check('S24 lector: lo que espera turno tiene un tope por cuenta y otro entre todas, y al acabar se libera', () => !!first.text && second === 'sin sitio' && !!neighbour.text && !!mine.text && theirs === 'sin sitio' && !!alone.text);
      Reader.LIMITS.accountBytes = 1;
      const full = await extract(A, [PDF]); Reader.LIMITS.accountBytes = limits.accountBytes;
      check('S24 lector: sin sitio, lo dice y pide que se envíe otra vez', () => full.status === 400 && full.data.errors[0].error === 'unreadable_file' && /muchos documentos a la vez/.test(full.data.errors[0].message));

      const burst = await Promise.all(Array.from({ length: 12 }, (_, i) => extract([A, B, C][i % 3], [PDF, { name: 'a.xml', text: X.facturae }])));
      check('S24 lector: 24 documentos de 3 cuentas a la vez se leen todos, con dos procesos como mucho', () => burst.every(r => r.status === 200 && r.data.invoices.length === 2) && alive().length <= 2);
      Reader.LIMITS.idleMs = 50; await Promise.all([reader(PDF, 'f.pdf', 'application/pdf', A.id), reader(PDF, 'f.pdf', 'application/pdf', B.id)]); await wait(400);
      check('S24 lector: sin nada que leer, se cierran solos', () => alive().length === 0);
    } finally { childProcess.fork = fork; Object.assign(Reader.LIMITS, limits); for (const k of alive()) k.c.kill('SIGKILL'); }
  }

  /* ── Turnos ── */
  {
    const turn = turns({ total: 2, waitMs: 150 }), log = []; let now = 0, most = 0;
    const job = (owner, name, ms) => turn(owner, async () => { now++; most = Math.max(most, now); log.push(name); await wait(ms); now--; return name; });
    const done = await Promise.all([job(1, 'a1', 30), job(1, 'a2', 5), job(2, 'b1', 10), job(3, 'c1', 5)]);
    check('S24 turnos: uno por cuenta, dos en total y por orden de llegada, sin que una cuenta frene a otra', () => done.join() === 'a1,a2,b1,c1' && log.join() === 'a1,b1,c1,a2' && most === 2);
    const one = turns({ total: 1, waitMs: 5000 }), seq = []; await Promise.all([['a', 1], ['a', 2], ['a', 3], ['b', 1], ['c', 1]].map(([o, i]) => one(o, async () => { seq.push(o + i); await wait(2); })));
    check('S24 turnos: una cuenta con muchos en cola no se pone delante de las demás', () => seq.join() === 'a1,b1,c1,a2,a3');
    const slow = job(1, 'lento', 400), late = await job(1, 'tarde', 1).catch(e => e.code), broken = await turn(2, async () => { throw new Error('roto'); }).catch(e => e.message), next = await job(2, 'sigue', 1);
    await slow;
    check('S24 turnos: quien espera demasiado lo sabe, y un fallo deja libre el turno', () => late === 'busy' && broken === 'roto' && next === 'sigue');
  }

  /* ── El ZIP del trimestre ── */
  {
    const Q = require('../services/quarter'), DBQ = require('../db/quarter'), Files = require('../services/files'), F = require('../db/finance'), Shares = require('../db/shares'), { zip, zipWriter } = require('../utils/zip');
    const files = [{ name: 'LEEME.txt', data: 'á\r\n' }, { name: 'ñ/b.pdf', data: Buffer.from('%PDF-1.4') }, { name: 'c.csv', data: 'a;b' }], day = new Date('2026-12-28T10:30:00Z');
    check('S24 ZIP: el de siempre sale igual, byte a byte', () => crypto.createHash('sha256').update(zip(files, day)).digest('hex') === '23446193ebe60b6bea9f63c4e4238e0c33747019ce36e37d5b99f8fb920169bd');
    const names = (b) => { const out = []; let at = b.readUInt32LE(b.length - 6); for (let i = b.readUInt16LE(b.length - 12); i > 0; i--) { const l = b.readUInt16LE(at + 28), off = b.readUInt32LE(at + 42); out.push(b.subarray(at + 46, at + 46 + l).toString()); if (b.readUInt32LE(off) !== 0x04034b50 || !b.subarray(off + 30, off + 30 + l).equals(b.subarray(at + 46, at + 46 + l))) out.push('MAL COLOCADO'); at += 46 + l; } return out; };
    const w = zipWriter(day), parts = [...w.add(files[1]), ...w.add(files[2]), ...w.add({ ...files[0], first: true }), w.end()];
    check('S24 ZIP: por partes, lo escrito al final puede salir el primero de la lista', () => names(Buffer.concat(parts)).join() === 'LEEME.txt,ñ/b.pdf,c.csv');

    const today = F.todayIso(), q = Q.parse(`${today.slice(0, 4)}-Q${Math.floor((Number(today.slice(5, 7)) - 1) / 3) + 1}`), doc = Buffer.concat([Buffer.from('%PDF-1.4\n'), crypto.randomBytes(300 * 1024)]);
    const fill = (a, k) => { for (let i = 1; i <= k; i++) { const [id] = F.insertEntries(a.id, [F.normalizeEntry({ type: 'expense', party_name: `Proveedor ${i}`, party_nif: 'B12345674', invoice_number: `P-${i}`, invoice_date: q.from, base: 100, vat_rate: 21, vat_amount: 21, total: 121, paid: true }).entry]); Files.save(a.id, id, doc, `p${i}.pdf`); } };
    fill(A, 6); fill(B, 1);
    const get = (a, o) => send('GET', `/api/quarter/package?q=${q.id}`, { auth: a.session, ms: 20000, ...o });
    const z = await get(A), list = names(z.body);
    check('S24 ZIP del trimestre: llega entero y por partes, con LEEME y los dos libros los primeros', () => z.status === 200 && z.headers['content-type'] === 'application/zip' && z.headers['content-disposition'] === `attachment; filename="trimestre_${q.id}.zip"` && z.headers['transfer-encoding'] === 'chunked' && z.body.length > 6 * doc.length
      && list.slice(0, 3).join() === 'LEEME.txt,libro_ingresos.csv,libro_gastos.csv' && list.length === 9 && list.slice(3).every(x => /^facturas_recibidas\/.*Proveedor \d_P-\d\.pdf$/.test(x)) && z.body.includes(doc));
    const real = Q.packageParts; let running = 0, most = 0; const each = {}, order = [];
    try {
      Q.packageParts = async function* (license, x) { running++; most = Math.max(most, running); each[license.id] = (each[license.id] || 0) + 1; if (each[license.id] > 1) order.push('dos de la misma cuenta'); try { await wait(20); yield* real(license, x); } finally { running--; each[license.id]--; } };
      const link = Shares.createShareLink(A.id, { label: 't', days: 30 }); DBQ.setPackage(A.id, link.id, q.id);
      const all = await Promise.all([get(A), get(A), get(B), send('GET', `/api/shared/${link.token}/package`, { ms: 20000 }), get(C)]);
      check('S24 ZIP del trimestre: varias descargas a la vez salen todas bien, de una en una por cuenta (también la de la gestoría) y dos en total', () => all.every(r => r.status === 200 && !r.cut) && all.map(r => names(r.body).length).join() === '9,9,4,9,3' && !order.length && most === 2);
      // Se rompe: antes de empezar se dice; a mitad, se corta (que no parezca entero). Y el turno queda libre.
      const log = console.error; console.error = () => {};
      let early, half, left;
      try {
        Q.packageParts = async function* () { throw new Error('nada que mandar'); }; early = await get(A);
        Q.packageParts = async function* () { yield Buffer.alloc(100000); await wait(20); throw new Error('a mitad'); }; half = await get(A);
        let closed; const stopped = new Promise(r => { closed = r; });
        Q.packageParts = async function* () { try { for (;;) { yield Buffer.alloc(65536); await wait(1); } } finally { closed(true); } };
        const r = http.get({ host: '127.0.0.1', port, path: `/api/quarter/package?q=${q.id}`, headers: { Authorization: `Bearer ${A.session}` }, agent: false }, (res) => { res.once('data', () => r.destroy()); res.on('error', () => {}); }); r.on('error', () => {});
        left = await Promise.race([stopped, wait(3000)]);
      } finally { console.error = log; }
      Q.packageParts = real; const again = await get(A);
      check('S24 ZIP del trimestre: si falla al empezar es un error normal; si falla a mitad, la descarga se corta; si se van, se deja de hacer', () => early.status === 500 && early.json.error === 'internal_error' && half.cut === true && left === true && again.status === 200 && names(again.body).length === 9);
    } finally { Q.packageParts = real; }
  }

  /* ── Un servidor aparte, como en producción: aquí sí se podría caer ── */
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nokfi-caidas-')), to = port + 100, file = path.join(dir, 'p.db');
    const child = childProcess.spawn(process.execPath, ['-e', `require(${JSON.stringify(path.join(__dirname, '../server.js'))}); process.on('SIGUSR2', () => { Promise.reject(new Error('rota a propósito')); Promise.reject(null); });`], {
      cwd: dir, stdio: 'ignore',
      env: { PATH: process.env.PATH, NODE_ENV: 'production', HOST: '127.0.0.1', PORT: String(to), DB_PATH: file, ADMIN_SECRET: 'a1b2c3d4'.repeat(8), ALLOWED_ORIGINS: 'http://localhost:5173', BASE_URL: `http://localhost:${to}` }
    });
    const stop = () => child.kill('SIGKILL');
    process.once('exit', stop);
    const up = async () => (await send('GET', '/health', { to, ms: 2000 })).status === 200, dead = () => child.exitCode !== null || child.signalCode !== null;
    try {
      let on = false; for (let i = 0; i < 100 && !on; i++) { on = await up(); if (!on) await wait(100); }
      check('S24 en producción: el servidor de prueba arranca', () => on);
      if (!on) return;
      child.kill('SIGUSR2'); await wait(300);
      const still = await up();
      const rows = () => { const Database = require('better-sqlite3'), d = new Database(file, { readonly: true }); try { return d.prepare("SELECT source, message FROM client_errors WHERE path = 'unhandledRejection'").all(); } finally { d.close(); } };
      check('S24 en producción: una promesa rota que nadie recoge se apunta y la app sigue', () => still && !dead() && rows().map(r => `${r.source}: ${r.message}`).join() === 'server: rota a propósito,server: promesa rechazada sin error');
      // body-parser 1.20.8 (GHSA-27r3-jxmh-p828): con la ruta aún contestando (esta tarda 0,4 s), los bytes que sobraban cerraban el proceso.
      const spare = await send('POST', '/api/auth/request-recovery', { to, body: Buffer.concat([zlib.gzipSync(json({ email: 'nadie@example.com' })), Buffer.alloc(1)]), late: Buffer.from('de más'), headers: { 'Content-Encoding': 'gzip', 'X-Forwarded-For': '198.51.100.40' } });
      const alive = await up();
      check('S24 en producción: un cuerpo comprimido al que le sobran bytes no cierra la app', () => spare.status === 200 && alive && !dead());
      const half = () => send('POST', '/api/auth/login', { to, half: true, body: json({ relleno: 'x'.repeat(1000000) }), headers: { 'X-Forwarded-For': '198.51.100.41' }, ms: 1500 });
      const waiting = Array.from({ length: 10 }, half); await wait(300);
      const next = await half(); await Promise.all(waiting);
      check('S24 en producción: quien se pasa del límite recibe el 429 sin que se lea su cuerpo', () => next.status === 429);
    } finally {
      process.removeListener('exit', stop); stop();
      await new Promise(r => (dead() ? r() : child.once('exit', r)));
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
};
