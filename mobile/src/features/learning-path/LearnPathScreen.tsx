import React, { useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowDown, ArrowUp } from "lucide-react-native";
import { SuryoyeButton, TabScreenHeader } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { RADII } from "../../theme/tokens";
import { SCRIPT_PHASE_EXAM_KEY } from "../alphabet/engine/scriptExamEngine";
import { isScriptMainStep } from "../../engine/learningProgressModel";
import type { ChapterParadigm } from "../../core/db/repositories";
import { ChapterActionModal } from "./components/ChapterActionModal";
import { ChapterParadigmsRow, ChapterParadigmsSheet } from "./components/ChapterParadigms";
import { LearnPathPartSection } from "./components/LearnPathPartSection";
import { LearnPathScriptPhase } from "./components/LearnPathScriptPhase";
import {
  isEarlyScriptExam,
  type RenderChapterExtras,
  ScriptEarlyExamNote,
  ScriptStopsAfterChapter,
} from "./components/LearnPathScriptRows";
import { LetterRepeatSheet } from "./components/LetterRepeatSheet";
import type { LetterStop } from "./engine/scriptStopsModel";
import { ScriptLessonActionModal } from "./components/ScriptLessonActionModal";
import { useLearnPathController } from "./hooks/useLearnPathController";

export default function LearnPathScreen() {
  const theme = useSuryoyeTheme();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const ctrl = useLearnPathController(scrollViewRef);
  const { scriptStops } = ctrl;
  const [repeatedLetters, setRepeatedLetters] = useState<LetterStop | null>(null);
  const [shownParadigms, setShownParadigms] = useState<readonly ChapterParadigm[] | null>(null);
  const scriptHandlers = {
    onOpenScriptLesson: ctrl.handleOpenScriptLesson,
    onOpenCompletedLesson: ctrl.setSelectedScriptLesson,
    onOpenPhaseExam: ctrl.handleOpenScriptPhaseExam,
    onOpenRemediation: ctrl.handleOpenScriptRemediation,
  };
  const isScriptExamActive = ctrl.progress.activePhaseExamKey === SCRIPT_PHASE_EXAM_KEY;
  const renderChapterExtras: RenderChapterExtras = (chapter, isChapterPassed, onMeasureActive) => {
    const paradigms = ctrl.paradigmsByLesson.get(chapter.id);
    const paradigmsRow = paradigms && (
      <ChapterParadigmsRow
        paradigms={paradigms}
        isChapterPassed={isChapterPassed}
        onPress={() => setShownParadigms(paradigms)}
      />
    );
    if (!scriptStops) return paradigmsRow;
    return (
      <ScriptStopsAfterChapter
        orderIndex={chapter.orderIndex}
        isChapterPassed={isChapterPassed}
        stops={scriptStops}
        summary={ctrl.scriptSummary}
        handlers={{ ...scriptHandlers, onRepeatLetters: setRepeatedLetters }}
        isExamActive={isScriptExamActive}
        onMeasureActive={onMeasureActive}
      >
        {paradigmsRow}
      </ScriptStopsAfterChapter>
    );
  };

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
        <TabScreenHeader title="Leerpad" subtitle={ctrl.headerSubtitle} />

        {scriptStops ? (
          isEarlyScriptExam(ctrl.scriptSummary) && (
            <View style={styles.earlyExamNote}>
              <ScriptEarlyExamNote onPress={ctrl.handleOpenScriptPhaseExam} />
            </View>
          )
        ) : (
          <LearnPathScriptPhase
            summary={ctrl.scriptSummary}
            showActiveHighlight={isScriptMainStep(ctrl.progress)}
            isPhaseExamActive={isScriptExamActive}
            scriptLearnedCount={ctrl.scriptMasteryCounts.learned}
            scriptTotalCount={ctrl.scriptMasteryCounts.total}
            {...scriptHandlers}
            onOpenAlphabetReference={ctrl.handleOpenAlphabetReference}
            onMeasurePartLayout={ctrl.handleMeasurePartLayout}
            onMeasureActiveInPart={ctrl.handleMeasureActiveInPart}
          />
        )}

        {ctrl.curriculumParts.map((part) => (
          <LearnPathPartSection
            key={part.partNumber}
            part={part}
            activeLessonId={ctrl.progress.activeLessonId}
            activePhaseExamKey={ctrl.progress.activePhaseExamKey}
            isScriptGateActive={ctrl.progress.isScriptGateActive}
            completedStories={ctrl.completedStories}
            onTapChapter={ctrl.handleTapChapter}
            onTapChapterStory={ctrl.handleTapChapterStory}
            onTapPhaseExam={ctrl.handleTapPhaseExam}
            renderChapterExtras={renderChapterExtras}
            openScriptOrder={scriptStops?.openOrder}
            onMeasurePartLayout={ctrl.handleMeasurePartLayout}
            onMeasureActiveInPart={ctrl.handleMeasureActiveInPart}
          />
        ))}
      </ScrollView>

      {ctrl.jumpDirection !== null && ctrl.activeJumpTarget !== null && (
        <View style={styles.jumpWrap} pointerEvents="box-none">
          {/* Lifts the button off the cards that scroll under it. */}
          <View style={[styles.jumpShadow, { backgroundColor: theme.primary }]}>
            <SuryoyeButton
              size="sm"
              icon={ctrl.jumpDirection === "up" ? ArrowUp : ArrowDown}
              label={ctrl.activeJumpTarget.labelNl}
              onPress={ctrl.handleJumpToActive}
            />
          </View>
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
      <LetterRepeatSheet
        stop={repeatedLetters}
        onClose={() => setRepeatedLetters(null)}
        onRepeat={(round) => ctrl.handleOpenScriptLesson(round.lessonId, round)}
      />
      <ChapterParadigmsSheet
        paradigms={shownParadigms}
        onClose={() => setShownParadigms(null)}
        onOpen={ctrl.handleOpenParadigm}
      />
      <ScriptLessonActionModal
        item={ctrl.selectedScriptLesson}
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
    paddingHorizontal: 16,
    paddingBottom: 64,
  },
  earlyExamNote: { marginBottom: 16 },
  jumpWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 14,
    alignItems: "center",
    paddingHorizontal: 6,
  },
  jumpShadow: {
    borderRadius: RADII.inner,
    elevation: 4,
  },
});
