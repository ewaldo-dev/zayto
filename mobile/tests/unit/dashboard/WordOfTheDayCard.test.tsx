import React from "react";
import { fireEvent, render, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { triggerImpactHaptic } from "../../../src/core/utils/hapticsUtils";
import { WordOfTheDayCard } from "../../../src/features/dashboard/components/WordOfTheDayCard";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";
import { SURYOYE_PALETTE } from "../../../src/theme/colors";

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

  test("shares the plain card shell of the other Start cards", async () => {
    const { toJSON } = await render(<WordOfTheDayCard word={SAMPLE_WORDS[0]} />);
    const style = StyleSheet.flatten(toJSON()?.props.style);
    expect(style).toMatchObject({
      borderRadius: 16,
      borderWidth: 1,
      borderColor: SURYOYE_PALETTE.light.border,
    });
    expect(style.borderLeftWidth).toBeUndefined();
  });

  test("lets translation and root wrap in full", async () => {
    const word = {
      ...SAMPLE_WORDS[0],
      translationNl: "het huis van mijn opa",
      rootRadicals: "byt",
    };
    const { getByText } = await render(<WordOfTheDayCard word={word} />);

    expect(getByText("het huis van mijn opa").props.numberOfLines).toBeUndefined();
    expect(getByText("Wortel: byt").props.numberOfLines).toBeUndefined();
  });

  test("centres the audio button beside the whole word block", async () => {
    const word = { ...SAMPLE_WORDS[0], translationNl: "huis" };
    const { getByTestId } = await render(<WordOfTheDayCard word={word} />);

    const block = getByTestId("word-of-the-day-block");
    expect(within(block).getByText("huis")).toBeTruthy();
    expect(StyleSheet.flatten(block.parent?.props.style)).toMatchObject({
      flexDirection: "row",
      alignItems: "center",
    });
  });
});
