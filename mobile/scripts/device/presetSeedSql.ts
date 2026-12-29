import fs from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/sql-js";
import initSqlJs, { type Database, type SqlValue } from "sql.js";
import {
  computeProfileFingerprint,
  resolveDevExperienceConfig,
} from "../../src/dev/devConfigResolver";
import { DEV_PRESET_NAMES, isDevPresetName } from "../../src/dev/devPresets";
import { DevSeedRepository } from "../../src/dev/DevSeedRepository";
import * as schema from "../../src/db/schema";
import { TEST_SCHEMA_SQL } from "../../tests/setup/createTestDrizzleDb";

const BUNDLED_DB_PATH = path.resolve(__dirname, "../../assets/database/surayt.db");

const USER_TABLES = [
  "srs_review_logs",
  "srs_cards",
  "daily_activity",
  "exam_sessions",
  "exam_results",
  "study_milestones",
  "speaking_progress",
  "feedback_outbox",
];

/** Migration and content flags: without these the app behaves like a fresh install. */
export const PRESERVED_META_KEYS = [
  "backup_reconciled_v1",
  "content_version",
  "srs_meaning_qualified_backfilled",
  "speaking_progress_migrated_v1",
];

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

/** Opens an in-memory copy of the bundled database; the file itself is only read. */
export async function openBundledDbCopy(): Promise<Database> {
  const SQL = await initSqlJs({
    locateFile: (file: string) => require.resolve(`sql.js/dist/${file}`),
  });
  const sqlDb = new SQL.Database(fs.readFileSync(BUNDLED_DB_PATH));
  sqlDb.exec(TEST_SCHEMA_SQL);
  const columns = sqlDb.exec("PRAGMA table_info(srs_cards)")[0].values.map((row) => row[1]);
  if (!columns.includes("meaning_qualified")) {
    sqlDb.run("ALTER TABLE srs_cards ADD COLUMN meaning_qualified INTEGER NOT NULL DEFAULT 0;");
  }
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
  const profile = resolveDevExperienceConfig({ enabled: true, preset }, {});
  const sqlDb = await openBundledDbCopy();
  try {
    const repository = new DevSeedRepository(drizzle(sqlDb, { schema }) as never);
    repository.applyProfile(profile, computeProfileFingerprint(profile), now);

    const preserved = PRESERVED_META_KEYS.map(toSqlLiteral).join(", ");
    const sql = [
      "BEGIN IMMEDIATE;",
      ...USER_TABLES.map((table) => `DELETE FROM ${table};`),
      `DELETE FROM app_meta WHERE key NOT IN (${preserved});`,
      ...USER_TABLES.flatMap((table) => dumpInserts(sqlDb, table)),
      ...dumpInserts(sqlDb, "app_meta", `WHERE key NOT IN (${preserved})`),
      "COMMIT;",
      "",
    ].join("\n");
    return { sql, totalXp: profile.totalXp };
  } finally {
    sqlDb.close();
  }
}
