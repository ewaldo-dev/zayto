import { SentenceRow, WordRow } from "../../../db/schema";
import { DueReviewCard } from "../../../core/db/repositories";
import {
  buildLessonSteps,
  buildOptionsForWord,
  buildReviewStepForCard,
  buildWordSpeakingCatchUpSteps,
  buildWordWritingSteps,
  isWordWritable,
  LessonDialogueContext,
  LessonSpeakingOptions,
  LessonStep,
  WordLessonStep,
  WordLessonStepType,
} from "../../../engine/lessonSession";
import { splitSertoGraphemes } from "../../../engine/suraytLinguistics";

const MAX_WRITING_PER_REVIEW_ROUND = 3;

/**
 * Abstract OOP base class for all practice sessions (Lesson, Refresh, Remediation, Review, Writing).
 */
export abstract class BaseQuizSession<TStep = LessonStep> {
  protected steps: TStep[];

  constructor(steps: TStep[]) {
    this.steps = steps;
  }

  getSteps(): TStep[] {
    return this.steps;
  }
}

function buildQuizOnlySteps(
  targetWords: WordRow[],
  distractorPool: WordRow[],
  maxWritingSteps = 0
): WordLessonStep[] {
  let placedWriting = 0;
  return targetWords.map((word, idx) => {
    const graphemes = splitSertoGraphemes(word.suraytSerto);
    const cycle: WordLessonStepType[] = [
      word.audioUrl ? "audio_only" : "serto_only_to_nl",
      "serto_only_to_nl",
      graphemes.length >= 2 && graphemes.length <= 9 ? "serto_tile_build" : "nl_to_surayt_type",
      "nl_to_surayt_type",
    ];
    let type = cycle[idx % cycle.length];
    if (
      placedWriting < maxWritingSteps &&
      (type === "serto_tile_build" || type === "nl_to_surayt_type") &&
      isWordWritable(word)
    ) {
      type = "word_write";
      placedWriting += 1;
    }

    if (type === "serto_tile_build" || type === "nl_to_surayt_type" || type === "word_write") {
      return {
        stepKey: `quiz_${idx}_${type}_${word.id}`,
        type,
        word,
        options: [],
        skillPillar: "grammar_roots",
        repetitions: 1,
        writingStage: type === "word_write" ? "copy" : undefined,
      };
    }
    const isAudio = type === "audio_only";
    return {
      stepKey: `quiz_${idx}_${type}_${word.id}`,
      type,
      word,
      options: buildOptionsForWord(word, distractorPool, "nl", isAudio),
      skillPillar: isAudio ? "listening" : "serto_reading",
      repetitions: 1,
    };
  });
}

function buildFirstEncounterSteps(word: WordRow, distractorPool: WordRow[]): WordLessonStep[] {
  const shared = { word, skillPillar: "vocabulary" as const, repetitions: 0 };
  return [
    { ...shared, stepKey: `quiz_intro_${word.id}`, type: "intro", options: [] },
    {
      ...shared,
      stepKey: `quiz_surayt_to_nl_${word.id}`,
      type: "surayt_to_nl",
      options: buildOptionsForWord(word, distractorPool, "nl", false),
    },
  ];
}

export class LessonQuizSession extends BaseQuizSession<LessonStep> {
  constructor(
    batchWords: WordRow[],
    distractorPool: WordRow[],
    dialogueSentences: SentenceRow[],
    speakingOptions?: LessonSpeakingOptions,
    writingMuted = false,
    dialogueContext?: LessonDialogueContext,
    refresherWordIds: readonly string[] = []
  ) {
    super(
      buildLessonSteps(
        batchWords,
        distractorPool,
        dialogueSentences,
        speakingOptions,
        writingMuted,
        dialogueContext,
        refresherWordIds
      )
    );
  }
}

export class SpeakingCatchUpQuizSession extends BaseQuizSession<WordLessonStep> {
  constructor(targetWords: WordRow[], distractorPool: WordRow[]) {
    super(buildWordSpeakingCatchUpSteps(targetWords, distractorPool));
  }
}

export class WordWritingQuizSession extends BaseQuizSession<WordLessonStep> {
  constructor(chapterWords: readonly WordRow[], maxCount = 5) {
    super(buildWordWritingSteps(chapterWords, maxCount));
  }
}

export class RefreshQuizSession extends BaseQuizSession<WordLessonStep> {
  constructor(words: WordRow[], distractorPool: WordRow[], writingMuted = false) {
    super(buildQuizOnlySteps(words, distractorPool, writingMuted ? 0 : 2));
  }
}

export class RemediationQuizSession extends BaseQuizSession<WordLessonStep> {
  /** Words in `unansweredWordIds` are explained first and then asked by recognition. */
  constructor(
    missedWords: WordRow[],
    distractorPool: WordRow[],
    unansweredWordIds: ReadonlySet<string>
  ) {
    super(
      buildQuizOnlySteps(missedWords.slice(0, 5), distractorPool, 0).flatMap((step) =>
        unansweredWordIds.has(step.word.id)
          ? buildFirstEncounterSteps(step.word, distractorPool)
          : [step]
      )
    );
  }
}

export class ReviewQuizSession extends BaseQuizSession<WordLessonStep> {
  constructor(
    dueCards: DueReviewCard[],
    distractorPool: WordRow[],
    silentMode = false,
    writingMuted = false,
    isSertoOpen: (serto: string) => boolean = () => true
  ) {
    let writingCount = 0;
    const steps = dueCards.map((card, idx) => {
      const allowWriting = !writingMuted && writingCount < MAX_WRITING_PER_REVIEW_ROUND;
      const step = buildReviewStepForCard(
        card,
        distractorPool,
        idx + 1,
        silentMode,
        allowWriting,
        isSertoOpen(card.word.suraytSerto)
      );
      if (step.type === "word_write") {
        writingCount += 1;
      }
      return step;
    });
    super(steps);
  }
}
