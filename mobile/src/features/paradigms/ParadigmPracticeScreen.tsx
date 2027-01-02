import React, { useCallback } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  BottomDock,
  EmptyStateView,
  SessionTopBar,
  SuryoyeButton,
} from "@suryoye-ui";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { cleanLatinDisplay } from "../../engine/suraytLinguistics";
import { useKeyboardHeight } from "../../hooks/useKeyboardHeight";
import { useLeaveSession } from "../../hooks/useLeaveSession";
import { useSessionExitGuard } from "../../hooks/useSessionExitGuard";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { SURAYT_FONTS } from "../../theme/typography";
import { QuizFeedbackDock } from "../quiz/components/QuizFeedbackDock";
import type { AnswerDetail, AnswerNote } from "../quiz/model/quizFeedbackSolution";
import { ParadigmGrammarSheet } from "./components/ParadigmGrammarSheet";
import { ParadigmGrammarStage } from "./components/ParadigmGrammarStage";
import { ParadigmQuestionStage } from "./components/ParadigmQuestionStage";
import { ParadigmSentenceStage } from "./components/ParadigmSentenceStage";
import { ParadigmSpeakStage } from "./components/ParadigmSpeakStage";
import { ParadigmSummaryView } from "./components/ParadigmSummaryView";
import { useParadigmPracticeController } from "./hooks/useParadigmPracticeController";
import { buildErrorContrastRuleNl } from "./model/paradigmGrammarCards";
import { formatParadigmWrongFeedbackNl } from "./model/paradigmLessonBuilder";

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
  const questionFeedbackSolution: AnswerDetail | null =
    step?.kind === "question" && feedback && !feedback.isCorrect
      ? {
          serto: step.targetForm.suraytSerto,
          latin: cleanLatinDisplay(step.targetForm.suraytLat),
          mode: ctrl.scriptMode === "latin_only" ? "latin_only" : "dual",
        }
      : null;
  const questionFeedbackNote: AnswerNote | null =
    feedback?.isCorrect && feedback.verdict === "almost"
      ? { verdictNl: "Bijna exact!" }
      : null;
  const wrongHintLine =
    step?.kind === "question" && feedback && !feedback.isCorrect
      ? [
          feedback.verdict === "wrong_person"
            ? formatParadigmWrongFeedbackNl(
                "wrong_person",
                step.targetForm,
                feedback.matchedOtherForm,
                feedback.matchedOtherTense,
                entry.paradigm.tense
              )
            : null,
          buildErrorContrastRuleNl(
            feedback.matchedOtherForm,
            step.targetForm,
            entry,
            feedback.matchedOtherTense
          ),
        ]
          .filter(Boolean)
          .join(" ")
      : null;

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
                showSerto={showSerto}
              />
            )}

            {step?.kind === "speak" && (
              <ParadigmSpeakStage
                step={step}
                silentMode={ctrl.silentMode}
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

          {ctrl.state.phase === "feedback" && feedback && (
            <BottomDock>
              {wrongHintLine && (
                <Text style={[styles.dockHint, { color: theme.textSecondary }]}>
                  {wrongHintLine}
                </Text>
              )}
              <QuizFeedbackDock
                isCorrect={feedback.isCorrect}
                isRetry={step?.kind === "question" && Boolean(step.isRetry)}
                earnedXp={feedback.isCorrect ? 5 : 0}
                feedbackNote={questionFeedbackNote}
                solution={questionFeedbackSolution}
                onNext={ctrl.handleNext}
              />
            </BottomDock>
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
  dockHint: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 6,
  },
});
