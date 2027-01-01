import initSqlJs, { Database } from "sql.js";
import sqlWasmAsset from "sql.js/dist/sql-wasm.wasm";
import { drizzle, SQLJsDatabase } from "drizzle-orm/sql-js";
import { Asset } from "expo-asset";
import type { ContentSyncFailure } from "./clientContentSync";
import * as schema from "./schema";
import {
  backfillSrsMeaningQualified,
  ensureAdditiveCoreColumns,
  ensureExamLevelColumns,
  ensureRuntimeTables,
  ensureSentenceSchema,
  RawSqliteDb,
} from "./clientSchemaBootstrap";
import { prepareSrsStorage } from "./srsSchemaBootstrap";

let sqlJsDbInstance: Database | null = null;
let drizzleInstance: SQLJsDatabase<typeof schema> | null = null;

export interface RawSqliteSyncAdapter extends RawSqliteDb {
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
  const wasmAsset = Asset.fromModule(sqlWasmAsset);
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

    withTransactionSync(task: () => void): void {
      if (!sqlJsDbInstance) {
        throw new Error("SQLite instance is not initialized.");
      }
      sqlJsDbInstance.exec("BEGIN TRANSACTION;");
      try {
        task();
        sqlJsDbInstance.exec("COMMIT;");
      } catch (err) {
        try {
          sqlJsDbInstance.exec("ROLLBACK;");
        } catch {
          // Ignore rollback error while rethrowing original failure.
        }
        throw err;
      }
    },
  };

  // Reuse the shared schema bootstrap DDL across native and web.
  ensureRuntimeTables(rawSqliteAdapter, { enableWal: false });
  ensureExamLevelColumns(rawSqliteAdapter);
  ensureAdditiveCoreColumns(rawSqliteAdapter);
  ensureSentenceSchema(rawSqliteAdapter);
  try {
    backfillSrsMeaningQualified(rawSqliteAdapter);
  } catch {
    // Ignore if app_meta is absent in minimal synthetic DBs.
  }
  prepareSrsStorage(rawSqliteAdapter);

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

export type WalCheckpointMode = "PASSIVE" | "TRUNCATE";

export function consumeFreshDatabaseImportFlag(): boolean {
  return false;
}

/** Web always loads the bundled content, so there is no update that can fail. */
export function consumeContentSyncError(): ContentSyncFailure | null {
  return null;
}

export function checkpointDatabaseWal(_mode: WalCheckpointMode = "PASSIVE"): void {
  // Web runs in-memory sql.js without WAL files.
}
