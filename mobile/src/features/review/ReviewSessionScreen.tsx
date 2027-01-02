import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { VolumeX } from "lucide-react-native";
import type { WordRow } from "../../db/schema";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { SURAYT_FONTS } from "../../theme/typography";
import { suraytAudio } from "../../engine/audio";
import type { AudioPlaybackRate } from "../../engine/useAudioPlaybackState";
import { computeUniqueStepProgressPct } from "../../core/progress/goalGradientModel";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { cleanLatinDisplay } from "../../engine/suraytLinguistics";
import { useAppStore } from "../../store/useAppStore";
import { BottomDock, EmptyStateView, Pill, SessionTopBar } from "@suryoye-ui";
import { SertoTileBuilder } from "../../components/exercises/SertoTileBuilder";
import { PhoneticTypeInput } from "../../components/exercises/PhoneticTypeInput";
import { useKeyboardHeight } from "../../hooks/useKeyboardHeight";
import { useLeaveSession } from "../../hooks/useLeaveSession";
import { useSessionExitGuard } from "../../hooks/useSessionExitGuard";
import { ParadigmQuestionStage } from "../paradigms/components/ParadigmQuestionStage";
import { WritingExerciseStep } from "../writing/components/WritingExerciseStep";
import { buildPrimaryWordWriteTarget } from "../writing/engine/writingTargetBuilder";
import { AudioPromptCard } from "../quiz/components/AudioPromptCard";
import { QuizOptionList } from "../quiz/components/QuizOptionList";
import { QuizFeedbackDock } from "../quiz/components/QuizFeedbackDock";
import {
  resolveQuizFeedbackSolution,
  resolveScriptReviewSolution,
} from "../quiz/model/quizFeedbackSolution";
import { SessionMutedPill } from "../quiz/components/SessionTopBarPills";
import { WordQuizStimulus } from "../quiz/components/WordQuizStimulus";
import { getWordQuizPromptLabel } from "../quiz/model/quizPromptLabels";
import { ReviewSummaryView } from "./components/ReviewSummaryView";
import { ScriptReviewPromptCard } from "./components/ScriptReviewPromptCard";
import { isParadigmReviewStep, isScriptReviewStep } from "./model/reviewBatchBuilder";
import { parseMissedWordIds, parseReviewSessionMode } from "./model/reviewSessionRoute";
import { useReviewSessionController } from "./hooks/useReviewSessionController";

export default function ReviewSessionScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{
    mode?: string;
    silent?: string;
    words?: string;
    from?: string;
  }>();

  const mode = parseReviewSessionMode(params.mode);
  const persistedSilentMode = useAppStore((s) => s.reviewSilentMode);
  const scriptMode = useAppStore((s) => s.scriptMode);
  const silentMode =
    params.silent === "1" ? true : params.silent === "0" ? false : persistedSilentMode;

  const handleBack = useCallback(() => {
    navigateBackOrReplace(router, "/(tabs)/review");
  }, [router]);

  const missedWordIds = useMemo(() => parseMissedWordIds(params.words), [params.words]);
  const ctrl = useReviewSessionController(mode, silentMode, missedWordIds);

  // The lesson summary confirms the result itself. A new level and the streak screen come first.
  const returnsToLesson = params.from === "lesson" && ctrl.isCompleted;
  const isCovered = useAppStore((s) => s.showLevelUpModal || s.activeStreakMoment !== null);
  const hasReturnedRef = useRef(false);
  useEffect(() => {
    if (!returnsToLesson || isCovered || hasReturnedRef.current) return;
    hasReturnedRef.current = true;
    handleBack();
  }, [returnsToLesson, isCovered, handleBack]);

  const leaveSession = useLeaveSession(
    ctrl.hasSessionProgress ? ctrl.sessionSoFar : null,
    handleBack
  );
  const exitGuard = useSessionExitGuard({
    enabled: ctrl.hasSessionProgress,
    title: "Oefening stoppen?",
    message: ctrl.exitMessage,
    onConfirmExit: leaveSession,
  });
  const [isDrawing, setIsDrawing] = useState(false);
  const activeWriteWord =
    ctrl.currentStep &&
    !isScriptReviewStep(ctrl.currentStep) &&
    !isParadigmReviewStep(ctrl.currentStep) &&
    ctrl.currentStep.type === "word_write"
      ? ctrl.currentStep.word
      : null;
  const activeWriteTarget = useMemo(
    () => buildPrimaryWordWriteTarget(activeWriteWord),
    [activeWriteWord]
  );
  const { keyboardLiftStyle, isKeyboardVisible, onContainerLayout, containerRef } =
    useKeyboardHeight();

  if (returnsToLesson) {
    return <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} />;
  }

  if (ctrl.isCompleted) {
    return (
      <ReviewSummaryView
        mode={mode}
        cardCount={ctrl.initialCardCount}
        wordCount={ctrl.initialWordCount}
        scriptCount={ctrl.initialScriptCount}
        paradigmCount={ctrl.initialParadigmCount}
        accuracy={ctrl.accuracy}
        sessionXp={ctrl.sessionXp}
        remainingWordDueCount={ctrl.remainingWordDueCount}
        remainingScriptDueCount={ctrl.remainingScriptDueCount}
        remainingParadigmDueCount={ctrl.remainingParadigmDueCount}
        onNextRound={ctrl.startNewRound}
        onFinish={handleBack}
      />
    );
  }

  const currentStep = ctrl.currentStep;
  const scriptStep = currentStep && isScriptReviewStep(currentStep) ? currentStep : null;
  const paradigmStep = currentStep && isParadigmReviewStep(currentStep) ? currentStep : null;
  const isScriptStep = Boolean(scriptStep);
  const isParadigmStep = Boolean(paradigmStep);
  const isTypingStep =
    currentStep &&
    ((!isScriptStep && !isParadigmStep && currentStep.type === "nl_to_surayt_type") ||
      (isParadigmStep && paradigmStep?.question.questionType === "latin_type"));
  if (!currentStep) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top", "bottom"]}
      >
        <EmptyStateView
          message={
            mode === "missed"
              ? "Er zijn geen fouten om te oefenen."
              : "Geen woorden klaar om te oefenen."
          }
          actionVariant="growth"
          onAction={handleBack}
        />
      </SafeAreaView>
    );
  }

  const progressPct = computeUniqueStepProgressPct(ctrl.resolvedCardCount, ctrl.initialCardCount);
  const reps = currentStep.repetitions ?? 0;
  const playWordByHand = (word: WordRow, playbackRate: AudioPlaybackRate) => {
    ctrl.markManualPlay();
    suraytAudio.playPronunciation(word.id, word.audioUrl, playbackRate, word.audioAltUrl);
  };

  const promptLabel = isScriptReviewStep(currentStep)
    ? currentStep.promptTitleNl
    : isParadigmReviewStep(currentStep)
      ? ""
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
          <SessionTopBar
            progressPct={progressPct}
            onClose={exitGuard.requestExit}
            closeAccessibilityLabel="Sluiten"
            rightSlot={silentMode ? <VolumeX size={16} color={theme.textMuted} /> : undefined}
            statusStrip={
              ctrl.writingMutedForSession ? (
                <SessionMutedPill channel="writing" onUnmute={ctrl.handleUnmuteWritingSession} />
              ) : undefined
            }
          />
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
          {!isParadigmStep && (
            <Text style={[styles.promptLabel, { color: theme.textSecondary }]}>{promptLabel}</Text>
          )}

          {paradigmStep && (
            <ParadigmQuestionStage
              entry={paradigmStep.entry}
              step={paradigmStep.question}
              feedback={ctrl.paradigmFeedback}
              scriptMode={scriptMode}
              isKeyboardVisible={isKeyboardVisible}
              theme={theme}
              siblingContext={paradigmStep.siblingContext}
              contextPillLabel={`Rijtje: ${paradigmStep.entry.paradigm.nameNl} (${paradigmStep.groupIndex + 1}/${paradigmStep.groupSize})`}
              onSubmitAnswer={ctrl.handleParadigmAnswer}
            />
          )}

          {scriptStep && (
            <ScriptReviewPromptCard step={scriptStep} onManualPlay={ctrl.markManualPlay} />
          )}

          {!isScriptStep && !isParadigmStep && currentStep.type === "serto_tile_build" && (
            <SertoTileBuilder
              key={currentStep.stepKey}
              word={currentStep.word}
              disabled={ctrl.isAnswered}
              onSubmit={ctrl.handleTileSubmit}
            />
          )}

          {!isScriptStep && !isParadigmStep && currentStep.type === "word_write" && activeWriteTarget && (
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
              onCheckAnswered={ctrl.handleCheckAnswered}
              onComplete={ctrl.handleWritingComplete}
              onSkipWritingSession={ctrl.handleSkipWritingSession}
              onDrawingStateChange={setIsDrawing}
            />
          )}

          {!isScriptStep && !isParadigmStep && currentStep.type === "nl_to_surayt_type" && (
            <PhoneticTypeInput
              key={currentStep.stepKey}
              word={currentStep.word}
              disabled={ctrl.isAnswered}
              isKeyboardVisible={isKeyboardVisible}
              onSubmit={ctrl.handleTypingSubmit}
            />
          )}

          {!isParadigmStep && currentStep.options.length > 0 && (
            <View>
              {currentStep.type === "surayt_to_nl" && (
                <WordQuizStimulus
                  mode="surayt_to_nl"
                  scriptContext="follow_preference"
                  word={currentStep.word}
                  repetitions={reps}
                  latinHintRevealed={ctrl.latinHintRevealed}
                  onRevealLatinHint={ctrl.revealLatinHint}
                  onPlayAudio={silentMode ? undefined : () => playWordByHand(currentStep.word, 1.0)}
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
                  itemId={currentStep.word.id}
                  onPlayNormal={() => playWordByHand(currentStep.word, 1.0)}
                  onPlaySlow={() => playWordByHand(currentStep.word, 0.75)}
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

        {isParadigmStep && paradigmStep && ctrl.paradigmFeedback && (
          <BottomDock>
            <QuizFeedbackDock
              isCorrect={ctrl.paradigmFeedback.isCorrect}
              isRetry={Boolean(paradigmStep.isRetry)}
              earnedXp={ctrl.paradigmFeedback.isCorrect ? 5 : 0}
              feedbackNote={
                ctrl.paradigmFeedback.isCorrect && ctrl.paradigmFeedback.verdict === "almost"
                  ? { verdictNl: "Bijna exact!" }
                  : null
              }
              solution={
                ctrl.paradigmFeedback.isCorrect
                  ? null
                  : {
                      serto: paradigmStep.question.targetForm.suraytSerto,
                      latin: cleanLatinDisplay(paradigmStep.question.targetForm.suraytLat),
                      mode: scriptMode === "latin_only" ? "latin_only" : "dual",
                    }
              }
              onNext={ctrl.handleNext}
            />
          </BottomDock>
        )}

        {!isParadigmStep && !isParadigmReviewStep(currentStep) && ctrl.isAnswered && (
          <BottomDock>
            <QuizFeedbackDock
              isCorrect={Boolean(ctrl.isLastCorrect)}
              isRetry={Boolean(currentStep.isRetry)}
              earnedXp={ctrl.lastEarnedXp}
              feedbackNote={ctrl.feedbackNote}
              solution={
                isScriptReviewStep(currentStep)
                  ? resolveScriptReviewSolution(currentStep)
                  : resolveQuizFeedbackSolution(currentStep, scriptMode)
              }
              onNext={ctrl.handleNext}
            />
          </BottomDock>
        )}
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  outer: { flex: 1 },
  topBar: {
    ...centeredContentStyle,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  stageContent: {
    ...centeredContentStyle,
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
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    textAlign: "center",
    marginBottom: 16,
  },
});
