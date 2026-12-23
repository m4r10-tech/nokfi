/**
 * test/session21-aprobar.tests.js — S21, idea 1: el dueño aprueba (desde el
 * email, Inicio o Agentes) y Nokfi lo hace, una sola vez.
 */
'use strict';

module.exports = async function aprobarTests({ post, get, call, check, checkAsync, getDB }) {
  const crypto = require('crypto');
  const db = require('../db/database');
  const F = require('../db/finance');
  const A = require('../db/agents');
  const D = require('../db/invoicing');
  const S = require('../services/approvals');
  const { createApiKey, revokeApiKey } = require('../db/apikeys');
  const { buildApprovalEmail, ACTIONS } = require('../utils/ownerEmails');
  const { addDays } = require('../utils/finance');
  const today = new Date().toISOString().slice(0, 10), ago = (n) => addDays(today, -n);
  const rate = process.env.API_RATE_PER_MINUTE; process.env.API_RATE_PER_MINUTE = '100000';
  let n = 0;
  const account = (plan = 'pro') => {
    n++;
    const id = Number(getDB().prepare("INSERT INTO licenses (key, email, plan, status, password_hash) VALUES (?, ?, ?, 'active', 'x')").run(`S21B-BBBB-CCCC-${1000 + n}`, `s21b-${n}@example.com`, plan).lastInsertRowid);
    return { id, tok: db.createSession(id, crypto.randomBytes(4).toString('hex')).token };
  };
  const tool = (key, name, body = {}) => post(`/api/v1/agent/${name}`, body, key);
  const web = (tok, path, body) => call('POST', path, { body, auth: tok });
  const exp = (o = {}) => ({ type: 'expense', party_name: 'Alquiler Local SL', party_nif: 'B76543214', invoice_number: 'A-1', invoice_date: ago(3), base: 500, vat_rate: 21, vat_amount: 105, total: 605, ...o });

  // Emails capturados; lo local sigue siendo real.
  const mails = [];
  const saved = { fetch: global.fetch, key: process.env.RESEND_API_KEY };
  process.env.RESEND_API_KEY = 're_test';
  global.fetch = async (u, o) => { if (String(u).includes('resend')) mails.push(JSON.parse(o.body)); return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; };
  const flush = () => new Promise(r => setTimeout(r, 20));
  const tokenOf = (m) => /\/app\/aprobar#([\w-]+)"/.exec(m.html)?.[1];
  const view = (token) => post('/api/approvals/link/view', { token });
  const decide = (token, approve) => post('/api/approvals/link/decide', { token, approve });

  try {
    const a = account(), key = createApiKey(a.id, 'Claude');
    db.upsertCompanyProfile(a.id, { lang: 'es' });

    /* Email + enlace */
    const ask = await tool(key.key, 'add_ledger_entries', { entries: [exp()] }); await flush();
    const m = mails[0], tk = m && tokenOf(m);
    check('S21 aprobar: el dueño recibe un email con lo que se pide, el importe y el enlace', () => ask.status === 403 && mails.length === 1 && m.to[0] === 's21b-1@example.com' && /Claude: Añadir apuntes al libro · 605,00/.test(m.subject) && m.html.includes('Alquiler Local SL') && !!tk);
    check('S21 aprobar: en la BD solo está la huella del enlace', () => { const r = getDB().prepare('SELECT * FROM approval_links WHERE license_id = ?').get(a.id); return r.token_hash !== tk && !JSON.stringify(r).includes(tk); });
    await tool(key.key, 'add_ledger_entries', { entries: [exp()] }); await flush();
    check('S21 aprobar: si el agente insiste, no llega otro email', () => mails.length === 1);
    await checkAsync('S21 aprobar: abrir el enlace enseña la petición y no hace nada (sin datos internos)', view(tk), r => r.status === 200 && r.data.status === 'pending' && r.data.agent === 'Claude' && r.data.amount === 605 && r.data.key_id === undefined && r.data.args === undefined && F.allEntries(a.id).length === 0);
    await checkAsync('S21 aprobar: sin true/false → 400; enlace inventado o vacío → 404', Promise.all([post('/api/approvals/link/decide', { token: tk, approve: 'true' }), decide('x'.repeat(43), true), post('/api/approvals/link/view', {})]), ([x, y, z]) => x.status === 400 && y.status === 404 && z.status === 404);
    const [d1, d2] = await Promise.all([decide(tk, true), decide(tk, true)]);
    check('S21 aprobar: al aprobar, Nokfi lo hace; dos clics a la vez lo hacen una sola vez', () => [d1.status, d2.status].sort().join() === '200,404' && [d1, d2].find(x => x.status === 200).data.executed === true && F.allEntries(a.id).length === 1);
    await checkAsync('S21 aprobar: el enlace ya usado lo dice y no se puede cambiar de idea', Promise.all([view(tk), decide(tk, false)]), ([v, d]) => !!v.data.executed_at && d.status === 404 && F.allEntries(a.id).length === 1);
    await checkAsync('S21 get_approval: el agente ve que está hecho y el resultado', tool(key.key, 'get_approval', { approval_id: ask.data.approval_id }), r => r.data.status === 'done' && r.data.result.added === 1);
    const again = await tool(key.key, 'add_ledger_entries', { entries: [exp()] });
    check('S21 aprobar: si el agente repite la llamada recibe el resultado, sin duplicar', () => again.status === 200 && again.data.added === 1 && F.allEntries(a.id).length === 1);
    check('S21 aprobar: el comprobante firmado dice que lo aprobó el dueño', () => A.listActions(a.id, { limit: 5 }).some(x => x.receipt.verdict === 'done' && x.receipt.reasons.includes('approved_by_owner')));
    await checkAsync('S21 get_approval: otro agente no lo ve', tool(createApiKey(a.id, 'otro').key, 'get_approval', { approval_id: ask.data.approval_id }), r => r.status === 404);

    /* Rechazar */
    const no = await tool(key.key, 'add_ledger_entries', { entries: [exp({ invoice_number: 'A-2' })] }); await flush();
    await checkAsync('S21 rechazar desde el email: no se hace y el agente lo sabe', (async () => [await decide(tokenOf(mails[1]), false), await tool(key.key, 'get_approval', { approval_id: no.data.approval_id }), await tool(key.key, 'add_ledger_entries', { entries: [exp({ invoice_number: 'A-2' })] })])(), ([d, g, r]) => d.data.status === 'rejected' && d.data.executed === false && g.data.status === 'rejected' && r.data.error === 'owner_rejected' && F.allEntries(a.id).length === 1);

    /* Facturas: emitir una sola vez aunque el agente repita */
    await call('PUT', '/api/invoicing/settings', { body: { legal_name: 'Yo SL', tax_id: 'B12345674', address: 'C/ Uno 1', postal_code: '28001', city: 'Madrid' }, auth: a.tok });
    A.saveProfile(a.id, key.id, { name: 'Ana', levels: { collections: 2, expenses: 2, invoices: 2, taxes: 2 }, max_amount: null });
    const inv = { customer: { name: 'Cliente SL', tax_id: 'B76543214' }, lines: [{ description: 'Trabajo', quantity: 1, unit_price: 100 }] };
    const issue = (k) => call('POST', '/api/v1/invoices', { body: inv, headers: { Authorization: `Bearer ${key.key}`, 'Idempotency-Key': k } });
    const ia = await issue('s21-1');
    await checkAsync('S21 pendientes: salen en /api/approvals y en el panel de Inicio, con el nombre del agente', Promise.all([get('/api/approvals', a.tok), get('/api/dashboard', a.tok)]), ([l, h]) => l.data.approvals.length === 1 && l.data.approvals[0].agent === 'Ana' && l.data.approvals[0].kind === 'agent' && h.data.approvals.length === 1);
    const other = account();
    await checkAsync('S21 aprobar: otra cuenta o sin sesión no puede', Promise.all([web(other.tok, `/api/approvals/agent/${ia.data.approval_id}`, { approve: true }), web(undefined, `/api/approvals/agent/${ia.data.approval_id}`, { approve: true }), web(a.tok, `/api/approvals/constructor/${ia.data.approval_id}`, { approve: true })]), ([x, y, z]) => x.status === 404 && y.status === 401 && z.status === 404);
    const ok = await web(a.tok, `/api/approvals/agent/${ia.data.approval_id}`, { approve: true });
    const rep = await issue('s21-1'), rep2 = await issue('s21-1');
    check('S21 aprobar una factura: se emite sola y repetir la llamada devuelve esa misma', () => ok.data.executed && D.listInvoices(a.id).length === 1 && rep.status === 201 && rep.data.id === D.listInvoices(a.id)[0].id && rep2.data.id === rep.data.id);

    /* No se pudo hacer */
    const [eid] = F.insertEntries(a.id, [F.normalizeEntry({ type: 'income', party_name: 'Moroso', invoice_date: ago(9), base: 10, vat_rate: 0, vat_amount: 0, total: 10 }).entry]);
    const pay = await tool(key.key, 'mark_entry_paid', { ledger_entry_id: eid });
    F.updateEntry(a.id, eid, { paid: true, paid_at: ago(1) });
    await checkAsync('S21 aprobar algo que ya no se puede hacer: lo dice, con el motivo, y no toca nada', (async () => [await web(a.tok, `/api/approvals/agent/${pay.data.approval_id}`, { approve: true }), await tool(key.key, 'get_approval', { approval_id: pay.data.approval_id })])(), ([r, g]) => r.status === 200 && r.data.executed === false && r.data.error.error === 'already_paid' && g.data.status === 'failed' && F.getEntry(a.id, eid).paid_at === ago(1));

    /* Agente desconectado y plan sin API */
    const gone = createApiKey(a.id, 'temporal');
    const g1 = await tool(gone.key, 'add_ledger_entries', { entries: [exp({ invoice_number: 'A-9' })] });
    revokeApiKey(a.id, gone.id);
    await checkAsync('S21 aprobar: de un agente desconectado no se hace nada, pero se puede rechazar', (async () => [await web(a.tok, `/api/approvals/agent/${g1.data.approval_id}`, { approve: true }), await web(a.tok, `/api/approvals/agent/${g1.data.approval_id}`, { approve: false })])(), ([x, y]) => x.status === 409 && x.data.error === 'agent_disconnected' && y.status === 200 && !F.allEntries(a.id).some(e => e.invoice_number === 'A-9'));

    /* Caducado, desactivado y tope diario */
    await flush();
    const b = account(), bk = createApiKey(b.id, 'k');
    const before = mails.length;
    await tool(bk.key, 'add_ledger_entries', { entries: [exp()] }); await flush();
    const bt = tokenOf(mails[before]);
    getDB().prepare("UPDATE approval_links SET expires_at = datetime('now', '-1 minute') WHERE license_id = ?").run(b.id);
    await checkAsync('S21 enlace caducado → 404 y no se hace nada', Promise.all([view(bt), decide(bt, true)]), rs => rs.every(r => r.status === 404) && F.allEntries(b.id).length === 0);
    await checkAsync('S21 avisos por email: se pueden desactivar', (async () => { const r = await call('PUT', '/api/dev/agents/approval-emails', { body: { enabled: false }, auth: b.tok }); await tool(bk.key, 'add_ledger_entries', { entries: [exp({ invoice_number: 'B-1' })] }); await flush(); return r; })(), r => r.data.enabled === false && mails.length === before + 1 && A.listApprovals(b.id, { pending: true }).length === 2);
    A.setApprovalEmails(b.id, true);
    for (let i = 0; i < 14; i++) await tool(bk.key, 'add_ledger_entries', { entries: [exp({ invoice_number: `C-${i}` })] });
    await flush();
    check('S21 avisos por email: como mucho 10 al día; el resto espera en Inicio', () => mails.filter(x => x.to[0] === 's21b-2@example.com' || x.to[0] === 's21b-3@example.com').length === S.MAX_EMAILS_DAY && A.listApprovals(b.id, { pending: true }).length === 16);

    /* Modo prueba, idiomas, HTML y limpieza */
    const t0 = mails.length, tkey = createApiKey(b.id, 't', { mode: 'test' });
    await tool(tkey.key, 'mark_entry_paid', { ledger_entry_id: 2 }); await flush();
    check('S21 modo prueba: no manda emails', () => mails.length === t0);
    check('S21 email: los 6 idiomas completos y sin HTML del agente', () => ['es', 'en', 'fr', 'de', 'it', 'pl'].every(lang => Object.keys(ACTIONS.es).every(k => ACTIONS[lang][k]) && ((h) => !/undefined|Invalid|<img/.test(h.html) && h.html.includes('&lt;img'))(buildApprovalEmail({ lang, token: 'T', others: 2, approval: { agent: '<img src=x>', tool: 'add_ledger_entries', amount: 5, summary: { items: ['−5 € · <img src=x> · 2026-01-02'] }, expires_at: '2026-01-09 10:00:00' } }))));
    check('S21 limpieza: lo caducado pierde el contenido y el enlace', () => { getDB().prepare("UPDATE agent_approvals SET expires_at = datetime('now', '-2 day') WHERE license_id = ?").run(b.id); getDB().prepare("UPDATE approval_links SET expires_at = datetime('now', '-2 day') WHERE license_id = ?").run(b.id); A.purgeApprovals(); A.purgeApprovalLinks(); return getDB().prepare('SELECT COUNT(*) c FROM agent_approvals WHERE license_id = ? AND args_json IS NOT NULL').get(b.id).c === 0 && getDB().prepare('SELECT COUNT(*) c FROM approval_links WHERE license_id = ?').get(b.id).c === 0; });
    await checkAsync('S21 descargar mis datos incluye los permisos', get('/api/me/export', a.tok), r => r.data.agents.approvals.length >= 4 && Array.isArray(r.data.agents.approval_contents));
  } finally {
    global.fetch = saved.fetch;
    if (saved.key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = saved.key;
    if (rate === undefined) delete process.env.API_RATE_PER_MINUTE; else process.env.API_RATE_PER_MINUTE = rate;
  }
};
