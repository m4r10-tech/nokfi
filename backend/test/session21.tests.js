/**
 * test/session21.tests.js — S21: fallos encontrados en la revisión.
 * Emails de reclamación sin «Invalid Date», empresas bloqueadas, evento de
 * cobro por cualquier camino y fecha del saldo al cambiar solo el colchón.
 */
'use strict';

module.exports = async function session21Tests({ post, put, get, call, check, checkAsync, getDB }) {
  const crypto = require('crypto');
  const db = require('../db/database');
  const F = require('../db/finance');
  const A = require('../db/agents');
  const W = require('../db/webhooks');
  const Coll = require('../services/collections');
  const { createApiKey } = require('../db/apikeys');
  const { buildCollectionEmail } = require('../utils/mailer');
  const { addDays } = require('../utils/finance');
  const { todayMadrid } = require('../services/invoicing/model');
  const today = todayMadrid();
  const ago = (n) => addDays(today, -n);
  const patch = (path, body, tok) => call('PATCH', path, { body, headers: { Authorization: `Bearer ${tok}` } });
  let n = 0;
  const account = (plan = 'pro') => {
    n++;
    const id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, ?, 'active', 'x')").run(`S21A-BBBB-CCCC-${1000 + n}`, `s21-${n}@example.com`, plan).lastInsertRowid);
    return { id, tok: db.createSession(id, crypto.randomBytes(8).toString('hex')).token };
  };
  const entry = (o) => F.normalizeEntry({ type: 'income', party_name: 'Cliente Uno SL', party_nif: 'B12345674', party_email: 'uno@cliente.es', invoice_date: ago(45), base: 100, vat_rate: 21, vat_amount: 21, total: 121, ...o }).entry;

  /* 1. Fecha de vencimiento */
  check('S21 reclamación: sin vencimiento, ningún idioma dice «Invalid Date» (emisión + 30 días)', () =>
    ['es', 'en', 'fr', 'de', 'it', 'pl'].every(lang => [1, 2, 3].every(stage => !/Invalid|NaN/.test(buildCollectionEmail({ lang, stage, company: 'X', entry: { ...entry({ invoice_date: '2026-01-10' }), due_date: null } }).html)))
    && buildCollectionEmail({ lang: 'es', stage: 1, company: 'X', entry: { ...entry({ invoice_date: '2026-01-10' }), due_date: null } }).html.includes('9 de febrero de 2026'));

  /* 2. Empresas bloqueadas */
  {
    const a = account();
    db.upsertCompanyProfile(a.id, { auto_collections: true, lang: 'es', company_name: 'Yo SL' });
    A.saveRules(a.id, { max_amount: null, min_cash: null, blocked_parties: ['cliente bloqueado sl', 'B-7654321-4'], notes: [] });
    F.insertEntries(a.id, [entry({ invoice_number: 'N1' }), entry({ party_name: 'Cliente Bloqueado SL', party_nif: '', party_email: 'dos@cliente.es', invoice_number: 'N2' }), entry({ party_name: 'Otro', party_nif: 'B76543214', party_email: 'tres@cliente.es', invoice_number: 'N3' })]);
    const saved = { fetch: global.fetch, key: process.env.RESEND_API_KEY }, to = [];
    process.env.RESEND_API_KEY = 're_test';
    global.fetch = async (_u, o) => { to.push(JSON.parse(o.body)); return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; };
    try { await Coll.runAutoCollections(new Date(`${today}T10:00:00Z`)); } finally {
      global.fetch = saved.fetch;
      if (saved.key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = saved.key;
    }
    const mine = to.filter(m => ['uno@cliente.es', 'dos@cliente.es', 'tres@cliente.es'].includes(m.to[0])); // solo los de esta cuenta: otros bloques también dejan facturas sin cobrar
    check('S21 reclamación automática: las empresas bloqueadas (nombre o NIF) no reciben nada; las demás sí', () => mine.length === 1 && mine[0].to[0] === 'uno@cliente.es' && !mine[0].html.includes('Invalid'));
  }

  /* 3. invoice.paid por cualquier camino */
  {
    const a = account();
    const T = a.tok;
    await put('/api/invoicing/settings', { legal_name: 'Yo SL', tax_id: 'B12345674', address: 'C/ Uno 1', postal_code: '28001', city: 'Madrid' }, T);
    const inv = (await post('/api/invoicing/invoices', { issue_date: ago(3), customer: { name: 'Cliente SL', tax_id: 'B76543214' }, lines: [{ description: 'Trabajo', quantity: 1, unit_price: 100 }] }, T)).data;
    const ep = W.createEndpoint(a.id, { url: 'https://example.com/h', events: W.normalizeEvents('*'), livemode: true }).endpoint;
    const sent = (type) => getDB().prepare('SELECT payload_json p FROM webhook_deliveries WHERE endpoint_id = ? AND event_type = ? ORDER BY id').all(ep.id, type).map(r => JSON.parse(r.p));
    const evs = () => getDB().prepare("SELECT type FROM invoice_events WHERE invoice_id = ? AND type IN ('paid','unpaid')").all(inv.id).map(r => r.type).join();
    const saved = global.fetch;
    global.fetch = async (u, o) => (String(u).startsWith('http://localhost') ? saved(u, o) : { ok: true, status: 200, text: async () => '', json: async () => ({}) });
    try {
      await patch(`/api/ledger/${inv.ledger_entry_id}`, { paid: true, paid_at: today }, T);
      check('S21 cobro desde Cobros o Libro: emite invoice.paid una vez, con la factura', () => { const e = sent('invoice.paid'); return e.length === 1 && e[0].data.id === inv.id && e[0].data.paid === true; });
      await patch(`/api/ledger/${inv.ledger_entry_id}`, { category: 'Ventas' }, T);
      await patch(`/api/ledger/${inv.ledger_entry_id}`, { paid: true }, T);
      check('S21 cobro: editar sin cambiar el cobro no repite el aviso', () => sent('invoice.paid').length === 1);
      await patch(`/api/ledger/${inv.ledger_entry_id}`, { paid: false }, T);
      check('S21 cobro: deshacerlo emite invoice.unpaid y queda en el historial de la factura', () => sent('invoice.unpaid').length === 1 && evs() === 'paid,unpaid');
      const key = createApiKey(a.id, 'agente');
      A.saveProfile(a.id, key.id, { name: 'Ana', levels: { collections: 3, expenses: 3, invoices: 3, taxes: 3 }, max_amount: 1000 });
      const r = await post('/api/v1/agent/mark_entry_paid', { ledger_entry_id: inv.ledger_entry_id }, key.key);
      check('S21 cobro marcado por un agente: también emite invoice.paid', () => r.status === 200 && sent('invoice.paid').length === 2);
      await post(`/api/invoicing/invoices/${inv.id}/status`, { status: 'unpaid' }, T);
      check('S21 cobro desde la factura: sigue avisando una sola vez', () => sent('invoice.unpaid').length === 2);
    } finally { global.fetch = saved; }
  }

  /* 4. Fecha del saldo */
  {
    const a = account();
    db.upsertCompanyProfile(a.id, { cash_balance: 5000, cash_balance_date: ago(20), cash_alert_threshold: 100 });
    await checkAsync('S21 previsión: cambiar solo el colchón no pone el saldo a fecha de hoy', put('/api/profile', { cashBalance: 5000, cashAlertThreshold: 300 }, a.tok), r => r.data.profile.cashBalanceDate === ago(20) && r.data.profile.cashAlertThreshold === 300);
    await checkAsync('S21 previsión: guardar otra vez el mismo saldo lo confirma con fecha de hoy', put('/api/profile', { cashBalance: 5000, cashAlertThreshold: 300 }, a.tok), r => r.data.profile.cashBalanceDate === new Date().toISOString().slice(0, 10));
    db.upsertCompanyProfile(a.id, { cash_balance_date: ago(20) });
    await checkAsync('S21 previsión: un saldo nuevo lleva la fecha de hoy aunque cambie el colchón', put('/api/profile', { cashBalance: 4000, cashAlertThreshold: 500 }, a.tok), r => r.data.profile.cashBalance === 4000 && r.data.profile.cashBalanceDate === new Date().toISOString().slice(0, 10));
  }
};
