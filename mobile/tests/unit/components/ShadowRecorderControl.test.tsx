import React from "react";
import { Platform } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { ShadowRecorderControl } from "../../../src/components/exercises/ShadowRecorderControl";
import { useShadowRecorder } from "../../../src/features/quiz/hooks/useShadowRecorder";

jest.mock("../../../src/features/quiz/hooks/useShadowRecorder", () => ({
  useShadowRecorder: jest.fn(),
}));
jest.mock("../../../src/components/exercises/ShadowComparePanel", () => ({
  ShadowComparePanel: () => null,
}));
jest.mock("../../../src/components/exercises/ShadowWebFallback", () => ({
  ShadowWebFallback: () => null,
}));

const PLAY = "Beluister uitspraak";
const SLOW = "Langzaam afspelen (0.75x)";
const PROMPT = { id: "p", audioUrl: "https://example.com/a.mp3", minRecordMs: 700 } as never;

const playNativeNormal = jest.fn();
const playNativeSlow = jest.fn();

function mockRecorder(overrides: Record<string, unknown> = {}) {
  jest.mocked(useShadowRecorder).mockReturnValue({
    isRecording: false,
    playbackPhase: "idle",
    activeNativeRate: null,
    recordedUri: null,
    permissionState: "granted",
    canAskAgain: true,
    hintText: null,
    playNativeNormal,
    playNativeSlow,
    handlePressIn: jest.fn(),
    handlePressOut: jest.fn(),
    ...overrides,
  } as never);
}

describe("ShadowRecorderControl listen row", () => {
  beforeEach(() => jest.clearAllMocks());

  test("plays both speeds and marks the slow one while it sounds", async () => {
    mockRecorder({ playbackPhase: "native", activeNativeRate: 0.75 });
    const { getByLabelText } = await render(
      <ShadowRecorderControl prompt={PROMPT} onComplete={jest.fn()} />
    );

    expect(getByLabelText(SLOW).props.accessibilityState.selected).toBe(true);
    await fireEvent.press(getByLabelText(PLAY));
    await fireEvent.press(getByLabelText(SLOW));
    expect(playNativeNormal).toHaveBeenCalledTimes(1);
    expect(playNativeSlow).toHaveBeenCalledTimes(1);
  });

  test("B6: showSlowOption=false leaves only the listen button", async () => {
    mockRecorder();
    const { getByLabelText, queryByLabelText } = await render(
      <ShadowRecorderControl prompt={PROMPT} showSlowOption={false} onComplete={jest.fn()} />
    );

    expect(getByLabelText(PLAY)).toBeTruthy();
    expect(queryByLabelText(SLOW)).toBeNull();
  });

  test("B6: the row is gone once there is a recording", async () => {
    mockRecorder({ recordedUri: "file:///mine.m4a" });
    const { queryByLabelText } = await render(
      <ShadowRecorderControl prompt={PROMPT} onComplete={jest.fn()} />
    );

    expect(queryByLabelText(PLAY)).toBeNull();
    expect(queryByLabelText(SLOW)).toBeNull();
  });

  test("B6: web keeps the listen row", async () => {
    const platform = jest.replaceProperty(Platform, "OS", "web");
    mockRecorder({ recordedUri: "file:///mine.m4a" });
    const { getByLabelText } = await render(
      <ShadowRecorderControl prompt={PROMPT} onComplete={jest.fn()} />
    );

    expect(getByLabelText(PLAY)).toBeTruthy();
    expect(getByLabelText(SLOW)).toBeTruthy();
    platform.restore();
  });
});
