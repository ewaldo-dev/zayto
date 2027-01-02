import { shuffle } from "../../../core/utils/arrayUtils";
import type { WordRow } from "../../../db/schema";
import { hasPlayableAudio } from "../../../engine/audioSequenceModel";
import type { WordExamQuestionType } from "../../../engine/examEngine";
import type { SertoAccess } from "../../../engine/scriptReadiness";
import { splitSertoGraphemes } from "../../../engine/suraytLinguistics";

/**
 * Which script an attempt asks. Fixed at the start and stored on every question, so a resumed
 * exam never changes halfway. A question without it follows the rules of `standard`.
 */
export type ExamScriptMode = "standard" | "latin" | "serto_build";

/** The goal never opens Serto that was not learned yet, so the script exam goes first. */
export function resolveExamScriptMode(access: SertoAccess): ExamScriptMode | undefined {
  if (access.track === "first") return undefined;
  if (!access.isScriptExamPassed) return "latin";
  return access.goal === "read_write" ? "serto_build" : "standard";
}

export function canBuildSertoTiles(word: WordRow): boolean {
  const { length } = splitSertoGraphemes(word.suraytSerto);
  return length >= 2 && length <= 9;
}

/** The question this word gets when `desired` does not fit the mode or the word. */
export function fitQuestionType(
  word: WordRow,
  desired: WordExamQuestionType,
  mode: ExamScriptMode | undefined
): WordExamQuestionType {
  const isSilent = desired === "audio_only" && !hasPlayableAudio(word);
  if (mode === "latin") {
    return desired === "audio_only" && !isSilent ? "audio_only" : "nl_to_surayt_type";
  }
  if (mode === "serto_build") {
    const isProduction = desired === "nl_to_surayt_type" || desired === "serto_tile_build";
    if (isProduction) return canBuildSertoTiles(word) ? "serto_tile_build" : "serto_only_to_nl";
    return isSilent ? "serto_only_to_nl" : desired;
  }
  if (desired === "serto_tile_build" && !canBuildSertoTiles(word)) return "nl_to_surayt_type";
  return isSilent ? "serto_only_to_nl" : desired;
}

/** Half of a Latin exam is listening, given to words with audio first. The rest is typed. */
export function planLatinQuestionTypes(
  words: readonly WordRow[],
  sentenceQuestionCount = 0
): WordExamQuestionType[] {
  const half = Math.floor((words.length + sentenceQuestionCount) / 2);
  const heardIds = new Set(
    shuffle(words.filter((word) => hasPlayableAudio(word)))
      .slice(0, Math.max(0, half - sentenceQuestionCount))
      .map((word) => word.id)
  );
  return words.map((word) => (heardIds.has(word.id) ? "audio_only" : "nl_to_surayt_type"));
}
