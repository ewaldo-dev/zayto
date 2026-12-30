import { act, renderHook } from "@testing-library/react-native";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
} from "../../../src/core/utils/hapticsUtils";
import { playCue } from "../../../src/engine/feedbackSounds";
import { useAnswerFeedback } from "../../../src/hooks/useAnswerFeedback";

jest.mock("../../../src/engine/feedbackSounds", () => ({ playCue: jest.fn() }));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

const playedCues = () => jest.mocked(playCue).mock.calls.map(([cue]) => cue);

describe("useAnswerFeedback", () => {
  beforeEach(() => jest.clearAllMocks());

  test("climbs with correct answers and starts over after a wrong one or a reset", async () => {
    const { result } = await renderHook(() => useAnswerFeedback());
    await act(async () => {
      for (const isCorrect of [true, true, true, false, true]) result.current.answered(isCorrect);
      for (let i = 0; i < 4; i += 1) result.current.answered(true);
      result.current.reset();
      result.current.answered(true);
    });
    expect(playedCues()).toEqual([
      "correct-1",
      "correct-1",
      "correct-2",
      "wrong",
      "correct-1",
      "correct-1",
      "correct-2",
      "correct-2",
      "correct-3",
      "correct-1",
    ]);
  });

  test("gives one haptic per answer and never the error pattern", async () => {
    const { result } = await renderHook(() => useAnswerFeedback());
    await act(async () => {
      result.current.answered(true);
      result.current.answered(false);
    });
    expect(jest.mocked(triggerNotificationHaptic).mock.calls).toEqual([["success"]]);
    expect(jest.mocked(triggerImpactHaptic).mock.calls).toEqual([["light"]]);
  });

  test("only sounds when another control already gave the haptic", async () => {
    const { result } = await renderHook(() => useAnswerFeedback());
    await act(async () => {
      result.current.answered(true, { haptic: false });
      result.current.answered(false, { haptic: false });
    });
    expect(playedCues()).toEqual(["correct-1", "wrong"]);
    expect(triggerNotificationHaptic).not.toHaveBeenCalled();
    expect(triggerImpactHaptic).not.toHaveBeenCalled();
  });
});
