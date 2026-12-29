import React from "react";
import { render } from "@testing-library/react-native";
import { ReviewSummaryView } from "../../../src/features/review/components/ReviewSummaryView";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("expo-router", () => ({
  useNavigation: () => ({
    isFocused: () => true,
    addListener: () => () => undefined,
  }),
}));

jest.mock("lucide-react-native", () => ({
  ArrowRight: () => null,
  CheckCircle2: () => null,
  ChevronRight: () => null,
  Sparkles: () => null,
}));

describe("ReviewSummaryView", () => {
  beforeEach(() => {
    useAppStore.setState({ todayXp: 0, dailyGoalXp: 100, currentStreak: 0 });
  });

  test("omits 0d reeks when currentStreak is 0 and shows Small-Area hint at >= 50%", async () => {
    useAppStore.setState({ todayXp: 75, dailyGoalXp: 100, currentStreak: 0 });

    const { getByText, queryByText } = await render(
      <ReviewSummaryView
        mode="due"
        cardCount={8}
        wordCount={8}
        scriptCount={0}
        accuracy={88}
        sessionXp={45}
        remainingWordDueCount={0}
        remainingScriptDueCount={0}
        onNextRound={jest.fn()}
        onFinish={jest.fn()}
      />
    );

    expect(getByText("Dagdoel")).toBeTruthy();
    expect(queryByText(/0d reeks/i)).toBeNull();
    expect(getByText("75 / 100 XP")).toBeTruthy();
    expect(getByText("Nog 25 XP tot je dagdoel")).toBeTruthy();
  });

  test("shows streak label when currentStreak > 0 and honest XP above dailyGoalXp", async () => {
    useAppStore.setState({ todayXp: 140, dailyGoalXp: 100, currentStreak: 4 });

    const { getByText } = await render(
      <ReviewSummaryView
        mode="due"
        cardCount={10}
        wordCount={10}
        scriptCount={0}
        accuracy={100}
        sessionXp={50}
        remainingWordDueCount={0}
        remainingScriptDueCount={0}
        onNextRound={jest.fn()}
        onFinish={jest.fn()}
      />
    );

    expect(getByText("Dagdoel (4d reeks)")).toBeTruthy();
    expect(getByText("140 / 100 XP")).toBeTruthy();
    expect(getByText("Dagdoel behaald")).toBeTruthy();
  });
});
