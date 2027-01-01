import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
} from "../../../src/core/utils/hapticsUtils";
import { suraytAudio } from "../../../src/engine/audio";
import { playCue } from "../../../src/engine/feedbackSounds";
import { LEVEL_TIERS } from "../../../src/engine/levels";
import { endSession, signalSessionEnd } from "../../../src/engine/sessionFeedback";
import { openStreakMoment } from "../../../src/features/streak-moment/engine/streakMomentEngine";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("../../../src/features/streak-moment/engine/streakMomentEngine", () => ({
  openStreakMoment: jest.fn(),
  cancelLeavingSession: () =>
    jest
      .requireActual<typeof import("../../../src/store/useAppStore")>(
        "../../../src/store/useAppStore"
      )
      .useAppStore.getState()
      .setStreakMoment({ armed: false, earned: false }),
}));
jest.mock("../../../src/engine/audio", () => ({ suraytAudio: { stop: jest.fn() } }));
jest.mock("../../../src/engine/feedbackSounds", () => ({ playCue: jest.fn() }));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

describe("endSession", () => {
  const pendingLevelUp = { fromLevel: 1, toLevel: 2, tier: LEVEL_TIERS[0], totalXp: 100 };

  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({ pendingLevelUp: null, showLevelUpModal: false, sessionEndSeq: 0 });
  });
  afterEach(() => useAppStore.getState().dismissLevelUp());

  test.each([
    [true, ["success"], undefined],
    [false, undefined, ["light"]],
  ])(
    "earned: %s gives one sound, one haptic and no level-up of its own",
    (earned, success, light) => {
      endSession(earned);
      expect(jest.mocked(playCue).mock.calls).toEqual([[earned ? "complete" : "completion-1"]]);
      expect(jest.mocked(triggerNotificationHaptic).mock.calls[0]).toEqual(success);
      expect(jest.mocked(triggerImpactHaptic).mock.calls[0]).toEqual(light);
      expect(useAppStore.getState().showLevelUpModal).toBe(false);
    }
  );

  test.each([true, false])("earned: %s shows a waiting level-up after the signal", (earned) => {
    useAppStore.setState({ pendingLevelUp });
    let wasShownAtSignal: boolean | undefined;
    jest.mocked(suraytAudio.stop).mockImplementationOnce(() => {
      wasShownAtSignal = useAppStore.getState().showLevelUpModal;
    });
    endSession(earned);
    expect(wasShownAtSignal).toBe(false);
    expect(useAppStore.getState().showLevelUpModal).toBe(true);
    expect(playCue).not.toHaveBeenCalled();
  });
});

describe("the streak screen after a session", () => {
  const streakMoment = () => useAppStore.getState().streakMoment;

  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({
      pendingLevelUp: null,
      showLevelUpModal: false,
      streakMoment: { armed: false, earned: false },
    });
  });

  test.each([true, false])("practice asks for it, with earned: %s", (earned) => {
    endSession(earned);
    expect(streakMoment()).toEqual({ armed: true, earned });
    expect(openStreakMoment).toHaveBeenCalledTimes(1);
  });

  test.each<[string, () => void]>([
    ["a passed exam", () => endSession(true, "exam")],
    ["a failed exam", () => signalSessionEnd(false)],
  ])("%s does not, and drops one that still waited", (_name, finish) => {
    useAppStore.setState({ streakMoment: { armed: true, earned: true } });
    finish();
    expect(streakMoment().armed).toBe(false);
    expect(openStreakMoment).not.toHaveBeenCalled();
  });
});

describe("signalSessionEnd", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({ pendingLevelUp: null, sessionEndSeq: 0, xpGainEvent: null });
  });

  test("a success counts the session and clears the XP toast, also before a level-up", () => {
    const xpGainEvent = { id: 1, pulseSeq: 1, amount: 15 };
    useAppStore.setState({ xpGainEvent });
    signalSessionEnd(true);
    expect(useAppStore.getState()).toMatchObject({ sessionEndSeq: 1, xpGainEvent: null });

    const pendingLevelUp = { fromLevel: 1, toLevel: 2, tier: LEVEL_TIERS[0], totalXp: 100 };
    useAppStore.setState({ xpGainEvent, pendingLevelUp });
    signalSessionEnd(true);
    expect(useAppStore.getState()).toMatchObject({ sessionEndSeq: 2, xpGainEvent: null });
  });

  test("a failure counts nothing", () => {
    signalSessionEnd(false);
    expect(useAppStore.getState().sessionEndSeq).toBe(0);
  });

  test("a success stops spoken audio first and then sounds complete", () => {
    signalSessionEnd(true);
    expect(jest.mocked(suraytAudio.stop).mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(playCue).mock.invocationCallOrder[0]
    );
    expect(jest.mocked(playCue).mock.calls).toEqual([["complete"]]);
    expect(jest.mocked(triggerNotificationHaptic).mock.calls).toEqual([["success"]]);
  });

  test("a failure stays quiet with one light tap", () => {
    signalSessionEnd(false);
    expect(suraytAudio.stop).toHaveBeenCalledTimes(1);
    expect(playCue).not.toHaveBeenCalled();
    expect(triggerNotificationHaptic).not.toHaveBeenCalled();
    expect(jest.mocked(triggerImpactHaptic).mock.calls).toEqual([["light"]]);
  });

  test("a pending level-up leaves the celebration to its own screen", () => {
    const pendingLevelUp = { fromLevel: 1, toLevel: 2, tier: LEVEL_TIERS[0], totalXp: 100 };
    useAppStore.setState({ pendingLevelUp });
    signalSessionEnd(true);
    expect(suraytAudio.stop).toHaveBeenCalledTimes(1);
    expect(playCue).not.toHaveBeenCalled();
    expect(triggerNotificationHaptic).not.toHaveBeenCalled();
  });
});
