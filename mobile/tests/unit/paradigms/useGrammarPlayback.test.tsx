import { act, renderHook } from "@testing-library/react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useGrammarPlayback } from "../../../src/features/paradigms/hooks/useGrammarPlayback";
import type { ParadigmGrammarStep } from "../../../src/features/paradigms/model/paradigmLessonBuilder";

const mockPlay = jest.fn();
const mockStopOwned = jest.fn();
jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    playPronunciation: (...args: unknown[]) => mockPlay(...args),
    stopOwned: (...args: unknown[]) => mockStopOwned(...args),
  },
}));

const makeStep = (stepKey: string, audio: readonly boolean[]) =>
  ({
    kind: "grammar",
    stepKey,
    beats: audio.map((hasAudio, i) => ({
      form: {
        paradigmId: "par",
        person: `p${i}`,
        wordId: null,
        audioUrl: hasAudio ? `${i}.mp3` : null,
        audioAltUrl: null,
      },
    })),
  }) as unknown as ParadigmGrammarStep;

const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));
const settle = (call: number, reason: string) =>
  act(async () => mockPlay.mock.calls[call][4].onSettled(reason));

const start = (step: ParadigmGrammarStep, silentMode = false) =>
  renderHook((props: { step: ParadigmGrammarStep }) => useGrammarPlayback(props.step, silentMode), {
    initialProps: { step },
  });

describe("useGrammarPlayback", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.mocked(useReducedMotion).mockReturnValue(false);
  });
  afterEach(() => jest.useRealTimers());

  test("waits for the animation only when a form has no recording", async () => {
    const { result } = await start(makeStep("a", [false, false]));
    await wait(1600);
    expect(result.current.isReady).toBe(false);
    await wait(100);
    expect(result.current.isReady).toBe(true);
    expect(mockPlay).not.toHaveBeenCalled();
  });

  test("starts the audio when the word joins and waits until it ends", async () => {
    const { result } = await start(makeStep("a", [true]));
    await wait(1300);
    expect(mockPlay).not.toHaveBeenCalled();
    await wait(100);
    expect(mockPlay).toHaveBeenCalledTimes(1);
    await wait(2000);
    expect(result.current.isReady).toBe(false);
    await settle(0, "finished");
    expect(result.current.isReady).toBe(true);
  });

  test("never locks the lesson when the audio fails or does not end", async () => {
    const failing = await start(makeStep("a", [true]));
    await wait(1400);
    await settle(0, "error");
    expect(failing.result.current.isReady).toBe(true);

    const hanging = await start(makeStep("a", [true]));
    await wait(1400 + 5900);
    expect(hanging.result.current.isReady).toBe(false);
    await wait(100);
    expect(hanging.result.current.isReady).toBe(true);
  });

  test("plays a seen form again without locking, and refuses a form that is still to come", async () => {
    const { result } = await start(makeStep("a", [false, true, false]));
    await act(async () => result.current.select(2));
    expect(result.current.beatIndex).toBe(0);
    await wait(1700);
    await act(async () => result.current.next());
    expect(result.current.isReady).toBe(false);
    await wait(1400);
    await settle(0, "finished");

    await act(async () => result.current.select(1));
    expect(result.current.shownIndex).toBe(0);
    expect(result.current.isReady).toBe(true);
    await wait(600);
    expect(result.current.shownIndex).toBe(1);
    await wait(1400);
    expect(mockPlay).toHaveBeenCalledTimes(2);
    expect(result.current.isReady).toBe(true);
  });

  test("stays silent in silent mode", async () => {
    const { result } = await start(makeStep("a", [true]), true);
    await wait(1700);
    expect(result.current.isReady).toBe(true);
    expect(mockPlay).not.toHaveBeenCalled();
  });

  test("skips the animation wait with reduced motion", async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    const { result } = await start(makeStep("a", [false]));
    await wait(1);
    expect(result.current.isReady).toBe(true);
  });

  test("starts over for a new series and stops its own audio on leaving", async () => {
    const { result, rerender, unmount } = await start(makeStep("a", [false, false]));
    await wait(1700);
    await act(async () => result.current.next());
    await rerender({ step: makeStep("b", [true]) });
    expect(result.current.beatIndex).toBe(0);
    expect(result.current.isReady).toBe(false);
    await wait(1400);
    await unmount();
    expect(mockStopOwned).toHaveBeenLastCalledWith(mockPlay.mock.calls[0][4].ownerToken);
  });
});
