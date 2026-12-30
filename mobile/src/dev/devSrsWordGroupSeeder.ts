import { addLocalDays } from "../core/utils/localDate";
import { intervalForRetention } from "../engine/fsrs5";
import { getSrsItemPolicy, MAX_INTERVAL_DAYS } from "../engine/srsItemPolicy";
import { DevSrsWordGroup } from "./devProfileTypes";
import {
  moveLastAnswer,
  rankLearnedWordCards,
  WordReviewSeedingInput,
} from "./devReviewCandidates";

const RESPONSE_MS = 1900;

export interface ApplySrsWordGroupsInput extends WordReviewSeedingInput {
  groups: readonly DevSrsWordGroup[];
}

/**
 * Gives each group its own learned words with the requested memory state. Interval and due date
 * follow from the stability, as after a real planned review. Throws when the seeded chapters hold
 * too few words, because a smaller group would silently test something else.
 */
export function applySrsWordGroups(input: ApplySrsWordGroupsInput): void {
  const { groups, logRows, nowMs } = input;
  let available = rankLearnedWordCards(input);
  const { retention } = getSrsItemPolicy("word");

  for (const { count, priorityTier, stability, answeredDaysAgo, pillars } of groups) {
    const selected = available
      .filter(({ meta }) => priorityTier === undefined || meta.priorityTier === priorityTier)
      .slice(0, count);
    if (selected.length < count) {
      throw new Error(
        `[DevSeed] A word group needs ${count} learned words (tier ${priorityTier ?? "any"}), ` +
          `but only ${selected.length} are left.`
      );
    }
    available = available.filter((candidate) => !selected.includes(candidate));

    const answeredAtMs = addLocalDays(nowMs, -answeredDaysAgo);
    const intervalDays = intervalForRetention(stability, retention, MAX_INTERVAL_DAYS);
    for (const { card } of selected) {
      moveLastAnswer(card, logRows, answeredAtMs);
      Object.assign(card, {
        status: "review",
        stability,
        intervalDays,
        nextReviewAt: addLocalDays(answeredAtMs, intervalDays),
      });
      // Every learned word already has its "vocabulary" log.
      for (const skillPillar of pillars.filter((pillar) => pillar !== "vocabulary")) {
        logRows.push({
          itemId: card.itemId,
          skillPillar,
          rating: 3,
          isCorrect: 1,
          responseTimeMs: RESPONSE_MS,
          reviewedAt: answeredAtMs,
        });
      }
    }
  }
}
