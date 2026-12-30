import { convertLegacyCard } from "../engine/srs";
import { getSrsItemPolicy } from "../engine/srsItemPolicy";
import type { RawSqliteDb } from "./clientSchemaBootstrap";
import type { SrsItemType, SrsStatus } from "./schema";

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

/** A card is active while its content exists and the review queues can show it. */
const HAS_ACTIVE_CONTENT = `(
  (item_type = 'word' AND EXISTS (SELECT 1 FROM words w WHERE w.id = srs_cards.item_id))
  OR (item_type = 'letter'
    AND EXISTS (SELECT 1 FROM alphabet_letters l WHERE l.id = srs_cards.item_id))
  OR (item_type = 'vowel' AND EXISTS (
    SELECT 1 FROM alphabet_vowels v
    WHERE v.id = srs_cards.item_id AND v.system = 'surayt'
      AND v.symbol_serto <> '' AND v.latin_value <> ''))
)`;

/** Keeps `srs_cards` in step with the content: adds, archives, and restores cards. */
export const RECONCILE_SRS_REGISTRY_SQL: readonly string[] = [
  `INSERT OR IGNORE INTO srs_cards (item_id, item_type, status, next_review_at)
   SELECT id, 'word', 'new', 0 FROM words`,
  `UPDATE srs_cards SET archived_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000
   WHERE archived_at IS NULL AND NOT ${HAS_ACTIVE_CONTENT}`,
  `UPDATE srs_cards SET archived_at = NULL
   WHERE archived_at IS NOT NULL AND ${HAS_ACTIVE_CONTENT}`,
];

/** Fills in what logs from before the audit columns lack. */
export const CLASSIFY_REVIEW_LOGS_SQL: readonly string[] = [
  `UPDATE srs_review_logs SET item_type = COALESCE(
     (SELECT c.item_type FROM srs_cards c WHERE c.item_id = srs_review_logs.item_id),
     (SELECT 'sentence' FROM sentences s WHERE s.id = srs_review_logs.item_id))
   WHERE item_type IS NULL`,
  `UPDATE srs_review_logs SET attempt_type = 'contextual_practice'
   WHERE item_type = 'sentence' AND attempt_type = 'scheduled'`,
];

/**
 * A pillar counts when it was passed after the latest scheduled mistake on the item, and after
 * the latest extra mistake on the pillar itself.
 * Needs `idx_logs_item_id`: without it, 20,000 logs take seconds instead of milliseconds.
 */
export const REBUILD_ITEM_PILLARS_SQL: readonly string[] = [
  `DELETE FROM srs_item_pillars`,
  `INSERT INTO srs_item_pillars (item_id, skill_pillar, passed_at)
   SELECT item_id, skill_pillar, MAX(reviewed_at) FROM srs_review_logs l
   WHERE is_correct = 1 AND attempt_type IN ('scheduled', 'extra_practice')
     AND NOT EXISTS (
       SELECT 1 FROM srs_review_logs wrong
       WHERE wrong.item_id = l.item_id AND wrong.is_correct = 0
         AND wrong.reviewed_at >= l.reviewed_at
         AND (wrong.attempt_type = 'scheduled'
           OR (wrong.attempt_type = 'extra_practice' AND wrong.skill_pillar = l.skill_pillar)))
   GROUP BY item_id, skill_pillar`,
];

function addMissingColumns(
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
    for (const statement of [...CLASSIFY_REVIEW_LOGS_SQL, ...REBUILD_ITEM_PILLARS_SQL]) {
      db.execSync(statement);
    }
  });
}

interface LegacyCardRow {
  item_id: string;
  item_type: SrsItemType;
  status: SrsStatus;
  interval_days: number;
  repetitions: number;
  total_correct: number;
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
      `SELECT item_id, item_type, status, interval_days, repetitions, total_correct,
              last_reviewed_at, next_review_at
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
          repetitions: card.repetitions,
          totalCorrect: card.total_correct,
          lastReviewedAt: card.last_reviewed_at,
          nextReviewAt: card.next_review_at,
        },
        getSrsItemPolicy(card.item_type).retention
      );
      db.runSync(
        `UPDATE srs_cards SET status = ?, stability = ?, difficulty = ?, repetitions = ?,
           last_reviewed_at = ? WHERE item_id = ?`,
        [
          converted.status,
          converted.stability,
          converted.difficulty,
          converted.repetitions,
          converted.lastReviewedAt,
          card.item_id,
        ]
      );
    }
  });
}

/**
 * Prepares SRS storage on every start, native and web. Only the DDL may stop the app: a failed
 * data step rolls back, is reported, and runs again on the next start.
 */
export function prepareSrsStorage(db: RawSqliteDb): void {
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
    db.withTransactionSync(() => {
      for (const statement of RECONCILE_SRS_REGISTRY_SQL) db.execSync(statement);
    });
  } catch (err) {
    console.warn("Failed to reconcile the SRS registry:", err);
  }
}
