import type { ScriptDisplayMode } from "../../../core/preferences/userPreferencesModel";
import type { WordQuizStepType } from "./quizPromptLabels";

export type QuizScriptContext = "follow_preference" | "force_serto";

export interface WordStimulusScriptInput {
  task: "surayt_to_nl" | "serto_only_to_nl";
  scriptContext: QuizScriptContext;
  preference: ScriptDisplayMode;
  examMode: boolean;
  repetitions: number;
  latinHintRevealed: boolean;
}

export interface WordStimulusScriptResolution {
  displayMode: ScriptDisplayMode;
  canRevealLatinHint: boolean;
}

const SERTO_PRODUCTION_STEPS: ReadonlySet<WordQuizStepType> = new Set([
  "serto_only_to_nl",
  "serto_tile_build",
  "word_write",
  "nl_to_surayt",
  "nl_to_surayt_type",
]);

/**
 * Resolves the visible script for a word stimulus. Exams and Serto production
 * tasks always stay in Serto; translation prompts may follow the learner preference.
 */
export function resolveWordStimulusScript({
  task,
  scriptContext,
  preference,
  examMode,
  repetitions,
  latinHintRevealed,
}: WordStimulusScriptInput): WordStimulusScriptResolution {
  const followsPreference =
    scriptContext === "follow_preference" && task === "surayt_to_nl" && !examMode;

  if (followsPreference && preference === "latin_only") {
    return { displayMode: "latin_only", canRevealLatinHint: false };
  }
  if (followsPreference && preference === "dual") {
    const showDual = repetitions <= 1 || latinHintRevealed;
    return {
      displayMode: showDual ? "dual" : "serto_only",
      canRevealLatinHint: repetitions === 2 && !latinHintRevealed,
    };
  }
  return { displayMode: "serto_only", canRevealLatinHint: false };
}

/**
 * Feedback may follow the preference only when the preceding task did not test
 * Serto reading or production.
 */
export function resolveQuizFeedbackContext(
  stepType: WordQuizStepType | string | undefined,
  forceSerto = false
): QuizScriptContext {
  if (forceSerto) return "force_serto";
  if (stepType && SERTO_PRODUCTION_STEPS.has(stepType as WordQuizStepType)) {
    return "force_serto";
  }
  return "follow_preference";
}

export function resolveQuizFeedbackScriptMode(
  context: QuizScriptContext,
  preference: ScriptDisplayMode
): ScriptDisplayMode {
  return context === "force_serto" ? "serto_only" : preference;
}
