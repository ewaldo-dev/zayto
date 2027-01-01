import { act, renderHook } from "@testing-library/react-native";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
} from "../../../src/core/utils/hapticsUtils";
import { suraytAudio } from "../../../src/engine/audio";
import { playCue } from "../../../src/engine/feedbackSounds";
import { useAnswerFeedback } from "../../../src/hooks/useAnswerFeedback";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("../../../src/engine/feedbackSounds", () => ({ playCue: jest.fn() }));
jest.mock("../../../src/engine/audio", () => ({ suraytAudio: { stop: jest.fn() } }));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

const playedCues = () => jest.mocked(playCue).mock.calls.map(([cue]) => cue);

describe("useAnswerFeedback", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({ soundEffects: true, reviewSilentMode: false });
  });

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

  test("a silent check climbs along but is no right answer, a retry is", async () => {
    const { result } = await renderHook(() => useAnswerFeedback());
    await act(async () => {
      result.current.checked(true);
      result.current.checked(true);
      result.current.checked(true);
      result.current.answered(false);
    });
    expect(playedCues()).toEqual(["correct-1", "correct-1", "correct-2", "wrong"]);
    expect(triggerNotificationHaptic).toHaveBeenCalledTimes(3);
    expect(result.current.hasRightAnswer).toBe(false);
    await act(async () => result.current.answered(true));
    expect(result.current.hasRightAnswer).toBe(true);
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

  test("finished steps climb their own phrase, without a haptic", async () => {
    const { result } = await renderHook(() => useAnswerFeedback());
    await act(async () => {
      for (let i = 0; i < 5; i += 1) result.current.completed();
    });
    expect(playedCues().map((cue) => cue.slice(-1))).toEqual(["1", "2", "3", "4", "1"]);
    expect(triggerNotificationHaptic).not.toHaveBeenCalled();
    expect(triggerImpactHaptic).not.toHaveBeenCalled();
  });

  test("a finished step leaves the correct run alone, and a wrong answer the phrase", async () => {
    const { result } = await renderHook(() => useAnswerFeedback());
    await act(async () => {
      result.current.answered(true);
      result.current.answered(true);
      result.current.completed();
      result.current.answered(true);
      result.current.answered(false);
      result.current.completed();
      result.current.reset();
      result.current.completed();
      result.current.answered(true);
    });
    expect(playedCues()).toEqual([
      "correct-1",
      "correct-1",
      "completion-1",
      "correct-2",
      "wrong",
      "completion-2",
      "completion-1",
      "correct-1",
    ]);
  });

  test("an answer without a sound still counts and leaves speech alone", async () => {
    const { result } = await renderHook(() => useAnswerFeedback());
    await act(async () => {
      for (let i = 0; i < 3; i += 1) result.current.answered(true);
      result.current.answered(false, { haptic: false, sound: false });
    });
    expect(playedCues()).toHaveLength(3);
    expect(suraytAudio.stop).toHaveBeenCalledTimes(3);
    await act(async () => result.current.answered(true));
    expect(playedCues().at(-1)).toBe("correct-1");
  });

  test("speech stops right before a cue", async () => {
    const { result } = await renderHook(() => useAnswerFeedback());
    await act(async () => {
      result.current.answered(true);
      result.current.completed();
    });
    const stops = jest.mocked(suraytAudio.stop).mock.invocationCallOrder;
    const cues = jest.mocked(playCue).mock.invocationCallOrder;
    expect(stops).toHaveLength(2);
    expect(stops[0]).toBeLessThan(cues[0]);
    expect(cues[0]).toBeLessThan(stops[1]);
    expect(stops[1]).toBeLessThan(cues[1]);
  });

  test.each([{ soundEffects: false }, { reviewSilentMode: true }])(
    "speech plays on when no cue can sound: %j",
    async (settings) => {
      useAppStore.setState(settings);
      const { result } = await renderHook(() => useAnswerFeedback());
      await act(async () => {
        result.current.answered(true);
        result.current.completed();
      });
      expect(suraytAudio.stop).not.toHaveBeenCalled();
    }
  );
});
