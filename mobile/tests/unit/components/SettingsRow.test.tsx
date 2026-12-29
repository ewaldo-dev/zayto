import React from "react";
import { Platform, StyleSheet, View } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import {
  SettingsActionRow,
  SettingsRowGroup,
  SettingsTextRow,
  SettingsToggleRow,
} from "@suryoye-ui";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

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

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
}));

interface TestNode {
  type: string;
  props: Record<string, unknown>;
  children: TestNode[] | null;
}

/** Finds the hidden native switch, which only shows the state of the row. */
function findNativeSwitch(node: unknown): TestNode {
  const search = (current: unknown): TestNode | null => {
    if (Array.isArray(current)) {
      for (const child of current) {
        const hit = search(child);
        if (hit) return hit;
      }
      return null;
    }
    if (typeof current !== "object" || current === null) return null;
    const { type, children } = current as TestNode;
    return /Switch$/.test(type) ? (current as TestNode) : search(children);
  };
  const found = search(node);
  if (!found) throw new Error("No native switch rendered");
  return found;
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

      const { getByLabelText, getByText, toJSON } = await render(
        <SettingsToggleRow
          icon={<View testID="toggle-icon" />}
          label="Geluid automatisch afspelen"
          sublabel="Leest nieuwe letters in het schrift automatisch voor"
          note="Hulp bij instellen"
          value
          onValueChange={onValueChange}
          disabled
        />
      );

      const toggle = getByLabelText("Geluid automatisch afspelen");
      expect(toggle.props.accessibilityState).toMatchObject({ checked: true, disabled: true });
      const nativeSwitch = findNativeSwitch(toJSON()).props;
      expect(nativeSwitch.value).toBe(true);
      expect(nativeSwitch.tintColor).toBe(theme.disabledSurface);
      expect(nativeSwitch.onTintColor).toBe(theme.disabledSurface);
      expect(nativeSwitch.thumbTintColor).toBe(theme.disabledText);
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
      await fireEvent.press(toggle);
      expect(onValueChange).not.toHaveBeenCalled();
      expect(triggerSelectionHaptic).not.toHaveBeenCalled();
    }
  );

  test("keeps enabled action and toggle rows interactive with normal tokens", async () => {
    const theme = buildSuryoyeTheme("light");
    const onPress = jest.fn();
    const onValueChange = jest.fn();

    const { getByLabelText, getByText, toJSON } = await render(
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
          note="Hulp bij instellen"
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
    expect(toggle.props.accessibilityState).toMatchObject({ checked: false, disabled: false });
    const nativeSwitch = findNativeSwitch(toJSON()).props;
    expect(nativeSwitch.value).toBe(false);
    expect(nativeSwitch.tintColor).toBe(theme.switchTrackOff);
    expect(nativeSwitch.onTintColor).toBe(theme.primary);
    expect(nativeSwitch.thumbTintColor).toBe(theme.onPrimary);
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

    await fireEvent.press(toggle);
    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  test.each([true, false])(
    "a tap on the row flips value=%s once with one haptic",
    async (value) => {
      const onValueChange = jest.fn();
      const { getByText } = await render(
        <SettingsToggleRow label="Stil oefenen" value={value} onValueChange={onValueChange} />
      );
      await fireEvent.press(getByText("Stil oefenen"));
      expect(onValueChange.mock.calls).toEqual([[!value]]);
      expect(triggerSelectionHaptic).toHaveBeenCalledTimes(1);
    }
  );

  test("exposes one switch and keeps extra lines readable outside it", async () => {
    const { getByRole, getByText, getByTestId, toJSON } = await render(
      <SettingsToggleRow
        testID="copy-row"
        icon={<View testID="toggle-icon" />}
        label="Kopie via je toestel"
        sublabel="Een extra, zonder garantie"
        note="Laatst bewaard vandaag"
        alert="Je keuze kon niet worden opgeslagen."
        value
        onValueChange={jest.fn()}
      />
    );
    const row = getByRole("switch");
    expect(row).toBe(getByTestId("copy-row"));
    expect(row.props.accessibilityHint).toBe("Een extra, zonder garantie");
    expect(StyleSheet.flatten(row.props.style).minHeight).toBeGreaterThanOrEqual(52);

    const hasAncestor = (text: string) => {
      let current = getByText(text).parent;
      while (current) {
        if (current === row) return true;
        current = current.parent;
      }
      return false;
    };
    expect(hasAncestor("Kopie via je toestel")).toBe(true);
    for (const line of ["Laatst bewaard vandaag", "Je keuze kon niet worden opgeslagen."]) {
      expect(hasAncestor(line)).toBe(false);
    }

    const findSwitchParent = (node: TestNode): TestNode | null => {
      for (const child of node.children ?? []) {
        if (typeof child !== "object") continue;
        if (/Switch$/.test(child.type)) return node;
        const hit = findSwitchParent(child);
        if (hit) return hit;
      }
      return null;
    };
    expect(findSwitchParent(toJSON() as unknown as TestNode)?.props).toMatchObject({
      pointerEvents: "none",
      accessible: false,
      accessibilityElementsHidden: true,
      importantForAccessibility: "no-hide-descendants",
    });
  });

  test("reacts once to the spacebar on web and keeps the inner switch out of the tab order", async () => {
    const originalOs = Platform.OS;
    Object.defineProperty(Platform, "OS", { configurable: true, value: "web" });
    try {
      const onValueChange = jest.fn();
      const preventDefault = jest.fn();
      const { getByRole, toJSON } = await render(
        <SettingsToggleRow label="Stil oefenen" value={false} onValueChange={onValueChange} />
      );
      const row = getByRole("switch");
      await fireEvent.press(row);
      expect(onValueChange.mock.calls).toEqual([[true]]);

      await fireEvent(row, "keyDown", { nativeEvent: { key: " " }, preventDefault });
      expect(onValueChange).toHaveBeenCalledTimes(2);
      expect(preventDefault).toHaveBeenCalledTimes(1);

      await fireEvent(row, "keyDown", { nativeEvent: { key: "Tab" }, preventDefault });
      expect(onValueChange).toHaveBeenCalledTimes(2);
      expect(findNativeSwitch(toJSON()).props.focusable).toBe(false);
    } finally {
      Object.defineProperty(Platform, "OS", { configurable: true, value: originalOs });
    }
  });

  test("reads an alert apart from the action row it belongs to", async () => {
    const { getByRole, getByText } = await render(
      <SettingsActionRow
        label="Oefenherinnering"
        sublabel="Elke avond"
        alert="Uitgeschakeld in toestelinstellingen"
        onPress={jest.fn()}
      />
    );
    const row = getByRole("button", { name: "Oefenherinnering. Elke avond" });
    let ancestor = getByText("Uitgeschakeld in toestelinstellingen").parent;
    while (ancestor) {
      expect(ancestor).not.toBe(row);
      ancestor = ancestor.parent;
    }
  });

  test("announces a row that leaves the app as a link", async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(
      <SettingsActionRow label="Ondersteuning" trailing="external" onPress={onPress} />
    );
    await fireEvent.press(getByRole("link", { name: "Ondersteuning" }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(mockExternalLink).toHaveBeenCalled();
    expect(mockChevronRight).not.toHaveBeenCalled();
  });

  test("draws dividers only between rows that are present", async () => {
    const row = (label: string) => <SettingsTextRow label={label} sublabel="Bron" />;
    const view = await render(
      <SettingsRowGroup>
        {null}
        {row("Een")}
        {false}
        {row("Twee")}
        {null}
      </SettingsRowGroup>
    );
    expect(view.getAllByTestId("settings-row-divider")).toHaveLength(1);
    expect(view.getByText("Een").props.selectable).toBe(true);
    await view.rerender(<SettingsRowGroup>{row("Een")}</SettingsRowGroup>);
    expect(view.queryByTestId("settings-row-divider")).toBeNull();
  });
});
