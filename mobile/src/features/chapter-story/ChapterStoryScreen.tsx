import React, { useCallback, useRef } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { EmptyStateView, ScreenTopBar, SmoothProgressBar } from "@suryoye-ui";
import { computeStoryProgressPct } from "../../core/progress/goalGradientModel";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { useSessionExitGuard } from "../../hooks/useSessionExitGuard";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { SURAYT_FONTS } from "../../theme/typography";
import { StoryComprehensionView } from "./components/StoryComprehensionView";
import { StoryIntroView } from "./components/StoryIntroView";
import { StoryReadingView } from "./components/StoryReadingView";
import { StoryWordGlossModal } from "./components/StoryWordGlossModal";
import { useChapterStoryController } from "./hooks/useChapterStoryController";
import { canShowModalSentenceNl } from "./model/chapterStoryModel";

/**
 * Guided 3-step Chapter Story Mode screen (/chapter-story/[id]):
 * 1. Context intro, 2. Synchronized listening & reading with 1C-2 tappable glosses,
 * and 3. Two comprehension questions with Peak-End summary.
 */
export default function ChapterStoryScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { id } = useLocalSearchParams<{ id: string }>();

  const ctrl = useChapterStoryController(id, scrollRef);
  const handleBack = useCallback(() => {
    navigateBackOrReplace(router, "/(tabs)/learn");
  }, [router]);

  const hasUnfinishedQuestions =
    ctrl.phase === "questions" && Object.keys(ctrl.answersByQuestionId).length > 0;
  const exitGuard = useSessionExitGuard({
    enabled: hasUnfinishedQuestions,
    title: "Verhaal stoppen?",
    message: "Je beantwoorde begripsvragen gaan verloren als je nu stopt.",
    onConfirmExit: handleBack,
  });

  if (!ctrl.story) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top", "bottom"]}
      >
        <EmptyStateView message="Hoofdstukverhaal niet gevonden." onAction={handleBack} />
      </SafeAreaView>
    );
  }

  const { story } = ctrl;
  const activeStepNum = ctrl.phase === "intro" ? 1 : ctrl.phase === "read" ? 2 : 3;
  const isPostReview = ctrl.phase === "read" && ctrl.readingMode === "post_completion_review";
  const stepBadgeLabel = isPostReview ? "Nabespreking" : `Stap ${activeStepNum}/3`;
  const currentQuestion = ctrl.shuffledQuestions[ctrl.questionIndex];
  const isCurrentQuestionAnswered = Boolean(
    currentQuestion && ctrl.answersByQuestionId[currentQuestion.id] !== undefined
  );
  const storyProgressPct = computeStoryProgressPct(
    ctrl.phase,
    ctrl.questionIndex,
    ctrl.shuffledQuestions.length,
    isCurrentQuestionAnswered,
    ctrl.readingMode === "question_review"
  );
  const canUseModalSentenceNl = canShowModalSentenceNl(ctrl.readingMode);

  if (ctrl.phase === "complete") {
    return (
      <StoryComprehensionView
        storyTitleNl={story.titleNl}
        questions={ctrl.shuffledQuestions}
        questionIndex={ctrl.questionIndex}
        answersByQuestionId={ctrl.answersByQuestionId}
        correctCount={ctrl.correctAnswersCount}
        isComplete
        completionResult={ctrl.completionResult}
        onSelectAnswer={ctrl.handleSelectAnswer}
        onAdvance={ctrl.handleAdvanceQuestion}
        onReturnToStory={ctrl.returnToStoryFromQuestions}
        onFinishToPath={handleBack}
        onOpenPostReview={ctrl.handleOpenPostCompletionReview}
        onRestartStory={ctrl.handleRestartStory}
      />
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <ScreenTopBar
        layout="two-tier"
        centered
        kicker={`VERHAAL ${story.sourceSection}`}
        title={story.titleNl}
        onBack={exitGuard.requestExit}
        right={
          <Text style={[styles.stepPillText, { color: theme.textMuted }]}>{stepBadgeLabel}</Text>
        }
      />

      {!isPostReview && (
        <View style={styles.progressBarWrap}>
          <SmoothProgressBar
            fullWidth
            progressPct={storyProgressPct}
            trackColor={theme.surface}
            fillColor={theme.primary}
            height={4}
            radius={0}
          />
        </View>
      )}

      {ctrl.phase === "intro" && (
        <View style={[styles.mainWrap, { paddingBottom: Math.max(insets.bottom, 8) }]}>
          <StoryIntroView
            story={story}
            sentenceCount={ctrl.sentenceModels.length}
            isPreviouslyCompleted={ctrl.isPreviouslyCompleted}
            onStart={ctrl.startReading}
            onOpenPostReview={ctrl.handleOpenPostCompletionReview}
          />
        </View>
      )}

      {ctrl.phase === "read" && (
        <StoryReadingView
          ctrl={ctrl}
          scrollRef={scrollRef}
          bottomInset={insets.bottom}
          onExitToPath={handleBack}
        />
      )}

      {ctrl.phase === "questions" && (
        <View style={[styles.mainWrap, { paddingBottom: Math.max(insets.bottom, 8) }]}>
          <StoryComprehensionView
            storyTitleNl={story.titleNl}
            questions={ctrl.shuffledQuestions}
            questionIndex={ctrl.questionIndex}
            answersByQuestionId={ctrl.answersByQuestionId}
            correctCount={ctrl.correctAnswersCount}
            isComplete={false}
            completionResult={ctrl.completionResult}
            onSelectAnswer={ctrl.handleSelectAnswer}
            onAdvance={ctrl.handleAdvanceQuestion}
            onReturnToStory={ctrl.returnToStoryFromQuestions}
            onFinishToPath={handleBack}
            onOpenPostReview={ctrl.handleOpenPostCompletionReview}
            onRestartStory={ctrl.handleRestartStory}
          />
        </View>
      )}

      <StoryWordGlossModal
        modalState={ctrl.glossModal}
        allowSentenceNlHint={canUseModalSentenceNl}
        onClose={ctrl.closeGlossModal}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  progressBarWrap: {
    ...centeredContentStyle,
    width: "100%",
  },
  mainWrap: { flex: 1, ...centeredContentStyle, width: "100%" },
  stepPillText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
});
