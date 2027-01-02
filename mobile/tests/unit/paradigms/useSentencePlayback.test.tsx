import { act, renderHook } from "@testing-library/react-native";
import { useSentencePlayback } from "../../../src/features/paradigms/hooks/useSentencePlayback";
import type { ParadigmSentenceStep } from "../../../src/features/paradigms/model/paradigmLessonBuilder";

const mockPlay = jest.fn();
const mockStopOwned = jest.fn();
jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    playPronunciation: (...args: unknown[]) => mockPlay(...args),
    stopOwned: (...args: unknown[]) => mockStopOwned(...args),
  },
}));

const makeStep = (stepKey: string) =>
  ({
    kind: "sentence",
    stepKey,
    sentence: { id: `s_${stepKey}`, audioUrl: "s.mp3", audioAltUrl: null },
  }) as unknown as ParadigmSentenceStep;
const start = (step: ParadigmSentenceStep | null) =>
  renderHook((props: { step: ParadigmSentenceStep | null }) => useSentencePlayback(props.step), {
    initialProps: { step },
  });
const settle = (call: number, reason: string) =>
  act(async () => mockPlay.mock.calls[call][4].onSettled(reason));

describe("useSentencePlayback", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });
  afterEach(() => jest.useRealTimers());

  test.each(["finished", "error"])("opens the button once the audio reports %s", async (reason) => {
    const { result } = await start(makeStep("a"));
    expect(mockPlay).toHaveBeenCalledTimes(1);
    expect(result.current).toBe(false);
    await settle(0, reason);
    expect(result.current).toBe(true);
  });

  test("opens after 12 seconds when the audio never ends", async () => {
    const { result } = await start(makeStep("a"));
    await act(async () => jest.advanceTimersByTime(11_900));
    expect(result.current).toBe(false);
    await act(async () => jest.advanceTimersByTime(100));
    expect(result.current).toBe(true);
  });

  test("waits again for the next sentence and stops its own audio", async () => {
    const { result, rerender } = await start(makeStep("a"));
    await settle(0, "finished");
    await rerender({ step: makeStep("b") });
    expect(mockStopOwned).toHaveBeenCalledWith(mockPlay.mock.calls[0][4].ownerToken);
    expect(result.current).toBe(false);
    await rerender({ step: null });
    expect(mockPlay).toHaveBeenCalledTimes(2);
  });
});
