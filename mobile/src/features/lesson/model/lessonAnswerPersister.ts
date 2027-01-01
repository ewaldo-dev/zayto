import { missedWordsRepository, skippedCheckRepository } from "../../../core/db/repositories";
import type { WordRow } from "../../../db/schema";
import {
  buildOptionsForWord,
  isSentenceLessonStep,
  LessonStep,
} from "../../../engine/lessonSession";
import { recordDialogueAttempt, recordExerciseAttempt } from "../../../engine/tracker";

export interface PersistLessonStepParams {
  step: LessonStep;
  isCorrect: boolean;
  responseTimeMs: number;
  wasAssisted?: boolean;
  d1OutcomesBySentence: Record<string, boolean>;
}

/**
 * Persists a single lesson step attempt (word, Block D1 dialogue listen, or Block D2
 * sentence build with composite D1+D2 SRS update) and returns earned XP. A failed save rejects,
 * so `useQuizStepState` can log it.
 */
export async function persistLessonStepAttempt({
  step,
  isCorrect,
  responseTimeMs,
  wasAssisted,
  d1OutcomesBySentence,
}: PersistLessonStepParams): Promise<number> {
  if (!isSentenceLessonStep(step)) {
    // A first correct check only waits for its second proof: no card, log, or XP (ADR-025).
    if (step.check && !step.isRetry) {
      const answer = { wordId: step.word.id, lessonId: step.check.lessonId, isCorrect };
      if (!skippedCheckRepository.recordAnswer(answer)) return 0;
    }
    const result = await recordExerciseAttempt({
      itemId: step.word.id,
      skillPillar: step.skillPillar,
      isCorrect,
      responseTimeMs,
      wasAssisted,
      isRetry: step.isRetry,
    });
    // A word the learner never had is a discovery, not a mistake to practise again (ZAY-105).
    if (step.check && step.isRetry && isCorrect) {
      missedWordsRepository.markRecovered(step.word.id);
    }
    return result.xpEarned;
  }

  if (step.type === "dialogue_listen") {
    d1OutcomesBySentence[step.sentence.id] = isCorrect;
    return recordDialogueAttempt(isCorrect, {
      sentenceId: step.sentence.id,
      responseTimeMs,
      skillPillar: "listening",
      skipSentencePractice: Boolean(step.defersSentencePractice),
      xpReward: step.defersSentencePractice ? 0 : undefined,
    });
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
  return recordDialogueAttempt(isCorrect, {
    sentenceId: step.sentence.id,
    responseTimeMs,
    skillPillar: "grammar_roots",
    dialogueIsCorrect: d1Passed && isCorrect,
  });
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
  const pool = step.optionPool ?? distractorPool;
  const isOptionStep = step.options.length > 0;
  const optMode = step.type === "nl_to_surayt" ? "surayt" : "nl";
  return {
    ...step,
    stepKey: `${step.stepKey}_retry_${Date.now()}`,
    isRetry: true,
    options:
      isOptionStep && pool
        ? buildOptionsForWord(step.word, [...pool], optMode, step.type === "audio_only")
        : [],
  };
}
