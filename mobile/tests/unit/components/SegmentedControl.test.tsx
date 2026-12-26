import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import * as Reanimated from "react-native-reanimated";
import { SegmentedControl } from "../../../src/components/suryoye-ui/SegmentedControl";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";
import { SURYOYE_PALETTE } from "../../../src/theme/colors";

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

const mockUseWindowDimensions = jest.fn();

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockUseWindowDimensions(),
}));

const mockTriggerSelectionHaptic = triggerSelectionHaptic as jest.MockedFunction<
  typeof triggerSelectionHaptic
>;
const mockUseReducedMotion = Reanimated.useReducedMotion as jest.MockedFunction<
  typeof Reanimated.useReducedMotion
>;
const mockWithSpring = jest.spyOn(Reanimated, "withSpring");

function mockWindow(width: number, fontScale = 1) {
  mockUseWindowDimensions.mockReturnValue({ width, height: 800, scale: 2, fontScale });
}

const OPTIONS = [
  { value: "one" as const, label: "Eerste", testID: "seg-one" },
  { value: "two" as const, label: "Tweede", testID: "seg-two" },
];

describe("SegmentedControl", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockWindow(390, 1);
    mockUseReducedMotion.mockReturnValue(false);
  });

  it("renders track variant with theme.surface background and tablist/tab semantics", async () => {
    const { getByTestId } = await render(
      <SegmentedControl testID="seg" options={OPTIONS} value="one" onChange={jest.fn()} />
    );

    const track = getByTestId("seg");
    expect(track.props.accessibilityRole).toBe("tablist");
    expect(StyleSheet.flatten(track.props.style).backgroundColor).toBe(
      SURYOYE_PALETTE.light.surface
    );

    const first = getByTestId("seg-one");
    const second = getByTestId("seg-two");
    expect(first.props.accessibilityRole).toBe("tab");
    expect(first.props.accessibilityState).toEqual({ selected: true });
    expect(second.props.accessibilityState).toEqual({ selected: false });
    expect(StyleSheet.flatten(first.props.style).backgroundColor).toBe(
      SURYOYE_PALETTE.light.primary
    );
  });

  it("renders cards variant with surfaceElevated inactive background and equal-height row", async () => {
    const { getByTestId, getByText } = await render(
      <SegmentedControl
        testID="cards"
        variant="cards"
        options={OPTIONS}
        value="one"
        onChange={jest.fn()}
      />
    );

    expect(StyleSheet.flatten(getByTestId("cards").props.style).alignItems).toBe("stretch");
    expect(StyleSheet.flatten(getByTestId("seg-two").props.style).backgroundColor).toBe(
      SURYOYE_PALETTE.light.surfaceElevated
    );
    expect(StyleSheet.flatten(getByText("Eerste").props.style).textAlign).toBe("center");
  });

  it("defaults haptic to none and ignoreReselect to true", async () => {
    const onChange = jest.fn();
    const { getByTestId } = await render(
      <SegmentedControl options={OPTIONS} value="one" onChange={onChange} />
    );

    await fireEvent.press(getByTestId("seg-one"));
    expect(onChange).not.toHaveBeenCalled();
    expect(mockTriggerSelectionHaptic).not.toHaveBeenCalled();

    await fireEvent.press(getByTestId("seg-two"));
    expect(onChange).toHaveBeenCalledWith("two");
    expect(mockTriggerSelectionHaptic).not.toHaveBeenCalled();
  });

  it("supports opt-in selection haptic and ignoreReselect=false", async () => {
    const onChange = jest.fn();
    const { getByTestId } = await render(
      <SegmentedControl
        options={OPTIONS}
        value="one"
        onChange={onChange}
        haptic="selection"
        ignoreReselect={false}
      />
    );

    await fireEvent.press(getByTestId("seg-one"));
    expect(onChange).toHaveBeenCalledWith("one");
    expect(mockTriggerSelectionHaptic).toHaveBeenCalledTimes(1);
  });

  it("uses intrinsic sizing without flex: 1 when scrollable and full-width contentContainer", async () => {
    mockWindow(360, 1);
    const { getByTestId, getByText } = await render(
      <SegmentedControl
        testID="scroll-seg"
        variant="track"
        scrollable
        responsiveStack
        options={[
          { value: "words", label: "Woordenboek", weight: 1.32, testID: "tab-words" },
          { value: "readings", label: "Verhalen", weight: 0.94, testID: "tab-readings" },
        ]}
        value="words"
        onChange={jest.fn()}
      />
    );

    const scrollView = getByTestId("scroll-seg-scroll");
    const contentStyle = StyleSheet.flatten(scrollView.props.contentContainerStyle);
    expect(contentStyle.minWidth).toBe("100%");
    expect(contentStyle.flexGrow).toBe(1);

    const wordsStyle = StyleSheet.flatten(getByTestId("tab-words").props.style);
    expect(wordsStyle.flexDirection).toBe("column");
    expect(wordsStyle.flexGrow).toBe(1.32);
    expect(wordsStyle.flexShrink).toBe(0);
    expect(wordsStyle.flexBasis).toBe("auto");
    expect(wordsStyle.flex).toBeUndefined();
    expect(getByText("Woordenboek").props.numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(getByText("Woordenboek").props.style).flexShrink).toBeUndefined();
  });

  it("switches responsiveStack to row on wide screens and column on enlarged fontScale", async () => {
    mockWindow(768, 1);
    const { getByTestId, rerender } = await render(
      <SegmentedControl
        variant="track"
        scrollable
        responsiveStack
        options={OPTIONS}
        value="one"
        onChange={jest.fn()}
      />
    );
    expect(StyleSheet.flatten(getByTestId("seg-one").props.style).flexDirection).toBe("row");

    mockWindow(768, 1.3);
    await rerender(
      <SegmentedControl
        variant="track"
        scrollable
        responsiveStack
        options={OPTIONS}
        value="one"
        onChange={jest.fn()}
      />
    );
    expect(StyleSheet.flatten(getByTestId("seg-one").props.style).flexDirection).toBe("column");
  });

  it("handles animated sliding-pill frame-1 fallback, border-safe width, gap: 0, and invalid value", async () => {
    const { getByTestId, queryByTestId, rerender } = await render(
      <SegmentedControl
        testID="anim"
        variant="track"
        size="sm"
        animated
        options={OPTIONS}
        value="two"
        onChange={jest.fn()}
      />
    );

    const track = getByTestId("anim");
    expect(StyleSheet.flatten(track.props.style).gap).toBe(0);
    expect(queryByTestId("anim-pill")).toBeNull();
    // Frame-1 static fallback keeps active text readable before onLayout.
    expect(StyleSheet.flatten(getByTestId("seg-two").props.style).backgroundColor).toBe(
      SURYOYE_PALETTE.light.primary
    );
    // Initial mount on index 1 should not trigger a spring animation.
    expect(mockWithSpring).not.toHaveBeenCalled();

    // 208px total - 2px border - 6px padding = 200px / 2 = 100px per segment.
    await fireEvent(track, "layout", { nativeEvent: { layout: { width: 208 } } });
    const pill = getByTestId("anim-pill");
    const pillStyle = StyleSheet.flatten(pill.props.style);
    expect(pillStyle.width).toBe(100);
    expect(pillStyle.left).toBe(3);
    expect(pillStyle.top).toBe(3);
    expect(pillStyle.bottom).toBe(3);
    expect(pillStyle.transform).toEqual([{ translateX: 100 }]);
    expect(StyleSheet.flatten(getByTestId("seg-two").props.style).backgroundColor).toBeUndefined();

    // Changing value animates with spring when reduced motion is false.
    await rerender(
      <SegmentedControl
        testID="anim"
        variant="track"
        size="sm"
        animated
        options={OPTIONS}
        value="one"
        onChange={jest.fn()}
      />
    );
    expect(mockWithSpring).toHaveBeenCalledTimes(1);

    // Invalid value hides the pill.
    await rerender(
      <SegmentedControl
        testID="anim"
        variant="track"
        size="sm"
        animated
        options={OPTIONS}
        value={"missing" as "one"}
        onChange={jest.fn()}
      />
    );
    expect(queryByTestId("anim-pill")).toBeNull();
  });

  it("skips spring animation when reduced motion is enabled", async () => {
    mockUseReducedMotion.mockReturnValue(true);
    const { getByTestId, rerender } = await render(
      <SegmentedControl
        testID="anim-rm"
        variant="track"
        size="sm"
        animated
        options={OPTIONS}
        value="one"
        onChange={jest.fn()}
      />
    );

    await fireEvent(getByTestId("anim-rm"), "layout", { nativeEvent: { layout: { width: 208 } } });
    await rerender(
      <SegmentedControl
        testID="anim-rm"
        variant="track"
        size="sm"
        animated
        options={OPTIONS}
        value="two"
        onChange={jest.fn()}
      />
    );
    expect(mockWithSpring).not.toHaveBeenCalled();
  });
});
