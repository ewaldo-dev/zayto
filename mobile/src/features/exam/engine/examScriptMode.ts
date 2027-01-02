import type { WordRow } from "../../../db/schema";
import { hasPlayableAudio } from "../../../engine/audioSequenceModel";
import type { WordExamQuestionType } from "../../../engine/examEngine";
import { splitSertoGraphemes } from "../../../engine/suraytLinguistics";

/**
 * Which script an attempt asks. Fixed at the start and stored on every question, so a resumed
 * exam never changes halfway. Only on a path with the script beside the words.
 * - `latin`: the learner cannot read a word yet
 * - `mixed_few`: a few readable words, which count in the total but have no minimum
 * - `mixed`: reading Serto is a part of its own
 * - `serto_build`: the same, and every word is made in Serto
 */
export type ExamScriptMode = "latin" | "mixed_few" | "mixed" | "serto_build";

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
  if (mode === "serto_build") {
    const isProduction = desired === "nl_to_surayt_type" || desired === "serto_tile_build";
    if (isProduction) return canBuildSertoTiles(word) ? "serto_tile_build" : "serto_only_to_nl";
    return isSilent ? "serto_only_to_nl" : desired;
  }
  if (desired === "serto_tile_build" && !canBuildSertoTiles(word)) return "nl_to_surayt_type";
  if (isSilent) return mode ? "nl_to_surayt_type" : "serto_only_to_nl";
  return desired;
}
