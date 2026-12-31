import React from "react";
import { StyleSheet, Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { IconButton, SettingsGearButton } from "@suryoye-ui";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";
import { buildSuryoyeTheme } from "../../../src/theme/colors";
import { RADII } from "../../../src/theme/tokens";

const mockCreateElement = React.createElement;
const mockText = Text;

jest.mock("lucide-react-native", () => ({
  Settings: ({ size, color }: { size?: number; color?: string }) =>
    mockCreateElement(mockText, { testID: "settings-icon" }, `${size}|${color}`),
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
}));

describe("IconButton and SettingsGearButton", () => {
  const light = buildSuryoyeTheme("light");

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("renders a square 44x44 icon button by default with 48dp hitSlop and selection haptic", async () => {
    const onPress = jest.fn();
    const { getByLabelText } = await render(
      <IconButton
        icon={<Text>X</Text>}
        onPress={onPress}
        accessibilityLabel="Filteren"
      />
    );

    const btn = getByLabelText("Filteren");
    const style = StyleSheet.flatten(btn.props.style);

    expect(style.width).toBe(44);
    expect(style.height).toBe(44);
    expect(style.borderRadius).toBe(RADII.inner);
    expect(style.borderWidth).toBe(1.5);
    expect(style.backgroundColor).toBe(light.surfaceElevated);
    expect(style.borderColor).toBe(light.inputBorder);
    expect(btn.props.hitSlop).toEqual({ top: 2, bottom: 2, left: 2, right: 2 });

    await fireEvent.press(btn);
    expect(triggerSelectionHaptic).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test("renders a round 44x44 icon button with surface and border tokens when shape='round'", async () => {
    const onPress = jest.fn();
    const { getByLabelText } = await render(
      <IconButton
        shape="round"
        icon={<Text>O</Text>}
        onPress={onPress}
        accessibilityLabel="Actie"
      />
    );

    const btn = getByLabelText("Actie");
    const style = StyleSheet.flatten(btn.props.style);

    expect(style.width).toBe(44);
    expect(style.height).toBe(44);
    expect(style.borderRadius).toBe(22);
    expect(style.borderWidth).toBe(1);
    expect(style.backgroundColor).toBe(light.surface);
    expect(style.borderColor).toBe(light.border);
    expect(btn.props.hitSlop).toEqual({ top: 2, bottom: 2, left: 2, right: 2 });

    await fireEvent.press(btn);
    expect(triggerSelectionHaptic).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test("SettingsGearButton delegates to round IconButton with single selection haptic", async () => {
    const onPress = jest.fn();
    const { getByLabelText, getByTestId } = await render(
      <SettingsGearButton onPress={onPress} />
    );

    const btn = getByLabelText("Instellingen");
    const style = StyleSheet.flatten(btn.props.style);

    expect(style.width).toBe(44);
    expect(style.height).toBe(44);
    expect(style.borderRadius).toBe(22);
    expect(style.borderWidth).toBe(1);
    expect(style.backgroundColor).toBe(light.surface);
    expect(style.borderColor).toBe(light.border);
    expect(getByTestId("settings-icon").props.children).toBe(`22|${light.textSecondary}`);

    await fireEvent.press(btn);
    expect(triggerSelectionHaptic).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
