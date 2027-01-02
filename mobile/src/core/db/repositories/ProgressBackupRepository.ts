import { asc, eq, getTableColumns, inArray, like, ne, sql } from "drizzle-orm";
import {
  appMeta,
  dailyActivity,
  examResults,
  examSessions,
  paradigmFormProgress,
  sentencePractice,
  speakingProgress,
  srsCards,
  srsItemPillars,
  srsReviewLogs,
  studyMilestones,
} from "../../../db/schema";
import {
  BACKUP_META_ALLOWLIST_KEYS,
  BACKUP_RECONCILED_META_KEY,
  BACKUP_RESTORE_ISSUE_META_KEY,
  BACKUP_SNAPSHOT_SIGNATURE_META_KEY,
  BackupRestoreIssue,
  CLOUD_BACKUP_ENABLED_META_KEY,
  CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY,
  CLOUD_BACKUP_NOTICE_SEEN_META_KEY,
  isBackupAllowlistedMetaKey,
  LAST_COURSE_ROUND_META_KEY,
  LAST_MANUAL_EXPORT_AT_META_KEY,
  LINKED_PROGRESS_FILE_META_KEY,
  LinkedProgressFile,
  PROGRESS_BACKUP_SCHEMA_VERSION,
  ProgressBackupPayload,
  RESTORED_SNAPSHOT_AT_META_KEY,
  SAVE_OFFER_META_KEY,
  SRS_MEANING_QUALIFIED_BACKFILLED_META_KEY,
  WELCOME_BACK_PENDING_META_KEY,
} from "../../backup/progressBackupModel";
import {
  SRS_FSRS5_MIGRATED_META_KEY,
  SRS_PROGRESS_TABLES_MIGRATED_META_KEY,
} from "../../../db/srsSchemaBootstrap";
import { BaseRepository } from "./BaseRepository";
import { EXAM_LEVEL_OFFER_META_KEY } from "./ExamLevelOfferRepository";
import { MISSED_WORDS_RECOVERED_META_KEY } from "./MissedWordsRepository";
import { REMINDER_META_KEY } from "./ReminderRepository";
import { STREAK_MOMENT_META_KEY } from "./StreakMomentRepository";
import {
  DEFAULT_NEW_SRS_CARD_RESET,
  RestoreMode,
  RestoreProgressSnapshotResult,
  restoreSnapshotInTransaction,
  STUDIED_SRS_CARD_WHERE,
} from "./progressSnapshotRestore";

const USER_META_KEYS_TO_RESET: readonly string[] = [
  ...BACKUP_META_ALLOWLIST_KEYS,
  CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY,
  WELCOME_BACK_PENDING_META_KEY,
  LAST_COURSE_ROUND_META_KEY,
  BACKUP_SNAPSHOT_SIGNATURE_META_KEY,
  BACKUP_RESTORE_ISSUE_META_KEY,
  RESTORED_SNAPSHOT_AT_META_KEY,
  LAST_MANUAL_EXPORT_AT_META_KEY,
  LINKED_PROGRESS_FILE_META_KEY,
  SAVE_OFFER_META_KEY,
  REMINDER_META_KEY,
  EXAM_LEVEL_OFFER_META_KEY,
  STREAK_MOMENT_META_KEY,
  MISSED_WORDS_RECOVERED_META_KEY,
];

/** `archived_at` follows from the content on the device that restores the file. */
const { archivedAt: _archivedAt, ...BACKUP_CARD_COLUMNS } = getTableColumns(srsCards);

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

  private getMetaTimestamp(key: string): number | null {
    const raw = this.getMetaValue(key);
    if (!raw) return null;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }

  public getLastSyncedAtMs(): number | null {
    return this.getMetaTimestamp(CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY);
  }

  public getRestoredSnapshotAtMs(): number | null {
    return this.getMetaTimestamp(RESTORED_SNAPSHOT_AT_META_KEY);
  }

  public getLastManualExportAtMs(): number | null {
    return this.getMetaTimestamp(LAST_MANUAL_EXPORT_AT_META_KEY);
  }

  public setLastManualExportAtMs(timestampMs: number): void {
    this.setMetaValue(LAST_MANUAL_EXPORT_AT_META_KEY, String(Math.floor(timestampMs)));
  }

  public getLinkedProgressFile(): LinkedProgressFile | null {
    const raw = this.getMetaValue(LINKED_PROGRESS_FILE_META_KEY);
    if (!raw) return null;
    try {
      const link = JSON.parse(raw) as LinkedProgressFile;
      return typeof link?.uri === "string" && link.uri.length > 0 ? link : null;
    } catch {
      return null;
    }
  }

  public setLinkedProgressFile(link: LinkedProgressFile | null): void {
    if (link === null) {
      this.deleteMetaKey(LINKED_PROGRESS_FILE_META_KEY);
      return;
    }
    this.setMetaValue(LINKED_PROGRESS_FILE_META_KEY, JSON.stringify(link));
  }

  public getSnapshotSignature(): string | null {
    return this.getMetaValue(BACKUP_SNAPSHOT_SIGNATURE_META_KEY);
  }

  public setSnapshotSignature(signature: string | null): void {
    if (signature === null) {
      this.deleteMetaKey(BACKUP_SNAPSHOT_SIGNATURE_META_KEY);
      return;
    }
    this.setMetaValue(BACKUP_SNAPSHOT_SIGNATURE_META_KEY, signature);
  }

  public getRestoreIssue(): BackupRestoreIssue | null {
    const raw = this.getMetaValue(BACKUP_RESTORE_ISSUE_META_KEY);
    return raw === "corrupt" || raw === "newer_version" || raw === "restore_available" ? raw : null;
  }

  public setRestoreIssue(issue: BackupRestoreIssue | null): void {
    if (issue === null) {
      this.deleteMetaKey(BACKUP_RESTORE_ISSUE_META_KEY);
      return;
    }
    this.setMetaValue(BACKUP_RESTORE_ISSUE_META_KEY, issue);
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

  public isBackupReconciled(): boolean {
    return this.getMetaValue(BACKUP_RECONCILED_META_KEY) === "1";
  }

  public setBackupReconciled(reconciled: boolean): void {
    this.setMetaValue(BACKUP_RECONCILED_META_KEY, reconciled ? "1" : "0");
  }

  /**
   * Computes a lightweight aggregate signature over all backed-up tables and allowlisted
   * `app_meta` keys. Explicitly excludes `cloud_backup_last_synced_at` and
   * `backup_reconciled_v1` so writing a snapshot never invalidates its own signature.
   */
  public getProgressStateSignature(): string {
    const cardAgg = this.db
      .select({
        count: sql<number>`count(*)`,
        // Whole hundredths, because sums of fractions depend on the row order.
        stability: sql<number>`coalesce(sum(cast(${srsCards.stability} * 100 as integer)), 0)`,
        reps: sql<number>`coalesce(sum(${srsCards.repetitions}), 0)`,
        reviews: sql<number>`coalesce(sum(${srsCards.totalReviews}), 0)`,
        lapses: sql<number>`coalesce(sum(${srsCards.lapses}), 0)`,
        maxRev: sql<number>`coalesce(max(${srsCards.lastReviewedAt}), 0)`,
        maxNext: sql<number>`coalesce(max(${srsCards.nextReviewAt}), 0)`,
        mq: sql<number>`coalesce(sum(${srsCards.meaningQualified}), 0)`,
      })
      .from(srsCards)
      .where(STUDIED_SRS_CARD_WHERE)
      .get();

    const logAgg = this.db
      .select({
        count: sql<number>`count(*)`,
        maxRev: sql<number>`coalesce(max(${srsReviewLogs.reviewedAt}), 0)`,
        maxId: sql<number>`coalesce(max(${srsReviewLogs.id}), 0)`,
      })
      .from(srsReviewLogs)
      .get();

    const dayAgg = this.db
      .select({
        count: sql<number>`count(*)`,
        xp: sql<number>`coalesce(sum(${dailyActivity.xpEarned}), 0)`,
        lessons: sql<number>`coalesce(sum(${dailyActivity.lessonsCompleted}), 0)`,
        reviews: sql<number>`coalesce(sum(${dailyActivity.reviewsCompleted}), 0)`,
        secs: sql<number>`coalesce(sum(${dailyActivity.studySeconds}), 0)`,
        maxDate: sql<string>`coalesce(max(${dailyActivity.dateIso}), '')`,
      })
      .from(dailyActivity)
      .get();

    const examAgg = this.db
      .select({
        count: sql<number>`count(*)`,
        passed: sql<number>`coalesce(sum(${examResults.passed}), 0)`,
        score: sql<number>`coalesce(sum(${examResults.bestScore}), 0)`,
        attempts: sql<number>`coalesce(sum(${examResults.attempts}), 0)`,
        rem: sql<number>`coalesce(sum(${examResults.needsRemediation}), 0)`,
        maxPassed: sql<number>`coalesce(max(${examResults.passedAt}), 0)`,
      })
      .from(examResults)
      .get();

    const milestoneAgg = this.db
      .select({
        count: sql<number>`count(*)`,
        score: sql<number>`coalesce(sum(${studyMilestones.bestScore}), 0)`,
        completedAt: sql<number>`coalesce(sum(case when ${studyMilestones.status} = 'completed'
          then ${studyMilestones.completedAt} end), 0)`,
      })
      .from(studyMilestones)
      .get();

    const speakingAgg = this.db
      .select({
        count: sql<number>`count(*)`,
        attempts: sql<number>`coalesce(sum(${speakingProgress.attempts}), 0)`,
        conf: sql<number>`coalesce(sum(${speakingProgress.confidentCount}), 0)`,
        pinned: sql<number>`coalesce(sum(${speakingProgress.pinned}), 0)`,
        deferred: sql<number>`coalesce(sum(${speakingProgress.deferred}), 0)`,
        maxAt: sql<number>`coalesce(max(${speakingProgress.lastPracticedAt}), 0)`,
      })
      .from(speakingProgress)
      .get();

    const paradigmFormAgg = this.db
      .select({
        count: sql<number>`count(*)`,
        attempts: sql<number>`coalesce(sum(${paradigmFormProgress.attempts}), 0)`,
        correct: sql<number>`coalesce(sum(${paradigmFormProgress.correctCount}), 0)`,
        maxAt: sql<number>`coalesce(max(${paradigmFormProgress.lastPracticedAt}), 0)`,
      })
      .from(paradigmFormProgress)
      .get();

    const metaRows = this.db
      .select()
      .from(appMeta)
      .orderBy(asc(appMeta.key))
      .all()
      .filter(
        (row) =>
          row.key !== CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY &&
          row.key !== BACKUP_RECONCILED_META_KEY &&
          isBackupAllowlistedMetaKey(row.key)
      );

    return JSON.stringify([
      cardAgg,
      logAgg,
      dayAgg,
      examAgg,
      milestoneAgg,
      speakingAgg,
      paradigmFormAgg,
      metaRows.map((r) => [r.key, r.value]),
    ]);
  }

  /**
   * Exports all 7 learner progress tables and allowlisted `app_meta` keys.
   * Filters out untouched bundled `status = 'new'` `srs_cards` placeholders and compacts
   * `srs_review_logs` to at most one latest row per
   * `(itemId, skillPillar, isCorrect, attemptType)`, without retries. Pillars are not exported, because restoring rebuilds them from these logs.
   * Explicitly excludes `feedback_outbox`, `exam_sessions`, and static curriculum tables.
   */
  public exportProgressSnapshot(exportedAtMs: number = Date.now()): ProgressBackupPayload {
    const cards = this.db
      .select(BACKUP_CARD_COLUMNS)
      .from(srsCards)
      .where(STUDIED_SRS_CARD_WHERE)
      .orderBy(asc(srsCards.itemId))
      .all();

    const logs = this.db
      .select({
        itemId: srsReviewLogs.itemId,
        skillPillar: srsReviewLogs.skillPillar,
        rating: srsReviewLogs.rating,
        isCorrect: srsReviewLogs.isCorrect,
        responseTimeMs: srsReviewLogs.responseTimeMs,
        reviewedAt: sql<number>`max(${srsReviewLogs.reviewedAt})`,
        attemptType: srsReviewLogs.attemptType,
      })
      .from(srsReviewLogs)
      .where(ne(srsReviewLogs.attemptType, "retry"))
      .groupBy(
        srsReviewLogs.itemId,
        srsReviewLogs.skillPillar,
        srsReviewLogs.isCorrect,
        srsReviewLogs.attemptType
      )
      .orderBy(
        asc(sql`max(${srsReviewLogs.reviewedAt})`),
        asc(srsReviewLogs.itemId),
        asc(srsReviewLogs.skillPillar),
        asc(srsReviewLogs.isCorrect),
        asc(srsReviewLogs.attemptType)
      )
      .all()
      .map(({ attemptType, ...log }) =>
        attemptType === "scheduled" ? log : { ...log, attemptType }
      );
    const sentenceRows = this.db
      .select()
      .from(sentencePractice)
      .orderBy(asc(sentencePractice.sentenceId))
      .all();
    const paradigmFormRows = this.db
      .select()
      .from(paradigmFormProgress)
      .orderBy(asc(paradigmFormProgress.paradigmId), asc(paradigmFormProgress.person))
      .all();

    const activity = this.db.select().from(dailyActivity).orderBy(asc(dailyActivity.dateIso)).all();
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
      ...(this.getMetaValue(SRS_FSRS5_MIGRATED_META_KEY) === "1"
        ? { srsModel: "fsrs5" as const }
        : {}),
      srsCards: cards,
      srsReviewLogs: logs,
      // Before the table migration the sentence cards above still hold this progress.
      ...(this.getMetaValue(SRS_PROGRESS_TABLES_MIGRATED_META_KEY) === "1"
        ? { sentencePractice: sentenceRows }
        : {}),
      ...(paradigmFormRows.length > 0 ? { paradigmFormProgress: paradigmFormRows } : {}),
      dailyActivity: activity,
      examResults: exams,
      studyMilestones: milestones,
      speakingProgress: speaking,
      appMeta: filteredMeta,
    };
  }

  /**
   * Restores a snapshot in one synchronous transaction. See `restoreSnapshotInTransaction`
   * for the difference between `startup` and the all-or-nothing `import` mode.
   */
  public restoreProgressSnapshot(
    payload: ProgressBackupPayload,
    mode: RestoreMode = "startup"
  ): RestoreProgressSnapshotResult {
    return this.db.transaction((tx) => restoreSnapshotInTransaction(tx, payload, mode));
  }

  /**
   * Resets all learner progress tables, active exam sessions, and user `app_meta` keys
   * (including `reading_bookmark:*` and `reading_ex_progress:*`) while keeping static
   * curriculum tables, `srs_meaning_qualified_backfilled = '1'`, and `backup_reconciled_v1 = '1'`
   * intact (so a reset never resurrects an undeleted backup on next launch).
   */
  public resetAllUserProgress(): void {
    this.db.transaction((tx) => {
      tx.delete(srsReviewLogs).run();
      tx.delete(srsItemPillars).run();
      tx.delete(sentencePractice).run();
      tx.delete(paradigmFormProgress).run();
      tx.update(srsCards).set(DEFAULT_NEW_SRS_CARD_RESET).where(STUDIED_SRS_CARD_WHERE).run();
      tx.delete(dailyActivity).run();
      tx.delete(examSessions).run();
      tx.delete(examResults).run();
      tx.delete(studyMilestones).run();
      tx.delete(speakingProgress).run();
      tx.delete(appMeta).where(inArray(appMeta.key, USER_META_KEYS_TO_RESET)).run();
      tx.delete(appMeta).where(like(appMeta.key, "reading_bookmark:%")).run();
      tx.delete(appMeta).where(like(appMeta.key, "reading_ex_progress:%")).run();
      for (const key of [SRS_MEANING_QUALIFIED_BACKFILLED_META_KEY, BACKUP_RECONCILED_META_KEY]) {
        tx.insert(appMeta)
          .values({ key, value: "1" })
          .onConflictDoUpdate({
            target: appMeta.key,
            set: { value: "1" },
          })
          .run();
      }
    });
  }
}
