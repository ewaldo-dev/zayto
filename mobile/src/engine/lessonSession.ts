/**
 * Stable import path for lesson session types and step builders.
 *
 * Implementation modules:
 * - `lessonRoundBuilder`: step types, option/distractor pools, word batching, and
 *   Block D dialogue round resolution.
 * - `lessonStepSequencer`: step sequencing for lesson rounds, catch-up speaking decks,
 *   chapter writing decks, and SRS review modality rotation.
 */
export {
  buildOptionsForWord,
  convertWordWriteStepToFallback,
  isDialogueLessonStep,
  isSentenceLessonStep,
  isWordWritable,
} from "./lessonRoundBuilder";
export type {
  DialogueLessonStep,
  LessonDialogueContext,
  LessonOption,
  LessonSpeakingOptions,
  LessonStep,
  LessonStepType,
  SentenceBuildLessonStep,
  SentenceLessonStep,
  WordLessonStep,
  WordLessonStepType,
} from "./lessonRoundBuilder";
export {
  buildLessonSteps,
  buildReviewStepForCard,
  buildWordSpeakingCatchUpSteps,
  buildWordWritingSteps,
} from "./lessonStepSequencer";
