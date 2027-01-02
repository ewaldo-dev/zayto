import React, { useCallback, useRef } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { BottomDock, EmptyStateView, SessionTopBar, SuryoyeButton } from "@suryoye-ui";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { useKeyboardHeight } from "../../hooks/useKeyboardHeight";
import { useLeaveSession } from "../../hooks/useLeaveSession";
import { useSessionExitGuard } from "../../hooks/useSessionExitGuard";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { SessionUnsavedView } from "../post-session/components/SessionUnsavedView";
import { ParadigmFeedbackDock } from "./components/ParadigmFeedbackDock";
import { ParadigmGrammarSheet } from "./components/ParadigmGrammarSheet";
import { ParadigmGrammarStage } from "./components/ParadigmGrammarStage";
import { ParadigmQuestionStage } from "./components/ParadigmQuestionStage";
import { ParadigmSentenceStage } from "./components/ParadigmSentenceStage";
import { ParadigmSpeakStage } from "./components/ParadigmSpeakStage";
import { ParadigmSummaryView } from "./components/ParadigmSummaryView";
import { useParadigmPracticeController } from "./hooks/useParadigmPracticeController";

export default function ParadigmPracticeScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const paradigmId = typeof params.id === "string" ? params.id : undefined;

  const ctrl = useParadigmPracticeController(paradigmId);
  const { keyboardLiftStyle, isKeyboardVisible, onContainerLayout, containerRef } =
    useKeyboardHeight();

  const handleExit = useCallback(() => {
    navigateBackOrReplace(router, "/(tabs)/dictionary");
  }, [router]);

  /** A second tap during the transition would go back twice. */
  const isLeavingUnsavedRef = useRef(false);
  const leaveUnsavedOnce = useCallback(() => {
    if (isLeavingUnsavedRef.current) return;
    isLeavingUnsavedRef.current = true;
    handleExit();
  }, [handleExit]);

  const leaveSession = useLeaveSession(ctrl.sessionSoFar, handleExit);
  const exitGuard = useSessionExitGuard({
    enabled: ctrl.hasProgress && ctrl.state.phase !== "completed",
    title: "Oefening stoppen?",
    message: "Je voortgang voor dit rijtje wordt pas opgeslagen als je de les afrondt.",
    onConfirmExit: leaveSession,
  });

  if (!ctrl.plan) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top", "bottom"]}
      >
        <EmptyStateView
          message="Dit rijtje is nog niet compleet om te oefenen."
          actionLabel="Terug"
          onAction={handleExit}
        />
      </SafeAreaView>
    );
  }

  const { entry } = ctrl.plan;
  const showSerto = ctrl.scriptMode !== "latin_only";

  if (ctrl.state.phase === "completed") {
    if (ctrl.isSaveFailed) {
      return (
        <SessionUnsavedView
          isSaving={ctrl.isSaving}
          onRetry={ctrl.retrySave}
          onLeave={leaveUnsavedOnce}
        />
      );
    }
    // Empty for the moment in which the result is stored
    if (!ctrl.savedResult) {
      return <View style={[styles.safeArea, { backgroundColor: theme.background }]} />;
    }
    return (
      <ParadigmSummaryView
        entry={entry}
        {...ctrl.savedResult}
        isEarned={ctrl.lessonOutcome.isEarned}
        sessionXp={ctrl.sessionXp}
        showSerto={showSerto}
        onDone={handleExit}
      />
    );
  }

  const step = ctrl.currentStep;
  const feedback = ctrl.state.feedback;
  const lastBeatLabelNl =
    ctrl.state.steps[ctrl.state.currentIndex + 1]?.kind === "sentence"
      ? "Hoor het in een zin"
      : "Oefen deze vormen";

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={isKeyboardVisible ? ["top"] : ["top", "bottom"]}
    >
      <View ref={containerRef} onLayout={onContainerLayout} style={styles.flex}>
        <View style={styles.topBar}>
          <SessionTopBar
            progressPct={ctrl.progressPct}
            onClose={exitGuard.requestExit}
            closeAccessibilityLabel="Sluiten"
          />
        </View>

        <Animated.View style={[styles.flex, keyboardLiftStyle]}>
          <ScrollView
            contentContainerStyle={[styles.scrollContent, centeredContentStyle]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {step?.kind === "grammar" && (
              <ParadigmGrammarStage
                entry={entry}
                step={step}
                playback={ctrl.grammarPlayback}
                showSerto={showSerto}
              />
            )}

            {step?.kind === "sentence" && (
              <ParadigmSentenceStage
                step={step}
                allowPresentPrefix={entry.paradigm.tense === "present"}
                isReady={ctrl.isSentenceHeard}
                showSerto={showSerto && ctrl.isSertoOpen(step.sentence.suraytSerto)}
              />
            )}

            {step?.kind === "speak" && (
              <ParadigmSpeakStage
                step={step}
                silentMode={ctrl.silentMode}
                scriptMode={ctrl.scriptMode}
                onCheckAnswered={ctrl.handleSpeakCheckAnswered}
                onComplete={ctrl.handleSpeakComplete}
              />
            )}

            {step?.kind === "question" && (
              <ParadigmQuestionStage
                entry={entry}
                step={step}
                feedback={ctrl.state.feedback}
                scriptMode={ctrl.scriptMode}
                silentMode={ctrl.silentMode}
                isKeyboardVisible={isKeyboardVisible}
                theme={theme}
                onOpenCheatSheet={ctrl.grammarCard ? ctrl.handleOpenCheatSheet : undefined}
                onSubmitAnswer={(payload) =>
                  ctrl.handleSubmitAnswer({ type: "SUBMIT_ANSWER", ...payload })
                }
              />
            )}
          </ScrollView>

          {ctrl.state.phase === "grammar" && (
            <BottomDock>
              <SuryoyeButton
                testID="paradigm-grammar-next-btn"
                label={ctrl.grammarPlayback.isLastBeat ? lastBeatLabelNl : "Volgende"}
                variant="primary"
                disabled={!ctrl.grammarPlayback.isReady}
                onPress={ctrl.handleNextGrammar}
              />
            </BottomDock>
          )}

          {ctrl.state.phase === "sentence" && (
            <BottomDock>
              <SuryoyeButton
                testID="paradigm-sentence-next-btn"
                label="Volgende"
                variant="primary"
                disabled={!ctrl.isSentenceHeard}
                onPress={ctrl.handleNext}
              />
            </BottomDock>
          )}

          {ctrl.state.phase === "feedback" && feedback && step?.kind === "question" && (
            <ParadigmFeedbackDock
              entry={entry}
              question={step}
              feedback={feedback}
              scriptMode={ctrl.scriptMode}
              onNext={ctrl.handleNext}
            />
          )}
        </Animated.View>

        {ctrl.grammarCard && (
          <ParadigmGrammarSheet
            visible={ctrl.cheatSheetVisible}
            card={ctrl.grammarCard}
            theme={theme}
            onClose={ctrl.handleCloseCheatSheet}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  topBar: {
    ...centeredContentStyle,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 24,
  },
});
