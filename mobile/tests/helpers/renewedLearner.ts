import fs from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/sql-js";
import type { Database } from "sql.js";
import { openBundledDbCopy } from "../../scripts/device/presetSeedSql";
import {
  inspectProgressBackup,
  type ProgressBackupPayload,
} from "../../src/core/backup/progressBackupModel";
import { ProgressBackupRepository } from "../../src/core/db/repositories/ProgressBackupRepository";
import { getDb } from "../../src/db/client";
import * as schema from "../../src/db/schema";
import { addRenewedChapters } from "./renewedPath";

const FIXTURE_DIR = path.resolve(__dirname, "../fixtures/backups/content34");

/** The backup of a learner on the old path. */
export function readOldBackup(learner: string): ProgressBackupPayload {
  const raw = fs.readFileSync(path.join(FIXTURE_DIR, `${learner}.json`), "utf8");
  const inspection = inspectProgressBackup(raw);
  if (inspection.status !== "ok") throw new Error(`Unreadable fixture: ${inspection.status}`);
  return inspection.payload;
}

/**
 * The app right after the update: the progress of an old learner, and the new chapters. Needs
 * `jest.mock` of `src/db/client` with a mocked `getDb` in the test file.
 */
export async function openRenewedLearner(learner: string | null) {
  const sqlDb: Database = await openBundledDbCopy();
  const db = drizzle(sqlDb, { schema });
  jest.mocked(getDb).mockReturnValue(db as never);
  const backup = new ProgressBackupRepository(db as never);
  if (learner) backup.restoreProgressSnapshot(readOldBackup(learner), "import");
  addRenewedChapters(sqlDb);
  return { db, sqlDb, backup };
}

/** Every learner table and `app_meta`, to compare the database before and after. */
export function dumpProgress(sqlDb: Database): Record<string, unknown> {
  const tables = [
    "srs_cards",
    "srs_review_logs",
    "sentence_practice",
    "daily_activity",
    "exam_results",
    "exam_sessions",
    "study_milestones",
    "app_meta",
  ];
  return Object.fromEntries(
    tables.map((table) => [table, sqlDb.exec(`SELECT * FROM ${table} ORDER BY 1, 2`)[0]?.values])
  );
}
