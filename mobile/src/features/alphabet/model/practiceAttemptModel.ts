import type { AlphabetVowelItem } from "../../../core/db/repositories";
import type { SkillPillar } from "../../../db/schema";
import type { RecordExerciseParams } from "../../../engine/tracker";
import type { AlphabetQuizQuestion } from "../engine/alphabetQuiz";
import { isSyllableId } from "../engine/scriptExamEngine";

/**
 * Maps an alphabet practice question to a real SRS attempt payload. Synthetic syllable
 * IDs are rejected so only actual letter and vowel cards are ever logged.
 */
export function buildAlphabetPracticeAttempt(
  question: AlphabetQuizQuestion,
  isCorrect: boolean,
  responseTimeMs: number,
  vowels: readonly AlphabetVowelItem[]
): RecordExerciseParams | null {
  const itemId = question.correctOptionId;
  if (!itemId || isSyllableId(itemId)) return null;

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
    skillPillar,
    isCorrect,
    responseTimeMs: Math.max(400, responseTimeMs),
    isRetry: false,
  };
}
