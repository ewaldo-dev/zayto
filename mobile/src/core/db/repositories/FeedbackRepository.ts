import { and, asc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import {
  appMeta,
  feedbackOutbox,
  FeedbackCategory,
  FeedbackOutboxRow,
  FeedbackOutboxStatus,
} from "../../../db/schema";
import { DEFAULT_CRASH_REPORTING_ENABLED } from "../../config/legalUrls";
import { BaseRepository } from "./BaseRepository";

export { DEFAULT_CRASH_REPORTING_ENABLED };

export type { FeedbackCategory, FeedbackOutboxRow, FeedbackOutboxStatus };

export interface EnqueueFeedbackInput {
  id: string;
  category: FeedbackCategory;
  message: string;
  route: string;
  contextJson: string;
  breadcrumbsJson: string;
  screenshotUri: string | null;
  includeScreenshot: boolean;
  createdAt?: number;
}

const SHAKE_PREF_META_KEY = "feedback_shake_enabled";
const CRASH_REPORTING_PREF_META_KEY = "crash_reporting_enabled";
const CONTENT_VERSION_META_KEY = "content_version";
export const MAX_FEEDBACK_ATTEMPTS = 5;
const DEFAULT_PRUNE_AGE_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Drizzle ORM repository for the offline feedback outbox and feedback settings.
 */
export class FeedbackRepository extends BaseRepository {
  public enqueue(input: EnqueueFeedbackInput): FeedbackOutboxRow {
    const now = input.createdAt ?? Date.now();
    const row: typeof feedbackOutbox.$inferInsert = {
      id: input.id,
      category: input.category,
      message: input.message.trim(),
      route: input.route,
      contextJson: input.contextJson,
      breadcrumbsJson: input.breadcrumbsJson,
      screenshotUri: input.screenshotUri,
      includeScreenshot: input.includeScreenshot ? 1 : 0,
      status: "pending",
      attempts: 0,
      lastError: null,
      createdAt: now,
      sentAt: null,
    };

    this.db.insert(feedbackOutbox).values(row).run();
    return this.getById(input.id) as FeedbackOutboxRow;
  }

  public getById(id: string): FeedbackOutboxRow | null {
    const row = this.db.select().from(feedbackOutbox).where(eq(feedbackOutbox.id, id)).get();
    return row ?? null;
  }

  public listDeliverable(
    maxAttempts: number = MAX_FEEDBACK_ATTEMPTS,
    limit: number = 20
  ): FeedbackOutboxRow[] {
    return this.db
      .select()
      .from(feedbackOutbox)
      .where(
        and(
          inArray(feedbackOutbox.status, ["pending", "failed"]),
          lt(feedbackOutbox.attempts, maxAttempts)
        )
      )
      .orderBy(asc(feedbackOutbox.createdAt))
      .limit(limit)
      .all();
  }

  public countPending(maxAttempts: number = MAX_FEEDBACK_ATTEMPTS): number {
    const row = this.db
      .select({ count: sql<number>`count(*)` })
      .from(feedbackOutbox)
      .where(
        and(
          inArray(feedbackOutbox.status, ["pending", "sending", "failed"]),
          lt(feedbackOutbox.attempts, maxAttempts)
        )
      )
      .get();
    return Number(row?.count ?? 0);
  }

  public countFailedPermanent(maxAttempts: number = MAX_FEEDBACK_ATTEMPTS): number {
    const row = this.db
      .select({ count: sql<number>`count(*)` })
      .from(feedbackOutbox)
      .where(and(eq(feedbackOutbox.status, "failed"), gte(feedbackOutbox.attempts, maxAttempts)))
      .get();
    return Number(row?.count ?? 0);
  }

  public retryFailed(maxAttempts: number = MAX_FEEDBACK_ATTEMPTS): number {
    const reset = this.db
      .update(feedbackOutbox)
      .set({ status: "pending", attempts: 0, lastError: null })
      .where(and(eq(feedbackOutbox.status, "failed"), gte(feedbackOutbox.attempts, maxAttempts)))
      .returning({ id: feedbackOutbox.id })
      .all();
    return reset.length;
  }

  public claimForSending(id: string): boolean {
    const claimed = this.db
      .update(feedbackOutbox)
      .set({ status: "sending" })
      .where(and(eq(feedbackOutbox.id, id), inArray(feedbackOutbox.status, ["pending", "failed"])))
      .returning({ id: feedbackOutbox.id })
      .all();
    return claimed.length > 0;
  }

  public markSending(id: string): void {
    this.db
      .update(feedbackOutbox)
      .set({ status: "sending" })
      .where(eq(feedbackOutbox.id, id))
      .run();
  }

  public markSent(id: string, sentAtMs: number = Date.now()): void {
    this.db
      .update(feedbackOutbox)
      .set({
        status: "sent",
        sentAt: sentAtMs,
        lastError: null,
        screenshotUri: null,
      })
      .where(eq(feedbackOutbox.id, id))
      .run();
  }

  public markFailed(id: string, errorMessage: string): void {
    const existing = this.getById(id);
    const nextAttempts = (existing?.attempts ?? 0) + 1;
    this.db
      .update(feedbackOutbox)
      .set({
        status: "failed",
        attempts: nextAttempts,
        lastError: errorMessage.slice(0, 500),
      })
      .where(eq(feedbackOutbox.id, id))
      .run();
  }

  public resetStuckSending(): void {
    this.db
      .update(feedbackOutbox)
      .set({ status: "pending" })
      .where(eq(feedbackOutbox.status, "sending"))
      .run();
  }

  public pruneOldEntries(
    maxAgeMs: number = DEFAULT_PRUNE_AGE_MS,
    nowMs: number = Date.now()
  ): string[] {
    const cutoff = nowMs - maxAgeMs;
    const stale = this.db
      .select({ id: feedbackOutbox.id, screenshotUri: feedbackOutbox.screenshotUri })
      .from(feedbackOutbox)
      .where(
        and(
          inArray(feedbackOutbox.status, ["sent", "failed"]),
          lt(feedbackOutbox.createdAt, cutoff)
        )
      )
      .all();

    if (stale.length === 0) return [];

    const ids = stale.map((row) => row.id);
    const uris = stale.map((row) => row.screenshotUri).filter((uri): uri is string => Boolean(uri));
    this.db.delete(feedbackOutbox).where(inArray(feedbackOutbox.id, ids)).run();
    return uris;
  }

  public getShakeEnabled(): boolean {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, SHAKE_PREF_META_KEY))
      .get();
    if (!row) return true;
    return row.value !== "0";
  }

  public setShakeEnabled(enabled: boolean): void {
    const value = enabled ? "1" : "0";
    this.db
      .insert(appMeta)
      .values({ key: SHAKE_PREF_META_KEY, value })
      .onConflictDoUpdate({
        target: appMeta.key,
        set: { value },
      })
      .run();
  }

  public getCrashReportingEnabled(): boolean {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, CRASH_REPORTING_PREF_META_KEY))
      .get();
    if (!row) return DEFAULT_CRASH_REPORTING_ENABLED;
    return row.value === "1";
  }

  public setCrashReportingEnabled(enabled: boolean): void {
    const value = enabled ? "1" : "0";
    this.db
      .insert(appMeta)
      .values({ key: CRASH_REPORTING_PREF_META_KEY, value })
      .onConflictDoUpdate({
        target: appMeta.key,
        set: { value },
      })
      .run();
  }

  public getContentVersion(): string {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, CONTENT_VERSION_META_KEY))
      .get();
    return row?.value ?? "unknown";
  }
}
