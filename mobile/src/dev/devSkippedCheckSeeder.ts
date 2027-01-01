import { SkippedCheckRepository } from "../core/db/repositories/SkippedCheckRepository";
import type { SuraytDrizzleDb } from "../core/db/repositories/BaseRepository";
import { SKIPPED_CHECK_META_KEY } from "../core/backup/progressBackupModel";
import { toLocalIsoDate } from "../core/utils/localDate";
import { EMPTY_SKIPPED_CHECK_STATE, SkippedCheckState } from "../engine/skippedCheckModel";
import { appMeta, srsCards, srsReviewLogs } from "../db/schema";
import type { DevSkippedCheckConfig } from "./devProfileTypes";
import { DAY_MS } from "./devSeedRowBuilders";

const RESPONSE_MS = 2600;

/**
 * Seeds the checks of yesterday (ADR-025), all in the earliest skipped chapter: words that wait for
 * their second proof, and words that were wrong and then right in the retry. Throws when the chapter
 * has no word left for a new check, because the preset would silently test something else.
 */
export function applySkippedCheckSeeding(
  db: SuraytDrizzleDb,
  { waitingCount, wrongCount }: DevSkippedCheckConfig,
  nowMs: number
): void {
  // No open lesson: every chapter that is still to be taught is left out anyway.
  const candidates = new SkippedCheckRepository(db)
    .getCandidates("", [])
    .sort((a, b) => a.lessonOrder - b.lessonOrder || a.priorityTier - b.priorityTier);
  const chapter = candidates.filter((word) => word.lessonId === candidates[0]?.lessonId);
  const needed = waitingCount + wrongCount + 1;
  if (chapter.length < needed) {
    throw new Error(
      `[DevSeed] Skipped word checks need ${needed} words in one skipped chapter, ` +
        `but only ${chapter.length} are left.`
    );
  }

  const yesterdayMs = nowMs - DAY_MS;
  const state: SkippedCheckState = { ...EMPTY_SKIPPED_CHECK_STATE, pending: {}, checked: {} };
  chapter.slice(0, waitingCount + wrongCount).forEach(({ wordId, lessonId }, idx) => {
    const wrong = idx >= waitingCount;
    state.checked[wordId] = { lessonId, wrong };
    // A first correct answer leaves no card and no log, only the day it was given.
    if (!wrong) {
      state.pending[wordId] = toLocalIsoDate(new Date(yesterdayMs));
      return;
    }
    const card = {
      status: "learning" as const,
      stability: 1,
      difficulty: 6,
      intervalDays: 1,
      repetitions: 1,
      lapses: 1,
      correctStreak: 1,
      totalReviews: 2,
      totalCorrect: 1,
      avgResponseMs: RESPONSE_MS,
      meaningQualified: 1,
      lastReviewedAt: yesterdayMs,
      nextReviewAt: nowMs + DAY_MS,
    };
    db.insert(srsCards)
      .values({ itemId: wordId, itemType: "word", ...card })
      .onConflictDoUpdate({ target: srsCards.itemId, set: card })
      .run();
    db.insert(srsReviewLogs)
      .values(
        [false, true].map((isCorrect, attempt) => ({
          itemId: wordId,
          skillPillar: "vocabulary" as const,
          rating: isCorrect ? 3 : 1,
          isCorrect: isCorrect ? 1 : 0,
          responseTimeMs: RESPONSE_MS,
          reviewedAt: yesterdayMs + attempt * 60_000,
        }))
      )
      .run();
  });

  const value = JSON.stringify(state);
  db.insert(appMeta)
    .values({ key: SKIPPED_CHECK_META_KEY, value })
    .onConflictDoUpdate({ target: appMeta.key, set: { value } })
    .run();
}
