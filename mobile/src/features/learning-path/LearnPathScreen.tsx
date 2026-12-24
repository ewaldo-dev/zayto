import React, { useRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowDown, ArrowUp } from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { SURAYT_FONTS } from "../../theme/typography";
import { SCRIPT_PHASE_EXAM_KEY } from "../alphabet/engine/scriptExamEngine";
import { ChapterActionModal } from "./components/ChapterActionModal";
import { LearnPathPartSection } from "./components/LearnPathPartSection";
import { LearnPathScriptPhase } from "./components/LearnPathScriptPhase";
import { ScriptLessonActionModal } from "./components/ScriptLessonActionModal";
import { useLearnPathController } from "./hooks/useLearnPathController";

export default function LearnPathScreen() {
  const theme = useSuryoyeTheme();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const ctrl = useLearnPathController(scrollViewRef);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        onScroll={ctrl.handleScroll}
        scrollEventThrottle={64}
        onLayout={(e) => ctrl.handleScrollViewportLayout(e.nativeEvent.layout.height)}
      >
        <View style={styles.topHeader}>
          <Text style={[styles.screenTitle, { color: theme.textPrimary }]}>Leerpad</Text>
          <Text style={[styles.counterSub, { color: theme.textSecondary }]}>
            {ctrl.headerSubtitle}
          </Text>
        </View>

        <LearnPathScriptPhase
          summary={ctrl.scriptSummary}
          showActiveHighlight={ctrl.progress.isScriptGateActive}
          isPhaseExamActive={ctrl.progress.activePhaseExamKey === SCRIPT_PHASE_EXAM_KEY}
          scriptMasteredCount={ctrl.scriptMasteryCounts.mastered}
          scriptTotalCount={ctrl.scriptMasteryCounts.total}
          onOpenScriptLesson={ctrl.handleOpenScriptLesson}
          onOpenCompletedLesson={ctrl.setSelectedScriptLesson}
          onOpenPhaseExam={ctrl.handleOpenScriptPhaseExam}
          onOpenRemediation={ctrl.handleOpenScriptRemediation}
          onOpenPlacement={ctrl.handleOpenPlacement}
          onOpenAlphabetReference={ctrl.handleOpenAlphabetReference}
          onMeasurePartLayout={ctrl.handleMeasurePartLayout}
          onMeasureActiveInPart={ctrl.handleMeasureActiveInPart}
        />

        {ctrl.curriculumParts.map((part) => (
          <LearnPathPartSection
            key={part.partNumber}
            part={part}
            chapterLocks={ctrl.progress.chapterLocks}
            activeLessonId={ctrl.progress.activeLessonId}
            activePhaseExamKey={ctrl.progress.activePhaseExamKey}
            isScriptGateActive={ctrl.progress.isScriptGateActive}
            completedStories={ctrl.completedStories}
            onTapChapter={ctrl.handleTapChapter}
            onTapChapterStory={ctrl.handleTapChapterStory}
            onTapPhaseExam={ctrl.handleTapPhaseExam}
            onMeasurePartLayout={ctrl.handleMeasurePartLayout}
            onMeasureActiveInPart={ctrl.handleMeasureActiveInPart}
          />
        ))}
      </ScrollView>

      {ctrl.jumpDirection !== null && ctrl.activeJumpTarget !== null && (
        <View style={styles.jumpWrap} pointerEvents="box-none">
          <Pressable
            onPress={ctrl.handleJumpToActive}
            accessibilityRole="button"
            accessibilityLabel={ctrl.activeJumpTarget.labelNl}
            style={({ pressed }) => [
              styles.jumpPill,
              {
                backgroundColor: theme.primary,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
          >
            {ctrl.jumpDirection === "up" ? (
              <ArrowUp size={14} color={theme.onPrimary} strokeWidth={2.5} />
            ) : (
              <ArrowDown size={14} color={theme.onPrimary} strokeWidth={2.5} />
            )}
            <Text style={[styles.jumpPillText, { color: theme.onPrimary }]} numberOfLines={1}>
              {ctrl.activeJumpTarget.labelNl}
            </Text>
          </Pressable>
        </View>
      )}

      <ChapterActionModal
        chapter={ctrl.selectedChapter}
        wordListMode={ctrl.wordListMode}
        chapterWords={ctrl.chapterWords}
        writableWordCount={ctrl.selectedChapterWritableCount}
        chapterStoryTitleNl={ctrl.selectedChapterStory?.titleNl ?? null}
        onClose={ctrl.closeModal}
        onOpenChapterStory={ctrl.handleOpenSelectedChapterStory}
        onRefresh={ctrl.handleRefreshChapter}
        onStartWriting={ctrl.handleStartChapterWriting}
        onRetakeExam={ctrl.handleRetakeChapterExam}
        onOpenWordList={ctrl.handleOpenChapterWordList}
      />
      <ScriptLessonActionModal
        item={ctrl.selectedScriptLesson}
        isPhaseExamUnlocked={ctrl.scriptSummary.isPhaseExamUnlocked}
        onClose={() => ctrl.setSelectedScriptLesson(null)}
        onRepeatLesson={ctrl.handleOpenScriptLesson}
        onOpenPhaseExam={ctrl.handleOpenScriptPhaseExam}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: {
    ...centeredContentStyle,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 64,
  },
  topHeader: {
    marginBottom: 16,
  },
  screenTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 24,
  },
  counterSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    marginTop: 2,
  },
  jumpWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 14,
    alignItems: "center",
    paddingHorizontal: 18,
  },
  jumpPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderRadius: 999,
    minHeight: 44,
    paddingHorizontal: 15,
    paddingVertical: 10,
    elevation: 4,
    maxWidth: "92%",
  },
  jumpPillText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    flexShrink: 1,
  },
});
