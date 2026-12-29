import { act, renderHook } from "@testing-library/react-native";
import { Platform } from "react-native";
import type { PlayPronunciationOptions } from "../../../src/engine/audio";
import { useShadowRecorder } from "../../../src/features/quiz/hooks/useShadowRecorder";
import {
  BASE_PROMPT,
  createDeferred,
  resetShadowRecorderMocks,
  settleMockNative,
  shadowRecorderMocks,
} from "./useShadowRecorderTestHarness";

jest.mock("expo-audio", () => {
  const { shadowRecorderMocks: mocks } = require("./useShadowRecorderTestHarness");
  return {
    RecordingPresets: { HIGH_QUALITY: {} },
    useAudioRecorder: () => mocks.recorder,
    getRecordingPermissionsAsync: () => mocks.getRecordingPermissionsAsync(),
    requestRecordingPermissionsAsync: () => mocks.requestRecordingPermissionsAsync(),
    setAudioModeAsync: (mode: unknown) => mocks.setAudioModeAsync(mode),
    createAudioPlayer: (uri: string) => mocks.createAudioPlayer(uri),
  };
});

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

jest.mock("../../../src/core/utils/tempRecordingCleanup", () => {
  const { shadowRecorderMocks: mocks } = require("./useShadowRecorderTestHarness");
  return {
    deleteTempRecordingFile: (uri: string | null | undefined) => mocks.deleteTempRecordingFile(uri),
    purgeOrphanedTempRecordings: jest.fn(),
  };
});

jest.mock("../../../src/engine/audio", () => {
  const { shadowRecorderMocks: mocks } = require("./useShadowRecorderTestHarness");
  return {
    suraytAudio: {
      playPronunciation: (
        id: string,
        url: string | null,
        rate?: number,
        altUrl?: string | null,
        onFinishedOrOptions?: (() => void) | PlayPronunciationOptions
      ) => mocks.playPronunciation(id, url, rate, altUrl, onFinishedOrOptions),
      stopOwned: (token: symbol) => mocks.stopOwned(token),
    },
  };
});

describe("useShadowRecorder (playback)", () => {
  const originalPlatformOs = Platform.OS;

  beforeEach(() => {
    resetShadowRecorderMocks();
  });

  afterEach(() => {
    (Platform as { OS: string }).OS = originalPlatformOs;
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test("disposes native AudioPlayer on replay, reset, and unmount", async () => {
    jest.useFakeTimers();
    const { result, unmount } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      await result.current.playABComparison("file:///tmp/u1.m4a", 900);
    });

    await act(async () => {
      settleMockNative("finished");
    });

    expect(shadowRecorderMocks.createAudioPlayer).toHaveBeenCalledWith("file:///tmp/u1.m4a");
    expect(shadowRecorderMocks.player.play).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.playABComparison("file:///tmp/u2.m4a", 900);
    });
    expect(shadowRecorderMocks.player.pause).toHaveBeenCalledTimes(1);
    expect(shadowRecorderMocks.player.remove).toHaveBeenCalledTimes(1);

    await act(async () => {
      settleMockNative("finished");
    });
    expect(shadowRecorderMocks.createAudioPlayer).toHaveBeenCalledWith("file:///tmp/u2.m4a");

    await act(async () => {
      result.current.resetRecording();
    });
    expect(shadowRecorderMocks.player.remove).toHaveBeenCalledTimes(2);

    await unmount();
  });

  test("cancels stale post-await playback when unmounted while native audio is pending", async () => {
    jest.useFakeTimers();
    const playDeferred = createDeferred<boolean>();
    shadowRecorderMocks.playPronunciation.mockReturnValue(playDeferred.promise);

    const { result, unmount } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    let abPromise: Promise<void>;
    await act(async () => {
      abPromise = result.current.playABComparison("file:///tmp/u3.m4a", 900);
    });

    await unmount();

    await act(async () => {
      playDeferred.resolve(true);
      await abPromise!;
    });

    await act(async () => {
      jest.advanceTimersByTime(20_000);
    });

    expect(shadowRecorderMocks.createAudioPlayer).not.toHaveBeenCalled();
  });

  test("playUserRecording plays only user audio and unlocks hasHeardOwnVoice when clip finishes", async () => {
    jest.useFakeTimers();
    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    expect(result.current.hasHeardOwnVoice).toBe(false);
    await act(async () => {
      result.current.playUserRecording("file:///tmp/only-user.m4a", 700);
    });

    expect(shadowRecorderMocks.playPronunciation).not.toHaveBeenCalled();
    expect(shadowRecorderMocks.createAudioPlayer).toHaveBeenCalledWith("file:///tmp/only-user.m4a");
    expect(shadowRecorderMocks.player.play).toHaveBeenCalledTimes(1);
    expect(result.current.playbackPhase).toBe("user");
    expect(result.current.hasHeardOwnVoice).toBe(false);

    await act(async () => {
      shadowRecorderMocks.latestStatusListener?.({ didJustFinish: true });
    });

    expect(shadowRecorderMocks.player.remove).toHaveBeenCalledTimes(1);
    expect(result.current.playbackPhase).toBe("idle");
    expect(result.current.hasHeardOwnVoice).toBe(true);
  });

  test("hasHeardOwnVoice stays false if native is interrupted before user clip, unlocks after user clip, and unlocks on player error", async () => {
    jest.useFakeTimers();
    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      await result.current.playABComparison("file:///tmp/auto.m4a", 800);
    });
    expect(result.current.playbackPhase).toBe("native");
    expect(result.current.hasHeardOwnVoice).toBe(false);

    // Interrupt mid-native with manual Native replay: cancels pending user clip, keeps locked.
    await act(async () => {
      await result.current.playNativeNormal();
    });
    await act(async () => {
      settleMockNative("finished");
    });
    expect(shadowRecorderMocks.createAudioPlayer).not.toHaveBeenCalled();
    expect(result.current.playbackPhase).toBe("idle");
    expect(result.current.hasHeardOwnVoice).toBe(false);

    // Full A->B sequence finishes user clip -> unlocks hasHeardOwnVoice.
    await act(async () => {
      await result.current.playABComparison("file:///tmp/auto2.m4a", 800);
    });
    await act(async () => {
      settleMockNative("finished");
    });
    expect(result.current.playbackPhase).toBe("user");
    expect(result.current.hasHeardOwnVoice).toBe(false);

    await act(async () => {
      shadowRecorderMocks.latestStatusListener?.({ didJustFinish: true });
    });
    expect(result.current.playbackPhase).toBe("idle");
    expect(result.current.hasHeardOwnVoice).toBe(true);

    // Resetting clears hasHeardOwnVoice; audio player error unlocks immediately to prevent deadlock.
    await act(async () => {
      result.current.resetRecording();
    });
    expect(result.current.hasHeardOwnVoice).toBe(false);

    shadowRecorderMocks.createAudioPlayer.mockImplementationOnce(() => {
      throw new Error("Transient file missing");
    });
    await act(async () => {
      result.current.playUserRecording("file:///tmp/broken.m4a", 800);
    });
    expect(result.current.playbackPhase).toBe("idle");
    expect(result.current.hasHeardOwnVoice).toBe(true);
  });

  test("unlocks hasHeardOwnVoice once on duplicate didJustFinish and removes subscription", async () => {
    jest.useFakeTimers();
    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      result.current.playUserRecording("file:///tmp/finish-event.m4a", 1200);
    });

    expect(result.current.playbackPhase).toBe("user");
    expect(result.current.hasHeardOwnVoice).toBe(false);

    await act(async () => {
      shadowRecorderMocks.latestStatusListener?.({ didJustFinish: true });
      shadowRecorderMocks.latestStatusListener?.({ didJustFinish: true });
    });

    expect(shadowRecorderMocks.subRemove).toHaveBeenCalledTimes(1);
    expect(shadowRecorderMocks.player.remove).toHaveBeenCalledTimes(1);
    expect(result.current.playbackPhase).toBe("idle");
    expect(result.current.hasHeardOwnVoice).toBe(true);

    // Fallback watchdog firing later must not double-remove.
    await act(async () => {
      jest.advanceTimersByTime(10_000);
    });
    expect(shadowRecorderMocks.subRemove).toHaveBeenCalledTimes(1);
    expect(shadowRecorderMocks.player.remove).toHaveBeenCalledTimes(1);
  });

  test("tracks activeNativeRate for normal and slow native playback via onSettled", async () => {
    jest.useFakeTimers();
    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      await result.current.playNativeSlow();
    });
    expect(result.current.playbackPhase).toBe("native");
    expect(result.current.activeNativeRate).toBe(0.75);

    await act(async () => {
      settleMockNative("finished");
    });
    expect(result.current.playbackPhase).toBe("idle");
    expect(result.current.activeNativeRate).toBeNull();

    await act(async () => {
      await result.current.playNativeNormal();
    });
    expect(result.current.playbackPhase).toBe("native");
    expect(result.current.activeNativeRate).toBe(1.0);
  });

  test("15s native watchdog calls stopOwned and still falls through to user playback", async () => {
    jest.useFakeTimers();
    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      await result.current.playABComparison("file:///tmp/watchdog.m4a", 900);
    });
    expect(result.current.playbackPhase).toBe("native");
    expect(shadowRecorderMocks.stopOwned).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(15_000);
    });

    expect(shadowRecorderMocks.stopOwned).toHaveBeenCalledTimes(1);
    expect(shadowRecorderMocks.createAudioPlayer).toHaveBeenCalledWith("file:///tmp/watchdog.m4a");
    expect(result.current.playbackPhase).toBe("user");
    expect(result.current.activeNativeRate).toBeNull();
  });

  test("playABComparison falls through to user clip on error, false start, or rejection", async () => {
    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    // 1. Mid-playback error
    await act(async () => {
      await result.current.playABComparison("file:///tmp/u-err.m4a", 800);
    });
    await act(async () => {
      settleMockNative("error");
    });
    expect(result.current.playbackPhase).toBe("user");

    // 2. Resolves false
    shadowRecorderMocks.playPronunciation.mockResolvedValueOnce(false);
    await act(async () => {
      await result.current.playABComparison("file:///tmp/u-false.m4a", 800);
    });
    expect(result.current.playbackPhase).toBe("user");

    // 3. Rejects
    shadowRecorderMocks.playPronunciation.mockRejectedValueOnce(new Error("native reject"));
    await act(async () => {
      await result.current.playABComparison("file:///tmp/u-reject.m4a", 800);
    });
    expect(result.current.playbackPhase).toBe("user");
  });

  test("stopped and preempted reset native phase to idle without starting user clip", async () => {
    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      await result.current.playABComparison("file:///tmp/u-stop.m4a", 800);
    });
    await act(async () => {
      settleMockNative("stopped");
    });
    expect(result.current.playbackPhase).toBe("idle");
    expect(shadowRecorderMocks.createAudioPlayer).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.playABComparison("file:///tmp/u-preempt.m4a", 800);
    });
    await act(async () => {
      settleMockNative("preempted");
    });
    expect(result.current.playbackPhase).toBe("idle");
    expect(shadowRecorderMocks.createAudioPlayer).not.toHaveBeenCalled();
  });

  test("autoPlayNative shows the normal speed as active until the clip ends", async () => {
    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: true })
    );
    expect(result.current.playbackPhase).toBe("native");
    expect(result.current.activeNativeRate).toBe(1);

    await act(async () => settleMockNative("finished"));
    expect(result.current.playbackPhase).toBe("idle");
    expect(result.current.activeNativeRate).toBeNull();
  });

  test.each([
    ["refused", () => Promise.resolve(false)],
    ["failing", () => Promise.reject(new Error("no audio"))],
  ])("autoPlayNative returns to idle after a %s start", async (_name, start) => {
    shadowRecorderMocks.playPronunciation.mockImplementationOnce(start);
    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: true })
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.playbackPhase).toBe("idle");
  });

  test("autoPlayNative stops owned playback on handlePressIn and clears ownership on failure", async () => {
    const { result, unmount } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: true })
    );
    expect(shadowRecorderMocks.playPronunciation).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.handlePressIn();
    });
    expect(shadowRecorderMocks.stopOwned).toHaveBeenCalledTimes(1);
    expect(result.current.playbackPhase).toBe("idle");
    await unmount();

    // When autoplay resolves false, unmount must not call stopOwned.
    shadowRecorderMocks.stopOwned.mockClear();
    shadowRecorderMocks.playPronunciation.mockResolvedValueOnce(false);
    const failedHook = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: true })
    );
    await act(async () => {
      await Promise.resolve();
    });
    await failedHook.unmount();
    expect(shadowRecorderMocks.stopOwned).not.toHaveBeenCalled();
  });

  test.each([
    { name: "status.error", status: { error: "decode failed" } },
    { name: "playbackState failed", status: { playbackState: "failed" } },
    { name: "mediaServicesDidReset", status: { mediaServicesDidReset: true } },
  ])("settles user playback on $name", async ({ status }) => {
    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      result.current.playUserRecording("file:///tmp/u-status-err.m4a", 900);
    });
    await act(async () => {
      shadowRecorderMocks.latestStatusListener?.(status);
    });

    expect(result.current.playbackPhase).toBe("idle");
    expect(result.current.hasHeardOwnVoice).toBe(true);
    expect(shadowRecorderMocks.player.remove).toHaveBeenCalledTimes(1);
  });

  test("does not truncate user clips longer than 2600ms and settles on didJustFinish", async () => {
    jest.useFakeTimers();
    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      result.current.playUserRecording("file:///tmp/u-long.m4a", 4000);
    });
    await act(async () => {
      jest.advanceTimersByTime(4500);
    });
    expect(result.current.playbackPhase).toBe("user");
    expect(shadowRecorderMocks.player.remove).not.toHaveBeenCalled();

    await act(async () => {
      shadowRecorderMocks.latestStatusListener?.({ didJustFinish: true });
    });
    expect(result.current.playbackPhase).toBe("idle");
    expect(result.current.hasHeardOwnVoice).toBe(true);
  });

  test("synchronous player.play() error settles user playback without deadlock", async () => {
    shadowRecorderMocks.player.play.mockImplementationOnce(() => {
      throw new Error("play threw");
    });
    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      result.current.playUserRecording("file:///tmp/u-play-throw.m4a", 900);
    });
    expect(result.current.playbackPhase).toBe("idle");
    expect(result.current.hasHeardOwnVoice).toBe(true);
    expect(shadowRecorderMocks.player.remove).toHaveBeenCalledTimes(1);
  });

  test("interrupting native playback via resetRecording immediately resets phase and rate", async () => {
    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      await result.current.playNativeSlow();
    });
    expect(result.current.playbackPhase).toBe("native");
    expect(result.current.activeNativeRate).toBe(0.75);

    await act(async () => {
      result.current.resetRecording();
    });
    expect(result.current.playbackPhase).toBe("idle");
    expect(result.current.activeNativeRate).toBeNull();
    expect(shadowRecorderMocks.stopOwned).toHaveBeenCalledTimes(1);
  });
});
