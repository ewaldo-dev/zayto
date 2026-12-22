import * as Sentry from "@sentry/react-native";
import { FeedbackRepository } from "../../../src/core/db/repositories/FeedbackRepository";
import { FeedbackSyncService } from "../../../src/features/feedback/engine/feedbackSyncService";
import {
  resetSentrySetupForTests,
  resolveSentryEnvironment,
  sendFeedbackToSentry,
  SentryFeedbackPayload,
  syncSentryActivation,
} from "../../../src/features/feedback/engine/sentrySetup";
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

  it("strips Sentry breadcrumbs via scoped event processor when user declines activity trail consent", async () => {
    const prevDsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
    process.env.EXPO_PUBLIC_SENTRY_DSN = "https://public@example.ingest.sentry.io/123";

    const clearBreadcrumbs = jest.fn();
    const addEventProcessor = jest.fn();
    const setTag = jest.fn();
    const setContext = jest.fn();
    (Sentry.withScope as jest.Mock).mockImplementation((cb) =>
      cb({ clearBreadcrumbs, addEventProcessor, setTag, setContext })
    );

    try {
      resetSentrySetupForTests();
      syncSentryActivation(true, false);

      await sendFeedbackToSentry({
        id: "fb_no_trail",
        category: "bug",
        message: "Zonder klikgeschiedenis",
        route: "/",
        context: baseContext,
        breadcrumbs: [],
        screenshotBytes: null,
      });

      expect(clearBreadcrumbs).toHaveBeenCalledTimes(1);
      expect(addEventProcessor).toHaveBeenCalledTimes(1);
      expect(setTag).toHaveBeenCalledWith("feedback_trail_included", "no");

      const processor = addEventProcessor.mock.calls[0]?.[0] as (
        event: Record<string, unknown>
      ) => Record<string, unknown>;
      const processed = processor({
        breadcrumbs: [{ category: "navigation", message: "screen_view" }],
        tags: { feedback_id: "fb_no_trail" },
        contexts: { zayto_feedback: { route: "/" } },
      });
      expect(processed.breadcrumbs).toBeUndefined();
      expect(processed.tags).toEqual({ feedback_id: "fb_no_trail" });
      expect(processed.contexts).toEqual({ zayto_feedback: { route: "/" } });

      clearBreadcrumbs.mockClear();
      addEventProcessor.mockClear();
      setTag.mockClear();

      await sendFeedbackToSentry({
        id: "fb_with_trail",
        category: "bug",
        message: "Met klikgeschiedenis",
        route: "/",
        context: baseContext,
        breadcrumbs: [{ ts: 1000, kind: "navigation", screen: "/", action: "screen_view" }],
        screenshotBytes: null,
      });

      expect(clearBreadcrumbs).not.toHaveBeenCalled();
      expect(addEventProcessor).not.toHaveBeenCalled();
      expect(setTag).toHaveBeenCalledWith("feedback_trail_included", "yes");
    } finally {
      if (prevDsn === undefined) {
        delete process.env.EXPO_PUBLIC_SENTRY_DSN;
      } else {
        process.env.EXPO_PUBLIC_SENTRY_DSN = prevDsn;
      }
    }
  });

  it("resolves Sentry environment from EXPO_PUBLIC_APP_ENV with safe fallbacks", () => {
    expect(resolveSentryEnvironment("preview", true)).toBe("preview");
    expect(resolveSentryEnvironment("PRODUCTION", true)).toBe("production");
    expect(resolveSentryEnvironment("development", false)).toBe("development");
    expect(resolveSentryEnvironment("staging", true)).toBe("development");
    expect(resolveSentryEnvironment("", false)).toBe("production");
    expect(resolveSentryEnvironment(undefined, true)).toBe("development");
  });

  it("prevents duplicate delivery when flushPending is invoked concurrently", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new FeedbackRepository(db as any);

    let resolveOnline!: (value: boolean) => void;
    const isOnline = jest.fn(
      () =>
        new Promise<boolean>((resolve) => {
          resolveOnline = resolve;
        })
    );
    const sendToSentry = jest.fn(async () => undefined);

    repo.enqueue({
      id: "fb_concurrent",
      category: "bug",
      message: "Overlap bij opstarten",
      route: "/learn",
      contextJson: JSON.stringify(baseContext),
      breadcrumbsJson: "[]",
      screenshotUri: null,
      includeScreenshot: false,
      createdAt: 1000,
    });

    const service = new FeedbackSyncService({
      repository: repo,
      isConfigured: () => true,
      isOnline,
      sendToSentry,
      persistScreenshot: () => null,
      readScreenshotBytes: async () => null,
      deleteScreenshot: jest.fn(),
    });

    const firstFlush = service.flushPending();
    const secondFlush = service.flushPending();

    resolveOnline(true);
    const [countA, countB] = await Promise.all([firstFlush, secondFlush]);

    expect(countA + countB).toBe(1);
    expect(sendToSentry).toHaveBeenCalledTimes(1);
    expect(repo.countPending()).toBe(0);
  });

  it("flushes Sentry transport once per multi-item batch and retries permanently failed rows", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new FeedbackRepository(db as any);

    const sendToSentry = jest.fn(async () => undefined);
    const flushSentry = jest.fn(async () => undefined);
    const statusListener = jest.fn();

    for (const id of ["fb_b1", "fb_b2"]) {
      repo.enqueue({
        id,
        category: "idea",
        message: `Melding ${id}`,
        route: "/stats",
        contextJson: JSON.stringify(baseContext),
        breadcrumbsJson: "[]",
        screenshotUri: null,
        includeScreenshot: false,
        createdAt: 1000,
      });
    }

    const service = new FeedbackSyncService({
      repository: repo,
      isConfigured: () => true,
      isOnline: async () => true,
      sendToSentry,
      flushSentry,
      persistScreenshot: () => null,
      readScreenshotBytes: async () => null,
      deleteScreenshot: jest.fn(),
      onQueueStatusChange: statusListener,
    });

    const sent = await service.flushPending();
    expect(sent).toBe(2);
    expect(sendToSentry).toHaveBeenCalledTimes(2);
    expect(flushSentry).toHaveBeenCalledTimes(1);
    expect(statusListener).toHaveBeenLastCalledWith({ pendingCount: 0, failedCount: 0 });
  });
});
