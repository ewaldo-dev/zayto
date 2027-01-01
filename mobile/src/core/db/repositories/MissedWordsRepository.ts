import { and, desc, eq, gte, inArray } from "drizzle-orm";
import { appMeta, SkillPillar, srsCards, srsReviewLogs, words } from "../../../db/schema";
import { getLocalMidnight } from "../../utils/localDate";
import { BaseRepository } from "./BaseRepository";
import { ACTIVE_WORD_CARD_WHERE } from "./srsCardQueries";

export const MISSED_WORDS_RECOVERED_META_KEY = "missed_words_recovered";

/** Word id to the moment of recovery, in ms like `srs_review_logs.reviewed_at`. */
type RecoveredAtById = Record<string, number>;

export interface MissedWord {
  wordId: string;
  /** The skill of the newest open mistake. */
  skillPillar: SkillPillar;
}

/**
 * Drizzle ORM repository for words answered wrong and not recovered yet. A mistake closes with a
 * later correct answer on the same skill, or with a correct answer in a mistakes round. A retry
 * inside a lesson does not count, as it follows right after the solution. The retry inside a
 * mistakes round does, so that round can always be finished. This never changes the review
 * planning (ADR-024). Stays on this device.
 */
export class MissedWordsRepository extends BaseRepository {
  /** Every active word with an open mistake of today, newest mistake first. Not limited. */
  public getMissedToday(nowMs = Date.now()): MissedWord[] {
    const answers = this.db
      .select({
        wordId: srsReviewLogs.itemId,
        skillPillar: srsReviewLogs.skillPillar,
        isCorrect: srsReviewLogs.isCorrect,
        reviewedAt: srsReviewLogs.reviewedAt,
      })
      .from(srsReviewLogs)
      .innerJoin(srsCards, eq(srsCards.itemId, srsReviewLogs.itemId))
      .innerJoin(words, eq(words.id, srsReviewLogs.itemId))
      .where(
        and(
          ACTIVE_WORD_CARD_WHERE,
          gte(srsReviewLogs.reviewedAt, getLocalMidnight(nowMs)),
          inArray(srsReviewLogs.attemptType, ["scheduled", "extra_practice"])
        )
      )
      .orderBy(desc(srsReviewLogs.reviewedAt), desc(srsReviewLogs.id))
      .all();
    const recoveredAt = this.readRecovered();
    const seenSkills = new Set<string>();
    const missed = new Map<string, MissedWord>();
    for (const { wordId, skillPillar, isCorrect, reviewedAt } of answers) {
      const skillKey = `${wordId}|${skillPillar}`;
      if (seenSkills.has(skillKey)) continue;
      seenSkills.add(skillKey);
      if (isCorrect || missed.has(wordId)) continue;
      if (isRecoveredAfter(recoveredAt, wordId, reviewedAt)) continue;
      missed.set(wordId, { wordId, skillPillar });
    }
    return [...missed.values()];
  }

  public getMissedTodayIds(nowMs = Date.now()): string[] {
    return this.getMissedToday(nowMs).map(({ wordId }) => wordId);
  }

  /** The given words without a recovery strictly after `missedAtMs`, in the same order. */
  public filterUnrecovered(wordIds: readonly string[], missedAtMs: number): string[] {
    const recoveredAt = this.readRecovered();
    return wordIds.filter((id) => !isRecoveredAfter(recoveredAt, id, missedAtMs));
  }

  /**
   * Keeps yesterday too, so a round that runs past midnight loses nothing. A missed check of a
   * skipped word is marked here as well: it was never learned, so it is no mistake to practise.
   */
  public markRecovered(wordId: string, nowMs = Date.now()): void {
    const oldestKept = getLocalMidnight(nowMs, -1);
    const kept = Object.entries(this.readRecovered()).filter(([, at]) => at >= oldestKept);
    const value = JSON.stringify({ ...Object.fromEntries(kept), [wordId]: nowMs });
    this.db
      .insert(appMeta)
      .values({ key: MISSED_WORDS_RECOVERED_META_KEY, value })
      .onConflictDoUpdate({ target: appMeta.key, set: { value } })
      .run();
  }

  private readRecovered(): RecoveredAtById {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, MISSED_WORDS_RECOVERED_META_KEY))
      .get();
    try {
      return (JSON.parse(row?.value ?? "{}") as RecoveredAtById | null) ?? {};
    } catch {
      return {};
    }
  }
}

function isRecoveredAfter(recoveredAt: RecoveredAtById, wordId: string, missedAtMs: number) {
  return (recoveredAt[wordId] ?? 0) > missedAtMs;
}
