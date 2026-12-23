/**
 * db/quote-deals.js — S22: presupuestos que se aceptan (y se negocian) con un enlace.
 *   quote_deals           un acuerdo por enlace creado: normas, lo que ya ha visto el cliente y lo que aceptó, firmado
 *   quote_deal_links      huella de cada enlace (el enlace en sí no se guarda; los de antes siguen valiendo)
 *   quote_deal_events     lo que ha ido pasando, para el dueño
 *   quote_deal_proposals  precios que propone el cliente y decide el dueño
 *   quote_deal_mails      emails que tienen que salir sí o sí: se apuntan con el cambio y se reintentan
 * Estados: open · accepted · declined (dijo que no) · void (lo anuló o cambió el dueño) ·
 *          cancelled (aceptado y se echaron atrás los dos) · withdrawn (el particular desistió)
 */
'use strict';

const crypto = require('crypto');
const { getDB } = require('./database');

function runQuoteDealsSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS quote_deals (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id      INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      quote_id        INTEGER NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
      status          TEXT    NOT NULL DEFAULT 'open' CHECK(status IN ('open','accepted','declined','void','cancelled','withdrawn')),
      valid_until     TEXT    NOT NULL,
      settings_json   TEXT    NOT NULL,
      snapshot_json   TEXT    NOT NULL,
      shown_json      TEXT    NOT NULL DEFAULT '{"shown":[],"answers":[],"exhausted":false}',
      rounds          INTEGER NOT NULL DEFAULT 0,
      first_viewed_at TEXT    DEFAULT NULL,
      accepted_json   TEXT    DEFAULT NULL,
      signature       TEXT    DEFAULT NULL,
      accepted_at     TEXT    DEFAULT NULL,
      deposit_json    TEXT    DEFAULT NULL,
      delivered_on    TEXT    DEFAULT NULL,
      withdrawn_json  TEXT    DEFAULT NULL,
      created_at      TEXT    NOT NULL,
      updated_at      TEXT    NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_quote_deals_open ON quote_deals(quote_id) WHERE status = 'open';
    CREATE INDEX IF NOT EXISTS idx_quote_deals_license ON quote_deals(license_id, status);
    CREATE INDEX IF NOT EXISTS idx_quote_deals_quote ON quote_deals(quote_id, id);
    CREATE TABLE IF NOT EXISTS quote_deal_links (
      token_hash  TEXT    PRIMARY KEY,
      license_id  INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      deal_id     INTEGER NOT NULL REFERENCES quote_deals(id) ON DELETE CASCADE,
      created_at  TEXT    NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_quote_deal_links ON quote_deal_links(deal_id);
    CREATE TABLE IF NOT EXISTS quote_deal_events (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id  INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      deal_id     INTEGER NOT NULL REFERENCES quote_deals(id) ON DELETE CASCADE,
      kind        TEXT    NOT NULL,
      data_json   TEXT    NOT NULL DEFAULT '{}',
      created_at  TEXT    NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_quote_deal_events ON quote_deal_events(deal_id, id);
    CREATE TABLE IF NOT EXISTS quote_deal_proposals (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id  INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      deal_id     INTEGER NOT NULL REFERENCES quote_deals(id) ON DELETE CASCADE,
      status      TEXT    NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','gone')),
      asked       REAL    NOT NULL,
      off         REAL    NOT NULL,
      total       REAL    NOT NULL,
      message     TEXT    NOT NULL DEFAULT '',
      name        TEXT    NOT NULL,
      email       TEXT    NOT NULL,
      created_at  TEXT    NOT NULL,
      decided_at  TEXT    DEFAULT NULL,
      expires_at  TEXT    NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_quote_deal_proposals ON quote_deal_proposals(license_id, status);
    CREATE TABLE IF NOT EXISTS quote_deal_mails (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id  INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      deal_id     INTEGER NOT NULL REFERENCES quote_deals(id) ON DELETE CASCADE,
      kind        TEXT    NOT NULL,
      to_email    TEXT    NOT NULL,
      data_json   TEXT    NOT NULL DEFAULT '{}',
      created_at  TEXT    NOT NULL,
      claimed_at  TEXT    DEFAULT NULL,
      sent_at     TEXT    DEFAULT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_quote_deal_mails ON quote_deal_mails(license_id, sent_at);
  `);
}

const json = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
const sql = (d) => d.toISOString().slice(0, 19).replace('T', ' ');
const toDeal = (r) => (r ? {
  id: r.id, license_id: r.license_id, quote_id: r.quote_id, status: r.status, valid_until: r.valid_until,
  settings: json(r.settings_json, {}), snapshot: json(r.snapshot_json, {}), state: { ...json(r.shown_json, { shown: [], answers: [], exhausted: false }), rounds: r.rounds },
  first_viewed_at: r.first_viewed_at, accepted: json(r.accepted_json, null), signature: r.signature, accepted_at: r.accepted_at,
  deposit: json(r.deposit_json, null), delivered_on: r.delivered_on, withdrawn: json(r.withdrawn_json, null), created_at: r.created_at
} : null);

const get = (license_id, id) => toDeal(getDB().prepare('SELECT * FROM quote_deals WHERE license_id = ? AND id = ?').get(license_id, id));
/** El último acuerdo del presupuesto (como mucho uno está abierto, y siempre es el último). */
const latest = (license_id, quote_id) => toDeal(getDB().prepare('SELECT * FROM quote_deals WHERE license_id = ? AND quote_id = ? ORDER BY id DESC LIMIT 1').get(license_id, quote_id));
const listAccepted = (license_id) => getDB().prepare("SELECT * FROM quote_deals WHERE license_id = ? AND status = 'accepted' ORDER BY id").all(license_id).map(toDeal);

function create(license_id, quote_id, { valid_until, settings, snapshot }, now) {
  const info = getDB().prepare('INSERT INTO quote_deals (license_id, quote_id, valid_until, settings_json, snapshot_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(license_id, quote_id, valid_until, JSON.stringify(settings), JSON.stringify(snapshot), sql(now), sql(now));
  return get(license_id, Number(info.lastInsertRowid));
}
/** Cambia de estado solo si sigue en `from` (atómico). Lo que estuviera pendiente de decidir deja de estarlo. */
function move(license_id, id, from, to, fields = {}, now = new Date()) {
  const cols = Object.keys(fields);
  const ok = getDB().prepare(`UPDATE quote_deals SET status = ?, updated_at = ?${cols.map(c => `, ${c} = ?`).join('')} WHERE license_id = ? AND id = ? AND status = ?`)
    .run(to, sql(now), ...cols.map(c => fields[c]), license_id, id, from).changes > 0;
  if (ok) getDB().prepare("UPDATE quote_deal_proposals SET status = 'gone', decided_at = ? WHERE deal_id = ? AND status = 'pending'").run(sql(now), id);
  return ok;
}
const saveState = (license_id, id, { shown, answers, exhausted, rounds }, now) => getDB().prepare('UPDATE quote_deals SET shown_json = ?, rounds = ?, updated_at = ? WHERE license_id = ? AND id = ?')
  .run(JSON.stringify({ shown, answers, exhausted }), rounds, sql(now), license_id, id);
const saveDeposit = (license_id, id, deposit, now) => getDB().prepare('UPDATE quote_deals SET deposit_json = ?, updated_at = ? WHERE license_id = ? AND id = ?').run(JSON.stringify(deposit), sql(now), license_id, id);
const saveDelivered = (license_id, id, date, now) => getDB().prepare("UPDATE quote_deals SET delivered_on = ?, updated_at = ? WHERE license_id = ? AND id = ? AND status = 'accepted'").run(date, sql(now), license_id, id).changes > 0;
const markViewed = (license_id, id, now) => getDB().prepare('UPDATE quote_deals SET first_viewed_at = ? WHERE license_id = ? AND id = ? AND first_viewed_at IS NULL').run(sql(now), license_id, id).changes > 0;

/* ── Enlaces ── */
const MAX_LINKS = 200;
const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');
function createLink(license_id, deal_id, now) {
  if (getDB().prepare('SELECT COUNT(*) n FROM quote_deal_links WHERE deal_id = ?').get(deal_id).n >= MAX_LINKS) return null;
  const token = crypto.randomBytes(32).toString('base64url');
  getDB().prepare('INSERT INTO quote_deal_links (token_hash, license_id, deal_id, created_at) VALUES (?, ?, ?, ?)').run(hash(token), license_id, deal_id, sql(now));
  return token;
}
function resolveLink(token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const l = getDB().prepare('SELECT license_id, deal_id FROM quote_deal_links WHERE token_hash = ?').get(hash(token));
  return l ? get(l.license_id, l.deal_id) : null;
}

/* ── Lo que ha pasado ── */
const addEvent = (license_id, deal_id, kind, data, now) => getDB().prepare('INSERT INTO quote_deal_events (license_id, deal_id, kind, data_json, created_at) VALUES (?, ?, ?, ?, ?)').run(license_id, deal_id, kind, JSON.stringify(data || {}), sql(now));
const listEvents = (license_id, deal_id) => getDB().prepare('SELECT kind, data_json, created_at FROM quote_deal_events WHERE license_id = ? AND deal_id = ? ORDER BY id').all(license_id, deal_id).map(e => ({ kind: e.kind, data: json(e.data_json, {}), at: e.created_at }));

/* ── Propuestas al dueño ── */
const getProposal = (license_id, id) => getDB().prepare('SELECT * FROM quote_deal_proposals WHERE license_id = ? AND id = ?').get(license_id, id) || null;
const listProposals = (license_id, deal_id) => getDB().prepare('SELECT * FROM quote_deal_proposals WHERE license_id = ? AND deal_id = ? ORDER BY id').all(license_id, deal_id);
const pendingProposals = (license_id, now) => getDB().prepare("SELECT * FROM quote_deal_proposals WHERE license_id = ? AND status = 'pending' AND expires_at > ? ORDER BY id").all(license_id, sql(now));
function addProposal(license_id, deal_id, p, now) {
  const info = getDB().prepare('INSERT INTO quote_deal_proposals (license_id, deal_id, asked, off, total, message, name, email, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(license_id, deal_id, p.asked, p.off, p.total, p.message, p.name, p.email, sql(now), p.expires_at);
  return getProposal(license_id, Number(info.lastInsertRowid));
}
const decideProposal = (license_id, id, approve, now) => getDB().prepare("UPDATE quote_deal_proposals SET status = ?, decided_at = ? WHERE license_id = ? AND id = ? AND status = 'pending' AND expires_at > ?")
  .run(approve ? 'approved' : 'rejected', sql(now), license_id, id, sql(now)).changes > 0;

/* ── Emails que tienen que salir ── */
const addMail = (license_id, deal_id, kind, to, data, now) => Number(getDB().prepare('INSERT INTO quote_deal_mails (license_id, deal_id, kind, to_email, data_json, created_at) VALUES (?, ?, ?, ?, ?, ?)')
  .run(license_id, deal_id, kind, to, JSON.stringify(data || {}), sql(now)).lastInsertRowid);
const toMail = (m) => (m ? { ...m, data: json(m.data_json, {}) } : null);
const getMail = (license_id, id) => toMail(getDB().prepare('SELECT * FROM quote_deal_mails WHERE license_id = ? AND id = ?').get(license_id, id));
const unsentMails = (license_id) => getDB().prepare('SELECT * FROM quote_deal_mails WHERE license_id = ? AND sent_at IS NULL ORDER BY id').all(license_id).map(toMail);
/** Uno solo lo envía aunque coincidan la petición y el reintento; si se cortó a medias, se libera a los 5 minutos. */
const claimMail = (license_id, id, now) => getDB().prepare('UPDATE quote_deal_mails SET claimed_at = ? WHERE license_id = ? AND id = ? AND sent_at IS NULL AND (claimed_at IS NULL OR claimed_at < ?)')
  .run(sql(now), license_id, id, sql(new Date(now.getTime() - 5 * 60000))).changes > 0;
const releaseMail = (license_id, id, sent, now) => getDB().prepare('UPDATE quote_deal_mails SET claimed_at = NULL, sent_at = ? WHERE license_id = ? AND id = ?').run(sent ? sql(now) : null, license_id, id);

const exportDeals = (license_id) => getDB().prepare('SELECT * FROM quote_deals WHERE license_id = ? ORDER BY id').all(license_id).map(toDeal)
  .map(({ license_id: _l, ...d }) => ({ ...d, events: listEvents(license_id, d.id), proposals: listProposals(license_id, d.id).map(({ license_id: _x, ...p }) => p) }));

module.exports = { runQuoteDealsSchema, sql, get, latest, listAccepted, create, move, saveState, saveDeposit, saveDelivered, markViewed, createLink, resolveLink, addEvent, listEvents,
  getProposal, listProposals, pendingProposals, addProposal, decideProposal, addMail, getMail, unsentMails, claimMail, releaseMail, exportDeals };
