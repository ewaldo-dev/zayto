import { act, renderHook } from "@testing-library/react-native";
import { Linking, Platform } from "react-native";
import { useShadowRecorder } from "../../../src/features/quiz/hooks/useShadowRecorder";
import { ShadowPrompt } from "../../../src/features/quiz/model/shadowPrompt";

const mockDeleteTempRecordingFile = jest.fn<void, [string | null | undefined]>();

const mockRecorder = {
  prepareToRecordAsync: jest.fn(),
  record: jest.fn(),
  stop: jest.fn(),
  uri: "file:///cache/Audio/recording-user-clip.m4a" as string | null,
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

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

jest.mock("../../../src/core/utils/tempRecordingCleanup", () => ({
  deleteTempRecordingFile: (uri: string | null | undefined) => mockDeleteTempRecordingFile(uri),
  purgeOrphanedTempRecordings: jest.fn(),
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
    mockRecorder.uri = "file:///cache/Audio/recording-user-clip.m4a";
    Object.defineProperty(mockRecorder, "uri", {
      configurable: true,
      writable: true,
      value: "file:///cache/Audio/recording-user-clip.m4a",
    });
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

    expect(mockRecorder.stop).toHaveBeenCalledTimes(1);
    expect(mockRecorder.record).not.toHaveBeenCalled();
    expect(mockSetAudioModeAsync).toHaveBeenLastCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
    });
    expect(mockDeleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-user-clip.m4a"
    );
    expect(result.current.isRecording).toBe(false);
  });

  test("aborts before prepareToRecordAsync if released while setAudioModeAsync is pending", async () => {
    const audioModeDeferred = createDeferred<void>();
    mockSetAudioModeAsync.mockReturnValueOnce(audioModeDeferred.promise);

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
      audioModeDeferred.resolve();
      await pressInPromise!;
    });

    expect(mockRecorder.prepareToRecordAsync).not.toHaveBeenCalled();
    expect(mockRecorder.stop).not.toHaveBeenCalled();
    expect(mockSetAudioModeAsync).toHaveBeenLastCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
    });
  });

  test("restores playback audio mode when prepareToRecordAsync throws", async () => {
    mockRecorder.prepareToRecordAsync.mockRejectedValueOnce(new Error("mic busy"));

    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      await result.current.handlePressIn();
    });

    expect(mockSetAudioModeAsync).toHaveBeenLastCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
    });
    expect(result.current.isRecording).toBe(false);
  });

  test("deletes recorded file after player release on resetRecording and before next press", async () => {
    jest.useFakeTimers();
    const callOrder: string[] = [];
    mockPlayer.release.mockImplementationOnce(() => callOrder.push("release"));
    mockDeleteTempRecordingFile.mockImplementationOnce(() => callOrder.push("delete"));

    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    const nowSpy = jest.spyOn(Date, "now");
    nowSpy.mockReturnValue(1000);
    await act(async () => {
      await result.current.handlePressIn();
    });
    nowSpy.mockReturnValue(2000);
    await act(async () => {
      await result.current.handlePressOut();
    });
    await act(async () => {
      jest.advanceTimersByTime(500);
    });

    await act(async () => {
      result.current.resetRecording();
    });

    expect(callOrder).toEqual(["release", "delete"]);
    expect(mockDeleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-user-clip.m4a"
    );

    // Record another clip, then start a new press -> old clip deleted before prepare.
    mockDeleteTempRecordingFile.mockClear();
    mockRecorder.uri = "file:///cache/Audio/recording-clip-2.m4a";
    nowSpy.mockReturnValue(3000);
    await act(async () => {
      await result.current.handlePressIn();
    });
    nowSpy.mockReturnValue(4000);
    await act(async () => {
      await result.current.handlePressOut();
    });

    mockRecorder.uri = "file:///cache/Audio/recording-clip-3.m4a";
    await act(async () => {
      await result.current.handlePressIn();
    });
    expect(mockDeleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-clip-2.m4a"
    );
    nowSpy.mockRestore();
  });

  test("deletes recording on too-short press and on handlePressOut error while restoring audio mode", async () => {
    const nowSpy = jest.spyOn(Date, "now");
    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    mockRecorder.uri = "file:///cache/Audio/recording-short.m4a";
    nowSpy.mockReturnValue(1000);
    await act(async () => {
      await result.current.handlePressIn();
    });
    nowSpy.mockReturnValue(1050);
    await act(async () => {
      await result.current.handlePressOut();
    });
    expect(mockDeleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-short.m4a"
    );
    expect(result.current.recordedUri).toBeNull();
    expect(mockSetAudioModeAsync).toHaveBeenLastCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
    });

    // handlePressOut error path
    mockDeleteTempRecordingFile.mockClear();
    mockRecorder.uri = "file:///cache/Audio/recording-err.m4a";
    mockRecorder.stop.mockRejectedValueOnce(new Error("stop failed"));
    nowSpy.mockReturnValue(2000);
    await act(async () => {
      await result.current.handlePressIn();
    });
    nowSpy.mockReturnValue(3000);
    await act(async () => {
      await result.current.handlePressOut();
    });
    expect(mockDeleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-err.m4a"
    );
    expect(mockSetAudioModeAsync).toHaveBeenLastCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
    });
    nowSpy.mockRestore();
  });

  test("stops and deletes active recording and finished clip when prompt.id changes", async () => {
    const nowSpy = jest.spyOn(Date, "now");
    const { result, rerender } = await renderHook<
      ReturnType<typeof useShadowRecorder>,
      { prompt: ShadowPrompt }
    >(({ prompt }) => useShadowRecorder(prompt, { autoPlayNative: false }), {
      initialProps: { prompt: BASE_PROMPT },
    });

    // Finished clip case
    mockRecorder.uri = "file:///cache/Audio/recording-finished.m4a";
    nowSpy.mockReturnValue(1000);
    await act(async () => {
      await result.current.handlePressIn();
    });
    nowSpy.mockReturnValue(2000);
    await act(async () => {
      await result.current.handlePressOut();
    });
    await rerender({ prompt: { ...BASE_PROMPT, id: "speak_letter_2" } });
    expect(mockDeleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-finished.m4a"
    );

    // Active recording case
    mockDeleteTempRecordingFile.mockClear();
    mockRecorder.uri = "file:///cache/Audio/recording-active.m4a";
    nowSpy.mockReturnValue(3000);
    await act(async () => {
      await result.current.handlePressIn();
    });
    await rerender({ prompt: { ...BASE_PROMPT, id: "speak_letter_3" } });
    await act(async () => {
      await Promise.resolve();
    });
    expect(mockDeleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-active.m4a"
    );
    expect(mockSetAudioModeAsync).toHaveBeenLastCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
    });
    nowSpy.mockRestore();
  });

  test("discards stale clip when prompt changes while recorder.stop is in flight and preserves newer recording audio mode", async () => {
    const nowSpy = jest.spyOn(Date, "now");
    const stopDeferred = createDeferred<void>();
    mockRecorder.uri = "file:///cache/Audio/recording-stale-prompt.m4a";

    const { result, rerender } = await renderHook(
      ({ prompt }: { prompt: ShadowPrompt }) =>
        useShadowRecorder(prompt, { autoPlayNative: false }),
      { initialProps: { prompt: BASE_PROMPT } }
    );

    nowSpy.mockReturnValue(1000);
    await act(async () => {
      await result.current.handlePressIn();
    });

    mockRecorder.stop.mockReturnValueOnce(stopDeferred.promise);
    nowSpy.mockReturnValue(2500);
    let pressOutPromise: Promise<void> | undefined;
    await act(async () => {
      pressOutPromise = result.current.handlePressOut();
    });

    // Switch prompt while stop() is still pending
    await rerender({ prompt: { ...BASE_PROMPT, id: "speak_letter_next" } });

    // Start a new recording on the new prompt before the stale stop() resolves
    mockRecorder.uri = "file:///cache/Audio/recording-new-prompt.m4a";
    mockSetAudioModeAsync.mockClear();
    mockDeleteTempRecordingFile.mockClear();
    nowSpy.mockReturnValue(3000);
    await act(async () => {
      await result.current.handlePressIn();
    });

    expect(mockSetAudioModeAsync).toHaveBeenCalledWith({
      allowsRecording: true,
      playsInSilentMode: true,
    });

    // Now resolve the stale stop() from prompt 1
    await act(async () => {
      stopDeferred.resolve();
      await pressOutPromise;
    });

    // Stale clip is deleted, new prompt state is untouched, and audio mode was NOT reverted to false
    expect(mockDeleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-stale-prompt.m4a"
    );
    expect(result.current.recordedUri).toBeNull();
    expect(result.current.isRecording).toBe(true);
    expect(mockSetAudioModeAsync).not.toHaveBeenCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
    });

    nowSpy.mockRestore();
  });

  test("restores playback audio mode when prompt changes during stop and no newer recording started", async () => {
    const nowSpy = jest.spyOn(Date, "now");
    const stopDeferred = createDeferred<void>();
    mockRecorder.uri = "file:///cache/Audio/recording-stale-idle.m4a";

    const { result, rerender } = await renderHook(
      ({ prompt }: { prompt: ShadowPrompt }) =>
        useShadowRecorder(prompt, { autoPlayNative: false }),
      { initialProps: { prompt: BASE_PROMPT } }
    );

    nowSpy.mockReturnValue(1000);
    await act(async () => {
      await result.current.handlePressIn();
    });

    mockRecorder.stop.mockReturnValueOnce(stopDeferred.promise);
    mockSetAudioModeAsync.mockClear();
    mockDeleteTempRecordingFile.mockClear();
    nowSpy.mockReturnValue(2500);
    let pressOutPromise: Promise<void> | undefined;
    await act(async () => {
      pressOutPromise = result.current.handlePressOut();
    });

    await rerender({ prompt: { ...BASE_PROMPT, id: "speak_letter_idle_next" } });

    await act(async () => {
      stopDeferred.resolve();
      await pressOutPromise;
    });

    expect(mockDeleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-stale-idle.m4a"
    );
    expect(result.current.recordedUri).toBeNull();
    expect(mockSetAudioModeAsync).toHaveBeenLastCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
    });

    nowSpy.mockRestore();
  });

  test("captures recorder.uri synchronously on unmount even if reading after stop throws", async () => {
    const stopDeferred = createDeferred<void>();
    mockRecorder.stop.mockReturnValueOnce(stopDeferred.promise);
    let uriReads = 0;
    Object.defineProperty(mockRecorder, "uri", {
      configurable: true,
      get() {
        uriReads += 1;
        if (uriReads > 1) {
          throw new Error("SharedObject already released");
        }
        return "file:///cache/Audio/recording-unmount.m4a";
      },
    });

    const { result, unmount } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      await result.current.handlePressIn();
    });

    await unmount();

    await act(async () => {
      stopDeferred.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockDeleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-unmount.m4a"
    );
    expect(mockSetAudioModeAsync).toHaveBeenLastCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
    });
  });

  test("deletes finished clip when unmounted", async () => {
    const nowSpy = jest.spyOn(Date, "now");
    mockRecorder.uri = "file:///cache/Audio/recording-done-unmount.m4a";
    const { result, unmount } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    nowSpy.mockReturnValue(1000);
    await act(async () => {
      await result.current.handlePressIn();
    });
    nowSpy.mockReturnValue(2000);
    await act(async () => {
      await result.current.handlePressOut();
    });

    mockDeleteTempRecordingFile.mockClear();
    await unmount();
    expect(mockDeleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-done-unmount.m4a"
    );
    nowSpy.mockRestore();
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
    const haptics = jest.requireMock("../../../src/core/utils/hapticsUtils");
    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      result.current.resetRecording();
    });
    expect(result.current.hasHeardOwnVoice).toBe(false);
    expect(haptics.triggerSelectionHaptic).not.toHaveBeenCalled();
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
