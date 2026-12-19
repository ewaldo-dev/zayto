import { useEffect, useMemo, useState } from "react";
import {
  AppState,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from "expo-audio";
import { ArrowLeft, ArrowRight, Mic } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { LEGAL_URLS, LEGAL_VERSION } from "../../core/config/legalUrls";
import { LearnerProfile, studyContentRepository } from "../../core/db/repositories";
import { resolveDevExperienceConfig } from "../../dev/devConfigResolver";
import { DevOnboardingMicMode } from "../../dev/devProfileTypes";
import { DEV_STARTUP_CONFIG } from "../../dev/devStartupConfig";
import { useAppStore } from "../../store/useAppStore";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import { syncSentryActivation } from "../feedback/engine/sentrySetup";
import { OnboardingMicStatus, OnboardingMicStep } from "./components/OnboardingMicStep";
import { OnboardingProfileStep } from "./components/OnboardingProfileStep";
import { OnboardingWelcomeStep } from "./components/OnboardingWelcomeStep";

type OnboardingStepKey = "welcome" | "microphone" | "profile";

const NATIVE_STEPS: OnboardingStepKey[] = ["welcome", "microphone", "profile"];
const WEB_STEPS: OnboardingStepKey[] = ["welcome", "profile"];

function resolveDevOnboardingMicMode(): DevOnboardingMicMode {
  if (typeof __DEV__ === "undefined" || !__DEV__) {
    return "system";
  }
  const profile = resolveDevExperienceConfig(DEV_STARTUP_CONFIG, process.env);
  return profile.enabled ? profile.onboardingMicMode : "system";
}

export default function OnboardingScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const setScriptAutoPlayAudio = useAppStore((s) => s.setScriptAutoPlayAudio);
  const setScriptSpeakingEnabled = useAppStore((s) => s.setScriptSpeakingEnabled);

  const existingPrefs = useMemo(() => studyContentRepository.getOnboardingPreferences(), []);
  const isLegalOnlyUpgrade = existingPrefs.completed && !existingPrefs.legalAcceptedAt;
  const steps: OnboardingStepKey[] = isLegalOnlyUpgrade
    ? ["welcome"]
    : Platform.OS === "web"
      ? WEB_STEPS
      : NATIVE_STEPS;
  const devMicMode = useMemo(() => resolveDevOnboardingMicMode(), []);
  const initialMicStatus: OnboardingMicStatus =
    devMicMode === "granted" || devMicMode === "denied" ? devMicMode : "idle";
  const [stepIndex, setStepIndex] = useState(0);
  const [legalAccepted, setLegalAccepted] = useState(Boolean(existingPrefs.legalAcceptedAt));
  const [micStatus, setMicStatus] = useState<OnboardingMicStatus>(initialMicStatus);
  const [micCanAskAgain, setMicCanAskAgain] = useState<boolean>(true);
  const [profile, setProfile] = useState<LearnerProfile>("beginner");
  const [autoPlay, setAutoPlay] = useState(false);

  const currentStep = steps[stepIndex] ?? "profile";

  useEffect(() => {
    if (isLegalOnlyUpgrade || Platform.OS === "web" || devMicMode !== "system") return;
    let active = true;
    getRecordingPermissionsAsync()
      .then((perm) => {
        if (!active) return;
        if (perm.granted) {
          setMicStatus("granted");
          setMicCanAskAgain(true);
        } else if (!perm.canAskAgain) {
          setMicStatus("denied");
          setMicCanAskAgain(false);
        }
      })
      .catch(() => {
        // Keep idle state if permission check is unavailable.
      });
    return () => {
      active = false;
    };
  }, [devMicMode, isLegalOnlyUpgrade]);

  useEffect(() => {
    if (isLegalOnlyUpgrade || Platform.OS === "web" || devMicMode !== "system") return;
    if (micStatus !== "denied") return;
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active") return;
      getRecordingPermissionsAsync()
        .then((perm) => {
          if (perm.granted) {
            setMicStatus("granted");
            setMicCanAskAgain(true);
          } else {
            setMicCanAskAgain(perm.canAskAgain);
          }
        })
        .catch(() => {
          // Keep current state if re-check fails.
        });
    });
    return () => {
      sub.remove();
    };
  }, [devMicMode, isLegalOnlyUpgrade, micStatus]);

  const handleOpenMicSettings = () => {
    if (Platform.OS === "web") return;
    void Linking.openSettings().catch(() => {
      // Ignore failures when the OS settings screen cannot be opened.
    });
  };

  const openLegalUrl = (url: string) => {
    void Linking.openURL(url).catch((err) => {
      console.warn("Failed to open legal URL:", err);
    });
  };

  const persistLegalConsent = () => {
    studyContentRepository.saveOnboardingPreferences({
      legalAcceptedAt: new Date().toISOString(),
      legalVersion: LEGAL_VERSION,
    });
    const store = useAppStore.getState();
    store.setLegalAccepted(true);
    syncSentryActivation(true, store.crashReportingEnabled);
  };

  const saveAndNavigate = (
    selectedProfile: LearnerProfile,
    selectedAutoPlay: boolean,
    destination: "lesson" | "placement" | "dashboard"
  ) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const speakingByDefault = selectedProfile !== "heritage";
    studyContentRepository.saveOnboardingPreferences({
      completed: true,
      learnerProfile: selectedProfile,
      scriptAutoPlayAudio: selectedAutoPlay,
      scriptSpeakingEnabled: speakingByDefault,
    });
    setScriptAutoPlayAudio(selectedAutoPlay);
    setScriptSpeakingEnabled(speakingByDefault);

    if (destination === "placement") {
      router.replace("/alphabet/exam?mode=placement" as any);
      return;
    }
    if (destination === "lesson") {
      router.replace("/alphabet/lesson/script_01_letters_a?skipBriefing=1" as any);
      return;
    }
    router.replace("/(tabs)" as any);
  };

  const advanceStep = () => {
    setStepIndex((prev) => Math.min(steps.length - 1, prev + 1));
  };

  const handleSkip = () => {
    if (currentStep === "welcome") return;
    saveAndNavigate("beginner", false, "dashboard");
  };

  const handleRequestMicrophone = async () => {
    if (micStatus === "requesting") return;
    Haptics.selectionAsync();
    setMicStatus("requesting");
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (perm.granted) {
        setMicStatus("granted");
        setMicCanAskAgain(true);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        advanceStep();
        return;
      }
      setMicStatus("denied");
      setMicCanAskAgain(perm.canAskAgain);
    } catch {
      setMicStatus("denied");
    }
  };

  const handlePrimaryAction = () => {
    if (currentStep === "welcome") {
      if (!legalAccepted) return;
      Haptics.selectionAsync();
      persistLegalConsent();
      if (isLegalOnlyUpgrade) {
        router.replace("/(tabs)" as any);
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
      Haptics.selectionAsync();
      advanceStep();
      return;
    }

    Haptics.selectionAsync();
    saveAndNavigate(profile, autoPlay, profile === "reader" ? "placement" : "lesson");
  };

  const handleBack = () => {
    if (stepIndex === 0) return;
    Haptics.selectionAsync();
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
    return profile === "reader" ? "Start leestest" : "Start mijn eerste les";
  })();

  const showMicSecondarySkip =
    currentStep === "microphone" && (micStatus === "idle" || micStatus === "requesting");

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <View style={styles.topRow}>
        <View style={styles.topSideLeft}>
          {stepIndex > 0 && (
            <Pressable onPress={handleBack} hitSlop={10} accessibilityLabel="Vorige stap">
              <ArrowLeft size={22} color={theme.textPrimary} />
            </Pressable>
          )}
        </View>

        {steps.length > 1 && (
          <View style={styles.dotsCenterOverlay} pointerEvents="none">
            <View style={styles.dotsRow}>
              {steps.map((stepKey, idx) => (
                <View
                  key={stepKey}
                  style={[
                    styles.dot,
                    {
                      backgroundColor: idx <= stepIndex ? theme.primary : theme.border,
                      width: idx === stepIndex ? 24 : 8,
                    },
                  ]}
                />
              ))}
            </View>
          </View>
        )}

        <View style={styles.topSideRight}>
          {currentStep !== "welcome" && (
            <Pressable onPress={handleSkip} hitSlop={10} accessibilityRole="button">
              <Text style={[styles.skipText, { color: theme.textSecondary }]}>Overslaan</Text>
            </Pressable>
          )}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {currentStep === "welcome" && (
          <OnboardingWelcomeStep
            theme={theme}
            legalAccepted={legalAccepted}
            onToggleLegal={() => {
              Haptics.selectionAsync();
              setLegalAccepted((prev) => !prev);
            }}
            onOpenPrivacy={() => openLegalUrl(LEGAL_URLS.privacyPolicy)}
            onOpenTerms={() => openLegalUrl(LEGAL_URLS.termsOfUse)}
          />
        )}

        {currentStep === "microphone" && (
          <OnboardingMicStep
            theme={theme}
            micStatus={micStatus}
            canAskAgain={micCanAskAgain}
            onOpenSettings={handleOpenMicSettings}
          />
        )}

        {currentStep === "profile" && (
          <OnboardingProfileStep
            theme={theme}
            profile={profile}
            autoPlay={autoPlay}
            onSelectProfile={(nextProfile) => {
              Haptics.selectionAsync();
              setProfile(nextProfile);
            }}
            onToggleAutoPlay={() => {
              Haptics.selectionAsync();
              setAutoPlay((prev) => !prev);
            }}
          />
        )}
      </ScrollView>

      <View style={styles.bottomDock}>
        <Pressable
          onPress={handlePrimaryAction}
          disabled={isPrimaryDisabled}
          accessibilityRole="button"
          accessibilityState={{ disabled: isPrimaryDisabled }}
          style={({ pressed }) => [
            styles.primaryBtn,
            {
              backgroundColor: isPrimaryDisabled ? theme.border : theme.primary,
              opacity: pressed && !isPrimaryDisabled ? 0.86 : 1,
            },
          ]}
        >
          {currentStep === "microphone" && micStatus === "idle" && (
            <Mic size={17} color="#FFFFFF" />
          )}
          <Text
            style={[
              styles.primaryBtnText,
              { color: isPrimaryDisabled ? theme.textSecondary : "#FFFFFF" },
            ]}
          >
            {ctaLabel}
          </Text>
          {!(currentStep === "microphone" && micStatus === "idle") && (
            <ArrowRight size={17} color={isPrimaryDisabled ? theme.textSecondary : "#FFFFFF"} />
          )}
        </Pressable>

        {showMicSecondarySkip && (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              advanceStep();
            }}
            accessibilityRole="button"
            style={styles.secondaryBtn}
          >
            <Text style={[styles.secondaryBtnText, { color: theme.textSecondary }]}>
              Niet nu, stil oefenen
            </Text>
          </Pressable>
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
  topSideLeft: { minWidth: 64, alignItems: "flex-start" },
  topSideRight: { minWidth: 64, alignItems: "flex-end" },
  dotsCenterOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  dotsRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { height: 8, borderRadius: 4 },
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
  bottomDock: {
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 14,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    paddingVertical: 15,
    paddingHorizontal: 20,
    width: "100%",
  },
  primaryBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15 },
  secondaryBtn: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    marginTop: 4,
  },
  secondaryBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
  },
});
