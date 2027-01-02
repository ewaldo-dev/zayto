import { SkillPillar, SrsItemType } from "../db/schema";
import { calculateNextSrsState, deriveAutomaticRating, ReviewRating } from "./srs";
import { getSrsItemPolicy } from "./srsItemPolicy";
import { getLevelProgress } from "./levels";
import { SyncedUserStats, useAppStore } from "../store/useAppStore";
import {
  isMeaningQualifyingPillar,
  trackerRepository,
  ComputeNextCard,
  TrackerBatchAttemptEntry,
  TrackerParadigmFormOutcome,
} from "../core/db/repositories";
import type { TrackerTx } from "../core/db/repositories/TrackerRepository";
import {
  markProgressBackupDirty,
  scheduleDeferredProgressBackupSync,
} from "../core/backup/progressBackupService";
import { toLocalIsoDate } from "../core/utils/localDate";
import { resetLocalTimeZoneCache } from "../core/utils/localTimeZone";

/** XP for a correct answer in every modality except basic recognition. */
const HARDER_MODALITY_XP = 8;

let sessionCompletedListener: (() => void) | null = null;

/** Lets the app shell react to every completed session without the engine knowing features. */
export function setSessionCompletedListener(listener: (() => void) | null): void {
  sessionCompletedListener = listener;
}

/**
 * Reads persistent XP and streak stats directly from SQLite (single source of truth)
 * and hydrates Zustand atomically. Used on app start and tab focus, when the time zone may have
 * changed.
 */
export function syncUserStatsFromDb(): SyncedUserStats {
  resetLocalTimeZoneCache();
  return refreshStatsAfterActivity();
}

/** Reads XP and streak stats again after an activity was booked. */
function refreshStatsAfterActivity(): SyncedUserStats {
  const stats = trackerRepository.getStatsSnapshot(toLocalIsoDate());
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
  /** The learner used a hint, an audio replay, or another try before answering correctly. */
  wasAssisted?: boolean;
  isRetry?: boolean;
  /** When false, a missed answer is not tracked in MissedWordsRepository (e.g. skipped-word check). */
  trackMissedWord?: boolean;
  immediateLevelUpModal?: boolean;
}

function buildExerciseAttemptEntry(
  params: RecordExerciseParams,
  nowMs: number,
  todayIso: string
): { entry: TrackerBatchAttemptEntry; xpEarned: number; rating: ReviewRating } {
  const rating = deriveAutomaticRating(params.isCorrect, Boolean(params.wasAssisted));

  // Balanced anti-farming XP economy:
  // 0 XP on error or retry; +8 XP for harder modalities; +5 XP for basic recognition
  const xpEarned =
    !params.isCorrect || params.isRetry
      ? 0
      : params.skillPillar === "vocabulary"
        ? 5
        : HARDER_MODALITY_XP;

  const addedSeconds = Math.max(2, Math.round(params.responseTimeMs / 1000));

  const computeNext: ComputeNextCard = ({ card, itemType, scriptItemKind, attemptType }) => {
    const nextState = calculateNextSrsState({
      card,
      policy: getSrsItemPolicy(itemType, scriptItemKind),
      rating,
      attemptType,
      responseTimeMs: params.responseTimeMs,
      nowMs,
    });

    const meaningQualified =
      card.meaningQualified === 1 ||
      (params.isCorrect && isMeaningQualifyingPillar(params.skillPillar))
        ? 1
        : 0;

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
        trackMissedWord: params.trackMissedWord,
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

export interface RecordParadigmTurnParams {
  paradigmId: string;
  rating: Extract<ReviewRating, 1 | 2 | 3>;
  isCardCorrect: boolean;
  passedPillars: readonly SkillPillar[];
  formOutcomes: readonly TrackerParadigmFormOutcome[];
  responseTimeMs: number;
  xpEarned: number;
  isLessonCompletion: boolean;
  immediateLevelUpModal?: boolean;
}

/**
 * Atomically records a completed paradigm lesson or SRS review turn for one `conjugation` card.
 */
export async function recordParadigmTurn(
  params: RecordParadigmTurnParams
): Promise<{ xpEarned: number; rating: ReviewRating }> {
  const nowMs = Date.now();
  const todayIso = toLocalIsoDate(new Date(nowMs));
  const oldTotalXp = useAppStore.getState().totalXp;
  const studySeconds = Math.max(5, Math.round(params.responseTimeMs / 1000));

  const computeNext: ComputeNextCard = ({ card, itemType, attemptType }) => ({
    nextState: calculateNextSrsState({
      card,
      policy: getSrsItemPolicy(itemType),
      rating: params.rating,
      attemptType,
      responseTimeMs: params.responseTimeMs,
      nowMs,
    }),
    meaningQualified: card.meaningQualified === 1 || params.isCardCorrect ? 1 : 0,
  });

  trackerRepository.applyParadigmTurn(
    {
      paradigmId: params.paradigmId,
      rating: params.rating,
      isCardCorrect: params.isCardCorrect,
      passedPillars: params.passedPillars,
      formOutcomes: params.formOutcomes,
      responseTimeMs: params.responseTimeMs,
      nowMs,
      todayIso,
      xpEarned: params.xpEarned,
      studySeconds,
      isLessonCompletion: params.isLessonCompletion,
    },
    computeNext
  );

  // The turn is stored now. A failure below must not look like a failed save, or trying again
  // would book the same turn twice.
  try {
    markProgressBackupDirty();
    const synced = refreshStatsAfterActivity();
    checkAndQueueLevelUp(oldTotalXp, synced.totalXp, Boolean(params.immediateLevelUpModal));
    scheduleDeferredProgressBackupSync();
    if (params.isLessonCompletion) sessionCompletedListener?.();
  } catch (err) {
    console.warn("Failed to refresh after a stored paradigm turn:", err);
  }
  return { xpEarned: params.xpEarned, rating: params.rating };
}

export interface PhaseExamActivity {
  /** Right answers to every question, dialogues included. */
  correctCount: number;
  correctWordCount: number;
  responseTimeMs: number;
}

/**
 * Books a finished phase exam as study activity only: no card, pillar, review log, or sentence
 * practice changes (ADR-025). An exam aborted before the first answer has no response time and
 * books nothing.
 */
export async function recordPhaseExamActivity(activity: PhaseExamActivity): Promise<void> {
  if (activity.responseTimeMs <= 0) return;
  const oldTotalXp = useAppStore.getState().totalXp;

  trackerRepository.applyDailyActivity({
    dateIso: toLocalIsoDate(),
    studySeconds: Math.round(activity.responseTimeMs / 1000),
    reviewsCompleted: activity.correctCount,
    lessonsCompleted: 0,
    xpEarned: activity.correctWordCount * HARDER_MODALITY_XP,
  });

  const synced = refreshStatsAfterActivity();
  checkAndQueueLevelUp(oldTotalXp, synced.totalXp, false);
  markProgressBackupDirty();
}

/**
 * Processes an answered question with the anti-farming XP economy.
 */
export async function recordExerciseAttempt(params: RecordExerciseParams) {
  const nowMs = Date.now();
  const todayIso = toLocalIsoDate();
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
  const todayIso = toLocalIsoDate();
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
  /** When true, only logs the step and books XP, so D1 and D2 count as one practice. */
  skipSentencePractice?: boolean;
  /** Composite outcome of the whole dialogue (d1Correct && d2Correct). */
  dialogueIsCorrect?: boolean;
}

/**
 * Persists a completed dialogue listening (D1) or sentence build (D2) question to SQLite:
 * - Updates sentence_practice unless skipSentencePractice is true, and always logs the step with
 *   its skillPillar ("listening" or "grammar_roots"). Sentences never become SRS cards.
 * - Grants XP via daily_activity (10 XP in lessons, 0 XP in exams where exam XP applies).
 */
export async function recordDialogueAttempt(
  isCorrect: boolean,
  options?: RecordDialogueAttemptOptions
): Promise<number> {
  const nowMs = Date.now();
  const todayIso = toLocalIsoDate();
  const oldTotalXp = useAppStore.getState().totalXp;
  const xpEarned = isCorrect ? (options?.xpReward ?? 10) : 0;
  const responseTimeMs = Math.max(300, options?.responseTimeMs ?? 4000);
  const skillPillar: SkillPillar = options?.skillPillar ?? "listening";
  const writeActivity = xpEarned > 0 || options?.xpReward !== 0;

  if (options?.sentenceId || writeActivity) {
    trackerRepository.applyDialogueAttempt({
      sentenceId: options?.sentenceId ?? null,
      skillPillar,
      isCorrect,
      responseTimeMs,
      rating: deriveAutomaticRating(isCorrect, false),
      practiceIsCorrect: options?.skipSentencePractice
        ? null
        : (options?.dialogueIsCorrect ?? isCorrect),
      writeActivity,
      nowMs,
      todayIso,
      xpEarned,
      studySeconds: 8,
    });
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
    dateIso: toLocalIsoDate(),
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
 * Syncs XP and the deferred backup after a finished chapter story or library story, whose
 * repository already wrote the XP atomically. Their own screens show the XP and a queued level-up.
 */
export function recordStoryCompletionRewards(): void {
  const oldTotalXp = useAppStore.getState().totalXp;
  const synced = refreshStatsAfterActivity();
  checkAndQueueLevelUp(oldTotalXp, synced.totalXp, false);
  sessionCompletedListener?.();
  markProgressBackupDirty();
  scheduleDeferredProgressBackupSync((syncedAtMs) => {
    useAppStore.getState().setCloudBackupLastSyncedAtMs(syncedAtMs);
  });
}

/**
 * Records a completed lesson round or exam with its XP bonus. The day counts as active, also
 * without XP.
 * Pass `armOffers = false` for a failed session, so the reminder and save offers only follow a
 * success and an offer that was still waiting is dropped.
 * `alsoWrite` runs in the transaction of the XP. Only that transaction makes this reject: a
 * failure after it is logged, so a caller never books the same XP again.
 */
export async function recordLessonCompletion(
  bonusXp: number,
  armOffers = true,
  alsoWrite?: (tx: TrackerTx) => void
): Promise<void> {
  const oldTotalXp = useAppStore.getState().totalXp;

  trackerRepository.applyDailyActivity(
    {
      dateIso: toLocalIsoDate(),
      studySeconds: 20,
      reviewsCompleted: 0,
      lessonsCompleted: 1,
      xpEarned: bonusXp,
    },
    alsoWrite
  );

  try {
    const synced = refreshStatsAfterActivity();
    checkAndQueueLevelUp(oldTotalXp, synced.totalXp, false);
    useAppStore.getState().setPostSessionOffersArmed(armOffers);
    sessionCompletedListener?.();
    markProgressBackupDirty();
    scheduleDeferredProgressBackupSync((syncedAtMs) => {
      useAppStore.getState().setCloudBackupLastSyncedAtMs(syncedAtMs);
    });
  } catch (err) {
    console.warn("Failed to update the app after a stored lesson:", err);
  }
}
