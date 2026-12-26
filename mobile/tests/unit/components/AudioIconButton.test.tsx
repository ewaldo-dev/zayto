import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { AudioIconButton } from "../../../src/components/suryoye-ui/AudioIconButton";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";

jest.mock("lucide-react-native", () => ({
  Volume2: () => null,
  Square: () => null,
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

const mockTriggerSelectionHaptic = triggerSelectionHaptic as jest.MockedFunction<
  typeof triggerSelectionHaptic
>;

describe("AudioIconButton", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders a non-interactive indicator when onPress is omitted", async () => {
    const { queryByRole } = await render(<AudioIconButton playing={false} size="sm" />);
    expect(queryByRole("button")).toBeNull();
  });

  it("defaults haptic to false and triggers haptic only when opted in", async () => {
    const onPress = jest.fn();
    const { getByRole, rerender } = await render(
      <AudioIconButton onPress={onPress} accessibilityLabel="Speel" />
    );

    await fireEvent.press(getByRole("button"));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(mockTriggerSelectionHaptic).not.toHaveBeenCalled();

    await rerender(<AudioIconButton onPress={onPress} haptic accessibilityLabel="Speel" />);
    await fireEvent.press(getByRole("button"));
    expect(onPress).toHaveBeenCalledTimes(2);
    expect(mockTriggerSelectionHaptic).toHaveBeenCalledTimes(1);
  });

  it("blocks press and haptic while loading and sets busy accessibilityState", async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(
      <AudioIconButton onPress={onPress} loading haptic accessibilityLabel="Laden" />
    );

    const btn = getByRole("button");
    expect(btn.props.accessibilityState).toMatchObject({ busy: true, disabled: true });

    await fireEvent.press(btn);
    expect(onPress).not.toHaveBeenCalled();
    expect(mockTriggerSelectionHaptic).not.toHaveBeenCalled();
  });

  it("blocks press and haptic when disabled and sets disabled accessibilityState", async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(
      <AudioIconButton onPress={onPress} disabled haptic accessibilityLabel="Uit" />
    );

    const btn = getByRole("button");
    expect(btn.props.accessibilityState).toMatchObject({ disabled: true, busy: false });

    await fireEvent.press(btn);
    expect(onPress).not.toHaveBeenCalled();
    expect(mockTriggerSelectionHaptic).not.toHaveBeenCalled();
  });

  it("calls event.stopPropagation when stopPropagation is enabled", async () => {
    const onPress = jest.fn();
    const stopPropagation = jest.fn();
    const { getByRole } = await render(
      <AudioIconButton onPress={onPress} stopPropagation accessibilityLabel="Voorbeeld" />
    );

    await fireEvent.press(getByRole("button"), { stopPropagation });
    expect(stopPropagation).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
