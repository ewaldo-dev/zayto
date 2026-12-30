import type { LessonWithProgress } from "../core/db/repositories";

const FIRST_ROUND_WORDS = 4;

export type LessonStartInput = Pick<
  LessonWithProgress,
  "totalWords" | "learnedWords" | "knownFromEarlier" | "hasAttemptedExam" | "chapterState"
>;

export interface LessonStart {
  isStarted: boolean;
  /** Not started yet, but earlier lessons already taught some of its words. */
  hasHeadStart: boolean;
  lineNl: string;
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
  if (learnedWords > 0) {
    return {
      isStarted,
      hasHeadStart: !isStarted,
      lineNl: `Je kent al ${learnedWords} van de ${totalWords} woorden`,
    };
  }
  const firstRound = Math.min(FIRST_ROUND_WORDS, totalWords);
  const wordsNl = firstRound === 1 ? "nieuw woord" : "nieuwe woorden";
  return { isStarted, hasHeadStart: false, lineNl: `Eerste ronde: ${firstRound} ${wordsNl}` };
}
