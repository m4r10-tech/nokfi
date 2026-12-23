/**
 * db/decisions.js — S22 «¿Acerté?»: los cambios que el dueño apunta y lo que esperaba de cada uno.
 * La media de antes se guarda al apuntarlo: borrar luego una factura vieja no mueve la comparación.
 * Las cuentas están en services/decisions.js.
 */
'use strict';

const { getDB } = require('./database');

function runDecisionsSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS decisions (
      id               INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id       INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      kind             TEXT    NOT NULL,
      params_json      TEXT    NOT NULL DEFAULT '{}',
      label            TEXT    NOT NULL,
      metric           TEXT    NOT NULL CHECK(metric IN ('billed','spent')),
      start_date       TEXT    NOT NULL,
      baseline_monthly REAL    NOT NULL,
      baseline_from    TEXT    NOT NULL,
      baseline_to      TEXT    NOT NULL,
      expected_monthly REAL    NOT NULL,
      status           TEXT    NOT NULL DEFAULT 'tracking' CHECK(status IN ('tracking','done')),
      result_json      TEXT    DEFAULT NULL,
      created_at       TEXT    NOT NULL,
      done_at          TEXT    DEFAULT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_decisions_license ON decisions (license_id, status);
  `);
}

const json = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
const sql = (d) => d.toISOString().slice(0, 19).replace('T', ' ');
const toRow = (r) => { if (!r) return null; const { license_id: _l, params_json, result_json, ...x } = r; return { ...x, params: json(params_json, {}), result: json(result_json, null) }; };

const get = (license_id, id) => toRow(getDB().prepare('SELECT * FROM decisions WHERE license_id = ? AND id = ?').get(license_id, id));
const list = (license_id) => getDB().prepare('SELECT * FROM decisions WHERE license_id = ? ORDER BY start_date DESC, id DESC').all(license_id).map(toRow);
const countTracking = (license_id) => getDB().prepare("SELECT COUNT(*) n FROM decisions WHERE license_id = ? AND status = 'tracking'").get(license_id).n;
function create(license_id, d, now) {
  const info = getDB().prepare(`INSERT INTO decisions (license_id, kind, params_json, label, metric, start_date, baseline_monthly, baseline_from, baseline_to, expected_monthly, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(license_id, d.kind, JSON.stringify(d.params), d.label, d.metric, d.start_date, d.baseline_monthly, d.baseline_from, d.baseline_to, d.expected_monthly, sql(now));
  return get(license_id, Number(info.lastInsertRowid));
}
/** Solo mientras está en marcha: lo que se esperaba de una terminada ya no se cambia. */
const update = (license_id, id, { label, expected_monthly }) => getDB().prepare("UPDATE decisions SET label = ?, expected_monthly = ? WHERE license_id = ? AND id = ? AND status = 'tracking'").run(label, expected_monthly, license_id, id).changes > 0;
/** El resultado se guarda una sola vez. */
const finish = (license_id, id, result, now) => getDB().prepare("UPDATE decisions SET status = 'done', result_json = ?, done_at = ? WHERE license_id = ? AND id = ? AND status = 'tracking'").run(JSON.stringify(result), sql(now), license_id, id).changes > 0;
const remove = (license_id, id) => getDB().prepare('DELETE FROM decisions WHERE license_id = ? AND id = ?').run(license_id, id).changes > 0;
/** Terminadas en los últimos 30 días cuyo email aún no ha salido (un email que falla deja su caso en «gone»). */
const toNotify = (license_id, now) => getDB().prepare(`SELECT d.* FROM decisions d WHERE d.license_id = ? AND d.status = 'done' AND d.done_at >= ?
    AND NOT EXISTS (SELECT 1 FROM automation_runs r WHERE r.license_id = d.license_id AND r.recipe = 'decision_result' AND r.case_key = CAST(d.id AS TEXT) AND r.status != 'gone') ORDER BY d.id`)
  .all(license_id, sql(new Date(now.getTime() - 30 * 86400000))).map(toRow);

module.exports = { runDecisionsSchema, get, list, countTracking, create, update, finish, remove, toNotify, exportDecisions: list };
