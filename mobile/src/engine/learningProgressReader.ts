import {
  examRepository,
  lessonRepository,
  type ExamResultRow,
  type LessonWithProgress,
  studyContentRepository,
} from "../core/db/repositories";
import {
  resolveScriptPhaseSummary,
  type ScriptPhaseSummary,
} from "../features/alphabet/engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../features/alphabet/engine/scriptExamEngine";
import { type LearningProgressSnapshot, resolveLearningProgress } from "./learningProgress";

export function readScriptPhaseSummary(
  phaseExamResult = examRepository.getResult(SCRIPT_PHASE_EXAM_KEY)
): ScriptPhaseSummary {
  return resolveScriptPhaseSummary(
    studyContentRepository.getScriptLessonProgress(),
    studyContentRepository.isScriptPhaseSkipped(),
    phaseExamResult
  );
}

/** Live progress always knows Part 1, unlike a snapshot that is resolved from loose input. */
export type LiveLearningProgress = LearningProgressSnapshot & { scriptPhase: ScriptPhaseSummary };

/** Reads the live learning progress including the Part 1 gate, so every caller sees one lock. */
export function readLearningProgress(
  lessons: LessonWithProgress[] = lessonRepository.getAllWithProgress(),
  nowMs = Date.now(),
  examResults: Record<string, ExamResultRow> = examRepository.getAllResults()
): LiveLearningProgress {
  const scriptPhase = readScriptPhaseSummary(examResults[SCRIPT_PHASE_EXAM_KEY] ?? null);
  const activeSessions = examRepository.getActiveSessionSummaries();
  return {
    ...resolveLearningProgress(lessons, examResults, activeSessions, nowMs, scriptPhase),
    scriptPhase,
  };
}
