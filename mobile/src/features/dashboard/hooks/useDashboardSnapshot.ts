import { useCallback, useMemo, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import {
  ActiveExamSessionSummary,
  analyticsRepository,
  examRepository,
  ExamResultRow,
  lessonRepository,
  LessonWithProgress,
  OnboardingPreferences,
  progressBackupRepository,
  studyContentRepository,
  VocabularyBreakdown,
  wordRepository,
} from "../../../core/db/repositories";
import { WordRow } from "../../../db/schema";
import {
  LearningProgressSnapshot,
  resolveLearningProgress,
} from "../../../engine/learningProgress";
import { syncUserStatsFromDb } from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import {
  resolveScriptPhaseSummary,
  ScriptPhaseSummary,
} from "../../alphabet/engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../../alphabet/engine/scriptExamEngine";

export interface DashboardSnapshot {
  progress: LearningProgressSnapshot;
  breakdown: VocabularyBreakdown;
  scriptDueCount: number;
  scriptLearnedCount: number;
  dictionaryWordCount: number;
  wordOfTheDay: WordRow | null;
  scriptPhase: ScriptPhaseSummary;
  onboardingPrefs: OnboardingPreferences;
  refreshSnapshot: () => void;
}

interface RawDashboardData {
  lessons: LessonWithProgress[];
  examResults: Record<string, ExamResultRow>;
  activeSessions: ActiveExamSessionSummary[];
  breakdown: VocabularyBreakdown;
  scriptDueCount: number;
  scriptLearnedCount: number;
  dictionaryWordCount: number;
  wordOfTheDay: WordRow | null;
  scriptPhase: ScriptPhaseSummary;
  onboardingPrefs: OnboardingPreferences;
  fetchedAtMs: number;
}

const EMPTY_BREAKDOWN: VocabularyBreakdown = {
  total: 0,
  newCount: 0,
  learningCount: 0,
  reviewCount: 0,
  masteredCount: 0,
  dueNowCount: 0,
};

const EMPTY_ONBOARDING_PREFS: OnboardingPreferences = {
  completed: false,
  learnerProfile: "beginner",
  scriptAutoPlayAudio: true,
  scriptSpeakingMode: "all",
  legalAcceptedAt: null,
  legalVersion: null,
};

function createEmptyRawDashboardData(nowMs = Date.now()): RawDashboardData {
  return {
    lessons: [],
    examResults: {},
    activeSessions: [],
    breakdown: EMPTY_BREAKDOWN,
    scriptDueCount: 0,
    scriptLearnedCount: 0,
    dictionaryWordCount: 0,
    wordOfTheDay: null,
    scriptPhase: resolveScriptPhaseSummary({}, false, null),
    onboardingPrefs: EMPTY_ONBOARDING_PREFS,
    fetchedAtMs: nowMs,
  };
}

function readRawDashboardData(nowMs = Date.now()): RawDashboardData {
  const lessons = lessonRepository.getAllWithProgress();
  const examResults = examRepository.getAllResults();
  const activeSessions = examRepository.getActiveSessionSummaries();
  const onboardingPrefs = studyContentRepository.getOnboardingPreferences();
  const scriptPhase = resolveScriptPhaseSummary(
    studyContentRepository.getScriptLessonProgress(),
    studyContentRepository.isScriptPhaseSkipped(),
    examResults[SCRIPT_PHASE_EXAM_KEY] ?? null
  );
  const breakdown = analyticsRepository.getVocabularyBreakdown(nowMs);
  const dictionaryWordCount = wordRepository.getTotalWordCount();
  const wordOfTheDay = wordRepository.getWordOfTheDay();

  return {
    lessons,
    examResults,
    activeSessions,
    breakdown,
    scriptDueCount: scriptPhase.isSkipped
      ? 0
      : analyticsRepository.getDueScriptReviewCount(nowMs, true),
    scriptLearnedCount: scriptPhase.isSkipped ? 0 : analyticsRepository.getScriptLearnedCount(),
    dictionaryWordCount,
    wordOfTheDay,
    scriptPhase,
    onboardingPrefs,
    fetchedAtMs: nowMs,
  };
}

export interface UseDashboardSnapshotOptions {
  enabled?: boolean;
}

/**
 * Synchronously hydrates the dashboard snapshot on initial mount (when `enabled`)
 * and refreshes on tab focus. Live exam countdown ticking is owned locally by
 * `ResumeExamHeroCard`, which invokes `refreshSnapshot()` once on timer expiry.
 */
export function useDashboardSnapshot(
  options: UseDashboardSnapshotOptions = {}
): DashboardSnapshot {
  const enabled = options.enabled ?? true;
  const [raw, setRaw] = useState<RawDashboardData>(() =>
    enabled ? readRawDashboardData() : createEmptyRawDashboardData()
  );
  const hasFocusedOnceRef = useRef(false);

  const refreshSnapshot = useCallback(() => {
    if (!enabled) return;
    try {
      syncUserStatsFromDb();
      useAppStore.getState().setCloudBackupNoticeSeen(progressBackupRepository.isBackupNoticeSeen());
    } catch {
      // Ignore transient sync errors on initial DB bootstrap
    }
    setRaw(readRawDashboardData());
  }, [enabled]);

  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      if (!hasFocusedOnceRef.current) {
        hasFocusedOnceRef.current = true;
        return;
      }
      refreshSnapshot();
    }, [enabled, refreshSnapshot])
  );

  const progress = useMemo(
    () =>
      resolveLearningProgress(
        raw.lessons,
        raw.examResults,
        raw.activeSessions,
        raw.fetchedAtMs,
        raw.scriptPhase
      ),
    [raw.lessons, raw.examResults, raw.activeSessions, raw.fetchedAtMs, raw.scriptPhase]
  );

  return {
    progress,
    breakdown: raw.breakdown,
    scriptDueCount: raw.scriptDueCount,
    scriptLearnedCount: raw.scriptLearnedCount,
    dictionaryWordCount: raw.dictionaryWordCount,
    wordOfTheDay: raw.wordOfTheDay,
    scriptPhase: raw.scriptPhase,
    onboardingPrefs: raw.onboardingPrefs,
    refreshSnapshot,
  };
}
