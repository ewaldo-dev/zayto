import { addLocalDays } from "../core/utils/localDate";
import { ResolvedReviewDueConfig } from "./devProfileTypes";
import {
  moveLastAnswer,
  rankLearnedWordCards,
  WordReviewSeedingInput,
} from "./devReviewCandidates";

const LAPSE_AGE_MS = 30 * 86_400_000;
const DUE_OFFSET_MS = 2 * 60 * 60 * 1000;
const FAILED_RESPONSE_MS = 3200;
const LISTENING_RESPONSE_MS = 1800;

export interface ApplyReviewDueSeedingInput extends WordReviewSeedingInput {
  reviewDue: ResolvedReviewDueConfig;
}

export interface ReviewDueSeedingSummary {
  dueWordCount: number;
  struggleWordCount: number;
}

/**
 * Shifts up to `reviewDue.dueWordCount` learned word cards into the due queue
 * (`nextReviewAt` set in the past: `nowMs - DUE_OFFSET_MS`) so the Oefenen lobby and
 * review sessions see open reviews. The last answer lies one interval before that, so the next
 * answer is the first of its day and plans the next review (ADR-024). The first
 * `struggleWordCount` selected cards also receive lapses, are demoted to `"learning"` with
 * `intervalDays: 1`, and get a failed log so the "Moeilijke woorden" card stays consistent
 * with SRS mastery invariants.
 */
export function applyReviewDueSeeding(input: ApplyReviewDueSeedingInput): ReviewDueSeedingSummary {
  const { logRows, reviewDue, nowMs } = input;
  if (reviewDue.dueWordCount <= 0) {
    return { dueWordCount: 0, struggleWordCount: 0 };
  }

  const existingListeningIds = new Set<string>();
  for (const log of logRows) {
    if (log.skillPillar === "listening" && log.isCorrect === 1) {
      existingListeningIds.add(log.itemId);
    }
  }

  const selected = rankLearnedWordCards(input).slice(0, reviewDue.dueWordCount);
  const dueAtMs = nowMs - DUE_OFFSET_MS;

  selected.forEach(({ card }, idx) => {
    const isStruggleWord = idx < reviewDue.struggleWordCount;
    if (isStruggleWord) card.intervalDays = 1;
    const lastReviewedAt = addLocalDays(dueAtMs, -(card.intervalDays ?? 1));
    card.nextReviewAt = dueAtMs;
    moveLastAnswer(card, logRows, lastReviewedAt);
    if (isStruggleWord) {
      const targetLapses = Math.max(card.lapses ?? 0, 2);
      const baseCorrect = card.totalCorrect ?? 0;
      const totalReviews = Math.max(card.totalReviews ?? 0, baseCorrect + targetLapses);
      card.lapses = targetLapses;
      card.correctStreak = 0;
      card.status = "learning";
      card.stability = 1;
      card.totalReviews = totalReviews;
      card.totalCorrect = Math.max(0, Math.min(baseCorrect, totalReviews - targetLapses));
      logRows.push({
        itemId: card.itemId,
        skillPillar: "vocabulary",
        rating: 1,
        isCorrect: 0,
        responseTimeMs: FAILED_RESPONSE_MS,
        // Before every seeded correct answer, so the learner has won the pillars back since.
        reviewedAt: lastReviewedAt - LAPSE_AGE_MS,
      });
    }
    if (reviewDue.listeningPassed && !existingListeningIds.has(card.itemId)) {
      logRows.push({
        itemId: card.itemId,
        skillPillar: "listening",
        rating: 3,
        isCorrect: 1,
        responseTimeMs: LISTENING_RESPONSE_MS,
        reviewedAt: lastReviewedAt,
      });
      existingListeningIds.add(card.itemId);
    }
  });

  return {
    dueWordCount: selected.length,
    struggleWordCount: Math.min(selected.length, reviewDue.struggleWordCount),
  };
}
