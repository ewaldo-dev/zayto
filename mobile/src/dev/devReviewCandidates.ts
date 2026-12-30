import { srsCards, srsReviewLogs } from "../db/schema";
import { DevChapterTargetState } from "./devProfileTypes";

const FALLBACK_ORDER_INDEX = 1000;

type CardRow = typeof srsCards.$inferInsert;
type LogRow = typeof srsReviewLogs.$inferInsert;
type ChapterStates = Readonly<Record<number, DevChapterTargetState>>;

export interface SeededWordReviewMeta {
  lessonOrderIndex: number;
  orderIndex: number;
  priorityTier: number;
}

/** Unsaved rows of a seed; the seeders below change them in place. */
export interface WordReviewSeedingInput {
  cardRows: CardRow[];
  logRows: LogRow[];
  wordMetaById: ReadonlyMap<string, SeededWordReviewMeta>;
  chapterStates: ChapterStates;
  nowMs: number;
}

export interface WordCandidate {
  card: CardRow;
  meta: SeededWordReviewMeta;
}

function isPassedChapter(chapterStates: ChapterStates, lessonOrderIndex: number): boolean {
  const state = chapterStates[lessonOrderIndex];
  return state === "passed" || state === "mastered";
}

/** Decides which lesson describes a word that several seeded lessons share. */
export function shouldPreferWordMeta(
  candidate: SeededWordReviewMeta,
  existing: SeededWordReviewMeta,
  chapterStates: ChapterStates
): boolean {
  const candPassed = isPassedChapter(chapterStates, candidate.lessonOrderIndex);
  const existPassed = isPassedChapter(chapterStates, existing.lessonOrderIndex);
  if (candPassed !== existPassed) return candPassed;
  if (candidate.lessonOrderIndex !== existing.lessonOrderIndex) {
    return candidate.lessonOrderIndex < existing.lessonOrderIndex;
  }
  return candidate.orderIndex < existing.orderIndex;
}

/** Learned word cards in a fixed order: passed chapters first, then tier and lesson order. */
export function rankLearnedWordCards(input: WordReviewSeedingInput): WordCandidate[] {
  const { cardRows, wordMetaById, chapterStates } = input;
  return cardRows
    .filter(
      (card) =>
        card.itemType === "word" && (card.repetitions ?? 0) >= 1 && card.meaningQualified === 1
    )
    .map((card) => {
      const meta = wordMetaById.get(card.itemId) ?? {
        lessonOrderIndex: FALLBACK_ORDER_INDEX,
        orderIndex: FALLBACK_ORDER_INDEX,
        priorityTier: 2,
      };
      return { card, meta, isPassed: isPassedChapter(chapterStates, meta.lessonOrderIndex) };
    })
    .sort(
      (a, b) =>
        Number(b.isPassed) - Number(a.isPassed) ||
        a.meta.priorityTier - b.meta.priorityTier ||
        a.meta.orderIndex - b.meta.orderIndex ||
        a.meta.lessonOrderIndex - b.meta.lessonOrderIndex
    );
}

/** Moves the last answer on a card, together with the seeded logs that belong to it. */
export function moveLastAnswer(card: CardRow, logRows: LogRow[], answeredAtMs: number): void {
  card.lastReviewedAt = answeredAtMs;
  for (const log of logRows) {
    if (log.itemId === card.itemId) log.reviewedAt = answeredAtMs;
  }
}
