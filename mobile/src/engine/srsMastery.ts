import type { LegacySrsStatus, SrsCardRow, SrsStatus } from "../db/schema";
import { retrievability } from "./fsrs5";
import { getElapsedDays } from "./srs";
import {
  MASTERY_MIN_RETRIEVABILITY,
  MASTERY_STABILITY_DAYS,
  type SrsItemPolicy,
} from "./srsItemPolicy";

export type MasteryStatus = SrsStatus | "almost_mastered" | "mastered";

/**
 * Mastery depends on today's recall chance, so it is derived on read and never stored. An item
 * with a strong memory that still misses a skill pillar is `almost_mastered`.
 */
export function deriveMasteryStatus(
  card: Pick<SrsCardRow, "stability" | "lastReviewedAt" | "intervalDays"> & {
    status: LegacySrsStatus;
  },
  validPillarCount: number,
  policy: SrsItemPolicy,
  nowMs: number
): MasteryStatus {
  if (card.status === "new") return "new";
  const hasStrongMemory =
    card.stability >= MASTERY_STABILITY_DAYS &&
    retrievability(getElapsedDays(card, nowMs), card.stability) >= MASTERY_MIN_RETRIEVABILITY;
  if (hasStrongMemory) {
    return validPillarCount >= policy.requiredPillars ? "mastered" : "almost_mastered";
  }
  return card.status === "learning" ? "learning" : "review";
}

export interface LearnedWordCounts {
  learningCount: number;
  reviewCount: number;
  almostMasteredCount: number;
  masteredCount: number;
}

export function countLearnedWords(counts: LearnedWordCounts): number {
  return (
    counts.learningCount + counts.reviewCount + counts.almostMasteredCount + counts.masteredCount
  );
}
