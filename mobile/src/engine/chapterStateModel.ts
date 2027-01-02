export type ChapterState =
  "upcoming" | "in_progress" | "ready_for_exam" | "needs_remediation" | "passed";

/** `study_milestones` key prefix of a skipped chapter the learner started after all. */
export const CHAPTER_RESUMED_MILESTONE_PREFIX = "chapter_resumed_";

/** `study_milestones` key prefix of a chapter with a finished round (path beside the script). */
export const CHAPTER_PRACTISED_MILESTONE_PREFIX = "chapter_practised_";

/** Words and letters take turns beside the script, so the app remembers what came last. */
export type CourseRound = "words" | "letters";

export interface ChapterStateInput {
  totalWords: number;
  learnedWords: number;
  examPassed: boolean;
  needsRemediation: boolean;
  hasAttemptedExam: boolean;
  existingState?: ChapterState;
}

export function deriveChapterState(input: ChapterStateInput): ChapterState {
  // Guard legacy rows that report both passed and needsRemediation
  if (input.examPassed || input.existingState === "passed") {
    return "passed";
  }
  if (
    input.totalWords > 0 &&
    (input.learnedWords >= input.totalWords || input.needsRemediation || input.hasAttemptedExam)
  ) {
    return input.needsRemediation ? "needs_remediation" : "ready_for_exam";
  }
  if (input.learnedWords > 0) {
    return "in_progress";
  }
  return "upcoming";
}
