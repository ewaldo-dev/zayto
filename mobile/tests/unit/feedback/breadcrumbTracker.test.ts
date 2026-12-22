import {
  clearActiveStudyContext,
  getActiveStudyContext,
  getBreadcrumbsSnapshot,
  MAX_BREADCRUMBS,
  normalizeStudyFeedbackContext,
  recordActionBreadcrumb,
  recordNavigationBreadcrumb,
  registerBreadcrumbSink,
  resetBreadcrumbTracker,
  setActiveStudyContext,
} from "../../../src/features/feedback/model/breadcrumbTracker";
import {
  formatFeedbackScreenName,
  isExamRoute,
} from "../../../src/features/feedback/model/feedbackTypes";
import {
  evaluateShakeSample,
  getShakeThresholdForScreen,
  SHAKE_COOLDOWN_MS,
  SHAKE_NET_G_THRESHOLD,
  SHAKE_NET_G_THRESHOLD_TABLET,
  ShakeDetectorState,
} from "../../../src/features/feedback/hooks/useShakeFeedbackTrigger";

describe("breadcrumbTracker", () => {
  beforeEach(() => {
    resetBreadcrumbTracker();
    registerBreadcrumbSink(null);
  });

  it("caps stored breadcrumbs at MAX_BREADCRUMBS in FIFO order", () => {
    for (let i = 0; i < MAX_BREADCRUMBS + 10; i += 1) {
      recordActionBreadcrumb(`tap_${i}`, undefined, "action", 1000 + i);
    }

    const snap = getBreadcrumbsSnapshot();
    expect(snap).toHaveLength(MAX_BREADCRUMBS);
    expect(snap[0].action).toBe("tap_10");
    expect(snap[snap.length - 1].action).toBe(`tap_${MAX_BREADCRUMBS + 9}`);
  });

  it("deduplicates consecutive identical navigation routes and sanitizes fields", () => {
    recordNavigationBreadcrumb("/lesson/lesson_03_slomo", 1000);
    recordNavigationBreadcrumb("/lesson/lesson_03_slomo", 1200);
    recordActionBreadcrumb("play_audio\nwith\tbreaks", "  word_123  ", "action", 1500);

    const snap = getBreadcrumbsSnapshot();
    expect(snap).toHaveLength(2);
    expect(snap[0].screen).toBe("/lesson/lesson_03_slomo");
    expect(snap[1].action).toBe("play_audio with breaks");
    expect(snap[1].detail).toBe("word_123");
  });

  it("forwards entries to registered sink and tracks study context", () => {
    const sink = jest.fn();
    registerBreadcrumbSink(sink);
    setActiveStudyContext({ lessonId: "lesson_03_slomo", wordId: "word_42" });

    recordNavigationBreadcrumb("/lesson/lesson_03_slomo", 2000);
    expect(sink).toHaveBeenCalledTimes(1);
    expect(getActiveStudyContext()).toEqual({
      lessonId: "lesson_03_slomo",
      wordId: "word_42",
    });

    clearActiveStudyContext();
    expect(getActiveStudyContext()).toEqual({});
  });

  it("strips placeholder wordId on dialogue_listen steps and sanitizes stepType", () => {
    setActiveStudyContext({
      lessonId: "lesson_03_slomo",
      wordId: "w_u04_laan_122b53",
      sentenceId: "s_u03_34ee3f181d",
      stepType: "  dialogue_listen\n",
    });

    expect(getActiveStudyContext()).toEqual({
      lessonId: "lesson_03_slomo",
      sentenceId: "s_u03_34ee3f181d",
      stepType: "dialogue_listen",
    });

    expect(
      normalizeStudyFeedbackContext({
        wordId: "w_u03_cwodo_e3acde",
        stepType: "word_write",
      })
    ).toEqual({
      wordId: "w_u03_cwodo_e3acde",
      stepType: "word_write",
    });
  });
});

describe("isExamRoute", () => {
  it("detects proctored exam routes accurately", () => {
    expect(isExamRoute("/exam/lesson_03_slomo")).toBe(true);
    expect(isExamRoute("/alphabet/exam")).toBe(true);
    expect(isExamRoute("/lesson/lesson_03_slomo")).toBe(false);
    expect(isExamRoute("/(tabs)/stats")).toBe(false);
    expect(isExamRoute(null)).toBe(false);
  });
});

describe("formatFeedbackScreenName", () => {
  it("maps raw Expo Router routes to friendly Dutch screen names", () => {
    expect(formatFeedbackScreenName("/")).toBe("Start");
    expect(formatFeedbackScreenName("/(tabs)/learn")).toBe("Leerpad");
    expect(formatFeedbackScreenName("/(tabs)/review")).toBe("Oefenen");
    expect(formatFeedbackScreenName("/(tabs)/dictionary")).toBe("Naslag");
    expect(formatFeedbackScreenName("/(tabs)/stats")).toBe("Voortgang");
    expect(formatFeedbackScreenName("/lesson/lesson_03_slomo")).toBe("Les 3");
    expect(formatFeedbackScreenName("/alphabet/write")).toBe("Letters schrijven");
    expect(formatFeedbackScreenName("/reading/text_1?from=home")).toBe("Leestekst");
    expect(formatFeedbackScreenName("/unknown/custom")).toBe("Zayto");
    expect(formatFeedbackScreenName(null)).toBe("Zayto");
  });
});

describe("evaluateShakeSample", () => {
  it("requires two strong net peaks within the window and respects cooldown", () => {
    const state: ShakeDetectorState = { peakTimestamps: [], lastTriggeredAt: 0 };

    // Normal gravity (~1G) is net 0G and never triggers
    expect(evaluateShakeSample({ x: 0, y: 0, z: 1.0 }, 1000, state)).toBe(false);

    // First strong peak (2.4G magnitude = 1.4G net) does not trigger alone
    expect(evaluateShakeSample({ x: 2.4, y: 0, z: 0 }, 1100, state)).toBe(false);

    // Second strong peak within the window triggers
    expect(evaluateShakeSample({ x: -2.5, y: 0, z: 0 }, 1350, state)).toBe(true);

    // Immediate peaks during cooldown are ignored
    expect(evaluateShakeSample({ x: 3.0, y: 0, z: 0 }, 1500, state)).toBe(false);
    expect(evaluateShakeSample({ x: 3.0, y: 0, z: 0 }, 1700, state)).toBe(false);

    // After cooldown passes, two peaks trigger again
    const afterCooldown = 1350 + SHAKE_COOLDOWN_MS + 100;
    expect(evaluateShakeSample({ x: 2.4, y: 0, z: 0 }, afterCooldown, state)).toBe(false);
    expect(evaluateShakeSample({ x: -2.4, y: 0, z: 0 }, afterCooldown + 200, state)).toBe(true);
  });

  it("ignores consecutive 100ms samples from a single bump below the minimum peak gap", () => {
    const state: ShakeDetectorState = { peakTimestamps: [], lastTriggeredAt: 0 };

    expect(evaluateShakeSample({ x: 2.6, y: 0, z: 0 }, 1000, state)).toBe(false);
    // 100ms later is part of the same bump, not a second shake reversal
    expect(evaluateShakeSample({ x: 2.5, y: 0, z: 0 }, 1100, state)).toBe(false);
    // A real second peak >= 180ms after the first peak still triggers
    expect(evaluateShakeSample({ x: -2.6, y: 0, z: 0 }, 1220, state)).toBe(true);
  });

  it("selects tablet threshold from physical shortest side (>= 600dp)", () => {
    expect(getShakeThresholdForScreen(390, 844)).toBe(SHAKE_NET_G_THRESHOLD);
    expect(getShakeThresholdForScreen(844, 390)).toBe(SHAKE_NET_G_THRESHOLD);
    expect(getShakeThresholdForScreen(1280, 800)).toBe(SHAKE_NET_G_THRESHOLD_TABLET);
    expect(getShakeThresholdForScreen(800, 1280)).toBe(SHAKE_NET_G_THRESHOLD_TABLET);
  });

  it("never triggers on resting gravity or laying the device down", () => {
    const phoneState: ShakeDetectorState = { peakTimestamps: [], lastTriggeredAt: 0 };
    const tabletState: ShakeDetectorState = { peakTimestamps: [], lastTriggeredAt: 0 };

    // Resting device
    expect(evaluateShakeSample({ x: 0, y: 0, z: 1.0 }, 1000, phoneState)).toBe(false);
    expect(
      evaluateShakeSample({ x: 0, y: 0, z: 1.0 }, 1000, tabletState, SHAKE_NET_G_THRESHOLD_TABLET)
    ).toBe(false);

    // Laying the device down produces a single ~1.65G reading (0.65G net) without a second peak
    expect(evaluateShakeSample({ x: 1.65, y: 0, z: 0 }, 1200, phoneState)).toBe(false);
    expect(
      evaluateShakeSample({ x: 1.65, y: 0, z: 0 }, 1200, tabletState, SHAKE_NET_G_THRESHOLD_TABLET)
    ).toBe(false);
    expect(evaluateShakeSample({ x: 1.65, y: 0, z: 0 }, 1500, phoneState)).toBe(false);
    expect(
      evaluateShakeSample({ x: 1.65, y: 0, z: 0 }, 1500, tabletState, SHAKE_NET_G_THRESHOLD_TABLET)
    ).toBe(false);

    expect(phoneState.peakTimestamps).toEqual([]);
    expect(tabletState.peakTimestamps).toEqual([]);
  });

  it("triggers on moderate tablet shakes (net >= 0.8G) while phones require more", () => {
    const tabletState: ShakeDetectorState = { peakTimestamps: [], lastTriggeredAt: 0 };
    const phoneState: ShakeDetectorState = { peakTimestamps: [], lastTriggeredAt: 0 };

    // Gentle tilt stays below the tablet net threshold (magnitude ~1.4G, net 0.4G)
    expect(
      evaluateShakeSample(
        { x: 1.0, y: 0.9, z: 0.4 },
        1200,
        tabletState,
        SHAKE_NET_G_THRESHOLD_TABLET
      )
    ).toBe(false);

    // 1.9G peaks (0.9G net) stay below the phone threshold
    expect(
      evaluateShakeSample({ x: 1.9, y: 0, z: 0 }, 2000, phoneState, SHAKE_NET_G_THRESHOLD)
    ).toBe(false);
    expect(
      evaluateShakeSample({ x: -1.9, y: 0, z: 0 }, 2300, phoneState, SHAKE_NET_G_THRESHOLD)
    ).toBe(false);

    // Rapid 50ms samples from a single bump (< 180ms gap) only register one tablet peak
    expect(
      evaluateShakeSample({ x: 1.9, y: 0, z: 0 }, 2000, tabletState, SHAKE_NET_G_THRESHOLD_TABLET)
    ).toBe(false);
    expect(
      evaluateShakeSample({ x: 1.92, y: 0, z: 0 }, 2050, tabletState, SHAKE_NET_G_THRESHOLD_TABLET)
    ).toBe(false);

    // Slower second reversal at +850ms (within the 900ms window) triggers on tablet
    expect(
      evaluateShakeSample({ x: -1.9, y: 0, z: 0 }, 2850, tabletState, SHAKE_NET_G_THRESHOLD_TABLET)
    ).toBe(true);
  });
});
