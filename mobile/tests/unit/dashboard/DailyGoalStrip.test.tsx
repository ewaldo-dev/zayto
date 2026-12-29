import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { DailyGoalStrip } from "../../../src/features/dashboard/components/DailyGoalStrip";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("lucide-react-native", () => ({
  ChevronRight: () => null,
}));

describe("DailyGoalStrip", () => {
  beforeEach(() => {
    useAppStore.setState({ todayXp: 0, dailyGoalXp: 100 });
  });

  test("renders nothing when todayXp is 0 (Guardrail #1)", async () => {
    const { toJSON } = await render(<DailyGoalStrip onPress={jest.fn()} />);
    expect(toJSON()).toBeNull();
  });

  test("renders compact card with Small-Area hint at >= 50% and invokes onPress", async () => {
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

  test("omits filler hint below 50% and shows honest XP above dailyGoalXp", async () => {
    useAppStore.setState({ todayXp: 30, dailyGoalXp: 100 });
    const first = await render(<DailyGoalStrip onPress={jest.fn()} />);
    expect(first.getByRole("button").props.accessibilityLabel).toBe("Dagdoel: 30 / 100 XP, 30%");
    expect(first.queryByText(/Nog \d+ XP/i, { includeHiddenElements: true })).toBeNull();
    first.unmount();

    useAppStore.setState({ todayXp: 140, dailyGoalXp: 100 });
    const second = await render(<DailyGoalStrip onPress={jest.fn()} />);
    expect(second.getByRole("button").props.accessibilityLabel).toBe(
      "Dagdoel: 140 / 100 XP, 100%. Dagdoel behaald"
    );
    expect(second.getByText("140 / 100 XP", { includeHiddenElements: true })).toBeTruthy();
    expect(second.getByText("Dagdoel behaald", { includeHiddenElements: true })).toBeTruthy();
  });
});
