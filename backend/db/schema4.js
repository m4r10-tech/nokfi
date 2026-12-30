/**
 * db/schema4.js — esquema de la sesión 4 (idempotente, se ejecuta en initDB).
 *
 * Todo con `CREATE TABLE IF NOT EXISTS` + `ensureColumn` (ALTER TABLE solo si
 * la columna no existe) → se puede ejecutar contra una BD nueva, una ya
 * migrada o la de producción sin errores ni pérdida de datos.
 *
 * Tablas nuevas:
 *   action_items    C2 — tareas del plan de acción de cada informe
 *   ledger_entries  V1 — libro de ingresos y gastos (facturas)
 *   tax_reserves    V2 — lo que el usuario lleva apartado para Hacienda
 *   tax_payments    S24 — trimestres que el dueño ha marcado como pagados: la previsión deja de restarlos
 *   api_keys        F4 — claves de API por licencia (hash, nunca en claro)
 *   client_errors   C8 — errores técnicos del frontend/backend (sin datos financieros)
 *   reminders_sent  C4 — avisos del calendario fiscal ya enviados (anti-duplicado)
 *   share_links     enlaces de solo lectura para la gestoría (token hasheado)
 *   ai_provider_usage consumo diario por proveedor de IA (tope de seguridad, sesión 7)
 *   api_calls       registro mínimo de llamadas a la API v1 (sesión 7)
 *   leak_dismissals proveedores descartados en Fugas ("No es una fuga", sesión 6)
 *   api_jobs, idempotency_keys, webhook_endpoints, webhook_deliveries,
 *   event_marks     API Bloque 2: trabajos asíncronos, idempotencia, webhooks
 *                   firmados y eventos (sesión 9)
 *
 * Columnas nuevas:
 *   analyses.result_json / meta_json   F1 — salida estructurada + metadatos (C1)
 *   company_profiles.*                 perfil ampliado (forma jurídica, NIF,
 *                                      idioma, avisos fiscales, caja…)
 */

'use strict';

function hasColumn(db, table, column) {
  return db.prepare(`PRAGMA table_info(${table})`).all().some(c => c.name === column);
}

function ensureColumn(db, table, column, ddl) {
  if (!hasColumn(db, table, column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
    console.log(`✅ Migración sesión 4: añadida columna ${table}.${column}`);
  }
}

function runSession4Schema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS action_items (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id   INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      analysis_id  INTEGER REFERENCES analyses(id) ON DELETE CASCADE,
      title        TEXT    NOT NULL,
      detail       TEXT    NOT NULL DEFAULT '',
      timeframe    TEXT    NOT NULL DEFAULT '',
      position     INTEGER NOT NULL DEFAULT 0,
      done         INTEGER NOT NULL DEFAULT 0,
      done_at      TEXT    DEFAULT NULL,
      created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_actions_license  ON action_items(license_id, done);
    CREATE INDEX IF NOT EXISTS idx_actions_analysis ON action_items(analysis_id);

    CREATE TABLE IF NOT EXISTS ledger_entries (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id     INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      type           TEXT    NOT NULL CHECK(type IN ('income','expense')),
      party_name     TEXT    NOT NULL DEFAULT '',
      party_nif      TEXT    NOT NULL DEFAULT '',
      invoice_number TEXT    NOT NULL DEFAULT '',
      invoice_date   TEXT    NOT NULL,
      due_date       TEXT    DEFAULT NULL,
      concept        TEXT    NOT NULL DEFAULT '',
      category       TEXT    NOT NULL DEFAULT '',
      base           REAL    NOT NULL DEFAULT 0,
      vat_rate       REAL    NOT NULL DEFAULT 0,
      vat_amount     REAL    NOT NULL DEFAULT 0,
      irpf_rate      REAL    NOT NULL DEFAULT 0,
      irpf_amount    REAL    NOT NULL DEFAULT 0,
      total          REAL    NOT NULL DEFAULT 0,
      paid           INTEGER NOT NULL DEFAULT 0,
      paid_at        TEXT    DEFAULT NULL,
      source         TEXT    NOT NULL DEFAULT 'manual' CHECK(source IN ('manual','ai','einvoice')),
      file_name      TEXT    NOT NULL DEFAULT '',
      needs_review   INTEGER NOT NULL DEFAULT 0,
      created_at     TEXT    NOT NULL DEFAULT (datetime('now')),
      updated_at     TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_ledger_license_date ON ledger_entries(license_id, invoice_date);

    CREATE TABLE IF NOT EXISTS tax_reserves (
      license_id  INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      year        INTEGER NOT NULL,
      quarter     INTEGER NOT NULL CHECK(quarter BETWEEN 1 AND 4),
      amount      REAL    NOT NULL DEFAULT 0,
      updated_at  TEXT    NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (license_id, year, quarter)
    );

    CREATE TABLE IF NOT EXISTS tax_payments (
      license_id    INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      year          INTEGER NOT NULL,
      quarter       INTEGER NOT NULL CHECK(quarter BETWEEN 1 AND 4),
      deducted      REAL    NOT NULL DEFAULT 0,    -- lo que se restó del saldo al marcarlo (0: el saldo ya lo contaba)
      balance_after REAL    DEFAULT NULL,          -- el saldo que quedó: si sigue igual, al deshacer se devuelve
      created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (license_id, year, quarter)
    );

    CREATE TABLE IF NOT EXISTS api_keys (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id    INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      name          TEXT    NOT NULL DEFAULT '',
      key_hash      TEXT    NOT NULL UNIQUE,
      prefix        TEXT    NOT NULL,
      created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
      last_used_at  TEXT    DEFAULT NULL,
      revoked_at    TEXT    DEFAULT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_api_keys_license ON api_keys(license_id);

    CREATE TABLE IF NOT EXISTS client_errors (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      source      TEXT    NOT NULL DEFAULT 'client' CHECK(source IN ('client','server')),
      message     TEXT    NOT NULL DEFAULT '',
      stack       TEXT    NOT NULL DEFAULT '',
      path        TEXT    NOT NULL DEFAULT '',
      version     TEXT    NOT NULL DEFAULT '',
      user_agent  TEXT    NOT NULL DEFAULT '',
      created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_client_errors_ts ON client_errors(created_at);

    CREATE TABLE IF NOT EXISTS reminders_sent (
      license_id    INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      deadline_key  TEXT    NOT NULL,
      lead_days     INTEGER NOT NULL,
      sent_at       TEXT    NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (license_id, deadline_key, lead_days)
    );

    CREATE TABLE IF NOT EXISTS share_links (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id    INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      label         TEXT    NOT NULL DEFAULT '',
      token_hash    TEXT    NOT NULL UNIQUE,
      prefix        TEXT    NOT NULL,
      expires_at    TEXT    NOT NULL,
      created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
      last_used_at  TEXT    DEFAULT NULL,
      revoked_at    TEXT    DEFAULT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_share_links_license ON share_links(license_id);

    -- Sesión 7: registro mínimo de llamadas a la API v1 (sin contenido del
    -- cliente): para "llamadas de hoy" por clave, el último error y, en el
    -- Bloque 2, el registro de llamadas. Retención 90 días.
    CREATE TABLE IF NOT EXISTS api_calls (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id  INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      key_id      INTEGER REFERENCES api_keys(id) ON DELETE SET NULL,
      method      TEXT    NOT NULL DEFAULT '',
      path        TEXT    NOT NULL DEFAULT '',
      status      INTEGER NOT NULL DEFAULT 0,
      error_code  TEXT    NOT NULL DEFAULT '',
      ms          INTEGER NOT NULL DEFAULT 0,
      created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_api_calls_license ON api_calls(license_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_api_calls_key ON api_calls(key_id, created_at);

    -- Sesión 7: consumo por proveedor de IA y día (tope de seguridad: utils/aiBudget.js).
    CREATE TABLE IF NOT EXISTS ai_provider_usage (
      provider    TEXT    NOT NULL,
      day         TEXT    NOT NULL,
      calls       INTEGER NOT NULL DEFAULT 0,
      tokens_in   INTEGER NOT NULL DEFAULT 0,
      tokens_out  INTEGER NOT NULL DEFAULT 0,
      cost_usd    REAL    NOT NULL DEFAULT 0,
      PRIMARY KEY (provider, day)
    );

    -- Sesión 6: proveedores que el usuario marca como "No es una fuga".
    CREATE TABLE IF NOT EXISTS leak_dismissals (
      license_id  INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      party_key   TEXT    NOT NULL,
      party_name  TEXT    NOT NULL DEFAULT '',
      created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (license_id, party_key)
    );

    -- Sesión 9 (API, Bloque 2): trabajos asíncronos. La entrada vive solo en
    -- memoria mientras se procesa; aquí queda el estado y, 24 h, el resultado.
    CREATE TABLE IF NOT EXISTS api_jobs (
      id            TEXT    PRIMARY KEY,
      license_id    INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      key_id        INTEGER REFERENCES api_keys(id) ON DELETE SET NULL,
      kind          TEXT    NOT NULL,
      livemode      INTEGER NOT NULL DEFAULT 1,
      status        TEXT    NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','running','succeeded','failed')),
      result_json   TEXT    DEFAULT NULL,
      error_code    TEXT    NOT NULL DEFAULT '',
      error_message TEXT    NOT NULL DEFAULT '',
      created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
      finished_at   TEXT    DEFAULT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_api_jobs_license ON api_jobs(license_id, created_at);

    -- Sesión 9: Idempotency-Key. Un reintento con la misma clave devuelve la
    -- respuesta guardada (24 h) sin ejecutar ni cobrar dos veces.
    CREATE TABLE IF NOT EXISTS idempotency_keys (
      license_id    INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      idem_key      TEXT    NOT NULL,
      request_hash  TEXT    NOT NULL,
      status        INTEGER DEFAULT NULL,
      response_json TEXT    DEFAULT NULL,
      created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (license_id, idem_key)
    );

    -- Sesión 9: webhooks salientes (firmados con HMAC-SHA256).
    CREATE TABLE IF NOT EXISTS webhook_endpoints (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      license_id      INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      url             TEXT    NOT NULL,
      events          TEXT    NOT NULL DEFAULT '*',
      description     TEXT    NOT NULL DEFAULT '',
      secret          TEXT    NOT NULL,
      enabled         INTEGER NOT NULL DEFAULT 1,
      disabled_reason TEXT    NOT NULL DEFAULT '',
      failure_streak  INTEGER NOT NULL DEFAULT 0,
      created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_webhook_endpoints_license ON webhook_endpoints(license_id);

    -- Cada envío de un evento a un endpoint. El cuerpo (payload_json) se borra
    -- a las 24 h; la fila (tipo, estado, intentos) se guarda 30 días.
    CREATE TABLE IF NOT EXISTS webhook_deliveries (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      endpoint_id     INTEGER NOT NULL REFERENCES webhook_endpoints(id) ON DELETE CASCADE,
      license_id      INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      event_id        TEXT    NOT NULL,
      event_type      TEXT    NOT NULL,
      livemode        INTEGER NOT NULL DEFAULT 1,
      payload_json    TEXT    DEFAULT NULL,
      status          TEXT    NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','delivered','failed')),
      attempts        INTEGER NOT NULL DEFAULT 0,
      next_attempt_at TEXT    DEFAULT (datetime('now')),
      last_status     INTEGER DEFAULT NULL,
      last_error      TEXT    NOT NULL DEFAULT '',
      last_ms         INTEGER DEFAULT NULL,
      delivered_at    TEXT    DEFAULT NULL,
      created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_endpoint ON webhook_deliveries(endpoint_id, id);
    CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_due ON webhook_deliveries(status, next_attempt_at);

    -- Sesión 9: eventos que solo se emiten una vez (umbral de cuota del día,
    -- plazo fiscal a N días). Anti-duplicado aunque el proceso se reinicie.
    CREATE TABLE IF NOT EXISTS event_marks (
      license_id  INTEGER NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      mark        TEXT    NOT NULL,
      created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (license_id, mark)
    );
  `);
  // Sesión 9: claves de prueba (nk_test_) junto a las reales, y "Clientes"
  // (opción B): etiqueta libre para agrupar claves por cliente final.
  ensureColumn(db, 'api_keys', 'mode', "TEXT NOT NULL DEFAULT 'live'");
  ensureColumn(db, 'api_keys', 'client', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'api_calls', 'livemode', 'INTEGER NOT NULL DEFAULT 1');
  // S15 (lote 8): cada webhook es de prueba o real, como su clave. Los que ya
  // existían quedan reales, salvo los de cuentas sin API real (Mini), que
  // hasta ahora solo recibían eventos de prueba.
  if (!hasColumn(db, 'webhook_endpoints', 'livemode')) {
    ensureColumn(db, 'webhook_endpoints', 'livemode', 'INTEGER NOT NULL DEFAULT 1');
    db.prepare("UPDATE webhook_endpoints SET livemode = 0 WHERE license_id IN (SELECT id FROM licenses WHERE plan NOT IN ('pro', 'max'))").run();
  }
  // S24: la clave de API que dejó puesto cada webhook (vacío: el dueño, o no se sabe). Los de antes se sacan del registro de llamadas.
  if (!hasColumn(db, 'webhook_endpoints', 'key_id')) {
    ensureColumn(db, 'webhook_endpoints', 'key_id', 'INTEGER DEFAULT NULL');
    db.prepare(`UPDATE webhook_endpoints AS w SET key_id = (SELECT c.key_id FROM api_calls c WHERE c.license_id = w.license_id
      AND c.method = 'POST' AND c.path = '/api/v1/webhooks' AND c.status = 201
      AND c.created_at BETWEEN w.created_at AND datetime(w.created_at, '+2 seconds') ORDER BY c.id LIMIT 1)`).run();
  }
  // S15: ventana de cada Idempotency-Key (24 h; 30 días al emitir facturas).
  ensureColumn(db, 'idempotency_keys', 'ttl_hours', 'INTEGER NOT NULL DEFAULT 24');

  ensureColumn(db, 'analyses', 'result_json', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'analyses', 'meta_json', 'TEXT DEFAULT NULL');

  ensureColumn(db, 'company_profiles', 'legal_form', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'company_profiles', 'tax_id', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'company_profiles', 'lang', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'company_profiles', 'fiscal_reminders', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'company_profiles', 'cash_balance', 'REAL DEFAULT NULL');
  // Resumen mensual por email (activado por defecto, se desactiva en Configuración)
  // y reclamación automática de cobros (desactivada hasta que el usuario la active).
  ensureColumn(db, 'company_profiles', 'monthly_summary', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn(db, 'company_profiles', 'auto_collections', 'INTEGER NOT NULL DEFAULT 0');
  // Email del cliente para la reclamación automática de cobros.
  ensureColumn(db, 'ledger_entries', 'party_email', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'company_profiles', 'cash_balance_date', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'company_profiles', 'cash_alert_threshold', 'REAL NOT NULL DEFAULT 0');
  // Sesión 8: cada tarea del plan enlaza a la herramienta de Nokfi que la resuelve.
  ensureColumn(db, 'action_items', 'link', "TEXT NOT NULL DEFAULT ''");
  allowEinvoiceSource(db);
  // Gasto metido tarde: trimestre en que se desgrava su IVA ('2026-Q2'); NULL = el de la fecha de la factura (art. 99 LIVA).
  ensureColumn(db, 'ledger_entries', 'vat_period', 'TEXT DEFAULT NULL');
}

/**
 * S15b L4: los apuntes leídos de una factura electrónica (XML / Factur-X) se
 * guardan con source 'einvoice' (antes 'ai', aunque no usan IA). SQLite no deja
 * cambiar un CHECK con ALTER: se reconstruye la tabla con el MISMO SQL que tiene
 * guardado (con las columnas añadidas después) y el CHECK ampliado: tabla nueva
 * con nombre temporal, copiar, DROP de la vieja y RENAME (como el rebuild de
 * licenses). Idempotente: si el CHECK ya admite 'einvoice', no hace nada.
 * Ninguna tabla tiene FK hacia ledger_entries (invoices.ledger_entry_id es un
 * entero suelto).
 */
function allowEinvoiceSource(db) {
  const row = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'ledger_entries'").get();
  const OLD = /CHECK\s*\(\s*source\s+IN\s*\(\s*'manual'\s*,\s*'ai'\s*\)\s*\)/i;
  if (!row?.sql || !OLD.test(row.sql)) return;
  const sql = row.sql
    .replace(OLD, "CHECK(source IN ('manual','ai','einvoice'))")
    .replace(/^CREATE TABLE\s+(IF NOT EXISTS\s+)?["`]?ledger_entries["`]?/i, 'CREATE TABLE ledger_entries_s15b');
  const indexes = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'index' AND tbl_name = 'ledger_entries' AND sql IS NOT NULL").all().map(r => r.sql);
  db.pragma('foreign_keys = OFF');
  try {
    db.transaction(() => {
      db.exec(sql);
      db.exec('INSERT INTO ledger_entries_s15b SELECT * FROM ledger_entries');
      db.exec('DROP TABLE ledger_entries');
      db.exec('ALTER TABLE ledger_entries_s15b RENAME TO ledger_entries');
      for (const ix of indexes) db.exec(ix);
      const fk = db.prepare('PRAGMA foreign_key_check').all();
      if (fk.length) throw new Error('foreign_key_check falló tras reconstruir ledger_entries: ' + JSON.stringify(fk));
    })();
  } finally {
    db.pragma('foreign_keys = ON');
  }
}

/**
 * S15b T5: antes de L1 se podía guardar una retención negativa en un apunte a
 * mano (−15 en vez de 15), y el 130 la sumaba como un pago que no existe. Se
 * pasan a positivo (importe y tipo) SOLO los apuntes que cumplen la condición
 * del informe del lote 4: retención negativa, base no negativa (no es un abono)
 * y sin factura emitida en Nokfi detrás. Se recalcula «para revisar» con la
 * retención ya corregida (base + IVA − retención = total). Idempotente: tras la
 * primera pasada ninguna fila cumple la condición. Corre después del esquema de
 * facturación (necesita ledger_entries.invoice_id). Devuelve las filas tocadas.
 */
function fixNegativeWithholdings(db) {
  if (!hasColumn(db, 'ledger_entries', 'irpf_amount') || !hasColumn(db, 'ledger_entries', 'invoice_id')) return 0;
  return db.prepare(`UPDATE ledger_entries SET
      irpf_amount = ABS(irpf_amount),
      irpf_rate = ABS(irpf_rate),
      needs_review = CASE WHEN ABS(base + vat_amount - ABS(irpf_amount) - total) > 0.05 THEN 1 ELSE 0 END
    WHERE irpf_amount < 0 AND base >= 0 AND invoice_id IS NULL`).run().changes;
}

module.exports = { runSession4Schema, ensureColumn, hasColumn, allowEinvoiceSource, fixNegativeWithholdings };
