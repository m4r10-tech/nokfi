/**
 * test/session20-pasaporte.tests.js — S20 (fase 10): pasaporte financiero firmado.
 *  JCS (RFC 8785), base58, cálculo de afirmaciones (sin la cifra exacta), firma
 *  eddsa-jcs-2022 con la clave de la S19, /.well-known/nokfi-keys.json, endpoints
 *  web (Pro/Max), verificación pública, revocación, MCP/API y RGPD.
 * Las fechas son relativas a hoy para que los tests no caduquen.
 */

'use strict';

module.exports = async function session20PasaporteTests({ post, get, call, check, checkAsync, getDB }) {
  const crypto = require('crypto');
  const http = require('http');
  const F = require('../db/finance');
  const P = require('../db/passports');
  const Pass = require('../services/passports');
  const Sec = require('../services/agents/secret');
  const db = require('../db/database');
  const { canonicalize } = require('../utils/jcs');
  const { addDays } = require('../utils/finance');
  const { createApiKey } = require('../db/apikeys');
  const rate = process.env.API_RATE_PER_MINUTE;
  process.env.API_RATE_PER_MINUTE = '100000';
  const del = (path, auth) => call('DELETE', path, { auth });
  const raw = (path) => new Promise((resolve, reject) => {
    http.get(`http://localhost:${process.env.PORT}${path}`, (res) => { let d = ''; res.on('data', c => d += c); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: d })); }).on('error', reject);
  });

  /* ── JCS (RFC 8785) ── */
  check('S20P JCS: ejemplo del RFC 8785 §3.2.2 (números, escapes y orden de claves)', () => {
    const input = JSON.parse('{"numbers":[333333333.33333329,1E30,4.50,2e-3,0.000000000000000000000000001],"string":"\\u20ac$\\u000F\\u000aA\'\\u0042\\u0022\\u005c\\\\\\"\\/","literals":[null,true,false]}');
    return canonicalize(input) === '{"literals":[null,true,false],"numbers":[333333333.3333333,1e+30,4.5,0.002,1e-27],"string":"€$\\u000f\\nA\'B\\"\\\\\\\\\\"/"}';
  });
  check('S20P JCS: claves por unidades UTF-16 y anidadas; enteros del pasaporte tal cual', () =>
    canonicalize({ b: 1, a: { d: [3, { z: 0, y: 30000 }], c: 'x' }, '€': 1, '😀': 2, A: 90 }) === '{"A":90,"a":{"c":"x","d":[3,{"y":30000,"z":0}]},"b":1,"€":1,"😀":2}');
  check('S20P JCS: NaN, Infinity y undefined → error (nada ambiguo se firma)', () =>
    [NaN, Infinity, { a: undefined }, [undefined], () => 1].every(v => { try { canonicalize(v); return false; } catch { return true; } }));

  /* ── base58btc ── */
  check('S20P base58: vector conocido y ceros iniciales ida y vuelta', () =>
    Pass.base58encode(Buffer.from('Hello World!')) === '2NEpo7TZRRrLZSi2U'
    && Pass.base58decode('2NEpo7TZRRrLZSi2U').toString() === 'Hello World!'
    && Pass.base58decode(Pass.base58encode(Buffer.from([0, 0, 1, 2, 255]))).equals(Buffer.from([0, 0, 1, 2, 255]))
    && Pass.base58decode('0OIl') === null);
  // Revisión S20: verify es público y base58decode es cuadrático; un proofValue de megas bloqueaba el servidor.
  check('S20P verify: un proofValue enorme se rechaza al momento (sin decodificarlo)', () => {
    const big = { id: 'pp_x', proof: { type: 'DataIntegrityProof', cryptosuite: 'eddsa-jcs-2022', verificationMethod: `x#${Sec.secretId()}`, proofValue: `z${'2'.repeat(250000)}` } };
    const t0 = Date.now();
    const out = Pass.verifyDocument(big);
    return out.body.status === 'invalid_signature' && Date.now() - t0 < 1000;
  });

  /* ── Cálculo de afirmaciones (sin red) ── */
  const today = F.todayIso();
  const ago = (n) => addDays(today, -n);
  const inc = (o) => ({ type: 'income', invoice_date: ago(40), due_date: null, base: 1000, total: 1210, paid: true, paid_at: ago(30), rectified_total: 0, is_rectification: false, invoice_rejected: false, ...o });
  {
    const f = Pass.facts([
      inc({ base: 5000 }), inc({ base: 3000 }),
      inc({ base: -1000, total: -1210, is_rectification: true }),          // rectificativa: resta
      inc({ base: 9999, invoice_rejected: true }),                          // rechazada: no cuenta
      inc({ base: 7777, invoice_date: ago(400) }),                          // fuera de los 12 meses
      { type: 'expense', invoice_date: ago(10), base: 50000, total: 60500 } // gasto: no es facturación
    ], today);
    check('S20P facts: base de ingresos de 12 meses; rectificativas restan, rechazadas y gastos no', () => f.revenue === 7000);
    check('S20P facts: periodo = últimos 12 meses hasta hoy', () => f.period.to === today && f.period.from > ago(366) && f.period.from <= ago(364));
    const ev = (r) => Pass.evaluate(r, f);
    check('S20P evaluate: umbral cumplido → afirmación «al menos» sin la cifra exacta; no cumplido → no incluido', () => {
      const a = ev({ revenue_12m: 7000 }), b = ev({ revenue_12m: 7001 });
      return a.claims[0].threshold === 7000 && a.claims[0].met === true && !JSON.stringify(a).includes('"7000.') && !('value' in a.claims[0]) && !('revenue' in a.claims[0])
        && !b.claims.length && b.not_included[0].reason === 'below_threshold' && !JSON.stringify(b).includes('7000');
    });
  }
  {
    // A tiempo = cobrada en o antes de vencimiento + 7 días; sin vencimiento, fecha + 30.
    const base = { invoice_date: ago(100), due_date: ago(90) };
    const onTime = [
      inc({ ...base, paid_at: ago(83) }),                              // vence + 7 justo → a tiempo
      inc({ invoice_date: ago(100), paid_at: ago(63) }),               // sin due: +30 +7 = día 37 → a tiempo
      ...Array.from({ length: 7 }, () => inc({ ...base, paid_at: ago(90) }))
    ];
    const late = [
      inc({ ...base, paid_at: ago(82) }),                              // un día tarde
      inc({ invoice_date: ago(100), paid_at: ago(62) }),               // sin due: un día tarde
      inc({ ...base, paid: false, paid_at: null })                     // pendiente y vencida → tarde
    ];
    const ignored = [
      inc({ invoice_date: ago(5), due_date: ago(-20), paid: false, paid_at: null }), // aún no vence
      inc({ paid: true, paid_at: null }),                                             // cobrada sin fecha
      inc({ is_rectification: true, base: -10, total: -12 }),
      inc({ total: 1210, rectified_total: -1210 })                                    // anulada por rectificativa
    ];
    const f = Pass.facts([...onTime, ...late, ...ignored], today);
    check('S20P facts: cobros a tiempo con 7 días de gracia y 30 días sin vencimiento', () => f.onTime === 9 && f.counted === 12);
    check('S20P evaluate: 75 % cumple (9/12), 76 % no', () => Pass.evaluate({ on_time_payments: 75 }, f).claims[0]?.threshold_pct === 75 && Pass.evaluate({ on_time_payments: 76 }, f).not_included[0]?.reason === 'below_threshold');
    const few = Pass.facts(onTime, today);
    check('S20P evaluate: menos de 10 facturas → no incluido (not_enough_invoices), aunque sea el 100 %', () => few.counted === 9 && Pass.evaluate({ on_time_payments: 50 }, few).not_included[0]?.reason === 'not_enough_invoices');
  }
  {
    const f = Pass.facts([inc({ invoice_date: ago(400) }), inc({ invoice_date: ago(40) }), inc({ invoice_date: ago(41) }), { type: 'expense', invoice_date: ago(200), base: 1, total: 1 }, inc({ invoice_date: ago(-40) })], today);
    const months = new Set([ago(400), ago(40), ago(41), ago(200)].map(d => d.slice(0, 7))).size;
    check('S20P history: meses distintos con apuntes (sin los futuros) y mes del primer apunte', () => f.months === months && f.since === ago(400).slice(0, 7)
      && Pass.evaluate({ history: months }, f).claims[0]?.data_since === f.since && Pass.evaluate({ history: months + 1 }, f).not_included[0]?.reason === 'below_threshold'
      && Pass.evaluate({ history: 1 }, Pass.facts([], today)).not_included[0]?.reason === 'no_data');
  }

  /* ── Clave pública ── */
  const wk = await raw('/.well-known/nokfi-keys.json');
  const jwk = JSON.parse(wk.body).keys?.[0] || {};
  check('S20P /.well-known/nokfi-keys.json: JWK OKP Ed25519 con kid = secretId, en caché', () =>
    wk.status === 200 && jwk.kty === 'OKP' && jwk.crv === 'Ed25519' && jwk.kid === Sec.secretId() && !jwk.d && /max-age=\d+/.test(wk.headers['cache-control'] || ''));
  const pubFromJwk = crypto.createPublicKey({ key: { kty: jwk.kty, crv: jwk.crv, x: jwk.x }, format: 'jwk' });
  check('S20P JWK: es la misma clave de los comprobantes de la S19 (PEM pública)', () => pubFromJwk.export({ type: 'spki', format: 'pem' }) === Sec.publicPem());

  /* ── Cuentas ── */
  let n = 0;
  const account = (plan = 'pro') => {
    n++;
    const lic = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, ?, 'active', 'x')").run(`S20P-BBBB-CCCC-${1000 + n}`, `s20p-${n}@example.com`, plan).lastInsertRowid);
    return { lic, tok: db.createSession(lic).token };
  };
  const A = account(), B = account(), M = account('mini'), X = account('max');
  db.upsertCompanyProfile(A.lic, { company_name: 'Taller Pérez', tax_id: 'B12345674', legal_form: 'autonomo' });
  // 12 facturas de 1.000 € (12.000 € de base): 11 cobradas a tiempo y 1 tarde (91,7 %).
  const entries = Array.from({ length: 12 }, (_, i) => F.normalizeEntry({ type: 'income', party_name: `Cliente ${i}`, invoice_number: `P-${i}`, invoice_date: ago(30 + i * 20), due_date: addDays(ago(30 + i * 20), 15),
    base: 1000, vat_rate: 21, vat_amount: 210, total: 1210, paid: true, paid_at: i === 0 ? addDays(ago(30), 40) > today ? today : addDays(ago(30), 40) : addDays(ago(30 + i * 20), 10) }).entry);
  F.insertEntries(A.lic, entries);
  const want = { revenue_12m: { threshold: 10000 }, on_time_payments: { threshold_pct: 90 }, history: { min_months: 3 } };

  await checkAsync('S20P POST /api/passports: Mini → 403 plan_required', post('/api/passports', { claims: want }, M.tok), r => r.status === 403 && r.data.error === 'plan_required');
  await checkAsync('S20P POST /api/passports sin sesión → 401', post('/api/passports', { claims: want }), r => r.status === 401);
  await checkAsync('S20P POST: umbrales que no valen → 400 (campo)', Promise.all([
    post('/api/passports', {}, A.tok), post('/api/passports', { claims: {} }, A.tok), post('/api/passports', { claims: { revenue_12m: { threshold: 10.5 } } }, A.tok),
    post('/api/passports', { claims: { on_time_payments: { threshold_pct: 101 } } }, A.tok), post('/api/passports', { claims: { history: { min_months: '3' } } }, A.tok),
    post('/api/passports', { claims: { exact_revenue: {} } }, A.tok), post('/api/passports', { claims: want, include_tax_id: 'yes' }, A.tok)
  ]), rs => rs.every(r => r.status === 400 && r.data.error === 'invalid_input' && r.data.field));
  await checkAsync('S20P POST: sin nombre comercial en el perfil ni en la petición → 400 name_required', post('/api/passports', { claims: want }, X.tok), r => r.status === 400 && r.data.error === 'name_required');
  await checkAsync('S20P POST: ninguna afirmación se cumple → 422 sin crear nada', post('/api/passports', { claims: { revenue_12m: { threshold: 999999 } } }, A.tok),
    r => r.status === 422 && r.data.error === 'no_claims_met' && r.data.not_included[0].reason === 'below_threshold' && P.listPassports(A.lic).length === 0);

  const created = await post('/api/passports', { claims: { ...want, revenue_12m: { threshold: 10000 } } }, A.tok);
  const doc = created.data.passport || {};
  check('S20P POST: Pro crea el pasaporte (201) con las 3 afirmaciones que se cumplen', () => created.status === 201 && doc.claims.map(c => c.type).join() === 'revenue_12m,on_time_payments,history' && created.data.not_included.length === 0);
  check('S20P pasaporte: campos (version, id largo, issuer, fechas, subject, claims, aviso en 6 idiomas, proof eddsa-jcs-2022)', () =>
    doc.version === 1 && P.ID_RE.test(doc.id) && /^https?:\/\//.test(doc.issuer) && doc.subject.name === 'Taller Pérez' && !('tax_id' in doc.subject)
    && ['es', 'en', 'fr', 'de', 'it', 'pl'].every(l => typeof doc.notice?.[l] === 'string' && doc.notice[l].length > 100) && doc.proof.type === 'DataIntegrityProof' && doc.proof.cryptosuite === 'eddsa-jcs-2022' && doc.proof.created === doc.issued_at
    && doc.proof.verificationMethod.endsWith(`/.well-known/nokfi-keys.json#${Sec.secretId()}`) && doc.proof.proofValue.startsWith('z'));
  check('S20P pasaporte: caduca a los 30 días', () => Date.parse(doc.expires_at) - Date.parse(doc.issued_at) === 30 * 86400000);
  check('S20P pasaporte: nunca la cifra exacta (ni 12000 de facturación, ni 11 de 12 cobros, ni el %)', () => {
    const s = JSON.stringify(doc);
    return !s.includes('12000') && !s.includes('91.6') && !s.includes('91,6') && !/"(revenue|value|amount|count|counted|on_time)"/.test(s);
  });
  check('S20P firma: se comprueba con la JWK publicada (eddsa-jcs-2022, sin pasar por el servidor)', () => {
    const { proof, ...unsecured } = doc; const { proofValue, ...cfg } = proof;
    const sha = (s) => crypto.createHash('sha256').update(s).digest();
    return crypto.verify(null, Buffer.concat([sha(canonicalize(cfg)), sha(canonicalize(unsecured))]), pubFromJwk, Pass.base58decode(proofValue.slice(1)));
  });
  check('S20P BD: se guarda el JSON firmado y solo umbrales; sin NIF', () => {
    const r = getDB().prepare('SELECT * FROM passports WHERE id = ?').get(doc.id);
    return r && r.license_id === A.lic && r.subject_tax_id === null && JSON.parse(r.document_json).proof.proofValue === doc.proof.proofValue && !r.claims_json.includes('12000');
  });

  const withNif = await post('/api/passports', { claims: { revenue_12m: { threshold: 15000 }, history: { min_months: 2 } }, include_tax_id: true, name: '  Taller  Pérez e Hijos ' }, A.tok);
  check('S20P POST: NIF solo si el dueño lo marca; nombre propio saneado; lo que no se cumple → not_included', () =>
    withNif.status === 201 && withNif.data.passport.subject.tax_id === 'B12345674' && withNif.data.passport.subject.name === 'Taller Pérez e Hijos'
    && withNif.data.passport.claims.length === 1 && withNif.data.not_included[0].type === 'revenue_12m' && withNif.data.not_included[0].reason === 'below_threshold');
  await checkAsync('S20P POST: include_tax_id sin NIF en el perfil → 400 tax_id_missing', post('/api/passports', { claims: want, include_tax_id: true, name: 'Sin NIF' }, B.tok), r => r.status === 400 && r.data.error === 'tax_id_missing');

  /* ── Verificación pública ── */
  const v = await raw(`/api/passports/verify/${doc.id}`);
  const vb = JSON.parse(v.body);
  check('S20P GET /verify/:id: válido, con el pasaporte, noindex y sin datos de la cuenta', () =>
    v.status === 200 && vb.valid === true && vb.status === 'valid' && vb.passport.proof.proofValue === doc.proof.proofValue
    && /noindex/.test(v.headers['x-robots-tag'] || '') && !/license|email|s20p-/.test(v.body));
  await checkAsync('S20P GET /verify/:id: no existe o mal formado → 404', Promise.all([get(`/api/passports/verify/pp_${'A'.repeat(32)}`), get('/api/passports/verify/1'), get('/api/passports/verify/..%2F..')]),
    rs => rs.every(r => r.status === 404 && r.data.valid === false));
  await checkAsync('S20P POST /verify con el JSON: firma buena → valid', post('/api/passports/verify', { passport: doc }), r => r.status === 200 && r.data.valid === true && r.data.signature_valid === true);
  const tampered = JSON.parse(JSON.stringify(doc)); tampered.claims[0].threshold = 50000;
  const otherName = { ...doc, subject: { name: 'Otro SL' } };
  await checkAsync('S20P POST /verify: tocar un umbral o el titular → invalid_signature', Promise.all([post('/api/passports/verify', { passport: tampered }), post('/api/passports/verify', { passport: otherName }),
    post('/api/passports/verify', { passport: { ...doc, proof: { ...doc.proof, verificationMethod: 'https://x/#otraclave' } } })]),
    rs => rs.every(r => r.status === 200 && r.data.valid === false && r.data.status === 'invalid_signature'));
  await checkAsync('S20P POST /verify: sin JSON → 400', Promise.all([post('/api/passports/verify', {}), post('/api/passports/verify', { passport: [1] })]), rs => rs.every(r => r.status === 400));

  /* ── CORS: la web de un tercero puede comprobar un pasaporte (sin sesión) ── */
  const withOrigin = (method, path, headers = {}) => new Promise((resolve, reject) => {
    const r = http.request(`http://localhost:${process.env.PORT}${path}`, { method, headers: { Origin: 'https://banco.example', ...headers } }, (res) => { res.resume(); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers })); });
    r.on('error', reject); r.end();
  });
  const [cKeys, cGet, cPre, cOwn] = await Promise.all([
    withOrigin('GET', '/.well-known/nokfi-keys.json'),
    withOrigin('GET', `/api/passports/verify/${doc.id}`),
    withOrigin('OPTIONS', '/api/passports/verify', { 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' }),
    withOrigin('OPTIONS', '/api/passports', { 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'authorization' })
  ]);
  check('S20P CORS: clave pública y verificación abiertas a otras webs; las rutas con sesión no', () =>
    cKeys.headers['access-control-allow-origin'] === '*' && cGet.headers['access-control-allow-origin'] === '*'
    && cPre.headers['access-control-allow-origin'] === '*' && cOwn.headers['access-control-allow-origin'] !== '*');

  /* ── Listar y revocar ── */
  await checkAsync('S20P GET /api/passports: solo los suyos, con estado y JSON firmado', Promise.all([get('/api/passports', A.tok), get('/api/passports', B.tok)]),
    ([a, b]) => a.status === 200 && a.data.passports.length === 2 && a.data.passports.every(p => p.status === 'valid' && p.passport.proof) && b.data.passports.length === 0);
  await checkAsync('S20P DELETE de un pasaporte ajeno → 404 y sigue válido', del(`/api/passports/${doc.id}`, B.tok), async r => r.status === 404 && (await get(`/api/passports/verify/${doc.id}`)).data.valid === true);
  await checkAsync('S20P DELETE: revoca al momento (GET y POST /verify → revoked, sin el pasaporte)', del(`/api/passports/${doc.id}`, A.tok), async r => {
    const [g, p] = await Promise.all([get(`/api/passports/verify/${doc.id}`), post('/api/passports/verify', { passport: doc })]);
    return r.status === 200 && r.data.passport.status === 'revoked' && g.data.status === 'revoked' && !g.data.passport && g.data.revoked_at && p.data.status === 'revoked' && p.data.valid === false;
  });
  await checkAsync('S20P DELETE dos veces: sigue revocado (200)', del(`/api/passports/${doc.id}`, A.tok), r => r.status === 200 && r.data.passport.status === 'revoked');
  await checkAsync('S20P Mini puede listar y revocar lo suyo (si bajó de plan)', (async () => {
    const d = withNif.data.passport; getDB().prepare('UPDATE licenses SET plan = ? WHERE id = ?').run('mini', A.lic);
    const l = await get('/api/passports', A.tok); const r = await del(`/api/passports/${d.id}`, A.tok);
    getDB().prepare('UPDATE licenses SET plan = ? WHERE id = ?').run('pro', A.lic);
    return l.status === 200 && l.data.passports.length === 2 && r.status === 200;
  })(), ok => ok);
  {
    const again = await post('/api/passports', { claims: { history: { min_months: 1 } } }, A.tok);
    const id = again.data.passport.id;
    getDB().prepare("UPDATE passports SET expires_at = '2020-01-01T00:00:00Z' WHERE id = ?").run(id);
    await checkAsync('S20P caducado → GET y POST /verify dicen expired', Promise.all([get(`/api/passports/verify/${id}`), post('/api/passports/verify', { passport: again.data.passport })]),
      ([g, p]) => g.data.status === 'expired' && g.data.valid === false && !g.data.passport && p.data.status === 'expired' && p.data.valid === false);
  }
  check('S20P límite: como mucho 20 pasaportes vigentes → 409 too_many_passports', () => {
    for (let i = 0; i < Pass.MAX_ACTIVE; i++) P.insertPassport(X.lic, { id: P.newId(), claims: [], subject: { name: 'x' }, issued_at: '2026-01-01T00:00:00Z', expires_at: '2099-01-01T00:00:00Z' });
    return Pass.create({ id: X.lic }, { claims: want, name: 'X' }).body.error === 'too_many_passports';
  });

  /* ── MCP y API ── */
  const live = createApiKey(A.lic, 'pasaporte').key, test = createApiKey(B.lic, 't', { mode: 'test' }).key;
  const rpc = (key, method, params = {}) => post('/api/mcp', { jsonrpc: '2.0', id: 1, method, params }, key);
  const list = (await rpc(live, 'tools/list')).data.result?.tools || [];
  check('S20P MCP: verify_passport y list_passports, de solo lectura; ninguna para crear', () =>
    ['verify_passport', 'list_passports'].every(n => list.find(t => t.name === n)?.annotations?.readOnlyHint === true)
    && list.filter(t => /passport/.test(t.name)).length === 2 && list.length === 36);
  await checkAsync('S20P MCP verify_passport con clave de prueba (por id y con el JSON)', Promise.all([
    rpc(test, 'tools/call', { name: 'verify_passport', arguments: { id: doc.id } }), rpc(test, 'tools/call', { name: 'verify_passport', arguments: { passport: tampered } }),
    rpc(test, 'tools/call', { name: 'verify_passport', arguments: {} })]),
  ([a, b, c]) => a.data.result.structuredContent.status === 'revoked' && b.data.result.structuredContent.status === 'invalid_signature' && c.data.result.isError === true);
  await checkAsync('S20P MCP list_passports: los del dueño con clave real; vacío con clave de prueba', Promise.all([
    rpc(live, 'tools/call', { name: 'list_passports', arguments: {} }), rpc(createApiKey(A.lic, 't', { mode: 'test' }).key, 'tools/call', { name: 'list_passports', arguments: {} })]),
  ([a, b]) => a.data.result.structuredContent.passports.length === 3 && b.data.result.structuredContent.passports.length === 0);
  await checkAsync('S20P API REST: GET /api/v1/passports y POST /api/v1/passports/verify', Promise.all([get('/api/v1/passports', live), post('/api/v1/passports/verify', { id: doc.id }, test), get('/api/v1/passports')]),
    ([a, b, c]) => a.status === 200 && a.data.passports.length === 3 && b.status === 200 && b.data.status === 'revoked' && c.status === 401);
  await checkAsync('S20P OpenAPI: /passports y /passports/verify', get('/api/v1/openapi.json'), r => !!r.data.paths['/passports']?.get && !!r.data.paths['/passports/verify']?.post);

  /* ── Tanda 3: la cuenta del titular tiene que estar activa y en Pro o Max ── */
  {
    const Y = account();
    F.insertEntries(Y.lic, entries.slice(0, 3).map(e => ({ ...e })));
    const made = await post('/api/passports', { claims: { history: { min_months: 1 } }, name: 'Y' }, Y.tok);
    const pp = made.data.passport;
    const set = (col, v) => getDB().prepare(`UPDATE licenses SET ${col} = ? WHERE id = ?`).run(v, Y.lic);
    const states = async () => {
      const [g, p] = await Promise.all([get(`/api/passports/verify/${pp.id}`), post('/api/passports/verify', { passport: pp })]);
      return { g: g.data.status, gValid: g.data.valid, gDoc: !!g.data.passport, p: p.data.status, own: P.listPassports(Y.lic)[0].status };
    };
    const ok = (s, st) => s.g === st && s.p === st && s.own === st;
    const s0 = await states();
    set('plan', 'mini'); const sMini = await states();
    set('plan', 'pro'); set('status', 'suspended'); const sSusp = await states();
    set('status', 'active'); const sBack = await states();
    check('S20P titular bajado a Mini o suspendido → inactive (no válido, sin el pasaporte); reactivado → válido otra vez',
      () => made.status === 201 && ok(s0, 'valid') && ok(sMini, 'inactive') && !sMini.gValid && !sMini.gDoc && ok(sSusp, 'inactive') && ok(sBack, 'valid') && sBack.gDoc);
  }

  /* ── RGPD y migración ── */
  await checkAsync('S20P RGPD: la exportación de datos incluye los pasaportes', get('/api/me/export', A.tok), r => r.status === 200 && Array.isArray(r.data.passports) && r.data.passports.length === 3 && r.data.passports[0].passport.proof);
  check('S20P RGPD: borrar la cuenta borra sus pasaportes (y ya no verifican)', () => {
    db.deleteLicense(A.lic);
    return getDB().prepare('SELECT COUNT(*) c FROM passports WHERE license_id = ?').get(A.lic).c === 0 && Pass.verifyDocument(otherName).body.status === 'invalid_signature'
      && Pass.verifyDocument(doc).body.status === 'not_found' && Pass.verifyById(doc.id).status === 404;
  });
  check('S20P migración idempotente (CREATE TABLE IF NOT EXISTS)', () => { P.runPassportsSchema(getDB()); P.runPassportsSchema(getDB()); return true; });

  process.env.API_RATE_PER_MINUTE = rate;
  if (rate === undefined) delete process.env.API_RATE_PER_MINUTE;
};
