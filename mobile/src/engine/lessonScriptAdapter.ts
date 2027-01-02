import type { WordRow } from "../db/schema";
import { hasPlayableAudio } from "./audioSequenceModel";
import {
  buildOptionsForWord,
  isSentenceLessonStep,
  type LessonStep,
  type WordLessonStep,
} from "./lessonRoundBuilder";
import { FULL_SERTO_ACCESS, type SertoAccess } from "./scriptReadiness";
import { splitSertoGraphemes } from "./suraytLinguistics";

export interface ScriptAdapterContext {
  access: SertoAccess;
  distractorPool: readonly WordRow[];
  silentMode: boolean;
}

/** Changes the question together with its skill, so an answer never counts for another skill. */
function toTypingStep(step: WordLessonStep): WordLessonStep {
  return {
    ...step,
    stepKey: `${step.stepKey}_typed`,
    type: "nl_to_surayt_type",
    skillPillar: "grammar_roots",
    options: [],
    writingStage: undefined,
    useUnvocalizedSerto: undefined,
  };
}

function toListeningStep(step: WordLessonStep, pool: WordRow[]): WordLessonStep {
  return {
    ...step,
    stepKey: `${step.stepKey}_heard`,
    type: "audio_only",
    skillPillar: "listening",
    options: buildOptionsForWord(step.word, pool, "nl", true),
    writingStage: undefined,
    useUnvocalizedSerto: undefined,
  };
}

/**
 * Typing becomes building. A word of another length cannot be built: it turns between reading and
 * listening, so its reviews do not ask the same thing forever.
 */
function toSertoStep(step: WordLessonStep, pool: WordRow[], canListen: boolean): WordLessonStep {
  const { length } = splitSertoGraphemes(step.word.suraytSerto);
  if (length >= 2 && length <= 9) {
    return { ...step, stepKey: `${step.stepKey}_built`, type: "serto_tile_build" };
  }
  if (canListen && (step.repetitions ?? 0) % 2 === 1) return toListeningStep(step, pool);
  return {
    ...step,
    stepKey: `${step.stepKey}_read`,
    type: "serto_only_to_nl",
    skillPillar: "serto_reading",
    options: buildOptionsForWord(step.word, pool, "nl", false),
  };
}

function adaptWordStep(step: WordLessonStep, context: ScriptAdapterContext): WordLessonStep {
  const { access, silentMode } = context;
  const pool = step.optionPool ?? [...context.distractorPool];
  const hasAudio = hasPlayableAudio(step.word);

  if (access.isOpen(step.word.suraytSerto)) {
    // A review can plan a listening question for a word that has no audio.
    const asked = step.type === "audio_only" && !hasAudio ? toTypingStep(step) : step;
    const isTyping = asked.type === "nl_to_surayt_type";
    return isTyping && access.goal === "read_write"
      ? toSertoStep(asked, pool, hasAudio && !silentMode)
      : asked;
  }

  switch (step.type) {
    case "serto_only_to_nl":
      return {
        ...(hasAudio && !silentMode ? toListeningStep(step, pool) : toTypingStep(step)),
        latinOnly: true,
      };
    case "audio_only":
      return { ...(hasAudio ? step : toTypingStep(step)), latinOnly: true };
    case "serto_tile_build":
    case "word_write":
      return { ...toTypingStep(step), latinOnly: true };
    default:
      return { ...step, latinOnly: true, useUnvocalizedSerto: undefined };
  }
}

/** A speaking step goes only when its word keeps another step, so no word or round gets empty. */
function dropSpeakingSteps(steps: readonly LessonStep[]): LessonStep[] {
  const practisedIds = new Set(
    steps.flatMap((step) =>
      isSentenceLessonStep(step) || step.type === "speak_shadow" ? [] : [step.word.id]
    )
  );
  return steps.filter((step) => step.type !== "speak_shadow" || !practisedIds.has(step.word.id));
}

/**
 * Fits finished steps to what the learner can read on a path with the script beside the
 * conversations (ADR-028). On the path that teaches the script first, nothing changes.
 */
export function adaptStepsToScript<T extends LessonStep>(
  steps: T[],
  context: ScriptAdapterContext
): T[] {
  const { access } = context;
  if (access === FULL_SERTO_ACCESS) return steps;
  const kept = access.goal === "read_write" ? dropSpeakingSteps(steps) : steps;
  return kept.map((step) => {
    if (!isSentenceLessonStep(step)) return adaptWordStep(step, context);
    return access.isOpen(step.sentence.suraytSerto) ? step : { ...step, latinOnly: true };
  }) as T[];
}
