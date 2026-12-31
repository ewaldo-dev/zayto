import { ComponentRef, useEffect, useRef } from "react";
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AlertCircle, ArrowLeft, ArrowRight, FileUp, Mic } from "lucide-react-native";
import {
  BottomDock,
  NoticeBox,
  PressableScale,
  SmoothProgressBar,
  SuryoyeButton,
} from "@suryoye-ui";
import { LEGAL_URLS } from "../../core/config/legalUrls";
import { computeOnboardingProgressPct } from "../../core/progress/goalGradientModel";
import { useSuryoyeTheme } from "../../theme/colors";
import { COMPACT_HEIGHT_BREAKPOINT } from "../../theme/layout";
import { SURAYT_FONTS } from "../../theme/typography";
import { RestorePreviewSheet } from "../backup/components/RestorePreviewSheet";
import { NO_FILE_LABEL_NL, RESTORE_FILE_LABEL_NL } from "../backup/model/backupCopy";
import { OnboardingExamLevelStep } from "./components/OnboardingExamLevelStep";
import { OnboardingGoalStep } from "./components/OnboardingGoalStep";
import { OnboardingMicStep } from "./components/OnboardingMicStep";
import { OnboardingProfileStep } from "./components/OnboardingProfileStep";
import { OnboardingReadyStep } from "./components/OnboardingReadyStep";
import { OnboardingRestoreStep } from "./components/OnboardingRestoreStep";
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

  // Only after the new message has been laid out, so the scroll reaches its real bottom.
  const { message: transferMessage } = ctrl.transfer;
  const shownMessageRef = useRef<typeof transferMessage>(null);
  const handleContentSizeChange = () => {
    if (transferMessage && transferMessage !== shownMessageRef.current) {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }
    shownMessageRef.current = transferMessage;
  };

  const isRestoreStep = ctrl.currentStep === "restore";
  const isTransferBusy = ctrl.transfer.busy !== null;
  const isBackDisabled = ctrl.micRequesting || isTransferBusy;

  const isPrimaryDisabled =
    (ctrl.currentStep === "welcome" && !ctrl.legalAccepted) ||
    (ctrl.currentStep === "microphone" && ctrl.micStatus === "requesting");

  const isMicRequestStep = ctrl.currentStep === "microphone" && ctrl.micStatus === "idle";

  const ctaLabel = (() => {
    if (ctrl.currentStep === "welcome") return "Akkoord en doorgaan";
    if (ctrl.currentStep === "microphone") {
      if (ctrl.micStatus === "granted") return "Volgende";
      if (ctrl.micStatus === "denied") return "Doorgaan zonder microfoon";
      return "Microfoon inschakelen";
    }
    if (isRestoreStep) return RESTORE_FILE_LABEL_NL;
    if (ctrl.currentStep === "exam_level") return "Naar Fasetoets 1";
    return ctrl.currentStep === "ready" ? "Start mijn eerste les" : "Volgende";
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
              disabled={isBackDisabled}
              accessibilityRole="button"
              accessibilityLabel="Vorige stap"
              style={styles.topActionBtn}
            >
              <ArrowLeft
                size={22}
                color={isBackDisabled ? theme.disabledText : theme.textPrimary}
              />
            </PressableScale>
          )}
        </View>

        {ctrl.steps.length > 1 && (
          <View style={styles.progressCenter}>
            <SmoothProgressBar
              fullWidth
              progressPct={computeOnboardingProgressPct(ctrl.stepIndex, ctrl.steps.length)}
              trackColor={theme.borderStrong}
              fillColor={theme.primaryIndicator}
              height={6}
              accessibilityLabel={`Stap ${ctrl.stepIndex + 1} van ${ctrl.steps.length}`}
              accessibilityValue={{
                min: 1,
                max: ctrl.steps.length,
                now: ctrl.stepIndex + 1,
              }}
              style={styles.progressBar}
            />
          </View>
        )}

        <View style={styles.topSideRight}>
          {ctrl.currentStep === "profile" && ctrl.startPoint !== "returning" && (
            <PressableScale
              onPress={ctrl.handleSkip}
              disabled={ctrl.micRequesting}
              accessibilityRole="button"
              hitSlop={{ left: 8, right: 8 }}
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
        testID="onboarding-scroll"
        onContentSizeChange={handleContentSizeChange}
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
            startPoint={ctrl.startPoint}
            hasRestoreIssue={ctrl.restoreIssue !== null}
            onSelect={ctrl.selectStartPoint}
          />
        )}

        {isRestoreStep && (
          <OnboardingRestoreStep
            theme={theme}
            compact={isCompactHeight}
            restoreIssue={ctrl.restoreIssue}
            message={transferMessage}
          />
        )}

        {ctrl.currentStep === "goal" && (
          <OnboardingGoalStep
            theme={theme}
            compact={isCompactHeight}
            dailyGoal={ctrl.dailyGoal}
            onDailyGoalChange={ctrl.setDailyGoal}
          />
        )}

        {ctrl.currentStep === "exam_level" && (
          <OnboardingExamLevelStep
            theme={theme}
            compact={isCompactHeight}
            examLevel={ctrl.examLevel}
            onExamLevelChange={ctrl.setExamLevel}
          />
        )}

        {ctrl.currentStep === "ready" && (
          <OnboardingReadyStep theme={theme} compact={isCompactHeight} profile={ctrl.profile} />
        )}
      </ScrollView>

      <BottomDock testID="onboarding-bottom-dock">
        {ctrl.saveError ? (
          <NoticeBox tone="error" live icon={<AlertCircle size={17} color={theme.errorText} />}>
            {ONBOARDING_SAVE_ERROR_MESSAGES[ctrl.saveError]}
          </NoticeBox>
        ) : null}

        <SuryoyeButton
          testID={isRestoreStep ? "onboarding-restore-file" : undefined}
          label={ctaLabel}
          onPress={ctrl.handlePrimaryAction}
          variant="primary"
          disabled={isPrimaryDisabled}
          loading={isTransferBusy}
          icon={isMicRequestStep ? Mic : isRestoreStep ? FileUp : undefined}
          trailingIcon={isMicRequestStep || isRestoreStep ? undefined : ArrowRight}
          style={styles.primaryBtn}
        />

        {showMicSecondarySkip && (
          <SuryoyeButton
            label="Oefen zonder microfoon"
            onPress={ctrl.handleOptSilentOnMicStep}
            disabled={ctrl.micRequesting}
            variant="ghost"
            size="sm"
            haptic="selection"
            style={styles.secondaryBtn}
          />
        )}

        {isRestoreStep && (
          <SuryoyeButton
            label={NO_FILE_LABEL_NL}
            onPress={ctrl.handleNoFile}
            disabled={isTransferBusy}
            variant="ghost"
            size="sm"
            style={styles.secondaryBtn}
          />
        )}
      </BottomDock>

      <RestorePreviewSheet
        preview={ctrl.transfer.preview}
        onConfirm={ctrl.transfer.confirmRestore}
        onClose={ctrl.transfer.cancelRestore}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 44,
    paddingHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 8,
    gap: 8,
  },
  topRowCompact: {
    paddingTop: 8,
    paddingBottom: 4,
  },
  topSideLeft: {
    width: 88,
    alignItems: "flex-start",
    flexShrink: 0,
  },
  topSideRight: {
    width: 88,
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
    alignItems: "center",
    justifyContent: "center",
  },
  progressCenter: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  progressBar: {
    maxWidth: 168,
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
  primaryBtn: {
    width: "100%",
  },
  secondaryBtn: {
    width: "100%",
  },
});
