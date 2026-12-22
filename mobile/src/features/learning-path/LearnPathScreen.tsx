import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  Alert,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { ArrowDown, ArrowUp } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { SURAYT_FONTS } from "../../theme/typography";
import {
  analyticsRepository,
  chapterStoryRepository,
  ChapterStoryProgress,
  examRepository,
  lessonRepository,
  LessonWithProgress,
  studyContentRepository,
  wordRepository,
} from "../../core/db/repositories";
import { WordRow } from "../../db/schema";
import { LearningProgressSnapshot, resolveLearningProgress } from "../../engine/learningProgress";
import { isWordWritable } from "../../engine/lessonSession";
import {
  buildCurriculumParts,
  buildLearnPathHeaderSubtitle,
  getActiveJumpTarget,
  resolveChapterAlphabetAction,
} from "./engine/learnPathLayoutModel";
import { ChapterActionModal } from "./components/ChapterActionModal";
import { LearnPathPartSection } from "./components/LearnPathPartSection";
import { LearnPathScriptPhase } from "./components/LearnPathScriptPhase";
import { ScriptLessonActionModal } from "./components/ScriptLessonActionModal";
import {
  resolveScriptPhaseSummary,
  ScriptLessonId,
  ScriptLessonStatusItem,
  ScriptPhaseSummary,
} from "../alphabet/engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../alphabet/engine/scriptExamEngine";
import type { ChapterStoryDefinition } from "../chapter-story/model/chapterStoryCurriculum";
import { getChapterStoryAfterLesson } from "../chapter-story/model/chapterStoryModel";

function readLearnPathSnapshot(scriptSummary: ScriptPhaseSummary): LearningProgressSnapshot {
  const lessons = lessonRepository.getAllWithProgress();
  const examResults = examRepository.getAllResults();
  const activeSessions = examRepository.getActiveSessionSummaries();
  return resolveLearningProgress(lessons, examResults, activeSessions, Date.now(), scriptSummary);
}

export default function LearnPathScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();

  const [scriptSummary, setScriptSummary] = useState<ScriptPhaseSummary>(() =>
    resolveScriptPhaseSummary(
      studyContentRepository.getScriptLessonProgress(),
      studyContentRepository.isScriptPhaseSkipped(),
      examRepository.getResult(SCRIPT_PHASE_EXAM_KEY)
    )
  );
  const [scriptMasteryCounts, setScriptMasteryCounts] = useState(() => {
    const m = analyticsRepository.getScriptMasteryBreakdown();
    return { mastered: m.masteredTotal, total: m.totalItems };
  });
  const [selectedScriptLesson, setSelectedScriptLesson] = useState<ScriptLessonStatusItem | null>(
    null
  );
  const [progress, setProgress] = useState<LearningProgressSnapshot>(() =>
    readLearnPathSnapshot(scriptSummary)
  );

  const [selectedChapter, setSelectedChapter] = useState<LessonWithProgress | null>(null);
  const [wordListMode, setWordListMode] = useState(false);
  const [chapterWords, setChapterWords] = useState<WordRow[]>([]);
  const [alphabetQuizBest, setAlphabetQuizBest] = useState<number | null>(() =>
    studyContentRepository.getAlphabetQuizBestScore()
  );
  const [completedStories, setCompletedStories] = useState<Record<string, ChapterStoryProgress>>(
    () => chapterStoryRepository.getCompletedStories()
  );

  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const partYMapRef = useRef<Partial<Record<1 | 2 | 3, number>>>({});
  const activeInPartRef = useRef<{ partNumber: 1 | 2 | 3; y: number; height: number } | null>(null);
  const scrollYRef = useRef(0);
  const viewportHeightRef = useRef(0);
  const hasAutoScrolledRef = useRef(false);
  const [jumpDirection, setJumpDirection] = useState<"up" | "down" | null>(null);

  const curriculumParts = useMemo(() => buildCurriculumParts(progress), [progress]);
  const headerSubtitle = useMemo(
    () => buildLearnPathHeaderSubtitle(progress, scriptSummary),
    [progress, scriptSummary]
  );
  const activeJumpTarget = useMemo(
    () => getActiveJumpTarget(progress, scriptSummary),
    [progress, scriptSummary]
  );

  const computeActiveAbsoluteRect = useCallback((): { y: number; height: number } | null => {
    const active = activeInPartRef.current;
    if (!active) return null;
    const partY = partYMapRef.current[active.partNumber];
    if (typeof partY !== "number") return null;
    return { y: partY + active.y, height: active.height };
  }, []);

  const updateJumpVisibility = useCallback(() => {
    const rect = computeActiveAbsoluteRect();
    const viewH = viewportHeightRef.current;
    if (!rect || viewH <= 0) {
      setJumpDirection(null);
      return;
    }
    const topEdge = scrollYRef.current;
    const bottomEdge = topEdge + viewH;
    const targetTop = rect.y;
    const targetBottom = rect.y + rect.height;

    if (targetBottom < topEdge + 24) {
      setJumpDirection("up");
    } else if (targetTop > bottomEdge - 48) {
      setJumpDirection("down");
    } else {
      setJumpDirection(null);
    }
  }, [computeActiveAbsoluteRect]);

  const tryPerformInitialAutoScroll = useCallback(() => {
    if (hasAutoScrolledRef.current) return;
    const rect = computeActiveAbsoluteRect();
    const viewH = viewportHeightRef.current;
    if (!rect || viewH <= 0) return;

    hasAutoScrolledRef.current = true;
    if (rect.y + rect.height > viewH - 40) {
      scrollViewRef.current?.scrollTo({
        y: Math.max(0, rect.y - 110),
        animated: true,
      });
    }
  }, [computeActiveAbsoluteRect]);

  const handleMeasurePartLayout = useCallback(
    (partNumber: 1 | 2 | 3, y: number) => {
      partYMapRef.current[partNumber] = y;
      tryPerformInitialAutoScroll();
      updateJumpVisibility();
    },
    [tryPerformInitialAutoScroll, updateJumpVisibility]
  );

  const handleMeasureActiveInPart = useCallback(
    (partNumber: 1 | 2 | 3, yRelativeToPart: number, height: number) => {
      activeInPartRef.current = { partNumber, y: yRelativeToPart, height };
      tryPerformInitialAutoScroll();
      updateJumpVisibility();
    },
    [tryPerformInitialAutoScroll, updateJumpVisibility]
  );

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollYRef.current = e.nativeEvent.contentOffset.y;
      viewportHeightRef.current = e.nativeEvent.layoutMeasurement.height;
      updateJumpVisibility();
    },
    [updateJumpVisibility]
  );

  const handleJumpToActive = useCallback(() => {
    const rect = computeActiveAbsoluteRect();
    if (!rect) return;
    Haptics.selectionAsync();
    scrollViewRef.current?.scrollTo({
      y: Math.max(0, rect.y - 110),
      animated: true,
    });
  }, [computeActiveAbsoluteRect]);

  const selectedChapterWords = useMemo(() => {
    if (!selectedChapter) return [];
    return wordRepository.getForLesson(selectedChapter.id);
  }, [selectedChapter]);

  const selectedChapterWritableCount = useMemo(
    () => Math.min(5, selectedChapterWords.filter(isWordWritable).length),
    [selectedChapterWords]
  );

  const selectedChapterAlphabetAction = useMemo(
    () => resolveChapterAlphabetAction(selectedChapter?.id, alphabetQuizBest),
    [selectedChapter?.id, alphabetQuizBest]
  );

  const selectedChapterStory = useMemo(
    () => getChapterStoryAfterLesson(selectedChapter?.id),
    [selectedChapter?.id]
  );

  const hasFocusedOnceRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (!hasFocusedOnceRef.current) {
        hasFocusedOnceRef.current = true;
        return;
      }
      const nextScriptSummary = resolveScriptPhaseSummary(
        studyContentRepository.getScriptLessonProgress(),
        studyContentRepository.isScriptPhaseSkipped(),
        examRepository.getResult(SCRIPT_PHASE_EXAM_KEY)
      );
      const next = readLearnPathSnapshot(nextScriptSummary);
      const nextMastery = analyticsRepository.getScriptMasteryBreakdown();
      setScriptSummary(nextScriptSummary);
      setScriptMasteryCounts({
        mastered: nextMastery.masteredTotal,
        total: nextMastery.totalItems,
      });
      setProgress(next);
      setAlphabetQuizBest(studyContentRepository.getAlphabetQuizBestScore());
      setCompletedStories(chapterStoryRepository.getCompletedStories());
    }, [])
  );

  const openLesson = async (lessonId: string, query?: string) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const suffix = query ? `?${query}` : "";
    router.push(`/lesson/${lessonId}${suffix}` as any);
  };

  const openExam = async (examKey: string) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push(`/exam/${examKey}` as any);
  };

  const handleTapChapterStory = async (
    story: ChapterStoryDefinition,
    isUnlocked: boolean,
    anchorTitleNl: string
  ) => {
    if (!isUnlocked) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert(
        "Hoofdstukverhaal vergrendeld",
        `Rond eerst "${anchorTitleNl}" af om dit verhaal vrij te spelen.`
      );
      return;
    }
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/chapter-story/${story.id}` as any);
  };

  const handleOpenScriptLesson = async (lessonId: ScriptLessonId) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/alphabet/lesson/${lessonId}` as any);
  };

  const handleOpenPlacement = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push("/alphabet/exam?mode=placement" as any);
  };

  const handleOpenScriptPhaseExam = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push("/alphabet/exam?mode=phase" as any);
  };

  const handleOpenScriptRemediation = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(
      `/alphabet/lesson/script_01_letters_a?mode=remediation&examKey=${SCRIPT_PHASE_EXAM_KEY}` as any
    );
  };

  const handleTapChapter = (lesson: LessonWithProgress) => {
    const lockInfo = progress.chapterLocks[lesson.id];
    if (lockInfo?.isLocked) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      if (lockInfo.reason === "script_phase_incomplete") {
        const primaryAction = scriptSummary.phaseExamNeedsRemediation
          ? {
              text: "Oefen zwakke punten",
              onPress: () => handleOpenScriptRemediation(),
            }
          : scriptSummary.isPhaseExamReady
            ? {
                text: "Start fasetoets 1",
                onPress: () => handleOpenScriptPhaseExam(),
              }
            : {
                text: "Start het schrift",
                onPress: () =>
                  handleOpenScriptLesson(scriptSummary.activeLesson?.id ?? "script_01_letters_a"),
              };

        Alert.alert(
          "Rond eerst Deel 1 af",
          lockInfo.messageNl ??
            (scriptSummary.isPlacementRelevant
              ? "Rond eerst Deel 1 (Het schrift) en Fasetoets 1 af, of haal de plaatsingstoets."
              : "Rond eerst Fasetoets 1 (Het schrift) af om Deel 2 vrij te spelen."),
          [
            { text: "Annuleren", style: "cancel" },
            ...(scriptSummary.isPlacementRelevant
              ? [
                  {
                    text: "Plaatsingstoets",
                    onPress: () => router.push("/alphabet/exam?mode=placement" as any),
                  },
                ]
              : []),
            primaryAction,
          ]
        );
        return;
      }
      Alert.alert(
        "Hoofdstuk vergrendeld",
        lockInfo.messageNl ?? "Rond eerst je vorige stap af om dit hoofdstuk vrij te spelen."
      );
      return;
    }
    if (lesson.chapterState === "passed") {
      Haptics.selectionAsync();
      setWordListMode(false);
      setSelectedChapter(lesson);
      return;
    }
    if (lesson.chapterState === "needs_remediation") {
      openLesson(
        lesson.id,
        `mode=remediation&examKey=${encodeURIComponent(`chapter_${lesson.id}`)}`
      );
      return;
    }
    if (lesson.chapterState === "ready_for_exam") {
      openExam(`chapter_${lesson.id}`);
      return;
    }
    openLesson(lesson.id);
  };

  const handleTapPhaseExam = (
    phaseExamKey: string,
    isPhaseExamUnlocked: boolean,
    lockMessageNl: string | null,
    needsRemediation: boolean,
    lastPhaseLessonId: string
  ) => {
    if (!isPhaseExamUnlocked) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert(
        "Fasetoets vergrendeld",
        lockMessageNl ?? "Haal eerst alle hoofdstukken van deze fase."
      );
      return;
    }
    if (needsRemediation && lastPhaseLessonId) {
      openLesson(lastPhaseLessonId, `mode=remediation&examKey=${encodeURIComponent(phaseExamKey)}`);
      return;
    }
    openExam(phaseExamKey);
  };

  const closeModal = () => {
    setSelectedChapter(null);
    setWordListMode(false);
    setChapterWords([]);
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={64}
        onLayout={(e) => {
          viewportHeightRef.current = e.nativeEvent.layout.height;
          tryPerformInitialAutoScroll();
          updateJumpVisibility();
        }}
      >
        <View style={styles.topHeader}>
          <Text style={[styles.screenTitle, { color: theme.textPrimary }]}>Leerpad</Text>
          <Text style={[styles.counterSub, { color: theme.textSecondary }]}>{headerSubtitle}</Text>
        </View>

        <LearnPathScriptPhase
          summary={scriptSummary}
          showActiveHighlight={progress.isScriptGateActive}
          isPhaseExamActive={progress.activePhaseExamKey === SCRIPT_PHASE_EXAM_KEY}
          scriptMasteredCount={scriptMasteryCounts.mastered}
          scriptTotalCount={scriptMasteryCounts.total}
          onOpenScriptLesson={handleOpenScriptLesson}
          onOpenCompletedLesson={setSelectedScriptLesson}
          onOpenPhaseExam={handleOpenScriptPhaseExam}
          onOpenRemediation={handleOpenScriptRemediation}
          onOpenPlacement={handleOpenPlacement}
          onOpenAlphabetReference={() => router.push("/alphabet?tab=letters" as any)}
          onMeasurePartLayout={handleMeasurePartLayout}
          onMeasureActiveInPart={handleMeasureActiveInPart}
        />

        {curriculumParts.map((part) => (
          <LearnPathPartSection
            key={part.partNumber}
            part={part}
            chapterLocks={progress.chapterLocks}
            activeLessonId={progress.activeLessonId}
            activePhaseExamKey={progress.activePhaseExamKey}
            isScriptGateActive={progress.isScriptGateActive}
            completedStories={completedStories}
            onTapChapter={handleTapChapter}
            onTapChapterStory={handleTapChapterStory}
            onTapPhaseExam={handleTapPhaseExam}
            onMeasurePartLayout={handleMeasurePartLayout}
            onMeasureActiveInPart={handleMeasureActiveInPart}
          />
        ))}
      </ScrollView>

      {jumpDirection !== null && activeJumpTarget !== null && (
        <View style={styles.jumpWrap} pointerEvents="box-none">
          <Pressable
            onPress={handleJumpToActive}
            accessibilityRole="button"
            accessibilityLabel={activeJumpTarget.labelNl}
            style={({ pressed }) => [
              styles.jumpPill,
              {
                backgroundColor: theme.primary,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
          >
            {jumpDirection === "up" ? (
              <ArrowUp size={14} color={theme.onPrimary} strokeWidth={2.5} />
            ) : (
              <ArrowDown size={14} color={theme.onPrimary} strokeWidth={2.5} />
            )}
            <Text style={[styles.jumpPillText, { color: theme.onPrimary }]} numberOfLines={1}>
              {activeJumpTarget.labelNl}
            </Text>
          </Pressable>
        </View>
      )}

      <ChapterActionModal
        chapter={selectedChapter}
        wordListMode={wordListMode}
        chapterWords={chapterWords}
        writableWordCount={selectedChapterWritableCount}
        alphabetActionLabel={selectedChapterAlphabetAction?.labelNl ?? null}
        alphabetActionSub={selectedChapterAlphabetAction?.subtitleNl ?? null}
        chapterStoryTitleNl={selectedChapterStory?.titleNl ?? null}
        onClose={closeModal}
        onOpenChapterStory={
          selectedChapterStory
            ? () => {
                const storyId = selectedChapterStory.id;
                closeModal();
                Haptics.selectionAsync();
                router.push(`/chapter-story/${storyId}` as any);
              }
            : undefined
        }
        onRefresh={(id) => {
          closeModal();
          router.push(`/lesson/${id}?mode=refresh` as any);
        }}
        onStartWriting={(id) => {
          closeModal();
          router.push(`/lesson/${id}?mode=write` as any);
        }}
        onRetakeExam={(id) => {
          closeModal();
          openExam(`chapter_${id}`);
        }}
        onOpenWordList={() => {
          if (!selectedChapter) return;
          Haptics.selectionAsync();
          setChapterWords(selectedChapterWords);
          setWordListMode(true);
        }}
        onOpenAlphabet={() => {
          if (!selectedChapterAlphabetAction) return;
          const { targetTab } = selectedChapterAlphabetAction;
          closeModal();
          Haptics.selectionAsync();
          router.push(`/alphabet?tab=${targetTab}` as any);
        }}
      />
      <ScriptLessonActionModal
        item={selectedScriptLesson}
        isPhaseExamUnlocked={scriptSummary.isPhaseExamUnlocked}
        onClose={() => setSelectedScriptLesson(null)}
        onRepeatLesson={handleOpenScriptLesson}
        onOpenPhaseExam={handleOpenScriptPhaseExam}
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
