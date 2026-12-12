import { SentenceRow, WordRow } from "../../../db/schema";
import { DueReviewCard } from "../../../core/db/repositories";
import {
  buildLessonSteps,
  buildOptionsForWord,
  buildReviewStepForCard,
  buildWordSpeakingCatchUpSteps,
  buildWordWritingSteps,
  isWordWritable,
  LessonSpeakingOptions,
  LessonStep,
  LessonStepType,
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

  get totalSteps(): number {
    return this.steps.length;
  }

  getProgressPercent(currentIndex: number, isAnswered: boolean): number {
    if (this.steps.length === 0) return 0;
    return Math.round(((currentIndex + (isAnswered ? 1 : 0)) / this.steps.length) * 100);
  }
}

function buildQuizOnlySteps(
  targetWords: WordRow[],
  distractorPool: WordRow[],
  maxWritingSteps = 0
): LessonStep[] {
  let placedWriting = 0;
  return targetWords.map((word, idx) => {
    const graphemes = splitSertoGraphemes(word.suraytSerto);
    const cycle: LessonStepType[] = [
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
        writingStage: type === "word_write" ? "faded" : undefined,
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

export class LessonQuizSession extends BaseQuizSession<LessonStep> {
  constructor(
    batchWords: WordRow[],
    distractorPool: WordRow[],
    dialogueSentences: SentenceRow[],
    speakingOptions?: LessonSpeakingOptions,
    writingMuted = false
  ) {
    super(
      buildLessonSteps(batchWords, distractorPool, dialogueSentences, speakingOptions, writingMuted)
    );
  }
}

export class SpeakingCatchUpQuizSession extends BaseQuizSession<LessonStep> {
  constructor(targetWords: WordRow[], distractorPool: WordRow[]) {
    super(buildWordSpeakingCatchUpSteps(targetWords, distractorPool));
  }
}

export class WordWritingQuizSession extends BaseQuizSession<LessonStep> {
  constructor(chapterWords: readonly WordRow[], maxCount = 5) {
    super(buildWordWritingSteps(chapterWords, maxCount));
  }
}

export class RefreshQuizSession extends BaseQuizSession<LessonStep> {
  constructor(words: WordRow[], distractorPool: WordRow[], writingMuted = false) {
    super(buildQuizOnlySteps(words, distractorPool, writingMuted ? 0 : 2));
  }
}

export class RemediationQuizSession extends BaseQuizSession<LessonStep> {
  constructor(missedWords: WordRow[], distractorPool: WordRow[]) {
    super(buildQuizOnlySteps(missedWords.slice(0, 5), distractorPool, 0));
  }
}

export class ReviewQuizSession extends BaseQuizSession<LessonStep> {
  constructor(
    dueCards: DueReviewCard[],
    distractorPool: WordRow[],
    silentMode = false,
    writingMuted = false
  ) {
    let writingCount = 0;
    const steps = dueCards.map((card, idx) => {
      const allowWriting = !writingMuted && writingCount < MAX_WRITING_PER_REVIEW_ROUND;
      const step = buildReviewStepForCard(card, distractorPool, idx + 1, silentMode, allowWriting);
      if (step.type === "word_write") {
        writingCount += 1;
      }
      return step;
    });
    super(steps);
  }
}
