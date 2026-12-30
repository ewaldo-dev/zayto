import React, { useCallback, useMemo, useRef, useState } from "react";
import { Alert, NativeScrollEvent, NativeSyntheticEvent, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "../../../core/utils/hapticsUtils";
import {
  analyticsRepository,
  chapterStoryRepository,
  ChapterStoryProgress,
  examRepository,
  lessonRepository,
  LessonWithProgress,
  studyContentRepository,
  wordRepository,
} from "../../../core/db/repositories";
import {
  LearningProgressSnapshot,
  resolveLearningProgress,
} from "../../../engine/learningProgress";
import { isWordWritable } from "../../../engine/lessonSession";
import { useRefreshOnReturn } from "../../../hooks/useRefreshOnReturn";
import {
  resolveScriptPhaseSummary,
  ScriptLessonId,
  ScriptLessonStatusItem,
  ScriptPhaseSummary,
} from "../../alphabet/engine/scriptCurriculum";
import type { LessonRouteParams } from "../../lesson/model/lessonCompletionModel";
import { SCRIPT_PHASE_EXAM_KEY } from "../../alphabet/engine/scriptExamEngine";
import type { ChapterStoryDefinition } from "../../chapter-story/model/chapterStoryCurriculum";
import { getChapterStoryAfterLesson } from "../../chapter-story/model/chapterStoryModel";
import {
  buildCurriculumParts,
  buildLearnPathHeaderSubtitle,
  getActiveJumpTarget,
} from "../engine/learnPathLayoutModel";

function readLearnPathSnapshot(scriptSummary: ScriptPhaseSummary): LearningProgressSnapshot {
  const lessons = lessonRepository.getAllWithProgress();
  const examResults = examRepository.getAllResults();
  const activeSessions = examRepository.getActiveSessionSummaries();
  return resolveLearningProgress(lessons, examResults, activeSessions, Date.now(), scriptSummary);
}

/**
 * State, focus hydration, scroll/jump tracking, and navigation controller for `LearnPathScreen`.
 */
export function useLearnPathController(
  scrollViewRef: React.RefObject<React.ComponentRef<typeof ScrollView> | null>
) {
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
    return { learned: m.learnedTotal, total: m.totalItems };
  });
  const [selectedScriptLesson, setSelectedScriptLesson] = useState<ScriptLessonStatusItem | null>(
    null
  );
  const [progress, setProgress] = useState<LearningProgressSnapshot>(() =>
    readLearnPathSnapshot(scriptSummary)
  );

  const [selectedChapter, setSelectedChapter] = useState<LessonWithProgress | null>(null);
  const [wordListMode, setWordListMode] = useState(false);
  const [completedStories, setCompletedStories] = useState<Record<string, ChapterStoryProgress>>(
    () => chapterStoryRepository.getCompletedStories()
  );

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
  }, [computeActiveAbsoluteRect, scrollViewRef]);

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

  const handleScrollViewportLayout = useCallback(
    (height: number) => {
      viewportHeightRef.current = height;
      tryPerformInitialAutoScroll();
      updateJumpVisibility();
    },
    [tryPerformInitialAutoScroll, updateJumpVisibility]
  );

  const handleJumpToActive = useCallback(() => {
    const rect = computeActiveAbsoluteRect();
    if (!rect) return;
    triggerSelectionHaptic();
    scrollViewRef.current?.scrollTo({
      y: Math.max(0, rect.y - 110),
      animated: true,
    });
  }, [computeActiveAbsoluteRect, scrollViewRef]);

  const selectedChapterWords = useMemo(() => {
    if (!selectedChapter) return [];
    return wordRepository.getForLesson(selectedChapter.id);
  }, [selectedChapter]);

  const selectedChapterWritableCount = useMemo(
    () => Math.min(5, selectedChapterWords.filter(isWordWritable).length),
    [selectedChapterWords]
  );

  const selectedChapterStory = useMemo(
    () => getChapterStoryAfterLesson(selectedChapter?.id),
    [selectedChapter?.id]
  );

  useRefreshOnReturn(
    useCallback(() => {
      const nextScriptSummary = resolveScriptPhaseSummary(
        studyContentRepository.getScriptLessonProgress(),
        studyContentRepository.isScriptPhaseSkipped(),
        examRepository.getResult(SCRIPT_PHASE_EXAM_KEY)
      );
      const next = readLearnPathSnapshot(nextScriptSummary);
      const nextMastery = analyticsRepository.getScriptMasteryBreakdown();
      setScriptSummary(nextScriptSummary);
      setScriptMasteryCounts({
        learned: nextMastery.learnedTotal,
        total: nextMastery.totalItems,
      });
      setProgress(next);
      setCompletedStories(chapterStoryRepository.getCompletedStories());
    }, [])
  );

  const openLesson = (lessonId: string, params?: LessonRouteParams) => {
    triggerImpactHaptic("light");
    router.push({
      pathname: "/lesson/[id]",
      params: {
        id: lessonId,
        ...(params?.mode ? { mode: params.mode } : {}),
        ...(params?.examKey ? { examKey: params.examKey } : {}),
      },
    });
  };

  const openExam = (examKey: string) => {
    triggerImpactHaptic("medium");
    router.push({ pathname: "/exam/[key]", params: { key: examKey } });
  };

  const handleTapChapterStory = (
    story: ChapterStoryDefinition,
    isUnlocked: boolean,
    anchorTitleNl: string
  ) => {
    if (!isUnlocked) {
      triggerNotificationHaptic("warning");
      Alert.alert(
        "Hoofdstukverhaal vergrendeld",
        `Rond eerst "${anchorTitleNl}" af om dit verhaal vrij te spelen.`
      );
      return;
    }
    triggerImpactHaptic("light");
    router.push({ pathname: "/chapter-story/[id]", params: { id: story.id } });
  };

  const handleOpenScriptLesson = (lessonId: ScriptLessonId) => {
    triggerImpactHaptic("light");
    router.push({ pathname: "/alphabet/lesson/[id]", params: { id: lessonId } });
  };

  const handleOpenPlacement = () => {
    triggerImpactHaptic("light");
    router.push({ pathname: "/alphabet/exam", params: { mode: "placement" } });
  };

  const handleOpenScriptPhaseExam = () => {
    triggerImpactHaptic("medium");
    router.push({ pathname: "/alphabet/exam", params: { mode: "phase" } });
  };

  const handleOpenScriptRemediation = () => {
    triggerImpactHaptic("light");
    router.push({
      pathname: "/alphabet/lesson/[id]",
      params: {
        id: "script_01_letters_a",
        mode: "remediation",
        examKey: SCRIPT_PHASE_EXAM_KEY,
      },
    });
  };

  const handleOpenAlphabetReference = () => {
    router.push({ pathname: "/alphabet", params: { tab: "letters" } });
  };

  /** A lock always leads somewhere: to the phase exam that is open now, or to its remediation. */
  const showPositionLockAlert = (titleNl: string, messageNl: string) => {
    const open = progress.openPhaseExam;
    if (!open) {
      Alert.alert(titleNl, messageNl);
      return;
    }
    Alert.alert(titleNl, messageNl, [
      { text: "Annuleren", style: "cancel" },
      open.needsRemediation
        ? {
            text: `Oefen je fouten voor fasetoets ${open.displayPhaseNum}`,
            onPress: () =>
              openLesson(open.remediationLessonId, { mode: "remediation", examKey: open.examKey }),
          }
        : {
            text: `Naar fasetoets ${open.displayPhaseNum}`,
            onPress: () => openExam(open.examKey),
          },
    ]);
  };

  const handleTapChapter = (lesson: LessonWithProgress) => {
    const lockInfo = progress.chapterLocks[lesson.id];
    if (lockInfo?.isLocked) {
      triggerNotificationHaptic("warning");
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
                    onPress: () =>
                      router.push({ pathname: "/alphabet/exam", params: { mode: "placement" } }),
                  },
                ]
              : []),
            primaryAction,
          ]
        );
        return;
      }
      showPositionLockAlert(
        "Hoofdstuk vergrendeld",
        lockInfo.messageNl ?? "Rond eerst je vorige stap af om dit hoofdstuk vrij te spelen."
      );
      return;
    }
    if (lesson.chapterState === "passed") {
      triggerSelectionHaptic();
      setWordListMode(false);
      setSelectedChapter(lesson);
      return;
    }
    if (lesson.chapterState === "needs_remediation") {
      openLesson(lesson.id, { mode: "remediation", examKey: `chapter_${lesson.id}` });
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
      triggerNotificationHaptic("warning");
      showPositionLockAlert(
        "Fasetoets vergrendeld",
        lockMessageNl ?? "Haal eerst de fasetoets van je huidige fase."
      );
      return;
    }
    if (needsRemediation && lastPhaseLessonId) {
      openLesson(lastPhaseLessonId, { mode: "remediation", examKey: phaseExamKey });
      return;
    }
    openExam(phaseExamKey);
  };

  const closeModal = () => {
    setSelectedChapter(null);
    setWordListMode(false);
  };

  const handleOpenSelectedChapterStory = selectedChapterStory
    ? () => {
        const storyId = selectedChapterStory.id;
        closeModal();
        triggerSelectionHaptic();
        router.push({ pathname: "/chapter-story/[id]", params: { id: storyId } });
      }
    : undefined;

  const handleRefreshChapter = (id: string) => {
    closeModal();
    router.push({ pathname: "/lesson/[id]", params: { id, mode: "refresh" } });
  };

  const handleStartChapterWriting = (id: string) => {
    closeModal();
    router.push({ pathname: "/lesson/[id]", params: { id, mode: "write" } });
  };

  const handleRetakeChapterExam = (id: string) => {
    closeModal();
    openExam(`chapter_${id}`);
  };

  const handleOpenChapterWordList = () => {
    if (!selectedChapter) return;
    triggerSelectionHaptic();
    setWordListMode(true);
  };

  return {
    scriptSummary,
    scriptMasteryCounts,
    selectedScriptLesson,
    setSelectedScriptLesson,
    progress,
    selectedChapter,
    wordListMode,
    chapterWords: wordListMode ? selectedChapterWords : [],
    completedStories,
    jumpDirection,
    curriculumParts,
    headerSubtitle,
    activeJumpTarget,
    selectedChapterWritableCount,
    selectedChapterStory,
    handleMeasurePartLayout,
    handleMeasureActiveInPart,
    handleScroll,
    handleScrollViewportLayout,
    handleJumpToActive,
    handleTapChapterStory,
    handleOpenScriptLesson,
    handleOpenPlacement,
    handleOpenScriptPhaseExam,
    handleOpenScriptRemediation,
    handleOpenAlphabetReference,
    handleTapChapter,
    handleTapPhaseExam,
    closeModal,
    handleOpenSelectedChapterStory,
    handleRefreshChapter,
    handleStartChapterWriting,
    handleRetakeChapterExam,
    handleOpenChapterWordList,
  };
}
