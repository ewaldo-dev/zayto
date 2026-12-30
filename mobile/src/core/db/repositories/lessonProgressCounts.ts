import type { LessonRow } from "../../../db/schema";
import { isActivePathLesson } from "../../../engine/learningPathMeta";
import type { MasteryStatus } from "../../../engine/srsMastery";
import type { LessonWordProgressRow } from "./lessonWordQueries";
import { isWordLearnedForCurriculum } from "./wordQualification";

export interface LessonWordCounts {
  total: number;
  learned: number;
  /** Learned words that an earlier path lesson already teaches. */
  knownFromEarlier: number;
  mastered: number;
}

export const EMPTY_LESSON_WORD_COUNTS: LessonWordCounts = {
  total: 0,
  learned: 0,
  knownFromEarlier: 0,
  mastered: 0,
};

export function countLessonWords(
  rows: readonly LessonWordProgressRow[],
  lessons: readonly LessonRow[],
  masteryByWord: ReadonlyMap<string, MasteryStatus>
): Map<string, LessonWordCounts> {
  const orderByLesson = new Map(lessons.map((lesson) => [lesson.id, lesson.orderIndex]));
  const pathLessonIds = new Set(lessons.filter(isActivePathLesson).map((lesson) => lesson.id));

  const firstOrderByWord = new Map<string, number>();
  for (const { lessonId, wordId } of rows) {
    if (!lessonId || !pathLessonIds.has(lessonId)) continue;
    const order = orderByLesson.get(lessonId)!;
    firstOrderByWord.set(wordId, Math.min(order, firstOrderByWord.get(wordId) ?? order));
  }

  const countsByLesson = new Map<string, LessonWordCounts>();
  for (const { lessonId, wordId, repetitions, meaningQualified } of rows) {
    const order = lessonId ? orderByLesson.get(lessonId) : undefined;
    if (!lessonId || order === undefined) continue;
    const counts = countsByLesson.get(lessonId) ?? { ...EMPTY_LESSON_WORD_COUNTS };
    countsByLesson.set(lessonId, counts);
    counts.total += 1;
    if (!isWordLearnedForCurriculum(repetitions, meaningQualified)) continue;
    counts.learned += 1;
    if ((firstOrderByWord.get(wordId) ?? order) < order) counts.knownFromEarlier += 1;
    if (masteryByWord.get(wordId) === "mastered") counts.mastered += 1;
  }
  return countsByLesson;
}
