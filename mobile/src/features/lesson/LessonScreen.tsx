import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MicOff, PenOff } from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { EmptyStateView, Pill, SessionTopBar } from "@suryoye-ui";
import { computeUniqueStepProgressPct } from "../../core/progress/goalGradientModel";
import { useKeyboardHeight } from "../../hooks/useKeyboardHeight";
import { useSessionExitGuard } from "../../hooks/useSessionExitGuard";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { buildPrimaryWordWriteTarget } from "../writing/engine/writingTargetBuilder";
import { LessonSummaryView } from "./components/LessonSummaryView";
import { LessonStageView } from "./components/LessonStageView";
import { LessonFooterBar } from "./components/LessonFooterBar";
import { useLessonController } from "./hooks/useLessonController";

export default function LessonScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const { id, mode, examKey } = useLocalSearchParams<{
    id: string;
    mode?: string;
    examKey?: string;
  }>();

  const ctrl = useLessonController(id, mode, examKey);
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

  const exitGuard = useSessionExitGuard({
    enabled: ctrl.hasSessionProgress,
    title: ctrl.exitTitle,
    message: ctrl.exitMessage,
    onConfirmExit: safeBack,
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
    const accuracy =
      ctrl.totalQuizAttempts > 0
        ? Math.round((ctrl.correctQuizAttempts / ctrl.totalQuizAttempts) * 100)
        : 100;

    const handlePrimaryAction = async () => {
      if (navigatingRef.current) return;
      navigatingRef.current = true;
      setNavigatingKey(summarySessionKey);

      const { kind, targetRoute } = resolution.primaryAction;
      if (kind === "next_round" || kind === "repeat_refresh" || kind === "repeat_write") {
        try {
          await ctrl.loadRound();
        } finally {
          navigatingRef.current = false;
          setNavigatingKey(null);
        }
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

    const handleSecondaryAction = () => {
      if (navigatingRef.current || !resolution.secondaryAction) return;
      navigatingRef.current = true;
      setNavigatingKey(summarySessionKey);

      const { kind, targetRoute } = resolution.secondaryAction;
      if (kind === "start_refresh" && targetRoute) {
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
        accuracy={accuracy}
        sessionXp={ctrl.sessionXp}
        isTransitioning={isNavigating}
        onPrimaryAction={handlePrimaryAction}
        onSecondaryAction={handleSecondaryAction}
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
                    <Pill
                      label="Spreken uit"
                      tone="elevated"
                      bordered
                      haptic
                      onPress={ctrl.handleUnmuteSpeakingSession}
                      accessibilityLabel="Spreken weer aanzetten"
                      leadingIcon={<MicOff size={14} color={theme.textSecondary} />}
                    />
                  )}
                  {ctrl.writingMutedForSession && !ctrl.isWriteTrainingMode && (
                    <Pill
                      label="Schrijven uit"
                      tone="elevated"
                      bordered
                      haptic
                      onPress={ctrl.handleUnmuteWritingSession}
                      accessibilityLabel="Schrijven weer aanzetten"
                      leadingIcon={<PenOff size={14} color={theme.textSecondary} />}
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
  container: { flex: 1, ...centeredContentStyle },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 12,
  },
  stageScroll: {
    flex: 1,
  },
  stageContent: {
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
