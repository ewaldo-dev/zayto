import { SQLiteSyncDialect } from "drizzle-orm/sqlite-core";
import {
  classifyReviewLogs,
  rebuildItemPillars,
  reconcileSrsRegistry,
  SrsStatementRunner,
} from "../core/db/repositories/srsMaintenanceQueries";
import { convertLegacyCard, HiddenCard, planHiddenCardRevival } from "../engine/srs";
import { getSrsItemPolicy } from "../engine/srsItemPolicy";
import type { RawSqliteDb } from "./clientSchemaBootstrap";
import type { LegacySrsStatus, SrsItemType } from "./schema";
import type { SqliteParam } from "./seedReconciliation";

/** `1` once sentence cards and logged pillars live in their own tables. */
export const SRS_PROGRESS_TABLES_MIGRATED_META_KEY = "srs_progress_tables_migrated";
/** `1` once every studied card holds an FSRS-5 memory state. */
export const SRS_FSRS5_MIGRATED_META_KEY = "srs_fsrs5_migrated";

const CARD_COLUMNS = { archived_at: "INTEGER" };

const LOG_COLUMNS = {
  attempt_type: "TEXT NOT NULL DEFAULT 'scheduled'",
  item_type: "TEXT",
  elapsed_days: "REAL",
  stability_before: "REAL",
  stability_after: "REAL",
  difficulty_before: "REAL",
  difficulty_after: "REAL",
  interval_days_before: "INTEGER",
  interval_days_after: "INTEGER",
};

export function addMissingColumns(
  db: Pick<RawSqliteDb, "execSync" | "getAllSync">,
  table: string,
  columns: Readonly<Record<string, string>>
): void {
  const existing = new Set(
    db.getAllSync<{ name: string }>(`PRAGMA table_info(${table})`).map((column) => column.name)
  );
  for (const [name, definition] of Object.entries(columns)) {
    if (!existing.has(name)) {
      db.execSync(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition};`);
    }
  }
}

/** Idempotent DDL for the SRS tables. Errors surface, because every SRS query needs them. */
export function ensureSrsSchema(db: Pick<RawSqliteDb, "execSync" | "getAllSync">): void {
  addMissingColumns(db, "srs_cards", CARD_COLUMNS);
  addMissingColumns(db, "srs_review_logs", LOG_COLUMNS);
  db.execSync(`
    CREATE TABLE IF NOT EXISTS srs_item_pillars (
      item_id TEXT NOT NULL,
      skill_pillar TEXT NOT NULL,
      passed_at INTEGER NOT NULL,
      PRIMARY KEY (item_id, skill_pillar)
    );
    CREATE TABLE IF NOT EXISTS sentence_practice (
      sentence_id TEXT PRIMARY KEY NOT NULL,
      correct_streak INTEGER NOT NULL DEFAULT 0,
      lapses INTEGER NOT NULL DEFAULT 0,
      last_practiced_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_logs_item_id ON srs_review_logs(item_id);
    CREATE INDEX IF NOT EXISTS idx_logs_reviewed_at ON srs_review_logs(reviewed_at);
    CREATE INDEX IF NOT EXISTS idx_srs_next_review ON srs_cards(next_review_at);
  `);
}

/** Runs Drizzle statements on the raw handle, inside whatever transaction it has open. */
export function createStatementRunner(db: Pick<RawSqliteDb, "runSync">): SrsStatementRunner {
  const dialect = new SQLiteSyncDialect();
  return {
    run: (statement) => {
      const query = dialect.sqlToQuery(statement);
      db.runSync(query.sql, query.params as SqliteParam[]);
    },
  };
}

/** Runs a data step and marks it as done in one transaction, unless it already ran. */
function runOnce(db: RawSqliteDb, flagKey: string, migrate: () => void): void {
  const flag = db.getFirstSync<{ value: string }>("SELECT value FROM app_meta WHERE key = ?", [
    flagKey,
  ]);
  if (flag?.value === "1") return;
  db.withTransactionSync(() => {
    migrate();
    db.runSync(
      `INSERT INTO app_meta (key, value) VALUES (?, '1')
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [flagKey]
    );
  });
}

/** One-time move of sentence cards and logged pillars into their own tables. */
export function migrateSrsProgressTables(db: RawSqliteDb): void {
  runOnce(db, SRS_PROGRESS_TABLES_MIGRATED_META_KEY, () => {
    db.execSync(`
      INSERT OR IGNORE INTO sentence_practice
        (sentence_id, correct_streak, lapses, last_practiced_at)
      SELECT item_id, correct_streak, lapses, last_reviewed_at FROM srs_cards
      WHERE item_type = 'sentence' AND total_reviews > 0;
    `);
    const runner = createStatementRunner(db);
    classifyReviewLogs(runner);
    rebuildItemPillars(runner);
  });
}

interface LegacyCardRow {
  item_id: string;
  item_type: SrsItemType;
  status: LegacySrsStatus;
  interval_days: number;
  last_reviewed_at: number | null;
  next_review_at: number;
}

/**
 * One-time conversion of cards from the SM-2 model. After a failed run the app keeps working, so
 * a card with a planned review in the new model already holds a valid state and is skipped.
 */
export function migrateSrsToFsrs5(db: RawSqliteDb): void {
  runOnce(db, SRS_FSRS5_MIGRATED_META_KEY, () => {
    const cards = db.getAllSync<LegacyCardRow>(
      `SELECT item_id, item_type, status, interval_days, last_reviewed_at, next_review_at
       FROM srs_cards
       WHERE status <> 'new' AND item_type <> 'sentence' AND NOT EXISTS (
         SELECT 1 FROM srs_review_logs l
         WHERE l.item_id = srs_cards.item_id AND l.attempt_type = 'scheduled'
           AND l.stability_after IS NOT NULL)`
    );
    for (const card of cards) {
      const converted = convertLegacyCard(
        {
          status: card.status,
          intervalDays: card.interval_days,
          lastReviewedAt: card.last_reviewed_at,
          nextReviewAt: card.next_review_at,
        },
        getSrsItemPolicy(card.item_type).retention
      );
      db.runSync(
        `UPDATE srs_cards SET status = ?, stability = ?, difficulty = ?, last_reviewed_at = ?
         WHERE item_id = ?`,
        [
          converted.status,
          converted.stability,
          converted.difficulty,
          converted.lastReviewedAt,
          card.item_id,
        ]
      );
    }
  });
}

/**
 * Brings back cards that the old model hid from review. It runs on every start, because a lapse in
 * an older app version hides a card again after the migrations have run.
 */
export function reviveHiddenCards(db: RawSqliteDb, nowMs: number): void {
  // The rule of `backfillSrsMeaningQualified`, which ran while these words were still hidden.
  const proven = `(EXISTS (SELECT 1 FROM srs_review_logs l WHERE l.item_id = c.item_id
      AND l.is_correct = 1 AND l.skill_pillar IN ('vocabulary', 'serto_reading', 'listening'))
    OR NOT EXISTS (SELECT 1 FROM srs_review_logs l WHERE l.item_id = c.item_id))`;
  const hidden = db.getAllSync<HiddenCard & { qualifies: number }>(
    `SELECT c.item_id AS itemId, c.next_review_at AS nextReviewAt,
            c.item_type = 'word' AND ${proven} AS qualifies,
            CASE WHEN c.item_type = 'word' AND (c.meaning_qualified <> 0 OR ${proven})
              THEN w.priority_tier END AS priorityTier
     FROM srs_cards c LEFT JOIN words w ON w.id = c.item_id
     WHERE c.status <> 'new' AND c.item_type <> 'sentence' AND c.archived_at IS NULL
       AND c.total_correct > 0
       AND (c.repetitions = 0
         OR (c.item_type = 'word' AND c.meaning_qualified = 0 AND ${proven}))`
  );
  if (!hidden.length) return;
  const qualified = new Set(hidden.filter((card) => card.qualifies).map((card) => card.itemId));
  db.withTransactionSync(() => {
    for (const card of planHiddenCardRevival(hidden, nowMs)) {
      db.runSync(
        `UPDATE srs_cards SET repetitions = MAX(repetitions, 1), next_review_at = ?,
           meaning_qualified = MAX(meaning_qualified, ?) WHERE item_id = ?`,
        [card.nextReviewAt, qualified.has(card.itemId) ? 1 : 0, card.itemId]
      );
    }
  });
}

/**
 * Prepares SRS storage on every start, native and web. Only the DDL may stop the app: a failed
 * data step rolls back, is reported, and runs again on the next start.
 */
export function prepareSrsStorage(db: RawSqliteDb, nowMs: number = Date.now()): void {
  ensureSrsSchema(db);
  try {
    migrateSrsProgressTables(db);
  } catch (err) {
    console.warn("Failed to migrate SRS progress tables:", err);
  }
  try {
    migrateSrsToFsrs5(db);
  } catch (err) {
    console.warn("Failed to migrate SRS cards to FSRS-5:", err);
  }
  try {
    db.withTransactionSync(() => reconcileSrsRegistry(createStatementRunner(db)));
  } catch (err) {
    console.warn("Failed to reconcile the SRS registry:", err);
  }
  try {
    reviveHiddenCards(db, nowMs);
  } catch (err) {
    console.warn("Failed to bring back hidden SRS cards:", err);
  }
}
