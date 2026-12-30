import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import {
  QuizOptionItem,
  QuizOptionList,
} from "../../../src/features/quiz/components/QuizOptionList";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";
import { padSertoText, SURAYT_FONTS } from "../../../src/theme/typography";

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

const LONG_DUTCH_OPTION =
  "Met het vliegtuig van Amsterdam naar Diyarbakir en per auto langs klooster Zafaran";

const LATIN_OPTIONS: QuizOptionItem[] = [
  { id: "opt-1", labelPrimary: LONG_DUTCH_OPTION, isCorrect: true },
  { id: "opt-2", labelPrimary: "Met de trein vanuit Berlijn rechtstreeks", isCorrect: false },
];

const SERTO_OPTIONS: QuizOptionItem[] = [
  { id: "s-1", labelPrimary: "ܫܠܳܡܳܐ", isCorrect: true },
  { id: "s-2", labelPrimary: "ܒܰܝܬܳܐ", isCorrect: false },
];

describe("QuizOptionList", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("sets button role, disabled/selected state, and omits hardcoded accessibilityLabel", async () => {
    const onSelect = jest.fn();
    const { getAllByRole, getByTestId, rerender } = await render(
      <QuizOptionList options={LATIN_OPTIONS} onSelect={onSelect} />
    );

    const buttons = getAllByRole("button");
    expect(buttons).toHaveLength(2);
    expect(buttons[0].props.accessibilityLabel).toBeUndefined();
    expect(buttons[0].props.accessibilityState).toEqual({ disabled: false, selected: false });

    // Maestro taps options by this id (scripts/verify/maestro/listening.yaml).
    await fireEvent.press(getByTestId("quiz-option-1"));
    expect(onSelect).toHaveBeenLastCalledWith(LATIN_OPTIONS[1]);

    await fireEvent.press(buttons[0]);
    expect(onSelect).toHaveBeenLastCalledWith(LATIN_OPTIONS[0]);
    expect(triggerSelectionHaptic).not.toHaveBeenCalled();

    onSelect.mockClear();
    await rerender(
      <QuizOptionList
        options={LATIN_OPTIONS}
        isAnswered
        selectedOptionId="opt-2"
        onSelect={onSelect}
      />
    );

    const answeredButtons = getAllByRole("button");
    expect(answeredButtons[0].props.accessibilityState).toEqual({
      disabled: true,
      selected: false,
    });
    expect(answeredButtons[1].props.accessibilityState).toEqual({
      disabled: true,
      selected: true,
    });
    await fireEvent.press(answeredButtons[0]);
    expect(onSelect).not.toHaveBeenCalled();
  });

  test("keeps options interactive and omits disabled state in examMode", async () => {
    const onSelect = jest.fn();
    const { getAllByRole } = await render(
      <QuizOptionList
        options={LATIN_OPTIONS}
        isAnswered
        selectedOptionId="opt-1"
        examMode
        onSelect={onSelect}
      />
    );

    const buttons = getAllByRole("button");
    expect(buttons[0].props.accessibilityState).toEqual({ disabled: false, selected: true });
    await fireEvent.press(buttons[0]);
    expect(onSelect).toHaveBeenCalledWith(LATIN_OPTIONS[0]);
  });

  test("wraps long Dutch options with lineHeight 22 and protects Serto lineHeight 38", async () => {
    const { getByText, rerender } = await render(
      <QuizOptionList options={LATIN_OPTIONS} onSelect={jest.fn()} />
    );

    const dutchText = getByText(LONG_DUTCH_OPTION);
    expect(dutchText.props.numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(dutchText.props.style)).toMatchObject({
      fontFamily: SURAYT_FONTS.latinBold,
      fontSize: 16,
      lineHeight: 22,
      flexShrink: 1,
      minWidth: 0,
    });

    await rerender(<QuizOptionList options={SERTO_OPTIONS} onSelect={jest.fn()} />);

    const sertoText = getByText(padSertoText("ܫܠܳܡܳܐ"));
    expect(StyleSheet.flatten(sertoText.props.style)).toMatchObject({
      fontFamily: SURAYT_FONTS.sertoRegular,
      fontSize: 24,
      lineHeight: 38,
      includeFontPadding: true,
      writingDirection: "rtl",
    });
  });
});
