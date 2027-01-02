import {
  examRepository,
  learningStartRepository,
  lessonRepository,
  type ExamResultRow,
  type LessonWithProgress,
  studyContentRepository,
} from "../core/db/repositories";
import type { LearningGoal } from "../core/preferences/userPreferencesModel";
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
    phaseExamResult,
    // Only that path teaches the script in separate rounds.
    getLearningPath().scriptTrack === "beside"
      ? studyContentRepository.getScriptRoundProgress()
      : undefined
  );
}

/** What the learner can read now. Read it once per session, so a round never changes halfway. */
export function readSertoAccess(): SertoAccess {
  if (getLearningPath().scriptTrack === "first") return FULL_SERTO_ACCESS;
  return getSertoAccess(useAppStore.getState().learningGoal, readScriptPhaseSummary());
}

/** The same for a screen that already holds the script progress, without reading it again. */
export function getSertoAccess(
  goal: LearningGoal,
  scriptPhase: Pick<ScriptPhaseSummary, "lessons" | "isPhaseFullyPassed">
): SertoAccess {
  return getLearningPath().scriptTrack === "first"
    ? FULL_SERTO_ACCESS
    : resolveSertoAccess(goal, scriptPhase);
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
      useAppStore.getState().learningGoal,
      getLearningPath().previousPath ? learningStartRepository.getStartPhaseId() : null,
      getLearningPath().scriptTrack === "beside"
        ? studyContentRepository.getLastCourseRound()
        : null
    ),
    scriptPhase,
  };
}
