import type { WordRow } from "../../../db/schema";
import {
  buildOptionsForWord,
  isSentenceLessonStep,
  LessonStep,
} from "../../../engine/lessonSession";
import type { ReviewRating } from "../../../engine/srs";
import { recordDialogueAttempt, recordExerciseAttempt } from "../../../engine/tracker";

export interface PersistLessonStepParams {
  step: LessonStep;
  isCorrect: boolean;
  responseTimeMs: number;
  explicitRating?: ReviewRating;
  d1OutcomesBySentence: Record<string, boolean>;
}

/**
 * Persists a single lesson step attempt (word, Block D1 dialogue listen, or Block D2
 * sentence build with composite D1+D2 SRS update) and returns earned XP.
 */
export async function persistLessonStepAttempt({
  step,
  isCorrect,
  responseTimeMs,
  explicitRating,
  d1OutcomesBySentence,
}: PersistLessonStepParams): Promise<number> {
  if (!isSentenceLessonStep(step)) {
    try {
      const result = await recordExerciseAttempt({
        itemId: step.word.id,
        skillPillar: step.skillPillar,
        isCorrect,
        responseTimeMs,
        explicitRating,
        isRetry: step.isRetry,
      });
      return result.xpEarned;
    } catch {
      return 0;
    }
  }

  if (step.type === "dialogue_listen") {
    d1OutcomesBySentence[step.sentence.id] = isCorrect;
    try {
      return await recordDialogueAttempt(isCorrect, {
        sentenceId: step.sentence.id,
        responseTimeMs,
        skillPillar: "listening",
        skipSrsCardUpdate: Boolean(step.deferredSrsUpdate),
        xpReward: step.deferredSrsUpdate ? 0 : undefined,
      });
    } catch {
      return 0;
    }
  }

  // Block D2 (sentence_build): log grammar_roots and apply composite D1+D2 SRS card update once.
  let d1Passed = true;
  if (step.pairedWithDialogueListen) {
    const recordedD1 = d1OutcomesBySentence[step.sentence.id];
    if (recordedD1 === undefined) {
      console.warn(
        `Missing paired D1 outcome for sentence ${step.sentence.id}; defaulting d1Passed to false.`
      );
      d1Passed = false;
    } else {
      d1Passed = recordedD1;
    }
  }
  try {
    return await recordDialogueAttempt(isCorrect, {
      sentenceId: step.sentence.id,
      responseTimeMs,
      skillPillar: "grammar_roots",
      srsCardIsCorrect: d1Passed && isCorrect,
    });
  } catch {
    return 0;
  }
}

/**
 * Builds an immediate end-of-round retry step for a missed word step so fast taps on
 * the final question can never skip remediation.
 */
export function buildRetryLessonStep(
  step: LessonStep,
  distractorPool: readonly WordRow[] | null
): LessonStep | null {
  if (isSentenceLessonStep(step)) {
    return null;
  }
  const isOptionStep = step.options.length > 0;
  const optMode = step.type === "nl_to_surayt" ? "surayt" : "nl";
  return {
    ...step,
    stepKey: `${step.stepKey}_retry_${Date.now()}`,
    isRetry: true,
    options:
      isOptionStep && distractorPool
        ? buildOptionsForWord(step.word, [...distractorPool], optMode, step.type === "audio_only")
        : [],
  };
}
