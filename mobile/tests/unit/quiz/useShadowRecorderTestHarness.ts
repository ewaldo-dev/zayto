import { Platform } from "react-native";
import type { AudioSettlementReason, PlayPronunciationOptions } from "../../../src/engine/audio";
import type { ShadowPrompt } from "../../../src/features/quiz/model/shadowPrompt";

export type StatusListener = (status: {
  didJustFinish?: boolean;
  error?: string | null;
  playbackState?: string;
  mediaServicesDidReset?: boolean;
}) => void;

export const BASE_PROMPT: ShadowPrompt = {
  id: "speak_letter_1",
  audioUrl: "https://textbook.surayt.com/audio/olaf.mp3",
  minRecordMs: 160,
};

export function createDeferred<T = void>() {
  let resolve!: (val: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

const mockSubRemove = jest.fn();

const mockPlayer = {
  play: jest.fn(),
  pause: jest.fn(),
  remove: jest.fn(),
  addListener: jest.fn((_event: string, cb: StatusListener) => {
    shadowRecorderMocks.latestStatusListener = cb;
    return { remove: mockSubRemove };
  }),
};

export const shadowRecorderMocks = {
  deleteTempRecordingFile: jest.fn<void, [string | null | undefined]>(),
  recorder: {
    prepareToRecordAsync: jest.fn(),
    record: jest.fn(),
    stop: jest.fn(),
    uri: "file:///cache/Audio/recording-user-clip.m4a" as string | null,
  },
  subRemove: mockSubRemove,
  latestStatusListener: null as StatusListener | null,
  player: mockPlayer,
  getRecordingPermissionsAsync: jest.fn<Promise<{ granted: boolean; canAskAgain: boolean }>, []>(),
  requestRecordingPermissionsAsync: jest.fn<
    Promise<{ granted: boolean; canAskAgain: boolean }>,
    []
  >(),
  setAudioModeAsync: jest.fn<Promise<void>, [unknown]>(),
  createAudioPlayer: jest.fn<typeof mockPlayer, [string]>(() => mockPlayer),
  activeOwnerToken: null as symbol | null,
  activeOnSettled: null as ((reason: AudioSettlementReason) => void) | null,
  playPronunciation: jest.fn<
    Promise<boolean>,
    [string, string | null, number?, (string | null)?, ((() => void) | PlayPronunciationOptions)?]
  >(),
  stopOwned: jest.fn<boolean, [symbol]>((token: symbol) => {
    if (shadowRecorderMocks.activeOwnerToken !== token) {
      return false;
    }
    const cb = shadowRecorderMocks.activeOnSettled;
    shadowRecorderMocks.activeOwnerToken = null;
    shadowRecorderMocks.activeOnSettled = null;
    cb?.("stopped");
    return true;
  }),
};

export function settleMockNative(reason: AudioSettlementReason): void {
  const cb = shadowRecorderMocks.activeOnSettled;
  shadowRecorderMocks.activeOwnerToken = null;
  shadowRecorderMocks.activeOnSettled = null;
  cb?.(reason);
}

export function resetShadowRecorderMocks(): void {
  (Platform as { OS: string }).OS = "android";
  jest.clearAllMocks();
  shadowRecorderMocks.latestStatusListener = null;
  shadowRecorderMocks.activeOwnerToken = null;
  shadowRecorderMocks.activeOnSettled = null;
  shadowRecorderMocks.recorder.uri = "file:///cache/Audio/recording-user-clip.m4a";
  Object.defineProperty(shadowRecorderMocks.recorder, "uri", {
    configurable: true,
    writable: true,
    value: "file:///cache/Audio/recording-user-clip.m4a",
  });
  shadowRecorderMocks.getRecordingPermissionsAsync.mockResolvedValue({
    granted: true,
    canAskAgain: true,
  });
  shadowRecorderMocks.requestRecordingPermissionsAsync.mockResolvedValue({
    granted: true,
    canAskAgain: true,
  });
  shadowRecorderMocks.setAudioModeAsync.mockResolvedValue(undefined);
  shadowRecorderMocks.recorder.prepareToRecordAsync.mockResolvedValue(undefined);
  shadowRecorderMocks.recorder.stop.mockResolvedValue(undefined);
  shadowRecorderMocks.playPronunciation.mockImplementation(
    async (_id, _url, _rate, _altUrl, onFinishedOrOptions) => {
      if (onFinishedOrOptions && typeof onFinishedOrOptions === "object") {
        shadowRecorderMocks.activeOwnerToken = onFinishedOrOptions.ownerToken ?? null;
        shadowRecorderMocks.activeOnSettled = onFinishedOrOptions.onSettled ?? null;
      }
      return true;
    }
  );
}
