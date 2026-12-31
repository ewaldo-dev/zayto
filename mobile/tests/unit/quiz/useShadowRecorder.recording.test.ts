import { act, renderHook } from "@testing-library/react-native";
import { Linking, Platform } from "react-native";
import type { PlayPronunciationOptions } from "../../../src/engine/audio";
import { useShadowRecorder } from "../../../src/features/quiz/hooks/useShadowRecorder";
import { ShadowPrompt } from "../../../src/features/quiz/model/shadowPrompt";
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

describe("useShadowRecorder (recording and permissions)", () => {
  const originalPlatformOs = Platform.OS;

  beforeEach(() => {
    resetShadowRecorderMocks();
  });

  afterEach(() => {
    (Platform as { OS: string }).OS = originalPlatformOs;
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test("aborts without recording if released while prepareToRecordAsync is pending", async () => {
    const prepareDeferred = createDeferred<void>();
    shadowRecorderMocks.recorder.prepareToRecordAsync.mockReturnValue(prepareDeferred.promise);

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

    expect(shadowRecorderMocks.recorder.stop).toHaveBeenCalledTimes(1);
    expect(shadowRecorderMocks.recorder.record).not.toHaveBeenCalled();
    expect(shadowRecorderMocks.setAudioModeAsync).toHaveBeenLastCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
      interruptionMode: "duckOthers",
    });
    expect(shadowRecorderMocks.deleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-user-clip.m4a"
    );
    expect(result.current.isRecording).toBe(false);
  });

  test("aborts before prepareToRecordAsync if released while setAudioModeAsync is pending", async () => {
    const audioModeDeferred = createDeferred<void>();
    shadowRecorderMocks.setAudioModeAsync.mockReturnValueOnce(audioModeDeferred.promise);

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

    expect(shadowRecorderMocks.recorder.prepareToRecordAsync).not.toHaveBeenCalled();
    expect(shadowRecorderMocks.recorder.stop).not.toHaveBeenCalled();
    expect(shadowRecorderMocks.setAudioModeAsync).toHaveBeenLastCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
      interruptionMode: "duckOthers",
    });
  });

  test("restores playback audio mode when prepareToRecordAsync throws", async () => {
    shadowRecorderMocks.recorder.prepareToRecordAsync.mockRejectedValueOnce(new Error("mic busy"));

    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      await result.current.handlePressIn();
    });

    expect(shadowRecorderMocks.setAudioModeAsync).toHaveBeenLastCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
      interruptionMode: "duckOthers",
    });
    expect(result.current.isRecording).toBe(false);
  });

  test("deletes recorded file after player remove on resetRecording and before next press", async () => {
    jest.useFakeTimers();
    const callOrder: string[] = [];
    shadowRecorderMocks.player.remove.mockImplementationOnce(() => callOrder.push("remove"));
    shadowRecorderMocks.deleteTempRecordingFile.mockImplementationOnce(() =>
      callOrder.push("delete")
    );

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
    expect(shadowRecorderMocks.deleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-user-clip.m4a"
    );

    // Record another clip, then start a new press -> old clip deleted before prepare.
    shadowRecorderMocks.deleteTempRecordingFile.mockClear();
    shadowRecorderMocks.recorder.uri = "file:///cache/Audio/recording-clip-2.m4a";
    nowSpy.mockReturnValue(3000);
    await act(async () => {
      await result.current.handlePressIn();
    });
    nowSpy.mockReturnValue(4000);
    await act(async () => {
      await result.current.handlePressOut();
    });

    shadowRecorderMocks.recorder.uri = "file:///cache/Audio/recording-clip-3.m4a";
    await act(async () => {
      await result.current.handlePressIn();
    });
    expect(shadowRecorderMocks.deleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-clip-2.m4a"
    );
    nowSpy.mockRestore();
  });

  test("deletes recording on too-short press and on handlePressOut error while restoring audio mode", async () => {
    const nowSpy = jest.spyOn(Date, "now");
    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    shadowRecorderMocks.recorder.uri = "file:///cache/Audio/recording-short.m4a";
    nowSpy.mockReturnValue(1000);
    await act(async () => {
      await result.current.handlePressIn();
    });
    nowSpy.mockReturnValue(1050);
    await act(async () => {
      await result.current.handlePressOut();
    });
    expect(shadowRecorderMocks.deleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-short.m4a"
    );
    expect(result.current.recordedUri).toBeNull();
    expect(shadowRecorderMocks.setAudioModeAsync).toHaveBeenLastCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
      interruptionMode: "duckOthers",
    });

    // handlePressOut error path
    shadowRecorderMocks.deleteTempRecordingFile.mockClear();
    shadowRecorderMocks.recorder.uri = "file:///cache/Audio/recording-err.m4a";
    shadowRecorderMocks.recorder.stop.mockRejectedValueOnce(new Error("stop failed"));
    nowSpy.mockReturnValue(2000);
    await act(async () => {
      await result.current.handlePressIn();
    });
    nowSpy.mockReturnValue(3000);
    await act(async () => {
      await result.current.handlePressOut();
    });
    expect(shadowRecorderMocks.deleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-err.m4a"
    );
    expect(shadowRecorderMocks.setAudioModeAsync).toHaveBeenLastCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
      interruptionMode: "duckOthers",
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
    shadowRecorderMocks.recorder.uri = "file:///cache/Audio/recording-finished.m4a";
    nowSpy.mockReturnValue(1000);
    await act(async () => {
      await result.current.handlePressIn();
    });
    nowSpy.mockReturnValue(2000);
    await act(async () => {
      await result.current.handlePressOut();
    });
    await rerender({ prompt: { ...BASE_PROMPT, id: "speak_letter_2" } });
    expect(shadowRecorderMocks.deleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-finished.m4a"
    );

    // Active recording case
    shadowRecorderMocks.deleteTempRecordingFile.mockClear();
    shadowRecorderMocks.recorder.uri = "file:///cache/Audio/recording-active.m4a";
    nowSpy.mockReturnValue(3000);
    await act(async () => {
      await result.current.handlePressIn();
    });
    await rerender({ prompt: { ...BASE_PROMPT, id: "speak_letter_3" } });
    await act(async () => {
      await Promise.resolve();
    });
    expect(shadowRecorderMocks.deleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-active.m4a"
    );
    expect(shadowRecorderMocks.setAudioModeAsync).toHaveBeenLastCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
      interruptionMode: "duckOthers",
    });
    nowSpy.mockRestore();
  });

  test("discards stale clip when prompt changes while recorder.stop is in flight and preserves newer recording audio mode", async () => {
    const nowSpy = jest.spyOn(Date, "now");
    const stopDeferred = createDeferred<void>();
    shadowRecorderMocks.recorder.uri = "file:///cache/Audio/recording-stale-prompt.m4a";

    const { result, rerender } = await renderHook(
      ({ prompt }: { prompt: ShadowPrompt }) =>
        useShadowRecorder(prompt, { autoPlayNative: false }),
      { initialProps: { prompt: BASE_PROMPT } }
    );

    nowSpy.mockReturnValue(1000);
    await act(async () => {
      await result.current.handlePressIn();
    });

    shadowRecorderMocks.recorder.stop.mockReturnValueOnce(stopDeferred.promise);
    nowSpy.mockReturnValue(2500);
    let pressOutPromise: Promise<void> | undefined;
    await act(async () => {
      pressOutPromise = result.current.handlePressOut();
    });

    // Switch prompt while stop() is still pending
    await rerender({ prompt: { ...BASE_PROMPT, id: "speak_letter_next" } });

    // Start a new recording on the new prompt before the stale stop() resolves
    shadowRecorderMocks.recorder.uri = "file:///cache/Audio/recording-new-prompt.m4a";
    shadowRecorderMocks.setAudioModeAsync.mockClear();
    shadowRecorderMocks.deleteTempRecordingFile.mockClear();
    nowSpy.mockReturnValue(3000);
    await act(async () => {
      await result.current.handlePressIn();
    });

    expect(shadowRecorderMocks.setAudioModeAsync).toHaveBeenCalledWith({
      allowsRecording: true,
      playsInSilentMode: true,
      interruptionMode: "duckOthers",
    });

    // Now resolve the stale stop() from prompt 1
    await act(async () => {
      stopDeferred.resolve();
      await pressOutPromise;
    });

    // Stale clip is deleted, new prompt state is untouched, and audio mode was NOT reverted to false
    expect(shadowRecorderMocks.deleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-stale-prompt.m4a"
    );
    expect(result.current.recordedUri).toBeNull();
    expect(result.current.isRecording).toBe(true);
    expect(shadowRecorderMocks.setAudioModeAsync).not.toHaveBeenCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
      interruptionMode: "duckOthers",
    });

    nowSpy.mockRestore();
  });

  test("restores playback audio mode when prompt changes during stop and no newer recording started", async () => {
    const nowSpy = jest.spyOn(Date, "now");
    const stopDeferred = createDeferred<void>();
    shadowRecorderMocks.recorder.uri = "file:///cache/Audio/recording-stale-idle.m4a";

    const { result, rerender } = await renderHook(
      ({ prompt }: { prompt: ShadowPrompt }) =>
        useShadowRecorder(prompt, { autoPlayNative: false }),
      { initialProps: { prompt: BASE_PROMPT } }
    );

    nowSpy.mockReturnValue(1000);
    await act(async () => {
      await result.current.handlePressIn();
    });

    shadowRecorderMocks.recorder.stop.mockReturnValueOnce(stopDeferred.promise);
    shadowRecorderMocks.setAudioModeAsync.mockClear();
    shadowRecorderMocks.deleteTempRecordingFile.mockClear();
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

    expect(shadowRecorderMocks.deleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-stale-idle.m4a"
    );
    expect(result.current.recordedUri).toBeNull();
    expect(shadowRecorderMocks.setAudioModeAsync).toHaveBeenLastCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
      interruptionMode: "duckOthers",
    });

    nowSpy.mockRestore();
  });

  test("captures recorder.uri synchronously on unmount even if reading after stop throws", async () => {
    const stopDeferred = createDeferred<void>();
    shadowRecorderMocks.recorder.stop.mockReturnValueOnce(stopDeferred.promise);
    let uriReads = 0;
    Object.defineProperty(shadowRecorderMocks.recorder, "uri", {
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

    expect(shadowRecorderMocks.deleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-unmount.m4a"
    );
    expect(shadowRecorderMocks.setAudioModeAsync).toHaveBeenLastCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
      interruptionMode: "duckOthers",
    });
  });

  test("deletes finished clip when unmounted", async () => {
    const nowSpy = jest.spyOn(Date, "now");
    shadowRecorderMocks.recorder.uri = "file:///cache/Audio/recording-done-unmount.m4a";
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

    shadowRecorderMocks.deleteTempRecordingFile.mockClear();
    await unmount();
    expect(shadowRecorderMocks.deleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-done-unmount.m4a"
    );
    nowSpy.mockRestore();
  });

  test("requests permission without auto-starting recording when permission was unknown", async () => {
    shadowRecorderMocks.getRecordingPermissionsAsync.mockResolvedValue({
      granted: false,
      canAskAgain: true,
    });

    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );

    await act(async () => {
      await result.current.handlePressIn();
    });

    expect(shadowRecorderMocks.requestRecordingPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(shadowRecorderMocks.recorder.prepareToRecordAsync).not.toHaveBeenCalled();
    expect(shadowRecorderMocks.recorder.record).not.toHaveBeenCalled();
    expect(result.current.permissionState).toBe("granted");
    expect(result.current.isRecording).toBe(false);
  });

  test("tracks permanent denial, skips re-prompting, and opens device settings", async () => {
    const openSettingsSpy = jest.spyOn(Linking, "openSettings").mockResolvedValue();
    shadowRecorderMocks.getRecordingPermissionsAsync.mockResolvedValue({
      granted: false,
      canAskAgain: false,
    });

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

    expect(shadowRecorderMocks.requestRecordingPermissionsAsync).not.toHaveBeenCalled();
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
    shadowRecorderMocks.getRecordingPermissionsAsync.mockResolvedValue({
      granted: false,
      canAskAgain: true,
    });
    shadowRecorderMocks.requestRecordingPermissionsAsync.mockResolvedValue({
      granted: false,
      canAskAgain: false,
    });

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

  test("blocks overlapping prepareToRecordAsync when prompt switches mid-prepare until cleanup finishes", async () => {
    let resolvePrepare!: () => void;
    shadowRecorderMocks.recorder.prepareToRecordAsync.mockImplementationOnce(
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
    expect(shadowRecorderMocks.recorder.prepareToRecordAsync).toHaveBeenCalledTimes(1);

    // Finish the first prepare; it aborts and cleans up via trackRecorderStop().
    await act(async () => {
      resolvePrepare();
      await firstPress;
    });
    expect(shadowRecorderMocks.recorder.stop).toHaveBeenCalledTimes(1);
    expect(shadowRecorderMocks.recorder.record).not.toHaveBeenCalled();

    // Now the new prompt can prepare and record cleanly.
    await act(async () => {
      await result.current.handlePressIn();
    });
    expect(shadowRecorderMocks.recorder.prepareToRecordAsync).toHaveBeenCalledTimes(2);
    expect(shadowRecorderMocks.recorder.record).toHaveBeenCalledTimes(1);
  });

  test("reuses in-flight recorder.stop() promise instead of firing parallel stops", async () => {
    const stopDeferred = createDeferred<void>();
    shadowRecorderMocks.recorder.stop.mockReturnValueOnce(stopDeferred.promise);

    const { result, rerender } = await renderHook(
      ({ prompt }: { prompt: ShadowPrompt }) =>
        useShadowRecorder(prompt, { autoPlayNative: false }),
      { initialProps: { prompt: BASE_PROMPT } }
    );

    await act(async () => {
      await result.current.handlePressIn();
    });
    expect(shadowRecorderMocks.recorder.record).toHaveBeenCalledTimes(1);

    let pressOutPromise: Promise<void> | undefined;
    await act(async () => {
      pressOutPromise = result.current.handlePressOut();
    });
    expect(shadowRecorderMocks.recorder.stop).toHaveBeenCalledTimes(1);

    // Switching prompt while handlePressOut's stop is in flight must not invoke a second parallel stop.
    await act(async () => {
      await rerender({ prompt: { ...BASE_PROMPT, id: "prompt_3" } });
    });
    expect(shadowRecorderMocks.recorder.stop).toHaveBeenCalledTimes(1);

    await act(async () => {
      stopDeferred.resolve();
      await pressOutPromise;
    });
    expect(shadowRecorderMocks.recorder.stop).toHaveBeenCalledTimes(1);
  });

  describe("quick release and re-press on the same prompt", () => {
    const OLD_URI = "file:///cache/Audio/recording-old.m4a";
    const NEW_URI = "file:///cache/Audio/recording-new.m4a";

    afterEach(() => {
      // Drop unused one-shot implementations; resetShadowRecorderMocks only clears calls.
      shadowRecorderMocks.recorder.prepareToRecordAsync.mockReset();
    });

    async function startAndReleaseWithPendingStop(elapsedMs: number) {
      const nowSpy = jest.spyOn(Date, "now");
      const stopDeferred = createDeferred<void>();
      shadowRecorderMocks.recorder.uri = OLD_URI;
      shadowRecorderMocks.recorder.prepareToRecordAsync.mockResolvedValueOnce(undefined);
      const hook = await renderHook(() =>
        useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
      );
      nowSpy.mockReturnValue(1000);
      await act(async () => {
        await hook.result.current.handlePressIn();
      });
      shadowRecorderMocks.recorder.stop.mockReturnValueOnce(stopDeferred.promise);
      shadowRecorderMocks.recorder.prepareToRecordAsync.mockImplementationOnce(async () => {
        shadowRecorderMocks.recorder.uri = NEW_URI;
      });
      nowSpy.mockReturnValue(1000 + elapsedMs);
      let release!: Promise<void>;
      await act(async () => {
        release = hook.result.current.handlePressOut();
      });
      return { ...hook, stopDeferred, release: () => release };
    }

    test.each([
      ["short", 50],
      ["long", 1500],
    ])("waits for a pending stop after a %s clip", async (_label, elapsedMs) => {
      const { result, stopDeferred, release } = await startAndReleaseWithPendingStop(elapsedMs);
      shadowRecorderMocks.setAudioModeAsync.mockClear();

      let secondPress!: Promise<void>;
      await act(async () => {
        secondPress = result.current.handlePressIn();
      });
      expect(shadowRecorderMocks.recorder.prepareToRecordAsync).toHaveBeenCalledTimes(1);

      await act(async () => {
        stopDeferred.resolve();
        await release();
        await secondPress;
      });

      expect(result.current.isRecording).toBe(true);
      expect(result.current.recordedUri).toBeNull();
      expect(result.current.hintText).toBeNull();
      expect(shadowRecorderMocks.setAudioModeAsync).toHaveBeenLastCalledWith({
        allowsRecording: true,
        playsInSilentMode: true,
        interruptionMode: "duckOthers",
      });
      expect(shadowRecorderMocks.deleteTempRecordingFile).toHaveBeenCalledWith(OLD_URI);
      expect(shadowRecorderMocks.deleteTempRecordingFile).not.toHaveBeenCalledWith(NEW_URI);
      expect(shadowRecorderMocks.createAudioPlayer).not.toHaveBeenCalled();
    });

    test("does not start when released or unmounted while waiting", async () => {
      const first = await startAndReleaseWithPendingStop(1500);
      let secondPress!: Promise<void>;
      await act(async () => {
        secondPress = first.result.current.handlePressIn();
      });
      await act(async () => {
        await first.result.current.handlePressOut();
        first.stopDeferred.resolve();
        await secondPress;
      });
      expect(shadowRecorderMocks.recorder.record).toHaveBeenCalledTimes(1);
      expect(first.result.current.isRecording).toBe(false);
      expect(first.result.current.hintText).toBe(
        "Houd de knop iets langer ingedrukt tijdens het spreken"
      );
      await first.unmount();

      shadowRecorderMocks.recorder.record.mockClear();
      const second = await startAndReleaseWithPendingStop(1500);
      let pendingPress!: Promise<void>;
      await act(async () => {
        pendingPress = second.result.current.handlePressIn();
      });
      await second.unmount();
      await act(async () => {
        second.stopDeferred.resolve();
        await pendingPress;
      });
      expect(shadowRecorderMocks.recorder.record).toHaveBeenCalledTimes(1);
    });

    test("records again after stop() rejects on a very short clip", async () => {
      const { result } = await renderHook(() =>
        useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
      );
      await act(async () => {
        await result.current.handlePressIn();
      });
      shadowRecorderMocks.recorder.stop.mockRejectedValueOnce(new Error("stop failed"));
      let release!: Promise<void>;
      let secondPress!: Promise<void>;
      await act(async () => {
        release = result.current.handlePressOut();
        secondPress = result.current.handlePressIn();
        await release;
        await secondPress;
      });
      expect(shadowRecorderMocks.recorder.record).toHaveBeenCalledTimes(2);
      expect(result.current.isRecording).toBe(true);
    });

    test("gives up with a hint when stop() never answers", async () => {
      const { result } = await startAndReleaseWithPendingStop(1500);
      jest.useFakeTimers();
      let secondPress!: Promise<void>;
      await act(async () => {
        secondPress = result.current.handlePressIn();
      });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(1500);
        await secondPress;
      });
      expect(shadowRecorderMocks.recorder.record).toHaveBeenCalledTimes(1);
      expect(result.current.isRecording).toBe(false);
      expect(result.current.hintText).toBe(
        "Kon microfoon niet starten. Probeer opnieuw of oefen stil verder."
      );
    });
  });

  test("never deletes the newer prompt's file when a stale stop resolves", async () => {
    const stopDeferred = createDeferred<void>();
    shadowRecorderMocks.recorder.uri = "file:///cache/Audio/recording-a.m4a";
    const { result, rerender } = await renderHook(
      ({ prompt }: { prompt: ShadowPrompt }) =>
        useShadowRecorder(prompt, { autoPlayNative: false }),
      { initialProps: { prompt: BASE_PROMPT } }
    );
    await act(async () => {
      await result.current.handlePressIn();
    });
    shadowRecorderMocks.recorder.stop.mockReturnValueOnce(stopDeferred.promise);
    let release!: Promise<void>;
    await act(async () => {
      release = result.current.handlePressOut();
    });
    await rerender({ prompt: { ...BASE_PROMPT, id: "speak_letter_b" } });
    shadowRecorderMocks.recorder.uri = "file:///cache/Audio/recording-b.m4a";
    await act(async () => {
      await result.current.handlePressIn();
    });
    await act(async () => {
      stopDeferred.resolve();
      await release;
    });
    expect(shadowRecorderMocks.deleteTempRecordingFile).toHaveBeenCalledWith(
      "file:///cache/Audio/recording-a.m4a"
    );
    expect(shadowRecorderMocks.deleteTempRecordingFile).not.toHaveBeenCalledWith(
      "file:///cache/Audio/recording-b.m4a"
    );
  });

  test("keeps a hint during the next press and clears it after a good recording or a reset", async () => {
    const HINT = "Houd de knop iets langer ingedrukt tijdens het spreken";
    const nowSpy = jest.spyOn(Date, "now").mockReturnValue(1000);
    const { result } = await renderHook(() =>
      useShadowRecorder(BASE_PROMPT, { autoPlayNative: false })
    );
    const record = async (elapsedMs: number) => {
      nowSpy.mockReturnValue(1000);
      await act(async () => {
        await result.current.handlePressIn();
      });
      const hintWhileRecording = result.current.hintText;
      nowSpy.mockReturnValue(1000 + elapsedMs);
      await act(async () => {
        await result.current.handlePressOut();
      });
      return hintWhileRecording;
    };

    await record(50);
    expect(result.current.hintText).toBe(HINT);
    expect(await record(1500)).toBe(HINT);
    expect(result.current.recordedUri).not.toBeNull();
    expect(result.current.hintText).toBeNull();

    await record(50);
    expect(result.current.hintText).toBe(HINT);
    await act(async () => {
      result.current.resetRecording();
    });
    expect(result.current.hintText).toBeNull();
    nowSpy.mockRestore();
  });
});
