/**
 * db/away.js — S22 «Modo vacaciones»: las ausencias del dueño y lo que decidió por él su persona de confianza.
 *   away_periods    una fila por ausencia (planned → active → done, o cancelled). Solo una abierta por cuenta
 *   away_decisions  qué decidió esa persona, y si se hizo
 * Del enlace para aceptar solo se guarda la huella. El email de la persona se borra al terminar o si dice que no.
 * changes_json: { receta: { set (lo que se pidió para esos días), was (cómo estaba), put (cómo quedó), end } }.
 */
'use strict';

const { getDB } = require('./database');

function runAwaySchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS away_periods (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id     INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      starts_on      TEXT    NOT NULL,
      ends_on        TEXT    NOT NULL,
      owner_name     TEXT    NOT NULL DEFAULT '',
      delegate_name  TEXT    NOT NULL DEFAULT '',
      delegate_email TEXT    NOT NULL DEFAULT '',
      cap            REAL    DEFAULT NULL,
      status         TEXT    NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','active','done','cancelled')),
      confirm_hash   TEXT    DEFAULT NULL,
      invited_at     TEXT    DEFAULT NULL,
      invite_tries   INTEGER NOT NULL DEFAULT 0,
      confirmed_at   TEXT    DEFAULT NULL,
      declined_at    TEXT    DEFAULT NULL,
      decline_notified_at TEXT DEFAULT NULL,
      changes_json   TEXT    NOT NULL DEFAULT '{}',
      last_daily     TEXT    DEFAULT NULL,
      summary_sent_at TEXT   DEFAULT NULL,
      created_at     TEXT    NOT NULL,
      ended_at       TEXT    DEFAULT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_away_open ON away_periods (license_id) WHERE status IN ('planned','active');
    CREATE UNIQUE INDEX IF NOT EXISTS idx_away_confirm ON away_periods (confirm_hash) WHERE confirm_hash IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_away_license ON away_periods (license_id, status);
    CREATE TABLE IF NOT EXISTS away_decisions (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      away_id     INTEGER NOT NULL REFERENCES away_periods(id) ON DELETE CASCADE,
      license_id  INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      kind        TEXT    NOT NULL,
      ref_id      INTEGER NOT NULL,
      approve     INTEGER NOT NULL,
      done        INTEGER NOT NULL DEFAULT 0,
      decided_at  TEXT    NOT NULL,
      UNIQUE (away_id, kind, ref_id)
    );
    CREATE INDEX IF NOT EXISTS idx_away_decisions ON away_decisions (license_id, away_id);
  `);
}

const crypto = require('crypto');
const json = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
const sql = (d) => d.toISOString().slice(0, 19).replace('T', ' ');
const hashOf = (t) => crypto.createHash('sha256').update(t).digest('hex');
const toRow = (r) => { if (!r) return null; const { changes_json, ...x } = r; return { ...x, changes: json(changes_json, {}) }; };

const get = (license_id, id) => toRow(getDB().prepare('SELECT * FROM away_periods WHERE license_id = ? AND id = ?').get(license_id, id));
const open = (license_id) => toRow(getDB().prepare("SELECT * FROM away_periods WHERE license_id = ? AND status IN ('planned','active')").get(license_id));
const last = (license_id, since) => toRow(getDB().prepare("SELECT * FROM away_periods WHERE license_id = ? AND status = 'done' AND ended_at >= ? ORDER BY id DESC LIMIT 1").get(license_id, since));
/** Las que tienen algo que hacer: abiertas, o terminadas sin que haya salido el resumen. */
const listDue = (since) => getDB().prepare("SELECT * FROM away_periods WHERE status IN ('planned','active') OR (status = 'done' AND summary_sent_at IS NULL AND ended_at >= ?) ORDER BY id").all(since).map(toRow);

/** null si ya hay una abierta (lo impide el índice único, también con dos peticiones a la vez). */
function create(license_id, p, now) {
  const info = getDB().prepare('INSERT OR IGNORE INTO away_periods (license_id, starts_on, ends_on, owner_name, delegate_name, delegate_email, cap, changes_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(license_id, p.starts_on, p.ends_on, p.owner_name, p.delegate_name, p.delegate_email, p.cap, JSON.stringify(p.changes), sql(now));
  return info.changes ? get(license_id, Number(info.lastInsertRowid)) : null;
}
/** Solo antes de empezar. `fresh`: la persona es otra y tiene que aceptar de nuevo; el enlace anterior deja de valer. */
const update = (license_id, id, p, fresh) => getDB().prepare(`UPDATE away_periods SET starts_on = ?, ends_on = ?, owner_name = ?, delegate_name = ?, delegate_email = ?, cap = ?, changes_json = ?
    ${fresh ? ', confirm_hash = NULL, invited_at = NULL, invite_tries = 0, confirmed_at = NULL, declined_at = NULL, decline_notified_at = NULL' : ''} WHERE license_id = ? AND id = ? AND status = 'planned'`)
  .run(p.starts_on, p.ends_on, p.owner_name, p.delegate_name, p.delegate_email, p.cap, JSON.stringify(p.changes), license_id, id).changes > 0;
const saveChanges = (license_id, id, changes) => getDB().prepare('UPDATE away_periods SET changes_json = ? WHERE license_id = ? AND id = ?').run(JSON.stringify(changes), license_id, id);
const begin = (license_id, id) => getDB().prepare("UPDATE away_periods SET status = 'active' WHERE license_id = ? AND id = ? AND status = 'planned'").run(license_id, id).changes > 0;
/** Terminar o cancelar, una sola vez: se borra el email de la persona y su enlace deja de valer. */
const close = (license_id, id, status, ended_at) => getDB().prepare("UPDATE away_periods SET status = ?, ended_at = ?, delegate_email = '', confirm_hash = NULL WHERE license_id = ? AND id = ? AND status IN ('planned','active')").run(status, ended_at, license_id, id).changes > 0;

/* ── La persona de confianza ── */
/** Un enlace nuevo para aceptar: el anterior deja de valer. */
function newToken(license_id, id) {
  const token = crypto.randomBytes(32).toString('base64url');
  getDB().prepare("UPDATE away_periods SET confirm_hash = ? WHERE license_id = ? AND id = ? AND status IN ('planned','active')").run(hashOf(token), license_id, id);
  return token;
}
const invited = (license_id, id, token, ok, now) => getDB().prepare('UPDATE away_periods SET invited_at = CASE WHEN ? THEN ? ELSE invited_at END, invite_tries = invite_tries + 1 WHERE license_id = ? AND id = ? AND confirm_hash = ?').run(ok ? 1 : 0, sql(now), license_id, id, hashOf(token));
const byToken = (token) => (typeof token === 'string' && /^[A-Za-z0-9_-]{40,50}$/.test(token) ? toRow(getDB().prepare("SELECT * FROM away_periods WHERE confirm_hash = ? AND status IN ('planned','active')").get(hashOf(token))) : null);
const confirm = (license_id, id, now) => getDB().prepare('UPDATE away_periods SET confirmed_at = ? WHERE license_id = ? AND id = ? AND confirmed_at IS NULL AND declined_at IS NULL').run(sql(now), license_id, id).changes > 0;
const decline = (license_id, id, now) => getDB().prepare("UPDATE away_periods SET declined_at = ?, delegate_email = '' WHERE license_id = ? AND id = ? AND declined_at IS NULL").run(sql(now), license_id, id).changes > 0;

/* ── Emails al dueño, una vez cada uno: se reserva antes de enviar y se suelta si no sale ── */
const COLUMNS = ['last_daily', 'summary_sent_at', 'decline_notified_at'];
function claim(license_id, id, column, from, to) {
  if (!COLUMNS.includes(column)) throw new Error('columna');
  return getDB().prepare(`UPDATE away_periods SET ${column} = ? WHERE license_id = ? AND id = ? AND ${column} IS ?`).run(to, license_id, id, from).changes > 0;
}

/* ── Enlaces de aprobar que tiene la persona (approval_links.away_id) ── */
/** ¿Ya le ha llegado esta petición? Una que caduca y se vuelve a pedir lleva otra fecha: cuenta como nueva. */
const linked = (away_id, a) => !!getDB().prepare('SELECT 1 FROM approval_links WHERE away_id = ? AND kind = ? AND ref_id = ? AND expires_at = ?').get(away_id, a.kind, a.id, a.expires_at);
const unlink = (away_id, token) => getDB().prepare('DELETE FROM approval_links WHERE away_id = ? AND token_hash = ?').run(away_id, hashOf(token));

const addDecision = (p, a, approve, done, now) => getDB().prepare(`INSERT INTO away_decisions (away_id, license_id, kind, ref_id, approve, done, decided_at) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(away_id, kind, ref_id) DO UPDATE SET approve = excluded.approve, done = excluded.done, decided_at = excluded.decided_at`).run(p.id, p.license_id, a.kind, a.id, approve ? 1 : 0, done ? 1 : 0, sql(now));
const listDecisions = (license_id, away_id) => getDB().prepare('SELECT kind, ref_id, approve, done, decided_at FROM away_decisions WHERE license_id = ? AND away_id = ? ORDER BY id').all(license_id, away_id).map(d => ({ ...d, approve: !!d.approve, done: !!d.done }));

const exportAway = (license_id) => getDB().prepare('SELECT * FROM away_periods WHERE license_id = ? ORDER BY id').all(license_id).map(toRow).map(({ confirm_hash: _h, license_id: _l, ...p }) => ({ ...p, decisions: listDecisions(license_id, p.id) }));

module.exports = { runAwaySchema, sql, get, open, last, listDue, create, update, saveChanges, begin, close, newToken, invited, byToken, confirm, decline, claim, linked, unlink, addDecision, listDecisions, exportAway };
