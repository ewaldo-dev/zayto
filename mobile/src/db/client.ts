import * as SQLite from "expo-sqlite";
import { drizzle, ExpoSQLiteDatabase } from "drizzle-orm/expo-sqlite";
import * as schema from "./schema";
import {
  backfillSrsMeaningQualified,
  ensureLegacyCefrColumnsRemoved,
  ensureRuntimeTables,
  ensureSchemaV2,
  ensureSentenceSchema,
  RawSqliteDb,
} from "./clientSchemaBootstrap";
import { readSeedContentTables, upsertBundledContent } from "./clientContentSync";

const DB_NAME = "surayt.db";

let sqliteInstance: SQLite.SQLiteDatabase | null = null;
let drizzleInstance: ExpoSQLiteDatabase<typeof schema> | null = null;

export const BUNDLED_CONTENT_VERSION = 30;

/**
 * Initializes the local SQLite database and syncs updated lessons/words
 * from the bundled asset database without losing user progress (SRS/streaks/exams).
 */
export async function initializeDatabase(): Promise<ExpoSQLiteDatabase<typeof schema>> {
  if (drizzleInstance) {
    return drizzleInstance;
  }

  let isPopulated = false;
  let checkDb: SQLite.SQLiteDatabase | null = null;
  try {
    checkDb = SQLite.openDatabaseSync(DB_NAME);
    const row = checkDb.getFirstSync<{ count: number }>(
      "SELECT count(*) as count FROM sqlite_master WHERE type='table' AND name='lessons';"
    );
    isPopulated = (row?.count ?? 0) > 0;
  } catch {
    isPopulated = false;
  } finally {
    try {
      checkDb?.closeSync();
    } catch {
      // Ignore secondary close error on probe handle.
    }
  }

  if (!isPopulated) {
    await SQLite.importDatabaseFromAssetAsync(DB_NAME, {
      assetId: require("../../assets/database/surayt.db"),
      forceOverwrite: true,
    });
  } else {
    try {
      const preSyncDb = SQLite.openDatabaseSync(DB_NAME);
      try {
        ensureLegacyCefrColumnsRemoved(preSyncDb as unknown as RawSqliteDb);
      } finally {
        preSyncDb.closeSync();
      }
    } catch (migrateErr) {
      console.warn("Failed to remove legacy CEFR columns before sync:", migrateErr);
    }
    try {
      await syncBundledContentIfNeeded();
    } catch (syncErr) {
      console.warn("Failed to sync bundled database, using existing local database:", syncErr);
    }
  }

  sqliteInstance = SQLite.openDatabaseSync(DB_NAME);
  try {
    const rawDb = sqliteInstance as unknown as RawSqliteDb;
    ensureRuntimeTables(rawDb);
    ensureSentenceSchema(rawDb);
    backfillSrsMeaningQualified(rawDb);

    drizzleInstance = drizzle(sqliteInstance, { schema });
    return drizzleInstance;
  } catch (err) {
    try {
      sqliteInstance?.closeSync();
    } catch {
      // Ignore secondary close error while rethrowing initialization failure.
    }
    sqliteInstance = null;
    drizzleInstance = null;
    throw err;
  }
}

/**
 * Compares `content_version` between the local user database and the bundled asset DB.
 * Runs a non-destructive JS-driven `withTransactionSync` UPSERT when a newer version is bundled.
 */
async function syncBundledContentIfNeeded(): Promise<void> {
  // Fast path: check local content_version against JS constant before copying the 10.6 MB seed DB.
  const precheckDb = SQLite.openDatabaseSync(DB_NAME);
  let precheckVer = 0;
  try {
    const row = precheckDb.getFirstSync<{ value: string }>(
      "SELECT value FROM main.app_meta WHERE key = 'content_version'"
    );
    precheckVer = parseInt(row?.value ?? "0", 10);
  } catch {
    precheckVer = 0;
  } finally {
    precheckDb.closeSync();
  }
  if (precheckVer >= BUNDLED_CONTENT_VERSION) {
    return;
  }

  const SEED_DB_NAME = "surayt_seed_tmp.db";
  await SQLite.importDatabaseFromAssetAsync(SEED_DB_NAME, {
    assetId: require("../../assets/database/surayt.db"),
    forceOverwrite: true,
  });

  try {
    let seedDb: SQLite.SQLiteDatabase | null = null;
    let db: SQLite.SQLiteDatabase | null = null;
    try {
      seedDb = SQLite.openDatabaseSync(SEED_DB_NAME);
      const bundledVersionRow = seedDb.getFirstSync<{ value: string }>(
        "SELECT value FROM app_meta WHERE key = 'content_version'"
      );

      db = SQLite.openDatabaseSync(DB_NAME);
      let localVersionRow: { value: string } | null = null;
      try {
        localVersionRow = db.getFirstSync<{ value: string }>(
          "SELECT value FROM main.app_meta WHERE key = 'content_version'"
        );
      } catch {}

      const localVer = parseInt(localVersionRow?.value ?? "0", 10);
      const bundledVer = parseInt(bundledVersionRow?.value ?? "1", 10);

      if (bundledVer <= localVer) {
        return;
      }

      const rawDb = db as unknown as RawSqliteDb;
      ensureSchemaV2(rawDb);

      const seedTables = readSeedContentTables(seedDb as unknown as RawSqliteDb);

      try {
        upsertBundledContent(rawDb, seedTables, bundledVer);
      } catch (migrateErr) {
        console.warn("Failed to complete database migration:", migrateErr);
      }
    } finally {
      try {
        seedDb?.closeSync();
      } catch {}
      try {
        db?.closeSync();
      } catch {}
    }
  } finally {
    try {
      SQLite.deleteDatabaseSync(SEED_DB_NAME);
    } catch {}
  }
}

export function getDb(): ExpoSQLiteDatabase<typeof schema> {
  if (!drizzleInstance) {
    throw new Error("Database is not initialized. Call initializeDatabase() first.");
  }
  return drizzleInstance;
}

export function getRawSqlite(): SQLite.SQLiteDatabase {
  if (!sqliteInstance) {
    throw new Error("SQLite instance is not initialized.");
  }
  return sqliteInstance;
}
