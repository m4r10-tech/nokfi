/**
 * db/goals.js — S22 «Ponle una meta»: cuánto dinero quiere tener el dueño en el banco el último día de un mes.
 *   goals       una en marcha por cuenta, como mucho
 *   goal_steps  los pasos propuestos, cada uno una vez. En `ref`, la factura y su etapa o el presupuesto y su recordatorio
 *   goal_weeks  a cuánto iba cada lunes (projection es null si después se cambió de mes: ya no se compara)
 * Las cuentas están en services/goals/plan.js. «Lo que falta» y subir precios se calculan: no se guardan.
 */
'use strict';

const { getDB } = require('./database');

function runGoalsSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS goals (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id     INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      amount         REAL    NOT NULL,
      on_date        TEXT    NOT NULL,
      status         TEXT    NOT NULL DEFAULT 'active' CHECK(status IN ('active','reached','missed','unknown','dropped')),
      closed_balance REAL    DEFAULT NULL,
      told           INTEGER NOT NULL DEFAULT 0,
      created_at     TEXT    NOT NULL,
      closed_at      TEXT    DEFAULT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_goals_active ON goals (license_id) WHERE status = 'active';
    CREATE INDEX IF NOT EXISTS idx_goals_license ON goals (license_id);
    CREATE TABLE IF NOT EXISTS goal_steps (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      goal_id    INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
      license_id INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      kind       TEXT    NOT NULL CHECK(kind IN ('claim','quote','cut')),
      ref        TEXT    NOT NULL,
      amount     REAL    NOT NULL,
      due_on     TEXT    NOT NULL,
      status     TEXT    NOT NULL DEFAULT 'open' CHECK(status IN ('open','asked','done','skipped','gone')),
      decided_at TEXT    DEFAULT NULL,
      UNIQUE (goal_id, kind, ref)
    );
    CREATE INDEX IF NOT EXISTS idx_goal_steps_license ON goal_steps (license_id, kind);
    CREATE TABLE IF NOT EXISTS goal_weeks (
      goal_id    INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
      license_id INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      week       TEXT    NOT NULL,
      projection REAL    DEFAULT NULL,
      gap        REAL    DEFAULT NULL,
      PRIMARY KEY (goal_id, week)
    );
  `);
}

const sql = (d) => d.toISOString().slice(0, 19).replace('T', ' ');
const one = (q, ...a) => getDB().prepare(q).get(...a) || null;
const all = (q, ...a) => getDB().prepare(q).all(...a);
const run = (q, ...a) => getDB().prepare(q).run(...a).changes > 0;

const get = (license_id, id) => one('SELECT * FROM goals WHERE license_id = ? AND id = ?', license_id, id);
const active = (license_id) => one("SELECT * FROM goals WHERE license_id = ? AND status = 'active'", license_id);
/** La última que llegó a su fecha (las que se dejan no cuentan). */
const lastClosed = (license_id) => one("SELECT * FROM goals WHERE license_id = ? AND status IN ('reached','missed','unknown') ORDER BY closed_at DESC, id DESC LIMIT 1", license_id);
/** null si ya hay una en marcha: lo impide el índice único. */
function create(license_id, { amount, on_date }, now) {
  const r = getDB().prepare('INSERT OR IGNORE INTO goals (license_id, amount, on_date, created_at) VALUES (?, ?, ?, ?)').run(license_id, amount, on_date, sql(now));
  return r.changes ? get(license_id, Number(r.lastInsertRowid)) : null;
}
function update(license_id, id, { amount, on_date }) {
  return getDB().transaction(() => {
    const cur = get(license_id, id);
    if (cur.on_date !== on_date) run('UPDATE goal_weeks SET projection = NULL, gap = NULL WHERE license_id = ? AND goal_id = ?', license_id, id);
    return run("UPDATE goals SET amount = ?, on_date = ? WHERE license_id = ? AND id = ? AND status = 'active'", amount, on_date, license_id, id);
  })();
}
/** Se cierra una sola vez. told = 1: el dueño ya lo sabe, no hace falta decírselo por email. */
const close = (license_id, id, status, { balance = null, told = false } = {}, now) => run("UPDATE goals SET status = ?, closed_balance = ?, told = ?, closed_at = ? WHERE license_id = ? AND id = ? AND status = 'active'", status, balance, told ? 1 : 0, sql(now), license_id, id);
/** Terminadas en los últimos 30 días cuyo resultado aún no se ha enviado. */
const toTell = (license_id, now) => all(`SELECT * FROM goals g WHERE license_id = ? AND status IN ('reached','missed') AND told = 0 AND closed_at >= ?
    AND NOT EXISTS (SELECT 1 FROM automation_runs r WHERE r.license_id = g.license_id AND r.recipe = 'goal_weekly' AND r.case_key = 'result:' || g.id AND r.status != 'gone') ORDER BY id`, license_id, sql(new Date(now.getTime() - 30 * 86400000)));

const steps = (license_id, goal_id) => all('SELECT * FROM goal_steps WHERE license_id = ? AND goal_id = ? ORDER BY id', license_id, goal_id);
const step = (license_id, goal_id, id) => one('SELECT * FROM goal_steps WHERE license_id = ? AND goal_id = ? AND id = ?', license_id, goal_id, id);
/** Guarda los pasos de ahora: los nuevos entran, los que ya no hacen falta pasan a «gone» y vuelven si hacen falta otra vez. */
function syncSteps(license_id, goal_id, list) {
  getDB().transaction(() => {
    const now = new Set(list.map(s => `${s.kind}|${s.ref}`));
    for (const s of steps(license_id, goal_id)) if (['open', 'asked'].includes(s.status) && !now.has(`${s.kind}|${s.ref}`)) run("UPDATE goal_steps SET status = 'gone' WHERE id = ?", s.id);
    const put = getDB().prepare(`INSERT INTO goal_steps (goal_id, license_id, kind, ref, amount, due_on) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(goal_id, kind, ref) DO UPDATE SET amount = excluded.amount, due_on = excluded.due_on, status = CASE WHEN status = 'gone' THEN 'open' ELSE status END WHERE status IN ('open','asked','gone')`);
    for (const s of list) put.run(goal_id, license_id, s.kind, s.ref, s.amount, s.due_on);
  })();
  return steps(license_id, goal_id);
}
const setStep = (license_id, id, from, to, now = null) => run(`UPDATE goal_steps SET status = ?, decided_at = COALESCE(?, decided_at) WHERE license_id = ? AND id = ? AND status IN (${from.map(() => '?').join(',')})`, to, now ? sql(now) : null, license_id, id, ...from);
/** Recordatorios de un presupuesto ya hechos, con cualquier meta: `ref` es «presupuesto:número». */
const quoteReminders = (license_id, quote_id) => one("SELECT COUNT(DISTINCT ref) n, MAX(decided_at) last FROM goal_steps WHERE license_id = ? AND kind = 'quote' AND status = 'done' AND ref LIKE ?", license_id, `${Number(quote_id)}:%`);

const week = (license_id, goal_id, w) => one('SELECT * FROM goal_weeks WHERE license_id = ? AND goal_id = ? AND week = ?', license_id, goal_id, w);
const weekBefore = (license_id, goal_id, w) => one('SELECT * FROM goal_weeks WHERE license_id = ? AND goal_id = ? AND week < ? ORDER BY week DESC LIMIT 1', license_id, goal_id, w);
/** El plan de la semana se guarda una vez: con él se eligen los pasos que piden permiso (los de la anterior dejan de pedirlo). */
function saveWeek(license_id, goal_id, w, { projection, gap }, ask) {
  return getDB().transaction(() => {
    if (!run('INSERT OR IGNORE INTO goal_weeks (goal_id, license_id, week, projection, gap) VALUES (?, ?, ?, ?, ?)', goal_id, license_id, w, projection, gap)) return false;
    run("UPDATE goal_steps SET status = 'open' WHERE license_id = ? AND goal_id = ? AND status = 'asked'", license_id, goal_id);
    for (const id of ask) setStep(license_id, id, ['open'], 'asked');
    return true;
  })();
}
const exportGoals = (license_id) => all('SELECT * FROM goals WHERE license_id = ? ORDER BY id', license_id).map(({ license_id: _l, ...g }) => ({ ...g,
  steps: steps(license_id, g.id).map(({ license_id: _x, goal_id: _g, ...s }) => s), weeks: all('SELECT week, projection, gap FROM goal_weeks WHERE license_id = ? AND goal_id = ? ORDER BY week', license_id, g.id) }));

module.exports = { runGoalsSchema, sql, get, active, lastClosed, create, update, close, toTell, steps, step, syncSteps, setStep, quoteReminders, week, weekBefore, saveWeek, exportGoals };
