import {
  lessonRepository,
  skippedCheckRepository,
  SkippedWordCandidate,
  wordRepository,
} from "../../../core/db/repositories";
import type { WordRow } from "../../../db/schema";
import { findLearningPhaseForOrder } from "../../../engine/learningPathMeta";
import {
  buildOptionsForWord,
  isSentenceLessonStep,
  LessonStep,
  WordLessonStep,
} from "../../../engine/lessonSession";
import { selectSkippedCheckWords } from "../../../engine/skippedCheckModel";
import { toLocalIsoDate } from "../../../core/utils/localDate";

const OPTION_COUNT = 4;
/** Question types that only the mixed block at the end of a round uses. */
const MIXED_BLOCK_TYPES = new Set([
  "audio_only",
  "serto_only_to_nl",
  "word_write",
  "serto_tile_build",
  "nl_to_surayt_type",
]);

/** Distractors come from the word's own chapter, so known words cannot be crossed out. */
export function buildSkippedCheckStep(
  candidate: SkippedWordCandidate,
  chapterWords: readonly WordRow[],
  phaseWords: readonly WordRow[] | (() => readonly WordRow[])
): WordLessonStep {
  const { word, lessonId } = candidate;
  let optionPool = [...chapterWords];
  let options = buildOptionsForWord(word, optionPool, "nl", false);
  if (options.length < OPTION_COUNT) {
    const fallback = typeof phaseWords === "function" ? phaseWords() : phaseWords;
    optionPool = [...optionPool, ...fallback];
    options = buildOptionsForWord(word, optionPool, "nl", false);
  }
  return {
    stepKey: `check_${word.id}`,
    type: "surayt_to_nl",
    word,
    options,
    optionPool,
    skillPillar: "vocabulary",
    repetitions: 0,
    check: { lessonId },
  };
}

/**
 * Puts the checks into the mixed block at the end of the round, one question apart where it can,
 * and never as the last step: a round ends on its own words.
 */
export function insertSkippedCheckSteps(
  steps: readonly LessonStep[],
  checks: readonly WordLessonStep[]
): LessonStep[] {
  const result = [...steps];
  const mixedBlockStart = Math.max(
    0,
    steps.findIndex((step) => MIXED_BLOCK_TYPES.has(step.type))
  );
  checks.forEach((check, idx) => {
    const spread = mixedBlockStart + idx * 2 + 1;
    const beforeLast = Math.max(0, result.length - 1);
    result.splice(Math.min(spread, beforeLast), 0, check);
  });
  return result;
}

export function buildCheckExplanationStep(step: WordLessonStep): WordLessonStep {
  return {
    stepKey: `${step.stepKey}_explanation`,
    type: "intro",
    word: step.word,
    options: [],
    skillPillar: "vocabulary",
    repetitions: 0,
    isExplanation: true,
    latinOnly: step.latinOnly,
  };
}

/** The steps after an answer that queued `retry`; a wrong check is explained first. */
export function addRetrySteps(
  steps: readonly LessonStep[],
  currentIdx: number,
  step: LessonStep,
  retry: LessonStep
): LessonStep[] {
  const result = [...steps, retry];
  if (!isSentenceLessonStep(step) && step.check && !step.isRetry) {
    result.splice(currentIdx + 1, 0, buildCheckExplanationStep(step));
  }
  return result;
}

/** Only the round's own questions count for its score and its mistakes. */
export function isScoredStep(step: LessonStep): boolean {
  return !step.isRetry && (isSentenceLessonStep(step) || !step.check);
}

export function isExplanationStep(step: LessonStep): boolean {
  return !isSentenceLessonStep(step) && Boolean(step.isExplanation);
}

/** The checks of one lesson round. A failed read must not cost the lesson. */
export function loadSkippedCheckSteps(
  lessonId: string,
  batchWordIds: readonly string[],
  nowMs = Date.now()
): WordLessonStep[] {
  try {
    const candidates = skippedCheckRepository.getCandidates(lessonId, batchWordIds);
    if (!candidates.length) return [];
    const picked = selectSkippedCheckWords(
      candidates,
      skippedCheckRepository.readState(),
      toLocalIsoDate(new Date(nowMs))
    );
    const batch = new Set(batchWordIds);
    return picked.map((candidate) => {
      const chapterWords = wordRepository.getForLesson(candidate.lessonId);
      const getPhaseWords = () => {
        const phase = findLearningPhaseForOrder(candidate.lessonOrder);
        if (!phase) return [];
        return lessonRepository
          .getByPhaseRange(phase.minOrder, phase.maxOrder)
          .filter((l) => l.id !== candidate.lessonId && l.id !== lessonId)
          .flatMap((l) => wordRepository.getForLesson(l.id))
          .filter((w) => !batch.has(w.id));
      };
      return buildSkippedCheckStep(candidate, chapterWords, getPhaseWords);
    });
  } catch (err) {
    console.warn("Failed to pick skipped words to check:", err);
    return [];
  }
}
