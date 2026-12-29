import React from "react";
import { Platform, StyleSheet } from "react-native";
import * as Reanimated from "react-native-reanimated";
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

describe("ShadowRecorderControl while recording", () => {
  const MIC = "Houd ingedrukt om in te spreken";
  const CANT_SPEAK = "Kan nu niet spreken";
  const RECORDING_CAPTION = /Spreek nu in/;
  const HIDDEN = { includeHiddenElements: true };
  const onCantSpeakNow = jest.fn();

  const renderControl = () => (
    <ShadowRecorderControl prompt={PROMPT} onComplete={jest.fn()} onCantSpeakNow={onCantSpeakNow} />
  );

  /** Rerenders twice: the Reanimated mock only exposes new shared values on the next render. */
  async function renderThenRecord() {
    mockRecorder({ hintText: "Oude melding" });
    const view = await render(renderControl());
    mockRecorder({ hintText: "Oude melding", isRecording: true });
    await view.rerender(renderControl());
    await view.rerender(renderControl());
    return view;
  }

  beforeEach(() => jest.clearAllMocks());
  afterEach(() => {
    jest.restoreAllMocks();
    jest.mocked(Reanimated.useReducedMotion).mockReturnValue(false);
  });

  test("keeps the mic and the escape hatch usable while the example plays", async () => {
    const handlePressIn = jest.fn();
    mockRecorder({ playbackPhase: "native", activeNativeRate: 1, handlePressIn });
    const { getByLabelText, getByTestId } = await render(renderControl());

    await fireEvent(getByLabelText(MIC), "pressIn");
    expect(handlePressIn).toHaveBeenCalledTimes(1);
    expect(getByTestId("shadow-cant-speak").props.pointerEvents).toBe("auto");
    expect(StyleSheet.flatten(getByTestId("shadow-cant-speak").props.style).opacity).toBe(1);
    await fireEvent.press(getByLabelText(CANT_SPEAK));
    expect(onCantSpeakNow).toHaveBeenCalledTimes(1);
  });

  test("fades the other controls in place and blocks them", async () => {
    const { getByLabelText, getByTestId, queryByLabelText } = await renderThenRecord();

    for (const id of ["shadow-listen-row", "shadow-cant-speak", "shadow-idle-caption"]) {
      const { style, ...props } = getByTestId(id, HIDDEN).props;
      expect(props).toMatchObject({
        pointerEvents: "none",
        accessibilityElementsHidden: true,
        importantForAccessibility: "no-hide-descendants",
      });
      expect(StyleSheet.flatten(style).opacity).toBe(0);
      expect(StyleSheet.flatten(style).display).toBeUndefined();
    }
    for (const label of [PLAY, SLOW, CANT_SPEAK]) {
      expect(queryByLabelText(label)).toBeNull();
      const control = getByLabelText(label, HIDDEN);
      expect(control.props.accessibilityState.disabled).toBe(true);
      await fireEvent.press(control);
    }
    expect(playNativeNormal).not.toHaveBeenCalled();
    expect(playNativeSlow).not.toHaveBeenCalled();
    expect(onCantSpeakNow).not.toHaveBeenCalled();
    expect(getByLabelText(MIC)).toBeTruthy();
  });

  test("keeps the idle text as a placeholder under an unclipped recording caption", async () => {
    const { getByTestId, getByText } = await renderThenRecord();

    expect(getByText(/Zachtjes proberen/, HIDDEN)).toBeTruthy();
    expect(getByText("Oude melding", HIDDEN)).toBeTruthy();
    expect(getByText(RECORDING_CAPTION)).toBeTruthy();
    const caption = getByTestId("shadow-recording-caption");
    expect(StyleSheet.flatten(caption.props.style)).toMatchObject({
      position: "absolute",
      left: 0,
      right: 0,
    });
    expect(StyleSheet.flatten(caption.parent?.props.style).overflow).toBeUndefined();
  });

  test("cancels a pending fade-in before fading out for a quick new recording", async () => {
    const withDelay = jest.spyOn(Reanimated, "withDelay");
    const view = await renderThenRecord();
    mockRecorder();
    await view.rerender(renderControl());
    expect(withDelay).toHaveBeenLastCalledWith(250, expect.anything());

    const cancel = jest.mocked(Reanimated.cancelAnimation);
    const timing = jest.mocked(Reanimated.withTiming);
    cancel.mockClear();
    timing.mockClear();
    mockRecorder({ isRecording: true });
    await view.rerender(renderControl());

    const fadeOut = timing.mock.calls.findIndex(([, config]) => config?.duration === 120);
    expect(timing.mock.calls[fadeOut]?.[0]).toBe(0);
    // The cancel directly before the fade-out belongs to the same effect.
    const cancelOrders = cancel.mock.invocationCallOrder;
    expect(cancelOrders).toContain(timing.mock.invocationCallOrder[fadeOut] - 1);
  });

  test("switches without a fade when reduced motion is on", async () => {
    jest.mocked(Reanimated.useReducedMotion).mockReturnValue(true);
    const withDelay = jest.spyOn(Reanimated, "withDelay");
    const view = await renderThenRecord();

    expect(
      StyleSheet.flatten(view.getByTestId("shadow-listen-row", HIDDEN).props.style).opacity
    ).toBe(0);
    mockRecorder();
    await view.rerender(renderControl());

    expect(withDelay).not.toHaveBeenCalled();
    const durations = jest
      .mocked(Reanimated.withTiming)
      .mock.calls.map(([, config]) => config?.duration);
    expect(durations).not.toContain(120);
    expect(durations).not.toContain(160);
  });
});
