import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MicOff, PenOff, X } from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { EmptyStateView } from "../../components/suryoye-ui/EmptyStateView";
import { Pill } from "../../components/suryoye-ui/Pill";
import { SmoothProgressBar } from "../../components/suryoye-ui/SmoothProgressBar";
import { useKeyboardHeight } from "../../hooks/useKeyboardHeight";
import { useSessionExitGuard } from "../../hooks/useSessionExitGuard";
import { buildWordTarget, extractWritableWordParts } from "../writing/engine/writingTargetBuilder";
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
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace("/(tabs)/learn" as any);
  }, [router]);

  const exitGuard = useSessionExitGuard({
    enabled: ctrl.hasSessionProgress,
    title: ctrl.exitTitle,
    message: ctrl.exitMessage,
    onConfirmExit: safeBack,
  });

  const goToLearnPath = useCallback(() => {
    router.replace("/(tabs)/learn" as any);
  }, [router]);
  const activeWriteWord = ctrl.currentStep?.type === "word_write" ? ctrl.currentStep.word : null;
  const activeWriteTarget = useMemo(() => {
    if (!activeWriteWord) return null;
    const part =
      extractWritableWordParts(activeWriteWord.suraytSerto)[0] ?? activeWriteWord.suraytSerto;
    return buildWordTarget(part);
  }, [activeWriteWord]);
  const { keyboardHeightSv, isKeyboardVisible, onContainerLayout, containerRef } =
    useKeyboardHeight();
  const keyboardLiftStyle = useAnimatedStyle(() => ({
    paddingBottom: keyboardHeightSv.value,
  }));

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
        router.replace(targetRoute as any);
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
        router.replace(targetRoute as any);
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
  const progressPct = Math.round(
    ((ctrl.currentIdx + (ctrl.isAnswered ? 1 : 0)) / ctrl.steps.length) * 100
  );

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
          <Pressable
            onPress={exitGuard.requestExit}
            hitSlop={10}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Sluiten"
          >
            <X size={22} color={theme.textSecondary} />
          </Pressable>

          <SmoothProgressBar progressPct={Math.max(4, progressPct)} trackColor={theme.surface} />

          {ctrl.sessionSpeakingMuted && (
            <Pill
              label="Spreken uit"
              tone="elevated"
              bordered
              onPress={ctrl.handleUnmuteSpeakingSession}
              accessibilityLabel="Spreken weer aanzetten"
              leadingIcon={<MicOff size={14} color={theme.textMuted} />}
              textStyle={{ color: theme.textMuted }}
            />
          )}
          {ctrl.writingMutedForSession && !ctrl.isWriteTrainingMode && (
            <Pill
              label="Schrijven uit"
              tone="elevated"
              bordered
              onPress={ctrl.handleUnmuteWritingSession}
              accessibilityLabel="Schrijven weer aanzetten"
              leadingIcon={<PenOff size={14} color={theme.textMuted} />}
              textStyle={{ color: theme.textMuted }}
            />
          )}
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
  closeBtn: { padding: 4 },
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
