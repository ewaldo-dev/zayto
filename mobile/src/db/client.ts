import * as SQLite from "expo-sqlite";
import { drizzle, ExpoSQLiteDatabase } from "drizzle-orm/expo-sqlite";
import * as schema from "./schema";
import {
  backfillSrsMeaningQualified,
  ensureLegacyCefrColumnsRemoved,
  ensureExamLevelColumns,
  ensureRuntimeTables,
  ensureSchemaV2,
  ensureSentenceSchema,
  RawSqliteDb,
} from "./clientSchemaBootstrap";
import {
  ContentSyncAttempt,
  ContentSyncFailure,
  readSeedContentTables,
  upsertBundledContent,
} from "./clientContentSync";
import {
  forgetContentSyncFailure,
  isContentSyncBackedOff,
  rememberContentSyncFailure,
} from "./contentSyncBackoff";
import { isDamagedDatabaseError, setDamagedDatabaseAside } from "./damagedDatabase";
import { prepareSrsStorage } from "./srsSchemaBootstrap";

const DB_NAME = "surayt.db";

let sqliteInstance: SQLite.SQLiteDatabase | null = null;
let drizzleInstance: ExpoSQLiteDatabase<typeof schema> | null = null;
let freshDatabaseImportedOnInit = false;
let contentSyncFailure: ContentSyncFailure | null = null;

export type WalCheckpointMode = "PASSIVE" | "TRUNCATE";

export const BUNDLED_CONTENT_VERSION = 36;

/**
 * Initializes the local SQLite database and syncs updated lessons/words
 * from the bundled asset database without losing user progress (SRS/streaks/exams).
 */
export async function initializeDatabase(): Promise<ExpoSQLiteDatabase<typeof schema>> {
  if (drizzleInstance) {
    return drizzleInstance;
  }

  try {
    return await openAndPrepareDatabase();
  } catch (err) {
    // A locked or busy database reaches the retry screen. A damaged one never recovers, so it is
    // set aside and replaced, and the startup restore brings the saved progress back.
    if (!isDamagedDatabaseError(err)) throw err;
    console.warn("Local database is damaged, setting it aside:", err);
    setDamagedDatabaseAside(SQLite.defaultDatabaseDirectory, DB_NAME);
    return openAndPrepareDatabase();
  }
}

async function openAndPrepareDatabase(): Promise<ExpoSQLiteDatabase<typeof schema>> {
  contentSyncFailure = null;
  let isPopulated = false;
  let db: SQLite.SQLiteDatabase;
  // Only a probe that succeeds may replace the file, because importing the asset over a locked
  // or damaged file would erase all progress.
  db = SQLite.openDatabaseSync(DB_NAME);
  try {
    const row = db.getFirstSync<{ count: number }>(
      "SELECT count(*) as count FROM sqlite_master WHERE type='table' AND name='lessons';"
    );
    isPopulated = (row?.count ?? 0) > 0;
  } catch (probeErr) {
    try {
      db.closeSync();
    } catch {
      // Ignore secondary close error while rethrowing the probe failure.
    }
    throw probeErr;
  }

  if (!isPopulated) {
    try {
      db.closeSync();
    } catch {
      // Ignore secondary close error on probe handle before importing the asset.
    }
    await SQLite.importDatabaseFromAssetAsync(DB_NAME, {
      assetId: require("../../assets/database/surayt.db"),
      forceOverwrite: true,
    });
    db = SQLite.openDatabaseSync(DB_NAME);
    freshDatabaseImportedOnInit = true;
  } else {
    freshDatabaseImportedOnInit = false;
    const localDb = db;
    try {
      ensureLegacyCefrColumnsRemoved(localDb as unknown as RawSqliteDb);
    } catch (migrateErr) {
      console.warn("Failed to remove legacy CEFR columns before sync:", migrateErr);
    }
    const attempt: ContentSyncAttempt = {
      step: "import",
      fromVersion: 0,
      toVersion: BUNDLED_CONTENT_VERSION,
    };
    try {
      await syncBundledContentIfNeeded(localDb, attempt);
    } catch (syncErr) {
      contentSyncFailure = { ...attempt, error: syncErr };
      console.warn("Failed to sync bundled database, using existing local database:", syncErr);
    }
    if (contentSyncFailure) {
      rememberContentSyncFailure(
        localDb as unknown as RawSqliteDb,
        contentSyncFailure.toVersion
      );
    }
  }

  sqliteInstance = db;
  try {
    const rawDb = db as unknown as RawSqliteDb;
    ensureRuntimeTables(rawDb);
    ensureExamLevelColumns(rawDb);
    ensureSentenceSchema(rawDb);
    backfillSrsMeaningQualified(rawDb);
    prepareSrsStorage(rawDb);

    drizzleInstance = drizzle(db, { schema });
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
 * `attempt` follows how far the update came, for the report when it fails.
 * The shared local handle is owned by `initializeDatabase()` and is never closed here.
 */
async function syncBundledContentIfNeeded(
  localDb: SQLite.SQLiteDatabase,
  attempt: ContentSyncAttempt
): Promise<void> {
  // Fast path: check local content_version against JS constant before copying the 10.6 MB seed DB.
  let precheckVer = 0;
  try {
    const row = localDb.getFirstSync<{ value: string }>(
      "SELECT value FROM main.app_meta WHERE key = 'content_version'"
    );
    precheckVer = parseInt(row?.value ?? "0", 10);
  } catch {
    precheckVer = 0;
  }
  if (precheckVer >= BUNDLED_CONTENT_VERSION) {
    return;
  }
  if (isContentSyncBackedOff(localDb as unknown as RawSqliteDb, BUNDLED_CONTENT_VERSION)) {
    return;
  }

  attempt.fromVersion = precheckVer;
  const SEED_DB_NAME = "surayt_seed_tmp.db";
  // Inside `try`, so a half copied file is removed too. The handle closes before that.
  try {
    await SQLite.importDatabaseFromAssetAsync(SEED_DB_NAME, {
      assetId: require("../../assets/database/surayt.db"),
      forceOverwrite: true,
    });

    attempt.step = "read";
    let seedDb: SQLite.SQLiteDatabase | null = null;
    try {
      seedDb = SQLite.openDatabaseSync(SEED_DB_NAME);
      const bundledVersionRow = seedDb.getFirstSync<{ value: string }>(
        "SELECT value FROM app_meta WHERE key = 'content_version'"
      );

      let localVersionRow: { value: string } | null = null;
      try {
        localVersionRow = localDb.getFirstSync<{ value: string }>(
          "SELECT value FROM main.app_meta WHERE key = 'content_version'"
        );
      } catch {}

      const localVer = parseInt(localVersionRow?.value ?? "0", 10);
      const bundledVer = parseInt(bundledVersionRow?.value ?? "1", 10);

      if (bundledVer <= localVer) {
        return;
      }

      const rawDb = localDb as unknown as RawSqliteDb;
      attempt.step = "schema";
      ensureSchemaV2(rawDb);

      attempt.step = "read";
      const seedTables = readSeedContentTables(seedDb as unknown as RawSqliteDb);

      attempt.step = "upsert";
      try {
        upsertBundledContent(rawDb, seedTables, bundledVer);
        forgetContentSyncFailure(rawDb);
      } catch (migrateErr) {
        contentSyncFailure = { ...attempt, error: migrateErr };
        console.warn("Failed to complete database migration:", migrateErr);
      }
    } finally {
      try {
        seedDb?.closeSync();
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

/**
 * Returns whether `initializeDatabase()` imported a fresh bundled database on this
 * startup (i.e. no local `surayt.db` existed on disk yet) and resets the flag.
 */
export function consumeFreshDatabaseImportFlag(): boolean {
  const wasFresh = freshDatabaseImportedOnInit;
  freshDatabaseImportedOnInit = false;
  return wasFresh;
}

/** Returns why the last content update failed, if it did, and forgets it. */
export function consumeContentSyncError(): ContentSyncFailure | null {
  const failure = contentSyncFailure;
  contentSyncFailure = null;
  return failure;
}

/**
 * Checkpoints the SQLite WAL file cleanly without disrupting active readers.
 * Use `PASSIVE` on session completions and `TRUNCATE` on background transitions.
 */
export function checkpointDatabaseWal(mode: WalCheckpointMode = "PASSIVE"): void {
  if (!sqliteInstance) return;
  try {
    const pragmaMode = mode === "TRUNCATE" ? "TRUNCATE" : "PASSIVE";
    sqliteInstance.execSync(`PRAGMA wal_checkpoint(${pragmaMode});`);
  } catch (err) {
    console.warn(`Failed to run SQLite WAL checkpoint (${mode}):`, err);
  }
}
