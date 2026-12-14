import { useCallback, useMemo, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import {
  analyticsRepository,
  ExamResultRow,
  examRepository,
  HeatmapDayCell,
  lessonRepository,
  ScriptMasteryBreakdown,
  StruggleWordItem,
  studyContentRepository,
  VocabularyBreakdown,
  wordRepository,
} from "../../../core/db/repositories";
import {
  LearningProgressSnapshot,
  resolveLearningProgress,
} from "../../../engine/learningProgress";
import { getLevelProgress } from "../../../engine/levels";
import { syncUserStatsFromDb } from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import {
  resolveScriptPhaseSummary,
  ScriptPhaseSummary,
} from "../../alphabet/engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../../alphabet/engine/scriptExamEngine";
import {
  buildInkMosaicGroups,
  buildPassportStages,
  resolvePhaseAwareLearnedKpi,
  summarizeWeekActivity,
} from "../model/statsModel";

interface StatsSnapshot {
  weekCells: HeatmapDayCell[];
  breakdown: VocabularyBreakdown;
  dictionaryWordCount: number;
  scriptMastery: ScriptMasteryBreakdown;
  struggleWords: StruggleWordItem[];
  scriptPhase: ScriptPhaseSummary;
  progress: LearningProgressSnapshot;
  examResults: Record<string, ExamResultRow>;
}

function readStatsSnapshot(): StatsSnapshot {
  const nowMs = Date.now();
  const lessons = lessonRepository.getAllWithProgress();
  const examResults = examRepository.getAllResults();
  const activeSessions = examRepository.getActiveSessionSummaries();
  const scriptPhase = resolveScriptPhaseSummary(
    studyContentRepository.getScriptLessonProgress(),
    studyContentRepository.isScriptPhaseSkipped(),
    examResults[SCRIPT_PHASE_EXAM_KEY] ?? null
  );
  const progress = resolveLearningProgress(
    lessons,
    examResults,
    activeSessions,
    nowMs,
    scriptPhase
  );

  return {
    weekCells: analyticsRepository.getYearlyActivityHeatmap(7),
    breakdown: analyticsRepository.getVocabularyBreakdown(nowMs),
    dictionaryWordCount: wordRepository.getTotalWordCount(),
    scriptMastery: analyticsRepository.getScriptMasteryBreakdown(),
    struggleWords: analyticsRepository.getStruggleWords(5),
    scriptPhase,
    progress,
    examResults,
  };
}

export function useStatsController() {
  const currentStreak = useAppStore((s) => s.currentStreak);
  const longestStreak = useAppStore((s) => s.longestStreak);
  const totalXp = useAppStore((s) => s.totalXp);
  const todayXp = useAppStore((s) => s.todayXp);
  const dailyGoalXp = useAppStore((s) => s.dailyGoalXp);

  const [snapshot, setSnapshot] = useState<StatsSnapshot>(() => readStatsSnapshot());
  const [selectedDayIndex, setSelectedDayIndex] = useState<number | null>(null);
  const [toggledStageMap, setToggledStageMap] = useState<Record<string, boolean>>({});
  const hasFocusedOnceRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (!hasFocusedOnceRef.current) {
        hasFocusedOnceRef.current = true;
        return;
      }
      try {
        syncUserStatsFromDb();
      } catch {
        // Ignore transient sync errors on initial bootstrap
      }
      setSnapshot(readStatsSnapshot());
    }, [])
  );

  const levelProgress = useMemo(() => getLevelProgress(totalXp), [totalXp]);
  const weekSummary = useMemo(
    () => summarizeWeekActivity(snapshot.weekCells),
    [snapshot.weekCells]
  );
  const effectiveSelectedDayIndex =
    selectedDayIndex !== null && selectedDayIndex < snapshot.weekCells.length
      ? selectedDayIndex
      : weekSummary.defaultSelectedIndex;

  const learnedKpi = useMemo(
    () =>
      resolvePhaseAwareLearnedKpi(snapshot.progress, snapshot.scriptMastery, snapshot.breakdown),
    [snapshot.progress, snapshot.scriptMastery, snapshot.breakdown]
  );

  const inkGroups = useMemo(
    () => buildInkMosaicGroups(snapshot.scriptMastery),
    [snapshot.scriptMastery]
  );

  const passportStages = useMemo(
    () =>
      buildPassportStages(
        snapshot.progress,
        snapshot.scriptPhase,
        snapshot.scriptMastery,
        snapshot.examResults
      ),
    [snapshot.progress, snapshot.scriptPhase, snapshot.scriptMastery, snapshot.examResults]
  );

  const toggleStage = useCallback((stageKey: string, currentExpanded: boolean) => {
    setToggledStageMap((prev) => ({
      ...prev,
      [stageKey]: !currentExpanded,
    }));
  }, []);

  const isStageExpanded = useCallback(
    (stageKey: string, defaultExpanded: boolean) => {
      if (Object.prototype.hasOwnProperty.call(toggledStageMap, stageKey)) {
        return toggledStageMap[stageKey];
      }
      return defaultExpanded;
    },
    [toggledStageMap]
  );

  return {
    currentStreak,
    longestStreak,
    totalXp,
    todayXp,
    dailyGoalXp,
    levelProgress,
    weekCells: snapshot.weekCells,
    weekSummary,
    selectedDayIndex: effectiveSelectedDayIndex,
    setSelectedDayIndex,
    learnedKpi,
    breakdown: snapshot.breakdown,
    dictionaryWordCount: snapshot.dictionaryWordCount,
    scriptMastery: snapshot.scriptMastery,
    inkGroups,
    struggleWords: snapshot.struggleWords,
    passportStages,
    toggleStage,
    isStageExpanded,
  };
}
