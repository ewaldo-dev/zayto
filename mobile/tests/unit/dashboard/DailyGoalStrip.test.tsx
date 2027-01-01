import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { DailyGoalStrip } from "../../../src/features/dashboard/components/DailyGoalStrip";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

jest.mock("lucide-react-native", () => ({
  Check: ({ strokeWidth }: { strokeWidth?: number }) => {
    const { View } = require("react-native");
    const { createElement } = require("react");
    return createElement(View, { checkStroke: strokeWidth });
  },
  ChevronRight: () => null,
}));

describe("DailyGoalStrip", () => {
  beforeEach(() => {
    useAppStore.setState({ themeMode: "light", todayXp: 0, dailyGoalXp: 100 });
  });

  test("shows an empty ring and a neutral count before the first answer of the day", async () => {
    useAppStore.setState({ todayXp: 0, dailyGoalXp: 30 });
    const theme = buildSuryoyeTheme("light");
    const { getByRole, getByText, queryByText, toJSON } = await render(
      <DailyGoalStrip onPress={jest.fn()} />
    );
    expect(getByRole("button").props.accessibilityLabel).toBe("Dagdoel: 0 / 30 XP, 0%");
    expect(getByText("0/30 XP", { includeHiddenElements: true })).toBeTruthy();
    expect(queryByText(/Nog/, { includeHiddenElements: true })).toBeNull();
    expect(JSON.stringify(toJSON())).not.toContain(theme.saffronIndicator);
  });

  test("renders saffron ring Bento tile with compact fraction below 50%", async () => {
    useAppStore.setState({ todayXp: 30, dailyGoalXp: 100 });
    const theme = buildSuryoyeTheme("light");
    const { getByRole, getByText, queryByText, toJSON } = await render(
      <DailyGoalStrip onPress={jest.fn()} />
    );

    const button = getByRole("button");
    expect(button.props.accessibilityLabel).toBe("Dagdoel: 30 / 100 XP, 30%");
    expect(getByText("Dagdoel", { includeHiddenElements: true })).toBeTruthy();
    expect(getByText("30/100 XP", { includeHiddenElements: true })).toBeTruthy();
    expect(queryByText(/Nog \d+ XP/i, { includeHiddenElements: true })).toBeNull();

    const serialized = JSON.stringify(toJSON());
    expect(serialized).toContain(theme.saffronIndicator);
    expect(serialized).toContain(theme.borderStrong);
  });

  test("keeps the goal visible at 50%-99% and invokes onPress", async () => {
    useAppStore.setState({ todayXp: 55, dailyGoalXp: 100 });
    const onPress = jest.fn();

    const { getByText, getByRole, queryByText } = await render(
      <DailyGoalStrip onPress={onPress} />
    );
    const button = getByRole("button");
    expect(button.props.accessibilityLabel).toBe(
      "Dagdoel: 55 / 100 XP, 55%. Nog 45 XP tot je dagdoel"
    );
    expect(getByText("Dagdoel", { includeHiddenElements: true })).toBeTruthy();
    expect(getByText("55/100 XP", { includeHiddenElements: true })).toBeTruthy();
    expect(queryByText(/Nog 45 XP/, { includeHiddenElements: true })).toBeNull();

    fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test("wraps the value under the ring instead of truncating it", async () => {
    useAppStore.setState({ todayXp: 2055, dailyGoalXp: 60 });
    const { getByText } = await render(<DailyGoalStrip onPress={jest.fn()} />);

    const value = getByText("2055/60 XP", { includeHiddenElements: true });
    expect(value.props.numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(value.parent?.props.style)).toMatchObject({ flexWrap: "wrap" });
  });

  test.each(["light", "dark"] as const)(
    "renders closed olive ring with XP against the goal and no duplicate Behaald copy at >= 100% (%s mode)",
    async (mode) => {
      useAppStore.setState({ themeMode: mode, todayXp: 144, dailyGoalXp: 100 });
      const theme = buildSuryoyeTheme(mode);
      const onPress = jest.fn();

      const { getByRole, getByText, queryByText, toJSON } = await render(
        <DailyGoalStrip onPress={onPress} />
      );

      const button = getByRole("button");
      expect(button.props.accessibilityLabel).toBe("Dagdoel behaald, 144 / 100 XP");

      const cardStyle = StyleSheet.flatten(button.props.style as never) as {
        flex?: number;
        minWidth?: number;
        overflow?: string;
        backgroundColor?: string;
        borderColor?: string;
      };
      expect(cardStyle.flex).toBe(1);
      expect(cardStyle.minWidth).toBe(0);
      expect(cardStyle.overflow).toBe("hidden");
      expect(cardStyle.backgroundColor).toBe(theme.surfaceElevated);
      expect(cardStyle.borderColor).toBe(theme.border);

      expect(getByText("Dagdoel", { includeHiddenElements: true })).toBeTruthy();
      expect(getByText("144/100 XP", { includeHiddenElements: true })).toBeTruthy();
      expect(queryByText("Behaald", { includeHiddenElements: true })).toBeNull();
      expect(queryByText("Dagdoel behaald", { includeHiddenElements: true })).toBeNull();

      const serialized = JSON.stringify(toJSON());
      expect(serialized).toContain(theme.oliveIndicator);
      expect(serialized).toContain(theme.borderStrong);

      fireEvent.press(button);
      expect(onPress).toHaveBeenCalledTimes(1);
    }
  );
});

test("draws a heavy check in the closed ring", async () => {
  useAppStore.setState({ themeMode: "light", todayXp: 60, dailyGoalXp: 60 });
  const view = await render(<DailyGoalStrip onPress={jest.fn()} />);

  expect(JSON.stringify(view.toJSON())).toContain('"checkStroke":3.5');
});
