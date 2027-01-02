import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";
import {
  Pill,
  PILL_ICON_SIZE,
  PILL_ROW_HIT_SLOP,
  PILL_SCROLL_ROW_HIT_SLOP,
  resolvePillColors,
  type PillTone,
} from "@suryoye-ui";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";
import { buildSuryoyeTheme } from "../../../src/theme/colors";
import { SURAYT_FONTS } from "../../../src/theme/typography";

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

  it("keeps Latin digits tabular and leaves Serto labels on their own typography", async () => {
    const { getByText } = await render(
      <>
        <Pill label="4:23" />
        <Pill label="ܫܠܡܐ" />
      </>
    );
    expect(StyleSheet.flatten(getByText("4:23").props.style).fontVariant).toEqual(["tabular-nums"]);

    const serto = StyleSheet.flatten(getByText("\u2009ܫܠܡܐ\u2009").props.style);
    expect(serto).toMatchObject({
      fontFamily: SURAYT_FONTS.sertoRegular,
      fontSize: 17,
      includeFontPadding: true,
      paddingHorizontal: 2,
    });
    expect(serto.fontVariant).toBeUndefined();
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

  it("enables border by default for tone='error' and forwards selectable={false}", async () => {
    const theme = buildSuryoyeTheme("light");
    const { getByTestId, getByText } = await render(
      <Pill testID="error-pill" label="0:25" tone="error" selectable={false} />
    );

    const containerStyle = StyleSheet.flatten(getByTestId("error-pill").props.style) as {
      backgroundColor?: string;
      borderColor?: string;
      borderWidth?: number;
    };
    const labelNode = getByText("0:25");
    const labelStyle = StyleSheet.flatten(labelNode.props.style) as { color?: string };

    expect(containerStyle.backgroundColor).toBe(theme.surfaceElevated);
    expect(containerStyle.borderColor).toBe(theme.errorText);
    expect(containerStyle.borderWidth).toBe(1);
    expect(labelStyle.color).toBe(theme.errorText);
    expect(labelNode.props.selectable).toBe(false);
  });

  it("exports vertical-only PILL_ROW_HIT_SLOP and forwards it to Pressable", async () => {
    expect(PILL_ROW_HIT_SLOP).toEqual({ top: 4, bottom: 4, left: 0, right: 0 });
    const { getByRole } = await render(
      <Pill label="Latijn" size="sm" hitSlop={PILL_ROW_HIT_SLOP} onPress={jest.fn()} />
    );

    const button = getByRole("button");
    expect(button.props.hitSlop).toEqual({ top: 4, bottom: 4, left: 0, right: 0 });
  });

  it("applies minHeight 36 and minWidth 44 plus maxWidth 100% only on interactive pills", async () => {
    const { getByRole, getByTestId } = await render(
      <>
        <Pill label="4" onPress={jest.fn()} />
        <Pill testID="static-pill" label="Badge" size="xs" />
      </>
    );

    const interactive = StyleSheet.flatten(getByRole("button").props.style) as {
      minHeight?: number;
      minWidth?: number;
      maxWidth?: string;
    };
    expect(interactive.minHeight).toBe(36);
    expect(interactive.minWidth).toBe(44);
    expect(interactive.maxWidth).toBe("100%");

    const badge = StyleSheet.flatten(getByTestId("static-pill").props.style) as {
      minHeight?: number;
      minWidth?: number;
      maxWidth?: string;
    };
    expect(badge.minHeight).toBeUndefined();
    expect(badge.minWidth).toBeUndefined();
    expect(badge.maxWidth).toBe("100%");
  });

  it("forwards accessibilityHint to the interactive pill", async () => {
    const { getByRole } = await render(
      <Pill label="Beide schriften" accessibilityHint="Tik om te wisselen" onPress={jest.fn()} />
    );
    expect(getByRole("button").props.accessibilityHint).toBe("Tik om te wisselen");
  });

  it("exports PILL_SCROLL_ROW_HIT_SLOP and uses fixed borderWidth without forced alignSelf", async () => {
    expect(PILL_SCROLL_ROW_HIT_SLOP).toEqual({ top: 10, bottom: 10, left: 0, right: 0 });
    const { getByTestId } = await render(
      <Pill testID="plain-pill" label="Standaard" tone="solidPrimary" />
    );
    const style = StyleSheet.flatten(getByTestId("plain-pill").props.style) as {
      alignSelf?: string;
      borderWidth?: number;
      borderColor?: string;
    };
    expect(style.alignSelf).toBeUndefined();
    expect(style.borderWidth).toBe(1);
    expect(style.borderColor).toBe("transparent");
  });

  it("uses disabled theme tokens without opacity fading and distinguishes selected disabled", async () => {
    const theme = buildSuryoyeTheme("light");
    const { getByTestId, getByText } = await render(
      <>
        <Pill
          testID="disabled-unselected"
          label="Uit"
          tone="neutral"
          disabled
          onPress={jest.fn()}
        />
        <Pill
          testID="disabled-selected"
          label="Gekozen"
          tone="solidPrimary"
          selected
          disabled
          onPress={jest.fn()}
        />
      </>
    );

    const unselectedStyle = StyleSheet.flatten(getByTestId("disabled-unselected").props.style) as {
      backgroundColor?: string;
      borderColor?: string;
      borderWidth?: number;
      opacity?: number;
    };
    const unselectedLabel = StyleSheet.flatten(getByText("Uit").props.style) as { color?: string };
    expect(unselectedStyle.backgroundColor).toBe(theme.disabledSurface);
    expect(unselectedStyle.borderColor).toBe(theme.border);
    expect(unselectedStyle.borderWidth).toBe(1);
    expect(unselectedStyle.opacity).toBe(1);
    expect(unselectedLabel.color).toBe(theme.disabledText);

    const selectedStyle = StyleSheet.flatten(getByTestId("disabled-selected").props.style) as {
      backgroundColor?: string;
      borderColor?: string;
      borderWidth?: number;
      opacity?: number;
    };
    const selectedLabel = StyleSheet.flatten(getByText("Gekozen").props.style) as {
      color?: string;
    };
    expect(selectedStyle.backgroundColor).toBe(theme.disabledSurface);
    expect(selectedStyle.borderColor).toBe(theme.borderStrong);
    expect(selectedStyle.borderWidth).toBe(1);
    expect(selectedStyle.opacity).toBe(1);
    expect(selectedLabel.color).toBe(theme.textSecondary);
  });

  it("borders the primary tone with the same indicator token as a playing audio button", () => {
    for (const mode of ["light", "dark"] as const) {
      const theme = buildSuryoyeTheme(mode);
      expect(resolvePillColors("primary", theme)).toEqual({
        bg: theme.primarySoft,
        text: theme.primaryText,
        border: theme.primaryIndicator,
      });
    }
  });

  describe("solid score tones", () => {
    const solidTones: {
      tone: PillTone;
      fill: "success" | "terracotta" | "error";
      ink: "onSuccess" | "onTerracotta" | "onError";
    }[] = [
      { tone: "solidSuccess", fill: "success", ink: "onSuccess" },
      { tone: "solidTerracotta", fill: "terracotta", ink: "onTerracotta" },
      { tone: "solidError", fill: "error", ink: "onError" },
    ];

    it.each(solidTones)("$tone maps to fill and ink tokens in light and dark", (spec) => {
      for (const mode of ["light", "dark"] as const) {
        const theme = buildSuryoyeTheme(mode);
        expect(resolvePillColors(spec.tone, theme)).toEqual({
          bg: theme[spec.fill],
          text: theme[spec.ink],
          border: theme[spec.fill],
        });
      }
    });

    it("exports shared icon sizes", () => {
      expect(PILL_ICON_SIZE).toEqual({ xs: 11, sm: 13, md: 15 });
    });

    it("renders solidError with a transparent border when bordered is omitted", async () => {
      const theme = buildSuryoyeTheme("light");
      const { getByTestId, getByText } = await render(
        <Pill testID="solid-error" label="40%" tone="solidError" />
      );

      const containerStyle = StyleSheet.flatten(getByTestId("solid-error").props.style) as {
        backgroundColor?: string;
        borderColor?: string;
      };
      const labelStyle = StyleSheet.flatten(getByText("40%").props.style) as { color?: string };

      expect(containerStyle.backgroundColor).toBe(theme.error);
      expect(containerStyle.borderColor).toBe("transparent");
      expect(labelStyle.color).toBe(theme.onError);
    });

    it("renders a fill-colored border for bordered solidError", async () => {
      const theme = buildSuryoyeTheme("light");
      const { getByTestId } = await render(
        <Pill testID="bordered-solid-error" label="40%" tone="solidError" bordered />
      );

      const containerStyle = StyleSheet.flatten(
        getByTestId("bordered-solid-error").props.style
      ) as {
        backgroundColor?: string;
        borderColor?: string;
      };

      expect(containerStyle.backgroundColor).toBe(theme.error);
      expect(containerStyle.borderColor).toBe(theme.error);
    });

    it("applies flexShrink and minWidth: 0 only when shrinkable is true", async () => {
      const { getByTestId, getByText } = await render(
        <>
          <Pill testID="default-pill" label="Kort" />
          <Pill testID="shrinkable-pill" label="Terug naar heel lang woord" shrinkable />
        </>
      );

      const defaultStyle = StyleSheet.flatten(getByTestId("default-pill").props.style) as {
        flexShrink?: number;
        minWidth?: number;
      };
      const shrinkableStyle = StyleSheet.flatten(getByTestId("shrinkable-pill").props.style) as {
        flexShrink?: number;
        minWidth?: number;
      };
      const shrinkableLabelStyle = StyleSheet.flatten(
        getByText("Terug naar heel lang woord").props.style
      ) as {
        flexShrink?: number;
        minWidth?: number;
      };

      expect(defaultStyle.flexShrink).toBeUndefined();
      expect(shrinkableStyle.flexShrink).toBe(1);
      expect(shrinkableStyle.minWidth).toBe(0);
      expect(shrinkableLabelStyle.flexShrink).toBe(1);
      expect(shrinkableLabelStyle.minWidth).toBe(0);
    });
  });
});
