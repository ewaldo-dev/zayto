import { like } from "drizzle-orm";
import { type LessonRow, studyMilestones } from "../../../db/schema";
import {
  CHAPTER_PRACTISED_MILESTONE_PREFIX,
  CHAPTER_RESUMED_MILESTONE_PREFIX,
} from "../../../engine/chapterStateModel";
import { isActivePathLesson, isChapterLeftBehind } from "../../../engine/learningPathMeta";
import type { MasteryStatus } from "../../../engine/srsMastery";
import type { SuraytDrizzleDb } from "./BaseRepository";
import type { LessonWordProgressRow } from "./lessonWordQueries";
import { isWordLearnedForCurriculum } from "./wordQualification";

export interface LessonWordCounts {
  total: number;
  learned: number;
  /** Learned words that an earlier path lesson taught, so not one that was only skipped. */
  knownFromEarlier: number;
  mastered: number;
}

export const EMPTY_LESSON_WORD_COUNTS: LessonWordCounts = {
  total: 0,
  learned: 0,
  knownFromEarlier: 0,
  mastered: 0,
};

function queryLessonIdsWithMilestone(db: SuraytDrizzleDb, prefix: string): Set<string> {
  const rows = db
    .select({ key: studyMilestones.key })
    .from(studyMilestones)
    .where(like(studyMilestones.key, `${prefix}%`))
    .all();
  return new Set(rows.map((row) => row.key.slice(prefix.length)));
}

export function queryResumedLessonIds(db: SuraytDrizzleDb): Set<string> {
  return queryLessonIdsWithMilestone(db, CHAPTER_RESUMED_MILESTONE_PREFIX);
}

export function queryPractisedLessonIds(db: SuraytDrizzleDb): Set<string> {
  return queryLessonIdsWithMilestone(db, CHAPTER_PRACTISED_MILESTONE_PREFIX);
}

/** Lessons of a phase left behind that the learner did not test or start again since. */
export function findSkippedLessonIds(
  lessons: readonly LessonRow[],
  examByKey: ReadonlyMap<string, { passed: number }>,
  resumedLessonIds: ReadonlySet<string>,
  startPhaseId: number | null
): Set<string> {
  const isExamPassed = (examKey: string) => Boolean(examByKey.get(examKey)?.passed);
  const skipped = lessons.filter(
    ({ id, orderIndex }) =>
      isChapterLeftBehind(orderIndex, isExamPassed, startPhaseId) &&
      !isExamPassed(`chapter_${id}`) &&
      !resumedLessonIds.has(id)
  );
  return new Set(skipped.map((lesson) => lesson.id));
}

/** Path lessons whose words the learner can have learned there. */
function findTeachingLessonIds(
  rows: readonly LessonWordProgressRow[],
  lessons: readonly LessonRow[],
  skippedLessonIds: ReadonlySet<string>,
  checkedWordIds: ReadonlySet<string>
): Set<string | null> {
  const teaching = new Set<string | null>(
    lessons.filter((l) => isActivePathLesson(l) && !skippedLessonIds.has(l.id)).map((l) => l.id)
  );
  const taughtWordIds = new Set(
    rows.filter((row) => teaching.has(row.lessonId)).map((row) => row.wordId)
  );
  // A learned word that only a skipped lesson has proves that it was started before the exam,
  // unless an ordinary lesson asked it as a check of skipped words.
  for (const { lessonId, wordId, repetitions, meaningQualified } of rows) {
    if (!lessonId || !skippedLessonIds.has(lessonId) || taughtWordIds.has(wordId)) continue;
    if (checkedWordIds.has(wordId)) continue;
    if (isWordLearnedForCurriculum(repetitions, meaningQualified)) teaching.add(lessonId);
  }
  return teaching;
}

export function countLessonWords(
  rows: readonly LessonWordProgressRow[],
  lessons: readonly LessonRow[],
  masteryByWord: ReadonlyMap<string, MasteryStatus>,
  skippedLessonIds: ReadonlySet<string>,
  checkedWordIds: ReadonlySet<string> = new Set()
): Map<string, LessonWordCounts> {
  const orderByLesson = new Map(lessons.map((lesson) => [lesson.id, lesson.orderIndex]));
  const teachingLessonIds = findTeachingLessonIds(rows, lessons, skippedLessonIds, checkedWordIds);

  const firstOrderByWord = new Map<string, number>();
  for (const { lessonId, wordId } of rows) {
    if (!lessonId || !teachingLessonIds.has(lessonId)) continue;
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
