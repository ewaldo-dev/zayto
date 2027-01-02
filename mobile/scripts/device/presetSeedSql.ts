import fs from "node:fs";
import path from "node:path";
import { getTableName } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sql-js";
import initSqlJs, { type Database, type SqlValue } from "sql.js";
import {
  computeProfileFingerprint,
  resolveDevExperienceConfig,
} from "../../src/dev/devConfigResolver";
import { DEV_PRESET_NAMES, isDevPresetName } from "../../src/dev/devPresets";
import {
  DEV_SEED_FINGERPRINT_KEY,
  DevSeedRepository,
  USER_META_KEYS_TO_CLEAR,
  USER_META_PREFIXES_TO_CLEAR,
  USER_PROGRESS_TABLES,
} from "../../src/dev/DevSeedRepository";
import { ensureAdditiveCoreColumns, ensureRuntimeTables } from "../../src/db/clientSchemaBootstrap";
import * as schema from "../../src/db/schema";
import { setRenewedChaptersAvailable } from "../../src/engine/learningPathMeta";
import { FIRST_RENEWED_CHAPTER_ID } from "../../src/engine/renewedLearningPath";
import { ensureSrsSchema } from "../../src/db/srsSchemaBootstrap";

const BUNDLED_DB_PATH = path.resolve(__dirname, "../../assets/database/surayt.db");

export interface PresetSeed {
  sql: string;
  totalXp: number;
}

export function toSqlLiteral(value: SqlValue): string {
  if (value === null) return "NULL";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") return `'${value.replace(/'/g, "''")}'`;
  throw new Error("Binary values are not supported in emulator seeds.");
}

/** Learner keys only, so migration and content flags of the installed app always stay intact. */
const USER_META_WHERE = [
  `WHERE key IN (${[...USER_META_KEYS_TO_CLEAR, DEV_SEED_FINGERPRINT_KEY].map(toSqlLiteral).join(", ")})`,
  ...USER_META_PREFIXES_TO_CLEAR.map((prefix) => `key LIKE ${toSqlLiteral(`${prefix}%`)}`),
].join(" OR ");

/**
 * Opens an in-memory copy of the bundled database; the file itself is only read. Like the app, it
 * then follows the learning path of that database.
 */
export async function openBundledDbCopy(
  bytes: Uint8Array = fs.readFileSync(BUNDLED_DB_PATH)
): Promise<Database> {
  const SQL = await initSqlJs({
    locateFile: (file: string) => require.resolve(`sql.js/dist/${file}`),
  });
  const sqlDb = new SQL.Database(bytes);
  // Same bootstrap as the app: the bundled file lacks the runtime tables and newer columns.
  const db = {
    execSync: (source: string) => void sqlDb.exec(source),
    getAllSync: <T>(source: string): T[] => {
      const [result] = sqlDb.exec(source);
      return (result?.values ?? []).map(
        (row) => Object.fromEntries(row.map((value, i) => [result.columns[i], value])) as T
      );
    },
  };
  ensureRuntimeTables(db, { enableWal: false });
  ensureAdditiveCoreColumns(db);
  ensureSrsSchema(db);
  setRenewedChaptersAvailable(
    sqlDb.exec("SELECT 1 FROM lessons WHERE id = ?", [FIRST_RENEWED_CHAPTER_ID]).length > 0
  );
  return sqlDb;
}

function dumpInserts(sqlDb: Database, table: string, where = ""): string[] {
  const [result] = sqlDb.exec(`SELECT * FROM ${table} ${where}`);
  if (!result) return [];
  const columns = result.columns.join(", ");
  return result.values.map(
    (row) => `INSERT INTO ${table} (${columns}) VALUES (${row.map(toSqlLiteral).join(", ")});`
  );
}

/**
 * Applies a developer preset to an in-memory database and returns one transaction that puts the
 * same learner state into an installed app, release builds included.
 */
export async function buildPresetSeed(preset: string, now: Date = new Date()): Promise<PresetSeed> {
  if (!isDevPresetName(preset)) {
    throw new Error(`Unknown preset "${preset}". Choose from: ${DEV_PRESET_NAMES.join(", ")}`);
  }
  // Opened first, because a preset depends on the learning path of this database.
  const sqlDb = await openBundledDbCopy();
  const profile = resolveDevExperienceConfig({ enabled: true, preset }, {});
  try {
    const db = drizzle(sqlDb, { schema });
    const repository = new DevSeedRepository(db as never);
    repository.applyProfile(profile, computeProfileFingerprint(profile), now);

    const userTables = USER_PROGRESS_TABLES.map((table) => getTableName(table));
    const sql = [
      "BEGIN IMMEDIATE;",
      ...userTables.map((table) => `DELETE FROM ${table};`),
      `DELETE FROM app_meta ${USER_META_WHERE};`,
      ...userTables.flatMap((table) => dumpInserts(sqlDb, table)),
      ...dumpInserts(sqlDb, "app_meta", USER_META_WHERE),
      "COMMIT;",
      "",
    ].join("\n");
    return { sql, totalXp: profile.totalXp };
  } finally {
    sqlDb.close();
  }
}
