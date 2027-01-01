import React from "react";
import { StyleSheet, Text } from "react-native";
import { fireEvent, render, within } from "@testing-library/react-native";
import { useReducedMotion, withTiming } from "react-native-reanimated";
import { DashboardHeader } from "../../../src/features/dashboard/components/DashboardHeader";
import { ScriptDisplayMode, useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme, ThemeMode } from "../../../src/theme/colors";

const mockCreateElement = React.createElement;
const mockText = Text;

jest.mock("lucide-react-native", () => ({
  Flame: ({ color, fill }: { color: string; fill?: string }) =>
    mockCreateElement(mockText, { testID: "streak-flame" }, `${color}|${fill ?? "none"}`),
  Settings: ({ size, color }: { size?: number; color?: string }) =>
    mockCreateElement(mockText, { testID: "settings-icon" }, `${size}|${color}`),
}));

let mockIsFocused = true;
jest.mock("expo-router", () => ({ useIsFocused: () => mockIsFocused }));

interface HeaderRenderOptions {
  currentStreak?: number;
  practicedToday?: boolean;
  latinOnlyGreeting?: boolean;
  totalXp?: number;
}

function header({
  currentStreak = 1,
  practicedToday = true,
  latinOnlyGreeting = true,
  totalXp = 300,
}: HeaderRenderOptions = {}) {
  return (
    <DashboardHeader
      totalXp={totalXp}
      currentStreak={currentStreak}
      practicedToday={practicedToday}
      latinOnlyGreeting={latinOnlyGreeting}
      onOpenSettings={jest.fn()}
    />
  );
}

const renderHeader = (opts?: HeaderRenderOptions) => render(header(opts));

describe.each<ThemeMode>(["light", "dark"])("DashboardHeader streak states (%s)", (mode) => {
  const theme = buildSuryoyeTheme(mode);

  beforeEach(() => {
    useAppStore.setState({ themeMode: mode });
  });

  afterAll(() => {
    useAppStore.setState({ themeMode: "light" });
  });

  test("uses a fiery filled flame without a check once today counts", async () => {
    const view = await renderHeader({ currentStreak: 5, practicedToday: true });
    expect(view.getByLabelText("Reeks van 5 dagen, vandaag actief")).toBeTruthy();
    expect(view.queryByTestId("streak-check")).toBeNull();
    expect(view.getByTestId("streak-flame").props.children).toBe(
      `${theme.warningText}|${theme.saffron}`
    );
  });

  test("uses a muted outline flame without a check while an active streak is still open today", async () => {
    const view = await renderHeader({ currentStreak: 1, practicedToday: false });
    expect(view.getByLabelText("Reeks van 1 dag, vandaag nog niet geoefend")).toBeTruthy();
    expect(view.queryByTestId("streak-check")).toBeNull();
    expect(view.getByTestId("streak-flame").props.children).toBe(`${theme.textMuted}|none`);
  });

  test("uses a muted outline flame when streak is 0", async () => {
    const view = await renderHeader({ currentStreak: 0, practicedToday: false });
    expect(view.getByLabelText("Reeks van 0 dagen, vandaag nog niet geoefend")).toBeTruthy();
    expect(view.queryByTestId("streak-check")).toBeNull();
    expect(view.getByTestId("streak-flame").props.children).toBe(`${theme.textMuted}|none`);
  });
});

test("names the level in Dutch with a non-breaking space", async () => {
  const view = await renderHeader({ currentStreak: 1, practicedToday: true });
  expect(view.getByText("Niv.\u00A03")).toBeTruthy();
  expect(view.getByLabelText("Niveau 3")).toBeTruthy();
  expect(view.queryByText(/lvl|level/i)).toBeNull();
});

describe("DashboardHeader top bar", () => {
  test("groups streak and level in one pill with a settings button of the same height", async () => {
    const view = await renderHeader({ currentStreak: 2, practicedToday: true });
    const topBar = StyleSheet.flatten(view.getByTestId("dashboard-top-bar").props.style);
    const pill = view.getByTestId("dashboard-status-row");
    const pillStyle = StyleSheet.flatten(pill.props.style);
    const settings = StyleSheet.flatten(view.getByLabelText("Instellingen").props.style);

    expect(topBar.alignItems).toBe("center");
    expect(topBar.justifyContent).toBe("space-between");
    expect(topBar.flexWrap).toBe("wrap");
    expect(pillStyle.borderWidth).toBe(1);
    expect(pillStyle.borderRadius).toBe(999);
    // Not a button, so it may sit lower than the 44pt gear next to it.
    expect(pillStyle).toMatchObject({
      minHeight: 36,
      paddingVertical: 3,
      paddingHorizontal: 12,
      columnGap: 10,
    });
    expect(pillStyle.flexWrap).toBe("wrap");
    expect(pillStyle.alignItems).toBe("center");
    expect(pillStyle.alignContent).toBe("center");
    expect(pillStyle.flexShrink).toBe(1);
    expect(settings.width).toBe(36);
    expect(settings.height).toBe(36);
    expect(settings.borderRadius).toBe(18);
    // Smaller to look at, still a 44pt target.
    expect(view.getByLabelText("Instellingen").props.hitSlop).toEqual({
      top: 4,
      bottom: 4,
      left: 4,
      right: 4,
    });
    expect(settings.borderWidth).toBe(1);
    expect(settings.marginRight).toBeUndefined();
    expect(view.getByTestId("settings-icon").props.children).toBe(
      `20|${buildSuryoyeTheme("light").textSecondary}`
    );
  });

  test("hides the status divider visually without unmounting when streak and level wrap", async () => {
    const view = await renderHeader({ currentStreak: 2, practicedToday: true });
    const dividerBefore = view.getByTestId("dashboard-status-divider");
    expect(StyleSheet.flatten(dividerBefore.props.style).opacity).toBe(1);
    expect(dividerBefore.props.accessibilityElementsHidden).toBe(false);

    await fireEvent(view.getByTestId("dashboard-status-streak"), "layout", {
      nativeEvent: { layout: { y: 6 } },
    });
    await fireEvent(view.getByTestId("dashboard-status-level"), "layout", {
      nativeEvent: { layout: { y: 30 } },
    });

    const dividerAfter = view.getByTestId("dashboard-status-divider", {
      includeHiddenElements: true,
    });
    expect(StyleSheet.flatten(dividerAfter.props.style).opacity).toBe(0);
    expect(dividerAfter.props.accessibilityElementsHidden).toBe(true);
    expect(
      StyleSheet.flatten(view.getByTestId("dashboard-status-row").props.style).borderRadius
    ).toBe(22);
  });

  test("keeps the greeting close under the top bar", async () => {
    const view = await renderHeader();
    expect(StyleSheet.flatten(view.getByTestId("dashboard-header").props.style).rowGap).toBe(6);
  });

  test("leaves streak and level as separate screen reader elements", async () => {
    const view = await renderHeader({ currentStreak: 2, practicedToday: true });
    expect(view.getByTestId("dashboard-status-row").props.accessible).toBeUndefined();
    expect(view.getByLabelText("Reeks van 2 dagen, vandaag actief")).toBeTruthy();
    expect(view.getByLabelText("Niveau 3")).toBeTruthy();
  });
});

describe("DashboardHeader greeting modes and accessibility", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 31, 14, 0, 0));
    useAppStore.setState({ themeMode: "light", scriptMode: "dual" });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  afterAll(() => {
    useAppStore.setState({ scriptMode: "dual" });
  });

  test("dual mode puts Latin above Dutch on the left and Serto on the right", async () => {
    const view = await renderHeader({ latinOnlyGreeting: false });

    expect(view.getByRole("header").props.accessibilityLabel).toBe("Šlomo ʻalux, Vrede zij met je");
    const left = within(view.getByTestId("dashboard-greeting-left"));
    expect(left.getByText("Šlomo ʻalux")).toBeTruthy();
    expect(left.getByText("Vrede zij met je")).toBeTruthy();
    const serto = within(view.getByTestId("dashboard-greeting-serto"));
    expect(serto.getByText(/\u072B\u0720\u0733\u0721\u0710/)).toBeTruthy();
  });

  test.each<ScriptDisplayMode>(["dual", "serto_only", "latin_only"])(
    "latinOnlyGreeting forces Latin + Dutch regardless of scriptMode (%s)",
    async (scriptMode) => {
      useAppStore.setState({ scriptMode });
      const view = await renderHeader({ latinOnlyGreeting: true });

      expect(view.getByRole("header").props.accessibilityLabel).toBe(
        "Šlomo ʻalux, Vrede zij met je"
      );
      expect(view.getByText("Šlomo ʻalux")).toBeTruthy();
      expect(view.getByText("Vrede zij met je")).toBeTruthy();
      expect(view.queryByText(/\u072B\u0720\u0733\u0721\u0710/)).toBeNull();
    }
  );

  test("serto_only mode puts Dutch left of Serto without Latin", async () => {
    useAppStore.setState({ scriptMode: "serto_only" });
    const view = await renderHeader({ latinOnlyGreeting: false });

    expect(view.getByRole("header").props.accessibilityLabel).toBe("Šlomo ʻalux, Vrede zij met je");
    expect(view.getByText(/\u072B\u0720\u0733\u0721\u0710/)).toBeTruthy();
    expect(view.getByText("Vrede zij met je")).toBeTruthy();
    expect(view.queryByText("Šlomo ʻalux")).toBeNull();
  });
});

describe("DashboardHeader streak pulse", () => {
  const pulses = () => jest.mocked(withTiming).mock.calls.map(([target]) => target);

  beforeEach(() => {
    jest.clearAllMocks();
    mockIsFocused = true;
    useAppStore.setState({ streakShownActive: null });
    jest.mocked(useReducedMotion).mockReturnValue(false);
  });

  test("opening Start does not pulse, active or not", async () => {
    await renderHeader({ currentStreak: 5, practicedToday: true });
    await renderHeader({ currentStreak: 5, practicedToday: true });
    await renderHeader({ currentStreak: 5, practicedToday: false });
    expect(withTiming).not.toHaveBeenCalled();
  });

  test("pulses once within 240 ms when today starts to count", async () => {
    const light = buildSuryoyeTheme("light");
    const view = await renderHeader({ currentStreak: 4, practicedToday: false });
    await view.rerender(header({ currentStreak: 5, practicedToday: true }));
    await view.rerender(header({ currentStreak: 5, practicedToday: true }));
    expect(pulses()).toEqual([1.12, 1]);
    const durations = jest.mocked(withTiming).mock.calls.map(([, config]) => config?.duration ?? 0);
    expect(durations.reduce((sum, ms) => sum + ms, 0)).toBe(240);
    expect(view.getByTestId("streak-flame").props.children).toBe(
      `${light.warningText}|${light.saffron}`
    );
  });

  test("waits with the pulse until the learner is back on Start", async () => {
    const view = await renderHeader({ currentStreak: 4, practicedToday: false });
    mockIsFocused = false;
    await view.rerender(header({ currentStreak: 5, practicedToday: true }));
    expect(withTiming).not.toHaveBeenCalled();
    mockIsFocused = true;
    await view.rerender(header({ currentStreak: 5, practicedToday: true }));
    expect(pulses()).toEqual([1.12, 1]);
  });

  test("pulses once when the way back opens a new Start screen", async () => {
    await renderHeader({ currentStreak: 4, practicedToday: false });
    await renderHeader({ currentStreak: 5, practicedToday: true });
    expect(pulses()).toEqual([1.12, 1]);
    await renderHeader({ currentStreak: 5, practicedToday: true });
    expect(pulses()).toHaveLength(2);
  });

  test("reduced motion lights the flame without a pulse", async () => {
    const light = buildSuryoyeTheme("light");
    jest.mocked(useReducedMotion).mockReturnValue(true);
    const view = await renderHeader({ currentStreak: 4, practicedToday: false });
    await view.rerender(header({ currentStreak: 5, practicedToday: true }));
    expect(view.getByTestId("streak-flame").props.children).toBe(
      `${light.warningText}|${light.saffron}`
    );
    expect(withTiming).not.toHaveBeenCalled();
  });
});
