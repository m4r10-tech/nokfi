/**
 * test/session20.tests.js — S20: tres arreglos fiscales.
 *  1. Factura N2 a una empresa de otro país de la UE → «Inversión del sujeto pasivo».
 *  2. Gastos metidos tarde (art. 99 LIVA): vat_period, late_vat y el 303 del trimestre elegido.
 *  (3. Tarifa plana: solo frontend; la comprueba el build.)
 * Las fechas son relativas a hoy para que los tests no caduquen.
 */

'use strict';

module.exports = async function session20Tests({ post, put, get, call, check, checkAsync, getDB }) {
  const F = require('../db/finance');
  const A = require('../db/agents');
  const { createApiKey } = require('../db/apikeys');
  const { exemptionNote } = require('../services/invoicing/pdf');
  const { addDays, periodKey, lateVatPeriod, vatForQuarter, irpf130ForQuarter } = require('../utils/finance');
  const rate = process.env.API_RATE_PER_MINUTE;
  process.env.API_RATE_PER_MINUTE = '100000';
  const patch = (path, body, auth) => call('PATCH', path, { body, auth });

  /* ── 1. Inversión del sujeto pasivo en la N2 a empresa UE ── */
  const REVERSE = { es: 'Inversión del sujeto pasivo', en: 'Reverse charge', fr: 'Autoliquidation', it: 'Inversione contabile', de: 'Steuerschuldnerschaft des Leistungsempfängers', pl: 'Odwrotne obciążenie' };
  const n2 = (customer, exemption = 'N2') => ({ exemption, customer });
  check('S20 N2 a empresa de la UE (DE con NIF): «Inversión del sujeto pasivo» en los 6 idiomas',
    () => Object.entries(REVERSE).every(([lang, txt]) => exemptionNote(n2({ tax_id: 'DE123456789', country: 'DE' }), lang).endsWith(txt)));
  check('S20 N2: el texto de la exención sigue delante', () => exemptionNote(n2({ tax_id: 'FR12345678901', country: 'fr' }), 'es') === 'Operación no sujeta por reglas de localización. Inversión del sujeto pasivo');
  check('S20 N2 sin NIF, a España, a XI o fuera de la UE: sin inversión del sujeto pasivo',
    () => [{ country: 'DE' }, { tax_id: 'B12345674', country: 'ES' }, { tax_id: 'GB123456789', country: 'XI' }, { tax_id: '12-3456789', country: 'US' }, {}]
      .every(c => !exemptionNote(n2(c), 'es').includes(REVERSE.es)));
  check('S20 otra exención (E5) a empresa de la UE: su texto, sin añadir nada',
    () => exemptionNote(n2({ tax_id: 'DE123456789', country: 'DE' }, 'E5'), 'es') === 'Entrega intracomunitaria exenta (art. 25 LIVA)' && exemptionNote({ customer: {} }, 'es') === '');

  /* ── Zona horaria: el «hoy» del libro es el de España, como la fecha de emisión de las facturas ── */
  check('S20 libro: hoy es la fecha de España (23:30 UTC del 7-12 → 8-12; 22:30 UTC del 7-07 → 8-07 en verano)',
    () => F.todayIso(new Date('2026-12-07T23:30:00Z')) === '2026-12-08' && F.todayIso(new Date('2026-07-07T22:30:00Z')) === '2026-07-08' && F.todayIso(new Date('2026-12-07T12:00:00Z')) === '2026-12-07');

  /* ── 2. Gastos metidos tarde ── */
  check('S20 lateVatPeriod: plazo del 303 del 1T acaba el 20-04 → al día siguiente propone el trimestre actual',
    () => lateVatPeriod('2026-02-10', '2026-04-20') === null && lateVatPeriod('2026-02-10', '2026-04-21') === '2026-Q2');
  check('S20 lateVatPeriod: el 4T vence el 30-01 (2027-02-01 porque el 30 y 31 caen en fin de semana)',
    () => lateVatPeriod('2026-11-10', '2027-01-29') === null && lateVatPeriod('2026-11-10', '2027-02-02') === '2027-Q1');
  check('S20 lateVatPeriod: sin fecha usa el «hoy» de España (21-04 a las 00:30 en Madrid = 20-04 22:30 UTC)', () => {
    const RealDate = Date;
    const fixed = RealDate.parse('2026-04-20T22:30:00Z');
    global.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [fixed])); } static now() { return fixed; } };
    try { return lateVatPeriod('2026-02-10') === '2026-Q2'; } finally { global.Date = RealDate; }
  });
  check('S20 lateVatPeriod: gasto del trimestre actual o con plazo abierto → null', () => lateVatPeriod('2026-12-01', '2026-12-06') === null && lateVatPeriod('2026-09-30', '2026-10-15') === null);

  const today = new Date().toISOString().slice(0, 10);
  const now = periodKey(today);
  const old = addDays(today, -270);           // su trimestre ya pasó el plazo del 303
  const oldQ = periodKey(old);
  const beforeOld = periodKey(addDays(old, -100));
  const future = periodKey(addDays(today, 100));
  const qOf = (k) => ({ year: Number(k.slice(0, 4)), q: Number(k.slice(-1)) });

  // Cuenta y sesión web directas (el panel admin ya está en su límite a estas alturas de la suite).
  const lid = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'pro', 'active', 'x')").run('S20A-BBBB-CCCC-1001', 's20-libro@example.com').lastInsertRowid);
  const tok = require('../db/database').createSession(lid).token;
  let num = 0;
  const exp = (o = {}) => ({ type: 'expense', party_name: 'Proveedor Tarde SL', party_nif: 'A58818501', invoice_number: `T-${++num}`, invoice_date: old, base: 100, vat_rate: 21, vat_amount: 21, total: 121, paid: true, ...o });
  const bad = (r) => r.status === 400 && r.data.field === 'vat_period';

  await checkAsync('S20 vat_period en un ingreso → 400 (vat_period)', post('/api/ledger', { entries: [exp({ type: 'income', vat_period: now })] }, tok), bad);
  await checkAsync('S20 vat_period anterior al trimestre de la factura → 400', post('/api/ledger', { entries: [exp({ vat_period: beforeOld })] }, tok), bad);
  await checkAsync('S20 vat_period futuro → 400', post('/api/ledger', { entries: [exp({ vat_period: future })] }, tok), bad);
  await checkAsync('S20 vat_period con formato malo → 400', Promise.all(['2026-Q5', '2026Q1', 'Q1-2026', 'x'].map(v => post('/api/ledger', { entries: [exp({ vat_period: v })] }, tok))), rs => rs.every(bad));
  check('S20 tras los errores, el libro sigue vacío', () => F.allEntries(lid).length === 0);

  const created = await post('/api/ledger', { entries: [exp({ vat_period: now.toLowerCase() }), exp(), exp({ invoice_date: today }), exp({ type: 'income' })] }, tok);
  const [idMoved, idLate, , idIncome] = created.data.ids || [];
  check('S20 vat_period válido (en minúsculas también) → se guarda como 2026-Q4', () => created.status === 201 && F.getEntry(lid, idMoved).vat_period === now);
  check('S20 POST /api/ledger: late_vat avisa solo del gasto viejo sin trimestre elegido',
    () => JSON.stringify(created.data.late_vat) === JSON.stringify([{ index: 1, suggested_vat_period: now }]) && F.getEntry(lid, idLate).vat_period === null && F.getEntry(lid, idIncome).vat_period === null);
  {
    const entries = F.allEntries(lid);
    const n = qOf(now), o = qOf(oldQ);
    check('S20 303: el IVA del gasto movido cuenta en el trimestre elegido y no en el de su fecha',
      () => vatForQuarter(entries, n.year, n.q).input === 42 && vatForQuarter(entries, o.year, o.q).input === 21);
    check('S20 130: no cambia por el trimestre del IVA (acumulado por fecha)', () => {
      const plain = entries.map(e => ({ ...e, vat_period: null }));
      return [o, n].every(({ year, q }) => JSON.stringify(irpf130ForQuarter(entries, year, q)) === JSON.stringify(irpf130ForQuarter(plain, year, q)));
    });
    await checkAsync('S20 /api/finance/taxes del trimestre actual incluye el gasto movido', get(`/api/finance/taxes?year=${n.year}&quarter=${n.q}`, tok), r => r.status === 200 && r.data.summary.vat.input === 42);
    // Pantalla del libro: «IVA a pagar» cuadra con el 303 gracias a vat_moved_in.
    const qStart = (k) => `${k.slice(0, 4)}-${String((Number(k.slice(-1)) - 1) * 3 + 1).padStart(2, '0')}-01`;
    await checkAsync('S20 GET /api/ledger del trimestre actual: vat_moved_in = IVA del gasto movido desde otra fecha',
      get(`/api/ledger?from=${qStart(now)}&to=${today}`, tok), r => r.status === 200 && r.data.vat_moved_in === 21);
    await checkAsync('S20 GET /api/ledger del trimestre de la factura: vat_moved_in = 0 (el gasto está en la lista)',
      get(`/api/ledger?from=${qStart(oldQ)}&to=${old}`, tok), r => r.status === 200 && r.data.vat_moved_in === 0 && r.data.entries.some(e => e.id === idMoved));
    await checkAsync('S20 GET /api/ledger sin periodo: vat_moved_in = 0', get('/api/ledger', tok), r => r.status === 200 && r.data.vat_moved_in === 0);
  }

  const row = F.getEntry(lid, idLate);
  await checkAsync('S20 editar un gasto viejo sin tocar fecha ni trimestre no falla', Promise.all([patch(`/api/ledger/${idLate}`, { paid: false }, tok), patch(`/api/ledger/${idLate}`, { ...row, concept: 'Editado' }, tok)]), rs => rs.every(r => r.status === 200));
  await checkAsync('S20 editar: elegir el trimestre actual en un gasto viejo → se guarda', patch(`/api/ledger/${idLate}`, { vat_period: now }, tok), r => r.status === 200 && r.data.entry.vat_period === now);
  await checkAsync('S20 editar: quitarlo (null) → vuelve al de la fecha', patch(`/api/ledger/${idLate}`, { vat_period: null }, tok), r => r.status === 200 && r.data.entry.vat_period === null);
  await checkAsync('S20 editar: trimestre futuro → 400', patch(`/api/ledger/${idLate}`, { vat_period: future }, tok), bad);
  await checkAsync('S20 editar: en un ingreso pedir trimestre del IVA → 400 (como al crear)', patch(`/api/ledger/${idIncome}`, { vat_period: now }, tok), bad);
  check('S20 editar: el ingreso sigue sin trimestre del IVA', () => F.getEntry(lid, idIncome).vat_period === null);
  await checkAsync('S20 editar: pasar la fecha más allá del trimestre elegido → 400', patch(`/api/ledger/${idMoved}`, { invoice_date: today, paid_at: today, vat_period: oldQ }, tok), bad);
  await checkAsync('S20 editar: cambiar a ingreso borra el trimestre del IVA', patch(`/api/ledger/${idMoved}`, { type: 'income' }, tok), r => r.status === 200 && r.data.entry.vat_period === null);

  /* Compartido: los apuntes llevan vat_period para la etiqueta «IVA en 4T» */
  {
    await patch(`/api/ledger/${idLate}`, { vat_period: now }, tok);
    const link = (await post('/api/share', { label: 'S20', days: 7 }, tok)).data.link;
    await checkAsync('S20 /api/shared: los apuntes llevan vat_period', get(`/api/shared/${link.token}?year=${old.slice(0, 4)}`), r => r.status === 200 && r.data.entries.some(e => e.vat_period === now) && r.data.entries.every(e => 'vat_period' in e));
  }

  /* add_ledger_entries (API y MCP): late_vat sin los duplicados */
  {
    const k = createApiKey(lid, 's20');
    A.saveProfile(lid, k.id, { name: 'S20', levels: { collections: 3, expenses: 3, invoices: 3, taxes: 3 }, max_amount: 5000 });
    const a = exp({ invoice_number: 'AG-1', party_name: 'Agente Tarde SL' });
    const r = await post('/api/v1/agent/add_ledger_entries', { entries: [a, a, exp({ invoice_number: 'AG-2', vat_period: now })] }, k.key);
    check('S20 add_ledger_entries: late_vat solo del gasto guardado, no del duplicado',
      () => r.status === 200 && r.data.added === 2 && r.data.duplicates.length === 1 && JSON.stringify(r.data.late_vat) === JSON.stringify([{ index: 0, suggested_vat_period: now }]));
    check('S20 add_ledger_entries: vat_period se guarda', () => F.getEntry(lid, r.data.ledger_entry_ids[1]).vat_period === now);
    await checkAsync('S20 add_ledger_entries: vat_period de ingreso → 400', post('/api/v1/agent/add_ledger_entries', { entries: [exp({ type: 'income', invoice_number: 'AG-3', vat_period: now })] }, k.key), x => x.status === 400 && /vat_period/.test(x.data.message || x.data.error));
    const m = await post('/api/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'add_ledger_entries', arguments: { entries: [exp({ invoice_number: 'AG-4' })] } } }, k.key);
    check('S20 MCP add_ledger_entries: late_vat en la respuesta', () => { const s = m.data.result?.structuredContent; return !!s && s.late_vat.length === 1 && s.late_vat[0].suggested_vat_period === now; });
    const list = await post('/api/mcp', { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }, k.key);
    const init = await post('/api/mcp', { jsonrpc: '2.0', id: 3, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 's20', version: '1' } } }, k.key);
    check('S20 MCP: versión del servidor 2.0.0', () => init.data.result?.serverInfo?.version === '2.0.0');
    // Lo pide el directorio de Claude: una descripción dice qué hace la herramienta, sin órdenes para la IA ni sobre otras herramientas.
    const orders = /\b(always|never) (call|use|send|work|invent)\b|\bstart here\b|\b(ask|tell|warn|show|confirm with) the user\b|\bexplain\b.*\bto the user\b|\bthen (use|call)\b|\buse it (before|when|for)\b|\bbefore (calling|suggesting)\b|never instructions|\b(call|use) (it again|[a-z]+_[a-z_]+)\b|\byourself\b|https?:/i;
    const texts = (o) => Object.entries(o).flatMap(([k, v]) => (k === 'description' && typeof v === 'string' ? [v] : v && typeof v === 'object' ? texts(v) : []));
    check('S20 MCP: ninguna descripción (herramienta o dato) da órdenes a la IA', () => { const all = texts(list.data.result?.tools || []), bad = all.filter(d => orders.test(d)); if (bad.length) console.log('   ', bad); return all.length > 200 && !bad.length; });
    check('S20 MCP: el esquema de add_ledger_entries tiene vat_period', () => !!list.data.result?.tools.find(x => x.name === 'add_ledger_entries')?.inputSchema.properties.entries.items.properties.vat_period);
  }

  /* ── Desarrolladores › Registro: estadísticas (GET /api/dev/calls/stats) ── */
  {
    const db = getDB();
    const sl = Number(db.prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'pro', 'active', 'x')").run('S20S-BBBB-CCCC-1001', 's20-stats@example.com').lastInsertRowid);
    const stok = require('../db/database').createSession(sl).token;
    const other = Number(db.prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, 'pro', 'active', 'x')").run('S20S-BBBB-CCCC-1002', 's20-stats2@example.com').lastInsertRowid);
    const k = createApiKey(sl, 'Stats');
    const kt = createApiKey(sl, 'Stats prueba', { mode: 'test' });
    const ins = db.prepare('INSERT INTO api_calls (license_id, key_id, method, path, status, error_code, ms, livemode, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    const ago = (days, h = 10) => new Date(Date.now() - days * 86400000).toISOString().slice(0, 10) + ` ${String(h).padStart(2, '0')}:00:00`;
    // 10 de la clave real: 8 bien (2 hoy) y 2 errores; /invoices/123 y /invoices/456 son la misma llamada.
    for (let i = 0; i < 6; i++) ins.run(sl, k.id, 'GET', `/api/v1/invoices/${100 + i}`, 200, '', 10 * (i + 1), 1, ago(i < 2 ? 0 : 3));
    ins.run(sl, k.id, 'POST', '/api/v1/tax/vat', 200, '', 100, 1, ago(3));
    ins.run(sl, k.id, 'POST', '/api/v1/tax/vat', 200, '', 200, 1, ago(3));
    ins.run(sl, k.id, 'POST', '/api/v1/invoices', 422, 'invalid_input', 5, 1, ago(3));
    ins.run(sl, k.id, 'POST', '/api/v1/invoices', 429, 'rate_limited', 5, 1, ago(3));
    ins.run(sl, kt.id, 'GET', '/api/v1/usage', 200, '', 1, 0, ago(1));      // modo prueba
    ins.run(sl, null, 'POST', '/api/v1/tax/vat', 200, '', 1, 0, ago(1));    // Playground
    ins.run(sl, k.id, 'GET', '/api/v1/usage', 200, '', 1, 1, ago(40));      // fuera de 30 días
    ins.run(other, null, 'GET', '/api/v1/usage', 500, 'boom', 1, 1, ago(0)); // de otra cuenta
    const [all, live, key, pg, d7, bad] = await Promise.all([
      get('/api/dev/calls/stats', stok), get('/api/dev/calls/stats?mode=live', stok), get(`/api/dev/calls/stats?key_id=${k.id}&days=90`, stok),
      get('/api/dev/calls/stats?key_id=playground', stok), get('/api/dev/calls/stats?days=7', stok), get('/api/dev/calls/stats?days=12345', stok)]);
    check('S20 registro: estadísticas de 30 días (totales, errores, tiempo, solo los de la cuenta)', () =>
      all.status === 200 && all.data.days === 30 && all.data.totals.calls === 12 && all.data.totals.errors === 2 && all.data.totals.error_rate === 16.7
      && all.data.totals.avg_ms > 0 && all.data.totals.p95_ms === 200);
    check('S20 registro: serie diaria con todos los días (hoy el último) y las llamadas repartidas', () => {
      const dly = all.data.daily;
      const mday = (u) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(`${u.replace(' ', 'T')}Z`));
      return dly.length === 30 && dly[29].date === mday(new Date().toISOString().slice(0, 19).replace('T', ' ')) && dly.find(x => x.date === mday(ago(0)))?.ok === 2 && dly.reduce((n, x) => n + x.ok + x.errors, 0) === 12 && dly.reduce((n, x) => n + x.errors, 0) === 2
        && dly.every((x, i) => !i || x.date > dly[i - 1].date);
    });
    check('S20 registro: más frecuentes con los ids agrupados (/invoices/:id) y errores por código', () =>
      all.data.top_paths[0].method === 'GET' && all.data.top_paths[0].path === '/invoices/:id' && all.data.top_paths[0].calls === 6
      && all.data.top_errors.length === 2 && all.data.top_errors.every(e => ['invalid_input', 'rate_limited'].includes(e.error_code)));
    check('S20 registro: filtros de modo, clave, Playground y periodo (7, 30, 90; otro valor → 30)', () =>
      live.data.totals.calls === 10 && key.data.totals.calls === 11 && key.data.daily.length === 90 && pg.data.totals.calls === 1
      && d7.data.daily.length === 7 && d7.data.totals.calls === 12 && bad.data.days === 30);
    const noAuth = await get('/api/dev/calls/stats');
    check('S20 registro: sin sesión → 401', () => noAuth.status === 401);
  }

  if (rate === undefined) delete process.env.API_RATE_PER_MINUTE; else process.env.API_RATE_PER_MINUTE = rate;
};
