import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import {
  ActiveExamSessionSummary,
  analyticsRepository,
  examRepository,
  ExamResultRow,
  lessonRepository,
  LessonWithProgress,
  OnboardingPreferences,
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

/**
 * Synchronously hydrates the dashboard snapshot on initial mount and refreshes on tab focus.
 * During an active exam session, ticks only `nowMs` in memory every second and triggers at most
 * one DB refresh when the timer reaches 0:00 (avoiding per-second SQLite polling).
 */
export function useDashboardSnapshot(): DashboardSnapshot {
  const [raw, setRaw] = useState<RawDashboardData>(() => readRawDashboardData());
  const [nowMs, setNowMs] = useState<number>(() => raw.fetchedAtMs);
  const hasFocusedOnceRef = useRef(false);
  const wasLiveExamKeyRef = useRef<string | null>(null);
  const expiredRefreshDoneForKeyRef = useRef<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!hasFocusedOnceRef.current) {
        hasFocusedOnceRef.current = true;
        return;
      }
      try {
        syncUserStatsFromDb();
      } catch {
        // Ignore transient sync errors on initial DB bootstrap
      }
      const next = readRawDashboardData();
      wasLiveExamKeyRef.current = null;
      expiredRefreshDoneForKeyRef.current = null;
      setRaw(next);
      setNowMs(next.fetchedAtMs);
    }, [])
  );

  const progress = useMemo(
    () =>
      resolveLearningProgress(
        raw.lessons,
        raw.examResults,
        raw.activeSessions,
        nowMs,
        raw.scriptPhase
      ),
    [raw.lessons, raw.examResults, raw.activeSessions, nowMs, raw.scriptPhase]
  );

  const liveExamKey =
    progress.primaryAction?.kind === "resume_exam" ? progress.primaryAction.session.examKey : null;
  const expiredExamKey =
    progress.primaryAction?.kind === "expired_exam" ? progress.primaryAction.session.examKey : null;

  useEffect(() => {
    if (!liveExamKey) return;
    wasLiveExamKeyRef.current = liveExamKey;
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [liveExamKey]);

  useEffect(() => {
    if (
      !expiredExamKey ||
      wasLiveExamKeyRef.current !== expiredExamKey ||
      expiredRefreshDoneForKeyRef.current === expiredExamKey
    ) {
      return;
    }
    expiredRefreshDoneForKeyRef.current = expiredExamKey;
    const next = readRawDashboardData();
    setRaw(next);
    setNowMs(next.fetchedAtMs);
  }, [expiredExamKey]);

  return {
    progress,
    breakdown: raw.breakdown,
    scriptDueCount: raw.scriptDueCount,
    scriptLearnedCount: raw.scriptLearnedCount,
    dictionaryWordCount: raw.dictionaryWordCount,
    wordOfTheDay: raw.wordOfTheDay,
    scriptPhase: raw.scriptPhase,
    onboardingPrefs: raw.onboardingPrefs,
  };
}
