import { and, asc, eq, gte, lte } from "drizzle-orm";
import { DEFAULT_EXAM_LEVEL } from "../core/config/examLevelOptions";
import type { SuraytDrizzleDb } from "../core/db/repositories/BaseRepository";
import { ExamRepository } from "../core/db/repositories/ExamRepository";
import { lessons, lessonWords, words } from "../db/schema";
import {
  CHAPTER_EXAM_QUESTION_COUNT,
  CHAPTER_EXAM_TIME_LIMIT_SEC,
  PHASE_EXAM_QUESTION_COUNT,
  PHASE_EXAM_TIME_LIMIT_SEC,
} from "../engine/examEngine";
import { LEARNING_PHASES, phaseExamKey } from "../engine/learningPathMeta";
import {
  buildQuestionForWord,
  CHAPTER_EXAM_MODALITIES,
  PHASE_EXAM_MODALITIES,
} from "../features/exam/engine/examQuestionBuilder";
import type { DevUnfinishedExamConfig } from "./devProfileTypes";

/** Short enough ago that the exam can still be resumed right after seeding. */
const STARTED_AGO_MS = 30_000;

function examShape({ chapter, phase }: DevUnfinishedExamConfig) {
  if (phase !== undefined) {
    const meta = LEARNING_PHASES.find((p) => p.id === phase);
    if (!meta) throw new Error(`[DevSeed] Unknown learning phase ${phase}.`);
    return {
      examType: "phase" as const,
      minOrder: meta.minOrder,
      maxOrder: meta.maxOrder,
      questionCount: PHASE_EXAM_QUESTION_COUNT,
      modalities: PHASE_EXAM_MODALITIES,
      timeLimitSec: PHASE_EXAM_TIME_LIMIT_SEC,
    };
  }
  return {
    examType: "chapter" as const,
    minOrder: chapter,
    maxOrder: chapter,
    questionCount: CHAPTER_EXAM_QUESTION_COUNT,
    modalities: CHAPTER_EXAM_MODALITIES,
    timeLimitSec: CHAPTER_EXAM_TIME_LIMIT_SEC,
  };
}

/** Stores an exam that the learner left halfway, as an app update may find it. */
export function applyUnfinishedExamSeeding(
  db: SuraytDrizzleDb,
  config: DevUnfinishedExamConfig,
  nowMs: number
): void {
  const shape = examShape(config);
  const rows = db
    .select({ lessonId: lessons.id, word: words })
    .from(lessons)
    .innerJoin(lessonWords, eq(lessonWords.lessonId, lessons.id))
    .innerJoin(words, eq(words.id, lessonWords.wordId))
    .where(and(gte(lessons.orderIndex, shape.minOrder), lte(lessons.orderIndex, shape.maxOrder)))
    .orderBy(asc(lessons.orderIndex), asc(lessonWords.orderIndex), asc(words.id))
    .all();
  // A word can recur across the chapters of a phase.
  const pool = Array.from(new Map(rows.map((row) => [row.word.id, row.word])).values());
  if (pool.length < shape.questionCount) {
    throw new Error("[DevSeed] Too few words for an unfinished exam.");
  }

  const usedOptionWordIds = new Set<string>();
  const questions = pool
    .slice(0, shape.questionCount)
    .map((word, idx) =>
      buildQuestionForWord(
        word,
        shape.modalities[idx % shape.modalities.length],
        pool,
        usedOptionWordIds,
        idx + 1
      )
    );
  const answers = questions.slice(0, config.answeredCount).map((question, idx) => ({
    questionId: question.id,
    wordId: question.word.id,
    pillar: question.pillar,
    isCorrect: idx % 3 !== 0,
    responseTimeMs: 2600,
  }));

  new ExamRepository(db).saveActiveSession({
    examKey:
      config.phase !== undefined ? phaseExamKey(config.phase) : `chapter_${rows[0].lessonId}`,
    examType: shape.examType,
    questionsJson: JSON.stringify(questions),
    answersJson: JSON.stringify(answers),
    currentIndex: answers.length,
    leaveWarnings: 0,
    startedAt: nowMs - STARTED_AGO_MS,
    timeLimitSec: shape.timeLimitSec,
    status: "in_progress",
    examLevel: DEFAULT_EXAM_LEVEL,
  });
}
