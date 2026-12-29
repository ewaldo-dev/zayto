import { FeedbackRepository } from "../../../src/core/db/repositories/FeedbackRepository";
import { FeedbackSyncService } from "../../../src/features/feedback/engine/feedbackSyncService";
import {
  resolveSentryEnvironment,
  SentryFeedbackPayload,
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
      getReadiness: () => "ready",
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

    online = true;
    const sentCount = await service.flushPending();
    expect(sentCount).toBe(1);
    expect(sendToSentry).toHaveBeenCalledTimes(1);
    expect(sendToSentry.mock.calls[0]?.[0].screenshotBytes).toEqual(new Uint8Array([1, 2, 3, 4]));
    expect(deleteScreenshot).toHaveBeenCalledWith(`file:///feedback/${submitResult.id}.jpg`);
    expect(repo.countPending()).toBe(0);
    expect(pendingListener).toHaveBeenLastCalledWith(0);
  });

  it("reuses persisted screenshot bytes on immediate online submit without re-reading disk", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new FeedbackRepository(db as any);
    const sendToSentry = jest.fn<Promise<void>, [SentryFeedbackPayload]>(async () => undefined);
    const readScreenshotBytes = jest.fn(async () => new Uint8Array([9, 9]));
    const cachedBytes = new Uint8Array([4, 5, 6]);

    const service = new FeedbackSyncService({
      repository: repo,
      getReadiness: () => "ready",
      isOnline: async () => true,
      sendToSentry,
      persistScreenshot: () => null,
      persistScreenshotWithBytes: async (_tmp, id) => ({
        uri: `file:///feedback/${id}.jpg`,
        bytes: cachedBytes,
      }),
      readScreenshotBytes,
      deleteScreenshot: jest.fn(),
    });

    const res = await service.submit({
      category: "bug",
      message: "Direct verzenden",
      route: "/learn",
      context: baseContext,
      breadcrumbs: [],
      tempScreenshotUri: "file:///tmp/shot.jpg",
      includeScreenshot: true,
    });

    expect(res.delivery).toBe("sent");
    expect(readScreenshotBytes).not.toHaveBeenCalled();
    expect(sendToSentry.mock.calls[0]?.[0].screenshotBytes).toBe(cachedBytes);
  });

  it.each([true, false])(
    "removes the temp screenshot only after enqueue succeeds (include=%s)",
    async (includeScreenshot) => {
      const { db } = await createTestDrizzleDb();
      const repo = new FeedbackRepository(db as any);
      const tempUri = "file:///tmp/shot.jpg";
      const deleteScreenshot = jest.fn();
      const enqueue = jest.fn<ReturnType<typeof repo.enqueue>, Parameters<typeof repo.enqueue>>(
        () => {
          throw new Error("disk full");
        }
      );
      const service = new FeedbackSyncService({
        repository: new Proxy(repo, {
          get: (target, key) => {
            if (key === "enqueue") return enqueue;
            const value = Reflect.get(target, key) as unknown;
            return typeof value === "function" ? value.bind(target) : value;
          },
        }),
        getReadiness: () => "ready",
        isOnline: async () => false,
        sendToSentry: jest.fn(),
        persistScreenshot: (_tmp, id) => `file:///feedback/${id}.jpg`,
        readScreenshotBytes: jest.fn(async () => null),
        deleteScreenshot,
      });
      const input = {
        category: "bug" as const,
        message: "Opslaan faalt",
        route: "/learn",
        context: baseContext,
        breadcrumbs: [],
        tempScreenshotUri: tempUri,
        includeScreenshot,
      };

      await expect(service.submit(input)).rejects.toThrow("disk full");
      expect(deleteScreenshot).not.toHaveBeenCalledWith(tempUri);
      expect(deleteScreenshot).toHaveBeenCalledTimes(includeScreenshot ? 1 : 0);

      enqueue.mockImplementation((entry) => repo.enqueue(entry));
      await service.submit(input);
      expect(deleteScreenshot).toHaveBeenCalledWith(tempUri);
    }
  );

  it("keeps items queued without burning attempts before legal consent or when DSN is missing", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new FeedbackRepository(db as any);
    const sendToSentry = jest.fn(async () => undefined);

    let readiness: "ready" | "no_consent" | "unconfigured" = "no_consent";
    const service = new FeedbackSyncService({
      repository: repo,
      getReadiness: () => readiness,
      isOnline: async () => true,
      sendToSentry,
      persistScreenshot: (_tmp, id) => `file:///feedback/${id}.jpg`,
      readScreenshotBytes: async () => null,
      deleteScreenshot: jest.fn(),
    });

    const noConsentRes = await service.submit({
      category: "idea",
      message: "Voor akkoord",
      route: "/(tabs)/stats",
      context: baseContext,
      breadcrumbs: [],
      tempScreenshotUri: null,
      includeScreenshot: false,
    });

    expect(noConsentRes.delivery).toBe("queued_no_consent");
    expect(await service.flushPending()).toBe(0);
    expect(repo.getById(noConsentRes.id)?.attempts).toBe(0);

    readiness = "unconfigured";
    const unconfRes = await service.submit({
      category: "idea",
      message: "Zonder DSN",
      route: "/(tabs)/stats",
      context: baseContext,
      breadcrumbs: [],
      tempScreenshotUri: null,
      includeScreenshot: false,
    });

    expect(unconfRes.delivery).toBe("queued_unconfigured");
    expect(await service.flushPending()).toBe(0);
    expect(repo.getById(unconfRes.id)?.attempts).toBe(0);
    expect(sendToSentry).not.toHaveBeenCalled();
    expect(repo.countPending()).toBe(2);
  });

  it("preserves screenshot and increments attempts only for the failing item in a batch", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new FeedbackRepository(db as any);
    const deleteScreenshot = jest.fn();

    for (const id of ["fb_ok", "fb_fail"]) {
      repo.enqueue({
        id,
        category: "bug",
        message: `Melding ${id}`,
        route: "/review-session",
        contextJson: JSON.stringify(baseContext),
        breadcrumbsJson: "[]",
        screenshotUri: `file:///feedback/${id}.jpg`,
        includeScreenshot: true,
        createdAt: id === "fb_ok" ? 1000 : 2000,
      });
    }

    const service = new FeedbackSyncService({
      repository: repo,
      getReadiness: () => "ready",
      isOnline: async () => true,
      sendToSentry: jest.fn(async (payload) => {
        if (payload.id === "fb_fail") {
          throw new Error("503 Service Unavailable");
        }
      }),
      persistScreenshot: (_tmp, id) => `file:///feedback/${id}.jpg`,
      readScreenshotBytes: async () => new Uint8Array([9, 9]),
      deleteScreenshot,
    });

    const sent = await service.flushPending();
    expect(sent).toBe(1);
    expect(repo.getById("fb_ok")?.status).toBe("sent");
    expect(deleteScreenshot).toHaveBeenCalledWith("file:///feedback/fb_ok.jpg");
    expect(deleteScreenshot).not.toHaveBeenCalledWith("file:///feedback/fb_fail.jpg");

    const failed = repo.getById("fb_fail");
    expect(failed?.status).toBe("failed");
    expect(failed?.attempts).toBe(1);
    expect(failed?.screenshotUri).toBe("file:///feedback/fb_fail.jpg");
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
      getReadiness: () => "ready",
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

  it("uses a single getQueueCounts query per notifyPendingCount call", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new FeedbackRepository(db as any);
    const spy = jest.spyOn(repo, "getQueueCounts");
    const statusListener = jest.fn();

    const service = new FeedbackSyncService({
      repository: repo,
      getReadiness: () => "ready",
      isOnline: async () => true,
      sendToSentry: jest.fn(async () => undefined),
      persistScreenshot: () => null,
      readScreenshotBytes: async () => null,
      deleteScreenshot: jest.fn(),
      onQueueStatusChange: statusListener,
    });

    service.notifyPendingCount();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(statusListener).toHaveBeenCalledWith({ pendingCount: 0, failedCount: 0 });
  });
});
