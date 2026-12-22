import { FeedbackRepository } from "../../../src/core/db/repositories/FeedbackRepository";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";

describe("FeedbackRepository", () => {
  it("enqueues, transitions status, respects max attempts, and prunes stale rows", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new FeedbackRepository(db as any);

    const row1 = repo.enqueue({
      id: "fb_1",
      category: "language",
      message: "Vertaling van slomo kan duidelijker",
      route: "/lesson/lesson_03_slomo",
      contextJson: JSON.stringify({ appVersion: "1.0.0" }),
      breadcrumbsJson: JSON.stringify([]),
      screenshotUri: "file:///docs/feedback/fb_1.jpg",
      includeScreenshot: true,
      createdAt: 1000,
    });

    expect(row1.status).toBe("pending");
    expect(repo.countPending()).toBe(1);
    expect(repo.listDeliverable()).toHaveLength(1);

    expect(repo.claimForSending("fb_1")).toBe(true);
    expect(repo.getById("fb_1")?.status).toBe("sending");

    // Startup recovery resets stuck sending entries back to pending
    repo.resetStuckSending();
    expect(repo.getById("fb_1")?.status).toBe("pending");

    repo.markFailed("fb_1", "Network timeout");
    const afterFail = repo.getById("fb_1");
    expect(afterFail?.status).toBe("failed");
    expect(afterFail?.attempts).toBe(1);
    expect(repo.listDeliverable(5)).toHaveLength(1);

    repo.markSent("fb_1", 2000);
    const afterSent = repo.getById("fb_1");
    expect(afterSent?.status).toBe("sent");
    expect(afterSent?.screenshotUri).toBeNull();
    expect(repo.countPending()).toBe(0);

    // Enqueue a second failed entry that exceeds max attempts
    repo.enqueue({
      id: "fb_2",
      category: "bug",
      message: "Knop reageert niet",
      route: "/(tabs)/review",
      contextJson: "{}",
      breadcrumbsJson: "[]",
      screenshotUri: "file:///docs/feedback/fb_2.jpg",
      includeScreenshot: true,
      createdAt: 1000,
    });
    for (let i = 0; i < 5; i += 1) {
      repo.markFailed("fb_2", "Offline");
    }
    expect(repo.listDeliverable(5)).toHaveLength(0);
    expect(repo.countPending(5)).toBe(0);

    // Pruning entries older than 14 days returns orphaned screenshot URIs
    const twentyDaysLater = 1000 + 20 * 24 * 60 * 60 * 1000;
    const prunedUris = repo.pruneOldEntries(14 * 24 * 60 * 60 * 1000, twentyDaysLater);
    expect(prunedUris).toEqual(["file:///docs/feedback/fb_2.jpg"]);
    expect(repo.getById("fb_1")).toBeNull();
    expect(repo.getById("fb_2")).toBeNull();
  });

  it("persists shake-to-report preference in app_meta with default true", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new FeedbackRepository(db as any);

    expect(repo.getShakeEnabled()).toBe(true);
    repo.setShakeEnabled(false);
    expect(repo.getShakeEnabled()).toBe(false);
    repo.setShakeEnabled(true);
    expect(repo.getShakeEnabled()).toBe(true);
  });

  it("claims rows atomically and supports retrying permanently failed entries", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new FeedbackRepository(db as any);

    repo.enqueue({
      id: "fb_atomic",
      category: "bug",
      message: "Dubbele verzending voorkomen",
      route: "/learn",
      contextJson: "{}",
      breadcrumbsJson: "[]",
      screenshotUri: null,
      includeScreenshot: false,
      createdAt: 1000,
    });

    expect(repo.claimForSending("fb_atomic")).toBe(true);
    expect(repo.claimForSending("fb_atomic")).toBe(false);

    for (let i = 0; i < 5; i += 1) {
      repo.markFailed("fb_atomic", "Timeout");
    }
    expect(repo.countPending(5)).toBe(0);
    expect(repo.countFailedPermanent(5)).toBe(1);
    expect(repo.getQueueCounts(5)).toEqual({ pendingCount: 0, failedCount: 1 });

    expect(repo.retryFailed(5)).toBe(1);
    expect(repo.countFailedPermanent(5)).toBe(0);
    expect(repo.countPending(5)).toBe(1);
    expect(repo.getById("fb_atomic")?.attempts).toBe(0);
    expect(repo.getById("fb_atomic")?.status).toBe("pending");
  });

  test("defaults crash reporting preference to false and persists changes", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new FeedbackRepository(db as any);

    expect(repo.getCrashReportingEnabled()).toBe(false);
    repo.setCrashReportingEnabled(true);
    expect(repo.getCrashReportingEnabled()).toBe(true);
    repo.setCrashReportingEnabled(false);
    expect(repo.getCrashReportingEnabled()).toBe(false);
  });
});
