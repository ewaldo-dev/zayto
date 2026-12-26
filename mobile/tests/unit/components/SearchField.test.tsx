import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { Keyboard, StyleSheet } from "react-native";
import { SearchField } from "../../../src/components/suryoye-ui/SearchField";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";
import { RADII } from "../../../src/theme/tokens";

jest.mock("lucide-react-native", () => ({
  Search: () => null,
  X: () => null,
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

const mockTriggerSelectionHaptic = triggerSelectionHaptic as jest.MockedFunction<
  typeof triggerSelectionHaptic
>;

describe("SearchField", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({ themeMode: "light" });
  });

  it("enforces Surayt-safe input flags and defaults accessibilityLabel to placeholder", async () => {
    const { getByPlaceholderText } = await render(
      <SearchField value="" onChangeText={jest.fn()} placeholder="Zoek Nederlands of Surayt" />
    );

    const input = getByPlaceholderText("Zoek Nederlands of Surayt");
    expect(input.props.autoCapitalize).toBe("none");
    expect(input.props.autoCorrect).toBe(false);
    expect(input.props.spellCheck).toBe(false);
    expect(input.props.returnKeyType).toBe("search");
    expect(input.props.underlineColorAndroid).toBe("transparent");
    expect(input.props.accessibilityLabel).toBe("Zoek Nederlands of Surayt");
  });

  it("invokes onFocus, onBlur, onSubmit, and dismisses keyboard when dismissOnSubmit is true", async () => {
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    const onSubmit = jest.fn();
    const dismissSpy = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => {});

    const { getByPlaceholderText } = await render(
      <SearchField
        value="slomo"
        onChangeText={jest.fn()}
        onFocus={onFocus}
        onBlur={onBlur}
        onSubmit={onSubmit}
        dismissOnSubmit
        placeholder="Zoek..."
      />
    );

    const input = getByPlaceholderText("Zoek...");
    await fireEvent(input, "focus");
    expect(onFocus).toHaveBeenCalledTimes(1);

    await fireEvent(input, "submitEditing");
    expect(onSubmit).toHaveBeenCalledWith("slomo");
    expect(dismissSpy).toHaveBeenCalledTimes(1);

    await fireEvent(input, "blur");
    expect(onBlur).toHaveBeenCalledTimes(1);

    dismissSpy.mockRestore();
  });

  it("calls onChangeText('') then onClear() with selection haptic when clearing", async () => {
    const order: string[] = [];
    const onChangeText = jest.fn((val: string) => order.push(`change:${val}`));
    const onClear = jest.fn(() => order.push("clear"));

    const { getByLabelText } = await render(
      <SearchField
        value="bayto"
        onChangeText={onChangeText}
        onClear={onClear}
        placeholder="Zoek..."
        clearAccessibilityLabel="Zoekveld wissen"
      />
    );

    await fireEvent.press(getByLabelText("Zoekveld wissen"));
    expect(order).toEqual(["change:", "clear"]);
    expect(mockTriggerSelectionHaptic).toHaveBeenCalledTimes(1);
  });

  it("hides the clear button when value is empty", async () => {
    const { queryByLabelText } = await render(
      <SearchField value="" onChangeText={jest.fn()} placeholder="Zoek..." />
    );
    expect(queryByLabelText("Wis zoekopdracht")).toBeNull();
  });

  it.each(["light", "dark"] as const)(
    "uses a single rounded box with constant 1.5px border and oliveText focus color (%s mode)",
    async (mode) => {
      useAppStore.setState({ themeMode: mode });
      const theme = buildSuryoyeTheme(mode);
      const { getByPlaceholderText, toJSON } = await render(
        <SearchField value="" onChangeText={jest.fn()} placeholder="Zoek..." />
      );

      const getRootStyle = () => {
        const tree = toJSON();
        if (!tree) throw new Error("Expected rendered root element");
        return {
          tree,
          style: StyleSheet.flatten(tree.props.style) as {
            borderRadius?: number;
            borderWidth?: number;
            borderColor?: string;
          },
        };
      };

      const input = getByPlaceholderText("Zoek...");
      const { tree: rootBefore, style: styleBefore } = getRootStyle();

      // Single container directly wraps TextInput (no outer translucent focus-ring wrapper).
      expect(
        rootBefore.children?.some(
          (child) => typeof child === "object" && child !== null && child.type === "TextInput"
        )
      ).toBe(true);
      expect(styleBefore.borderRadius).toBe(RADII.inner);
      expect(styleBefore.borderWidth).toBe(1.5);
      expect(styleBefore.borderColor).toBe(theme.inputBorder);

      await fireEvent(input, "focus");
      const { style: styleFocused } = getRootStyle();
      expect(styleFocused.borderRadius).toBe(RADII.inner);
      expect(styleFocused.borderWidth).toBe(1.5);
      expect(styleFocused.borderColor).toBe(theme.oliveText);

      await fireEvent(input, "blur");
      const { style: styleBlurred } = getRootStyle();
      expect(styleBlurred.borderWidth).toBe(1.5);
      expect(styleBlurred.borderColor).toBe(theme.inputBorder);
    }
  );

  it("uses minHeight instead of fixed height and centers TextInput vertically for font scaling", async () => {
    const { getByPlaceholderText, toJSON } = await render(
      <SearchField value="" onChangeText={jest.fn()} placeholder="Zoek..." size="sm" />
    );

    const tree = toJSON();
    if (!tree) throw new Error("Expected rendered root element");
    const boxStyle = StyleSheet.flatten(tree.props.style) as {
      height?: number;
      minHeight?: number;
      paddingVertical?: number;
    };
    const inputStyle = StyleSheet.flatten(getByPlaceholderText("Zoek...").props.style) as {
      paddingVertical?: number;
      textAlignVertical?: string;
    };

    expect(boxStyle.height).toBeUndefined();
    expect(boxStyle.minHeight).toBe(40);
    expect(boxStyle.paddingVertical).toBe(6);
    expect(inputStyle.paddingVertical).toBe(0);
    expect(inputStyle.textAlignVertical).toBe("center");
  });
});
