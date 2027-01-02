import type { ScriptDisplayMode } from "../../../core/preferences/userPreferencesModel";
import type { LessonStep } from "../../../engine/lessonSession";
import { cleanLatinDisplay, getTypingDisplay } from "../../../engine/suraytLinguistics";

/** Short verdict with an optional explanation, for a correct answer that needs a remark. */
export interface AnswerNote {
  verdictNl: string;
  detailNl?: string;
}

/**
 * The one thing shown under the verdict. `latin` is always filled, because screen readers
 * read it instead of Serto; `mode` decides what is visible.
 */
export interface AnswerDetail {
  latin: string;
  serto?: string;
  mode: ScriptDisplayMode;
}

function latinOnly(latin: string): AnswerDetail | null {
  const text = latin.trim();
  return text ? { latin: text, mode: "latin_only" } : null;
}

/**
 * Returns the part of the correct answer that is not on screen yet after a wrong answer, or
 * null when the prompt and the green option already show everything. Never the translation.
 */
export function resolveQuizFeedbackSolution(
  step: LessonStep,
  preference: ScriptDisplayMode
): AnswerDetail | null {
  const visibleMode = step.latinOnly ? "latin_only" : preference;
  switch (step.type) {
    case "serto_only_to_nl":
      return latinOnly(cleanLatinDisplay(step.word.suraytLat));
    case "nl_to_surayt_type":
      return latinOnly(getTypingDisplay(step.word.suraytLat));
    case "serto_tile_build":
    case "audio_only":
      return {
        serto: step.word.suraytSerto,
        latin: cleanLatinDisplay(step.word.suraytLat),
        mode: step.type === "audio_only" ? visibleMode : "serto_only",
      };
    case "dialogue_listen":
    case "sentence_build":
      return {
        serto: step.sentence.suraytSerto,
        latin: cleanLatinDisplay(step.sentence.suraytLat),
        mode: visibleMode,
      };
    default:
      return null;
  }
}

/** Review options leave out the letter name, so only a prompt that names the letter needs none. */
export function resolveScriptReviewSolution(step: {
  questionType: string;
  correctNameLat: string;
}): AnswerDetail | null {
  return step.questionType === "latin_to_serto" ? null : latinOnly(step.correctNameLat);
}
