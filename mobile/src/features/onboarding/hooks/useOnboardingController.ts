import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Platform } from "react-native";
import { useRouter } from "expo-router";
import { LEGAL_VERSION } from "../../../core/config/legalUrls";
import { LearnerProfile, studyContentRepository } from "../../../core/db/repositories";
import { completeOnboardingWithPreferences } from "../../../core/preferences/userPreferencesActions";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "../../../core/utils/hapticsUtils";
import { openThemedExternalUrl } from "../../../core/utils/openExternalUrl";
import type { DevOnboardingMicMode } from "../../../dev/devProfileTypes";
import { MicPermissionState, useMicPermission } from "../../../hooks/useMicPermission";
import { useAppStore } from "../../../store/useAppStore";
import { SuryoyeTheme } from "../../../theme/colors";
import { syncSentryActivation } from "../../feedback/engine/sentrySetup";
import { OnboardingMicStatus } from "../components/OnboardingMicStep";
import {
  resolveOnboardingMicChoice,
  resolveOnboardingSpeakingMode,
} from "../model/onboardingPreferencesModel";

export type OnboardingStepKey = "welcome" | "microphone" | "profile" | "ready";
export type OnboardingSaveError = "legal" | "complete";

const NATIVE_STEPS: OnboardingStepKey[] = ["welcome", "microphone", "profile", "ready"];
const WEB_STEPS: OnboardingStepKey[] = ["welcome", "profile", "ready"];

export const ONBOARDING_SAVE_ERROR_MESSAGES: Record<OnboardingSaveError, string> = {
  legal: "Je akkoord kon niet worden opgeslagen. Probeer het opnieuw.",
  complete:
    "Je leergang kon niet worden opgeslagen. Je voortgang is niet gewijzigd. Probeer het opnieuw.",
};

function resolveDevOnboardingMicMode(): DevOnboardingMicMode {
  if (typeof __DEV__ === "undefined" || !__DEV__) {
    return "system";
  }
  const { resolveDevExperienceConfig } =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require("../../../dev/devConfigResolver") as typeof import("../../../dev/devConfigResolver");
  const { DEV_STARTUP_CONFIG } =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require("../../../dev/devStartupConfig") as typeof import("../../../dev/devStartupConfig");
  const profile = resolveDevExperienceConfig(DEV_STARTUP_CONFIG, process.env);
  return profile.enabled ? profile.onboardingMicMode : "system";
}

function resolveOnboardingMicStatus(
  micRequesting: boolean,
  devMicOverride: boolean,
  devMicMode: DevOnboardingMicMode,
  permissionState: MicPermissionState
): OnboardingMicStatus {
  if (micRequesting) return "requesting";
  if (devMicOverride) {
    return devMicMode === "granted" || devMicMode === "denied" ? devMicMode : "idle";
  }
  return permissionState === "unknown" ? "idle" : permissionState;
}

/**
 * Coordinates the 4-step onboarding flow, legal consent, microphone permission,
 * Android hardware back handling, and double-submit / async race guards.
 */
export function useOnboardingController(theme: SuryoyeTheme) {
  const router = useRouter();
  const existingPrefs = useMemo(() => studyContentRepository.getOnboardingPreferences(), []);
  const isLegalOnlyUpgrade = existingPrefs.completed && !existingPrefs.legalAcceptedAt;
  const steps: OnboardingStepKey[] = isLegalOnlyUpgrade
    ? ["welcome"]
    : Platform.OS === "web"
      ? WEB_STEPS
      : NATIVE_STEPS;

  const devMicMode = useMemo(() => resolveDevOnboardingMicMode(), []);
  const [stepIndex, setStepIndex] = useState(0);
  const [legalAccepted, setLegalAccepted] = useState(Boolean(existingPrefs.legalAcceptedAt));
  const mic = useMicPermission({ enabled: !isLegalOnlyUpgrade });
  const [micRequesting, setMicRequesting] = useState(false);
  const [devMicOverride, setDevMicOverride] = useState(devMicMode !== "system");
  const micStatus = resolveOnboardingMicStatus(
    micRequesting,
    devMicOverride,
    devMicMode,
    mic.state
  );
  const [profile, setProfile] = useState<LearnerProfile>("beginner");
  const [autoPlay, setAutoPlay] = useState(true);
  const [cloudBackupEnabled, setCloudBackupEnabled] = useState(true);
  const [optedSilentOnMicStep, setOptedSilentOnMicStep] = useState(false);
  const [saveError, setSaveError] = useState<OnboardingSaveError | null>(null);

  const mountedRef = useRef(true);
  const submittingRef = useRef(false);
  const stepIndexRef = useRef(stepIndex);
  useEffect(() => {
    stepIndexRef.current = stepIndex;
  }, [stepIndex]);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const currentStep = steps[stepIndex] ?? "ready";

  const openLegalUrl = (url: string) => {
    void openThemedExternalUrl(url, theme);
  };

  const persistLegalConsent = (): boolean => {
    try {
      studyContentRepository.saveOnboardingPreferences({
        legalAcceptedAt: new Date().toISOString(),
        legalVersion: LEGAL_VERSION,
      });
    } catch (err) {
      console.warn("Failed to persist legal consent:", err);
      return false;
    }
    const store = useAppStore.getState();
    store.setLegalAccepted(true);
    syncSentryActivation(true, store.crashReportingEnabled);
    return true;
  };

  const advanceToStep = useCallback(
    (nextIndex: number) => {
      setSaveError(null);
      setStepIndex(Math.max(0, Math.min(steps.length - 1, nextIndex)));
    },
    [steps.length]
  );

  const saveAndNavigate = (
    selectedProfile: LearnerProfile,
    selectedAutoPlay: boolean,
    destination: "lesson" | "placement" | "dashboard",
    options?: {
      cloudBackupEnabled?: boolean;
      markBackupNoticeSeen?: boolean;
    }
  ) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    const micChoice = resolveOnboardingMicChoice({ micStatus, optedSilentOnMicStep });
    const scriptSpeakingMode = resolveOnboardingSpeakingMode({
      isWeb: Platform.OS === "web",
      micChoice,
      profile: selectedProfile,
    });
    const effectiveCloudBackup = options?.cloudBackupEnabled ?? cloudBackupEnabled;
    const completed = completeOnboardingWithPreferences({
      learnerProfile: selectedProfile,
      scriptAutoPlayAudio: selectedAutoPlay,
      scriptSpeakingMode,
      cloudBackupEnabled: Platform.OS === "web" ? undefined : effectiveCloudBackup,
      ...(options?.markBackupNoticeSeen === false ? { markBackupNoticeSeen: false } : {}),
    });
    if (!completed) {
      submittingRef.current = false;
      setSaveError("complete");
      return;
    }
    setSaveError(null);
    triggerImpactHaptic("light");

    if (destination === "placement") {
      router.replace({ pathname: "/alphabet/exam", params: { mode: "placement" } });
      return;
    }
    if (destination === "lesson") {
      router.replace({
        pathname: "/alphabet/lesson/[id]",
        params: { id: "script_01_letters_a", skipBriefing: "1" },
      });
      return;
    }
    router.replace("/(tabs)");
  };

  const handleBack = useCallback(() => {
    if (stepIndexRef.current <= 0 || micRequesting || submittingRef.current) return;
    triggerSelectionHaptic();
    advanceToStep(stepIndexRef.current - 1);
  }, [advanceToStep, micRequesting]);

  useEffect(() => {
    if (Platform.OS !== "android" || stepIndex <= 0) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (micRequesting || submittingRef.current) return true;
      handleBack();
      return true;
    });
    return () => sub.remove();
  }, [handleBack, micRequesting, stepIndex]);

  const handleSkip = () => {
    if (micRequesting || submittingRef.current) return;
    if (currentStep === "welcome" || currentStep === "ready") return;
    const chosenProfile = currentStep === "profile" ? profile : "beginner";
    saveAndNavigate(chosenProfile, true, "dashboard", {
      cloudBackupEnabled: true,
      markBackupNoticeSeen: false,
    });
  };

  const handleOptSilentOnMicStep = () => {
    if (micRequesting || submittingRef.current) return;
    setOptedSilentOnMicStep(true);
    advanceToStep(stepIndex + 1);
  };

  const handleRequestMicrophone = async () => {
    if (micRequesting || submittingRef.current) return;
    const startedStepIdx = stepIndexRef.current;
    triggerSelectionHaptic();
    setMicRequesting(true);
    setDevMicOverride(false);
    const result = await mic.request();
    if (!mountedRef.current) return;
    setMicRequesting(false);
    if (stepIndexRef.current !== startedStepIdx || submittingRef.current) return;
    if (result.granted) {
      setOptedSilentOnMicStep(false);
      triggerNotificationHaptic("success");
      advanceToStep(startedStepIdx + 1);
    }
  };

  const handlePrimaryAction = () => {
    if (submittingRef.current) return;
    if (currentStep === "welcome") {
      if (!legalAccepted) return;
      triggerSelectionHaptic();
      if (!persistLegalConsent()) {
        setSaveError("legal");
        return;
      }
      setSaveError(null);
      if (isLegalOnlyUpgrade) {
        submittingRef.current = true;
        router.replace("/(tabs)");
        return;
      }
      advanceToStep(stepIndex + 1);
      return;
    }

    if (currentStep === "microphone") {
      if (micStatus === "idle") {
        void handleRequestMicrophone();
        return;
      }
      if (micStatus === "requesting") return;
      if (micStatus === "granted") {
        setOptedSilentOnMicStep(false);
      }
      triggerSelectionHaptic();
      advanceToStep(stepIndex + 1);
      return;
    }

    if (currentStep === "profile") {
      triggerSelectionHaptic();
      advanceToStep(stepIndex + 1);
      return;
    }

    saveAndNavigate(profile, autoPlay, profile === "reader" ? "placement" : "lesson");
  };

  return {
    steps,
    stepIndex,
    currentStep,
    legalAccepted,
    mic,
    micRequesting,
    micStatus,
    profile,
    autoPlay,
    cloudBackupEnabled,
    saveError,
    openLegalUrl,
    toggleLegal: () => {
      triggerSelectionHaptic();
      setSaveError(null);
      setLegalAccepted((prev) => !prev);
    },
    selectProfile: (nextProfile: LearnerProfile) => {
      triggerSelectionHaptic();
      setProfile(nextProfile);
    },
    toggleAutoPlay: () => {
      triggerSelectionHaptic();
      setAutoPlay((prev) => !prev);
    },
    toggleCloudBackup: () => {
      triggerSelectionHaptic();
      setCloudBackupEnabled((prev) => !prev);
    },
    handleBack,
    handleSkip,
    handleOptSilentOnMicStep,
    handlePrimaryAction,
  };
}
