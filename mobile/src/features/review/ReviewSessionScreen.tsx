import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { PenOff, VolumeX, X } from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { suraytAudio } from "../../engine/audio";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { cleanLatinDisplay } from "../../engine/suraytLinguistics";
import { useAppStore } from "../../store/useAppStore";
import { EmptyStateView } from "../../components/suryoye-ui/EmptyStateView";
import { Pill } from "../../components/suryoye-ui/Pill";
import { SmoothProgressBar } from "../../components/suryoye-ui/SmoothProgressBar";
import { SertoTileBuilder } from "../../components/exercises/SertoTileBuilder";
import { PhoneticTypeInput } from "../../components/exercises/PhoneticTypeInput";
import { useKeyboardHeight } from "../../hooks/useKeyboardHeight";
import { useSessionExitGuard } from "../../hooks/useSessionExitGuard";
import { WritingExerciseStep } from "../writing/components/WritingExerciseStep";
import { buildPrimaryWordWriteTarget } from "../writing/engine/writingTargetBuilder";
import { AudioPromptCard } from "../quiz/components/AudioPromptCard";
import { QuizOptionList } from "../quiz/components/QuizOptionList";
import { QuizFeedbackDock } from "../quiz/components/QuizFeedbackDock";
import { resolveQuizFeedbackContext } from "../quiz/model/quizScriptDisplay";
import { WordQuizStimulus } from "../quiz/components/WordQuizStimulus";
import { getWordQuizPromptLabel } from "../quiz/model/quizPromptLabels";
import { computeQuizProgressPct } from "../quiz/sessions/BaseQuizSession";
import { ReviewSummaryView } from "./components/ReviewSummaryView";
import { ScriptReviewPromptCard } from "./components/ScriptReviewPromptCard";
import { isScriptReviewStep } from "./model/reviewBatchBuilder";
import { ReviewSessionMode, useReviewSessionController } from "./hooks/useReviewSessionController";

export default function ReviewSessionScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string; silent?: string }>();

  const mode: ReviewSessionMode =
    params.mode === "struggle" ? "struggle" : params.mode === "early" ? "early" : "due";
  const persistedSilentMode = useAppStore((s) => s.reviewSilentMode);
  const silentMode =
    params.silent === "1" ? true : params.silent === "0" ? false : persistedSilentMode;

  const handleBack = useCallback(() => {
    navigateBackOrReplace(router, "/(tabs)/review");
  }, [router]);

  const ctrl = useReviewSessionController(mode, silentMode);
  const exitGuard = useSessionExitGuard({
    enabled: ctrl.hasSessionProgress,
    title: "Oefening stoppen?",
    message: ctrl.exitMessage,
    onConfirmExit: handleBack,
  });
  const [isDrawing, setIsDrawing] = useState(false);
  const activeWriteWord =
    ctrl.currentStep &&
    !isScriptReviewStep(ctrl.currentStep) &&
    ctrl.currentStep.type === "word_write"
      ? ctrl.currentStep.word
      : null;
  const activeWriteTarget = useMemo(
    () => buildPrimaryWordWriteTarget(activeWriteWord),
    [activeWriteWord]
  );
  const { keyboardLiftStyle, isKeyboardVisible, onContainerLayout, containerRef } =
    useKeyboardHeight();

  if (ctrl.isCompleted) {
    return (
      <ReviewSummaryView
        mode={mode}
        cardCount={ctrl.initialCardCount}
        wordCount={ctrl.initialWordCount}
        scriptCount={ctrl.initialScriptCount}
        accuracy={ctrl.accuracy}
        sessionXp={ctrl.sessionXp}
        remainingWordDueCount={ctrl.remainingWordDueCount}
        remainingScriptDueCount={ctrl.remainingScriptDueCount}
        onNextRound={ctrl.startNewRound}
        onFinish={handleBack}
      />
    );
  }

  const currentStep = ctrl.currentStep;
  const scriptStep = currentStep && isScriptReviewStep(currentStep) ? currentStep : null;
  const isScriptStep = Boolean(scriptStep);
  const isTypingStep = currentStep && !isScriptStep && currentStep.type === "nl_to_surayt_type";
  if (!currentStep) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top", "bottom"]}
      >
        <EmptyStateView
          message="Geen woorden klaar om te oefenen."
          actionVariant="growth"
          onAction={handleBack}
        />
      </SafeAreaView>
    );
  }

  const progressPct = computeQuizProgressPct(
    ctrl.currentIdx,
    ctrl.steps.length,
    ctrl.isAnswered,
    5
  );
  const reps = currentStep.repetitions ?? 0;

  const promptLabel = isScriptReviewStep(currentStep)
    ? currentStep.promptTitleNl
    : getWordQuizPromptLabel({
        type: currentStep.type,
        useUnvocalizedSerto: Boolean(currentStep.useUnvocalizedSerto),
      });

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={isKeyboardVisible ? ["top"] : ["top", "bottom"]}
    >
      <Animated.View
        ref={containerRef}
        collapsable={false}
        style={[styles.outer, keyboardLiftStyle]}
        onLayout={onContainerLayout}
      >
        <View style={styles.topBar}>
          <Pressable
            onPress={exitGuard.requestExit}
            hitSlop={10}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Sluiten"
          >
            <X size={22} color={theme.textSecondary} />
          </Pressable>

          <SmoothProgressBar
            progressPct={progressPct}
            trackColor={theme.surface}
            fillColor={theme.olive}
            height={8}
          />

          <View style={styles.topRightMeta}>
            {ctrl.writingMutedForSession && (
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  ctrl.handleUnmuteWritingSession();
                }}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Schrijven weer aanzetten"
              >
                <PenOff size={14} color={theme.textMuted} />
              </Pressable>
            )}
            {silentMode && <VolumeX size={14} color={theme.textMuted} />}
            <Text style={[styles.counter, { color: theme.textMuted }]}>
              {ctrl.currentIdx + 1}/{ctrl.steps.length}
            </Text>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.stageContent,
            (isTypingStep || isKeyboardVisible) && styles.stageContentTopAnchored,
          ]}
          showsVerticalScrollIndicator={isKeyboardVisible}
          keyboardShouldPersistTaps="handled"
          scrollEnabled={!isDrawing}
        >
          {currentStep.isRetry && (
            <Pill label="Nog een keer proberen" tone="gold" size="sm" style={styles.retryBadge} />
          )}
          <Text style={[styles.promptLabel, { color: theme.textSecondary }]}>{promptLabel}</Text>

          {scriptStep && <ScriptReviewPromptCard step={scriptStep} silentMode={silentMode} />}

          {!isScriptStep && currentStep.type === "serto_tile_build" && (
            <SertoTileBuilder
              key={currentStep.stepKey}
              word={currentStep.word}
              disabled={ctrl.isAnswered}
              onSubmit={ctrl.handleTileSubmit}
            />
          )}

          {!isScriptStep && currentStep.type === "word_write" && activeWriteTarget && (
            <WritingExerciseStep
              key={currentStep.stepKey}
              target={activeWriteTarget}
              stage={currentStep.writingStage ?? "guided"}
              promptTitleNl={currentStep.word.translationNl}
              promptSubtitleNl={cleanLatinDisplay(currentStep.word.suraytLat)}
              hideSubtitleInFreehand
              audioItemId={currentStep.word.id}
              audioUrl={currentStep.word.audioUrl}
              audioAltUrl={currentStep.word.audioAltUrl}
              silentMode={silentMode}
              disabled={ctrl.isAnswered}
              onComplete={ctrl.handleWritingComplete}
              onSkipWritingSession={ctrl.handleSkipWritingSession}
              onDrawingStateChange={setIsDrawing}
            />
          )}

          {!isScriptStep && currentStep.type === "nl_to_surayt_type" && (
            <PhoneticTypeInput
              key={currentStep.stepKey}
              word={currentStep.word}
              disabled={ctrl.isAnswered}
              onSubmit={ctrl.handleTypingSubmit}
            />
          )}

          {currentStep.options.length > 0 && (
            <View>
              {currentStep.type === "surayt_to_nl" && (
                <WordQuizStimulus
                  mode="surayt_to_nl"
                  scriptContext="follow_preference"
                  word={currentStep.word}
                  repetitions={reps}
                  latinHintRevealed={ctrl.latinHintRevealed}
                  onRevealLatinHint={() => ctrl.setLatinHintRevealed(true)}
                  onPlayAudio={
                    silentMode
                      ? undefined
                      : () =>
                          suraytAudio.playPronunciation(
                            currentStep.word.id,
                            currentStep.word.audioUrl,
                            1.0
                          )
                  }
                />
              )}

              {currentStep.type === "serto_only_to_nl" && (
                <WordQuizStimulus
                  mode="serto_only_to_nl"
                  scriptContext="force_serto"
                  word={currentStep.word}
                  useUnvocalizedSerto={currentStep.useUnvocalizedSerto}
                />
              )}

              {currentStep.type === "audio_only" && (
                <AudioPromptCard
                  onPlayNormal={() =>
                    suraytAudio.playPronunciation(
                      currentStep.word.id,
                      currentStep.word.audioUrl,
                      1.0
                    )
                  }
                  onPlaySlow={() =>
                    suraytAudio.playPronunciation(
                      currentStep.word.id,
                      currentStep.word.audioUrl,
                      0.75
                    )
                  }
                />
              )}

              <QuizOptionList
                options={currentStep.options}
                isAnswered={ctrl.isAnswered}
                selectedOptionId={ctrl.selectedOptionId}
                onSelect={ctrl.handleSelectOption}
              />
            </View>
          )}
        </ScrollView>

        {ctrl.isAnswered && (
          <View
            style={[
              styles.bottomDock,
              { borderTopColor: theme.border, backgroundColor: theme.background },
            ]}
          >
            <QuizFeedbackDock
              isCorrect={Boolean(ctrl.isLastCorrect)}
              isRetry={Boolean(currentStep.isRetry)}
              earnedXp={ctrl.lastEarnedXp}
              feedbackNote={ctrl.feedbackNote}
              word={isScriptReviewStep(currentStep) ? undefined : currentStep.word}
              scriptCorrectAnswer={
                isScriptReviewStep(currentStep)
                  ? {
                      serto: currentStep.correctSerto,
                      sound: currentStep.correctSound,
                      nameLat: currentStep.correctNameLat,
                    }
                  : undefined
              }
              scriptContext={resolveQuizFeedbackContext(
                currentStep.type,
                isScriptReviewStep(currentStep)
              )}
              prefixLabel="Juist: "
              onNext={ctrl.handleNext}
            />
          </View>
        )}
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  outer: { flex: 1, ...centeredContentStyle },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 12,
  },
  closeBtn: { padding: 4 },
  topRightMeta: { flexDirection: "row", alignItems: "center", gap: 5 },
  counter: { fontSize: 12, fontFamily: "NotoSans-Bold" },
  stageContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  stageContentTopAnchored: {
    justifyContent: "flex-start",
    paddingTop: 12,
    paddingBottom: 28,
  },
  retryBadge: {
    alignSelf: "center",
    marginBottom: 8,
  },
  promptLabel: {
    fontFamily: "NotoSans-Bold",
    fontSize: 13,
    textAlign: "center",
    marginBottom: 16,
  },
  bottomDock: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    borderTopWidth: 1,
    minHeight: 74,
    justifyContent: "center",
  },
});
