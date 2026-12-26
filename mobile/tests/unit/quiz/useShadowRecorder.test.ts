import { act, renderHook } from "@testing-library/react-native";
import { Linking, Platform } from "react-native";
import { useShadowRecorder } from "../../../src/features/quiz/hooks/useShadowRecorder";
import { ShadowPrompt } from "../../../src/features/quiz/model/shadowPrompt";

import type { AudioSettlementReason, PlayPronunciationOptions } from "../../../src/engine/audio";

const mockDeleteTempRecordingFile = jest.fn<void, [string | null | undefined]>();

const mockRecorder = {
  prepareToRecordAsync: jest.fn(),
  record: jest.fn(),
  stop: jest.fn(),
  uri: "file:///cache/Audio/recording-user-clip.m4a" as string | null,
};

type StatusListener = (status: {
  didJustFinish?: boolean;
  error?: string | null;
  playbackState?: string;
  mediaServicesDidReset?: boolean;
}) => void;

const mockSubRemove = jest.fn();
let latestStatusListener: StatusListener | null = null;

const mockPlayer = {
  play: jest.fn(),
  pause: jest.fn(),
  remove: jest.fn(),
  addListener: jest.fn((_event: string, cb: StatusListener) => {
    latestStatusListener = cb;
    return { remove: mockSubRemove };
  }),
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

let activeMockOwnerToken: symbol | null = null;
let activeMockOnSettled: ((reason: AudioSettlementReason) => void) | null = null;

const mockPlayPronunciation = jest.fn<
  Promise<boolean>,
  [string, string | null, number?, (string | null)?, ((() => void) | PlayPronunciationOptions)?]
>();
const mockStopOwned = jest.fn<boolean, [symbol]>((token: symbol) => {
  if (activeMockOwnerToken !== token) {
    return false;
  }
  const cb = activeMockOnSettled;
  activeMockOwnerToken = null;
  activeMockOnSettled = null;
  cb?.("stopped");
  return true;
});

function settleMockNative(reason: AudioSettlementReason) {
  const cb = activeMockOnSettled;
  activeMockOwnerToken = null;
  activeMockOnSettled = null;
  cb?.(reason);
}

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
    playPronunciation: (
      id: string,
      url: string | null,
      rate?: number,
      altUrl?: string | null,
      onFinishedOrOptions?: (() => void) | PlayPronunciationOptions
    ) => mockPlayPronunciation(id, url, rate, altUrl, onFinishedOrOptions),
    stopOwned: (token: symbol) => mockStopOwned(token),
  },
}));

const BASE_PROMPT: ShadowPrompt = {
  id: "speak_letter_1",
  audioUrl: "https://textbook.surayt.com/audio/olaf.mp3",
  minRecordMs: 160,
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
    latestStatusListener = null;
    activeMockOwnerToken = null;
    activeMockOnSettled = null;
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
    mockPlayPronunciation.mockImplementation(
      async (_id, _url, _rate, _altUrl, onFinishedOrOptions) => {
        if (onFinishedOrOptions && typeof onFinishedOrOptions === "object") {
          activeMockOwnerToken = onFinishedOrOptions.ownerToken ?? null;
          activeMockOnSettled = onFinishedOrOptions.onSettled ?? null;
        }
        return true;
      }
    );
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

  test("deletes recorded file after player remove on resetRecording and before next press", async () => {
    jest.useFakeTimers();
    const callOrder: string[] = [];
    mockPlayer.remove.mockImplementationOnce(() => callOrder.push("remove"));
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
      settleMockNative("finished");
    });

    await act(async () => {
      result.current.resetRecording();
    });

    expect(callOrder).toEqual(["remove", "delete"]);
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
      settleMockNative("finished");
    });

    expect(mockCreateAudioPlayer).toHaveBeenCalledWith("file:///tmp/u1.m4a");
    expect(mockPlayer.play).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.playABComparison("file:///tmp/u2.m4a", 900);
    });
    expect(mockPlayer.pause).toHaveBeenCalledTimes(1);
    expect(mockPlayer.remove).toHaveBeenCalledTimes(1);

    await act(async () => {
      settleMockNative("finished");
    });
    expect(mockCreateAudioPlayer).toHaveBeenCalledWith("file:///tmp/u2.m4a");

    await act(async () => {
      result.current.resetRecording();
    });
    expect(mockPlayer.remove).toHaveBeenCalledTimes(2);

    await unmount();
  });

  test("cancels stale post-await playback when unmounted while native audio is pending", async () => {
    jest.useFakeTimers();
    const playDeferred = createDeferred<boolean>();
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
      playDeferred.resolve(true);
      await abPromise!;
    });

    await act(async () => {
      jest.advanceTimersByTime(20_000);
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
      latestStatusListener?.({ didJustFinish: true });
    });

    expect(mockPlayer.remove).toHaveBeenCalledTimes(1);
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
    expect(mockCreateAudioPlayer).not.toHaveBeenCalled();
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
      latestStatusListener?.({ didJustFinish: true });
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
      latestStatusListener?.({ didJustFinish: true });
      latestStatusListener?.({ didJustFinish: true });
    });

    expect(mockSubRemove).toHaveBeenCalledTimes(1);
    expect(mockPlayer.remove).toHaveBeenCalledTimes(1);
    expect(result.current.playbackPhase).toBe("idle");
    expect(result.current.hasHeardOwnVoice).toBe(true);

    // Fallback watchdog firing later must not double-remove.
    await act(async () => {
      jest.advanceTimersByTime(10_000);
    });
    expect(mockSubRemove).toHaveBeenCalledTimes(1);
    expect(mockPlayer.remove).toHaveBeenCalledTimes(1);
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
    expect(mockStopOwned).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(15_000);
    });

    expect(mockStopOwned).toHaveBeenCalledTimes(1);
    expect(mockCreateAudioPlayer).toHaveBeenCalledWith("file:///tmp/watchdog.m4a");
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
    mockPlayPronunciation.mockResolvedValueOnce(false);
    await act(async () => {
      await result.current.playABComparison("file:///tmp/u-false.m4a", 800);
    });
    expect(result.current.playbackPhase).toBe("user");

    // 3. Rejects
    mockPlayPronunciation.mockRejectedValueOnce(new Error("native reject"));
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
    expect(mockCreateAudioPlayer).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.playABComparison("file:///tmp/u-preempt.m4a", 800);
    });
    await act(async () => {
      settleMockNative("preempted");
    });
    expect(result.current.playbackPhase).toBe("idle");
    expect(mockCreateAudioPlayer).not.toHaveBeenCalled();
  });

  test("autoPlayNative stops owned playback on handlePressIn and clears ownership on failure", async () => {
    const { result, unmount } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: true })
    );
    expect(mockPlayPronunciation).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.handlePressIn();
    });
    expect(mockStopOwned).toHaveBeenCalledTimes(1);
    await unmount();

    // When autoplay resolves false, unmount must not call stopOwned.
    mockStopOwned.mockClear();
    mockPlayPronunciation.mockResolvedValueOnce(false);
    const failedHook = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: true })
    );
    await act(async () => {
      await Promise.resolve();
    });
    await failedHook.unmount();
    expect(mockStopOwned).not.toHaveBeenCalled();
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
      latestStatusListener?.(status);
    });

    expect(result.current.playbackPhase).toBe("idle");
    expect(result.current.hasHeardOwnVoice).toBe(true);
    expect(mockPlayer.remove).toHaveBeenCalledTimes(1);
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
    expect(mockPlayer.remove).not.toHaveBeenCalled();

    await act(async () => {
      latestStatusListener?.({ didJustFinish: true });
    });
    expect(result.current.playbackPhase).toBe("idle");
    expect(result.current.hasHeardOwnVoice).toBe(true);
  });

  test("synchronous player.play() error settles user playback without deadlock", async () => {
    mockPlayer.play.mockImplementationOnce(() => {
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
    expect(mockPlayer.remove).toHaveBeenCalledTimes(1);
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
    expect(mockStopOwned).toHaveBeenCalledTimes(1);
  });

  test("blocks overlapping prepareToRecordAsync when prompt switches mid-prepare until cleanup finishes", async () => {
    let resolvePrepare!: () => void;
    mockRecorder.prepareToRecordAsync.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolvePrepare = resolve;
        })
    );

    const { result, rerender } = await renderHook(
      ({ prompt }: { prompt: ShadowPrompt }) =>
        useShadowRecorder(prompt, { autoPlayNative: false }),
      { initialProps: { prompt: BASE_PROMPT } }
    );

    let firstPress!: Promise<void>;
    await act(async () => {
      firstPress = result.current.handlePressIn();
    });

    // Switch prompt while the first prepareToRecordAsync is still in flight.
    await act(async () => {
      await rerender({ prompt: { ...BASE_PROMPT, id: "prompt_2" } });
    });

    // Pressing on the new prompt must NOT start a second overlapping prepare.
    await act(async () => {
      await result.current.handlePressIn();
    });
    expect(mockRecorder.prepareToRecordAsync).toHaveBeenCalledTimes(1);

    // Finish the first prepare; it aborts and cleans up via trackRecorderStop().
    await act(async () => {
      resolvePrepare();
      await firstPress;
    });
    expect(mockRecorder.stop).toHaveBeenCalledTimes(1);
    expect(mockRecorder.record).not.toHaveBeenCalled();

    // Now the new prompt can prepare and record cleanly.
    await act(async () => {
      await result.current.handlePressIn();
    });
    expect(mockRecorder.prepareToRecordAsync).toHaveBeenCalledTimes(2);
    expect(mockRecorder.record).toHaveBeenCalledTimes(1);
  });

  test("reuses in-flight recorder.stop() promise instead of firing parallel stops", async () => {
    const stopDeferred = createDeferred<void>();
    mockRecorder.stop.mockReturnValueOnce(stopDeferred.promise);

    const { result, rerender } = await renderHook(
      ({ prompt }: { prompt: ShadowPrompt }) =>
        useShadowRecorder(prompt, { autoPlayNative: false }),
      { initialProps: { prompt: BASE_PROMPT } }
    );

    await act(async () => {
      await result.current.handlePressIn();
    });
    expect(mockRecorder.record).toHaveBeenCalledTimes(1);

    let pressOutPromise: Promise<void> | undefined;
    await act(async () => {
      pressOutPromise = result.current.handlePressOut();
    });
    expect(mockRecorder.stop).toHaveBeenCalledTimes(1);

    // Switching prompt while handlePressOut's stop is in flight must not invoke a second parallel stop.
    await act(async () => {
      await rerender({ prompt: { ...BASE_PROMPT, id: "prompt_3" } });
    });
    expect(mockRecorder.stop).toHaveBeenCalledTimes(1);

    await act(async () => {
      stopDeferred.resolve();
      await pressOutPromise;
    });
    expect(mockRecorder.stop).toHaveBeenCalledTimes(1);
  });
});
