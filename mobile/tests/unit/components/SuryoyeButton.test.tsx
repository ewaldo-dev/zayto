import React from "react";
import * as ReactNative from "react-native";
import { Platform, StyleSheet } from "react-native";
import { ArrowLeft, ArrowRight } from "lucide-react-native";
import { fireEvent, render } from "@testing-library/react-native";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "../../../src/core/utils/hapticsUtils";
import { SuryoyeButton, SuryoyeButtonVariant } from "@suryoye-ui";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme, ThemeMode } from "../../../src/theme/colors";
import { contrastRatio } from "../../helpers/contrast";

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

const mockIcon = jest.fn((_name: string, _props: { color?: string; size?: number }) => null);
jest.mock("lucide-react-native", () => ({
  ArrowLeft: (props: { color?: string; size?: number }) => mockIcon("leading", props),
  ArrowRight: (props: { color?: string; size?: number }) => mockIcon("trailing", props),
}));

describe("SuryoyeButton", () => {
  const theme = buildSuryoyeTheme("light");

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test.each<[SuryoyeButtonVariant, string, string]>([
    ["primary", theme.primary, theme.onPrimary],
    ["secondary", theme.surfaceElevated, theme.textPrimary],
    ["growth", theme.olive, theme.onOlive],
    ["saffron", theme.saffron, theme.onSaffron],
    ["terracotta", theme.terracotta, theme.onTerracotta],
    ["error", theme.error, theme.onError],
    ["ghost", "transparent", theme.textPrimary],
  ])("renders %s variant with WCAG tokens", async (variant, expectedBg, expectedInk) => {
    const { getByRole, getByText } = await render(
      <SuryoyeButton label="Actie" variant={variant} onPress={jest.fn()} />
    );

    const button = getByRole("button");
    const buttonStyle = StyleSheet.flatten(button.props.style) as {
      backgroundColor?: string;
      minHeight?: number;
    };
    const labelText = getByText("Actie");
    const labelStyle = StyleSheet.flatten(labelText.props.style) as {
      color?: string;
      lineHeight?: number;
      includeFontPadding?: boolean;
      textAlignVertical?: string;
    };

    expect(buttonStyle.backgroundColor).toBe(expectedBg);
    expect(buttonStyle.minHeight).toBe(48);
    expect(labelStyle.color).toBe(expectedInk);
    expect(labelStyle.lineHeight).toBe(20);
    expect(labelStyle.includeFontPadding).toBe(false);
    expect(labelStyle.textAlignVertical).toBe("center");
    expect(labelText.props.textBreakStrategy).toBe("simple");
  });

  test("supports custom style override, icon, and trailingIcon", async () => {
    const { getByRole, getByTestId } = await render(
      <SuryoyeButton
        testID="verder-btn"
        label="Verder"
        variant="saffron"
        style={{ flex: 1 }}
        icon={ArrowLeft}
        trailingIcon={ArrowRight}
        onPress={jest.fn()}
      />
    );

    const buttonStyle = StyleSheet.flatten(getByRole("button").props.style) as { flex?: number };
    expect(buttonStyle.flex).toBe(1);
    const iconWrapStyle = StyleSheet.flatten(getByTestId("verder-btn-icon-wrap").props.style) as {
      flexShrink?: number;
      alignItems?: string;
      justifyContent?: string;
    };
    const trailingWrapStyle = StyleSheet.flatten(
      getByTestId("verder-btn-trailing-icon-wrap").props.style
    ) as {
      flexShrink?: number;
      alignItems?: string;
      justifyContent?: string;
    };
    expect(iconWrapStyle).toMatchObject({
      flexShrink: 0,
      alignItems: "center",
      justifyContent: "center",
    });
    expect(trailingWrapStyle).toMatchObject({
      flexShrink: 0,
      alignItems: "center",
      justifyContent: "center",
    });
  });

  test.each<SuryoyeButtonVariant>([
    "primary",
    "secondary",
    "growth",
    "saffron",
    "terracotta",
    "error",
    "ghost",
  ])("gives both %s icons the ink of the label, also while disabled", async (variant) => {
    for (const [disabled, size, iconSize] of [
      [false, "md", 17],
      [true, "sm", 15],
    ] as const) {
      mockIcon.mockClear();
      const { getByText, unmount } = await render(
        <SuryoyeButton
          label="Actie"
          variant={variant}
          size={size}
          disabled={disabled}
          icon={ArrowLeft}
          trailingIcon={ArrowRight}
          onPress={jest.fn()}
        />
      );
      const { color } = StyleSheet.flatten(getByText("Actie").props.style);
      for (const name of ["leading", "trailing"]) {
        expect(mockIcon).toHaveBeenCalledWith(name, { size: iconSize, color });
      }
      await unmount();
    }
  });

  test("uses a proportional line height for both sizes", async () => {
    const { getByText } = await render(
      <>
        <SuryoyeButton label="Normaal" onPress={jest.fn()} />
        <SuryoyeButton label="Klein" size="sm" onPress={jest.fn()} />
      </>
    );
    expect(StyleSheet.flatten(getByText("Normaal").props.style).lineHeight).toBe(20);
    expect(StyleSheet.flatten(getByText("Klein").props.style).lineHeight).toBe(18);
  });

  describe.each<ThemeMode>(["light", "dark"])("disabled tokens (%s mode)", (mode) => {
    const modeTheme = buildSuryoyeTheme(mode);

    beforeEach(() => useAppStore.setState({ themeMode: mode }));
    afterEach(() => useAppStore.setState({ themeMode: "light" }));

    test.each<SuryoyeButtonVariant>(["primary", "growth", "saffron", "terracotta", "error"])(
      "keeps the label of a disabled %s button readable",
      async (variant) => {
        const { getByRole, getByText } = await render(
          <SuryoyeButton label="Actie" variant={variant} disabled onPress={jest.fn()} />
        );
        const surface = StyleSheet.flatten(getByRole("button").props.style).backgroundColor;
        const ink = StyleSheet.flatten(getByText("Actie").props.style).color;

        expect(surface).toBe(modeTheme.disabledSurface);
        expect(ink).toBe(modeTheme.textMuted);
        expect(contrastRatio(String(ink), String(surface))).toBeGreaterThanOrEqual(4.5);
      }
    );

    test.each<SuryoyeButtonVariant>(["secondary", "ghost"])(
      "keeps a disabled %s button distinct from the enabled one",
      async (variant) => {
        const { getByRole, getByText, rerender } = await render(
          <SuryoyeButton label="Actie" variant={variant} onPress={jest.fn()} />
        );
        const enabledBorder = StyleSheet.flatten(getByRole("button").props.style).borderColor;
        const enabledInk = StyleSheet.flatten(getByText("Actie").props.style).color;

        await rerender(
          <SuryoyeButton label="Actie" variant={variant} disabled onPress={jest.fn()} />
        );
        const button = StyleSheet.flatten(getByRole("button").props.style);
        const ink = StyleSheet.flatten(getByText("Actie").props.style).color;

        expect(button.backgroundColor).toBe(modeTheme.disabledSurface);
        expect(ink).toBe(modeTheme.disabledText);
        expect(ink).not.toBe(enabledInk);
        if (variant === "secondary") {
          expect(button.borderColor).toBe(modeTheme.border);
          expect(button.borderColor).not.toBe(enabledBorder);
        }
      }
    );
  });

  test("uses the natural line height on Android with enlarged system fonts", async () => {
    const originalOs = Platform.OS;
    const dimensions = jest
      .spyOn(ReactNative, "useWindowDimensions")
      .mockReturnValue({ width: 360, height: 800, scale: 3, fontScale: 1.5 });
    const lineHeight = (node: { props: { style?: unknown } }) =>
      (StyleSheet.flatten(node.props.style as never) as { lineHeight?: number }).lineHeight;
    try {
      (Platform as { OS: string }).OS = "android";
      const android = await render(<SuryoyeButton label="Voortgang" onPress={jest.fn()} />);
      expect(lineHeight(android.getByText("Voortgang"))).toBeUndefined();
      await android.unmount();

      (Platform as { OS: string }).OS = "ios";
      const ios = await render(<SuryoyeButton label="Voortgang" onPress={jest.fn()} />);
      expect(lineHeight(ios.getByText("Voortgang"))).toBe(20);
    } finally {
      (Platform as { OS: string }).OS = originalOs;
      dimensions.mockRestore();
    }
  });

  test("blocks presses and exposes disabled/busy accessibility states", async () => {
    const onPress = jest.fn();
    const { getByRole, rerender } = await render(
      <SuryoyeButton
        label="Verstuur"
        disabled
        accessibilityHint="Nog niet beschikbaar"
        onPress={onPress}
      />
    );

    const disabledBtn = getByRole("button");
    expect(disabledBtn.props.accessibilityState).toEqual({ disabled: true, busy: false });
    expect(disabledBtn.props.accessibilityHint).toBe("Nog niet beschikbaar");
    await fireEvent.press(disabledBtn);
    expect(onPress).not.toHaveBeenCalled();

    await rerender(<SuryoyeButton label="Verstuur" loading onPress={onPress} />);
    const loadingBtn = getByRole("button");
    expect(loadingBtn.props.accessibilityState).toEqual({ disabled: true, busy: true });
    await fireEvent.press(loadingBtn);
    expect(onPress).not.toHaveBeenCalled();
  });

  test("does not trigger haptics by default and triggers configured haptic mode only", async () => {
    const onPress = jest.fn();
    const { getByRole, rerender } = await render(<SuryoyeButton label="Test" onPress={onPress} />);

    await fireEvent.press(getByRole("button"));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(triggerImpactHaptic).not.toHaveBeenCalled();
    expect(triggerSelectionHaptic).not.toHaveBeenCalled();
    expect(triggerNotificationHaptic).not.toHaveBeenCalled();

    await rerender(<SuryoyeButton label="Test" haptic="none" onPress={onPress} />);
    await fireEvent.press(getByRole("button"));
    expect(triggerImpactHaptic).not.toHaveBeenCalled();

    await rerender(<SuryoyeButton label="Test" haptic="impact" onPress={onPress} />);
    await fireEvent.press(getByRole("button"));
    expect(triggerImpactHaptic).toHaveBeenCalledTimes(1);

    await rerender(<SuryoyeButton label="Test" haptic="selection" onPress={onPress} />);
    await fireEvent.press(getByRole("button"));
    expect(triggerSelectionHaptic).toHaveBeenCalledTimes(1);

    await rerender(<SuryoyeButton label="Test" haptic="success" onPress={onPress} />);
    await fireEvent.press(getByRole("button"));
    expect(triggerNotificationHaptic).toHaveBeenCalledWith("success");
  });

  test("renders error variant with dark mode WCAG tokens", async () => {
    const darkTheme = buildSuryoyeTheme("dark");
    useAppStore.setState({ themeMode: "dark" });
    const { getByRole, getByText, unmount } = await render(
      <SuryoyeButton label="Wis" variant="error" onPress={jest.fn()} />
    );
    try {
      const buttonStyle = StyleSheet.flatten(getByRole("button").props.style) as {
        backgroundColor?: string;
      };
      const labelStyle = StyleSheet.flatten(getByText("Wis").props.style) as { color?: string };
      expect(buttonStyle.backgroundColor).toBe(darkTheme.error);
      expect(labelStyle.color).toBe(darkTheme.onError);
    } finally {
      await unmount();
      useAppStore.setState({ themeMode: "light" });
    }
  });
});
