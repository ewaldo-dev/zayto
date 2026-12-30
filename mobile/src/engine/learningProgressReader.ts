import {
  examRepository,
  lessonRepository,
  type LessonWithProgress,
  studyContentRepository,
} from "../core/db/repositories";
import { resolveScriptPhaseSummary } from "../features/alphabet/engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../features/alphabet/engine/scriptExamEngine";
import { type LearningProgressSnapshot, resolveLearningProgress } from "./learningProgress";

/** Reads the live learning progress including the Part 1 gate, so every caller sees one lock. */
export function readLearningProgress(
  lessons: LessonWithProgress[] = lessonRepository.getAllWithProgress(),
  nowMs = Date.now()
): LearningProgressSnapshot {
  const examResults = examRepository.getAllResults();
  const scriptPhase = resolveScriptPhaseSummary(
    studyContentRepository.getScriptLessonProgress(),
    studyContentRepository.isScriptPhaseSkipped(),
    examResults[SCRIPT_PHASE_EXAM_KEY] ?? null
  );
  return resolveLearningProgress(
    lessons,
    examResults,
    examRepository.getActiveSessionSummaries(),
    nowMs,
    scriptPhase
  );
}
