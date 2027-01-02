import { isEarnedResult } from "../../../core/progress/earnedResult";
import type { SkillPillar } from "../../../db/schema";
import type { ReviewRating } from "../../../engine/srs";

export type ParadigmQuestionSkill = "recognition" | "production";

export interface ParadigmQuestionOutcome {
  skill: ParadigmQuestionSkill;
  firstTryCorrect: boolean;
  /** True when the learner opened the cheat sheet on this question. */
  wasAssisted?: boolean;
}

export interface ParadigmLessonOutcome {
  /** Visual celebration gate (ADR-026: >= 50% of first tries right). */
  isEarned: boolean;
  /** Decoupled FSRS rating for the single `conjugation` SRS card. */
  rating: Extract<ReviewRating, 1 | 2 | 3>;
  /** Skill pillars earned by this lesson (`vocabulary`, `grammar_roots`). */
  passedPillars: SkillPillar[];
}

export interface ParadigmSrsTurnOutcome {
  isCardCorrect: boolean;
  rating: Extract<ReviewRating, 1 | 2 | 3>;
  passedPillars: SkillPillar[];
  /** Pillars where all questions of that skill failed in this turn. */
  failedPillars: SkillPillar[];
}

const LESSON_HARD_MIN_ACCURACY = 0.7;
const LESSON_SMALL_HARD_MIN_ACCURACY = 0.65;
const LESSON_GOOD_MIN_ACCURACY = 0.85;

/**
 * Evaluates a completed paradigm lesson.
 * Keeps ADR-026 visual reward (`isEarned >= 50%`) separate from FSRS scheduling:
 * - `< 70%` (`< 65%` on <= 3-question small paradigms so 2/3 reaches Hard) -> `Again (1)`
 * - `70%-84%` (or `2/3` on small paradigms) -> `Hard (2)`
 * - `>= 85%` -> `Good (3)`, downgraded to `Hard (2)` only when >= 50% of production tasks were assisted.
 */
export function evaluateParadigmLessonOutcome(
  outcomes: readonly ParadigmQuestionOutcome[]
): ParadigmLessonOutcome {
  const total = outcomes.length;
  const correct = outcomes.filter((o) => o.firstTryCorrect).length;
  const isEarned = isEarnedResult(correct, total);

  if (total === 0) {
    return { isEarned: true, rating: 3, passedPillars: [] };
  }

  const accuracy = correct / total;
  const hardThreshold = total <= 3 ? LESSON_SMALL_HARD_MIN_ACCURACY : LESSON_HARD_MIN_ACCURACY;

  let rating: Extract<ReviewRating, 1 | 2 | 3>;
  if (accuracy < hardThreshold) {
    rating = 1;
  } else if (accuracy < LESSON_GOOD_MIN_ACCURACY) {
    rating = 2;
  } else {
    const productionTasks = outcomes.filter((o) => o.skill === "production");
    const assistedProduction = productionTasks.filter((o) => Boolean(o.wasAssisted)).length;
    const heavilyAssisted =
      productionTasks.length > 0 && assistedProduction * 2 >= productionTasks.length;
    rating = heavilyAssisted ? 2 : 3;
  }

  if (rating === 1) {
    return { isEarned, rating, passedPillars: [] };
  }

  const passedPillars: SkillPillar[] = [];
  if (outcomes.some((o) => o.skill === "recognition" && o.firstTryCorrect)) {
    passedPillars.push("vocabulary");
  }
  if (outcomes.some((o) => o.skill === "production" && o.firstTryCorrect)) {
    passedPillars.push("grammar_roots");
  }

  return { isEarned, rating, passedPillars };
}

/**
 * Evaluates a completed SRS turn for one `conjugation` card (2 questions for 2-form paradigms,
 * 3 questions for >= 3-form paradigms).
 */
export function evaluateParadigmSrsTurn(
  paradigmFormCount: number,
  outcomes: readonly ParadigmQuestionOutcome[]
): ParadigmSrsTurnOutcome {
  const total = outcomes.length;
  const correct = outcomes.filter((o) => o.firstTryCorrect).length;

  const recognitionOutcomes = outcomes.filter((o) => o.skill === "recognition");
  const productionOutcomes = outcomes.filter((o) => o.skill === "production");
  const recognitionPassed = recognitionOutcomes.some((o) => o.firstTryCorrect);
  const productionPassed = productionOutcomes.some((o) => o.firstTryCorrect);

  const failedPillars: SkillPillar[] = [];
  if (recognitionOutcomes.length > 0 && !recognitionPassed) {
    failedPillars.push("vocabulary");
  }
  if (productionOutcomes.length > 0 && !productionPassed) {
    failedPillars.push("grammar_roots");
  }

  // 2-form paradigms (e.g. 20 complete animal paradigms): 2 questions (1 recognition + 1 production).
  if (paradigmFormCount <= 2 || total <= 2) {
    if (correct === total && total > 0) {
      const passedPillars: SkillPillar[] = [];
      if (recognitionPassed) passedPillars.push("vocabulary");
      if (productionPassed) passedPillars.push("grammar_roots");
      return { isCardCorrect: true, rating: 3, passedPillars, failedPillars: [] };
    }
    if (correct === 1 && productionPassed) {
      return {
        isCardCorrect: true,
        rating: 2,
        passedPillars: ["grammar_roots"],
        failedPillars,
      };
    }
    return {
      isCardCorrect: false,
      rating: 1,
      passedPillars: [],
      failedPillars,
    };
  }

  // >= 3-form paradigms: 3 questions (mix of recognition + production).
  if (correct === total) {
    const passedPillars: SkillPillar[] = [];
    if (recognitionPassed) passedPillars.push("vocabulary");
    if (productionPassed) passedPillars.push("grammar_roots");
    return { isCardCorrect: true, rating: 3, passedPillars, failedPillars: [] };
  }

  if (correct >= 2) {
    const passedPillars: SkillPillar[] = [];
    if (recognitionPassed) passedPillars.push("vocabulary");
    if (productionPassed) passedPillars.push("grammar_roots");
    return {
      isCardCorrect: true,
      rating: 2,
      passedPillars,
      failedPillars,
    };
  }

  return {
    isCardCorrect: false,
    rating: 1,
    passedPillars: [],
    failedPillars,
  };
}
