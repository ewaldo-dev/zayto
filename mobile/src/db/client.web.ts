import initSqlJs, { Database } from "sql.js";
import { drizzle, SQLJsDatabase } from "drizzle-orm/sql-js";
import { Asset } from "expo-asset";
import * as schema from "./schema";

let sqlJsDbInstance: Database | null = null;
let drizzleInstance: SQLJsDatabase<typeof schema> | null = null;

export interface RawSqliteSyncAdapter {
  getAllSync<T = any>(query: string, params?: any[]): T[];
  getFirstSync<T = any>(query: string, params?: any[]): T | null;
  execSync(sql: string): void;
  runSync(sql: string, params?: any[]): { changes: number; lastInsertRowId: number };
}

let rawSqliteAdapter: RawSqliteSyncAdapter | null = null;

/**
 * Normalizes query parameters for sql.js (e.g., booleans to 0/1).
 */
function normalizeParams(params?: any[]): any[] {
  if (!params || !Array.isArray(params)) return [];
  return params.map((p) => {
    if (typeof p === "boolean") return p ? 1 : 0;
    if (p === undefined) return null;
    return p;
  });
}

const EXPECTED_SQL_WASM_SHA256 = "6918fd54c1192011b85af0365a819411285bb5579b9ae6a7308778a1750a2765";

async function verifyWasmDigest(wasmBinary: ArrayBuffer): Promise<void> {
  if (typeof globalThis.crypto?.subtle?.digest !== "function") {
    return;
  }
  const digestBuffer = await globalThis.crypto.subtle.digest("SHA-256", wasmBinary);
  const actualHex = Array.from(new Uint8Array(digestBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  if (actualHex !== EXPECTED_SQL_WASM_SHA256) {
    throw new Error(
      `sql-wasm.wasm integrity mismatch (expected ${EXPECTED_SQL_WASM_SHA256}, got ${actualHex}).`
    );
  }
}

/**
 * Initializes the SQLite database in the browser via sql.js (WebAssembly).
 * Loads both surayt.db and sql-wasm.wasm from local bundled assets (zero third-party CDN fetch).
 */
export async function initializeDatabase(): Promise<SQLJsDatabase<typeof schema>> {
  if (drizzleInstance) {
    return drizzleInstance;
  }

  // 1. Resolve local bundled surayt.db and sql-wasm.wasm assets
  const dbAsset = Asset.fromModule(require("../../assets/database/surayt.db"));
  const wasmAsset = Asset.fromModule(require("sql.js/dist/sql-wasm.wasm"));
  await Promise.all([dbAsset.downloadAsync(), wasmAsset.downloadAsync()]);
  const dbUri = dbAsset.localUri || dbAsset.uri;
  const wasmUri = wasmAsset.localUri || wasmAsset.uri;

  if (!dbUri) {
    throw new Error("Failed to load bundled surayt.db asset on web.");
  }
  if (!wasmUri) {
    throw new Error("Failed to load bundled sql-wasm.wasm asset on web.");
  }

  // 2. Fetch local bundled database and WebAssembly bytes in parallel
  const [dbResponse, wasmResponse] = await Promise.all([fetch(dbUri), fetch(wasmUri)]);

  if (!dbResponse.ok) {
    throw new Error(`Failed to download surayt.db: HTTP status ${dbResponse.status}`);
  }
  if (!wasmResponse.ok) {
    throw new Error(`Failed to load bundled sql-wasm.wasm: HTTP status ${wasmResponse.status}`);
  }

  const [dbBuffer, wasmBinary] = await Promise.all([
    dbResponse.arrayBuffer(),
    wasmResponse.arrayBuffer(),
  ]);

  await verifyWasmDigest(wasmBinary);

  // 3. Initialize sql.js WebAssembly with verified local binary
  const SQL = await initSqlJs({ wasmBinary });

  sqlJsDbInstance = new SQL.Database(new Uint8Array(dbBuffer));
  sqlJsDbInstance.exec("PRAGMA foreign_keys = ON;");

  // 4. Build synchronous adapter compatible with expo-sqlite's SQLiteDatabase interface
  rawSqliteAdapter = {
    getAllSync<T = any>(query: string, params: any[] = []): T[] {
      if (!sqlJsDbInstance) {
        throw new Error("SQLite instance is not initialized.");
      }
      const stmt = sqlJsDbInstance.prepare(query);
      const cleanParams = normalizeParams(params);
      if (cleanParams.length > 0) {
        stmt.bind(cleanParams);
      }
      const rows: T[] = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject() as T);
      }
      stmt.free();
      return rows;
    },

    getFirstSync<T = any>(query: string, params: any[] = []): T | null {
      if (!sqlJsDbInstance) {
        throw new Error("SQLite instance is not initialized.");
      }
      const stmt = sqlJsDbInstance.prepare(query);
      const cleanParams = normalizeParams(params);
      if (cleanParams.length > 0) {
        stmt.bind(cleanParams);
      }
      let row: T | null = null;
      if (stmt.step()) {
        row = stmt.getAsObject() as T;
      }
      stmt.free();
      return row;
    },

    execSync(sql: string): void {
      if (!sqlJsDbInstance) {
        throw new Error("SQLite instance is not initialized.");
      }
      sqlJsDbInstance.exec(sql);
    },

    runSync(sql: string, params: any[] = []): { changes: number; lastInsertRowId: number } {
      if (!sqlJsDbInstance) {
        throw new Error("SQLite instance is not initialized.");
      }
      const cleanParams = normalizeParams(params);
      sqlJsDbInstance.run(sql, cleanParams);
      return {
        changes: sqlJsDbInstance.getRowsModified(),
        lastInsertRowId: 0,
      };
    },
  };

  // Ensure exam, study milestone & lesson_words tables exist on web as well
  sqlJsDbInstance.exec(`
    CREATE TABLE IF NOT EXISTS lesson_words (
      lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      word_id TEXT NOT NULL REFERENCES words(id) ON DELETE CASCADE,
      source_section TEXT,
      context_translation_nl TEXT,
      order_index INTEGER NOT NULL DEFAULT 1000,
      PRIMARY KEY (lesson_id, word_id)
    );
    CREATE INDEX IF NOT EXISTS idx_lesson_words_lesson ON lesson_words(lesson_id);
    CREATE INDEX IF NOT EXISTS idx_lesson_words_word ON lesson_words(word_id);
    CREATE TABLE IF NOT EXISTS exam_results (
      exam_key TEXT PRIMARY KEY NOT NULL,
      exam_type TEXT NOT NULL,
      passed INTEGER NOT NULL DEFAULT 0,
      best_score INTEGER NOT NULL DEFAULT 0,
      attempts INTEGER NOT NULL DEFAULT 0,
      needs_remediation INTEGER NOT NULL DEFAULT 0,
      remediation_word_ids_json TEXT NOT NULL DEFAULT '[]',
      passed_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS exam_sessions (
      exam_key TEXT PRIMARY KEY NOT NULL,
      exam_type TEXT NOT NULL,
      questions_json TEXT NOT NULL,
      answers_json TEXT NOT NULL DEFAULT '[]',
      current_index INTEGER NOT NULL DEFAULT 0,
      leave_warnings INTEGER NOT NULL DEFAULT 0,
      started_at INTEGER NOT NULL,
      time_limit_sec INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'in_progress'
    );
    CREATE TABLE IF NOT EXISTS study_milestones (
      key TEXT PRIMARY KEY NOT NULL,
      status TEXT NOT NULL DEFAULT 'completed',
      best_score INTEGER,
      completed_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS speaking_progress (
      item_id TEXT PRIMARY KEY NOT NULL,
      item_kind TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'unspoken',
      attempts INTEGER NOT NULL DEFAULT 0,
      confident_count INTEGER NOT NULL DEFAULT 0,
      pinned INTEGER NOT NULL DEFAULT 0,
      deferred INTEGER NOT NULL DEFAULT 0,
      last_practiced_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_speaking_kind ON speaking_progress(item_kind);
    CREATE INDEX IF NOT EXISTS idx_speaking_deferred ON speaking_progress(item_kind, deferred);
    CREATE TABLE IF NOT EXISTS feedback_outbox (
      id TEXT PRIMARY KEY NOT NULL,
      category TEXT NOT NULL,
      message TEXT NOT NULL,
      route TEXT NOT NULL,
      context_json TEXT NOT NULL DEFAULT '{}',
      breadcrumbs_json TEXT NOT NULL DEFAULT '[]',
      screenshot_uri TEXT,
      include_screenshot INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'pending',
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      created_at INTEGER NOT NULL,
      sent_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_feedback_status ON feedback_outbox(status, created_at);
    CREATE TABLE IF NOT EXISTS sentence_words (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sentence_id TEXT NOT NULL REFERENCES sentences(id) ON DELETE CASCADE,
      token_norm TEXT NOT NULL,
      word_id TEXT REFERENCES words(id) ON DELETE CASCADE,
      is_core INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS idx_sentence_words_sentence ON sentence_words(sentence_id);
    CREATE INDEX IF NOT EXISTS idx_sentence_words_word ON sentence_words(word_id);
  `);

  for (const ddl of [
    "ALTER TABLE words ADD COLUMN priority_tier INTEGER NOT NULL DEFAULT 2;",
    "ALTER TABLE lesson_words ADD COLUMN order_index INTEGER NOT NULL DEFAULT 1000;",
    "ALTER TABLE sentences ADD COLUMN sentence_kind TEXT NOT NULL DEFAULT 'conversation';",
    "ALTER TABLE sentences ADD COLUMN audio_bytes INTEGER;",
    "ALTER TABLE sentences ADD COLUMN build_chunks_json TEXT;",
    "ALTER TABLE sentences ADD COLUMN source_order INTEGER NOT NULL DEFAULT 0;",
    "ALTER TABLE srs_cards ADD COLUMN meaning_qualified INTEGER NOT NULL DEFAULT 0;",
  ]) {
    try {
      sqlJsDbInstance.exec(ddl);
    } catch {
      // Column already exists
    }
  }

  sqlJsDbInstance.exec(
    "CREATE INDEX IF NOT EXISTS idx_sentences_lesson_kind ON sentences(lesson_id, sentence_kind);"
  );

  // One-time idempotent backfill for meaning_qualified on existing word cards
  try {
    const flagRes = sqlJsDbInstance.exec(
      "SELECT value FROM app_meta WHERE key = 'srs_meaning_qualified_backfilled';"
    );
    const alreadyBackfilled = flagRes[0]?.values?.[0]?.[0] === "1";
    if (!alreadyBackfilled) {
      sqlJsDbInstance.exec(`
        UPDATE srs_cards
        SET meaning_qualified = 1
        WHERE item_type = 'word'
          AND repetitions >= 1
          AND (
            EXISTS (
              SELECT 1 FROM srs_review_logs l
              WHERE l.item_id = srs_cards.item_id
                AND l.is_correct = 1
                AND l.skill_pillar IN ('vocabulary', 'serto_reading', 'listening')
            )
            OR NOT EXISTS (
              SELECT 1 FROM srs_review_logs l
              WHERE l.item_id = srs_cards.item_id
            )
          );
        INSERT INTO app_meta (key, value) VALUES ('srs_meaning_qualified_backfilled', '1')
          ON CONFLICT(key) DO UPDATE SET value = excluded.value;
      `);
    }
  } catch {
    // Ignore if app_meta is absent in minimal synthetic DBs
  }

  // 5. Initialize Drizzle ORM with the sql.js driver
  drizzleInstance = drizzle(sqlJsDbInstance, { schema });
  return drizzleInstance;
}

export function getDb(): SQLJsDatabase<typeof schema> {
  if (!drizzleInstance) {
    throw new Error("Database is not initialized. Call initializeDatabase() first.");
  }
  return drizzleInstance;
}

export function getRawSqlite(): RawSqliteSyncAdapter {
  if (!rawSqliteAdapter) {
    throw new Error("SQLite instance is not initialized.");
  }
  return rawSqliteAdapter;
}
