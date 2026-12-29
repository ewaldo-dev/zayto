import React from "react";
import { StyleSheet, View } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import {
  SettingsActionRow,
  SettingsToggleRow,
} from "../../../src/features/settings/components/SettingsRow";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";
import { SURAYT_FONTS } from "../../../src/theme/typography";

const mockChevronRight = jest.fn((_props: { color?: string; size?: number }) => null);
const mockExternalLink = jest.fn((_props: { color?: string; size?: number }) => null);

jest.mock("lucide-react-native", () => ({
  ChevronRight: (props: { color?: string; size?: number }) => mockChevronRight(props),
  ExternalLink: (props: { color?: string; size?: number }) => mockExternalLink(props),
}));

function expectNoOpacityOnAncestors(
  start: {
    props: { style?: unknown };
    parent: unknown;
  } | null
) {
  let current: { props: { style?: unknown }; parent: unknown } | null = start;
  while (current) {
    const flat = current.props.style
      ? (StyleSheet.flatten(current.props.style as never) as { opacity?: number })
      : undefined;
    expect(flat?.opacity === undefined || flat.opacity === 1).toBe(true);
    current = current.parent as { props: { style?: unknown }; parent: unknown } | null;
  }
}

describe("SettingsRow", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({ themeMode: "light" });
  });

  test.each(["light", "dark"] as const)(
    "renders disabled SettingsActionRow with flat disabled tokens (%s mode)",
    async (mode) => {
      useAppStore.setState({ themeMode: mode });
      const theme = buildSuryoyeTheme(mode);
      const onPress = jest.fn();

      const { getByLabelText, getByText } = await render(
        <SettingsActionRow
          icon={<View testID="action-icon" />}
          label="Meespreken"
          sublabel="Alle tekens en woorden"
          onPress={onPress}
          disabled
        />
      );

      const row = getByLabelText("Meespreken. Alle tekens en woorden");
      expect(row.props.accessibilityState).toEqual({ disabled: true });

      const rowStyle = StyleSheet.flatten(row.props.style as never) as {
        opacity?: number;
      };
      expect(rowStyle.opacity).toBeUndefined();
      expectNoOpacityOnAncestors(row.parent);

      expect(
        (StyleSheet.flatten(getByText("Meespreken").props.style as never) as { color?: string })
          .color
      ).toBe(theme.disabledText);
      expect(
        (
          StyleSheet.flatten(getByText("Alle tekens en woorden").props.style as never) as {
            color?: string;
          }
        ).color
      ).toBe(theme.disabledText);

      const chevronProps = mockChevronRight.mock.calls.at(-1)?.[0] as
        { color?: string; size?: number } | undefined;
      expect(chevronProps).toMatchObject({ color: theme.disabledText, size: 18 });
      expect(mockExternalLink).not.toHaveBeenCalled();

      await fireEvent.press(row);
      expect(onPress).not.toHaveBeenCalled();
    }
  );

  test.each(["light", "dark"] as const)(
    "renders disabled SettingsToggleRow with disabled switch tokens (%s mode)",
    async (mode) => {
      useAppStore.setState({ themeMode: mode });
      const theme = buildSuryoyeTheme(mode);
      const onValueChange = jest.fn();

      const { getByLabelText, getByText } = await render(
        <SettingsToggleRow
          icon={<View testID="toggle-icon" />}
          label="Geluid automatisch afspelen"
          sublabel="Leest nieuwe letters in het schrift automatisch voor"
          helperText="Hulp bij instellen"
          value
          onValueChange={onValueChange}
          disabled
        />
      );

      const toggle = getByLabelText("Geluid automatisch afspelen");
      expect(toggle.props.disabled).toBe(true);
      expect(toggle.props.value ?? toggle.props.on).toBe(true);
      expect(toggle.props.trackColorForFalse ?? toggle.props.tintColor).toBe(theme.disabledSurface);
      expect(toggle.props.trackColorForTrue ?? toggle.props.onTintColor).toBe(
        theme.disabledSurface
      );
      expect(toggle.props.thumbTintColor ?? toggle.props.thumbColor).toBe(theme.disabledText);
      expect(toggle.props.accessibilityState).toEqual({ disabled: true });
      expectNoOpacityOnAncestors(toggle);

      expect(
        (
          StyleSheet.flatten(getByText("Geluid automatisch afspelen").props.style as never) as {
            color?: string;
          }
        ).color
      ).toBe(theme.disabledText);
      expect(
        (
          StyleSheet.flatten(
            getByText("Leest nieuwe letters in het schrift automatisch voor").props.style as never
          ) as { color?: string }
        ).color
      ).toBe(theme.disabledText);
      expect(
        (
          StyleSheet.flatten(getByText("Hulp bij instellen").props.style as never) as {
            color?: string;
          }
        ).color
      ).toBe(theme.disabledText);
      expect(onValueChange).not.toHaveBeenCalled();
    }
  );

  test("keeps enabled action and toggle rows interactive with normal tokens", async () => {
    const theme = buildSuryoyeTheme("light");
    const onPress = jest.fn();
    const onValueChange = jest.fn();

    const { getByLabelText, getByText } = await render(
      <>
        <SettingsActionRow
          icon={<View testID="action-icon" />}
          label="Meespreken"
          sublabel="Alle tekens en woorden"
          onPress={onPress}
        />
        <SettingsToggleRow
          icon={<View testID="toggle-icon" />}
          label="Geluid automatisch afspelen"
          sublabel="Leest nieuwe letters in het schrift automatisch voor"
          helperText="Hulp bij instellen"
          value={false}
          onValueChange={onValueChange}
        />
      </>
    );

    const actionRow = getByLabelText("Meespreken. Alle tekens en woorden");
    expect(actionRow.props.accessibilityState).toEqual({ disabled: false });
    const actionStyle = StyleSheet.flatten(actionRow.props.style as never) as {
      backgroundColor?: string;
      opacity?: number;
    };
    expect(actionStyle.opacity).toBeUndefined();
    expectNoOpacityOnAncestors(actionRow.parent);
    expect(
      (StyleSheet.flatten(getByText("Meespreken").props.style as never) as { color?: string }).color
    ).toBe(theme.textPrimary);
    expect(
      (
        StyleSheet.flatten(getByText("Alle tekens en woorden").props.style as never) as {
          color?: string;
        }
      ).color
    ).toBe(theme.textMuted);
    const chevronProps = mockChevronRight.mock.calls.at(-1)?.[0] as
      { color?: string; size?: number } | undefined;
    expect(chevronProps).toMatchObject({ color: theme.textMuted, size: 18 });

    await fireEvent.press(actionRow);
    expect(onPress).toHaveBeenCalledTimes(1);

    const toggle = getByLabelText("Geluid automatisch afspelen");
    expect(toggle.props.disabled).toBe(false);
    expect(toggle.props.value ?? toggle.props.on).toBe(false);
    expect(toggle.props.trackColorForFalse ?? toggle.props.tintColor).toBe(theme.switchTrackOff);
    expect(toggle.props.trackColorForTrue ?? toggle.props.onTintColor).toBe(theme.primary);
    expect(toggle.props.thumbTintColor ?? toggle.props.thumbColor).toBe(theme.onPrimary);
    expect(toggle.props.accessibilityState).toEqual({ disabled: false });
    expectNoOpacityOnAncestors(toggle);
    expect(
      (
        StyleSheet.flatten(getByText("Geluid automatisch afspelen").props.style as never) as {
          color?: string;
        }
      ).color
    ).toBe(theme.textPrimary);
    expect(
      (
        StyleSheet.flatten(
          getByText("Leest nieuwe letters in het schrift automatisch voor").props.style as never
        ) as { color?: string }
      ).color
    ).toBe(theme.textMuted);
    expect(
      (
        StyleSheet.flatten(getByText("Hulp bij instellen").props.style as never) as {
          color?: string;
        }
      ).color
    ).toBe(theme.textSecondary);

    await fireEvent(toggle, "valueChange", true);
    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  test.each(["light", "dark"] as const)(
    "renders emphasis='accent' row with rounded primarySoft icon wrap, combined accessibilityLabel, and no top divider (%s mode)",
    async (mode) => {
      useAppStore.setState({ themeMode: mode });
      const theme = buildSuryoyeTheme(mode);
      const onPress = jest.fn();

      const { getByLabelText, getByText, getByTestId } = await render(
        <SettingsActionRow
          icon={<View testID="star-icon" />}
          label="Beoordeel Zayto in Google Play"
          sublabel="Helpt anderen om deze gratis Surayt-app te vinden"
          onPress={onPress}
          trailing="external"
          accessibilityRole="link"
          emphasis="accent"
        />
      );

      const row = getByLabelText(
        "Beoordeel Zayto in Google Play. Helpt anderen om deze gratis Surayt-app te vinden"
      );
      expect(row.props.accessibilityRole).toBe("link");

      const wrapper = row.parent;
      const wrapperStyle = StyleSheet.flatten(wrapper?.props.style as never) as {
        borderTopWidth?: number;
      };
      expect(wrapperStyle?.borderTopWidth).toBeUndefined();
      // No RowDivider sibling rendered before Pressable when showDivider is omitted
      expect(wrapper?.children?.length).toBe(1);

      const iconContainerStyle = StyleSheet.flatten(
        getByTestId("star-icon").parent?.props.style as never
      ) as { backgroundColor?: string; width?: number; height?: number; borderRadius?: number };
      expect(iconContainerStyle).toMatchObject({
        backgroundColor: theme.primarySoft,
        width: 28,
        height: 28,
        borderRadius: 8,
      });

      const titleStyle = StyleSheet.flatten(
        getByText("Beoordeel Zayto in Google Play").props.style as never
      ) as { color?: string; fontFamily?: string };
      expect(titleStyle).toMatchObject({
        color: theme.primaryText,
        fontFamily: SURAYT_FONTS.latinBold,
      });

      const subtitleStyle = StyleSheet.flatten(
        getByText("Helpt anderen om deze gratis Surayt-app te vinden").props.style as never
      ) as { color?: string };
      expect(subtitleStyle.color).toBe(theme.textSecondary);

      const externalIconProps = mockExternalLink.mock.calls.at(-1)?.[0] as
        { color?: string; size?: number } | undefined;
      expect(externalIconProps).toMatchObject({ color: theme.primaryText, size: 16 });

      await fireEvent.press(row);
      expect(onPress).toHaveBeenCalledTimes(1);
    }
  );

  test("renders full-width info Pressable, calm link, and independent Switch when onInfoPress is set", async () => {
    const theme = buildSuryoyeTheme("light");
    const onInfoPress = jest.fn();
    const onValueChange = jest.fn();

    const { getByTestId, getByText, getByLabelText, getByRole } = await render(
      <SettingsToggleRow
        testID="backup-toggle-row"
        icon={<View testID="cloud-icon" />}
        label="Back-up van voortgang"
        sublabel="Via je eigen Google-back-up."
        metaText="Klaargezet vandaag 00:57."
        onInfoPress={onInfoPress}
        infoAccessibilityLabel="Hoe werkt dit? Tik voor uitleg"
        value
        onValueChange={onValueChange}
      />
    );

    expect(getByTestId("backup-toggle-row")).toBeTruthy();
    expect(getByText("Klaargezet vandaag 00:57.", { includeHiddenElements: true })).toBeTruthy();

    const infoTrigger = getByRole("button");
    expect(infoTrigger.props.accessible).toBe(true);
    expect(infoTrigger.props.accessibilityState).toEqual({ disabled: false });
    expect(infoTrigger.props.accessibilityLabel).toBe(
      "Back-up van voortgang. Via je eigen Google-back-up. Klaargezet vandaag 00:57. Hoe werkt dit? Tik voor uitleg"
    );
    expect(infoTrigger.props.accessibilityLabel).not.toContain(".. ");

    const triggerStyle = StyleSheet.flatten(infoTrigger.props.style as never) as {
      width?: string | number;
      minHeight?: number;
    };
    expect(triggerStyle.width).toBe("100%");
    expect(triggerStyle.minHeight).toBeGreaterThanOrEqual(44);

    const visualWrapper = infoTrigger.children[0] as {
      props: {
        importantForAccessibility?: string;
        accessibilityElementsHidden?: boolean;
      };
    };
    expect(visualWrapper.props.importantForAccessibility).toBe("no-hide-descendants");
    expect(visualWrapper.props.accessibilityElementsHidden).toBe(true);

    const linkText = getByText("Hoe werkt dit?", { includeHiddenElements: true });
    const linkStyle = StyleSheet.flatten(linkText.props.style as never) as {
      color?: string;
      fontFamily?: string;
      fontSize?: number;
      flexShrink?: number;
    };
    expect(linkStyle).toMatchObject({
      color: theme.primaryText,
      fontFamily: SURAYT_FONTS.latinRegular,
      fontSize: 12,
      flexShrink: 1,
    });

    const chevronProps = mockChevronRight.mock.calls.at(-1)?.[0] as
      | { color?: string; size?: number }
      | undefined;
    expect(chevronProps).toMatchObject({ color: theme.primaryText, size: 13 });

    await fireEvent.press(infoTrigger);
    expect(onInfoPress).toHaveBeenCalledTimes(1);
    expect(onValueChange).not.toHaveBeenCalled();

    const toggle = getByLabelText("Back-up van voortgang");
    const switchWrapStyle = StyleSheet.flatten(toggle.parent?.props.style as never) as {
      minHeight?: number;
    };
    expect(switchWrapStyle.minHeight).toBeGreaterThanOrEqual(44);

    await fireEvent(toggle, "valueChange", false);
    expect(onValueChange).toHaveBeenCalledWith(false);
    expect(onInfoPress).toHaveBeenCalledTimes(1);
  });

  test("omits info link and button wrapper when onInfoPress is not provided", async () => {
    const { queryByText, queryByRole } = await render(
      <SettingsToggleRow
        icon={<View testID="toggle-icon" />}
        label="Schudden voor feedback"
        value
        onValueChange={jest.fn()}
      />
    );

    expect(queryByText("Hoe werkt dit?")).toBeNull();
    expect(queryByRole("button")).toBeNull();
  });

  test.each(["light", "dark"] as const)(
    "disables both info Pressable and Switch with disabled tokens (%s mode)",
    async (mode) => {
      useAppStore.setState({ themeMode: mode });
      const theme = buildSuryoyeTheme(mode);
      const onInfoPress = jest.fn();
      const onValueChange = jest.fn();

      const { getByRole, getByLabelText, getByText } = await render(
        <SettingsToggleRow
          icon={<View testID="cloud-icon" />}
          label="Back-up van voortgang"
          sublabel="Via je eigen Google-back-up"
          metaText="Klaargezet vandaag 00:57"
          onInfoPress={onInfoPress}
          value
          onValueChange={onValueChange}
          disabled
        />
      );

      const infoTrigger = getByRole("button");
      expect(infoTrigger.props.accessibilityState).toEqual({ disabled: true });
      expectNoOpacityOnAncestors(infoTrigger);

      const linkStyle = StyleSheet.flatten(
        getByText("Hoe werkt dit?", { includeHiddenElements: true }).props.style as never
      ) as {
        color?: string;
      };
      expect(linkStyle.color).toBe(theme.disabledText);

      const chevronProps = mockChevronRight.mock.calls.at(-1)?.[0] as
        | { color?: string; size?: number }
        | undefined;
      expect(chevronProps).toMatchObject({ color: theme.disabledText, size: 13 });

      const toggle = getByLabelText("Back-up van voortgang");
      expect(toggle.props.disabled).toBe(true);
      expect(toggle.props.accessibilityState).toEqual({ disabled: true });
      expectNoOpacityOnAncestors(toggle);

      await fireEvent.press(infoTrigger);
      await fireEvent(toggle, "valueChange", false);
      expect(onInfoPress).not.toHaveBeenCalled();
      expect(onValueChange).not.toHaveBeenCalled();
    }
  );
});
