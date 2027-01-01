import * as Sentry from "@sentry/react-native";
import {
  captureContentSyncError,
  captureUnhandledError,
  getFeedbackDeliveryReadiness,
  isAutomaticCrashReportingEnabled,
  needsRestartForCrashReporting,
  resetSentrySetupForTests,
  sendFeedbackToSentry,
  syncSentryActivation,
} from "../../../src/features/feedback/engine/sentrySetup";
import { postFeedbackEnvelope } from "../../../src/features/feedback/engine/sentryFeedbackTransport";

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    expoConfig: {
      version: "1.2.3",
      android: { versionCode: 42 },
    },
  },
}));

jest.mock("@sentry/react-native", () => ({
  init: jest.fn(),
  addBreadcrumb: jest.fn(),
  captureException: jest.fn(),
  captureFeedback: jest.fn(),
  getCurrentScope: jest.fn(() => ({ clearBreadcrumbs: jest.fn() })),
  close: jest.fn().mockResolvedValue(undefined),
  flush: jest.fn().mockResolvedValue(true),
  wrap: jest.fn((comp: unknown) => comp),
}));

jest.mock("../../../src/features/feedback/engine/sentryFeedbackTransport", () => ({
  postFeedbackEnvelope: jest.fn().mockResolvedValue(undefined),
}));

describe("sentrySetup", () => {
  const originalDsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

  beforeEach(() => {
    jest.clearAllMocks();
    resetSentrySetupForTests();
    process.env.EXPO_PUBLIC_SENTRY_DSN = "https://abc123@o123.ingest.de.sentry.io/456";
  });

  afterAll(() => {
    if (originalDsn === undefined) {
      delete process.env.EXPO_PUBLIC_SENTRY_DSN;
    } else {
      process.env.EXPO_PUBLIC_SENTRY_DSN = originalDsn;
    }
  });

  test("does not initialize Sentry before legal consent or when crash reporting is off", () => {
    expect(syncSentryActivation(false, true)).toBe(false);
    expect(getFeedbackDeliveryReadiness()).toBe("no_consent");
    expect(Sentry.init).not.toHaveBeenCalled();
    expect(isAutomaticCrashReportingEnabled()).toBe(false);

    // First-time OFF state must NOT mark nativeClosedThisSession
    expect(syncSentryActivation(true, false)).toBe(false);
    expect(getFeedbackDeliveryReadiness()).toBe("ready");
    expect(Sentry.init).not.toHaveBeenCalled();
    expect(needsRestartForCrashReporting()).toBe(false);

    // Subsequent first-time OFF -> ON after startup initializes immediately without restart notice
    expect(syncSentryActivation(true, true)).toBe(true);
    expect(Sentry.init).toHaveBeenCalledTimes(1);
    expect(isAutomaticCrashReportingEnabled()).toBe(true);
    expect(needsRestartForCrashReporting()).toBe(false);
  });

  test("configures privacy-hardened Sentry options and cleanly closes on ON -> OFF -> ON", async () => {
    expect(syncSentryActivation(true, true)).toBe(true);
    expect(Sentry.init).toHaveBeenCalledTimes(1);

    const initArgs = (Sentry.init as jest.Mock).mock.calls[0][0];
    expect(initArgs.sendDefaultPii).toBe(false);
    expect(initArgs.sendClientReports).toBe(false);
    expect(initArgs.enableNative).toBe(true);
    expect(initArgs.enableNativeCrashHandling).toBe(true);
    expect(initArgs.enableNativeNagger).toBe(false);
    expect(initArgs.enableAutoSessionTracking).toBe(false);
    expect(initArgs.tracesSampleRate).toBe(0);
    expect(initArgs.release).toBe("zayto@1.2.3+42");
    expect(initArgs.beforeSendTransaction()).toBeNull();

    const crashEvent = { event_id: "err_1" };
    const crumb = { category: "console", message: "hello" };
    expect(initArgs.beforeSend(crashEvent)).toBe(crashEvent);
    expect(initArgs.beforeBreadcrumb(crumb)).toBe(crumb);

    // ON -> OFF: immediately gates JS errors/breadcrumbs and closes Sentry SDK
    expect(syncSentryActivation(true, false)).toBe(false);
    await Promise.resolve();
    expect(Sentry.close).toHaveBeenCalledTimes(1);
    expect(isAutomaticCrashReportingEnabled()).toBe(false);
    expect(needsRestartForCrashReporting()).toBe(false);
    expect(initArgs.beforeSend(crashEvent)).toBeNull();
    expect(initArgs.beforeBreadcrumb(crumb)).toBeNull();

    captureUnhandledError(new Error("Suppressed boom"), "route");
    expect(Sentry.captureException).not.toHaveBeenCalled();

    // ON -> OFF -> ON: stays closed for the rest of the session and flags restart notice
    expect(syncSentryActivation(true, true)).toBe(false);
    expect(Sentry.init).toHaveBeenCalledTimes(1);
    expect(isAutomaticCrashReportingEnabled()).toBe(false);
    expect(needsRestartForCrashReporting()).toBe(true);
  });

  test("refuses feedback upload before legal consent is recorded", async () => {
    await expect(
      sendFeedbackToSentry({
        id: "fb_no_consent",
        category: "bug",
        message: "Should stay queued",
        route: "/onboarding",
        context: null,
        breadcrumbs: [],
        screenshotBytes: null,
      })
    ).rejects.toThrow("Legal consent has not been recorded.");

    expect(Sentry.init).not.toHaveBeenCalled();
    expect(postFeedbackEnvelope).not.toHaveBeenCalled();
  });

  test("always uses direct envelope transport for feedback whether SDK is off or on", async () => {
    const payload = {
      id: "fb_12345678",
      category: "bug" as const,
      message: "Typo in lesson 3",
      route: "/lesson/lesson_03_slomo",
      context: null,
      breadcrumbs: [],
      screenshotBytes: null,
    };

    syncSentryActivation(true, false);
    await sendFeedbackToSentry(payload);
    expect(Sentry.init).not.toHaveBeenCalled();
    expect(Sentry.captureFeedback).not.toHaveBeenCalled();
    expect(postFeedbackEnvelope).toHaveBeenCalledTimes(1);

    syncSentryActivation(true, true);
    await sendFeedbackToSentry(payload);
    expect(Sentry.captureFeedback).not.toHaveBeenCalled();
    expect(postFeedbackEnvelope).toHaveBeenCalledTimes(2);
  });

  test("reports unconfigured readiness when DSN is missing", () => {
    delete process.env.EXPO_PUBLIC_SENTRY_DSN;
    syncSentryActivation(true, false);
    expect(getFeedbackDeliveryReadiness()).toBe("unconfigured");
  });

  test("captureUnhandledError sends exceptions only when crash reporting is active", () => {
    const err = new Error("Boundary boom");
    captureUnhandledError(err, "route");
    expect(Sentry.captureException).not.toHaveBeenCalled();

    syncSentryActivation(true, true);
    captureUnhandledError(err, "root");
    expect(Sentry.captureException).toHaveBeenCalledWith(err, {
      tags: { error_boundary: "root" },
    });
  });

  describe("captureContentSyncError", () => {
    const failWith = (error: unknown) =>
      captureContentSyncError({ step: "upsert", fromVersion: 34, toVersion: 35, error });
    const sentReport = () => (Sentry.captureException as jest.Mock).mock.calls[0];

    test("sends nothing while crash reporting is off", () => {
      failWith(new Error("disk full"));
      syncSentryActivation(true, false);
      failWith(new Error("disk full"));
      expect(Sentry.captureException).not.toHaveBeenCalled();
    });

    test("sends a new error with only the versions, step, and code", () => {
      syncSentryActivation(true, true);
      const original = Object.assign(new Error("disk full", { cause: new Error("secret") }), {
        code: "ERR_SQLITE",
      });
      failWith(original);

      const [report, options] = sentReport();
      expect(report).not.toBe(original);
      expect(report).toMatchObject({ name: "ContentSyncError", message: "disk full" });
      expect(report.cause).toBeUndefined();
      expect(options).toEqual({
        tags: {
          content_sync_step: "upsert",
          content_version_from: 34,
          content_version_to: 35,
          error_code: "ERR_SQLITE",
        },
      });
    });

    test.each([
      [
        "Could not open database /data/user/0/app.zayto/files/SQLite/surayt.db.",
        "Could not open database <path>",
      ],
      ["Cannot read file:///data/user/0/app.zayto/cache/x.db now", "Cannot read <path> now"],
      [
        "Invalid path /var/mobile/Containers/Data/Application/1F-2A/Library/surayt.db",
        "Invalid path <path>",
      ],
      ["Couldn't open '/var/mobile/My App/surayt.db': denied", "Couldn't open <text>: denied"],
      ['near "shlomo": syntax error', "near <text>: syntax error"],
      ["bad value \u201Cit\u2019s mine\u201D in row", "bad value <text> in row"],
      ["UNIQUE constraint failed: lessons.slug", "UNIQUE constraint failed: lessons.slug"],
    ])("cleans %p", (message, expected) => {
      syncSentryActivation(true, true);
      failWith(new Error(message));
      expect(sentReport()[0].message).toBe(expected);
    });

    test("cuts a long message and accepts anything that was thrown", () => {
      syncSentryActivation(true, true);
      failWith(new Error("x".repeat(500)));
      expect(sentReport()[0].message).toHaveLength(200);

      (Sentry.captureException as jest.Mock).mockClear();
      failWith({ code: "/data/user/0/secret" });
      expect(sentReport()[0].message).toBe("Unknown error");
      expect(sentReport()[1].tags).not.toHaveProperty("error_code");
    });
  });
});
