import { addLocalDays, getLocalMidnight } from "../core/utils/localDate";
import { LegacySrsStatus, SrsAttemptType, SrsCardRow, SrsStatus } from "../db/schema";
import {
  FsrsGrade,
  initialMemory,
  intervalForRetention,
  MemoryState,
  nextMemory,
  stabilityForInterval,
} from "./fsrs5";
import { MAX_INTERVAL_DAYS, SrsItemPolicy } from "./srsItemPolicy";

export type ReviewRating = FsrsGrade;

export interface SrsTransitionInput {
  card: SrsCardRow;
  policy: SrsItemPolicy;
  rating: ReviewRating;
  attemptType: Exclude<SrsAttemptType, "contextual_practice" | "skipped_check">;
  responseTimeMs: number;
  nowMs: number;
}

export interface SrsCalculationResult {
  status: SrsStatus;
  stability: number;
  difficulty: number;
  intervalDays: number;
  /** Correct answers so far, retries excluded; a lapse never resets it. */
  repetitions: number;
  lapses: number;
  correctStreak: number;
  totalReviews: number;
  totalCorrect: number;
  avgResponseMs: number;
  lastReviewedAt: number | null;
  nextReviewAt: number;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const NEUTRAL_DIFFICULTY = initialMemory(3).difficulty;

/**
 * Rates an exercise as wrong (1), correct with help such as a hint or replay (2), or correct (3).
 * Easy (4) is never automatic. Response time also reflects word length and Serto reading skill,
 * so it is logged for analysis but never affects planning.
 */
export function deriveAutomaticRating(isCorrect: boolean, wasAssisted: boolean): 1 | 2 | 3 {
  if (!isCorrect) return 1;
  return wasAssisted ? 2 : 3;
}

/** Days since the last review; a clock that ran backwards counts as zero. */
export function getElapsedDays(
  card: Pick<SrsCardRow, "lastReviewedAt" | "intervalDays">,
  nowMs: number
): number {
  if (card.lastReviewedAt === null) return card.intervalDays;
  return Math.max(0, nowMs - card.lastReviewedAt) / MS_PER_DAY;
}

/** The stored memory state, or null when the card has none yet or it is unusable. */
function readMemory(card: SrsCardRow): MemoryState | null {
  if (card.status === "new" || !Number.isFinite(card.stability) || card.stability <= 0) return null;
  const difficulty = Number.isFinite(card.difficulty)
    ? Math.min(10, Math.max(1, card.difficulty))
    : NEUTRAL_DIFFICULTY;
  return { stability: card.stability, difficulty };
}

/**
 * Computes the next state of a card after one answer:
 * - `scheduled`: the first answer of the day, the only one that plans the next review.
 * - `extra_practice`: a later answer that day. It never changes the memory state, because daily
 *   cramming would otherwise push an item out of review. A mistake is no lapse, but brings the
 *   item back tomorrow.
 * - `retry`: corrects a mistake in the same session. It can only mark the item as learned.
 */
export function calculateNextSrsState(input: SrsTransitionInput): SrsCalculationResult {
  const { card, policy, rating, attemptType, nowMs } = input;
  const isCorrect = rating >= 2;
  const responseMs = Math.max(250, Math.min(input.responseTimeMs, 30000));
  const avgResponseMs =
    card.totalReviews === 0 ? responseMs : Math.round(card.avgResponseMs * 0.7 + responseMs * 0.3);

  if (attemptType === "retry") {
    return {
      status: card.status,
      stability: card.stability,
      difficulty: card.difficulty,
      intervalDays: card.intervalDays,
      repetitions: isCorrect ? Math.max(1, card.repetitions) : card.repetitions,
      lapses: card.lapses,
      correctStreak: card.correctStreak,
      totalReviews: card.totalReviews,
      totalCorrect: card.totalCorrect,
      avgResponseMs,
      lastReviewedAt: card.lastReviewedAt,
      nextReviewAt: card.nextReviewAt,
    };
  }

  const repetitions = card.repetitions + (isCorrect ? 1 : 0);
  const answered = {
    repetitions,
    correctStreak: isCorrect ? card.correctStreak + 1 : 0,
    totalReviews: card.totalReviews + 1,
    totalCorrect: card.totalCorrect + (isCorrect ? 1 : 0),
    avgResponseMs,
    lastReviewedAt: nowMs,
  };
  const memory = readMemory(card);

  if (attemptType === "scheduled") {
    const next = memory
      ? nextMemory(memory, getElapsedDays(card, nowMs), rating)
      : initialMemory(rating);
    const intervalDays = intervalForRetention(next.stability, policy.retention, MAX_INTERVAL_DAYS);
    return {
      ...answered,
      ...next,
      status: isCorrect && repetitions >= 2 ? "review" : "learning",
      intervalDays,
      lapses: card.lapses + (isCorrect ? 0 : 1),
      nextReviewAt: addLocalDays(nowMs, intervalDays),
    };
  }

  // Cards from the old model can still be due today, although they were just answered.
  const earliestReviewAt = Math.max(card.nextReviewAt, getLocalMidnight(nowMs, 1));
  // A lapsed item stays in learning until its next planned review succeeds.
  const isLearnedToday = isCorrect && repetitions >= 2 && card.lapses === 0;
  return {
    ...answered,
    status: isLearnedToday ? "review" : card.status,
    stability: card.stability,
    difficulty: card.difficulty,
    lapses: card.lapses,
    intervalDays: isCorrect ? card.intervalDays : 1,
    nextReviewAt: isCorrect ? earliestReviewAt : Math.min(earliestReviewAt, addLocalDays(nowMs, 1)),
  };
}

export type LegacyCardState = Pick<
  SrsCardRow,
  "intervalDays" | "lastReviewedAt" | "nextReviewAt"
> & { status: LegacySrsStatus };

export type ConvertedCardState = Pick<
  SrsCardRow,
  "status" | "stability" | "difficulty" | "lastReviewedAt"
>;

/**
 * Gives a studied card from the SM-2 model its first FSRS state. The interval and due date stay
 * as they are.
 */
export function convertLegacyCard(card: LegacyCardState, retention: number): ConvertedCardState {
  const derivedReviewAt = card.nextReviewAt - card.intervalDays * MS_PER_DAY;
  return {
    status: card.status === "mastered" ? "review" : card.status,
    stability:
      card.intervalDays > 0
        ? stabilityForInterval(card.intervalDays, retention)
        : initialMemory(1).stability,
    difficulty: NEUTRAL_DIFFICULTY,
    lastReviewedAt: card.lastReviewedAt ?? (derivedReviewAt > 0 ? derivedReviewAt : null),
  };
}

export interface HiddenCard {
  itemId: string;
  /** `null` for an item that returns to no word queue: it keeps its date and takes no day slot. */
  priorityTier: number | null;
  nextReviewAt: number;
}

const REVIVED_PER_DAY = 10;

/**
 * The old model reset `repetitions` on a lapse, which hid an answered card from review. This model
 * never does, so such a card always comes from the old one. Letters and vowels stayed in review
 * anyway. Overdue words return ten per day, so that an update does not bury the learner.
 */
export function planHiddenCardRevival(
  cards: readonly HiddenCard[],
  nowMs: number
): { itemId: string; nextReviewAt: number }[] {
  const tomorrow = getLocalMidnight(nowMs, 1);
  let overdue = 0;
  return [...cards]
    .sort(
      (a, b) =>
        (a.priorityTier ?? 0) - (b.priorityTier ?? 0) ||
        a.nextReviewAt - b.nextReviewAt ||
        a.itemId.localeCompare(b.itemId)
    )
    .map(({ itemId, priorityTier, nextReviewAt }) => {
      if (priorityTier === null || nextReviewAt >= tomorrow) return { itemId, nextReviewAt };
      const day = Math.floor(overdue++ / REVIVED_PER_DAY);
      return { itemId, nextReviewAt: day ? getLocalMidnight(nowMs, day) : nextReviewAt };
    });
}

export function isHiddenCard(
  card: Pick<SrsCardRow, "itemType" | "repetitions" | "totalCorrect"> & { status: LegacySrsStatus }
): boolean {
  return (
    card.status !== "new" &&
    card.itemType !== "sentence" &&
    card.repetitions === 0 &&
    card.totalCorrect > 0
  );
}
