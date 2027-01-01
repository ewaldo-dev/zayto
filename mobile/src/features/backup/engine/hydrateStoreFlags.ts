import { Platform } from "react-native";
import {
  feedbackRepository,
  progressBackupRepository,
  reminderRepository,
  saveOfferRepository,
  studyContentRepository,
} from "../../../core/db/repositories";
import { hydrateUserPreferencesFromDb } from "../../../core/preferences/userPreferencesActions";
import { syncUserStatsFromDb } from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import { syncSentryActivation } from "../../feedback/engine/sentrySetup";

/**
 * Copies consent, backup, and feedback flags from SQLite into the store. Used at app startup
 * and whenever all progress on the device is replaced or reset.
 */
export function hydrateStoreFlagsFromDb(): { legalAccepted: boolean } {
  const legalAccepted = Boolean(studyContentRepository.getOnboardingPreferences().legalAcceptedAt);
  const crashReportingEnabled = feedbackRepository.getCrashReportingEnabled();
  const store = useAppStore.getState();
  store.setLegalAccepted(legalAccepted);
  // The web build has no device copy, whatever the stored default says.
  store.setCloudBackupEnabled(Platform.OS !== "web" && progressBackupRepository.getBackupEnabled());
  store.setCloudBackupLastSyncedAtMs(progressBackupRepository.getLastSyncedAtMs());
  store.setCloudBackupNoticeSeen(progressBackupRepository.isBackupNoticeSeen());
  store.setLastManualExportAtMs(progressBackupRepository.getLastManualExportAtMs());
  store.setLinkedProgressFile(progressBackupRepository.getLinkedProgressFile());
  store.setSaveOffer(saveOfferRepository.getState());
  store.setReminder(reminderRepository.getState());
  store.setFeedbackShakeEnabled(feedbackRepository.getShakeEnabled());
  store.setCrashReportingEnabled(crashReportingEnabled);
  syncSentryActivation(legalAccepted, crashReportingEnabled);
  return { legalAccepted };
}

/**
 * Refreshes everything the store holds after progress was restored or reset. What still waited
 * for the old progress goes, such as an offer or the streak screen after a session.
 */
export function hydrateStoreFromReplacedProgress(): void {
  hydrateUserPreferencesFromDb();
  syncUserStatsFromDb();
  hydrateStoreFlagsFromDb();
  const store = useAppStore.getState();
  store.setPostSessionOffersArmed(false);
  store.setSaveOfferPostponedAtMs(null);
  store.setStreakMoment({ armed: false, earned: false });
  store.setOnboardingDraft(null);
}
