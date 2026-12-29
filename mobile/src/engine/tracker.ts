import { SkillPillar, SrsCardRow, SrsItemType } from "../db/schema";
import {
  calculateNextSrsState,
  calculateRetryRecoveryState,
  deriveRatingFromPerformance,
  ReviewRating,
} from "./srs";
import { requiredScriptPillars, ScriptItemKind } from "./scriptItemKind";
import { getLevelProgress } from "./levels";
import { SyncedUserStats, useAppStore } from "../store/useAppStore";
import {
  isMeaningQualifyingPillar,
  trackerRepository,
  TrackerBatchAttemptEntry,
  TrackerCardDecision,
} from "../core/db/repositories";
import {
  markProgressBackupDirty,
  scheduleDeferredProgressBackupSync,
} from "../core/backup/progressBackupService";

let sessionCompletedListener: (() => void) | null = null;

/** Lets the app shell react to every completed session without the engine knowing features. */
export function setSessionCompletedListener(listener: (() => void) | null): void {
  sessionCompletedListener = listener;
}

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Reads persistent XP and streak stats directly from SQLite (single source of truth)
 * and hydrates Zustand atomically. Used on app start and tab focus: it recomputes the
 * longest streak from full history.
 */
export function syncUserStatsFromDb(): SyncedUserStats {
  const stats = trackerRepository.getStatsSnapshot(getTodayIsoDate());
  useAppStore.getState().hydrateStatsFromDb(stats);
  return stats;
}

/**
 * Cheap refresh after a single answer: only total XP, today's XP and the current streak
 * are re-read, while the longest streak keeps its stored maximum.
 */
function refreshStatsAfterActivity(): SyncedUserStats {
  const todayIso = getTodayIsoDate();
  const storedLongest = useAppStore.getState().longestStreak;
  const stats: SyncedUserStats =
    storedLongest === 0
      ? trackerRepository.getStatsSnapshot(todayIso)
      : (() => {
          const quick = trackerRepository.getQuickStats(todayIso);
          return {
            ...quick,
            longestStreak: Math.max(storedLongest, quick.currentStreak),
          };
        })();
  useAppStore.getState().hydrateStatsFromDb(stats);
  return stats;
}

/**
 * Checks whether newly earned XP crossed a level threshold and queues a Level-Up event.
 */
function checkAndQueueLevelUp(
  oldTotalXp: number,
  newTotalXp: number,
  showImmediately: boolean
): void {
  const oldProg = getLevelProgress(oldTotalXp);
  const newProg = getLevelProgress(newTotalXp);
  if (newProg.level > oldProg.level) {
    useAppStore.getState().queueLevelUp(
      {
        fromLevel: oldProg.level,
        toLevel: newProg.level,
        tier: newProg.tier,
        totalXp: newTotalXp,
      },
      showImmediately
    );
  }
}

export interface RecordExerciseParams {
  itemId: string;
  itemType?: SrsItemType;
  skillPillar: SkillPillar;
  isCorrect: boolean;
  responseTimeMs: number;
  explicitRating?: ReviewRating;
  studyDurationSeconds?: number;
  isRetry?: boolean;
  immediateLevelUpModal?: boolean;
}

function buildExerciseAttemptEntry(
  params: RecordExerciseParams,
  nowMs: number,
  todayIso: string
): { entry: TrackerBatchAttemptEntry; xpEarned: number; rating: ReviewRating } {
  const rating =
    params.explicitRating ?? deriveRatingFromPerformance(params.isCorrect, params.responseTimeMs);

  // Balanced anti-farming XP economy:
  // 0 XP on error or retry; +8 XP for harder modalities; +5 XP for basic recognition
  const xpEarned =
    !params.isCorrect || params.isRetry ? 0 : params.skillPillar === "vocabulary" ? 5 : 8;

  const addedSeconds =
    params.studyDurationSeconds ?? Math.max(2, Math.round(params.responseTimeMs / 1000));

  const computeNext = (
    card: SrsCardRow,
    passedPillars: readonly SkillPillar[],
    resolvedItemType: SrsItemType,
    resolvedScriptItemKind?: ScriptItemKind
  ): TrackerCardDecision => {
    const nextState = params.isRetry
      ? calculateRetryRecoveryState({
          card,
          isCorrect: params.isCorrect,
          responseTimeMs: params.responseTimeMs,
          nowMs,
        })
      : calculateNextSrsState({
          card,
          rating,
          responseTimeMs: params.responseTimeMs,
          nowMs,
        });

    const meaningQualified =
      card.meaningQualified === 1 ||
      (params.isCorrect && isMeaningQualifyingPillar(params.skillPillar))
        ? 1
        : 0;

    // Multi-Channel Mastery Gate:
    // Words require 3 unique passed pillars; base letters 2; variants and vowels 1.
    const requiredPillars =
      resolvedItemType === "letter" || resolvedItemType === "vowel"
        ? requiredScriptPillars(
            resolvedScriptItemKind ?? (resolvedItemType === "vowel" ? "vowel" : "base_letter")
          )
        : 3;
    if (nextState.status === "mastered") {
      const pillarSet = new Set<SkillPillar>(passedPillars);
      if (params.isCorrect && !params.isRetry) {
        pillarSet.add(params.skillPillar);
      }
      if (pillarSet.size < requiredPillars) {
        nextState.status = "review";
      }
    }

    return { nextState, meaningQualified };
  };

  return {
    xpEarned,
    rating,
    entry: {
      input: {
        itemId: params.itemId,
        itemType: params.itemType,
        skillPillar: params.skillPillar,
        rating,
        isCorrect: params.isCorrect,
        isRetry: Boolean(params.isRetry),
        responseTimeMs: params.responseTimeMs,
        nowMs,
        todayIso,
        xpEarned,
        studySeconds: addedSeconds,
      },
      computeNext,
    },
  };
}

/**
 * Processes an answered question with anti-farming XP economy and Multi-Channel Mastery Gate.
 */
export async function recordExerciseAttempt(params: RecordExerciseParams) {
  const nowMs = Date.now();
  const todayIso = getTodayIsoDate();
  const oldTotalXp = useAppStore.getState().totalXp;

  const { entry, xpEarned, rating } = buildExerciseAttemptEntry(params, nowMs, todayIso);
  const decision = trackerRepository.applyExerciseAttempt(entry.input, entry.computeNext);

  const synced = refreshStatsAfterActivity();
  checkAndQueueLevelUp(oldTotalXp, synced.totalXp, Boolean(params.immediateLevelUpModal));
  markProgressBackupDirty();
  if (xpEarned > 0) {
    useAppStore.getState().emitXpGain(xpEarned);
  }

  return {
    nextState: decision.nextState,
    xpEarned,
    rating,
  };
}

/**
 * Persists a batch of exercise attempts sequentially in one SQLite transaction and refreshes
 * Zustand stats once at the end (used when finalizing exams).
 */
export async function recordExerciseAttemptsBatch(
  items: readonly RecordExerciseParams[],
  immediateLevelUpModal = false
): Promise<void> {
  if (!items.length) return;
  const nowMs = Date.now();
  const todayIso = getTodayIsoDate();
  const oldTotalXp = useAppStore.getState().totalXp;

  const entries = items.map(
    (item, idx) => buildExerciseAttemptEntry(item, nowMs + idx, todayIso).entry
  );
  trackerRepository.applyExerciseAttemptsBatch(entries);

  const synced = refreshStatsAfterActivity();
  checkAndQueueLevelUp(oldTotalXp, synced.totalXp, immediateLevelUpModal);
  markProgressBackupDirty();
}

export interface RecordDialogueAttemptOptions {
  sentenceId?: string;
  responseTimeMs?: number;
  xpReward?: number;
  skillPillar?: SkillPillar;
  /** When true, logs srs_review_logs + XP without updating srs_cards (avoids D1+D2 double-count). */
  skipSrsCardUpdate?: boolean;
  /** Optional composite pass outcome for srs_cards (e.g. d1Correct && d2Correct). */
  srsCardIsCorrect?: boolean;
}

/**
 * Persists a completed dialogue listening (D1) or sentence build (D2) question to SQLite:
 * - Updates srs_cards (itemType = "sentence") unless skipSrsCardUpdate is true,
 *   and always logs srs_review_logs with the step's skillPillar ("listening" or "grammar_roots").
 * - Grants XP via daily_activity (10 XP in lessons, 0 XP in exams where exam XP applies).
 */
export async function recordDialogueAttempt(
  isCorrect: boolean,
  options?: RecordDialogueAttemptOptions
): Promise<number> {
  const nowMs = Date.now();
  const todayIso = getTodayIsoDate();
  const oldTotalXp = useAppStore.getState().totalXp;
  const xpEarned = isCorrect ? (options?.xpReward ?? 10) : 0;
  const responseTimeMs = Math.max(300, options?.responseTimeMs ?? 4000);
  const skillPillar: SkillPillar = options?.skillPillar ?? "listening";
  const skipSrsCardUpdate = Boolean(options?.skipSrsCardUpdate);
  const effectiveCardCorrect = options?.srsCardIsCorrect ?? isCorrect;

  const logRating = deriveRatingFromPerformance(isCorrect, responseTimeMs);
  const cardRating = deriveRatingFromPerformance(effectiveCardCorrect, responseTimeMs);

  const writeCard = Boolean(options?.sentenceId) && !skipSrsCardUpdate;
  const writeLog = Boolean(options?.sentenceId);
  const writeActivity = xpEarned > 0 || options?.xpReward !== 0;

  if (writeCard || writeLog || writeActivity) {
    trackerRepository.applyDialogueAttempt(
      {
        sentenceId: options?.sentenceId ?? null,
        skillPillar,
        isCorrect,
        responseTimeMs,
        cardRating,
        logRating,
        writeCard,
        writeLog,
        writeActivity,
        nowMs,
        todayIso,
        xpEarned,
        studySeconds: 8,
      },
      (card) => {
        const nextState = calculateNextSrsState({
          card,
          rating: cardRating,
          responseTimeMs,
          nowMs,
        });
        // Sentences never promote via the 3-pillar word mastery gate.
        if (nextState.status === "mastered") {
          nextState.status = "review";
        }
        return nextState;
      }
    );
  }

  const synced = refreshStatsAfterActivity();
  checkAndQueueLevelUp(oldTotalXp, synced.totalXp, false);
  markProgressBackupDirty();
  if (xpEarned > 0) {
    useAppStore.getState().emitXpGain(xpEarned);
  }
  return xpEarned;
}

/**
 * Persists a completed speaking shadow step (A/B Shadowing) to SQLite (+5 XP default).
 */
export async function recordSpeakingPractice(xpEarned = 5): Promise<number> {
  if (!Number.isFinite(xpEarned) || xpEarned <= 0) return 0;
  const oldTotalXp = useAppStore.getState().totalXp;

  trackerRepository.applyDailyActivity({
    dateIso: getTodayIsoDate(),
    studySeconds: 6,
    reviewsCompleted: 1,
    lessonsCompleted: 0,
    xpEarned,
  });

  const synced = refreshStatsAfterActivity();
  checkAndQueueLevelUp(oldTotalXp, synced.totalXp, false);
  markProgressBackupDirty();
  useAppStore.getState().emitXpGain(xpEarned);
  return xpEarned;
}

/**
 * Syncs XP, Level-Up modal, toast, and deferred backup after a Chapter Story completion
 * whose DB write already ran atomically in `ChapterStoryRepository`.
 */
export function recordStoryCompletionRewards(xpAwarded: number): void {
  const oldTotalXp = useAppStore.getState().totalXp;
  const synced = refreshStatsAfterActivity();
  checkAndQueueLevelUp(oldTotalXp, synced.totalXp, false);
  useAppStore.getState().triggerPendingLevelUp();
  if (xpAwarded > 0) {
    useAppStore.getState().emitXpGain(xpAwarded);
  }
  sessionCompletedListener?.();
  markProgressBackupDirty();
  scheduleDeferredProgressBackupSync((syncedAtMs) => {
    useAppStore.getState().setCloudBackupLastSyncedAtMs(syncedAtMs);
  });
}

/**
 * Records a completed lesson round or exam and awards a balanced XP bonus (+15 XP default).
 * Pass `armOffers = false` for a failed session, so the reminder and save offers only follow a
 * success and an offer that was still waiting is dropped.
 */
export async function recordLessonCompletion(bonusXp = 15, armOffers = true): Promise<void> {
  const oldTotalXp = useAppStore.getState().totalXp;

  trackerRepository.applyDailyActivity({
    dateIso: getTodayIsoDate(),
    studySeconds: 20,
    reviewsCompleted: 0,
    lessonsCompleted: 1,
    xpEarned: bonusXp,
  });

  const synced = refreshStatsAfterActivity();
  checkAndQueueLevelUp(oldTotalXp, synced.totalXp, false);
  useAppStore.getState().setPostSessionOffersArmed(armOffers);
  sessionCompletedListener?.();
  markProgressBackupDirty();
  scheduleDeferredProgressBackupSync((syncedAtMs) => {
    useAppStore.getState().setCloudBackupLastSyncedAtMs(syncedAtMs);
  });
}
