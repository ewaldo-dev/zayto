import { useCallback, useState } from "react";
import {
  analyticsRepository,
  lessonRepository,
  missedWordsRepository,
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
import { readRoundSigns, type RoundSign } from "../../alphabet/model/roundSigns";
import { resolvePlannedReviewCounts } from "../../review/model/reviewDueModel";
import { limitMissedWords } from "../../review/model/reviewSessionRoute";
import type { PracticeSupply } from "../model/practiceSuggestionModel";

export interface DashboardSnapshot {
  progress: LearningProgressSnapshot;
  /** New words in the first round, only when the next lesson card shows them. */
  firstRoundNewWords: number | null;
  /** The signs of the letter round, only when that is the main step. */
  letterSigns: readonly RoundSign[];
  breakdown: VocabularyBreakdown;
  practice: PracticeSupply;
  wordOfTheDay: WordRow | null;
  scriptPhase: ScriptPhaseSummary;
  onboardingPrefs: OnboardingPreferences;
  refreshSnapshot: () => void;
}

interface RawDashboardData {
  progress: LearningProgressSnapshot;
  /** New words in the first round, only when the next lesson card shows them. */
  firstRoundNewWords: number | null;
  /** The signs of the letter round, only when that is the main step. */
  letterSigns: readonly RoundSign[];
  breakdown: VocabularyBreakdown;
  practice: PracticeSupply;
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

const EMPTY_PRACTICE: PracticeSupply = { missedWordIds: [], reviewCount: 0, reviewLoad: 0 };

function createEmptyRawDashboardData(nowMs = Date.now()): RawDashboardData {
  const scriptPhase = resolveScriptPhaseSummary({}, false, null);
  return {
    progress: resolveLearningProgress([], {}, [], nowMs, scriptPhase),
    firstRoundNewWords: null,
    letterSigns: [],
    breakdown: EMPTY_BREAKDOWN,
    practice: EMPTY_PRACTICE,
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

function readLetterSigns({ primaryAction }: LearningProgressSnapshot): RoundSign[] {
  if (primaryAction?.kind !== "script_lesson" || !primaryAction.round) return [];
  try {
    return readRoundSigns(primaryAction.round);
  } catch (err) {
    console.warn("Failed to read the signs of the letter round:", err);
    return [];
  }
}

/** Both kinds are cut to one round, so a long backlog never outweighs a few fresh mistakes. */
function readPracticeSupply(wordDueCount: number, nowMs: number): PracticeSupply {
  try {
    const missedWordIds = limitMissedWords(missedWordsRepository.getMissedTodayIds(nowMs));
    const { wordCount, scriptCount, paradigmCount, totalCount } = resolvePlannedReviewCounts(
      wordDueCount,
      analyticsRepository.getDueScriptReviewCount(nowMs),
      analyticsRepository.getDueParadigmReviewCount(nowMs)
    );
    return {
      missedWordIds,
      reviewCount: totalCount,
      reviewLoad: totalCount
        ? analyticsRepository.getForgettingLoad(wordCount, scriptCount, nowMs, paradigmCount)
        : 0,
    };
  } catch (err) {
    console.warn("Failed to read the practice suggestion:", err);
    return EMPTY_PRACTICE;
  }
}

function readRawDashboardData(nowMs = Date.now()): RawDashboardData {
  const progress = readLearningProgress(undefined, nowMs);
  const onboardingPrefs = studyContentRepository.getOnboardingPreferences();
  const breakdown = analyticsRepository.getVocabularyBreakdown(nowMs);
  const wordOfTheDay = wordRepository.getWordOfTheDay();

  return {
    progress,
    firstRoundNewWords: readFirstRoundNewWords(progress),
    letterSigns: readLetterSigns(progress),
    breakdown,
    practice: readPracticeSupply(breakdown.dueNowCount, nowMs),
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
    letterSigns: raw.letterSigns,
    breakdown: raw.breakdown,
    practice: raw.practice,
    wordOfTheDay: raw.wordOfTheDay,
    scriptPhase: raw.scriptPhase,
    onboardingPrefs: raw.onboardingPrefs,
    refreshSnapshot,
  };
}
