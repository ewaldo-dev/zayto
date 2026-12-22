import * as Sentry from "@sentry/react-native";
import {
  captureUnhandledError,
  isAutomaticCrashReportingEnabled,
  resetSentrySetupForTests,
  sendFeedbackToSentry,
  syncSentryActivation,
} from "../../../src/features/feedback/engine/sentrySetup";

jest.mock("@sentry/react-native", () => ({
  init: jest.fn(),
  addBreadcrumb: jest.fn(),
  withScope: jest.fn((cb: (scope: Record<string, jest.Mock>) => void) =>
    cb({
      clearBreadcrumbs: jest.fn(),
      addEventProcessor: jest.fn(),
      setTag: jest.fn(),
      setContext: jest.fn(),
    })
  ),
  captureException: jest.fn(),
  captureFeedback: jest.fn(),
  close: jest.fn().mockResolvedValue(undefined),
  flush: jest.fn().mockResolvedValue(true),
  wrap: jest.fn((comp: unknown) => comp),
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

  test("does not initialize Sentry before legal consent or when crash reporting is disabled", () => {
    expect(syncSentryActivation(false, true)).toBe(false);
    expect(Sentry.init).not.toHaveBeenCalled();
    expect(isAutomaticCrashReportingEnabled()).toBe(false);

    expect(syncSentryActivation(true, false)).toBe(false);
    expect(Sentry.init).not.toHaveBeenCalled();
    expect(isAutomaticCrashReportingEnabled()).toBe(false);
  });

  test("initializes Sentry once after legal consent and suppresses JS crashes when toggled off", () => {
    expect(syncSentryActivation(true, true)).toBe(true);
    expect(Sentry.init).toHaveBeenCalledTimes(1);
    expect(isAutomaticCrashReportingEnabled()).toBe(true);

    const initArgs = (Sentry.init as jest.Mock).mock.calls[0][0];
    expect(initArgs.sendDefaultPii).toBe(false);
    expect(initArgs.enableNative).toBe(true);
    expect(initArgs.enableNativeCrashHandling).toBe(true);
    expect(initArgs.enableAutoSessionTracking).toBe(false);
    expect(initArgs.tracesSampleRate).toBe(0);
    expect(typeof initArgs.beforeSend).toBe("function");
    expect(initArgs.beforeSendTransaction()).toBeNull();

    const crashEvent = { event_id: "err_1" };
    const feedbackEvent = { event_id: "fb_1", type: "feedback" };

    // Enabled: automatic crash events pass through
    expect(initArgs.beforeSend(crashEvent)).toBe(crashEvent);

    // Toggled off: updates runtime gate immediately without re-initializing or calling close()
    expect(syncSentryActivation(true, false)).toBe(false);
    expect(isAutomaticCrashReportingEnabled()).toBe(false);
    expect(Sentry.close).not.toHaveBeenCalled();
    expect(initArgs.beforeSend(crashEvent)).toBeNull();
    expect(initArgs.beforeSend(feedbackEvent)).toBe(feedbackEvent);

    captureUnhandledError(new Error("Suppressed boom"), "route");
    expect(Sentry.captureException).not.toHaveBeenCalled();

    // Toggled back on: resumes JS crash reporting without re-initializing native SDK
    expect(syncSentryActivation(true, true)).toBe(true);
    expect(Sentry.init).toHaveBeenCalledTimes(1);
    expect(isAutomaticCrashReportingEnabled()).toBe(true);
    expect(initArgs.beforeSend(crashEvent)).toBe(crashEvent);
  });

  test("refuses on-demand feedback initialization before legal consent is recorded", async () => {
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
    expect(Sentry.captureFeedback).not.toHaveBeenCalled();
  });

  test("initializes on demand for explicit user feedback with native and session telemetry disabled", async () => {
    expect(syncSentryActivation(true, false)).toBe(false);
    expect(Sentry.init).not.toHaveBeenCalled();

    await sendFeedbackToSentry({
      id: "fb_12345678",
      category: "bug",
      message: "Typo in lesson 3",
      route: "/lesson/lesson_03_slomo",
      context: null,
      breadcrumbs: [],
      screenshotBytes: null,
    });

    expect(Sentry.init).toHaveBeenCalledTimes(1);
    const initArgs = (Sentry.init as jest.Mock).mock.calls[0][0];
    expect(initArgs.enableNative).toBe(false);
    expect(initArgs.enableNativeCrashHandling).toBe(false);
    expect(initArgs.enableAutoSessionTracking).toBe(false);
    expect(initArgs.tracesSampleRate).toBe(0);
    expect(initArgs.beforeSendTransaction()).toBeNull();
    expect(isAutomaticCrashReportingEnabled()).toBe(false);
    expect(Sentry.captureFeedback).toHaveBeenCalledTimes(1);
  });

  test("tags sentence_id and flattens studyContext without leaking placeholder word_id", async () => {
    syncSentryActivation(true, false);
    const scopeMock = {
      clearBreadcrumbs: jest.fn(),
      addEventProcessor: jest.fn(),
      setTag: jest.fn(),
      setContext: jest.fn(),
    };
    (Sentry.withScope as jest.Mock).mockImplementationOnce((cb) => cb(scopeMock));

    await sendFeedbackToSentry({
      id: "fb_dialogue_1",
      category: "bug",
      message: "Long audio",
      route: "/lesson/lesson_03_slomo",
      context: {
        appVersion: "1.0.0",
        contentVersion: "20",
        platform: "android",
        platformVersion: "37",
        screenWidth: 363,
        screenHeight: 792,
        studyContext: {
          lessonId: "lesson_03_slomo",
          sentenceId: "s_u03_34ee3f181d",
        },
      },
      breadcrumbs: [],
      screenshotBytes: null,
    });

    expect(scopeMock.setTag).toHaveBeenCalledWith("lesson_id", "lesson_03_slomo");
    expect(scopeMock.setTag).toHaveBeenCalledWith("sentence_id", "s_u03_34ee3f181d");
    expect(scopeMock.setTag).not.toHaveBeenCalledWith("word_id", expect.anything());
    expect(scopeMock.setContext).toHaveBeenCalledWith(
      "zayto_feedback",
      expect.objectContaining({
        lessonId: "lesson_03_slomo",
        sentenceId: "s_u03_34ee3f181d",
      })
    );
  });

  test("tags step_type and strips leaked placeholder word_id on replayed dialogue_listen payloads", async () => {
    syncSentryActivation(true, false);
    const scopeMock = {
      clearBreadcrumbs: jest.fn(),
      addEventProcessor: jest.fn(),
      setTag: jest.fn(),
      setContext: jest.fn(),
    };
    (Sentry.withScope as jest.Mock).mockImplementationOnce((cb) => cb(scopeMock));

    await sendFeedbackToSentry({
      id: "fb_dialogue_replay",
      category: "language",
      message: "Replayed report from outbox",
      route: "/lesson/lesson_03_slomo",
      context: {
        appVersion: "1.0.0",
        contentVersion: "22",
        platform: "android",
        platformVersion: "37",
        screenWidth: 363,
        screenHeight: 792,
        studyContext: {
          lessonId: "lesson_03_slomo",
          wordId: "w_u04_laan_122b53",
          sentenceId: "s_u03_34ee3f181d",
          stepType: "dialogue_listen",
        },
      },
      breadcrumbs: [],
      screenshotBytes: null,
    });

    expect(scopeMock.setTag).toHaveBeenCalledWith("step_type", "dialogue_listen");
    expect(scopeMock.setTag).toHaveBeenCalledWith("sentence_id", "s_u03_34ee3f181d");
    expect(scopeMock.setTag).not.toHaveBeenCalledWith("word_id", expect.anything());
    expect(scopeMock.setContext).toHaveBeenCalledWith(
      "zayto_feedback",
      expect.objectContaining({
        stepType: "dialogue_listen",
        sentenceId: "s_u03_34ee3f181d",
      })
    );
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
});
