import type { LearningNextAction } from "../../../engine/learningProgress";
import { formatMissedWordsNl } from "../../review/model/reviewDueModel";

/** What the learner could practise now, limited to one round of each kind. */
export interface PracticeSupply {
  missedWordIds: readonly string[];
  reviewCount: number;
  /** Expected number of forgotten cards in the next planned round. */
  reviewLoad: number;
}

export type PracticeSuggestion =
  { kind: "missed"; wordIds: readonly string[] } | { kind: "review"; cardCount: number };

export interface PracticeSuggestionCopy {
  titleNl: string;
  detailNl: string;
  accessibilityLabelNl: string;
}

const CARDS_PER_MINUTE = 4;

/** Keeps the row from repeating or competing with the main card above it. */
function resolveAllowedKinds(action: LearningNextAction | null): PracticeSuggestion["kind"][] {
  if (!action) return ["missed", "review"];
  if ("needsRemediation" in action && action.needsRemediation) return ["review"];
  switch (action.kind) {
    case "resume_exam":
      return [];
    case "completed":
      return ["missed"];
    case "script_lesson":
    case "script_phase_exam":
    case "remediate_exam":
      return ["review"];
    default:
      return ["missed", "review"];
  }
}

/** The one practice round that needs the most work: a missed word counts as fully forgotten. */
export function resolvePracticeSuggestion(
  action: LearningNextAction | null,
  { missedWordIds, reviewCount, reviewLoad }: PracticeSupply
): PracticeSuggestion | null {
  const allowed = resolveAllowedKinds(action);
  const canMissed = allowed.includes("missed") && missedWordIds.length > 0;
  const canReview = allowed.includes("review") && reviewCount > 0;
  if (canMissed && (!canReview || missedWordIds.length >= reviewLoad)) {
    return { kind: "missed", wordIds: missedWordIds };
  }
  return canReview ? { kind: "review", cardCount: reviewCount } : null;
}

export function describePracticeSuggestion(suggestion: PracticeSuggestion): PracticeSuggestionCopy {
  const isMissed = suggestion.kind === "missed";
  const count = isMissed ? suggestion.wordIds.length : suggestion.cardCount;
  const titleNl = isMissed
    ? `Oefen ${formatMissedWordsNl(count)}`
    : `Herhaal ${count} ${count === 1 ? "kaart" : "kaarten"}`;
  const originNl = isMissed ? "Van vandaag" : "Staat klaar";
  const minutes = Math.max(1, Math.round(count / CARDS_PER_MINUTE));
  return {
    titleNl,
    detailNl: `${originNl}, ± ${minutes} min`,
    accessibilityLabelNl: `${titleNl}. ${originNl}, ongeveer ${minutes} ${
      minutes === 1 ? "minuut" : "minuten"
    }`,
  };
}
