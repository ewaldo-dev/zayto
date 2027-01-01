import { asc, eq } from "drizzle-orm";
import { DEFAULT_EXAM_LEVEL } from "../core/config/examLevelOptions";
import type { SuraytDrizzleDb } from "../core/db/repositories/BaseRepository";
import { ExamRepository } from "../core/db/repositories/ExamRepository";
import { lessons, lessonWords, words } from "../db/schema";
import { CHAPTER_EXAM_QUESTION_COUNT, CHAPTER_EXAM_TIME_LIMIT_SEC } from "../engine/examEngine";
import {
  buildQuestionForWord,
  CHAPTER_EXAM_MODALITIES,
} from "../features/exam/engine/examQuestionBuilder";
import type { DevUnfinishedExamConfig } from "./devProfileTypes";

/** Short enough ago that the exam can still be resumed right after seeding. */
const STARTED_AGO_MS = 30_000;

/** Stores a chapter exam that the learner left halfway, as an app update may find it. */
export function applyUnfinishedExamSeeding(
  db: SuraytDrizzleDb,
  { chapter, answeredCount }: DevUnfinishedExamConfig,
  nowMs: number
): void {
  const rows = db
    .select({ lessonId: lessons.id, word: words })
    .from(lessons)
    .innerJoin(lessonWords, eq(lessonWords.lessonId, lessons.id))
    .innerJoin(words, eq(words.id, lessonWords.wordId))
    .where(eq(lessons.orderIndex, chapter))
    .orderBy(asc(lessonWords.orderIndex), asc(words.id))
    .all();
  if (rows.length < CHAPTER_EXAM_QUESTION_COUNT) {
    throw new Error(`[DevSeed] Chapter ${chapter} has too few words for an unfinished exam.`);
  }

  const pool = rows.map((row) => row.word);
  const usedOptionWordIds = new Set<string>();
  const questions = pool
    .slice(0, CHAPTER_EXAM_QUESTION_COUNT)
    .map((word, idx) =>
      buildQuestionForWord(
        word,
        CHAPTER_EXAM_MODALITIES[idx % CHAPTER_EXAM_MODALITIES.length],
        pool,
        usedOptionWordIds,
        idx + 1
      )
    );
  const answers = questions.slice(0, answeredCount).map((question, idx) => ({
    questionId: question.id,
    wordId: question.word.id,
    pillar: question.pillar,
    isCorrect: idx % 3 !== 0,
    responseTimeMs: 2600,
  }));

  new ExamRepository(db).saveActiveSession({
    examKey: `chapter_${rows[0].lessonId}`,
    examType: "chapter",
    questionsJson: JSON.stringify(questions),
    answersJson: JSON.stringify(answers),
    currentIndex: answers.length,
    leaveWarnings: 0,
    startedAt: nowMs - STARTED_AGO_MS,
    timeLimitSec: CHAPTER_EXAM_TIME_LIMIT_SEC,
    status: "in_progress",
    examLevel: DEFAULT_EXAM_LEVEL,
  });
}
