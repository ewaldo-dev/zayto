import React from "react";
import { StyleSheet, Text } from "react-native";
import { render } from "@testing-library/react-native";
import { useReducedMotion, withTiming } from "react-native-reanimated";
import {
  DashboardHeader,
  lowerFirst,
} from "../../../src/features/dashboard/components/DashboardHeader";
import { ScriptDisplayMode, useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme, ThemeMode } from "../../../src/theme/colors";

const mockCreateElement = React.createElement;
const mockText = Text;

jest.mock("lucide-react-native", () => ({
  Check: ({ color }: { color: string }) =>
    mockCreateElement(mockText, { testID: "streak-check" }, color),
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

describe("lowerFirst", () => {
  test("lowercases only the first character and preserves proper nouns", () => {
    expect(lowerFirst("Welkom terug")).toBe("welkom terug");
    expect(lowerFirst("Welkom in Tur Abdin")).toBe("welkom in Tur Abdin");
    expect(lowerFirst("")).toBe("");
  });
});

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

describe("DashboardHeader topBar geometry and pulse safety", () => {
  test("keeps topBar and statusRow unclipped with aligned 44x44pt settings target", async () => {
    const view = await renderHeader({ currentStreak: 2, practicedToday: true });
    const topBarStyle = StyleSheet.flatten(view.getByTestId("dashboard-top-bar").props.style);
    const statusRowStyle = StyleSheet.flatten(view.getByTestId("dashboard-status-row").props.style);
    const settingsStyle = StyleSheet.flatten(view.getByLabelText("Instellingen").props.style);

    expect(topBarStyle.overflow).not.toBe("hidden");
    expect(statusRowStyle.overflow).not.toBe("hidden");
    expect(topBarStyle.alignItems).toBe("flex-start");
    expect(topBarStyle.minHeight).toBeGreaterThanOrEqual(44);
    expect(statusRowStyle.alignItems).toBe("center");
    expect(statusRowStyle.minHeight).toBe(44);
    expect(settingsStyle.width).toBe(44);
    expect(settingsStyle.height).toBe(44);
    expect(settingsStyle.borderRadius).toBe(22);
    expect(settingsStyle.marginRight).toBe(-11);
    expect(topBarStyle.marginTop).toBeUndefined();
    expect(view.getByTestId("settings-icon").props.children).toBe(
      `22|${buildSuryoyeTheme("light").textSecondary}`
    );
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

  test("dual mode renders full-width right-aligned Serto and single nested Latin + Dutch text", async () => {
    const view = await renderHeader({ latinOnlyGreeting: false });

    const headerGroup = view.getByRole("header");
    expect(headerGroup.props.accessibilityLabel).toBe("Šlomo ʻalux, Vrede zij met je");

    const sertoNode = view.getByText(/\u072B\u0720\u0733\u0721\u0710/);
    const sertoStyle = StyleSheet.flatten(sertoNode.props.style);
    expect(sertoStyle.width).toBe("100%");
    expect(sertoStyle.textAlign).toBe("right");

    const subtitleNode = view.getByTestId("dashboard-greeting-subtitle");
    expect(subtitleNode.type).toBe("Text");
    expect(view.getByText("(vrede zij met je)")).toBeTruthy();
    expect(view.queryByText("VREDE ZIJ MET JE")).toBeNull();
  });

  test.each<ScriptDisplayMode>(["dual", "serto_only", "latin_only"])(
    "latinOnlyGreeting forces stacked Latin + Dutch regardless of scriptMode (%s)",
    async (scriptMode) => {
      useAppStore.setState({ scriptMode });
      const view = await renderHeader({ latinOnlyGreeting: true });

      expect(view.getByRole("header").props.accessibilityLabel).toBe(
        "Šlomo ʻalux, Vrede zij met je"
      );
      expect(view.getByText("Šlomo ʻalux")).toBeTruthy();
      expect(view.getByText("Vrede zij met je")).toBeTruthy();
      expect(view.queryByText(/\u072B\u0720\u0733\u0721\u0710/)).toBeNull();
      expect(view.queryByText("(vrede zij met je)")).toBeNull();
    }
  );

  test("serto_only mode renders Serto above Dutch without Latin or parentheses", async () => {
    useAppStore.setState({ scriptMode: "serto_only" });
    const view = await renderHeader({ latinOnlyGreeting: false });

    expect(view.getByRole("header").props.accessibilityLabel).toBe("Šlomo ʻalux, Vrede zij met je");
    expect(view.getByText(/\u072B\u0720\u0733\u0721\u0710/)).toBeTruthy();
    expect(view.getByText("Vrede zij met je")).toBeTruthy();
    expect(view.queryByText("Šlomo ʻalux")).toBeNull();
    expect(view.queryByText("(vrede zij met je)")).toBeNull();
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
