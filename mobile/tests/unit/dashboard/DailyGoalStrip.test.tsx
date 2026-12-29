import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { DailyGoalStrip } from "../../../src/features/dashboard/components/DailyGoalStrip";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

jest.mock("lucide-react-native", () => ({
  CheckCircle2: () => null,
  ChevronRight: () => null,
}));

describe("DailyGoalStrip", () => {
  beforeEach(() => {
    useAppStore.setState({ themeMode: "light", todayXp: 0, dailyGoalXp: 100 });
  });

  test("renders nothing when todayXp is 0 (Guardrail #1)", async () => {
    const { toJSON } = await render(<DailyGoalStrip onPress={jest.fn()} />);
    expect(toJSON()).toBeNull();
  });

  test("renders interactive GoalProgressCard below 50% without filler hint", async () => {
    useAppStore.setState({ todayXp: 30, dailyGoalXp: 100 });
    const { getByRole, queryByText } = await render(<DailyGoalStrip onPress={jest.fn()} />);

    expect(getByRole("button").props.accessibilityLabel).toBe("Dagdoel: 30 / 100 XP, 30%");
    expect(queryByText(/Nog \d+ XP/i, { includeHiddenElements: true })).toBeNull();
  });

  test("renders interactive GoalProgressCard with Small-Area hint at 50%-99% and invokes onPress", async () => {
    useAppStore.setState({ todayXp: 75, dailyGoalXp: 100 });
    const onPress = jest.fn();

    const { getByText, getByRole } = await render(<DailyGoalStrip onPress={onPress} />);
    const button = getByRole("button");
    expect(button.props.accessibilityLabel).toBe(
      "Dagdoel: 75 / 100 XP, 75%. Nog 25 XP tot je dagdoel"
    );
    expect(getByText("Dagdoel", { includeHiddenElements: true })).toBeTruthy();
    expect(getByText("75 / 100 XP", { includeHiddenElements: true })).toBeTruthy();
    expect(getByText("Nog 25 XP tot je dagdoel", { includeHiddenElements: true })).toBeTruthy();

    fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test.each(["light", "dark"] as const)(
    "collapses to a calm 1-line neutral row at >= 100% with honest XP (%s mode)",
    async (mode) => {
      useAppStore.setState({ themeMode: mode, todayXp: 144, dailyGoalXp: 100 });
      const theme = buildSuryoyeTheme(mode);
      const onPress = jest.fn();

      const { getByRole, getByText, queryByText } = await render(
        <DailyGoalStrip onPress={onPress} />
      );

      const button = getByRole("button");
      expect(button.props.accessible).toBe(true);
      expect(button.props.accessibilityLabel).toBe("Dagdoel behaald, 144 / 100 XP");

      const rowStyle = StyleSheet.flatten(button.props.style as never) as {
        minHeight?: number;
        overflow?: string;
        backgroundColor?: string;
        borderColor?: string;
      };
      expect(rowStyle.minHeight).toBeGreaterThanOrEqual(44);
      expect(rowStyle.overflow).toBe("hidden");
      expect(rowStyle.backgroundColor).toBe(theme.surface);
      expect(rowStyle.borderColor).toBe(theme.border);

      expect(getByText("Dagdoel behaald", { includeHiddenElements: true })).toBeTruthy();
      expect(getByText("144 / 100 XP", { includeHiddenElements: true })).toBeTruthy();
      expect(queryByText("Dagdoel", { includeHiddenElements: true })).toBeNull();

      fireEvent.press(button);
      expect(onPress).toHaveBeenCalledTimes(1);
    }
  );
});
