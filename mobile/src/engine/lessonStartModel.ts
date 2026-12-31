import type { LessonWithProgress } from "../core/db/repositories";

export type LessonStartInput = Pick<
  LessonWithProgress,
  "totalWords" | "learnedWords" | "knownFromEarlier" | "hasAttemptedExam" | "chapterState"
>;

export interface LessonStart {
  isStarted: boolean;
  /** Set when the lesson is not started, but earlier lessons already taught some of its words. */
  headStartNl: string | undefined;
}

/** Words shared with earlier lessons count as learned here, but do not start this lesson. */
export function hasStartedLesson(lesson: LessonStartInput): boolean {
  const isBeyondInProgress =
    lesson.chapterState !== "upcoming" && lesson.chapterState !== "in_progress";
  return (
    lesson.learnedWords > lesson.knownFromEarlier || lesson.hasAttemptedExam || isBeyondInProgress
  );
}

export function describeLessonStart(lesson: LessonStartInput): LessonStart {
  const { learnedWords, totalWords } = lesson;
  const isStarted = hasStartedLesson(lesson);
  const hasHeadStart = !isStarted && learnedWords > 0;
  return {
    isStarted,
    headStartNl: hasHeadStart
      ? `Je kent al ${learnedWords} van de ${totalWords} woorden`
      : undefined,
  };
}

/** Only a new lesson without any known word shows the size of its first round. */
export function showsFirstRound(lesson: LessonStartInput): boolean {
  return !hasStartedLesson(lesson) && lesson.learnedWords === 0;
}

export function formatFirstRoundNl(newWords: number): string {
  return `Eerste ronde: ${newWords} ${newWords === 1 ? "nieuw woord" : "nieuwe woorden"}`;
}
