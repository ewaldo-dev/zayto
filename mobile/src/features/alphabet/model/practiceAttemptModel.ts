import type { AlphabetLetterItem, AlphabetVowelItem } from "../../../core/db/repositories";
import type { SkillPillar } from "../../../db/schema";
import { resolveScriptItemKind } from "../../../engine/scriptItemKind";
import type { RecordExerciseParams } from "../../../engine/tracker";
import type { AlphabetQuizQuestion } from "../engine/alphabetQuiz";

/**
 * Maps an alphabet practice question to a real SRS attempt payload. Synthetic syllable
 * IDs are rejected so only actual letter and vowel cards are ever logged.
 */
export function buildAlphabetPracticeAttempt(
  question: AlphabetQuizQuestion,
  isCorrect: boolean,
  responseTimeMs: number,
  letters: readonly AlphabetLetterItem[],
  vowels: readonly AlphabetVowelItem[]
): RecordExerciseParams | null {
  const itemId = question.correctOptionId;
  if (!itemId || itemId.startsWith("syl_")) return null;

  const isVowel = question.type === "vowel_to_sound" || vowels.some((vowel) => vowel.id === itemId);
  const itemType = isVowel ? "vowel" : "letter";
  const skillPillar: SkillPillar =
    question.type === "audio_to_serto"
      ? "listening"
      : question.type === "joining_to_letter"
        ? "grammar_roots"
        : "serto_reading";

  return {
    itemId,
    itemType,
    scriptItemKind: resolveScriptItemKind(itemId, itemType, letters, vowels),
    skillPillar,
    isCorrect,
    responseTimeMs: Math.max(400, responseTimeMs),
    isRetry: false,
  };
}
