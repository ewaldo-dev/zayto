import type { Href } from "expo-router";
import {
  analyticsRepository,
  examRepository,
  lessonRepository,
  progressBackupRepository,
  studyContentRepository,
} from "../../../core/db/repositories";
import { resolveLearningProgress } from "../../../engine/learningProgress";
import { useAppStore } from "../../../store/useAppStore";
import { resolveScriptPhaseSummary } from "../../alphabet/engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../../alphabet/engine/scriptExamEngine";
import { isBusyRoute, resolveReminderDestination } from "../model/reminderDestinationModel";

/**
 * Picks the screen for a tapped reminder from the progress at that moment, or `null` to stay
 * put: during setup, "Welkom terug", or a session that is already open.
 */
export function readReminderDestination(segments: readonly string[]): Href | null {
  if (isBusyRoute(segments)) return null;
  const onboarding = studyContentRepository.getOnboardingPreferences();
  if (
    !onboarding.legalAcceptedAt ||
    !onboarding.completed ||
    progressBackupRepository.isWelcomeBackPending()
  ) {
    return null;
  }
  const nowMs = Date.now();
  const examResults = examRepository.getAllResults();
  const scriptPhase = resolveScriptPhaseSummary(
    studyContentRepository.getScriptLessonProgress(),
    studyContentRepository.isScriptPhaseSkipped(),
    examResults[SCRIPT_PHASE_EXAM_KEY] ?? null
  );
  const scriptDue = scriptPhase.isSkipped
    ? 0
    : analyticsRepository.getDueScriptReviewCount(nowMs, true);
  const { primaryAction } = resolveLearningProgress(
    lessonRepository.getAllWithProgress(),
    examResults,
    examRepository.getActiveSessionSummaries(),
    nowMs,
    scriptPhase
  );
  return resolveReminderDestination(
    analyticsRepository.getVocabularyBreakdown(nowMs).dueNowCount + scriptDue,
    useAppStore.getState().reviewSilentMode,
    primaryAction
  );
}
