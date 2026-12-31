import { act, renderHook } from "@testing-library/react-native";
import { Platform } from "react-native";
import type { PlayPronunciationOptions } from "../../../src/engine/audio";
import { beginCue, isVoiceActive, stopCue } from "../../../src/engine/cueClock";
import { useShadowRecorder } from "../../../src/features/quiz/hooks/useShadowRecorder";
import {
  BASE_PROMPT,
  createDeferred,
  resetShadowRecorderMocks,
  settleMockNative,
  shadowRecorderMocks as mocks,
} from "./useShadowRecorderTestHarness";

jest.mock("expo-audio", () => {
  const { shadowRecorderMocks } = require("./useShadowRecorderTestHarness");
  return {
    RecordingPresets: { HIGH_QUALITY: {} },
    useAudioRecorder: () => shadowRecorderMocks.recorder,
    getRecordingPermissionsAsync: () => shadowRecorderMocks.getRecordingPermissionsAsync(),
    requestRecordingPermissionsAsync: () => shadowRecorderMocks.requestRecordingPermissionsAsync(),
    setAudioModeAsync: (mode: unknown) => shadowRecorderMocks.setAudioModeAsync(mode),
    createAudioPlayer: (uri: string) => shadowRecorderMocks.createAudioPlayer(uri),
  };
});
jest.mock("../../../src/core/utils/tempRecordingCleanup", () => ({
  deleteTempRecordingFile: jest.fn(),
}));
jest.mock("../../../src/engine/audio", () => {
  const { shadowRecorderMocks } = require("./useShadowRecorderTestHarness");
  return {
    suraytAudio: {
      playPronunciation: (...args: [string, null, number, null, PlayPronunciationOptions]) =>
        shadowRecorderMocks.playPronunciation(...args),
      stopOwned: (token: symbol) => shadowRecorderMocks.stopOwned(token),
    },
  };
});

const openRecorder = (autoPlayNative = false) =>
  renderHook(
    ({ prompt }: { prompt: typeof BASE_PROMPT }) => useShadowRecorder(prompt, { autoPlayNative }),
    { initialProps: { prompt: BASE_PROMPT } }
  );

describe("recording and feedback cues", () => {
  const originalOs = Platform.OS;

  beforeEach(() => resetShadowRecorderMocks());
  afterEach(() => {
    stopCue();
    (Platform as { OS: string }).OS = originalOs;
  });

  test("press-in stops a running cue before the microphone mode is set", async () => {
    const stop = jest.fn();
    const activeAtModeChange: boolean[] = [];
    mocks.setAudioModeAsync.mockImplementation(async () => {
      activeAtModeChange.push(isVoiceActive());
    });
    const { result } = await openRecorder();
    beginCue({ durationMs: 420, voiceWaitMs: 140, stop, setVolume: jest.fn() });
    await act(async () => result.current.handlePressIn());

    expect(stop).toHaveBeenCalledTimes(1);
    expect(stop.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.setAudioModeAsync.mock.invocationCallOrder[0]
    );
    expect(activeAtModeChange).toEqual([true]);
    expect(result.current.isRecording).toBe(true);
    expect(isVoiceActive()).toBe(true);
  });

  test("cues stay blocked until the playback mode is back", async () => {
    const restored = createDeferred<void>();
    const { result } = await openRecorder();
    await act(async () => result.current.handlePressIn());
    mocks.setAudioModeAsync.mockReturnValueOnce(restored.promise);
    let release!: Promise<void>;
    await act(async () => {
      release = result.current.handlePressOut();
    });
    expect(isVoiceActive()).toBe(true);
    await act(async () => {
      restored.resolve();
      await release;
    });
    expect(isVoiceActive()).toBe(false);
    expect(mocks.setAudioModeAsync).toHaveBeenLastCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
      interruptionMode: "duckOthers",
    });
  });

  test("a refused microphone never blocks cues", async () => {
    mocks.getRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false });
    const { result } = await openRecorder();
    await act(async () => result.current.handlePressIn());
    expect(isVoiceActive()).toBe(false);
  });

  test("a recorder that fails to start frees the cues", async () => {
    mocks.recorder.prepareToRecordAsync.mockRejectedValueOnce(new Error("mic busy"));
    const { result } = await openRecorder();
    await act(async () => result.current.handlePressIn());
    expect(isVoiceActive()).toBe(false);
  });

  test("releasing during the preparation frees the cues", async () => {
    const prepared = createDeferred<void>();
    mocks.recorder.prepareToRecordAsync.mockReturnValueOnce(prepared.promise);
    const { result } = await openRecorder();
    let press!: Promise<void>;
    await act(async () => {
      press = result.current.handlePressIn();
    });
    expect(isVoiceActive()).toBe(true);
    await act(async () => {
      await result.current.handlePressOut();
      prepared.resolve();
      await press;
    });
    expect(isVoiceActive()).toBe(false);
  });

  test.each(["unmount", "a new prompt"])("%s during a recording frees the cues", async (event) => {
    const { result, rerender, unmount } = await openRecorder();
    await act(async () => result.current.handlePressIn());
    await act(async () => {
      if (event === "unmount") await unmount();
      else await rerender({ prompt: { ...BASE_PROMPT, id: "next" } });
    });
    await act(async () => Promise.resolve());
    expect(isVoiceActive()).toBe(false);
  });

  test("leaving while the recorder hangs frees the cues after the longest wait", async () => {
    const { result, unmount } = await openRecorder();
    await act(async () => result.current.handlePressIn());
    mocks.recorder.stop.mockReturnValueOnce(new Promise(() => {}));
    await act(async () => void result.current.handlePressOut());
    jest.useFakeTimers();
    try {
      await unmount();
      await jest.advanceTimersByTimeAsync(1_400);
      expect(isVoiceActive()).toBe(true);
      await jest.advanceTimersByTimeAsync(100);
      expect(isVoiceActive()).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });

  test("the learner's own clip stops a cue and blocks new ones until it ends", async () => {
    const stop = jest.fn();
    const { result } = await openRecorder();
    beginCue({ durationMs: 420, voiceWaitMs: 140, stop, setVolume: jest.fn() });
    await act(async () => result.current.playUserRecording("file:///own.m4a", 900));
    expect(stop).toHaveBeenCalledTimes(1);
    expect(isVoiceActive()).toBe(true);
    await act(async () => mocks.latestStatusListener?.({ didJustFinish: true }));
    expect(isVoiceActive()).toBe(false);
  });

  test("leaving during the learner's own clip frees the cues", async () => {
    const { result, unmount } = await openRecorder();
    await act(async () => result.current.playUserRecording("file:///own.m4a", 900));
    await unmount();
    expect(isVoiceActive()).toBe(false);
  });

  test("audio that starts by itself gives no haptic, a tap on play does", async () => {
    const { result } = await openRecorder(true);
    const lastOptions = () => mocks.playPronunciation.mock.calls.at(-1)?.[4];
    expect(lastOptions()).toMatchObject({ haptic: false });
    await act(async () => result.current.playNativeNormal());
    expect(lastOptions()).toMatchObject({ haptic: true });
    await act(async () => {
      settleMockNative("finished");
      await result.current.playABComparison("file:///own.m4a", 900);
    });
    expect(lastOptions()).toMatchObject({ haptic: false });
  });
});
