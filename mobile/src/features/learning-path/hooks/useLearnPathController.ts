import { getScriptWording } from "../../../engine/scriptWording";
import React, { useCallback, useMemo, useState } from "react";
import { Alert, ScrollView } from "react-native";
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
  LessonWithProgress,
  paradigmProgressRepository,
  wordRepository,
} from "../../../core/db/repositories";
import { PhaseChapter } from "../../../engine/learningProgress";
import { readLearningProgress, getSertoAccess } from "../../../engine/learningProgressReader";
import { isWordWritable } from "../../../engine/lessonSession";
import { BEFORE_START_LABEL_NL } from "../../../engine/chapterCountsFormatter";
import { useRefreshOnReturn } from "../../../hooks/useRefreshOnReturn";
import { ScriptLessonId, ScriptLessonStatusItem } from "../../alphabet/engine/scriptCurriculum";
import type { LessonRouteParams } from "../../lesson/model/lessonCompletionModel";
import { SCRIPT_PHASE_EXAM_KEY } from "../../alphabet/engine/scriptExamEngine";
import type { ChapterStoryDefinition } from "../../chapter-story/model/chapterStoryCurriculum";
import { getChapterStoryAfterLesson } from "../../chapter-story/model/chapterStoryModel";
import {
  buildCurriculumParts,
  buildLearnPathHeaderSubtitle,
  getActiveJumpTarget,
} from "../engine/learnPathLayoutModel";
import { useAppStore } from "../../../store/useAppStore";
import type { ScriptRoundDefinition } from "../../alphabet/engine/scriptRounds";
import { getLearningPath } from "../../../engine/learningPathMeta";
import { buildScriptLessonHref } from "../../../engine/courseStepRoute";
import { buildScriptStops } from "../engine/scriptStopsModel";
import { useLearnPathScroll } from "./useLearnPathScroll";

/**
 * State, focus hydration, and navigation controller for `LearnPathScreen`.
 */
export function useLearnPathController(
  scrollViewRef: React.RefObject<React.ComponentRef<typeof ScrollView> | null>
) {
  const router = useRouter();

  const [progress, setProgress] = useState(() => readLearningProgress());
  const scriptSummary = progress.scriptPhase;
  const [scriptMasteryCounts, setScriptMasteryCounts] = useState(() => {
    const m = analyticsRepository.getScriptMasteryBreakdown();
    return { learned: m.learnedTotal, total: m.totalItems };
  });
  const [selectedScriptLesson, setSelectedScriptLesson] = useState<ScriptLessonStatusItem | null>(
    null
  );

  const [selectedChapter, setSelectedChapter] = useState<LessonWithProgress | null>(null);
  const [wordListMode, setWordListMode] = useState(false);
  const [completedStories, setCompletedStories] = useState<Record<string, ChapterStoryProgress>>(
    () => chapterStoryRepository.getCompletedStories()
  );

  const [paradigmsByLesson, setParadigmsByLesson] = useState(() =>
    paradigmProgressRepository.getByLesson()
  );

  const scroll = useLearnPathScroll(scrollViewRef);

  const curriculumParts = useMemo(() => buildCurriculumParts(progress), [progress]);
  const headerSubtitle = useMemo(
    () => buildLearnPathHeaderSubtitle(progress, scriptSummary),
    [progress, scriptSummary]
  );
  const learningGoal = useAppStore((state) => state.learningGoal);
  const scriptStops = useMemo(
    () => buildScriptStops(scriptSummary, learningGoal, progress.phases),
    [scriptSummary, learningGoal, progress.phases]
  );
  const activeJumpTarget = useMemo(
    () => getActiveJumpTarget(progress, scriptSummary),
    [progress, scriptSummary]
  );

  const selectedChapterWords = useMemo(() => {
    if (!selectedChapter) return [];
    return wordRepository.getForLesson(selectedChapter.id);
  }, [selectedChapter]);

  const selectedChapterWritableCount = useMemo(() => {
    const { isOpen } = getSertoAccess(learningGoal, scriptSummary);
    const writable = selectedChapterWords.filter((w) => isWordWritable(w) && isOpen(w.suraytSerto));
    return Math.min(5, writable.length);
  }, [selectedChapterWords, learningGoal, scriptSummary]);

  const selectedChapterStory = useMemo(
    () => getChapterStoryAfterLesson(selectedChapter?.id),
    [selectedChapter?.id]
  );

  useRefreshOnReturn(
    useCallback(() => {
      const nextMastery = analyticsRepository.getScriptMasteryBreakdown();
      setScriptMasteryCounts({
        learned: nextMastery.learnedTotal,
        total: nextMastery.totalItems,
      });
      setProgress(readLearningProgress());
      setCompletedStories(chapterStoryRepository.getCompletedStories());
      setParadigmsByLesson(paradigmProgressRepository.getByLesson());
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

  const handleOpenScriptLesson = (lessonId: ScriptLessonId, round?: ScriptRoundDefinition) => {
    triggerImpactHaptic("light");
    const { nextRound } = scriptSummary;
    // Beside the words a started script lesson goes on with its next round.
    const isStarted = getLearningPath().scriptSchedule && nextRound?.lessonId === lessonId;
    router.push(buildScriptLessonHref(lessonId, round ?? (isStarted ? nextRound : undefined)));
  };

  const handleOpenScriptPhaseExam = () => {
    triggerImpactHaptic("medium");
    router.push("/alphabet/exam");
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

  const handleOpenParadigm = (paradigmId: string) => {
    triggerImpactHaptic("light");
    router.push({ pathname: "/paradigms/practice/[id]", params: { id: paradigmId } });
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
            text: `Oefen je fouten voor Fasetoets ${open.displayPhaseNum}`,
            onPress: () =>
              openLesson(open.remediationLessonId, { mode: "remediation", examKey: open.examKey }),
          }
        : {
            text: `Naar Fasetoets ${open.displayPhaseNum}`,
            onPress: () => openExam(open.examKey),
          },
    ]);
  };

  /** Such a row never starts the clock by itself: with every word learned the learner chooses. */
  const openLeftBehindChapter = (lesson: PhaseChapter) => {
    if (lesson.chapterState === "needs_remediation") {
      openLesson(lesson.id, { mode: "remediation", examKey: `chapter_${lesson.id}` });
      return;
    }
    if (lesson.chapterState !== "ready_for_exam") {
      openLesson(lesson.id);
      return;
    }
    Alert.alert(
      lesson.displayStatus === "skipped" ? "Overgeslagen hoofdstuk" : BEFORE_START_LABEL_NL,
      "Je kent alle woorden van dit hoofdstuk al. Je kunt ze opfrissen of meteen de hoofdstuktoets doen.",
      [
        { text: "Annuleren", style: "cancel" },
        { text: "Woorden opfrissen", onPress: () => openLesson(lesson.id, { mode: "refresh" }) },
        { text: "Start hoofdstuktoets", onPress: () => openExam(`chapter_${lesson.id}`) },
      ]
    );
  };

  const handleTapChapter = (lesson: PhaseChapter) => {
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
                text: "Start Fasetoets 1",
                onPress: () => handleOpenScriptPhaseExam(),
              }
            : {
                text: "Start het schrift",
                onPress: () =>
                  handleOpenScriptLesson(scriptSummary.activeLesson?.id ?? "script_01_letters_a"),
              };

        Alert.alert(
          "Rond eerst Deel 1 af",
          lockInfo.messageNl ?? getScriptWording().chapterLockNl ?? "",
          [
            { text: "Annuleren", style: "cancel" },
            ...(scriptSummary.isPhaseExamEarly && !scriptSummary.phaseExamNeedsRemediation
              ? [{ text: "Naar Fasetoets 1", onPress: handleOpenScriptPhaseExam }]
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
    if (lesson.displayStatus === "skipped" || lesson.displayStatus === "before_start") {
      openLeftBehindChapter(lesson);
      return;
    }
    if (lesson.displayStatus === "passed") {
      triggerSelectionHaptic();
      setWordListMode(false);
      setSelectedChapter(lesson);
      return;
    }
    if (lesson.displayStatus === "needs_remediation") {
      openLesson(lesson.id, { mode: "remediation", examKey: `chapter_${lesson.id}` });
      return;
    }
    if (lesson.displayStatus === "ready_for_exam") {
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
    ...scroll,
    scriptSummary,
    scriptMasteryCounts,
    selectedScriptLesson,
    setSelectedScriptLesson,
    progress,
    selectedChapter,
    wordListMode,
    chapterWords: wordListMode ? selectedChapterWords : [],
    completedStories,
    curriculumParts,
    headerSubtitle,
    activeJumpTarget,
    scriptStops,
    paradigmsByLesson,
    selectedChapterWritableCount,
    selectedChapterStory,
    handleTapChapterStory,
    handleOpenScriptLesson,
    handleOpenScriptPhaseExam,
    handleOpenScriptRemediation,
    handleOpenAlphabetReference,
    handleOpenParadigm,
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
