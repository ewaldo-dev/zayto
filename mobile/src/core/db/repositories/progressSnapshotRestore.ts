import { eq, gt, isNotNull, like, ne, or, sql } from "drizzle-orm";
import {
  appMeta,
  dailyActivity,
  examResults,
  examSessions,
  paradigmFormProgress,
  sentencePractice,
  speakingProgress,
  srsCards,
  srsReviewLogs,
  studyMilestones,
  words,
} from "../../../db/schema";
import {
  SRS_FSRS5_MIGRATED_META_KEY,
  SRS_PROGRESS_TABLES_MIGRATED_META_KEY,
} from "../../../db/srsSchemaBootstrap";
import {
  BACKUP_RECONCILED_META_KEY,
  BACKUP_RESTORE_ISSUE_META_KEY,
  CLOUD_BACKUP_ENABLED_META_KEY,
  CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY,
  CLOUD_BACKUP_NOTICE_SEEN_META_KEY,
  hasRestoredLearningProgress,
  isBackupAllowlistedMetaKey,
  isStudiedSrsCard,
  LAST_COURSE_ROUND_META_KEY,
  LEARNING_START_META_KEY,
  ProgressBackupPayload,
  RESTORED_SNAPSHOT_AT_META_KEY,
  SPEAKING_PROGRESS_MIGRATED_META_KEY,
  SRS_MEANING_QUALIFIED_BACKFILLED_META_KEY,
  WELCOME_BACK_PENDING_META_KEY,
} from "../../backup/progressBackupModel";
import {
  buildMergedOnboardingPreferencesJson,
  parseOnboardingPreferences,
} from "../../preferences/onboardingPreferencesModel";
import {
  mergeImportedUserPreferencesJson,
  ONBOARDING_PREFS_META_KEY,
  USER_PREFERENCES_META_KEY,
} from "../../preferences/userPreferencesModel";
import { getLearningPath } from "../../../engine/learningPathMeta";
import { parseLearningStartPoint } from "../../../engine/startPointModel";
import { convertLegacyCard, isHiddenCard, planHiddenCardRevival } from "../../../engine/srs";
import { getSrsItemPolicy } from "../../../engine/srsItemPolicy";
import type { SuraytDrizzleDb } from "./BaseRepository";
import { isMeaningQualifyingPillar } from "./wordQualification";
import {
  classifyReviewLogs,
  rebuildItemPillars,
  reconcileSrsRegistry,
} from "./srsMaintenanceQueries";

type BackupTransaction = Parameters<Parameters<SuraytDrizzleDb["transaction"]>[0]>[0];

const RESTORE_CHUNK_SIZE = 40;

export const STUDIED_SRS_CARD_WHERE = or(
  ne(srsCards.status, "new"),
  gt(srsCards.repetitions, 0),
  gt(srsCards.totalReviews, 0),
  gt(srsCards.lapses, 0),
  isNotNull(srsCards.lastReviewedAt)
);

export const DEFAULT_NEW_SRS_CARD_RESET = {
  status: "new" as const,
  easinessFactor: 2.5,
  stability: 0,
  difficulty: 5,
  intervalDays: 0,
  repetitions: 0,
  lapses: 0,
  correctStreak: 0,
  totalReviews: 0,
  totalCorrect: 0,
  avgResponseMs: 0,
  lastReviewedAt: null,
  nextReviewAt: 0,
  meaningQualified: 0,
};

/** Consent and device choices that a manually imported file must never change. */
const DEVICE_OWNED_META_KEYS: ReadonlySet<string> = new Set([
  "crash_reporting_enabled",
  CLOUD_BACKUP_ENABLED_META_KEY,
  CLOUD_BACKUP_NOTICE_SEEN_META_KEY,
]);

/**
 * - `startup`: OS-restored snapshot on a fresh install; skips invalid rows to save the rest.
 * - `import`: file chosen by the learner; all-or-nothing, keeps this device's consents.
 */
export type RestoreMode = "startup" | "import";

export interface RestoreProgressSnapshotResult {
  showWelcomeBack: boolean;
  lastSyncedAtMs: number | null;
}

/**
 * Restores all learner progress tables and allowlisted `app_meta` keys inside the caller's
 * transaction. Never deletes bundled `srs_cards` rows: resets locally studied cards back to
 * `'new'` via UPDATE and upserts restored studied cards on top. In `import` mode any rejected
 * row or row-count mismatch throws, so the transaction rolls back completely.
 */
export function restoreSnapshotInTransaction(
  tx: BackupTransaction,
  payload: ProgressBackupPayload,
  mode: RestoreMode
): RestoreProgressSnapshotResult {
  const isImport = mode === "import";
  const showWelcomeBack = hasRestoredLearningProgress(payload);
  const lastSyncedAtMs =
    Number.isFinite(payload.exportedAtMs) && payload.exportedAtMs > 0
      ? Math.floor(payload.exportedAtMs)
      : null;
  const studiedCards = payload.srsCards.filter(isStudiedSrsCard);
  const sentenceRows =
    payload.sentencePractice ??
    studiedCards
      .filter((card) => card.itemType === "sentence")
      .map((card) => ({
        sentenceId: card.itemId,
        correctStreak: card.correctStreak,
        lapses: card.lapses,
        lastPracticedAt: card.lastReviewedAt,
      }));

  tx.delete(srsReviewLogs).run();
  tx.delete(sentencePractice).run();
  tx.delete(paradigmFormProgress).run();
  tx.update(srsCards).set(DEFAULT_NEW_SRS_CARD_RESET).where(STUDIED_SRS_CARD_WHERE).run();
  tx.delete(dailyActivity).run();
  tx.delete(examResults).run();
  tx.delete(studyMilestones).run();
  tx.delete(speakingProgress).run();
  if (isImport) {
    tx.delete(examSessions).run();
    tx.delete(appMeta).where(like(appMeta.key, "reading_bookmark:%")).run();
    tx.delete(appMeta).where(like(appMeta.key, "reading_ex_progress:%")).run();
  }

  const insertChunked = <T>(rows: readonly T[], runBatch: (batch: T[]) => void): void => {
    for (let i = 0; i < rows.length; i += RESTORE_CHUNK_SIZE) {
      const chunk = rows.slice(i, i + RESTORE_CHUNK_SIZE) as T[];
      try {
        runBatch(chunk);
      } catch (err) {
        if (isImport) throw err;
        for (const row of chunk) {
          try {
            runBatch([row]);
          } catch {
            // Skip invalid row so remaining progress still restores cleanly.
          }
        }
      }
    }
  };

  const needsConversion = payload.srsModel !== "fsrs5";
  const tierByWordId = new Map(
    tx
      .select({ id: words.id, tier: words.priorityTier })
      .from(words)
      .all()
      .map((row) => [row.id, row.tier])
  );
  // Cards the old model hid, by the same rules as `reviveHiddenCards`.
  const loggedIds = new Set(payload.srsReviewLogs.map((log) => log.itemId));
  const provenIds = new Set(
    payload.srsReviewLogs
      .filter((log) => log.isCorrect === 1 && isMeaningQualifyingPillar(log.skillPillar))
      .map((log) => log.itemId)
  );
  const isProvenWord = (card: (typeof studiedCards)[number]) =>
    card.itemType === "word" &&
    card.totalCorrect > 0 &&
    (provenIds.has(card.itemId) || !loggedIds.has(card.itemId));
  const hidden = studiedCards.filter(
    (card) => isHiddenCard(card) || (!card.meaningQualified && isProvenWord(card))
  );
  const revivedDueAt = new Map(
    planHiddenCardRevival(
      hidden.map((card) => ({
        itemId: card.itemId,
        priorityTier:
          card.itemType === "word" && (card.meaningQualified || isProvenWord(card))
            ? (tierByWordId.get(card.itemId) ?? null)
            : null,
        nextReviewAt: card.nextReviewAt,
      })),
      Date.now()
    ).map((card) => [card.itemId, card.nextReviewAt])
  );
  const memoryCards = studiedCards.map((card) => ({
    ...card,
    status: card.status === "mastered" ? ("review" as const) : card.status,
    ...(needsConversion && card.status !== "new" && card.itemType !== "sentence"
      ? convertLegacyCard(card, getSrsItemPolicy(card.itemType).retention)
      : {}),
    ...(revivedDueAt.has(card.itemId)
      ? {
          repetitions: Math.max(card.repetitions, 1),
          meaningQualified: isProvenWord(card) ? 1 : card.meaningQualified,
          nextReviewAt: revivedDueAt.get(card.itemId)!,
        }
      : {}),
  }));
  insertChunked(memoryCards, (batch) => {
    tx.insert(srsCards)
      .values(batch)
      .onConflictDoUpdate({
        target: srsCards.itemId,
        set: {
          itemType: sql`excluded.item_type`,
          status: sql`excluded.status`,
          easinessFactor: sql`excluded.easiness_factor`,
          stability: sql`excluded.stability`,
          difficulty: sql`excluded.difficulty`,
          intervalDays: sql`excluded.interval_days`,
          repetitions: sql`excluded.repetitions`,
          lapses: sql`excluded.lapses`,
          correctStreak: sql`excluded.correct_streak`,
          totalReviews: sql`excluded.total_reviews`,
          totalCorrect: sql`excluded.total_correct`,
          avgResponseMs: sql`excluded.avg_response_ms`,
          lastReviewedAt: sql`excluded.last_reviewed_at`,
          nextReviewAt: sql`excluded.next_review_at`,
          meaningQualified: sql`excluded.meaning_qualified`,
        },
      })
      .run();
  });

  insertChunked(payload.srsReviewLogs, (batch) => {
    tx.insert(srsReviewLogs).values(batch).onConflictDoNothing().run();
  });

  insertChunked(sentenceRows, (batch) => {
    tx.insert(sentencePractice).values(batch).onConflictDoNothing().run();
  });

  if (payload.paradigmFormProgress?.length) {
    insertChunked(payload.paradigmFormProgress, (batch) => {
      tx.insert(paradigmFormProgress).values(batch).onConflictDoNothing().run();
    });
  }

  classifyReviewLogs(tx);
  rebuildItemPillars(tx);
  reconcileSrsRegistry(tx);

  insertChunked(payload.dailyActivity, (batch) => {
    tx.insert(dailyActivity).values(batch).onConflictDoNothing().run();
  });

  insertChunked(payload.examResults, (batch) => {
    tx.insert(examResults).values(batch).onConflictDoNothing().run();
  });

  insertChunked(payload.studyMilestones, (batch) => {
    tx.insert(studyMilestones).values(batch).onConflictDoNothing().run();
  });

  insertChunked(payload.speakingProgress, (batch) => {
    tx.insert(speakingProgress).values(batch).onConflictDoNothing().run();
  });

  if (isImport) {
    const expectedCounts = [
      [srsReviewLogs, payload.srsReviewLogs.length],
      [sentencePractice, sentenceRows.length],
      [paradigmFormProgress, payload.paradigmFormProgress?.length ?? 0],
      [dailyActivity, payload.dailyActivity.length],
      [examResults, payload.examResults.length],
      [studyMilestones, payload.studyMilestones.length],
      [speakingProgress, payload.speakingProgress.length],
    ] as const;
    const studiedCount = tx
      .select({ count: sql<number>`count(*)` })
      .from(srsCards)
      .where(STUDIED_SRS_CARD_WHERE)
      .get()?.count;
    const isComplete =
      studiedCount === studiedCards.length &&
      expectedCounts.every(
        ([table, expected]) =>
          tx
            .select({ count: sql<number>`count(*)` })
            .from(table)
            .get()?.count === expected
      );
    if (!isComplete) {
      throw new Error("Imported progress is incomplete; rolling back.");
    }
  }

  const readLocalMeta = (key: string): string | undefined =>
    tx.select({ value: appMeta.value }).from(appMeta).where(eq(appMeta.key, key)).get()?.value;

  const resolveImportedValue = (entry: { key: string; value: string }): string => {
    if (entry.key === ONBOARDING_PREFS_META_KEY) {
      return buildMergedOnboardingPreferencesJson(readLocalMeta(entry.key), {
        completed: true,
        learnerProfile: parseOnboardingPreferences(entry.value).learnerProfile,
      }).valueJson;
    }
    if (entry.key === USER_PREFERENCES_META_KEY) {
      return mergeImportedUserPreferencesJson(readLocalMeta(entry.key), entry.value);
    }
    return entry.value;
  };

  // The start point belongs to the progress: one that the file lacks is calculated again.
  tx.delete(appMeta).where(eq(appMeta.key, LEARNING_START_META_KEY)).run();
  tx.delete(appMeta).where(eq(appMeta.key, LAST_COURSE_ROUND_META_KEY)).run();

  for (const entry of payload.appMeta) {
    if (!isBackupAllowlistedMetaKey(entry.key)) continue;
    if (
      entry.key === LEARNING_START_META_KEY &&
      !parseLearningStartPoint(entry.value, getLearningPath())
    ) {
      continue;
    }
    if (isImport && DEVICE_OWNED_META_KEYS.has(entry.key)) continue;
    const value = isImport ? resolveImportedValue(entry) : entry.value;
    try {
      tx.insert(appMeta)
        .values({ key: entry.key, value })
        .onConflictDoUpdate({
          target: appMeta.key,
          set: { value },
        })
        .run();
    } catch (err) {
      if (isImport) throw err;
      // Skip invalid meta row.
    }
  }

  const systemMeta: [string, string][] = [
    // Whoever has just restored progress no longer needs to be told that saving exists.
    [CLOUD_BACKUP_NOTICE_SEEN_META_KEY, "1"],
    ...(lastSyncedAtMs !== null
      ? [[RESTORED_SNAPSHOT_AT_META_KEY, String(lastSyncedAtMs)] as [string, string]]
      : []),
    [WELCOME_BACK_PENDING_META_KEY, showWelcomeBack ? "1" : "0"],
    [SRS_MEANING_QUALIFIED_BACKFILLED_META_KEY, "1"],
    [SRS_FSRS5_MIGRATED_META_KEY, "1"],
    [SRS_PROGRESS_TABLES_MIGRATED_META_KEY, "1"],
    [BACKUP_RECONCILED_META_KEY, "1"],
  ];
  if (payload.speakingProgress.length > 0) {
    systemMeta.push([SPEAKING_PROGRESS_MIGRATED_META_KEY, "1"]);
  }

  for (const [key, value] of systemMeta) {
    tx.insert(appMeta)
      .values({ key, value })
      .onConflictDoUpdate({ target: appMeta.key, set: { value } })
      .run();
  }

  tx.delete(appMeta).where(eq(appMeta.key, BACKUP_RESTORE_ISSUE_META_KEY)).run();

  if (isImport) {
    // The automatic snapshot on this device has not been rewritten yet.
    return { showWelcomeBack, lastSyncedAtMs };
  }
  if (lastSyncedAtMs !== null) {
    tx.insert(appMeta)
      .values({
        key: CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY,
        value: String(lastSyncedAtMs),
      })
      .onConflictDoUpdate({
        target: appMeta.key,
        set: { value: String(lastSyncedAtMs) },
      })
      .run();
  } else {
    tx.delete(appMeta).where(eq(appMeta.key, CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY)).run();
  }

  return { showWelcomeBack, lastSyncedAtMs };
}
