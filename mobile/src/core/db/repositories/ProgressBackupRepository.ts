import { asc, eq, gt, inArray, isNotNull, like, ne, or, sql } from "drizzle-orm";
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
  BACKUP_RECONCILED_META_KEY,
  CLOUD_BACKUP_ENABLED_META_KEY,
  CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY,
  CLOUD_BACKUP_NOTICE_SEEN_META_KEY,
  hasRestoredLearningProgress,
  isBackupAllowlistedMetaKey,
  isStudiedSrsCard,
  PROGRESS_BACKUP_SCHEMA_VERSION,
  ProgressBackupPayload,
  SPEAKING_PROGRESS_MIGRATED_META_KEY,
  SRS_MEANING_QUALIFIED_BACKFILLED_META_KEY,
  WELCOME_BACK_PENDING_META_KEY,
} from "../../backup/progressBackupModel";
import { BaseRepository } from "./BaseRepository";

const RESTORE_CHUNK_SIZE = 40;

const STUDIED_SRS_CARD_WHERE = or(
  ne(srsCards.status, "new"),
  gt(srsCards.repetitions, 0),
  gt(srsCards.totalReviews, 0),
  gt(srsCards.lapses, 0),
  isNotNull(srsCards.lastReviewedAt)
);

const DEFAULT_NEW_SRS_CARD_RESET = {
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
        maxAt: sql<number>`coalesce(max(${studyMilestones.completedAt}), 0)`,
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
      metaRows.map((r) => [r.key, r.value]),
    ]);
  }

  /**
   * Exports all 6 learner progress tables and allowlisted `app_meta` keys.
   * Filters out untouched bundled `status = 'new'` `srs_cards` placeholders and compacts
   * `srs_review_logs` to at most one latest row per `(itemId, skillPillar, isCorrect)`.
   * Explicitly excludes `feedback_outbox`, `exam_sessions`, and static curriculum tables.
   */
  public exportProgressSnapshot(exportedAtMs: number = Date.now()): ProgressBackupPayload {
    const cards = this.db
      .select()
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
      })
      .from(srsReviewLogs)
      .groupBy(srsReviewLogs.itemId, srsReviewLogs.skillPillar, srsReviewLogs.isCorrect)
      .orderBy(
        asc(sql`max(${srsReviewLogs.reviewedAt})`),
        asc(srsReviewLogs.itemId),
        asc(srsReviewLogs.skillPillar),
        asc(srsReviewLogs.isCorrect)
      )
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
   * in one synchronous transaction using chunked inserts with per-row error isolation.
   * Never deletes bundled `srs_cards` rows: resets locally studied cards back to `'new'`
   * via UPDATE and upserts restored studied cards on top.
   */
  public restoreProgressSnapshot(payload: ProgressBackupPayload): RestoreProgressSnapshotResult {
    const showWelcomeBack = hasRestoredLearningProgress(payload);
    const lastSyncedAtMs =
      Number.isFinite(payload.exportedAtMs) && payload.exportedAtMs > 0
        ? Math.floor(payload.exportedAtMs)
        : null;
    const studiedCards = payload.srsCards.filter(isStudiedSrsCard);

    this.db.transaction((tx) => {
      tx.delete(srsReviewLogs).run();
      tx.update(srsCards).set(DEFAULT_NEW_SRS_CARD_RESET).where(STUDIED_SRS_CARD_WHERE).run();
      tx.delete(dailyActivity).run();
      tx.delete(examResults).run();
      tx.delete(studyMilestones).run();
      tx.delete(speakingProgress).run();

      const insertChunked = <T>(rows: readonly T[], runBatch: (batch: T[]) => void): void => {
        for (let i = 0; i < rows.length; i += RESTORE_CHUNK_SIZE) {
          const chunk = rows.slice(i, i + RESTORE_CHUNK_SIZE) as T[];
          try {
            runBatch(chunk);
          } catch {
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

      insertChunked(studiedCards, (batch) => {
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

      const systemMeta: [string, string][] = [
        [CLOUD_BACKUP_NOTICE_SEEN_META_KEY, "1"],
        [WELCOME_BACK_PENDING_META_KEY, showWelcomeBack ? "1" : "0"],
        [SRS_MEANING_QUALIFIED_BACKFILLED_META_KEY, "1"],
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
   * curriculum tables, `srs_meaning_qualified_backfilled = '1'`, and `backup_reconciled_v1 = '1'`
   * intact (so a reset never resurrects an undeleted backup on next launch).
   */
  public resetAllUserProgress(): void {
    this.db.transaction((tx) => {
      tx.delete(srsReviewLogs).run();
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
