import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { consumeFreshDatabaseImportFlag, initializeDatabase } from "../db/client";
import {
  reconcileBackupOnStartup,
  resetProgressBackupRuntimeState,
  syncProgressBackupSnapshot,
} from "../core/backup/progressBackupService";
import {
  feedbackRepository,
  progressBackupRepository,
  studyContentRepository,
} from "../core/db/repositories";
import { hydrateUserPreferencesFromDb } from "../core/preferences/userPreferencesActions";
import { purgeOrphanedTempRecordings } from "../core/utils/tempRecordingCleanup";
import { syncUserStatsFromDb } from "../engine/tracker";
import { useAppStore } from "../store/useAppStore";
import { feedbackSyncService } from "../features/feedback/engine/feedbackSyncService";
import { syncSentryActivation } from "../features/feedback/engine/sentrySetup";

export interface RootAppBootstrapState {
  dbReady: boolean;
  dbError: boolean;
  retryInit: () => void;
}

/**
 * Coordinates root app startup outside `_layout.tsx`:
 * orphaned recording cleanup, SQLite initialization, dev experience setup,
 * Zustand preference/stats hydration, feedback sync, and foreground refresh.
 */
export function useRootAppBootstrap(): RootAppBootstrapState {
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState(false);
  const [dbRetryToken, setDbRetryToken] = useState(0);

  const retryInit = useCallback(() => {
    setDbError(false);
    setDbRetryToken((n) => n + 1);
  }, []);

  useEffect(() => {
    let mounted = true;
    try {
      purgeOrphanedTempRecordings();
    } catch {
      // Non-blocking crash-recovery sweep for orphaned temp voice recordings.
    }
    initializeDatabase()
      .then(() => {
        const wasFreshDbImport = consumeFreshDatabaseImportFlag();
        let backupStartup = {
          restoredFromBackup: false,
          showWelcomeBack: false,
          backupEnabled: true,
          lastSyncedAtMs: null as number | null,
        };
        try {
          backupStartup = reconcileBackupOnStartup(wasFreshDbImport);
        } catch (backupErr) {
          console.warn("Failed to reconcile progress backup on startup:", backupErr);
        }

        let hydratedByDevSeed = false;
        if (__DEV__) {
          try {
            const { applyDevExperienceOnStartup } =
              require("../dev/applyDevExperience") as typeof import("../dev/applyDevExperience");
            const summary = applyDevExperienceOnStartup();
            hydratedByDevSeed = Boolean(summary);
          } catch (seedErr) {
            console.warn("Failed to apply developer startup experience:", seedErr);
          }
        }
        if (!hydratedByDevSeed) {
          hydrateUserPreferencesFromDb();
        } else {
          resetProgressBackupRuntimeState();
          backupStartup = {
            restoredFromBackup: false,
            showWelcomeBack: progressBackupRepository.isWelcomeBackPending(),
            backupEnabled: progressBackupRepository.getBackupEnabled(),
            lastSyncedAtMs: progressBackupRepository.getLastSyncedAtMs(),
          };
        }
        try {
          syncUserStatsFromDb();
          const prefs = studyContentRepository.getOnboardingPreferences();
          const store = useAppStore.getState();
          const legalAccepted = Boolean(prefs.legalAcceptedAt);
          const crashReportingEnabled = feedbackRepository.getCrashReportingEnabled();
          store.setLegalAccepted(legalAccepted);
          store.setCloudBackupEnabled(backupStartup.backupEnabled);
          store.setCloudBackupLastSyncedAtMs(backupStartup.lastSyncedAtMs);
          store.setCloudBackupNoticeSeen(progressBackupRepository.isBackupNoticeSeen());
          store.setFeedbackShakeEnabled(feedbackRepository.getShakeEnabled());
          store.setCrashReportingEnabled(crashReportingEnabled);
          syncSentryActivation(legalAccepted, crashReportingEnabled);
          feedbackSyncService.setQueueStatusListener(({ pendingCount, failedCount }) => {
            useAppStore.getState().setPendingFeedbackCount(pendingCount);
            useAppStore.getState().setFailedFeedbackCount(failedCount);
          });
          feedbackSyncService.initializeStartup();
          feedbackSyncService.startNetworkSync();
          if (legalAccepted) {
            void feedbackSyncService.flushPending();
          }
        } catch (syncErr) {
          console.warn("Failed to sync user stats from SQLite:", syncErr);
        }
        if (mounted) setDbReady(true);
      })
      .catch((err) => {
        console.error("Failed to initialize surayt.db:", err);
        if (mounted) setDbError(true);
      });
    return () => {
      mounted = false;
      feedbackSyncService.stopNetworkSync();
    };
  }, [dbRetryToken]);

  // Automatic midnight & foreground sync of todayXp, totalXp, and streak;
  // checkpoint WAL (TRUNCATE) and sync local backup snapshot on background only.
  useEffect(() => {
    if (!dbReady) return;
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        try {
          syncUserStatsFromDb();
          if (useAppStore.getState().legalAccepted) {
            void feedbackSyncService.flushPending();
          }
        } catch {}
      } else if (nextState === "background") {
        try {
          const syncedAtMs = syncProgressBackupSnapshot({
            checkpointMode: "TRUNCATE",
          });
          if (syncedAtMs !== null) {
            useAppStore.getState().setCloudBackupLastSyncedAtMs(syncedAtMs);
          }
        } catch {}
      }
    });
    return () => sub.remove();
  }, [dbReady]);

  return { dbReady, dbError, retryInit };
}
