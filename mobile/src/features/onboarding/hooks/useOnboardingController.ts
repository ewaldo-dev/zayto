import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Platform } from "react-native";
import { useRouter } from "expo-router";
import { LEGAL_VERSION } from "../../../core/config/legalUrls";
import {
  LearnerProfile,
  progressBackupRepository,
  studyContentRepository,
} from "../../../core/db/repositories";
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
import { useExclusiveTask } from "../../backup/hooks/useExclusiveTask";
import { useProgressTransferController } from "../../backup/hooks/useProgressTransferController";
import { syncSentryActivation } from "../../feedback/engine/sentrySetup";
import { OnboardingMicStatus } from "../components/OnboardingMicStep";
import type { StartPoint } from "../components/OnboardingProfileStep";
import {
  resolveOnboardingDraft,
  resolveOnboardingMicChoice,
  resolveOnboardingSpeakingMode,
} from "../model/onboardingPreferencesModel";

export type OnboardingStepKey =
  "welcome" | "microphone" | "profile" | "goal" | "restore" | "ready" | "exam_level";
export type OnboardingSaveError = "legal" | "complete";

/** Every start has the same number of steps, so choosing another one never moves the bar. */
function resolveOnboardingSteps(
  profile: LearnerProfile,
  isReturning: boolean,
  isLegalOnlyUpgrade: boolean
): OnboardingStepKey[] {
  if (isLegalOnlyUpgrade) return ["welcome"];
  return [
    "welcome",
    ...(Platform.OS === "web" ? [] : (["microphone"] as const)),
    "profile",
    isReturning ? "restore" : "goal",
    profile === "reader" ? "exam_level" : "ready",
  ];
}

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
 * Coordinates the onboarding flow, legal consent, microphone permission,
 * Android hardware back handling, and double-submit / async race guards.
 */
export function useOnboardingController(theme: SuryoyeTheme) {
  const router = useRouter();
  const existingPrefs = useMemo(() => studyContentRepository.getOnboardingPreferences(), []);
  const isLegalOnlyUpgrade = existingPrefs.completed && !existingPrefs.legalAcceptedAt;

  const devMicMode = useMemo(() => resolveDevOnboardingMicMode(), []);
  // Without consent there is no draft to go on with, such as after erasing all data.
  const [draft] = useState(() => {
    const { onboardingDraft, dailyGoal, examLevel } = useAppStore.getState();
    const isUnfinished = existingPrefs.legalAcceptedAt && !existingPrefs.completed;
    const flow = resolveOnboardingSteps("beginner", false, isLegalOnlyUpgrade);
    return resolveOnboardingDraft(
      isUnfinished ? onboardingDraft : null,
      {
        stepCount: flow.length,
        profileStepIndex: flow.indexOf("profile"),
        isWeb: Platform.OS === "web",
      },
      { dailyGoal, examLevel }
    );
  });
  const [stepIndex, setStepIndex] = useState(draft.stepIndex);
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
  const [profile, setProfile] = useState(draft.profile);
  const [restoreIssue] = useState(() =>
    Platform.OS === "web" ? null : progressBackupRepository.getRestoreIssue()
  );
  const [returningChoice, setReturningChoice] = useState(draft.isReturning);
  const isReturning = returningChoice ?? restoreIssue !== null;
  const transferTask = useExclusiveTask();
  const transfer = useProgressTransferController(transferTask);
  const steps = resolveOnboardingSteps(profile, isReturning, isLegalOnlyUpgrade);
  const [dailyGoal, setDailyGoal] = useState(draft.dailyGoal);
  const [examLevel, setExamLevel] = useState(draft.examLevel);
  const [optedSilentOnMicStep, setOptedSilentOnMicStep] = useState(draft.optedSilentOnMicStep);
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

  useEffect(() => {
    if (isLegalOnlyUpgrade) return;
    useAppStore.getState().setOnboardingDraft({
      stepIndex,
      profile,
      isReturning: returningChoice,
      dailyGoal,
      examLevel,
      optedSilentOnMicStep,
    });
  }, [
    isLegalOnlyUpgrade,
    stepIndex,
    profile,
    returningChoice,
    dailyGoal,
    examLevel,
    optedSilentOnMicStep,
  ]);

  const currentStep = steps[stepIndex];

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

  const saveAndNavigate = (destination: "lesson" | "script_exam" | "dashboard") => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    const micChoice = resolveOnboardingMicChoice({ micStatus, optedSilentOnMicStep });
    const scriptSpeakingMode = resolveOnboardingSpeakingMode({
      isWeb: Platform.OS === "web",
      micChoice,
    });
    const completed = completeOnboardingWithPreferences({
      learnerProfile: profile,
      scriptAutoPlayAudio: true,
      scriptSpeakingMode,
      dailyGoal,
      // Only a reader who finishes the last step has chosen; everyone else is asked after a lesson.
      examLevel: destination === "script_exam" ? examLevel : undefined,
    });
    if (!completed) {
      submittingRef.current = false;
      setSaveError("complete");
      return;
    }
    setSaveError(null);
    useAppStore.getState().setOnboardingDraft(null);
    triggerImpactHaptic("light");

    if (destination === "script_exam") {
      router.replace("/alphabet/exam");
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

  const handleBack = () => {
    if (stepIndexRef.current <= 0 || micRequesting || submittingRef.current) return;
    if (transferTask.isRunning()) return;
    if (transfer.preview) {
      transfer.cancelRestore();
      return;
    }
    triggerSelectionHaptic();
    transfer.clearMessage();
    advanceToStep(stepIndexRef.current - 1);
  };

  // Subscribes again after every render, so the listener always sees the current step and task.
  useEffect(() => {
    if (Platform.OS !== "android" || stepIndex <= 0) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      handleBack();
      return true;
    });
    return () => sub.remove();
  });

  const handleNoFile = () => {
    if (transferTask.isRunning()) return;
    setReturningChoice(false);
    handleBack();
  };

  const handleSkip = () => {
    if (micRequesting || submittingRef.current) return;
    // Skipping starts new progress, which is not what a returning learner asked for.
    if (currentStep !== "profile" || isReturning) return;
    saveAndNavigate("dashboard");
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

    if (currentStep === "restore") {
      triggerSelectionHaptic();
      void transfer.pickImport();
      return;
    }

    if (currentStep === "profile" || currentStep === "goal") {
      triggerSelectionHaptic();
      // Going on confirms a preselected start, so a rebuilt screen keeps the same next step.
      setReturningChoice(isReturning);
      advanceToStep(stepIndex + 1);
      return;
    }

    saveAndNavigate(currentStep === "exam_level" ? "script_exam" : "lesson");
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
    startPoint: isReturning ? ("returning" as const) : profile,
    restoreIssue,
    transfer,
    dailyGoal,
    examLevel,
    saveError,
    openLegalUrl,
    toggleLegal: () => {
      triggerSelectionHaptic();
      setSaveError(null);
      setLegalAccepted((prev) => !prev);
    },
    selectStartPoint: (startPoint: StartPoint) => {
      triggerSelectionHaptic();
      setReturningChoice(startPoint === "returning");
      if (startPoint !== "returning") setProfile(startPoint);
    },
    setDailyGoal,
    setExamLevel,
    handleBack,
    handleNoFile,
    handleSkip,
    handleOptSilentOnMicStep,
    handlePrimaryAction,
  };
}
