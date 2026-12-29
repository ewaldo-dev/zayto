import { ComponentRef, useEffect, useRef } from "react";
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, ArrowRight, Mic } from "lucide-react-native";
import { PressableScale, SmoothProgressBar, SuryoyeButton } from "@suryoye-ui";
import { LEGAL_URLS } from "../../core/config/legalUrls";
import { computeOnboardingProgressPct } from "../../core/progress/goalGradientModel";
import { useSuryoyeTheme } from "../../theme/colors";
import { COMPACT_HEIGHT_BREAKPOINT } from "../../theme/layout";
import { SURAYT_FONTS } from "../../theme/typography";
import { OnboardingErrorNotice } from "./components/OnboardingErrorNotice";
import { OnboardingMicStep } from "./components/OnboardingMicStep";
import { OnboardingProfileStep } from "./components/OnboardingProfileStep";
import { OnboardingReadyStep } from "./components/OnboardingReadyStep";
import { OnboardingWelcomeStep } from "./components/OnboardingWelcomeStep";
import {
  ONBOARDING_SAVE_ERROR_MESSAGES,
  useOnboardingController,
} from "./hooks/useOnboardingController";

export default function OnboardingScreen() {
  const theme = useSuryoyeTheme();
  const { height: windowHeight } = useWindowDimensions();
  const isCompactHeight = windowHeight < COMPACT_HEIGHT_BREAKPOINT;
  const ctrl = useOnboardingController(theme);
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
  }, [ctrl.stepIndex]);

  const isPrimaryDisabled =
    (ctrl.currentStep === "welcome" && !ctrl.legalAccepted) ||
    (ctrl.currentStep === "microphone" && ctrl.micStatus === "requesting");

  const ctaLabel = (() => {
    if (ctrl.currentStep === "welcome") return "Akkoord en doorgaan";
    if (ctrl.currentStep === "microphone") {
      if (ctrl.micStatus === "granted") return "Volgende";
      if (ctrl.micStatus === "denied") return "Doorgaan zonder microfoon";
      return "Microfoon inschakelen";
    }
    if (ctrl.currentStep === "profile") return "Volgende";
    return ctrl.profile === "reader" ? "Start leestest" : "Start mijn eerste les";
  })();

  const showMicSecondarySkip =
    ctrl.currentStep === "microphone" &&
    (ctrl.micStatus === "idle" || ctrl.micStatus === "requesting");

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
          {ctrl.stepIndex > 0 && (
            <PressableScale
              onPress={ctrl.handleBack}
              disabled={ctrl.micRequesting}
              accessibilityRole="button"
              accessibilityLabel="Vorige stap"
              style={styles.topActionBtn}
            >
              <ArrowLeft
                size={22}
                color={ctrl.micRequesting ? theme.disabledText : theme.textPrimary}
              />
            </PressableScale>
          )}
        </View>

        {ctrl.steps.length > 1 && (
          <View style={styles.progressCenter}>
            <View style={styles.progressColumn}>
              <Text style={[styles.stepLabel, { color: theme.textSecondary }]}>
                Stap {ctrl.stepIndex + 1} van {ctrl.steps.length}
              </Text>
              <SmoothProgressBar
                fullWidth
                progressPct={computeOnboardingProgressPct(ctrl.stepIndex, ctrl.steps.length)}
                trackColor={theme.surface}
                fillColor={theme.primaryIndicator}
                height={5}
              />
            </View>
          </View>
        )}

        <View style={styles.topSideRight}>
          {ctrl.currentStep !== "welcome" && ctrl.currentStep !== "ready" && (
            <PressableScale
              onPress={ctrl.handleSkip}
              disabled={ctrl.micRequesting}
              accessibilityRole="button"
              style={styles.skipBtn}
            >
              <Text
                style={[
                  styles.skipText,
                  { color: ctrl.micRequesting ? theme.disabledText : theme.textSecondary },
                ]}
              >
                Overslaan
              </Text>
            </PressableScale>
          )}
        </View>
      </View>

      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={[
          styles.scrollContent,
          isCompactHeight && styles.scrollContentCompact,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {ctrl.currentStep === "welcome" && (
          <OnboardingWelcomeStep
            theme={theme}
            compact={isCompactHeight}
            legalAccepted={ctrl.legalAccepted}
            onToggleLegal={ctrl.toggleLegal}
            onOpenPrivacy={() => ctrl.openLegalUrl(LEGAL_URLS.privacyPolicy)}
            onOpenTerms={() => ctrl.openLegalUrl(LEGAL_URLS.termsOfUse)}
          />
        )}

        {ctrl.currentStep === "microphone" && (
          <OnboardingMicStep
            theme={theme}
            compact={isCompactHeight}
            micStatus={ctrl.micStatus}
            canAskAgain={ctrl.mic.canAskAgain}
            onOpenSettings={ctrl.mic.openSettings}
          />
        )}

        {ctrl.currentStep === "profile" && (
          <OnboardingProfileStep
            theme={theme}
            compact={isCompactHeight}
            profile={ctrl.profile}
            onSelectProfile={ctrl.selectProfile}
          />
        )}

        {ctrl.currentStep === "ready" && (
          <OnboardingReadyStep
            theme={theme}
            compact={isCompactHeight}
            profile={ctrl.profile}
            autoPlay={ctrl.autoPlay}
            cloudBackupEnabled={ctrl.cloudBackupEnabled}
            onToggleAutoPlay={ctrl.toggleAutoPlay}
            onToggleCloudBackup={ctrl.toggleCloudBackup}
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
        {ctrl.saveError ? (
          <OnboardingErrorNotice message={ONBOARDING_SAVE_ERROR_MESSAGES[ctrl.saveError]} />
        ) : null}

        <SuryoyeButton
          label={ctaLabel}
          onPress={ctrl.handlePrimaryAction}
          variant="primary"
          disabled={isPrimaryDisabled}
          icon={
            ctrl.currentStep === "microphone" && ctrl.micStatus === "idle" ? (
              <Mic size={17} color={isPrimaryDisabled ? theme.disabledText : theme.onPrimary} />
            ) : undefined
          }
          trailingIcon={
            !(ctrl.currentStep === "microphone" && ctrl.micStatus === "idle") ? (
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
            onPress={ctrl.handleOptSilentOnMicStep}
            disabled={ctrl.micRequesting}
            variant="ghost"
            size="sm"
            haptic="selection"
            style={styles.secondaryBtn}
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
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  topRowCompact: {
    paddingVertical: 4,
  },
  topSideLeft: {
    minWidth: 72,
    alignItems: "flex-start",
    flexShrink: 0,
  },
  topSideRight: {
    minWidth: 72,
    alignItems: "flex-end",
    flexShrink: 0,
  },
  topActionBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  skipBtn: {
    minHeight: 44,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  progressCenter: {
    flex: 1,
    minWidth: 0,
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
});
