/**
 * test/session24-datos.tests.js — S24, bloque 5: los datos de la gente.
 * Descargarlos enteros, no guardar el IBAN entero ni los enlaces secretos en los errores, y borrar cada cosa cuando se dijo.
 */
'use strict';

module.exports = async function session24DatosTests({ call, check, getDB }) {
  const crypto = require('crypto');
  const db = require('../db/database'), A = require('../db/agents'), B = require('../db/bank'), D = require('../db/invoicing');
  const S = require('../services/invoicing'), Q = require('../services/quarter'), Bank = require('../services/bank'), Exp = require('../services/accountExport');
  const { createApiKey } = require('../db/apikeys'), { purgeOld } = require('../db/retention'), { maskUrl } = require('../utils/maskUrl');
  const today = require('../services/invoicing/model').todayMadrid();
  let n = 0;
  const account = () => {
    n++;
    const id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'pro', 'active', 'x')").run(`S24D-BBBB-CCCC-${1000 + n}`, `s24d-${n}@example.com`).lastInsertRowid);
    db.upsertCompanyProfile(id, { company_name: 'Taller', lang: 'es', legal_form: 'sociedad' });
    const r = D.saveBillingProfile(id, { legal_name: 'Taller Prueba SL', tax_id: 'B12345674', address: 'Calle Uno 1', postal_code: '28001', city: 'Madrid', province: 'Madrid', email: 'yo@taller.es', iban: 'ES9121000418450200051332', payment_terms_days: 15 });
    if (r.error) throw new Error(JSON.stringify(r));
    return { id, license: db.getLicenseById(id), tok: db.createSession(id, '203.0.113.7').token };
  };
  const api = (a, method, path, body) => call(method, `/api${path}`, { body, headers: { Authorization: `Bearer ${a.tok || a}` } });
  const rows = (sql, ...x) => getDB().prepare(sql).all(...x);
  const many = (times, sql, args) => getDB().transaction(() => { const st = getDB().prepare(sql); for (let i = 0; i < times; i++) st.run(...args(i)); })();
  const invoice = (a, livemode = true) => { const r = S.issue({ license: a.license, source: 'web', livemode, body: { customer: { name: 'Compra SL', tax_id: 'B76543214', address: 'C/ Dos 2', postal_code: '28002', city: 'Madrid', email: 'c@cliente.es' }, lines: [{ description: 'Trabajo', quantity: 1, unit_price: 100, vat_rate: 21 }] } }); if (r.status !== 201) throw new Error(JSON.stringify(r.body)); return r.body; };

  /* ── 1. Descargar mis datos: todo, por muchos que sean ── */
  {
    const a = account(), b = account(), inv = invoice(a); invoice(a, false);
    const key = createApiKey(a.id, 'Programa', { mode: 'live' });
    many(5300, "INSERT INTO ledger_entries (license_id, type, party_name, invoice_date, concept, base, total) VALUES (?, 'expense', 'Proveedor', '2026-03-01', ?, 1, 1)", i => [a.id, `gasto ${i}`]);
    many(1100, "INSERT INTO quotes (license_id, number, status, issue_date, valid_until, customer_json, body_json, base, total) VALUES (?, ?, 'open', '2026-03-01', '2026-04-01', '{}', '{}', 1, 1)", i => [a.id, `P-${i}`]);
    many(5100, "INSERT INTO agent_actions (license_id, key_id, livemode, receipt_json, signature) VALUES (?, ?, 1, '{}', 'x')", () => [a.id, key.id]);
    many(5100, "INSERT INTO bank_movements (license_id, key_id, fingerprint, date, amount, concept) VALUES (?, 0, ?, '2026-03-01', 1, 'x')", i => [a.id, `f${i}`]);
    many(5100, "INSERT INTO api_calls (license_id, key_id, method, path, status) VALUES (?, ?, 'GET', '/x', 200)", () => [a.id, key.id]);
    many(5100, "INSERT INTO agent_permit_events (license_id, key_id, kind, ref) VALUES (?, ?, 'approved', ?)", i => [a.id, key.id, i + 1]);
    many(5100, "INSERT INTO automation_runs (license_id, recipe, case_key, tool, status, created_at, expires_at) VALUES (?, 'collect', ?, 'x', 'done', '2026-03-01 10:00:00', '2026-03-02 10:00:00')", i => [a.id, `k${i}`]);
    many(60, "INSERT INTO analyses (license_id, title, result_html) VALUES (?, ?, '<p>x</p>')", i => [a.id, `análisis ${i}`]);
    db.audit('LOGIN_SUCCESS', { license_id: a.id, ip: '203.0.113.7' });
    getDB().prepare("INSERT INTO credit_purchases (license_id, pack, credits, amount_cents, currency, stripe_session_id, livemode) VALUES (?, 's', 10, 500, 'eur', 'cs_s24d', 1)").run(a.id);
    require('../db/shares').createShareLink(a.id, { label: 'Mi gestoría', days: 30 });
    const x = await api(a, 'GET', '/me/export'), d = x.data;
    check('S24D descarga: llega como archivo JSON que se puede leer', () => x.status === 200 && /application\/json/.test(x.headers['content-type']) && /nokfi-mis-datos\.json/.test(x.headers['content-disposition']) && d.account.email === a.license.email);
    check('S24D descarga: los 5.301 apuntes, no 5.000', () => d.ledger_entries.length === 5301 && new Set(d.ledger_entries.map(e => e.id)).size === 5301);
    check('S24D descarga: los 1.100 presupuestos, no 1.000', () => d.quotes.length === 1100);
    check('S24D descarga: tampoco se cortan agentes, banco, llamadas, carnet, automatizaciones ni análisis', () => d.analyses.length === 60 && [d.agents.actions, d.agents.bank_movements, d.api_calls, d.agent_permits.events, d.automations.runs].every(l => l.length === 5100));
    check('S24D descarga: la factura, con sus líneas, y la de prueba', () => d.invoices.map(i => i.livemode).join() === 'true,false' && d.invoices[0].id === inv.id && d.invoices[0].lines.length === 1);
    check('S24D descarga: lo que faltaba (historial de la factura, VERI*FACTU, compras, enlaces, sesiones y seguridad)', () => d.invoice_events.length > 0 && Array.isArray(d.verifactu_records) && d.credit_purchases[0].credits === 10
      && d.share_links[0].label === 'Mi gestoría' && d.sessions[0].ip === '203.0.113.7' && d.security_events.some(e => e.event === 'LOGIN_SUCCESS' && e.ip === '203.0.113.7'));
    const other = (await api(b, 'GET', '/me/export')).data;
    check('S24D descarga: nada de otra cuenta', () => !other.ledger_entries.length && !other.invoices.length && !other.quotes.length && !JSON.stringify(other).includes(a.license.email) && !other.security_events.some(e => e.event === 'LOGIN_SUCCESS'));
    const secrets = [a.tok, key.key, ...rows('SELECT token t FROM sessions WHERE license_id = ? UNION SELECT token_hash FROM share_links WHERE license_id = ? UNION SELECT key_hash FROM api_keys WHERE license_id = ?', a.id, a.id, a.id).map(r => r.t)];
    check('S24D descarga: sin claves, enlaces ni sesiones que sirvan para entrar', () => { const t = JSON.stringify(d); return secrets.length === 5 && secrets.every(s => s && !t.includes(s)) && !/"(token|token_hash|key_hash|password_hash|secret)"/.test(t); });

    // Por trozos sale lo mismo que de golpe, y mientras tanto se atiende a los demás.
    let text = '', ticks = 0; const beat = setInterval(() => ticks++, 1);
    for await (const p of Exp.exportAccount(a.license)) text += p;
    clearInterval(beat);
    const flat = (v) => (typeof v === 'function' ? flat(v()) : v && v.ids && v.read ? v.ids.map(v.read) : v), whole = {};
    for (const [k, f] of Object.entries(Exp.sections(a.license))) whole[k] = flat(f);
    const got = JSON.parse(text); got.exported_at = whole.exported_at;
    check('S24D descarga: por trozos sale lo mismo que de golpe, campo por campo y en el mismo orden', () => JSON.stringify(got) === JSON.stringify(whole));
    check('S24D descarga: mientras se prepara, el servidor sigue atendiendo', () => ticks > 5);

    // Si se rompe a medias, la descarga falla: nunca un archivo recortado que parece bueno.
    const real = D.getInvoice, err = console.error; let cut = null, before = null;
    try {
      console.error = () => {}; D.getInvoice = () => { throw new Error('se rompe'); };
      cut = await Promise.race([global.fetch(`http://localhost:${process.env.PORT}/api/me/export`, { headers: { Authorization: `Bearer ${a.tok}` } }).then(r => r.text()).then(() => 'entera', () => 'cortada'), new Promise(r => setTimeout(r, 4000, 'colgada'))]);
    } finally { D.getInvoice = real; console.error = err; }
    before = await api(a, 'GET', '/me/export');
    check('S24D descarga: si falla a medias, se corta (no llega un JSON que parezca completo) y la siguiente va bien', () => cut === 'cortada' && before.data.invoices.length === 2);

    // Una tabla nueva con datos de una cuenta: o sale en la descarga o se dice aquí por qué no.
    const OUT = { action_items: 'action_items', agent_actions: 'agents', agent_approvals: 'agents', agent_entries: 'agents', agent_exams: 'agent_permits', agent_permit_events: 'agent_permits', agent_permits: 'agent_permits', agent_profiles: 'agents',
      analyses: 'analyses', api_calls: 'api_calls', api_jobs: 'api_jobs', api_keys: 'api_keys', audit_log: 'security_events', automation_runs: 'automations', automations: 'automations', away_decisions: 'away', away_periods: 'away', bank_movements: 'agents',
      billing_profiles: 'billing_profile', company_profiles: 'company_profile', credit_purchases: 'credit_purchases', customers: 'customers', decisions: 'decisions', event_log: 'events', email_changes: 'email_changes', goal_steps: 'goals', goal_weeks: 'goals', goals: 'goals',
      invoice_events: 'invoice_events', invoice_requests: 'quarter', invoices: 'invoices', leak_dismissals: 'leak_dismissals', ledger_entries: 'ledger_entries', ledger_files: 'quarter', oauth_connections: 'oauth_connections', owner_rules: 'agents',
      party_ibans: 'agents', passports: 'passports', quarter_sends: 'quarter', quote_deal_events: 'quote_deals', quote_deal_proposals: 'quote_deals', quote_deals: 'quote_deals', quotes: 'quotes', recurring_invoices: 'recurring_invoices',
      sessions: 'sessions', share_links: 'share_links', tax_payments: 'tax_payments', tax_reserves: 'tax_reserves', two_factor: 'account', uploads: 'uploads', verifactu_records: 'verifactu_records', webhook_deliveries: 'webhook_deliveries', webhook_endpoints: 'webhook_endpoints', withdrawals: 'withdrawals' };
    const NOT = { // solo números internos, marcas para no repetir algo, o secretos
      ai_usage: 'recuento', email_sends: 'recuento', auth_failures: 'recuento', invoice_series: 'contador', quote_counters: 'contador', verifactu_flow: 'marca', event_marks: 'marca', reminders_sent: 'marca', payment_events: 'marca: el pago está en Stripe',
      idempotency_keys: 'copia de una respuesta', quote_deal_mails: 'copia de un email que ya está en quote_deals', approval_links: 'secreto', quote_deal_links: 'secreto', reset_tokens: 'secreto', two_factor_codes: 'secreto', upload_links: 'secreto', deleted_accounts: 'solo número y fecha, y solo si la cuenta ya no existe' };
    const tables = rows("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").map(t => t.name).filter(t => rows(`SELECT name FROM pragma_table_info('${t}')`).some(c => c.name === 'license_id'));
    const lost = tables.filter(t => !(t in NOT) && !(OUT[t] in d));
    check(`S24D descarga: cada tabla con datos de una cuenta sale, o está dicho por qué no${lost.length ? ` (${lost})` : ''}`, () => tables.length > 60 && !lost.length);
  }

  /* ── 2. El ZIP del trimestre dice lo que no cabe ── */
  {
    const a = account(); invoice(a); invoice(a); invoice(a);
    const q = Q.parse(`${today.slice(0, 4)}-Q${Math.ceil(Number(today.slice(5, 7)) / 3)}`), read = async (max) => { const out = []; for await (const p of Q.packageParts(a.license, q, max)) out.push(p); return out; };
    const names = (parts) => (Buffer.concat(parts.map(p => Buffer.from(p))).toString('latin1').match(/facturas_emitidas\/[^\x00-\x1f]+?\.pdf/g) || []);
    const leeme = async (max) => { const zip = require('../utils/zip'), real = zip.zipWriter, seen = {}; zip.zipWriter = () => { const w = real(); return { ...w, add: (f) => { seen[f.name] = String(f.data).slice(0, 4000); return w.add(f); } }; }; try { return { parts: await read(max), text: () => seen['LEEME.txt'] }; } finally { zip.zipWriter = real; } };
    const two = await leeme(2), all = await leeme();
    check('S24D trimestre: si no caben todos los PDF, LEEME dice cuántos faltan y dónde están', () => new Set(names(two.parts)).size === 2 && /FACTURAS EMITIDAS SIN SU PDF AQUÍ: 1\b/.test(two.text()));
    check('S24D trimestre: si caben, están todos y no dice nada', () => new Set(names(all.parts)).size === 3 && !/SIN SU PDF/.test(all.text()));
  }

  /* ── 3. El IBAN de un movimiento, tapado venga de donde venga ── */
  {
    const IBAN = 'ES7921000813610123456789', SPACED = 'ES79 2100 0813 6101 2345 6789', a = account(), key = createApiKey(a.id, 'Claude', { mode: 'live' });
    const tool = (movements) => call('POST', '/api/v1/agent/import_bank_movements', { body: { movements }, headers: { Authorization: `Bearer ${key.key}` } });
    const move = [{ date: today, amount: 121, concept: `Transferencia de Ana ${IBAN}` }, { date: today, amount: -30, concept: `Recibo ${SPACED} luz` }, { id: 'mov-1', date: today, amount: 5, concept: `Bizum ${IBAN}` }];
    const r = await tool(move), kept = B.listMovements(a.id);
    check('S24D IBAN: lo que manda un agente se guarda con sus 4 últimos caracteres', () => r.status === 200 && r.data.added === 3 && kept.length === 3 && kept.every(m => /····6789/.test(m.concept)) && !JSON.stringify(rows('SELECT * FROM bank_movements WHERE license_id = ?', a.id)).includes('0813'));
    const again = await tool(move), web = Bank.importRows(a.id, move.slice(0, 2).map(({ id, ...m }) => m));
    check('S24D IBAN: el mismo movimiento por el agente y por la web entra una vez', () => again.data.added === 0 && web.added === 0 && web.already_known === 2);
    A.saveProfile(a.id, key.id, { name: 'Claude', levels: { ...A.getProfile(key.id)?.levels, other: 1 }, max_amount: null });
    const args = []; { const Ctl = require('../services/agents/control'), real = Ctl.guarded; Ctl.guarded = (ctx) => { args.push(ctx); return { status: 200, body: {} }; }; try { await tool(move); } finally { Ctl.guarded = real; } }
    check('S24D IBAN: tampoco va entero en lo que se guarda si hay que pedir permiso', () => args.length === 1 && !JSON.stringify([args[0].payload, args[0].body]).includes('0813') && args[0].body.movements.length === 3);

    // Lo que ya estaba guardado entero: se tapa al arrancar y no entra otra vez.
    const c = account();
    const raw = [{ date: today, amount: 50, concept: `Pago ${IBAN}` }, { date: today, amount: 50, concept: `Pago ${IBAN}` }, { date: today, amount: 7, concept: 'Café' }];
    for (const m of Bank.withFingerprints(raw)) A.insertMovement(c.id, key.id, m);
    A.insertMovement(c.id, key.id, { ...raw[0], amount: 9, fingerprint: 'del-banco' });
    const cafe = rows("SELECT fingerprint f FROM bank_movements WHERE license_id = ? AND concept = 'Café'", c.id)[0].f;
    B.runBankSchema(getDB()); const first = JSON.stringify(rows('SELECT * FROM bank_movements WHERE license_id = ? ORDER BY id', c.id)); B.hideIbans(getDB());
    const now = rows('SELECT * FROM bank_movements WHERE license_id = ? ORDER BY id', c.id);
    check('S24D IBAN: lo guardado antes se tapa; hacerlo dos veces no cambia nada', () => now.length === 4 && now.filter(m => m.concept === 'Pago ····6789').length === 3 && JSON.stringify(now) === first);
    check('S24D IBAN: y no toca los demás movimientos ni la huella que puso el banco', () => now[2].concept === 'Café' && now[2].fingerprint === cafe && now[3].fingerprint === 'del-banco');
    const back = Bank.importRows(c.id, raw);
    check('S24D IBAN: subir otra vez lo que ya estaba no lo duplica', () => back.added === 0 && back.already_known === 3);
  }

  /* ── 4. Los errores no guardan enlaces secretos ── */
  {
    const secret = 'tk_' + crypto.randomBytes(12).toString('hex');
    // Otro bloque puede haber gastado ya los 60 errores que se guardan por minuto: se pasa al minuto siguiente.
    const clock = Date.now; Date.now = () => clock() + 61 * 1000;
    try {
      await call('POST', '/api/client-errors', { body: { message: `S24D fallo al abrir https://nokfi.app/compartido/${secret}`, stack: `Error\n at https://nokfi.app/api/shared/${secret}/package?x=1\n at /cambiar?token=${secret}&a=1\n at ("/reveal?session_id=${secret}")`, path: `/compartido/${secret}`, version: 'x' } });
    } finally { Date.now = clock; }
    const e = rows("SELECT * FROM client_errors WHERE message LIKE 'S24D fallo%'")[0];
    check('S24D errores: el enlace de la gestoría no se guarda ni en la ruta, ni en el mensaje, ni en la pila', () => e && !JSON.stringify(e).includes(secret) && e.path === '/compartido/***' && e.message.endsWith('/compartido/***'));
    check('S24D errores: lo demás se lee igual', () => e.stack.includes('/api/shared/***/package?x=1') && e.stack.includes('?token=***&a=1') && maskUrl('/app/finanzas/facturas?q=a') === '/app/finanzas/facturas?q=a' && maskUrl('/api/v1/files/upload/abc') === '/api/v1/files/upload/***' && maskUrl(null) === '');
  }

  /* ── 5. Cada cosa se borra cuando se dijo, no cuando toca por azar ── */
  {
    const a = account(), mark = `s24d-${a.id}`, at = (d) => `datetime('now', '${d}')`;
    const err = (d) => getDB().prepare(`INSERT INTO client_errors (source, message, created_at) VALUES ('client', ?, ${at(d)})`).run(`${mark}${d}`);
    const hit = (d) => getDB().prepare(`INSERT INTO api_calls (license_id, method, path, status, created_at) VALUES (?, 'GET', ?, 200, ${at(d)})`).run(a.id, d);
    const log = (event, id, detail, d) => getDB().prepare(`INSERT INTO audit_log (event, license_id, ip, detail, ts) VALUES (?, ?, '203.0.113.7', ?, ${at(d)})`).run(event, id, detail);
    err('-29 days'); err('-31 days'); hit('-89 days'); hit('-91 days');
    log('S24D_A', a.id, 'reciente', '-700 days'); log('S24D_A', a.id, 'viejo', '-740 days'); log('S24D_B', null, 'email=quien@example.com', '-80 days'); log('S24D_B', null, 'email=nadie@example.com', '-100 days'); log('S24D_B', null, 'connection=3', '-100 days'); log('S24D_B', a.id, 'email=mia', '-100 days');
    getDB().prepare("INSERT INTO otp_codes (email, code_hash, expires_at) VALUES ('viejo-s24d@example.com', 'x', ?), ('nuevo-s24d@example.com', 'x', ?)").run(new Date(Date.now() - 7200e3).toISOString(), new Date(Date.now() + 600e3).toISOString());
    const random = Math.random; Math.random = () => 0.999; // antes dependía de esto
    try { purgeOld(); } finally { Math.random = random; }
    check('S24D plazos: los errores, 30 días', () => rows('SELECT message m FROM client_errors WHERE message LIKE ?', `${mark}%`).map(r => r.m).join() === `${mark}-29 days`);
    check('S24D plazos: las llamadas a la API, 90 días', () => rows('SELECT path p FROM api_calls WHERE license_id = ?', a.id).map(r => r.p).join() === '-89 days');
    check('S24D plazos: el registro de seguridad, 2 años', () => rows("SELECT detail d FROM audit_log WHERE event = 'S24D_A'").map(r => r.d).join() === 'reciente');
    check('S24D plazos: el email de un intento sin cuenta, 90 días; lo que no lleva email o es de una cuenta se queda', () => rows("SELECT detail d FROM audit_log WHERE event = 'S24D_B' ORDER BY id").map(r => r.d).join() === 'email=quien@example.com,connection=3,email=mia');
    check('S24D plazos: un código de recuperación caducado se va, el que aún vale no', () => rows("SELECT email e FROM otp_codes WHERE email LIKE '%-s24d@example.com'").map(r => r.e).join() === 'nuevo-s24d@example.com');
    const src = require('fs').readFileSync(require.resolve('../services/webhooks'), 'utf8');
    check('S24D plazos: pasa cada hora, con el resto de la limpieza', () => /const hourly = [\s\S]*?retention'\)\.purgeOld\(\)[\s\S]*?setInterval\(hourly, 60 \* 60 \* 1000\)/.test(src));
    getDB().prepare('INSERT INTO otp_codes (email, code_hash, expires_at) VALUES (?, ?, ?)').run(a.license.email, 'x', new Date(Date.now() + 600e3).toISOString());
    await require('../services/accounts').deleteAccount(a.license, { ip: null, event: 'S24D_BORRADA' });
    check('S24D borrar la cuenta: su email no se queda en los códigos de recuperación', () => !rows('SELECT 1 FROM otp_codes WHERE email = ?', a.license.email).length);
  }
};
