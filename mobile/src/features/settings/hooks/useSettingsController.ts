import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import {
  feedbackRepository,
  ScriptSpeakingMode,
  studyContentRepository,
} from "../../../core/db/repositories";
import { openThemedExternalUrl } from "../../../core/utils/openExternalUrl";
import { useMicPermission } from "../../../hooks/useMicPermission";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { feedbackSyncService } from "../../feedback/engine/feedbackSyncService";
import {
  needsRestartForCrashReporting,
  syncSentryActivation,
} from "../../feedback/engine/sentrySetup";

/**
 * Manages state, SQLite persistence, feedback queue retry, and navigation
 * side-effects for SettingsScreen.
 */
export function useSettingsController() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const isWeb = Platform.OS === "web";

  const legalAccepted = useAppStore((s) => s.legalAccepted);
  const shakeEnabled = useAppStore((s) => s.feedbackShakeEnabled);
  const crashReportingEnabled = useAppStore((s) => s.crashReportingEnabled);
  const pendingCount = useAppStore((s) => s.pendingFeedbackCount);
  const failedCount = useAppStore((s) => s.failedFeedbackCount);
  const scriptSpeakingMode = useAppStore((s) => s.scriptSpeakingMode);
  const scriptAutoPlayAudio = useAppStore((s) => s.scriptAutoPlayAudio);
  const setShakeEnabled = useAppStore((s) => s.setFeedbackShakeEnabled);
  const setCrashReportingEnabled = useAppStore((s) => s.setCrashReportingEnabled);
  const setScriptSpeakingMode = useAppStore((s) => s.setScriptSpeakingMode);
  const setScriptAutoPlayAudio = useAppStore((s) => s.setScriptAutoPlayAudio);
  const setReviewSilentMode = useAppStore((s) => s.setReviewSilentMode);
  const requestOpenFeedbackModal = useAppStore((s) => s.requestOpenFeedbackModal);

  const mic = useMicPermission({ enabled: !isWeb });
  const [speakingSheetOpen, setSpeakingSheetOpen] = useState(false);
  const [pendingSpeakingMode, setPendingSpeakingMode] = useState<ScriptSpeakingMode | null>(null);
  const [micRequesting, setMicRequesting] = useState(false);
  const speakingRequestInFlightRef = useRef(false);

  const [retrying, setRetrying] = useState(false);
  const [needsRestart, setNeedsRestart] = useState(() => needsRestartForCrashReporting());

  const appVersion = Constants.expoConfig?.version ?? "1.0.0";

  const persistSpeakingMode = useCallback(
    (nextMode: ScriptSpeakingMode): boolean => {
      try {
        studyContentRepository.saveOnboardingPreferences({ scriptSpeakingMode: nextMode });
        setScriptSpeakingMode(nextMode);
        if (nextMode !== "silent") {
          setReviewSilentMode(false);
        }
        return true;
      } catch (err) {
        console.warn("Failed to persist speaking mode preference:", err);
        return false;
      }
    },
    [setReviewSilentMode, setScriptSpeakingMode]
  );

  // If the learner enabled microphone access in OS Settings and returned while the sheet
  // is still open with a pending speaking mode, apply it automatically.
  useEffect(() => {
    if (!speakingSheetOpen || !pendingSpeakingMode || mic.state !== "granted") {
      return;
    }
    const modeToApply = pendingSpeakingMode;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      persistSpeakingMode(modeToApply);
      setPendingSpeakingMode(null);
      setSpeakingSheetOpen(false);
    });
    return () => {
      cancelled = true;
    };
  }, [mic.state, pendingSpeakingMode, persistSpeakingMode, speakingSheetOpen]);

  const openSpeakingSheet = () => {
    setPendingSpeakingMode(null);
    setSpeakingSheetOpen(true);
  };

  const closeSpeakingSheet = () => {
    setPendingSpeakingMode(null);
    setSpeakingSheetOpen(false);
  };

  const handleSelectSpeakingMode = async (nextMode: ScriptSpeakingMode) => {
    if (speakingRequestInFlightRef.current) return;

    if (nextMode === "silent" || isWeb || mic.state === "granted") {
      setPendingSpeakingMode(null);
      persistSpeakingMode(nextMode);
      setSpeakingSheetOpen(false);
      return;
    }

    if (!mic.canAskAgain) {
      setPendingSpeakingMode(nextMode);
      return;
    }

    speakingRequestInFlightRef.current = true;
    setMicRequesting(true);
    try {
      const result = await mic.request();
      if (result.granted) {
        setPendingSpeakingMode(null);
        persistSpeakingMode(nextMode);
        setSpeakingSheetOpen(false);
      } else {
        setPendingSpeakingMode(nextMode);
      }
    } catch (err) {
      console.warn("Failed to request microphone permission:", err);
      setPendingSpeakingMode(nextMode);
    } finally {
      speakingRequestInFlightRef.current = false;
      setMicRequesting(false);
    }
  };

  const handleToggleAutoPlayAudio = (nextValue: boolean) => {
    try {
      studyContentRepository.saveOnboardingPreferences({ scriptAutoPlayAudio: nextValue });
      setScriptAutoPlayAudio(nextValue);
    } catch (err) {
      console.warn("Failed to persist auto-play audio preference:", err);
    }
  };

  const micDenied = !isWeb && mic.state === "denied";
  const micRevokedNotice = Boolean(!isWeb && scriptSpeakingMode !== "silent" && micDenied);

  const handleToggleShake = (nextValue: boolean) => {
    try {
      feedbackRepository.setShakeEnabled(nextValue);
      setShakeEnabled(nextValue);
    } catch (err) {
      console.warn("Failed to persist shake feedback preference:", err);
    }
  };

  const handleToggleCrashReporting = (nextValue: boolean) => {
    try {
      feedbackRepository.setCrashReportingEnabled(nextValue);
      setCrashReportingEnabled(nextValue);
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

  const openAbout = () => {
    router.push("/settings/about" as any);
  };

  const openLicenses = () => {
    router.push("/settings/licenses" as any);
  };

  return {
    isWeb,
    appVersion,
    scriptSpeakingMode,
    scriptAutoPlayAudio,
    speakingSheetOpen,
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
    pendingCount,
    failedCount,
    retrying,
    needsRestart,
    requestOpenFeedbackModal,
    handleToggleShake,
    handleToggleCrashReporting,
    handleRetryFailed,
    openUrl,
    openAbout,
    openLicenses,
  };
}
