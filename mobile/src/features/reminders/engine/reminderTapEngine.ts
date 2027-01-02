import type { Href } from "expo-router";
import {
  analyticsRepository,
  progressBackupRepository,
  studyContentRepository,
} from "../../../core/db/repositories";
import { readLearningProgress } from "../../../engine/learningProgressReader";
import { useAppStore } from "../../../store/useAppStore";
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
  const scriptDue = analyticsRepository.getDueScriptReviewCount(nowMs);
  const paradigmDue = analyticsRepository.getDueParadigmReviewCount(nowMs);
  const { primaryAction } = readLearningProgress(undefined, nowMs);
  return resolveReminderDestination(
    analyticsRepository.countDueWords(nowMs) + scriptDue + paradigmDue,
    useAppStore.getState().reviewSilentMode,
    primaryAction
  );
}
