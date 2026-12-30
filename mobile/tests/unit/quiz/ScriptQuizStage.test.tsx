import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import {
  ScriptQuizQuestionModel,
  ScriptQuizStage,
} from "../../../src/features/quiz/components/ScriptQuizStage";

const mockPlayPronunciation = jest.fn();
const mockSelectionHaptic = jest.fn();
const mockIdleState = { activeItemId: null, status: "idle", errorItemId: null };

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    playPronunciation: (...args: unknown[]) => mockPlayPronunciation(...args),
    subscribe: () => () => {},
    getPlaybackState: () => mockIdleState,
    getPlaybackRate: () => 1,
  },
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: (...args: unknown[]) => mockSelectionHaptic(...args),
}));

const sampleAudioQuestion: ScriptQuizQuestionModel = {
  id: "q_audio_1",
  type: "audio_to_serto",
  promptTitleNl: "Luister en kies de juiste letter",
  promptSerto: "ܐ",
  audioUrl: "https://example.com/olaf.mp3",
  audioAltUrl: null,
  options: [
    { id: "opt_1", label: "ܐ", isSerto: true },
    { id: "opt_2", label: "ܒ", isSerto: true },
  ],
  correctOptionId: "opt_1",
};

describe("ScriptQuizStage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders HERKANSING pill and both listening speeds in lesson mode with single-owner audio haptic", async () => {
    const onSelectOption = jest.fn();
    const { getByText, getByLabelText } = await render(
      <ScriptQuizStage
        question={sampleAudioQuestion}
        isRetry
        selectedId={null}
        onSelectOption={onSelectOption}
      />
    );

    expect(getByText("HERKANSING")).toBeTruthy();
    expect(getByText("Langzaam afspelen")).toBeTruthy();

    await fireEvent.press(getByLabelText("Beluister uitspraak"));
    await fireEvent.press(getByLabelText("Langzaam afspelen"));
    const url = "https://example.com/olaf.mp3";
    expect(mockPlayPronunciation.mock.calls).toEqual([
      ["q_audio_1", url, 1, null],
      ["q_audio_1", url, 0.75, null],
    ]);
    expect(mockSelectionHaptic).not.toHaveBeenCalled();
  });

  it("enforces anti-cheat invariants in examMode (selectable=false, no retry badge, no correctness leak)", async () => {
    const onSelectOption = jest.fn();
    const onPlayAudio = jest.fn();
    const { getByText, getAllByText, queryByText, getByLabelText } = await render(
      <ScriptQuizStage
        question={sampleAudioQuestion}
        isRetry
        selectedId="opt_2"
        examMode
        onSelectOption={onSelectOption}
        onPlayAudio={onPlayAudio}
      />
    );

    expect(queryByText("HERKANSING")).toBeNull();
    expect(queryByText("Langzaam afspelen")).toBeNull();
    expect(getByText("Luister en kies de juiste letter").props.selectable).toBe(false);
    expect(getByText("Opnieuw afspelen").props.selectable).toBe(false);
    for (const node of getAllByText("\u2009ܐ\u2009")) {
      expect(node.props.selectable).toBe(false);
    }
    expect(getByText("\u2009ܒ\u2009").props.selectable).toBe(false);

    const audioBtn = getByLabelText("Opnieuw afspelen");
    expect(audioBtn.props.hitSlop).toBe(8);
    expect(StyleSheet.flatten(audioBtn.props.style).minHeight).toBeGreaterThanOrEqual(44);
    await fireEvent.press(audioBtn);
    expect(onPlayAudio).toHaveBeenCalledTimes(1);
    expect(mockPlayPronunciation).not.toHaveBeenCalled();
    expect(mockSelectionHaptic).not.toHaveBeenCalled();

    // Selecting an option still works even when selectedId was passed in examMode
    await fireEvent.press(getByText("\u2009ܒ\u2009"));
    expect(onSelectOption).toHaveBeenCalledWith("opt_2");
  });
});
