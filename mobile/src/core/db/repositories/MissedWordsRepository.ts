import { and, desc, eq, gte, inArray } from "drizzle-orm";
import { appMeta, srsCards, srsReviewLogs } from "../../../db/schema";
import { getLocalMidnight } from "../../utils/localDate";
import { BaseRepository } from "./BaseRepository";
import { ACTIVE_WORD_CARD_WHERE } from "./srsCardQueries";

export const MISSED_WORDS_RECOVERED_META_KEY = "missed_words_recovered";

/** Word id to the moment of recovery, in ms like `srs_review_logs.reviewed_at`. */
type RecoveredAtById = Record<string, number>;

/**
 * Drizzle ORM repository for words answered wrong and not recovered yet. A lesson already repairs
 * its mistakes with retries, so only a correct answer in a mistakes round recovers a word. This
 * never changes the review planning (ADR-024). Stays on this device.
 */
export class MissedWordsRepository extends BaseRepository {
  /** Active words whose latest regular answer today was wrong, newest mistake first. */
  public getMissedTodayIds(nowMs = Date.now()): string[] {
    const answers = this.db
      .select({
        itemId: srsReviewLogs.itemId,
        isCorrect: srsReviewLogs.isCorrect,
        reviewedAt: srsReviewLogs.reviewedAt,
      })
      .from(srsReviewLogs)
      .innerJoin(srsCards, eq(srsCards.itemId, srsReviewLogs.itemId))
      .where(
        and(
          ACTIVE_WORD_CARD_WHERE,
          gte(srsReviewLogs.reviewedAt, getLocalMidnight(nowMs)),
          inArray(srsReviewLogs.attemptType, ["scheduled", "extra_practice"])
        )
      )
      .orderBy(desc(srsReviewLogs.reviewedAt), desc(srsReviewLogs.id))
      .all();
    const latestById = new Map<string, (typeof answers)[number]>();
    for (const answer of answers) {
      if (!latestById.has(answer.itemId)) latestById.set(answer.itemId, answer);
    }
    const recoveredAt = this.readRecovered();
    return [...latestById.values()]
      .filter((answer) => !answer.isCorrect)
      .filter(({ itemId, reviewedAt }) => !isRecoveredAfter(recoveredAt, itemId, reviewedAt))
      .map(({ itemId }) => itemId);
  }

  /** The given words without a recovery strictly after `missedAtMs`, in the same order. */
  public filterUnrecovered(wordIds: readonly string[], missedAtMs: number): string[] {
    const recoveredAt = this.readRecovered();
    return wordIds.filter((id) => !isRecoveredAfter(recoveredAt, id, missedAtMs));
  }

  /** Keeps yesterday too, so a round that runs past midnight loses nothing. */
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
