import { AlphabetLetterItem, AlphabetVowelItem } from "../../../core/db/repositories";
import {
  AlphabetQuizQuestion,
  buildJoiningToLetterQuestion,
  buildLatinToSertoQuestion,
  buildSertoToLatinQuestion,
  buildVowelToSoundQuestion,
} from "./alphabetQuiz";
import type { ScriptLessonStep } from "./scriptCurriculum";

/**
 * Converts upcoming unanswered audio_to_serto quiz steps into visual serto_to_latin
 * steps when a learner enables silent mode mid-lesson (preserving prior steps).
 */
export function convertAudioStepsForSilentMode<T extends ScriptLessonStep>(
  steps: readonly T[],
  fromIndex: number,
  allLetters: readonly AlphabetLetterItem[],
  rng: () => number = Math.random
): T[] {
  const letterById = new Map(allLetters.map((l) => [l.id, l]));
  const result: T[] = [];

  for (let idx = 0; idx < steps.length; idx++) {
    const step = steps[idx];
    if (idx < fromIndex || step.kind !== "quiz" || step.question.type !== "audio_to_serto") {
      result.push(step);
      continue;
    }

    const target = letterById.get(step.question.correctOptionId);
    if (!target) continue;

    const maxDistractors = Math.max(1, Math.min(3, step.question.options.length - 1));
    const replacement = buildSertoToLatinQuestion(target, allLetters, rng, idx, maxDistractors);
    if (!replacement) continue;

    result.push({
      ...step,
      question: replacement,
    });
  }

  return result;
}

/**
 * Converts upcoming unanswered write steps into equivalent visual quiz steps when a learner
 * taps "Kan nu niet schrijven", keeping lesson step count and accuracy denominator intact.
 */
export function convertWriteStepsForSkipMode<T extends ScriptLessonStep>(
  steps: readonly T[],
  fromIndex: number,
  allLetters: readonly AlphabetLetterItem[],
  allVowels: readonly AlphabetVowelItem[],
  rng: () => number = Math.random
): T[] {
  const letterById = new Map(allLetters.map((l) => [l.id, l]));
  const vowelById = new Map(allVowels.map((v) => [v.id, v]));
  const suraytVowels = allVowels.filter(
    (v) => v.system === "surayt" && Boolean(v.symbolSerto && v.latinValue)
  );
  const vowelPool = suraytVowels.length >= 4 ? suraytVowels : allVowels;
  const result: T[] = [];

  for (let idx = 0; idx < steps.length; idx += 1) {
    const step = steps[idx];
    if (idx < fromIndex || step.kind !== "write") {
      result.push(step);
      continue;
    }

    let replacement: AlphabetQuizQuestion | null = null;
    if (step.prompt.itemType === "vowel") {
      const vowel = vowelById.get(step.prompt.itemId);
      if (vowel) {
        replacement = buildVowelToSoundQuestion(vowel, vowelPool, rng, idx);
      }
    } else {
      const letter = letterById.get(step.prompt.itemId);
      if (letter) {
        replacement =
          step.prompt.contextualForm !== "isolated"
            ? (buildJoiningToLetterQuestion(letter, allLetters, rng, idx) ??
              buildLatinToSertoQuestion(letter, allLetters, rng, idx))
            : buildLatinToSertoQuestion(letter, allLetters, rng, idx);
      }
    }

    if (replacement) {
      const { prompt: _removedPrompt, ...rest } = step;
      void _removedPrompt;
      result.push({ ...rest, kind: "quiz", question: replacement } as unknown as T);
    } else {
      result.push(step);
    }
  }

  return result;
}
