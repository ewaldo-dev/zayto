import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { EmptyStateView, SessionTopBar } from "@suryoye-ui";
import { computeUniqueStepProgressPct } from "../../core/progress/goalGradientModel";
import { useKeyboardHeight } from "../../hooks/useKeyboardHeight";
import { useLeaveSession } from "../../hooks/useLeaveSession";
import { useSessionExitGuard } from "../../hooks/useSessionExitGuard";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { SessionMutedPill } from "../quiz/components/SessionTopBarPills";
import { buildPrimaryWordWriteTarget } from "../writing/engine/writingTargetBuilder";
import { LessonSummaryView } from "./components/LessonSummaryView";
import { LessonStageView } from "./components/LessonStageView";
import { LessonFooterBar } from "./components/LessonFooterBar";
import { useLessonController } from "./hooks/useLessonController";
import { useMissedWordsPractice } from "./hooks/useMissedWordsPractice";
import { offersMissedWordsPractice, resolveLessonSessionMode } from "./model/lessonCompletionModel";

export default function LessonScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const { id, mode, examKey } = useLocalSearchParams<{
    id: string;
    mode?: string;
    examKey?: string;
  }>();

  const ctrl = useLessonController(id, mode, examKey);
  const offersMissedWords =
    ctrl.isCompleted &&
    Boolean(ctrl.completionResolution) &&
    offersMissedWordsPractice(
      resolveLessonSessionMode(mode, examKey),
      ctrl.completionResolution!.primaryAction.kind
    );
  const missedWords = useMissedWordsPractice(offersMissedWords ? ctrl.missedWords : null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [navigatingKey, setNavigatingKey] = useState<string | null>(null);
  const navigatingRef = useRef(false);
  const summarySessionKey = `${id ?? ""}|${mode ?? ""}|${examKey ?? ""}|${ctrl.isCompleted}`;
  const isNavigating = navigatingKey === summarySessionKey;

  useEffect(() => {
    navigatingRef.current = false;
  }, [summarySessionKey]);

  const safeBack = useCallback(() => {
    navigateBackOrReplace(router, "/(tabs)/learn");
  }, [router]);

  const leaveSession = useLeaveSession(
    ctrl.hasSessionProgress ? ctrl.sessionSoFar : null,
    safeBack
  );
  const exitGuard = useSessionExitGuard({
    enabled: ctrl.hasSessionProgress,
    title: ctrl.exitTitle,
    message: ctrl.exitMessage,
    onConfirmExit: leaveSession,
  });

  const goToLearnPath = useCallback(() => {
    router.replace("/(tabs)/learn");
  }, [router]);
  const activeWriteWord = ctrl.currentStep?.type === "word_write" ? ctrl.currentStep.word : null;
  const activeWriteTarget = useMemo(
    () => buildPrimaryWordWriteTarget(activeWriteWord),
    [activeWriteWord]
  );
  const { keyboardLiftStyle, isKeyboardVisible, onContainerLayout, containerRef } =
    useKeyboardHeight();

  if (ctrl.isCompleted && ctrl.completionResolution) {
    const resolution = ctrl.completionResolution;

    const loadNextRound = async () => {
      try {
        await ctrl.loadRound();
      } finally {
        navigatingRef.current = false;
        setNavigatingKey(null);
      }
    };

    const handlePrimaryAction = async () => {
      if (navigatingRef.current) return;
      navigatingRef.current = true;
      setNavigatingKey(summarySessionKey);

      const { kind, targetRoute } = resolution.primaryAction;
      if (kind === "next_round" || kind === "repeat_refresh" || kind === "repeat_write") {
        await loadNextRound();
        return;
      }
      if (kind === "go_to_learn_path") {
        goToLearnPath();
        return;
      }
      if (kind === "go_back") {
        safeBack();
        return;
      }
      if (targetRoute) {
        router.replace(targetRoute);
        return;
      }
      goToLearnPath();
    };

    const handleExitToPath = () => {
      if (navigatingRef.current) return;
      navigatingRef.current = true;
      setNavigatingKey(summarySessionKey);
      goToLearnPath();
    };

    const handleSecondaryAction = async () => {
      if (navigatingRef.current || !resolution.secondaryAction) return;
      navigatingRef.current = true;
      setNavigatingKey(summarySessionKey);

      const { kind, targetRoute } = resolution.secondaryAction;
      if (kind === "next_round") {
        await loadNextRound();
        return;
      }
      if (targetRoute && (kind === "start_refresh" || kind === "start_exam")) {
        router.replace(targetRoute);
        return;
      }
      if (kind === "go_to_learn_path") {
        goToLearnPath();
        return;
      }
      safeBack();
    };

    return (
      <LessonSummaryView
        resolution={resolution}
        completionSnapshot={ctrl.completionSnapshot}
        isSpeakingCatchUp={ctrl.isSpeakingCatchUpMode}
        wordCount={ctrl.roundData?.batchWords.length ?? 0}
        correctCount={ctrl.firstTryCorrect}
        totalCount={ctrl.firstTryTotal}
        isEarned={ctrl.isEarned}
        sessionXp={ctrl.sessionXp}
        isTransitioning={isNavigating}
        missedWords={missedWords}
        onPrimaryAction={handlePrimaryAction}
        onSecondaryAction={handleSecondaryAction}
        onExitToPath={handleExitToPath}
      />
    );
  }

  if (!ctrl.roundData || ctrl.steps.length === 0) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top", "bottom"]}
      >
        <EmptyStateView message="Geen woorden gevonden voor deze les." onAction={safeBack} />
      </SafeAreaView>
    );
  }

  const step = ctrl.currentStep;
  const isTypingStep = step?.type === "nl_to_surayt_type";
  const isSentenceBuildStep = step?.type === "sentence_build";
  const progressPct = computeUniqueStepProgressPct(ctrl.resolvedStepCount, ctrl.initialStepCount);
  const showMuteStrip =
    ctrl.sessionSpeakingMuted || (ctrl.writingMutedForSession && !ctrl.isWriteTrainingMode);

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={isKeyboardVisible ? ["top"] : ["top", "bottom"]}
    >
      <Animated.View
        ref={containerRef}
        collapsable={false}
        style={[styles.container, keyboardLiftStyle]}
        onLayout={onContainerLayout}
      >
        <View style={styles.topBar}>
          <SessionTopBar
            progressPct={progressPct}
            onClose={exitGuard.requestExit}
            closeAccessibilityLabel="Sluiten"
            statusStrip={
              showMuteStrip ? (
                <>
                  {ctrl.sessionSpeakingMuted && (
                    <SessionMutedPill
                      channel="speaking"
                      onUnmute={ctrl.handleUnmuteSpeakingSession}
                    />
                  )}
                  {ctrl.writingMutedForSession && !ctrl.isWriteTrainingMode && (
                    <SessionMutedPill
                      channel="writing"
                      onUnmute={ctrl.handleUnmuteWritingSession}
                    />
                  )}
                </>
              ) : undefined
            }
          />
        </View>

        <ScrollView
          style={styles.stageScroll}
          contentContainerStyle={[
            styles.stageContent,
            isSentenceBuildStep && styles.stageContentSentenceBuild,
            (isTypingStep || isKeyboardVisible) && styles.stageContentTopAnchored,
          ]}
          showsVerticalScrollIndicator={isKeyboardVisible || isSentenceBuildStep}
          keyboardShouldPersistTaps="handled"
          scrollEnabled={!isDrawing}
        >
          <LessonStageView
            step={step}
            ctrl={ctrl}
            activeWriteTarget={activeWriteTarget}
            isKeyboardVisible={isKeyboardVisible}
            onDrawingStateChange={setIsDrawing}
          />
        </ScrollView>

        <LessonFooterBar step={step} ctrl={ctrl} />
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { flex: 1 },
  topBar: {
    ...centeredContentStyle,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  stageScroll: {
    flex: 1,
  },
  stageContent: {
    ...centeredContentStyle,
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  stageContentSentenceBuild: {
    justifyContent: "flex-start",
    paddingTop: 12,
    paddingBottom: 32,
  },
  stageContentTopAnchored: {
    justifyContent: "flex-start",
    paddingTop: 12,
    paddingBottom: 28,
  },
});
