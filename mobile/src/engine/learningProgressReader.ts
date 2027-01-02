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
import { useAppStore } from "../store/useAppStore";
import { type LearningProgressSnapshot, resolveLearningProgress } from "./learningProgress";
import { getLearningPath } from "./learningPathMeta";
import { FULL_SERTO_ACCESS, resolveSertoAccess, type SertoAccess } from "./scriptReadiness";

export function readScriptPhaseSummary(
  phaseExamResult = examRepository.getResult(SCRIPT_PHASE_EXAM_KEY)
): ScriptPhaseSummary {
  return resolveScriptPhaseSummary(
    studyContentRepository.getScriptLessonProgress(),
    studyContentRepository.isScriptPhaseSkipped(),
    phaseExamResult
  );
}

/** What the learner can read now. Read it once per session, so a round never changes halfway. */
export function readSertoAccess(): SertoAccess {
  if (getLearningPath().scriptTrack === "first") return FULL_SERTO_ACCESS;
  return resolveSertoAccess(useAppStore.getState().learningGoal, readScriptPhaseSummary());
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
    ...resolveLearningProgress(
      lessons,
      examResults,
      activeSessions,
      nowMs,
      scriptPhase,
      useAppStore.getState().learningGoal
    ),
    scriptPhase,
  };
}
