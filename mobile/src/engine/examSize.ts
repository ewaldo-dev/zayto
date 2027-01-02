import type { ExamPillarCounts } from "../features/exam/engine/mixedExamPlan";
import { getLearningPath } from "./learningPathMeta";

export const CHAPTER_EXAM_QUESTION_COUNT = 12;
export const CHAPTER_EXAM_TIME_LIMIT_SEC = 240;
export const PHASE_EXAM_QUESTION_COUNT = 20;
export const PHASE_EXAM_TIME_LIMIT_SEC = 420;

/** Exams on a path with the script beside the words, where reading Serto is a real part. */
export const MIXED_CHAPTER_COUNTS: ExamPillarCounts = {
  total: CHAPTER_EXAM_QUESTION_COUNT,
  reading: 5,
  listening: 3,
};
export const MIXED_PHASE_COUNTS: ExamPillarCounts = { total: 24, reading: 8, listening: 8 };
const MIXED_PHASE_TIME_LIMIT_SEC = 480;

export interface ExamSize {
  questionCount: number;
  timeLimitSec: number;
}

/** The size of a phase exam on the path of this learner. */
export function getPhaseExamSize(): ExamSize {
  return getLearningPath().scriptTrack === "beside"
    ? { questionCount: MIXED_PHASE_COUNTS.total, timeLimitSec: MIXED_PHASE_TIME_LIMIT_SEC }
    : { questionCount: PHASE_EXAM_QUESTION_COUNT, timeLimitSec: PHASE_EXAM_TIME_LIMIT_SEC };
}
