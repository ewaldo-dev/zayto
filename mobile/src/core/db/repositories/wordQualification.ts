import { inArray } from "drizzle-orm";
import { SkillPillar, srsReviewLogs } from "../../../db/schema";
import { SuraytDrizzleDb } from "./BaseRepository";

/**
 * Skill pillars that verify a learner connected the Surayt word to its Dutch meaning
 * or heard/read it receptively. Pure writing/production ("grammar_roots") alone does
 * not prove meaning recall (e.g. /dictionary/write or ?mode=write before a lesson).
 */
export const MEANING_QUALIFYING_PILLARS: readonly SkillPillar[] = [
  "vocabulary",
  "serto_reading",
  "listening",
] as const;

const MEANING_PILLAR_SET: ReadonlySet<SkillPillar> = new Set(MEANING_QUALIFYING_PILLARS);

const SQLITE_IN_CHUNK_LIMIT = 500;

export interface WordLogSummary {
  hasAnyLog: boolean;
  hasPassingMeaningLog: boolean;
}

export interface WordLogRow {
  itemId: string;
  skillPillar: SkillPillar;
  isCorrect: number;
}

/**
 * Aggregates raw srs_review_logs rows into per-item qualification summaries.
 */
export function buildWordLogSummaryMap(rows: readonly WordLogRow[]): Map<string, WordLogSummary> {
  const map = new Map<string, WordLogSummary>();
  for (const row of rows) {
    const cur = map.get(row.itemId) ?? {
      hasAnyLog: false,
      hasPassingMeaningLog: false,
    };
    cur.hasAnyLog = true;
    if (row.isCorrect === 1 && MEANING_PILLAR_SET.has(row.skillPillar)) {
      cur.hasPassingMeaningLog = true;
    }
    map.set(row.itemId, cur);
  }
  return map;
}

/**
 * Loads per-word qualification summaries from srs_review_logs without exceeding
 * SQLite's bind parameter limit on large word sets.
 */
export function loadWordLogSummaryMap(
  db: SuraytDrizzleDb,
  wordIds?: readonly string[]
): Map<string, WordLogSummary> {
  if (wordIds && wordIds.length === 0) {
    return new Map();
  }

  const rows =
    wordIds && wordIds.length <= SQLITE_IN_CHUNK_LIMIT
      ? db
          .select({
            itemId: srsReviewLogs.itemId,
            skillPillar: srsReviewLogs.skillPillar,
            isCorrect: srsReviewLogs.isCorrect,
          })
          .from(srsReviewLogs)
          .where(inArray(srsReviewLogs.itemId, [...wordIds]))
          .all()
      : db
          .select({
            itemId: srsReviewLogs.itemId,
            skillPillar: srsReviewLogs.skillPillar,
            isCorrect: srsReviewLogs.isCorrect,
          })
          .from(srsReviewLogs)
          .all();

  return buildWordLogSummaryMap(rows);
}

/**
 * Single source of truth for whether a word counts as learned in the curriculum,
 * dictionary status badges, dialogue comprehensibility gate, and SRS review queues:
 * - Requires repetitions >= 1 (so lapsed words re-enter as unlearned with an intro).
 * - Preserves backward compatibility for legacy zero-log cards (repetitions >= 1, 0 logs).
 * - When logs exist, requires at least one passing attempt on a meaning-qualifying pillar.
 */
export function isWordLearnedForCurriculum(
  repetitions: number | null | undefined,
  logSummary?: WordLogSummary
): boolean {
  if ((repetitions ?? 0) < 1) {
    return false;
  }
  if (!logSummary || !logSummary.hasAnyLog) {
    return true;
  }
  return logSummary.hasPassingMeaningLog;
}
