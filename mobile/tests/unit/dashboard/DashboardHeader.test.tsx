import React from "react";
import { Text } from "react-native";
import { render } from "@testing-library/react-native";
import { useReducedMotion, withTiming } from "react-native-reanimated";
import { resolvePillColors } from "@suryoye-ui";
import { DashboardHeader } from "../../../src/features/dashboard/components/DashboardHeader";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

const mockCreateElement = React.createElement;
const mockText = Text;

jest.mock("lucide-react-native", () => ({
  Check: ({ color }: { color: string }) =>
    mockCreateElement(mockText, { testID: "streak-check" }, color),
  Flame: ({ color }: { color: string }) =>
    mockCreateElement(mockText, { testID: "streak-flame" }, color),
  Settings: () => null,
}));

let mockIsFocused = true;
jest.mock("expo-router", () => ({ useIsFocused: () => mockIsFocused }));

const theme = buildSuryoyeTheme("light");

function header(currentStreak: number, practicedToday: boolean) {
  return (
    <DashboardHeader
      totalXp={300}
      currentStreak={currentStreak}
      practicedToday={practicedToday}
      latinOnlyGreeting
      onOpenSettings={jest.fn()}
    />
  );
}

const renderHeader = (currentStreak: number, practicedToday: boolean) =>
  render(header(currentStreak, practicedToday));

describe("DashboardHeader streak pill", () => {
  test("turns olive with a check once today counts", async () => {
    const view = await renderHeader(5, true);
    expect(view.getByLabelText("Reeks van 5 dagen, vandaag actief")).toBeTruthy();
    expect(view.getByTestId("streak-check").props.children).toBe(theme.oliveText);
    expect(view.getByTestId("streak-flame").props.children).toBe(
      resolvePillColors("olive", theme).text
    );
  });

  test("stays gold without a check while today is still open", async () => {
    const view = await renderHeader(1, false);
    expect(view.getByLabelText("Reeks van 1 dag, vandaag nog niet geoefend")).toBeTruthy();
    expect(view.queryByTestId("streak-check")).toBeNull();
    expect(view.getByTestId("streak-flame").props.children).toBe(
      resolvePillColors("gold", theme).text
    );
  });
});

test("names the level in Dutch", async () => {
  const view = await renderHeader(1, true);
  expect(view.getByText("Niv. 3")).toBeTruthy();
  expect(view.getByLabelText("Niveau 3")).toBeTruthy();
  expect(view.queryByText(/lvl|level/i)).toBeNull();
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
    await renderHeader(5, true);
    await renderHeader(5, true);
    await renderHeader(5, false);
    expect(withTiming).not.toHaveBeenCalled();
  });

  test("pulses once within 240 ms when today starts to count", async () => {
    const view = await renderHeader(4, false);
    await view.rerender(header(5, true));
    await view.rerender(header(5, true));
    expect(pulses()).toEqual([1.12, 1]);
    const durations = jest.mocked(withTiming).mock.calls.map(([, config]) => config?.duration ?? 0);
    expect(durations.reduce((sum, ms) => sum + ms, 0)).toBe(240);
    expect(view.getByTestId("streak-check")).toBeTruthy();
  });

  test("waits with the pulse until the learner is back on Start", async () => {
    const view = await renderHeader(4, false);
    mockIsFocused = false;
    await view.rerender(header(5, true));
    expect(withTiming).not.toHaveBeenCalled();
    mockIsFocused = true;
    await view.rerender(header(5, true));
    expect(pulses()).toEqual([1.12, 1]);
  });

  test("pulses once when the way back opens a new Start screen", async () => {
    await renderHeader(4, false);
    await renderHeader(5, true);
    expect(pulses()).toEqual([1.12, 1]);
    await renderHeader(5, true);
    expect(pulses()).toHaveLength(2);
  });

  test("reduced motion shows the check without a pulse", async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    const view = await renderHeader(4, false);
    await view.rerender(header(5, true));
    expect(view.getByTestId("streak-check")).toBeTruthy();
    expect(withTiming).not.toHaveBeenCalled();
  });
});
