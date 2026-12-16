import { FeedbackRepository } from "../../../src/core/db/repositories/FeedbackRepository";
import { FeedbackSyncService } from "../../../src/features/feedback/engine/feedbackSyncService";
import type { SentryFeedbackPayload } from "../../../src/features/feedback/engine/sentrySetup";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";

describe("FeedbackSyncService", () => {
  const baseContext = {
    appVersion: "1.0.0",
    contentVersion: "7",
    platform: "android",
    platformVersion: "35",
    screenWidth: 412,
    screenHeight: 915,
    studyContext: { lessonId: "lesson_03_slomo" },
  };

  it("queues feedback offline and flushes with screenshot once connectivity returns", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new FeedbackRepository(db as any);

    let online = false;
    const sendToSentry = jest.fn<Promise<void>, [SentryFeedbackPayload]>(async () => undefined);
    const deleteScreenshot = jest.fn();
    const persistScreenshot = jest.fn((_tmp: string, id: string) => `file:///feedback/${id}.jpg`);
    const readScreenshotBytes = jest.fn(async () => new Uint8Array([1, 2, 3, 4]));
    const pendingListener = jest.fn();

    const service = new FeedbackSyncService({
      repository: repo,
      isConfigured: () => true,
      isOnline: async () => online,
      sendToSentry,
      persistScreenshot,
      readScreenshotBytes,
      deleteScreenshot,
      onPendingCountChange: pendingListener,
    });

    const submitResult = await service.submit({
      category: "language",
      message: "Audio klinkt zacht",
      route: "/lesson/lesson_03_slomo",
      context: baseContext,
      breadcrumbs: [
        { ts: 1000, kind: "navigation", screen: "/lesson/lesson_03_slomo", action: "screen_view" },
      ],
      tempScreenshotUri: "file:///tmp/shot.jpg",
      includeScreenshot: true,
    });

    expect(submitResult.delivery).toBe("queued_offline");
    expect(sendToSentry).not.toHaveBeenCalled();
    expect(repo.countPending()).toBe(1);
    expect(pendingListener).toHaveBeenLastCalledWith(1);

    // Network returns -> flush delivers the queued item and cleans up screenshot
    online = true;
    const sentCount = await service.flushPending();
    expect(sentCount).toBe(1);
    expect(sendToSentry).toHaveBeenCalledTimes(1);
    expect(sendToSentry.mock.calls[0]?.[0].screenshotBytes).toEqual(new Uint8Array([1, 2, 3, 4]));
    expect(deleteScreenshot).toHaveBeenCalledWith(`file:///feedback/${submitResult.id}.jpg`);
    expect(repo.countPending()).toBe(0);
    expect(pendingListener).toHaveBeenLastCalledWith(0);
  });

  it("keeps items queued locally without throwing when Sentry DSN is not configured", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new FeedbackRepository(db as any);
    const sendToSentry = jest.fn(async () => undefined);

    const service = new FeedbackSyncService({
      repository: repo,
      isConfigured: () => false,
      isOnline: async () => true,
      sendToSentry,
      persistScreenshot: (_tmp, id) => `file:///feedback/${id}.jpg`,
      readScreenshotBytes: async () => null,
      deleteScreenshot: jest.fn(),
    });

    const res = await service.submit({
      category: "idea",
      message: "Donkere modus knop",
      route: "/(tabs)/stats",
      context: baseContext,
      breadcrumbs: [],
      tempScreenshotUri: null,
      includeScreenshot: false,
    });

    expect(res.delivery).toBe("queued_unconfigured");
    expect(await service.flushPending()).toBe(0);
    expect(sendToSentry).not.toHaveBeenCalled();
    expect(repo.countPending()).toBe(1);
  });

  it("preserves screenshot and increments attempts when Sentry delivery fails", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new FeedbackRepository(db as any);
    const deleteScreenshot = jest.fn();

    const service = new FeedbackSyncService({
      repository: repo,
      isConfigured: () => true,
      isOnline: async () => true,
      sendToSentry: jest.fn(async () => {
        throw new Error("503 Service Unavailable");
      }),
      persistScreenshot: (_tmp, id) => `file:///feedback/${id}.jpg`,
      readScreenshotBytes: async () => new Uint8Array([9, 9]),
      deleteScreenshot,
    });

    const res = await service.submit({
      category: "bug",
      message: "Scherm bevriest",
      route: "/review-session",
      context: baseContext,
      breadcrumbs: [],
      tempScreenshotUri: "file:///tmp/shot2.jpg",
      includeScreenshot: true,
    });

    expect(res.delivery).toBe("queued_offline");
    expect(deleteScreenshot).not.toHaveBeenCalled();
    const stored = repo.getById(res.id);
    expect(stored?.status).toBe("failed");
    expect(stored?.attempts).toBe(1);
    expect(stored?.screenshotUri).toBe(`file:///feedback/${res.id}.jpg`);
  });
});
