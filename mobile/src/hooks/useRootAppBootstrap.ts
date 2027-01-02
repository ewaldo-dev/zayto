import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import {
  consumeContentSyncError,
  consumeFreshDatabaseImportFlag,
  initializeDatabase,
} from "../db/client";
import { setLinkedFileListener, syncLinkedProgressFile } from "../core/backup/linkedProgressFile";
import {
  reconcileBackupOnStartup,
  resetProgressBackupRuntimeState,
  setBackupWriteStatusListener,
  setAfterSyncListener,
  syncProgressBackupSnapshot,
} from "../core/backup/progressBackupService";
import { hydrateUserPreferencesFromDb } from "../core/preferences/userPreferencesActions";
import { startLocalTimeZoneSync } from "../core/utils/localTimeZone";
import { purgeOrphanedTempRecordings } from "../core/utils/tempRecordingCleanup";
import { preloadFeedbackSounds, releaseFeedbackSounds } from "../engine/feedbackSounds";
import { chooseLearningPath, runLearningPathTransition } from "../engine/learningPathTransition";
import { syncUserStatsFromDb } from "../engine/tracker";
import { useAppStore } from "../store/useAppStore";
import { hydrateStoreFlagsFromDb } from "../features/backup/engine/hydrateStoreFlags";
import { startReminderSync } from "../features/reminders/engine/reminderSync";
import { feedbackSyncService } from "../features/feedback/engine/feedbackSyncService";
import { captureContentSyncError } from "../features/feedback/engine/sentrySetup";

/** Long enough to keep loading sounds out of the first render. */
const FEEDBACK_SOUND_PRELOAD_DELAY_MS = 1000;

export interface RootAppBootstrapState {
  dbReady: boolean;
  /** False when consent and other flags could not be read, even though the database opened. */
  storeHydrated: boolean;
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
  const [storeHydrated, setStoreHydrated] = useState(false);
  const [dbError, setDbError] = useState(false);
  const [dbRetryToken, setDbRetryToken] = useState(0);
  const soundEffects = useAppStore((s) => s.soundEffects);

  const retryInit = useCallback(() => {
    setDbError(false);
    setDbRetryToken((n) => n + 1);
  }, []);

  useEffect(() => {
    let mounted = true;
    let stopReminderSync: (() => void) | null = null;
    // First, so every later listener already reads the new local day.
    const stopTimeZoneSync = startLocalTimeZoneSync();
    try {
      purgeOrphanedTempRecordings();
    } catch {
      // Non-blocking crash-recovery sweep for orphaned temp voice recordings.
    }
    initializeDatabase()
      .then(() => {
        chooseLearningPath();
        const wasFreshDbImport = consumeFreshDatabaseImportFlag();
        // Read here in every case, so the error never stays in memory without consent.
        const contentSyncError = consumeContentSyncError();
        setBackupWriteStatusListener((failed) => {
          useAppStore.getState().setCloudBackupWriteFailed(failed);
        });
        try {
          reconcileBackupOnStartup(wasFreshDbImport);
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
        // After a restore or a preset, and before any screen reads the progress.
        runLearningPathTransition();
        if (!hydratedByDevSeed) {
          hydrateUserPreferencesFromDb();
        } else {
          resetProgressBackupRuntimeState();
        }
        try {
          syncUserStatsFromDb();
          const { legalAccepted } = hydrateStoreFlagsFromDb();
          // Only now is known whether crash reports are allowed.
          if (contentSyncError) captureContentSyncError(contentSyncError);
          if (mounted) {
            setStoreHydrated(true);
            stopReminderSync = startReminderSync();
          }
          setLinkedFileListener((link) => useAppStore.getState().setLinkedProgressFile(link));
          setAfterSyncListener((pass) => void syncLinkedProgressFile(pass));
          void syncLinkedProgressFile();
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
      setBackupWriteStatusListener(null);
      setLinkedFileListener(null);
      setAfterSyncListener(null);
      stopReminderSync?.();
      stopTimeZoneSync();
      feedbackSyncService.stopNetworkSync();
    };
  }, [dbRetryToken]);

  useEffect(() => {
    if (!dbReady || !soundEffects) return;
    const timer = setTimeout(preloadFeedbackSounds, FEEDBACK_SOUND_PRELOAD_DELAY_MS);
    return () => {
      clearTimeout(timer);
      releaseFeedbackSounds();
    };
  }, [dbReady, soundEffects]);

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

  return { dbReady, storeHydrated, dbError, retryInit };
}
