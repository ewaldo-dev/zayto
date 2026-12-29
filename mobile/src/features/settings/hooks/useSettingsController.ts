import { useCallback, useRef, useState } from "react";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import {
  markProgressBackupDirty,
  scheduleDeferredProgressBackupSync,
  setCloudBackupEnabled,
} from "../../../core/backup/progressBackupService";
import {
  feedbackRepository,
  progressBackupRepository,
  ScriptSpeakingMode,
} from "../../../core/db/repositories";
import { updateUserPreferences } from "../../../core/preferences/userPreferencesActions";
import type { ScriptDisplayMode } from "../../../core/preferences/userPreferencesModel";
import { suraytAudio } from "../../../engine/audio";
import {
  getThemedExternalUrlColors,
  openThemedExternalUrl,
} from "../../../core/utils/openExternalUrl";
import { useMicPermission } from "../../../hooks/useMicPermission";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { feedbackSyncService } from "../../feedback/engine/feedbackSyncService";
import {
  needsRestartForCrashReporting,
  syncSentryActivation,
} from "../../feedback/engine/sentrySetup";
import {
  canOpenManualStoreReview,
  getStoreReviewBranding,
  openManualStoreReview,
} from "../../store-review/engine/storeReviewService";

/**
 * Manages state, SQLite persistence, feedback queue retry, and navigation
 * side-effects for SettingsScreen.
 */
export function useSettingsController() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const isWeb = Platform.OS === "web";

  const totalXp = useAppStore((s) => s.totalXp);
  const legalAccepted = useAppStore((s) => s.legalAccepted);
  const cloudBackupEnabled = useAppStore((s) => s.cloudBackupEnabled);
  const cloudBackupLastSyncedAtMs = useAppStore((s) => s.cloudBackupLastSyncedAtMs);
  const shakeEnabled = useAppStore((s) => s.feedbackShakeEnabled);
  const crashReportingEnabled = useAppStore((s) => s.crashReportingEnabled);
  const pendingCount = useAppStore((s) => s.pendingFeedbackCount);
  const failedCount = useAppStore((s) => s.failedFeedbackCount);
  const scriptMode = useAppStore((s) => s.scriptMode);
  const scriptSpeakingMode = useAppStore((s) => s.scriptSpeakingMode);
  const scriptAutoPlayAudio = useAppStore((s) => s.scriptAutoPlayAudio);
  const reviewSilentMode = useAppStore((s) => s.reviewSilentMode);
  const setShakeEnabled = useAppStore((s) => s.setFeedbackShakeEnabled);
  const setCrashReportingEnabled = useAppStore((s) => s.setCrashReportingEnabled);
  const setStoreCloudBackupEnabled = useAppStore((s) => s.setCloudBackupEnabled);
  const setStoreCloudBackupLastSyncedAtMs = useAppStore((s) => s.setCloudBackupLastSyncedAtMs);
  const setStoreCloudBackupNoticeSeen = useAppStore((s) => s.setCloudBackupNoticeSeen);
  const requestOpenFeedbackModal = useAppStore((s) => s.requestOpenFeedbackModal);

  const [scriptModeSheetOpen, setScriptModeSheetOpen] = useState(false);
  const [speakingSheetOpen, setSpeakingSheetOpen] = useState(false);
  const [backupInfoSheetOpen, setBackupInfoSheetOpen] = useState(false);
  const [backupErrorNotice, setBackupErrorNotice] = useState<string | null>(null);
  const speakingSheetOpenRef = useRef(false);
  const pendingSpeakingModeRef = useRef<ScriptSpeakingMode | null>(null);
  const [micRequesting, setMicRequesting] = useState(false);
  const speakingRequestInFlightRef = useRef(false);

  const [retrying, setRetrying] = useState(false);
  const [needsRestart, setNeedsRestart] = useState(() => needsRestartForCrashReporting());

  const appVersion = Constants.expoConfig?.version ?? "1.0.0";

  const persistSpeakingMode = useCallback(
    (nextMode: ScriptSpeakingMode): boolean =>
      updateUserPreferences({ scriptSpeakingMode: nextMode }),
    []
  );

  // When returning from OS Settings, apply a pending speaking mode if permission
  // just transitioned to granted while the sheet is open; otherwise clear it.
  const mic = useMicPermission({
    enabled: !isWeb,
    onForegroundCheck: ({ granted, becameGranted }) => {
      const pending = pendingSpeakingModeRef.current;
      if (!pending) return;
      if (becameGranted && speakingSheetOpenRef.current) {
        pendingSpeakingModeRef.current = null;
        if (persistSpeakingMode(pending)) {
          speakingSheetOpenRef.current = false;
          setSpeakingSheetOpen(false);
        }
        return;
      }
      if (!granted) {
        pendingSpeakingModeRef.current = null;
      }
    },
  });

  const openSpeakingSheet = () => {
    pendingSpeakingModeRef.current = null;
    speakingSheetOpenRef.current = true;
    setSpeakingSheetOpen(true);
  };

  const closeSpeakingSheet = () => {
    pendingSpeakingModeRef.current = null;
    speakingSheetOpenRef.current = false;
    setSpeakingSheetOpen(false);
  };

  const handleSelectSpeakingMode = async (nextMode: ScriptSpeakingMode) => {
    if (speakingRequestInFlightRef.current) return;

    if (nextMode === "silent" || isWeb || mic.state === "granted") {
      pendingSpeakingModeRef.current = null;
      if (persistSpeakingMode(nextMode)) {
        speakingSheetOpenRef.current = false;
        setSpeakingSheetOpen(false);
      }
      return;
    }

    if (!mic.canAskAgain) {
      pendingSpeakingModeRef.current = nextMode;
      return;
    }

    speakingRequestInFlightRef.current = true;
    setMicRequesting(true);
    try {
      const result = await mic.request();
      if (result.granted) {
        if (persistSpeakingMode(nextMode)) {
          pendingSpeakingModeRef.current = null;
          speakingSheetOpenRef.current = false;
          setSpeakingSheetOpen(false);
        }
      } else {
        pendingSpeakingModeRef.current = nextMode;
      }
    } catch (err) {
      console.warn("Failed to request microphone permission:", err);
      pendingSpeakingModeRef.current = nextMode;
    } finally {
      speakingRequestInFlightRef.current = false;
      setMicRequesting(false);
    }
  };

  const handleToggleAutoPlayAudio = (nextValue: boolean) => {
    if (reviewSilentMode) return;
    if (!updateUserPreferences({ scriptAutoPlayAudio: nextValue })) return;
  };

  const handleToggleSilentMode = (nextValue: boolean) => {
    if (updateUserPreferences({ reviewSilentMode: nextValue }) && nextValue) {
      suraytAudio.stop();
    }
  };

  const openScriptModeSheet = () => {
    setScriptModeSheetOpen(true);
  };

  const closeScriptModeSheet = () => {
    setScriptModeSheetOpen(false);
  };

  const handleSelectScriptMode = (nextMode: ScriptDisplayMode) => {
    if (!updateUserPreferences({ scriptMode: nextMode })) return;
    setScriptModeSheetOpen(false);
  };

  const micDenied = !isWeb && mic.state === "denied";
  const micRevokedNotice = Boolean(
    !isWeb && !reviewSilentMode && scriptSpeakingMode !== "silent" && micDenied
  );

  const handleToggleCloudBackup = (nextValue: boolean) => {
    setBackupErrorNotice(null);
    try {
      if (!nextValue) {
        const result = setCloudBackupEnabled(false);
        setStoreCloudBackupEnabled(result.enabled);
        setStoreCloudBackupLastSyncedAtMs(result.lastSyncedAtMs);
        setStoreCloudBackupNoticeSeen(true);
        return;
      }
      progressBackupRepository.setBackupEnabled(true);
      setStoreCloudBackupEnabled(true);
      markProgressBackupDirty();
      scheduleDeferredProgressBackupSync(
        (syncedAtMs) => {
          useAppStore.getState().setCloudBackupLastSyncedAtMs(syncedAtMs);
        },
        { checkpointMode: "PASSIVE", force: true }
      );
    } catch (err) {
      console.warn("Failed to persist cloud backup preference:", err);
      setBackupErrorNotice("Je back-upinstelling kon niet worden opgeslagen. Probeer het opnieuw.");
    }
  };

  const handleToggleShake = (nextValue: boolean) => {
    try {
      feedbackRepository.setShakeEnabled(nextValue);
      setShakeEnabled(nextValue);
      markProgressBackupDirty();
    } catch (err) {
      console.warn("Failed to persist shake feedback preference:", err);
    }
  };

  const handleToggleCrashReporting = (nextValue: boolean) => {
    try {
      feedbackRepository.setCrashReportingEnabled(nextValue);
      setCrashReportingEnabled(nextValue);
      markProgressBackupDirty();
    } catch (err) {
      console.warn("Failed to persist crash reporting preference:", err);
      // Always honor in-memory opt-out immediately even if SQLite persistence fails.
      if (!nextValue) {
        setCrashReportingEnabled(false);
        syncSentryActivation(legalAccepted, false);
        setNeedsRestart(false);
      }
      return;
    }
    const activated = syncSentryActivation(legalAccepted, nextValue);
    setNeedsRestart(nextValue && legalAccepted && !activated && needsRestartForCrashReporting());
  };

  const handleRetryFailed = () => {
    if (retrying) return;
    setRetrying(true);
    void feedbackSyncService.retryFailed().finally(() => setRetrying(false));
  };

  const openUrl = (url: string) => {
    void openThemedExternalUrl(url, theme);
  };

  const canReviewInStore = canOpenManualStoreReview();
  const storeReviewCopy = getStoreReviewBranding();

  const openStoreReview = () => {
    void openManualStoreReview(getThemedExternalUrlColors(theme));
  };

  const openBackupInfoSheet = () => {
    setBackupInfoSheetOpen(true);
  };

  const closeBackupInfoSheet = () => {
    setBackupInfoSheetOpen(false);
  };

  const openAbout = () => {
    router.push("/settings/about");
  };

  const openLicenses = () => {
    router.push("/settings/licenses");
  };

  return {
    isWeb,
    appVersion,
    scriptMode,
    scriptSpeakingMode,
    scriptAutoPlayAudio,
    reviewSilentMode,
    scriptModeSheetOpen,
    speakingSheetOpen,
    backupInfoSheetOpen,
    openBackupInfoSheet,
    closeBackupInfoSheet,
    handleToggleSilentMode,
    openScriptModeSheet,
    closeScriptModeSheet,
    handleSelectScriptMode,
    micDenied,
    micCanAskAgain: mic.canAskAgain,
    micRequesting,
    micRevokedNotice,
    openMicSettings: mic.openSettings,
    openSpeakingSheet,
    closeSpeakingSheet,
    handleSelectSpeakingMode,
    handleToggleAutoPlayAudio,
    shakeEnabled,
    crashReportingEnabled,
    cloudBackupEnabled,
    cloudBackupLastSyncedAtMs,
    backupErrorNotice,
    hasAnyXp: totalXp > 0,
    pendingCount,
    failedCount,
    retrying,
    needsRestart,
    requestOpenFeedbackModal,
    handleToggleCloudBackup,
    handleToggleShake,
    handleToggleCrashReporting,
    handleRetryFailed,
    openUrl,
    canReviewInStore,
    storeReviewCopy,
    openStoreReview,
    openAbout,
    openLicenses,
  };
}
