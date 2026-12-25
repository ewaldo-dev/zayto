import { act, renderHook } from "@testing-library/react-native";
import { Linking, Platform } from "react-native";
import { useShadowRecorder } from "../../../src/features/quiz/hooks/useShadowRecorder";
import { ShadowPrompt } from "../../../src/features/quiz/model/shadowPrompt";

const mockRecorder = {
  prepareToRecordAsync: jest.fn(),
  record: jest.fn(),
  stop: jest.fn(),
  uri: "file:///tmp/user-clip.m4a",
};

const mockPlayer = {
  play: jest.fn(),
  pause: jest.fn(),
  release: jest.fn(),
};

const mockGetRecordingPermissionsAsync = jest.fn<
  Promise<{ granted: boolean; canAskAgain: boolean }>,
  []
>();
const mockRequestRecordingPermissionsAsync = jest.fn<
  Promise<{ granted: boolean; canAskAgain: boolean }>,
  []
>();
const mockSetAudioModeAsync = jest.fn<Promise<void>, [unknown]>();
const mockCreateAudioPlayer = jest.fn<typeof mockPlayer, [string]>(() => mockPlayer);
const mockPlayPronunciation = jest.fn<
  Promise<void>,
  [string, string | null, number?, (string | null)?]
>();

jest.mock("expo-audio", () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  useAudioRecorder: () => mockRecorder,
  getRecordingPermissionsAsync: () => mockGetRecordingPermissionsAsync(),
  requestRecordingPermissionsAsync: () => mockRequestRecordingPermissionsAsync(),
  setAudioModeAsync: (mode: unknown) => mockSetAudioModeAsync(mode),
  createAudioPlayer: (uri: string) => mockCreateAudioPlayer(uri),
}));

jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(),
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Medium: "medium" },
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    playPronunciation: (id: string, url: string | null, rate?: number, altUrl?: string | null) =>
      mockPlayPronunciation(id, url, rate, altUrl),
  },
}));

const BASE_PROMPT: ShadowPrompt = {
  id: "speak_letter_1",
  audioUrl: "https://textbook.surayt.com/audio/olaf.mp3",
  minRecordMs: 160,
  nativePlaybackMs: 500,
};

function createDeferred<T = void>() {
  let resolve!: (val: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("useShadowRecorder", () => {
  const originalPlatformOs = Platform.OS;

  beforeEach(() => {
    (Platform as { OS: string }).OS = "android";
    jest.clearAllMocks();
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
    mockRequestRecordingPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
    mockSetAudioModeAsync.mockResolvedValue(undefined);
    mockRecorder.prepareToRecordAsync.mockResolvedValue(undefined);
    mockRecorder.stop.mockResolvedValue(undefined);
    mockPlayPronunciation.mockResolvedValue(undefined);
  });

  afterEach(() => {
    (Platform as { OS: string }).OS = originalPlatformOs;
    jest.useRealTimers();
  });

  test("aborts without recording if released while prepareToRecordAsync is pending", async () => {
    const prepareDeferred = createDeferred<void>();
    mockRecorder.prepareToRecordAsync.mockReturnValue(prepareDeferred.promise);

    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    let pressInPromise: Promise<void>;
    await act(async () => {
      pressInPromise = result.current.handlePressIn();
      await Promise.resolve();
    });

    await act(async () => {
      await result.current.handlePressOut();
    });

    await act(async () => {
      prepareDeferred.resolve();
      await pressInPromise!;
    });

    expect(mockRecorder.record).not.toHaveBeenCalled();
    expect(result.current.isRecording).toBe(false);
  });

  test("requests permission without auto-starting recording when permission was unknown", async () => {
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });

    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      await result.current.handlePressIn();
    });

    expect(mockRequestRecordingPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(mockRecorder.prepareToRecordAsync).not.toHaveBeenCalled();
    expect(mockRecorder.record).not.toHaveBeenCalled();
    expect(result.current.permissionState).toBe("granted");
    expect(result.current.isRecording).toBe(false);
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
      jest.advanceTimersByTime(500);
    });

    expect(mockCreateAudioPlayer).toHaveBeenCalledWith("file:///tmp/u1.m4a");
    expect(mockPlayer.play).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.playABComparison("file:///tmp/u2.m4a", 900);
    });
    expect(mockPlayer.pause).toHaveBeenCalledTimes(1);
    expect(mockPlayer.release).toHaveBeenCalledTimes(1);

    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    expect(mockCreateAudioPlayer).toHaveBeenCalledWith("file:///tmp/u2.m4a");

    await act(async () => {
      result.current.resetRecording();
    });
    expect(mockPlayer.release).toHaveBeenCalledTimes(2);

    await unmount();
  });

  test("cancels stale post-await timer when unmounted while native audio is pending", async () => {
    jest.useFakeTimers();
    const playDeferred = createDeferred<void>();
    mockPlayPronunciation.mockReturnValue(playDeferred.promise);

    const { result, unmount } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    let abPromise: Promise<void>;
    await act(async () => {
      abPromise = result.current.playABComparison("file:///tmp/u3.m4a", 900);
    });

    await unmount();

    await act(async () => {
      playDeferred.resolve();
      await abPromise!;
    });

    await act(async () => {
      jest.advanceTimersByTime(3000);
    });

    expect(mockCreateAudioPlayer).not.toHaveBeenCalled();
  });

  test("tracks permanent denial, skips re-prompting, and opens device settings", async () => {
    const openSettingsSpy = jest.spyOn(Linking, "openSettings").mockResolvedValue();
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false });

    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.permissionState).toBe("denied");
    expect(result.current.canAskAgain).toBe(false);

    await act(async () => {
      await result.current.handlePressIn();
    });

    expect(mockRequestRecordingPermissionsAsync).not.toHaveBeenCalled();
    expect(result.current.hintText).toBe(
      "Microfoon is geblokkeerd. Zet deze aan via instellingen of oefen stil verder."
    );

    await act(async () => {
      result.current.openSettings();
    });
    expect(openSettingsSpy).toHaveBeenCalledTimes(1);

    openSettingsSpy.mockRestore();
  });

  test("sets canAskAgain false and blocked hint when requestPermission is permanently denied", async () => {
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
    mockRequestRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false });

    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      await Promise.resolve();
    });

    await act(async () => {
      await result.current.requestPermission();
    });

    expect(result.current.permissionState).toBe("denied");
    expect(result.current.canAskAgain).toBe(false);
    expect(result.current.hintText).toBe(
      "Microfoon is geblokkeerd. Zet deze aan via instellingen of oefen stil verder."
    );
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

    expect(mockPlayPronunciation).not.toHaveBeenCalled();
    expect(mockCreateAudioPlayer).toHaveBeenCalledWith("file:///tmp/only-user.m4a");
    expect(mockPlayer.play).toHaveBeenCalledTimes(1);
    expect(result.current.playbackPhase).toBe("user");
    expect(result.current.hasHeardOwnVoice).toBe(false);

    await act(async () => {
      jest.advanceTimersByTime(1100);
    });

    expect(mockPlayer.release).toHaveBeenCalledTimes(1);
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
      jest.advanceTimersByTime(1200);
    });
    expect(mockCreateAudioPlayer).not.toHaveBeenCalled();
    expect(result.current.playbackPhase).toBe("idle");
    expect(result.current.hasHeardOwnVoice).toBe(false);

    // Full A->B sequence finishes user clip -> unlocks hasHeardOwnVoice.
    await act(async () => {
      await result.current.playABComparison("file:///tmp/auto2.m4a", 800);
    });
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    expect(result.current.playbackPhase).toBe("user");
    expect(result.current.hasHeardOwnVoice).toBe(false);

    await act(async () => {
      jest.advanceTimersByTime(1200);
    });
    expect(result.current.playbackPhase).toBe("idle");
    expect(result.current.hasHeardOwnVoice).toBe(true);

    // Resetting clears hasHeardOwnVoice; audio player error unlocks immediately to prevent deadlock.
    await act(async () => {
      result.current.resetRecording();
    });
    expect(result.current.hasHeardOwnVoice).toBe(false);

    mockCreateAudioPlayer.mockImplementationOnce(() => {
      throw new Error("Transient file missing");
    });
    await act(async () => {
      result.current.playUserRecording("file:///tmp/broken.m4a", 800);
    });
    expect(result.current.playbackPhase).toBe("idle");
    expect(result.current.hasHeardOwnVoice).toBe(true);
  });

  test("resetRecording clears hasHeardOwnVoice without firing a duplicate haptic", async () => {
    const haptics = jest.requireMock("expo-haptics");
    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      result.current.resetRecording();
    });
    expect(result.current.hasHeardOwnVoice).toBe(false);
    expect(haptics.selectionAsync).not.toHaveBeenCalled();
  });

  test("playABComparison skips silent native wait when no native audio URL is present", async () => {
    jest.useFakeTimers();
    const silentPrompt: ShadowPrompt = {
      id: "silent_1",
      audioUrl: null,
      audioAltUrl: null,
      minRecordMs: 160,
      nativePlaybackMs: 500,
    };

    const { result } = await renderHook(() =>
      useShadowRecorder(silentPrompt, { autoPlayNative: false })
    );

    await act(async () => {
      await result.current.playABComparison("file:///tmp/user-only.m4a", 600);
    });

    expect(mockPlayPronunciation).not.toHaveBeenCalled();
    expect(result.current.playbackPhase).toBe("user");
    expect(result.current.activeNativeRate).toBeNull();
    expect(mockCreateAudioPlayer).toHaveBeenCalledWith("file:///tmp/user-only.m4a");
  });

  test("unlocks hasHeardOwnVoice via didJustFinish listener once and removes subscription", async () => {
    jest.useFakeTimers();
    let statusListener: ((status: { didJustFinish?: boolean }) => void) | null = null;
    const mockRemove = jest.fn();
    mockCreateAudioPlayer.mockImplementationOnce(
      () =>
        ({
          ...mockPlayer,
          addListener: (_event: string, cb: (status: { didJustFinish?: boolean }) => void) => {
            statusListener = cb;
            return { remove: mockRemove };
          },
        }) as typeof mockPlayer
    );

    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      result.current.playUserRecording("file:///tmp/finish-event.m4a", 1200);
    });

    expect(result.current.playbackPhase).toBe("user");
    expect(result.current.hasHeardOwnVoice).toBe(false);

    await act(async () => {
      statusListener?.({ didJustFinish: true });
    });

    expect(mockRemove).toHaveBeenCalledTimes(1);
    expect(mockPlayer.release).toHaveBeenCalledTimes(1);
    expect(result.current.playbackPhase).toBe("idle");
    expect(result.current.hasHeardOwnVoice).toBe(true);

    // Fallback timer firing later must not double-release or double-remove.
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(mockRemove).toHaveBeenCalledTimes(1);
    expect(mockPlayer.release).toHaveBeenCalledTimes(1);
  });

  test("tracks activeNativeRate for normal and slow native playback", async () => {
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
      jest.advanceTimersByTime(1000);
    });
    expect(result.current.playbackPhase).toBe("idle");
    expect(result.current.activeNativeRate).toBeNull();

    await act(async () => {
      await result.current.playNativeNormal();
    });
    expect(result.current.playbackPhase).toBe("native");
    expect(result.current.activeNativeRate).toBe(1.0);
  });
});
