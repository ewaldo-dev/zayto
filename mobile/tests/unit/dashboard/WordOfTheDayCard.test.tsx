import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { triggerImpactHaptic } from "../../../src/core/utils/hapticsUtils";
import { WordOfTheDayCard } from "../../../src/features/dashboard/components/WordOfTheDayCard";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

const mockTogglePronunciation = jest.fn();

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    togglePronunciation: (...args: unknown[]) => mockTogglePronunciation(...args),
    subscribe: () => () => {},
    getPlaybackState: () => ({ activeItemId: null, status: "idle", errorItemId: null }),
  },
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
}));

describe("WordOfTheDayCard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("toggles pronunciation with audioAltUrl without firing an extra impact haptic", async () => {
    const word = {
      ...SAMPLE_WORDS[0],
      id: "w_wotd",
      suraytLat: "bayto",
      audioUrl: "https://example.com/bayto.mp3",
      audioAltUrl: "https://example.com/bayto_alt.mp3",
    };

    const { getByLabelText } = await render(<WordOfTheDayCard word={word} />);
    await fireEvent.press(getByLabelText("Beluister uitspraak van bayto"));

    expect(mockTogglePronunciation).toHaveBeenCalledWith(
      "w_wotd",
      "https://example.com/bayto.mp3",
      1.0,
      "https://example.com/bayto_alt.mp3"
    );
    expect(triggerImpactHaptic).not.toHaveBeenCalled();
  });

  test("disables audio button when both audioUrl and audioAltUrl are missing", async () => {
    const word = {
      ...SAMPLE_WORDS[0],
      id: "w_wotd_silent",
      suraytLat: "bayto",
      audioUrl: null,
      audioAltUrl: null,
    };

    const { getByLabelText } = await render(<WordOfTheDayCard word={word} />);
    const btn = getByLabelText("Beluister uitspraak van bayto");
    expect(btn.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(btn);
    expect(mockTogglePronunciation).not.toHaveBeenCalled();
  });
});
