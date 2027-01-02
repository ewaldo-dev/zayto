import { AnyColumn, SQL, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import {
  alphabetLetters,
  alphabetVowels,
  paradigms,
  sentences,
  srsCards,
  srsItemPillars,
  srsReviewLogs,
  words,
} from "../../../db/schema";

/**
 * A Drizzle database or transaction, or the raw handle during startup and content sync, where
 * no Drizzle instance exists yet. All of them run the statements below.
 */
export interface SrsStatementRunner {
  run(statement: SQL): unknown;
}

/** Column name without its table, as INSERT lists and SET targets need it. */
const name = (column: AnyColumn) => sql.identifier(column.name);

/** A card is active while its content exists and the review queues can show it. */
const HAS_ACTIVE_CONTENT = sql`(
  (${srsCards.itemType} = 'word'
    AND EXISTS (SELECT 1 FROM ${words} WHERE ${words.id} = ${srsCards.itemId}))
  OR (${srsCards.itemType} = 'letter' AND EXISTS (
    SELECT 1 FROM ${alphabetLetters} WHERE ${alphabetLetters.id} = ${srsCards.itemId}))
  OR (${srsCards.itemType} = 'vowel' AND EXISTS (
    SELECT 1 FROM ${alphabetVowels}
    WHERE ${alphabetVowels.id} = ${srsCards.itemId} AND ${alphabetVowels.system} = 'surayt'
      AND ${alphabetVowels.symbolSerto} <> '' AND ${alphabetVowels.latinValue} <> ''))
  OR (${srsCards.itemType} = 'conjugation' AND EXISTS (
    SELECT 1 FROM ${paradigms} WHERE ${paradigms.id} = ${srsCards.itemId}))
)`;

/** Keeps `srs_cards` in step with the content: adds, archives, and restores cards. */
export function reconcileSrsRegistry(db: SrsStatementRunner): void {
  db.run(sql`
    INSERT OR IGNORE INTO ${srsCards}
      (${name(srsCards.itemId)}, ${name(srsCards.itemType)}, ${name(srsCards.status)},
       ${name(srsCards.nextReviewAt)})
    SELECT ${words.id}, 'word', 'new', 0 FROM ${words}`);
  db.run(sql`
    UPDATE ${srsCards}
    SET ${name(srsCards.archivedAt)} = CAST(strftime('%s', 'now') AS INTEGER) * 1000
    WHERE ${srsCards.archivedAt} IS NULL AND NOT ${HAS_ACTIVE_CONTENT}`);
  db.run(sql`
    UPDATE ${srsCards} SET ${name(srsCards.archivedAt)} = NULL
    WHERE ${srsCards.archivedAt} IS NOT NULL AND ${HAS_ACTIVE_CONTENT}`);
}

/** Fills in what logs from before the audit columns lack. */
export function classifyReviewLogs(db: SrsStatementRunner): void {
  db.run(sql`
    UPDATE ${srsReviewLogs} SET ${name(srsReviewLogs.itemType)} = COALESCE(
      (SELECT ${srsCards.itemType} FROM ${srsCards}
       WHERE ${srsCards.itemId} = ${srsReviewLogs.itemId}),
      (SELECT 'sentence' FROM ${sentences} WHERE ${sentences.id} = ${srsReviewLogs.itemId}))
    WHERE ${srsReviewLogs.itemType} IS NULL`);
  db.run(sql`
    UPDATE ${srsReviewLogs} SET ${name(srsReviewLogs.attemptType)} = 'contextual_practice'
    WHERE ${srsReviewLogs.itemType} = 'sentence' AND ${srsReviewLogs.attemptType} = 'scheduled'`);
}

/**
 * A pillar counts when it was passed after the latest scheduled mistake on the item, and after
 * the latest extra mistake on the pillar itself: the same rule as `TrackerRepository` applies.
 * An extra mistake on a paradigm clears nothing, as in `writeParadigmTurn`.
 * Needs `idx_logs_item_id`: without it, 20,000 logs take seconds instead of milliseconds.
 */
export function rebuildItemPillars(db: SrsStatementRunner): void {
  const wrong = alias(srsReviewLogs, "wrong");
  db.run(sql`DELETE FROM ${srsItemPillars}`);
  db.run(sql`
    INSERT INTO ${srsItemPillars}
      (${name(srsItemPillars.itemId)}, ${name(srsItemPillars.skillPillar)},
       ${name(srsItemPillars.passedAt)})
    SELECT ${srsReviewLogs.itemId}, ${srsReviewLogs.skillPillar}, MAX(${srsReviewLogs.reviewedAt})
    FROM ${srsReviewLogs}
    WHERE ${srsReviewLogs.isCorrect} = 1
      AND ${srsReviewLogs.attemptType} IN ('scheduled', 'extra_practice')
      AND NOT EXISTS (
        SELECT 1 FROM ${srsReviewLogs} AS wrong
        WHERE ${wrong.itemId} = ${srsReviewLogs.itemId} AND ${wrong.isCorrect} = 0
          AND ${wrong.reviewedAt} >= ${srsReviewLogs.reviewedAt}
          AND (${wrong.attemptType} = 'scheduled'
            OR (${wrong.attemptType} = 'extra_practice'
              AND ${wrong.itemType} IS NOT 'conjugation'
              AND ${wrong.skillPillar} = ${srsReviewLogs.skillPillar})))
    GROUP BY ${srsReviewLogs.itemId}, ${srsReviewLogs.skillPillar}`);
}
