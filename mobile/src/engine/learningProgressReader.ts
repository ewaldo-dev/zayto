import {
  examRepository,
  lessonRepository,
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

/** Reads the live learning progress including the Part 1 gate, so every caller sees one lock. */
export function readLearningProgress(
  lessons: LessonWithProgress[] = lessonRepository.getAllWithProgress(),
  nowMs = Date.now()
): LearningProgressSnapshot {
  const examResults = examRepository.getAllResults();
  const scriptPhase = readScriptPhaseSummary(examResults[SCRIPT_PHASE_EXAM_KEY] ?? null);
  return resolveLearningProgress(
    lessons,
    examResults,
    examRepository.getActiveSessionSummaries(),
    nowMs,
    scriptPhase
  );
}
