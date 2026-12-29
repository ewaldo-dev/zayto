import { useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ArrowLeft, ArrowRight, Mic } from "lucide-react-native";
import { SmoothProgressBar, SuryoyeButton } from "@suryoye-ui";
import { computeOnboardingProgressPct } from "../../core/progress/goalGradientModel";
import { LEGAL_URLS, LEGAL_VERSION } from "../../core/config/legalUrls";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "../../core/utils/hapticsUtils";
import { openThemedExternalUrl } from "../../core/utils/openExternalUrl";
import { LearnerProfile, studyContentRepository } from "../../core/db/repositories";
import {
  completeOnboardingWithPreferences,
  updateUserPreferences,
} from "../../core/preferences/userPreferencesActions";
import type { DevOnboardingMicMode } from "../../dev/devProfileTypes";
import { useAppStore } from "../../store/useAppStore";
import { useSuryoyeTheme } from "../../theme/colors";
import { COMPACT_HEIGHT_BREAKPOINT } from "../../theme/layout";
import { SURAYT_FONTS } from "../../theme/typography";
import { syncSentryActivation } from "../feedback/engine/sentrySetup";
import { MicPermissionState, useMicPermission } from "../../hooks/useMicPermission";
import { OnboardingErrorNotice } from "./components/OnboardingErrorNotice";
import { OnboardingMicStatus, OnboardingMicStep } from "./components/OnboardingMicStep";
import { OnboardingProfileStep } from "./components/OnboardingProfileStep";
import { OnboardingReadyStep } from "./components/OnboardingReadyStep";
import { OnboardingWelcomeStep } from "./components/OnboardingWelcomeStep";
import {
  resolveOnboardingMicChoice,
  resolveOnboardingSpeakingMode,
} from "./model/onboardingPreferencesModel";

type OnboardingStepKey = "welcome" | "microphone" | "profile" | "ready";
type OnboardingSaveError = "legal" | "speaking" | "complete";

const NATIVE_STEPS: OnboardingStepKey[] = ["welcome", "microphone", "profile", "ready"];
const WEB_STEPS: OnboardingStepKey[] = ["welcome", "profile", "ready"];
const SAVE_ERROR_MESSAGES: Record<OnboardingSaveError, string> = {
  legal: "Je akkoord kon niet worden opgeslagen. Probeer het opnieuw.",
  speaking: "Je keuze kon niet worden opgeslagen. Probeer het opnieuw.",
  complete:
    "Je leergang kon niet worden opgeslagen. Je voortgang is niet gewijzigd. Probeer het opnieuw.",
};

function resolveDevOnboardingMicMode(): DevOnboardingMicMode {
  if (typeof __DEV__ === "undefined" || !__DEV__) {
    return "system";
  }

  const { resolveDevExperienceConfig } =
    require("../../dev/devConfigResolver") as typeof import("../../dev/devConfigResolver");

  const { DEV_STARTUP_CONFIG } =
    require("../../dev/devStartupConfig") as typeof import("../../dev/devStartupConfig");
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

export default function OnboardingScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const { height: windowHeight } = useWindowDimensions();
  const isCompactHeight = windowHeight < COMPACT_HEIGHT_BREAKPOINT;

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

  const saveAndNavigate = (
    selectedProfile: LearnerProfile,
    selectedAutoPlay: boolean,
    destination: "lesson" | "placement" | "dashboard",
    options?: {
      cloudBackupEnabled?: boolean;
      markBackupNoticeSeen?: boolean;
    }
  ) => {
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

  const advanceStep = () => {
    setSaveError(null);
    setStepIndex((prev) => Math.min(steps.length - 1, prev + 1));
  };

  const handleSkip = () => {
    if (currentStep === "welcome" || currentStep === "ready") return;
    saveAndNavigate("beginner", true, "dashboard", {
      cloudBackupEnabled: true,
      markBackupNoticeSeen: false,
    });
  };

  const handleOptSilentOnMicStep = () => {
    if (!updateUserPreferences({ scriptSpeakingMode: "silent" })) {
      setSaveError("speaking");
      return;
    }
    setOptedSilentOnMicStep(true);
    advanceStep();
  };

  const handleRequestMicrophone = async () => {
    if (micRequesting) return;
    triggerSelectionHaptic();
    setMicRequesting(true);
    setDevMicOverride(false);
    const result = await mic.request();
    setMicRequesting(false);
    if (result.granted) {
      setOptedSilentOnMicStep(false);
      triggerNotificationHaptic("success");
      advanceStep();
    }
  };

  const handlePrimaryAction = () => {
    if (currentStep === "welcome") {
      if (!legalAccepted) return;
      triggerSelectionHaptic();
      if (!persistLegalConsent()) {
        setSaveError("legal");
        return;
      }
      setSaveError(null);
      if (isLegalOnlyUpgrade) {
        router.replace("/(tabs)");
        return;
      }
      advanceStep();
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
      advanceStep();
      return;
    }

    if (currentStep === "profile") {
      triggerSelectionHaptic();
      advanceStep();
      return;
    }

    saveAndNavigate(profile, autoPlay, profile === "reader" ? "placement" : "lesson");
  };

  const handleBack = () => {
    if (stepIndex === 0) return;
    triggerSelectionHaptic();
    setSaveError(null);
    setStepIndex((prev) => Math.max(0, prev - 1));
  };

  const isPrimaryDisabled =
    (currentStep === "welcome" && !legalAccepted) ||
    (currentStep === "microphone" && micStatus === "requesting");

  const ctaLabel = (() => {
    if (currentStep === "welcome") return "Akkoord en doorgaan";
    if (currentStep === "microphone") {
      if (micStatus === "granted") return "Volgende";
      if (micStatus === "denied") return "Doorgaan zonder microfoon";
      return "Microfoon inschakelen";
    }
    if (currentStep === "profile") return "Volgende";
    return profile === "reader" ? "Start leestest" : "Start mijn eerste les";
  })();

  const showMicSecondarySkip =
    currentStep === "microphone" && (micStatus === "idle" || micStatus === "requesting");

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <View
        style={[styles.topRow, isCompactHeight && styles.topRowCompact]}
        testID="onboarding-top-row"
      >
        <View style={styles.topSideLeft}>
          {stepIndex > 0 && (
            <Pressable onPress={handleBack} hitSlop={10} accessibilityLabel="Vorige stap">
              <ArrowLeft size={22} color={theme.textPrimary} />
            </Pressable>
          )}
        </View>

        {steps.length > 1 && (
          <View style={styles.progressCenterOverlay} pointerEvents="none">
            <View style={styles.progressColumn}>
              <Text style={[styles.stepLabel, { color: theme.textSecondary }]}>
                Stap {stepIndex + 1} van {steps.length}
              </Text>
              <SmoothProgressBar
                fullWidth
                progressPct={computeOnboardingProgressPct(stepIndex, steps.length)}
                trackColor={theme.surface}
                fillColor={theme.primary}
                height={5}
              />
            </View>
          </View>
        )}

        <View style={styles.topSideRight}>
          {currentStep !== "welcome" && currentStep !== "ready" && (
            <Pressable onPress={handleSkip} hitSlop={10} accessibilityRole="button">
              <Text style={[styles.skipText, { color: theme.textSecondary }]}>Overslaan</Text>
            </Pressable>
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          isCompactHeight && styles.scrollContentCompact,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {currentStep === "welcome" && (
          <OnboardingWelcomeStep
            theme={theme}
            compact={isCompactHeight}
            legalAccepted={legalAccepted}
            onToggleLegal={() => {
              triggerSelectionHaptic();
              setSaveError(null);
              setLegalAccepted((prev) => !prev);
            }}
            onOpenPrivacy={() => openLegalUrl(LEGAL_URLS.privacyPolicy)}
            onOpenTerms={() => openLegalUrl(LEGAL_URLS.termsOfUse)}
          />
        )}

        {currentStep === "microphone" && (
          <OnboardingMicStep
            theme={theme}
            compact={isCompactHeight}
            micStatus={micStatus}
            canAskAgain={mic.canAskAgain}
            onOpenSettings={mic.openSettings}
          />
        )}

        {currentStep === "profile" && (
          <OnboardingProfileStep
            theme={theme}
            compact={isCompactHeight}
            profile={profile}
            onSelectProfile={(nextProfile) => {
              triggerSelectionHaptic();
              setProfile(nextProfile);
            }}
          />
        )}

        {currentStep === "ready" && (
          <OnboardingReadyStep
            theme={theme}
            compact={isCompactHeight}
            profile={profile}
            autoPlay={autoPlay}
            cloudBackupEnabled={cloudBackupEnabled}
            onToggleAutoPlay={() => {
              triggerSelectionHaptic();
              setAutoPlay((prev) => !prev);
            }}
            onToggleCloudBackup={() => {
              triggerSelectionHaptic();
              setCloudBackupEnabled((prev) => !prev);
            }}
          />
        )}
      </ScrollView>

      <View
        testID="onboarding-bottom-dock"
        style={[
          styles.bottomDock,
          isCompactHeight && styles.bottomDockCompact,
          {
            backgroundColor: theme.background,
            borderTopColor: theme.border,
          },
        ]}
      >
        {saveError ? <OnboardingErrorNotice message={SAVE_ERROR_MESSAGES[saveError]} /> : null}

        <SuryoyeButton
          label={ctaLabel}
          onPress={handlePrimaryAction}
          variant="primary"
          disabled={isPrimaryDisabled}
          icon={
            currentStep === "microphone" && micStatus === "idle" ? (
              <Mic size={17} color={isPrimaryDisabled ? theme.disabledText : theme.onPrimary} />
            ) : undefined
          }
          trailingIcon={
            !(currentStep === "microphone" && micStatus === "idle") ? (
              <ArrowRight
                size={17}
                color={isPrimaryDisabled ? theme.disabledText : theme.onPrimary}
              />
            ) : undefined
          }
          style={styles.primaryBtn}
        />

        {showMicSecondarySkip && (
          <SuryoyeButton
            label="Niet nu, niet meespreken"
            onPress={handleOptSilentOnMicStep}
            variant="ghost"
            haptic="selection"
            style={styles.secondaryBtn}
            labelStyle={[styles.secondaryBtnText, { color: theme.textSecondary }]}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
    position: "relative",
  },
  topRowCompact: {
    paddingVertical: 8,
  },
  topSideLeft: { minWidth: 64, alignItems: "flex-start" },
  topSideRight: { minWidth: 64, alignItems: "flex-end" },
  progressCenterOverlay: {
    position: "absolute",
    top: 0,
    right: 76,
    bottom: 0,
    left: 76,
    alignItems: "center",
    justifyContent: "center",
  },
  progressColumn: {
    width: "100%",
    maxWidth: 168,
    alignItems: "center",
    gap: 5,
  },
  stepLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    lineHeight: 14,
    fontVariant: ["tabular-nums"],
  },
  skipText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
    paddingBottom: 20,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },
  scrollContentCompact: {
    justifyContent: "flex-start",
    paddingTop: 4,
    paddingBottom: 14,
  },
  bottomDock: {
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },
  bottomDockCompact: {
    paddingTop: 8,
    paddingBottom: 10,
  },
  primaryBtn: {
    width: "100%",
  },
  secondaryBtn: {
    width: "100%",
    marginTop: 4,
  },
  secondaryBtnText: {
    fontSize: 14,
  },
});
