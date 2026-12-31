import { useCallback, useState } from "react";
import {
  analyticsRepository,
  lessonRepository,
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
import { readLearningProgress } from "../../../engine/learningProgressReader";
import { showsFirstRound } from "../../../engine/lessonStartModel";
import { syncUserStatsFromDb } from "../../../engine/tracker";
import { useRefreshOnReturn } from "../../../hooks/useRefreshOnReturn";
import { useAppStore } from "../../../store/useAppStore";
import {
  resolveScriptPhaseSummary,
  ScriptPhaseSummary,
} from "../../alphabet/engine/scriptCurriculum";

export interface DashboardSnapshot {
  progress: LearningProgressSnapshot;
  /** New words in the first round, only when the next lesson card shows them. */
  firstRoundNewWords: number | null;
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
  progress: LearningProgressSnapshot;
  /** New words in the first round, only when the next lesson card shows them. */
  firstRoundNewWords: number | null;
  breakdown: VocabularyBreakdown;
  scriptDueCount: number;
  scriptLearnedCount: number;
  dictionaryWordCount: number;
  wordOfTheDay: WordRow | null;
  scriptPhase: ScriptPhaseSummary;
  onboardingPrefs: OnboardingPreferences;
}

const EMPTY_BREAKDOWN: VocabularyBreakdown = {
  total: 0,
  newCount: 0,
  learningCount: 0,
  reviewCount: 0,
  almostMasteredCount: 0,
  masteredCount: 0,
  dueNowCount: 0,
};

const EMPTY_ONBOARDING_PREFS: OnboardingPreferences = {
  completed: false,
  learnerProfile: "beginner",
  legalAcceptedAt: null,
  legalVersion: null,
};

function createEmptyRawDashboardData(nowMs = Date.now()): RawDashboardData {
  const scriptPhase = resolveScriptPhaseSummary({}, false, null);
  return {
    progress: resolveLearningProgress([], {}, [], nowMs, scriptPhase),
    firstRoundNewWords: null,
    breakdown: EMPTY_BREAKDOWN,
    scriptDueCount: 0,
    scriptLearnedCount: 0,
    dictionaryWordCount: 0,
    wordOfTheDay: null,
    scriptPhase,
    onboardingPrefs: EMPTY_ONBOARDING_PREFS,
  };
}

function readFirstRoundNewWords({ primaryAction }: LearningProgressSnapshot): number | null {
  if (primaryAction?.kind !== "lesson" || !showsFirstRound(primaryAction.lesson)) return null;
  try {
    return lessonRepository.countNextRoundNewWords(primaryAction.lesson);
  } catch (err) {
    console.warn("Failed to read the size of the first round:", err);
    return null;
  }
}

function readRawDashboardData(nowMs = Date.now()): RawDashboardData {
  const progress = readLearningProgress(undefined, nowMs);
  const onboardingPrefs = studyContentRepository.getOnboardingPreferences();
  const breakdown = analyticsRepository.getVocabularyBreakdown(nowMs);
  const dictionaryWordCount = wordRepository.getTotalWordCount();
  const wordOfTheDay = wordRepository.getWordOfTheDay();

  return {
    progress,
    firstRoundNewWords: readFirstRoundNewWords(progress),
    breakdown,
    scriptDueCount: analyticsRepository.getDueScriptReviewCount(nowMs),
    scriptLearnedCount: analyticsRepository.getScriptLearnedCount(),
    dictionaryWordCount,
    wordOfTheDay,
    scriptPhase: progress.scriptPhase,
    onboardingPrefs,
  };
}

export interface UseDashboardSnapshotOptions {
  enabled?: boolean;
}

/**
 * Synchronously hydrates the dashboard snapshot on initial mount (when `enabled`)
 * and refreshes on return. Live exam countdown ticking is owned locally by
 * `ResumeExamHeroCard`, which invokes `refreshSnapshot()` once on timer expiry.
 */
export function useDashboardSnapshot(options: UseDashboardSnapshotOptions = {}): DashboardSnapshot {
  const enabled = options.enabled ?? true;
  const [raw, setRaw] = useState<RawDashboardData>(() =>
    enabled ? readRawDashboardData() : createEmptyRawDashboardData()
  );

  const refreshSnapshot = useCallback(() => {
    if (!enabled) return;
    try {
      syncUserStatsFromDb();
      useAppStore
        .getState()
        .setCloudBackupNoticeSeen(progressBackupRepository.isBackupNoticeSeen());
    } catch {
      // Ignore transient sync errors on initial DB bootstrap
    }
    setRaw(readRawDashboardData());
  }, [enabled]);

  useRefreshOnReturn(refreshSnapshot);

  return {
    progress: raw.progress,
    firstRoundNewWords: raw.firstRoundNewWords,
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
