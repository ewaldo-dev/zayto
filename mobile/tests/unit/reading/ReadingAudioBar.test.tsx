import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";
import { PILL_ROW_HIT_SLOP } from "@suryoye-ui";
import { ReadingAudioBar } from "../../../src/features/reading/components/ReadingAudioBar";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("lucide-react-native", () => ({
  Pause: () => null,
  Play: () => null,
  SkipBack: () => null,
  SkipForward: () => null,
  Volume2: () => null,
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
}));

describe("ReadingAudioBar", () => {
  test("renders compact active label without numberOfLines clamping or middle dots", async () => {
    const { getByText } = await render(
      <ReadingAudioBar
        activeParagraphIndex={11}
        totalParagraphs={14}
        hasPrevAudio
        hasNextAudio
        isPlaying
        isPaused={false}
        isLoading={false}
        playbackRate={1.0}
        onTogglePlay={jest.fn()}
        onPrevAudio={jest.fn()}
        onNextAudio={jest.fn()}
        onToggleSpeed={jest.fn()}
      />
    );

    const titleNode = getByText("Audio");
    const subtitleNode = getByText("Deel 12/14");
    expect(titleNode.props.numberOfLines).toBeUndefined();
    expect(subtitleNode.props.numberOfLines).toBeUndefined();
    expect(subtitleNode.props.children).not.toContain("\u00B7");
  });

  test("renders compact paused label and triggers playback controls", async () => {
    const onTogglePlay = jest.fn();
    const onPrevAudio = jest.fn();
    const onNextAudio = jest.fn();
    const onToggleSpeed = jest.fn();

    const { getByText, getByLabelText } = await render(
      <ReadingAudioBar
        activeParagraphIndex={11}
        totalParagraphs={14}
        hasPrevAudio
        hasNextAudio
        isPlaying={false}
        isPaused
        isLoading={false}
        playbackRate={0.75}
        onTogglePlay={onTogglePlay}
        onPrevAudio={onPrevAudio}
        onNextAudio={onNextAudio}
        onToggleSpeed={onToggleSpeed}
      />
    );

    const pausedSubtitle = getByText("Pauze: 12/14");
    expect(pausedSubtitle.props.numberOfLines).toBeUndefined();
    expect(pausedSubtitle.props.children).not.toContain("\u00B7");

    const speedBtn = getByLabelText("Afspeelsnelheid 0.75x, tik om te wisselen");
    expect(speedBtn.props.hitSlop).toEqual(PILL_ROW_HIT_SLOP);
    await fireEvent.press(speedBtn);
    expect(onToggleSpeed).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByLabelText("Vorige audio-alinea"));
    expect(onPrevAudio).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByLabelText("Hervat audio"));
    expect(onTogglePlay).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByLabelText("Volgende audio-alinea"));
    expect(onNextAudio).toHaveBeenCalledTimes(1);
  });

  test("marks unavailable steps as disabled without fading them below contrast", async () => {
    const { getByLabelText } = await render(
      <ReadingAudioBar
        activeParagraphIndex={0}
        totalParagraphs={3}
        hasPrevAudio={false}
        hasNextAudio
        isPlaying={false}
        isPaused={false}
        isLoading={false}
        playbackRate={1.0}
        onTogglePlay={jest.fn()}
        onPrevAudio={jest.fn()}
        onNextAudio={jest.fn()}
        onToggleSpeed={jest.fn()}
      />
    );
    const previous = getByLabelText("Vorige audio-alinea");
    expect(previous.props.accessibilityState).toMatchObject({ disabled: true });
    expect(StyleSheet.flatten(previous.props.style).opacity).toBeUndefined();
    expect(getByLabelText("Volgende audio-alinea").props.accessibilityState).toMatchObject({
      disabled: false,
    });
  });

  test.each([
    ["fresh start", {}, "Speel audio af", 0],
    ["pause", { isPlaying: true }, "Pauzeer audio", 1],
    ["resume", { isPaused: true }, "Hervat audio", 1],
    ["next part", {}, "Volgende audio-alinea", 0],
    ["previous part", {}, "Vorige audio-alinea", 0],
  ])("gives one haptic in total for %s", async (_label, state, buttonLabel, barHaptics) => {
    jest.mocked(triggerSelectionHaptic).mockClear();
    const { getByLabelText } = await render(
      <ReadingAudioBar
        activeParagraphIndex={1}
        totalParagraphs={3}
        hasPrevAudio
        hasNextAudio
        isPlaying={false}
        isLoading={false}
        playbackRate={1.0}
        onTogglePlay={jest.fn()}
        onPrevAudio={jest.fn()}
        onNextAudio={jest.fn()}
        onToggleSpeed={jest.fn()}
        {...state}
      />
    );
    const button = getByLabelText(buttonLabel);
    await fireEvent.press(button);
    expect(triggerSelectionHaptic).toHaveBeenCalledTimes(barHaptics);

    const style = StyleSheet.flatten(button.props.style);
    expect(style).toMatchObject({ width: 44, height: 44 });
    expect(button.props.hitSlop).toBeUndefined();
  });
});
