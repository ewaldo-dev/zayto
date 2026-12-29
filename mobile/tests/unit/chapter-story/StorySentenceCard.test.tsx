import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";
import { StorySentenceCard } from "../../../src/features/chapter-story/components/StorySentenceCard";
import type { StorySentenceViewModel } from "../../../src/features/chapter-story/model/chapterStoryModel";

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
}));

const MOCK_MODEL: StorySentenceViewModel = {
  sentence: {
    id: "s_1",
    translationNl: "Hallo wereld",
    audioUrl: "https://example.com/s1.mp3",
  },
  sertoTokens: [],
  latinTokens: [{ text: "Shlomo", isWord: true, gloss: null, isUnknownCore: false }],
  sentenceGlosses: [],
} as unknown as StorySentenceViewModel;

describe("StorySentenceCard audio button", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("triggers haptic only on pause/resume, not on fresh play", async () => {
    const onPressPlay = jest.fn();
    const baseProps = {
      index: 0,
      model: MOCK_MODEL,
      scriptMode: "latin" as const,
      isLoadingAudio: false,
      isSentenceNlVisible: false,
      canToggleNl: false,
      canOpenSentenceHelp: false,
      onLayoutY: jest.fn(),
      onPressPlay,
      onToggleNl: jest.fn(),
      onPressWordGloss: jest.fn(),
    };

    const { getByLabelText, rerender } = await render(
      <StorySentenceCard {...baseProps} isPlayingAudio={false} isPausedAudio={false} />
    );

    await fireEvent.press(getByLabelText("Speel zin 1"));
    expect(onPressPlay).toHaveBeenCalledWith(0);
    expect(triggerSelectionHaptic).not.toHaveBeenCalled();

    await rerender(
      <StorySentenceCard {...baseProps} isPlayingAudio={true} isPausedAudio={false} />
    );
    await fireEvent.press(getByLabelText("Pauzeer zin 1"));
    expect(onPressPlay).toHaveBeenCalledTimes(2);
    expect(triggerSelectionHaptic).toHaveBeenCalledTimes(1);

    await rerender(
      <StorySentenceCard {...baseProps} isPlayingAudio={false} isPausedAudio={true} />
    );
    await fireEvent.press(getByLabelText("Hervat zin 1"));
    expect(onPressPlay).toHaveBeenCalledTimes(3);
    expect(triggerSelectionHaptic).toHaveBeenCalledTimes(2);
  });

  test("announces loading instead of a pause action", async () => {
    const { getByLabelText } = await render(
      <StorySentenceCard
        index={0}
        model={MOCK_MODEL}
        scriptMode="latin"
        isPlayingAudio={false}
        isPausedAudio={false}
        isLoadingAudio
        isSentenceNlVisible={false}
        canToggleNl={false}
        canOpenSentenceHelp={false}
        onLayoutY={jest.fn()}
        onPressPlay={jest.fn()}
        onToggleNl={jest.fn()}
        onPressWordGloss={jest.fn()}
      />
    );
    expect(getByLabelText("Zin 1 wordt geladen")).toBeTruthy();
  });
});
