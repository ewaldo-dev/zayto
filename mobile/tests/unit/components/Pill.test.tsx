import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { Text } from "react-native";
import { Pill } from "../../../src/components/suryoye-ui/Pill";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

const mockTriggerSelectionHaptic = triggerSelectionHaptic as jest.MockedFunction<
  typeof triggerSelectionHaptic
>;

describe("Pill", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders a static pill without button role when onPress is omitted", async () => {
    const { getByText, queryByRole } = await render(<Pill label="Record 92%" tone="olive" />);
    expect(getByText("Record 92%")).toBeTruthy();
    expect(queryByRole("button")).toBeNull();
  });

  it("renders icons and supports uppercase styling", async () => {
    const { getByText } = await render(
      <Pill
        label="Herkansing"
        tone="gold"
        size="xs"
        uppercase
        leadingIcon={<Text>L</Text>}
        trailingIcon={<Text>T</Text>}
      />
    );
    expect(getByText("Herkansing")).toBeTruthy();
    expect(getByText("L")).toBeTruthy();
    expect(getByText("T")).toBeTruthy();
  });

  it("binds accessibilityRole='switch' with checked state and defaults haptic to false", async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(
      <Pill label="Geluid" accessibilityRole="switch" checked={true} onPress={onPress} />
    );

    const toggle = getByRole("switch");
    expect(toggle.props.accessibilityState).toMatchObject({ checked: true, disabled: false });
    expect(toggle.props.hitSlop).toEqual({ top: 10, bottom: 10, left: 8, right: 8 });

    await fireEvent.press(toggle);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(mockTriggerSelectionHaptic).not.toHaveBeenCalled();
  });

  it("binds filter button selected state and triggers haptic only when opted in", async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(
      <Pill label="Alleen geleerd (4)" selected={true} haptic onPress={onPress} size="md" />
    );

    const button = getByRole("button");
    expect(button.props.accessibilityState).toMatchObject({ selected: true });
    expect(button.props.hitSlop).toEqual({ top: 8, bottom: 8, left: 8, right: 8 });

    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(mockTriggerSelectionHaptic).toHaveBeenCalledTimes(1);
  });

  it("blocks press and haptic when disabled", async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(
      <Pill label="Uitgeschakeld" disabled haptic onPress={onPress} />
    );

    const button = getByRole("button");
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(mockTriggerSelectionHaptic).not.toHaveBeenCalled();
  });
});
