import { asc, eq, inArray, like } from "drizzle-orm";
import {
  appMeta,
  dailyActivity,
  examResults,
  examSessions,
  speakingProgress,
  srsCards,
  srsReviewLogs,
  studyMilestones,
} from "../../../db/schema";
import {
  BACKUP_META_ALLOWLIST_KEYS,
  CLOUD_BACKUP_ENABLED_META_KEY,
  CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY,
  CLOUD_BACKUP_NOTICE_SEEN_META_KEY,
  hasRestoredLearningProgress,
  isBackupAllowlistedMetaKey,
  PROGRESS_BACKUP_SCHEMA_VERSION,
  ProgressBackupPayload,
  SRS_MEANING_QUALIFIED_BACKFILLED_META_KEY,
  WELCOME_BACK_PENDING_META_KEY,
} from "../../backup/progressBackupModel";
import { BaseRepository } from "./BaseRepository";

const USER_META_KEYS_TO_RESET: readonly string[] = [
  ...BACKUP_META_ALLOWLIST_KEYS,
  CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY,
  WELCOME_BACK_PENDING_META_KEY,
];

export interface RestoreProgressSnapshotResult {
  showWelcomeBack: boolean;
  lastSyncedAtMs: number | null;
}

/**
 * Drizzle ORM repository for exporting, restoring, and resetting learner progress
 * snapshots without touching static curriculum tables or `feedback_outbox`.
 */
export class ProgressBackupRepository extends BaseRepository {
  private getMetaValue(key: string): string | null {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, key))
      .get();
    return row?.value ?? null;
  }

  private setMetaValue(key: string, value: string): void {
    this.db
      .insert(appMeta)
      .values({ key, value })
      .onConflictDoUpdate({
        target: appMeta.key,
        set: { value },
      })
      .run();
  }

  private deleteMetaKey(key: string): void {
    this.db.delete(appMeta).where(eq(appMeta.key, key)).run();
  }

  public getBackupEnabled(): boolean {
    const raw = this.getMetaValue(CLOUD_BACKUP_ENABLED_META_KEY);
    return raw !== "0";
  }

  public setBackupEnabled(enabled: boolean): void {
    this.setMetaValue(CLOUD_BACKUP_ENABLED_META_KEY, enabled ? "1" : "0");
  }

  public isBackupNoticeSeen(): boolean {
    return this.getMetaValue(CLOUD_BACKUP_NOTICE_SEEN_META_KEY) === "1";
  }

  public markBackupNoticeSeen(): void {
    this.setMetaValue(CLOUD_BACKUP_NOTICE_SEEN_META_KEY, "1");
  }

  public getLastSyncedAtMs(): number | null {
    const raw = this.getMetaValue(CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY);
    if (!raw) return null;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }

  public setLastSyncedAtMs(timestampMs: number | null): void {
    if (timestampMs === null || !Number.isFinite(timestampMs) || timestampMs <= 0) {
      this.deleteMetaKey(CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY);
      return;
    }
    this.setMetaValue(CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY, String(Math.floor(timestampMs)));
  }

  public isWelcomeBackPending(): boolean {
    return this.getMetaValue(WELCOME_BACK_PENDING_META_KEY) === "1";
  }

  public setWelcomeBackPending(pending: boolean): void {
    this.setMetaValue(WELCOME_BACK_PENDING_META_KEY, pending ? "1" : "0");
  }

  /**
   * Exports all 6 learner progress tables and allowlisted `app_meta` keys.
   * Explicitly excludes `feedback_outbox`, `exam_sessions`, and static curriculum tables.
   */
  public exportProgressSnapshot(exportedAtMs: number = Date.now()): ProgressBackupPayload {
    const cards = this.db.select().from(srsCards).orderBy(asc(srsCards.itemId)).all();
    const logs = this.db
      .select({
        itemId: srsReviewLogs.itemId,
        skillPillar: srsReviewLogs.skillPillar,
        rating: srsReviewLogs.rating,
        isCorrect: srsReviewLogs.isCorrect,
        responseTimeMs: srsReviewLogs.responseTimeMs,
        reviewedAt: srsReviewLogs.reviewedAt,
      })
      .from(srsReviewLogs)
      .orderBy(asc(srsReviewLogs.reviewedAt), asc(srsReviewLogs.id))
      .all();
    const activity = this.db
      .select()
      .from(dailyActivity)
      .orderBy(asc(dailyActivity.dateIso))
      .all();
    const exams = this.db.select().from(examResults).orderBy(asc(examResults.examKey)).all();
    const milestones = this.db
      .select()
      .from(studyMilestones)
      .orderBy(asc(studyMilestones.key))
      .all();
    const speaking = this.db
      .select()
      .from(speakingProgress)
      .orderBy(asc(speakingProgress.itemId))
      .all();
    const allMeta = this.db.select().from(appMeta).orderBy(asc(appMeta.key)).all();
    const filteredMeta = allMeta.filter((row) => isBackupAllowlistedMetaKey(row.key));

    return {
      schemaVersion: PROGRESS_BACKUP_SCHEMA_VERSION,
      exportedAtMs: Math.floor(exportedAtMs),
      srsCards: cards,
      srsReviewLogs: logs,
      dailyActivity: activity,
      examResults: exams,
      studyMilestones: milestones,
      speakingProgress: speaking,
      appMeta: filteredMeta,
    };
  }

  /**
   * Idempotently restores all learner progress tables and allowlisted `app_meta` keys
   * in one synchronous transaction. Each row insert is isolated with `onConflictDoNothing()`
   * so one malformed or duplicate row never rolls back the rest of the restore.
   */
  public restoreProgressSnapshot(payload: ProgressBackupPayload): RestoreProgressSnapshotResult {
    const showWelcomeBack = hasRestoredLearningProgress(payload);
    const lastSyncedAtMs =
      Number.isFinite(payload.exportedAtMs) && payload.exportedAtMs > 0
        ? Math.floor(payload.exportedAtMs)
        : null;

    this.db.transaction((tx) => {
      tx.delete(srsReviewLogs).run();
      tx.delete(srsCards).run();
      tx.delete(dailyActivity).run();
      tx.delete(examResults).run();
      tx.delete(studyMilestones).run();
      tx.delete(speakingProgress).run();

      for (const card of payload.srsCards) {
        try {
          tx.insert(srsCards).values(card).onConflictDoNothing().run();
        } catch {
          // Skip invalid row so remaining progress still restores cleanly.
        }
      }

      for (const log of payload.srsReviewLogs) {
        try {
          tx.insert(srsReviewLogs).values(log).onConflictDoNothing().run();
        } catch {
          // Skip invalid row.
        }
      }

      for (const day of payload.dailyActivity) {
        try {
          tx.insert(dailyActivity).values(day).onConflictDoNothing().run();
        } catch {
          // Skip invalid row.
        }
      }

      for (const exam of payload.examResults) {
        try {
          tx.insert(examResults).values(exam).onConflictDoNothing().run();
        } catch {
          // Skip invalid row.
        }
      }

      for (const milestone of payload.studyMilestones) {
        try {
          tx.insert(studyMilestones).values(milestone).onConflictDoNothing().run();
        } catch {
          // Skip invalid row.
        }
      }

      for (const speaking of payload.speakingProgress) {
        try {
          tx.insert(speakingProgress).values(speaking).onConflictDoNothing().run();
        } catch {
          // Skip invalid row.
        }
      }

      for (const entry of payload.appMeta) {
        if (!isBackupAllowlistedMetaKey(entry.key)) continue;
        try {
          tx.insert(appMeta)
            .values({ key: entry.key, value: entry.value })
            .onConflictDoUpdate({
              target: appMeta.key,
              set: { value: entry.value },
            })
            .run();
        } catch {
          // Skip invalid meta row.
        }
      }

      // Always mark upgrade notice seen for restored users and preserve backfill flag.
      for (const [key, value] of [
        [CLOUD_BACKUP_NOTICE_SEEN_META_KEY, "1"],
        [WELCOME_BACK_PENDING_META_KEY, showWelcomeBack ? "1" : "0"],
        [SRS_MEANING_QUALIFIED_BACKFILLED_META_KEY, "1"],
      ] as const) {
        tx.insert(appMeta)
          .values({ key, value })
          .onConflictDoUpdate({ target: appMeta.key, set: { value } })
          .run();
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
    });

    return { showWelcomeBack, lastSyncedAtMs };
  }

  /**
   * Resets all learner progress tables, active exam sessions, and user `app_meta` keys
   * (including `reading_bookmark:*` and `reading_ex_progress:*`) while keeping static
   * curriculum tables and `srs_meaning_qualified_backfilled = '1'` intact.
   */
  public resetAllUserProgress(): void {
    this.db.transaction((tx) => {
      tx.delete(srsReviewLogs).run();
      tx.delete(srsCards).run();
      tx.delete(dailyActivity).run();
      tx.delete(examSessions).run();
      tx.delete(examResults).run();
      tx.delete(studyMilestones).run();
      tx.delete(speakingProgress).run();
      tx.delete(appMeta).where(inArray(appMeta.key, USER_META_KEYS_TO_RESET)).run();
      tx.delete(appMeta).where(like(appMeta.key, "reading_bookmark:%")).run();
      tx.delete(appMeta).where(like(appMeta.key, "reading_ex_progress:%")).run();
      tx.insert(appMeta)
        .values({ key: SRS_MEANING_QUALIFIED_BACKFILLED_META_KEY, value: "1" })
        .onConflictDoUpdate({
          target: appMeta.key,
          set: { value: "1" },
        })
        .run();
    });
  }
}
