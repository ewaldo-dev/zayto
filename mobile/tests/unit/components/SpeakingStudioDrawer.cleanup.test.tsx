import React from "react";
import { act, fireEvent, render } from "@testing-library/react-native";
import { SpeakingStudioCard } from "../../../src/components/exercises/SpeakingStudioCard";
import {
  BASE_PROMPT,
  resetShadowRecorderMocks,
  shadowRecorderMocks,
} from "../quiz/useShadowRecorderTestHarness";

jest.mock("expo-audio", () => {
  const { shadowRecorderMocks: mocks } = jest.requireActual("../quiz/useShadowRecorderTestHarness");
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
  const { shadowRecorderMocks: mocks } = jest.requireActual("../quiz/useShadowRecorderTestHarness");
  return {
    deleteTempRecordingFile: (uri: string | null | undefined) => mocks.deleteTempRecordingFile(uri),
    purgeOrphanedTempRecordings: jest.fn(),
  };
});
jest.mock("../../../src/engine/audio", () => {
  const { shadowRecorderMocks: mocks } = jest.requireActual("../quiz/useShadowRecorderTestHarness");
  return {
    suraytAudio: {
      playPronunciation: (...args: unknown[]) => mocks.playPronunciation(...args),
      stopOwned: (token: symbol) => mocks.stopOwned(token),
      subscribe: () => () => undefined,
    },
  };
});

const HEADER = "Zelf uitspreken en vergelijken";
const MIC = "Houd ingedrukt om in te spreken";
const CLIP = "file:///cache/Audio/recording-user-clip.m4a";

describe("C9: collapsing the studio with the real recorder hook", () => {
  let now = 1_000;

  beforeEach(() => {
    resetShadowRecorderMocks();
    now = 1_000;
    jest.spyOn(Date, "now").mockImplementation(() => now);
  });
  afterEach(() => jest.restoreAllMocks());

  const openStudio = async () => {
    const view = await render(<SpeakingStudioCard shadowPrompt={BASE_PROMPT} promptLabelNl="L" />);
    await fireEvent.press(view.getByText(HEADER));
    await act(async () => {});
    return view;
  };

  test("stops a running recording, deletes the clip and restores the audio mode", async () => {
    const view = await openStudio();
    await fireEvent(view.getByLabelText(MIC), "pressIn");
    await act(async () => {});
    expect(shadowRecorderMocks.recorder.record).toHaveBeenCalledTimes(1);
    expect(shadowRecorderMocks.recorder.stop).not.toHaveBeenCalled();

    await fireEvent.press(view.getByText(HEADER));
    await act(async () => {});
    expect(view.queryByLabelText(MIC)).toBeNull();
    expect(shadowRecorderMocks.recorder.stop).toHaveBeenCalledTimes(1);
    expect(shadowRecorderMocks.deleteTempRecordingFile).toHaveBeenCalledWith(CLIP);
    expect(shadowRecorderMocks.setAudioModeAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({ allowsRecording: false })
    );
  });

  test("stops native audio that this studio started", async () => {
    const view = await openStudio();
    await fireEvent.press(view.getByLabelText("Beluister uitspraak"));
    await act(async () => {});
    const token = shadowRecorderMocks.activeOwnerToken;
    expect(token).not.toBeNull();

    await fireEvent.press(view.getByText(HEADER));
    expect(shadowRecorderMocks.stopOwned).toHaveBeenCalledWith(token);
    expect(shadowRecorderMocks.activeOwnerToken).toBeNull();
  });

  test("stops the player of the learner's own clip and deletes it", async () => {
    const view = await openStudio();
    await fireEvent(view.getByLabelText(MIC), "pressIn");
    await act(async () => {});
    now += 900;
    await fireEvent(view.getByLabelText(MIC), "pressOut");
    await act(async () => {});
    await fireEvent.press(view.getByLabelText("Speel alleen jouw opname af"));
    await act(async () => {});
    expect(shadowRecorderMocks.player.play).toHaveBeenCalled();
    shadowRecorderMocks.player.remove.mockClear();

    await fireEvent.press(view.getByText(HEADER));
    await act(async () => {});
    expect(shadowRecorderMocks.player.remove).toHaveBeenCalled();
    expect(shadowRecorderMocks.deleteTempRecordingFile).toHaveBeenCalledWith(CLIP);
  });
});
