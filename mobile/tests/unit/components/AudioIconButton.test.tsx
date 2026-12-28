import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { AudioIconButton } from "@suryoye-ui";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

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
    useAppStore.setState({ themeMode: "light" });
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

  it("blocks press and haptic when disabled and uses WCAG disabled tokens", async () => {
    const theme = buildSuryoyeTheme("light");
    const onPress = jest.fn();
    const { getByRole } = await render(
      <AudioIconButton onPress={onPress} disabled haptic accessibilityLabel="Uit" />
    );

    const btn = getByRole("button");
    expect(btn.props.accessibilityState).toMatchObject({ disabled: true, busy: false });
    expect(StyleSheet.flatten(btn.props.style)).toMatchObject({
      backgroundColor: theme.disabledSurface,
      borderColor: theme.border,
      borderWidth: 1,
      opacity: 1,
    });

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

  it("uses xl (48) and hero (64) dimensions with zero default hitSlop", async () => {
    const { getByRole, rerender } = await render(
      <AudioIconButton size="xl" onPress={jest.fn()} />
    );
    const xlBtn = getByRole("button");
    expect(StyleSheet.flatten(xlBtn.props.style)).toMatchObject({
      width: 48,
      height: 48,
      borderRadius: 24,
    });
    expect(xlBtn.props.hitSlop).toBe(0);

    await rerender(<AudioIconButton size="hero" onPress={jest.fn()} />);
    const heroBtn = getByRole("button");
    expect(StyleSheet.flatten(heroBtn.props.style)).toMatchObject({
      width: 64,
      height: 64,
      borderRadius: 32,
    });
    expect(heroBtn.props.hitSlop).toBe(0);
  });

  it.each(["light", "dark"] as const)(
    "applies solid idle/playing tokens and solid loading spinner color in %s mode",
    async (mode) => {
      useAppStore.setState({ themeMode: mode });
      const theme = buildSuryoyeTheme(mode);

      const { getByRole, rerender } = await render(
        <AudioIconButton variant="solid" onPress={jest.fn()} />
      );
      expect(StyleSheet.flatten(getByRole("button").props.style)).toMatchObject({
        backgroundColor: theme.primary,
      });

      await rerender(<AudioIconButton variant="solid" loading onPress={jest.fn()} />);
      const loadingBtn = getByRole("button");
      const findSpinnerColor = (node: unknown): string | undefined => {
        if (!node || typeof node === "string") return undefined;
        const el = node as { type?: unknown; props?: { color?: string }; children?: unknown[] };
        if (el.type === "ActivityIndicator") return el.props?.color;
        for (const child of el.children ?? []) {
          const found = findSpinnerColor(child);
          if (found) return found;
        }
        return undefined;
      };
      expect(findSpinnerColor(loadingBtn)).toBe(theme.onPrimary);

      await rerender(<AudioIconButton variant="solid" playing onPress={jest.fn()} />);
      expect(StyleSheet.flatten(getByRole("button").props.style)).toMatchObject({
        backgroundColor: theme.olive,
      });
    }
  );

  it("gives playing precedence over disabled so active playback never turns gray", async () => {
    const theme = buildSuryoyeTheme("light");
    const { getByRole } = await render(
      <AudioIconButton variant="solid" playing disabled onPress={jest.fn()} />
    );
    const btn = getByRole("button");
    expect(StyleSheet.flatten(btn.props.style)).toMatchObject({
      backgroundColor: theme.olive,
    });
  });

  it("renders paused state uniformly across soft and solid variants", async () => {
    const theme = buildSuryoyeTheme("light");
    const { getByRole, rerender } = await render(
      <AudioIconButton variant="soft" paused onPress={jest.fn()} />
    );
    const softBtn = getByRole("button");
    expect(softBtn.props.accessibilityLabel).toBe("Hervat audio");
    expect(StyleSheet.flatten(softBtn.props.style)).toMatchObject({
      backgroundColor: theme.primarySoft,
      borderColor: theme.primary,
      borderWidth: 1,
    });

    await rerender(<AudioIconButton variant="solid" paused onPress={jest.fn()} />);
    const solidBtn = getByRole("button");
    expect(solidBtn.props.accessibilityLabel).toBe("Hervat audio");
    expect(StyleSheet.flatten(solidBtn.props.style)).toMatchObject({
      backgroundColor: theme.primarySoft,
      borderColor: theme.primary,
      borderWidth: 1,
    });
  });

  it("uses 'Pauzeer audio' default label when playing with playingIcon='pause'", async () => {
    const { getByRole, rerender } = await render(
      <AudioIconButton playing playingIcon="pause" onPress={jest.fn()} />
    );
    expect(getByRole("button").props.accessibilityLabel).toBe("Pauzeer audio");

    await rerender(<AudioIconButton playing playingIcon="stop" onPress={jest.fn()} />);
    expect(getByRole("button").props.accessibilityLabel).toBe("Stop audio");
  });
});
