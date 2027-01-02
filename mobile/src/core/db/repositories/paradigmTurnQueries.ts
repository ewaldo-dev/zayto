import { eq, sql } from "drizzle-orm";
import {
  paradigmFormProgress,
  type SkillPillar,
  srsCards,
  srsItemPillars,
  srsReviewLogs,
} from "../../../db/schema";
import { getElapsedDays } from "../../../engine/srs";
import { isSameLocalDay } from "../../utils/localDate";
import { buildDefaultCard } from "./srsCardQueries";
import type {
  ComputeNextCard,
  TrackerCardContext,
  TrackerCardDecision,
  TrackerParadigmTurnInput,
  TrackerTx,
} from "./TrackerRepository";

/**
 * Writes one paradigm turn inside the caller's transaction: the single `conjugation` card, the
 * review logs, the pillars, and the per-form stats.
 *
 * Every passed pillar gets its own log, because restoring a backup rebuilds the pillars from the
 * logs. Only the first log can be `scheduled` and carries the planning values.
 */
export function writeParadigmTurn(
  tx: TrackerTx,
  input: TrackerParadigmTurnInput,
  computeNext: ComputeNextCard
): TrackerCardDecision {
  const existing = tx.select().from(srsCards).where(eq(srsCards.itemId, input.paradigmId)).get();
  const currentCard = existing ?? buildDefaultCard(input.paradigmId, "conjugation");
  const { lastReviewedAt } = currentCard;
  const isAnsweredToday = lastReviewedAt !== null && isSameLocalDay(lastReviewedAt, input.nowMs);
  const attemptType: TrackerCardContext["attemptType"] = isAnsweredToday
    ? "extra_practice"
    : "scheduled";

  const decision = computeNext({ card: currentCard, itemType: "conjugation", attemptType });
  const cardValues = {
    itemType: "conjugation" as const,
    meaningQualified: decision.meaningQualified,
    ...decision.nextState,
  };
  tx.insert(srsCards)
    .values({ itemId: input.paradigmId, ...cardValues })
    .onConflictDoUpdate({ target: srsCards.itemId, set: cardValues })
    .run();

  const pillars = resolveTurnPillars(input);
  const logValues = {
    itemId: input.paradigmId,
    itemType: "conjugation" as const,
    rating: input.rating,
    isCorrect: input.isCardCorrect ? 1 : 0,
    responseTimeMs: input.responseTimeMs,
    reviewedAt: input.nowMs,
  };
  tx.insert(srsReviewLogs)
    .values({
      ...logValues,
      attemptType,
      skillPillar: pillars[0],
      elapsedDays: lastReviewedAt === null ? null : getElapsedDays(currentCard, input.nowMs),
      stabilityBefore: currentCard.stability,
      stabilityAfter: decision.nextState.stability,
      difficultyBefore: currentCard.difficulty,
      difficultyAfter: decision.nextState.difficulty,
      intervalDaysBefore: currentCard.intervalDays,
      intervalDaysAfter: decision.nextState.intervalDays,
    })
    .run();
  for (const skillPillar of pillars.slice(1)) {
    tx.insert(srsReviewLogs)
      .values({ ...logValues, attemptType: "extra_practice", skillPillar })
      .run();
  }

  if (input.isCardCorrect) {
    savePillars(tx, input, pillars);
  } else if (attemptType === "scheduled") {
    // Only a planned lapse clears pillars; a mistake in extra practice never does.
    tx.delete(srsItemPillars).where(eq(srsItemPillars.itemId, input.paradigmId)).run();
  }
  updateFormProgress(tx, input);
  return decision;
}

/**
 * The pillars to log, production first as the harder skill. A passed card proves at least
 * recognition. A failed card has one log, so one turn never holds a right and a wrong log.
 */
function resolveTurnPillars({
  isCardCorrect,
  passedPillars,
}: TrackerParadigmTurnInput): SkillPillar[] {
  if (!isCardCorrect || passedPillars.length === 0) return ["vocabulary"];
  return [...passedPillars].sort(
    (a, b) => Number(b === "grammar_roots") - Number(a === "grammar_roots")
  );
}

function savePillars(
  tx: TrackerTx,
  { paradigmId, nowMs }: TrackerParadigmTurnInput,
  pillars: readonly SkillPillar[]
): void {
  for (const skillPillar of pillars) {
    tx.insert(srsItemPillars)
      .values({ itemId: paradigmId, skillPillar, passedAt: nowMs })
      .onConflictDoUpdate({
        target: [srsItemPillars.itemId, srsItemPillars.skillPillar],
        set: { passedAt: nowMs },
      })
      .run();
  }
}

function updateFormProgress(tx: TrackerTx, input: TrackerParadigmTurnInput): void {
  for (const { person, isCorrect } of input.formOutcomes) {
    const correct = isCorrect ? 1 : 0;
    tx.insert(paradigmFormProgress)
      .values({
        paradigmId: input.paradigmId,
        person,
        attempts: 1,
        correctCount: correct,
        lastIsCorrect: correct,
        lastPracticedAt: input.nowMs,
      })
      .onConflictDoUpdate({
        target: [paradigmFormProgress.paradigmId, paradigmFormProgress.person],
        set: {
          attempts: sql`${paradigmFormProgress.attempts} + 1`,
          correctCount: sql`${paradigmFormProgress.correctCount} + ${correct}`,
          lastIsCorrect: correct,
          lastPracticedAt: input.nowMs,
        },
      })
      .run();
  }
}
