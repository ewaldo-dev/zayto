import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
} from "../../../src/core/utils/hapticsUtils";
import { suraytAudio } from "../../../src/engine/audio";
import { playCue } from "../../../src/engine/feedbackSounds";
import { LEVEL_TIERS } from "../../../src/engine/levels";
import { signalSessionEnd } from "../../../src/engine/sessionFeedback";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("../../../src/engine/audio", () => ({ suraytAudio: { stop: jest.fn() } }));
jest.mock("../../../src/engine/feedbackSounds", () => ({ playCue: jest.fn() }));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

describe("signalSessionEnd", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({ pendingLevelUp: null });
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
