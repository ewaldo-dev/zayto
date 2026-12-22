import { useState } from "react";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { feedbackRepository } from "../../../core/db/repositories";
import { openExternalUrl } from "../../../core/utils/openExternalUrl";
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
  const setShakeEnabled = useAppStore((s) => s.setFeedbackShakeEnabled);
  const setCrashReportingEnabled = useAppStore((s) => s.setCrashReportingEnabled);
  const requestOpenFeedbackModal = useAppStore((s) => s.requestOpenFeedbackModal);

  const [retrying, setRetrying] = useState(false);
  const [needsRestart, setNeedsRestart] = useState(() => needsRestartForCrashReporting());

  const appVersion = Constants.expoConfig?.version ?? "1.0.0";

  const handleToggleShake = (nextValue: boolean) => {
    setShakeEnabled(nextValue);
    try {
      feedbackRepository.setShakeEnabled(nextValue);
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
    void openExternalUrl(url, {
      toolbarColor: theme.surfaceElevated,
      controlsColor: theme.primaryText,
    });
  };

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace("/(tabs)/stats" as any);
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
    goBack,
    openAbout,
    openLicenses,
  };
}
