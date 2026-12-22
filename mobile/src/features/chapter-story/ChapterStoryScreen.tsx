import React, { useRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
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

  if (!ctrl.story) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top", "bottom"]}
      >
        <View style={styles.emptyWrap}>
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            Hoofdstukverhaal niet gevonden.
          </Text>
          <Pressable
            onPress={() => router.back()}
            style={[styles.backBtn, { backgroundColor: theme.primary }]}
          >
            <Text style={[styles.backBtnText, { color: theme.onPrimary }]}>Terug</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const { story } = ctrl;
  const activeStepNum = ctrl.phase === "intro" ? 1 : ctrl.phase === "read" ? 2 : 3;
  const stepBadgeLabel =
    ctrl.phase === "read" && ctrl.readingMode === "post_completion_review"
      ? "Nabespreking"
      : `Stap ${activeStepNum}/3`;
  const canUseModalSentenceNl = canShowModalSentenceNl(ctrl.readingMode);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <View style={[styles.topBar, { borderBottomColor: theme.border }]}>
        <View style={styles.topBarInner}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Terug"
          >
            <ArrowLeft size={22} color={theme.textPrimary} />
          </Pressable>
          <View style={styles.headerMeta}>
            <Text style={[styles.kicker, { color: theme.primaryText }]}>
              VERHAAL {story.sourceSection}
            </Text>
            <Text style={[styles.headerTitle, { color: theme.textPrimary }]} numberOfLines={1}>
              {story.titleNl}
            </Text>
          </View>
          <View style={styles.stepPillWrap}>
            <Text style={[styles.stepPillText, { color: theme.textMuted }]}>{stepBadgeLabel}</Text>
          </View>
        </View>
      </View>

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
          onExitToPath={() => router.back()}
        />
      )}

      {(ctrl.phase === "questions" || ctrl.phase === "complete") && (
        <View style={[styles.mainWrap, { paddingBottom: Math.max(insets.bottom, 8) }]}>
          <StoryComprehensionView
            storyTitleNl={story.titleNl}
            questions={ctrl.shuffledQuestions}
            questionIndex={ctrl.questionIndex}
            answersByQuestionId={ctrl.answersByQuestionId}
            correctCount={ctrl.correctAnswersCount}
            isComplete={ctrl.phase === "complete"}
            completionResult={ctrl.completionResult}
            onSelectAnswer={ctrl.handleSelectAnswer}
            onAdvance={ctrl.handleAdvanceQuestion}
            onReturnToStory={ctrl.returnToStoryFromQuestions}
            onFinishToPath={() => router.back()}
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
  mainWrap: { flex: 1, ...centeredContentStyle, width: "100%" },
  topBar: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topBarInner: {
    ...centeredContentStyle,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  headerMeta: { flex: 1, minWidth: 0 },
  kicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
    letterSpacing: 0.7,
  },
  headerTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15, marginTop: 1 },
  stepPillWrap: { paddingLeft: 4 },
  stepPillText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 },
  emptyText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 14 },
  backBtn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  backBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
});
