import { srsCards, srsReviewLogs } from "../db/schema";
import { DevChapterTargetState, ResolvedReviewDueConfig } from "./devProfileTypes";

const LAPSE_AGE_MS = 30 * 86_400_000;
const DUE_OFFSET_MS = 2 * 60 * 60 * 1000;
const FAILED_RESPONSE_MS = 3200;
const LISTENING_RESPONSE_MS = 1800;
const FALLBACK_ORDER_INDEX = 1000;

export interface SeededWordReviewMeta {
  lessonOrderIndex: number;
  orderIndex: number;
  priorityTier: number;
}

export interface ApplyReviewDueSeedingInput {
  cardRows: (typeof srsCards.$inferInsert)[];
  logRows: (typeof srsReviewLogs.$inferInsert)[];
  reviewDue: ResolvedReviewDueConfig;
  wordMetaById: ReadonlyMap<string, SeededWordReviewMeta>;
  chapterStates: Readonly<Record<number, DevChapterTargetState>>;
  nowMs: number;
}

export interface ReviewDueSeedingSummary {
  dueWordCount: number;
  struggleWordCount: number;
}

function isPassedChapterState(state: DevChapterTargetState | undefined): boolean {
  return state === "passed" || state === "mastered";
}

/**
 * Shifts up to `reviewDue.dueWordCount` learned word cards into the due queue
 * (`nextReviewAt` set in the past: `nowMs - DUE_OFFSET_MS`) so the Oefenen lobby and
 * review sessions see open reviews. The first `struggleWordCount` selected cards also
 * receive lapses, are demoted to `"learning"` with `intervalDays: 1`, and get a failed
 * log so the "Moeilijke woorden" card stays consistent with SRS mastery invariants.
 */
export function applyReviewDueSeeding(input: ApplyReviewDueSeedingInput): ReviewDueSeedingSummary {
  const { cardRows, logRows, reviewDue, wordMetaById, chapterStates, nowMs } = input;
  if (reviewDue.dueWordCount <= 0) {
    return { dueWordCount: 0, struggleWordCount: 0 };
  }

  const existingListeningIds = new Set<string>();
  for (const log of logRows) {
    if (log.skillPillar === "listening" && log.isCorrect === 1) {
      existingListeningIds.add(log.itemId);
    }
  }

  const candidates = cardRows
    .filter(
      (card) =>
        card.itemType === "word" && (card.repetitions ?? 0) >= 1 && card.meaningQualified === 1
    )
    .map((card, insertionIndex) => ({
      card,
      insertionIndex,
      meta: wordMetaById.get(card.itemId),
    }))
    .sort((a, b) => {
      const passedA = isPassedChapterState(chapterStates[a.meta?.lessonOrderIndex ?? -1]);
      const passedB = isPassedChapterState(chapterStates[b.meta?.lessonOrderIndex ?? -1]);
      if (passedA !== passedB) return passedA ? -1 : 1;
      const tierDiff = (a.meta?.priorityTier ?? 2) - (b.meta?.priorityTier ?? 2);
      if (tierDiff !== 0) return tierDiff;
      const orderA = a.meta?.orderIndex ?? FALLBACK_ORDER_INDEX;
      const orderB = b.meta?.orderIndex ?? FALLBACK_ORDER_INDEX;
      if (orderA !== orderB) return orderA - orderB;
      const lessonA = a.meta?.lessonOrderIndex ?? FALLBACK_ORDER_INDEX;
      const lessonB = b.meta?.lessonOrderIndex ?? FALLBACK_ORDER_INDEX;
      if (lessonA !== lessonB) return lessonA - lessonB;
      return a.insertionIndex - b.insertionIndex;
    });

  const selected = candidates.slice(0, reviewDue.dueWordCount);
  const dueAtMs = nowMs - DUE_OFFSET_MS;

  selected.forEach(({ card }, idx) => {
    card.nextReviewAt = dueAtMs;
    card.lastReviewedAt = dueAtMs;
    if (idx < reviewDue.struggleWordCount) {
      const targetLapses = Math.max(card.lapses ?? 0, 2);
      const baseCorrect = card.totalCorrect ?? 0;
      const totalReviews = Math.max(card.totalReviews ?? 0, baseCorrect + targetLapses);
      card.lapses = targetLapses;
      card.correctStreak = 0;
      card.status = "learning";
      card.intervalDays = 1;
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
        reviewedAt: dueAtMs - LAPSE_AGE_MS,
      });
    }
    if (reviewDue.listeningPassed && !existingListeningIds.has(card.itemId)) {
      logRows.push({
        itemId: card.itemId,
        skillPillar: "listening",
        rating: 3,
        isCorrect: 1,
        responseTimeMs: LISTENING_RESPONSE_MS,
        reviewedAt: dueAtMs,
      });
      existingListeningIds.add(card.itemId);
    }
  });

  return {
    dueWordCount: selected.length,
    struggleWordCount: Math.min(selected.length, reviewDue.struggleWordCount),
  };
}
