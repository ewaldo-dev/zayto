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
  Flame: () => null,
  Leaf: () => null,
  Sparkles: () => null,
}));

describe("ReviewSummaryView", () => {
  beforeEach(() => {
    useAppStore.setState({ todayXp: 0, dailyGoalXp: 100, currentStreak: 0, practicedToday: false });
  });

  test("a mistakes round says that today's mistakes were practised", async () => {
    const { getByText, queryByText } = await render(
      <ReviewSummaryView
        mode="missed"
        cardCount={3}
        wordCount={3}
        scriptCount={0}
        accuracy={100}
        sessionXp={30}
        remainingWordDueCount={0}
        remainingScriptDueCount={0}
        onNextRound={jest.fn()}
        onFinish={jest.fn()}
      />
    );
    expect(getByText("Je hebt je fouten van vandaag geoefend.")).toBeTruthy();
    expect(queryByText(/moeilijke woorden/)).toBeNull();
  });

  test("omits the streak line when today is not active and shows Small-Area hint at >= 50%", async () => {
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
    expect(queryByText(/reeks/i)).toBeNull();
    expect(getByText("75 / 100 XP")).toBeTruthy();
    expect(getByText("Nog 25 XP tot je dagdoel")).toBeTruthy();
  });

  test("shows the active day apart from the goal and honest XP above dailyGoalXp", async () => {
    useAppStore.setState({
      todayXp: 140,
      dailyGoalXp: 100,
      currentStreak: 4,
      practicedToday: true,
    });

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

    expect(getByText("Dagdoel")).toBeTruthy();
    expect(getByText("Vandaag actief, reeks van 4 dagen")).toBeTruthy();
    expect(getByText("140 / 100 XP")).toBeTruthy();
    expect(getByText("Dagdoel behaald")).toBeTruthy();
  });

  test.each([
    [0, 0, "Ronde voltooid!", "Je fouten komen terug in de herhaling."],
    [49, 0, "Ronde voltooid!", "Je fouten komen terug in de herhaling."],
    [0, 3, "Ronde voltooid!", "Nog 3 woorden klaar voor vandaag"],
    [50, 0, "Helemaal bijgewerkt!", "Je geheugen is weer aangescherpt voor vandaag."],
  ])("with %i%% correct and %i words left it says %s", async (accuracy, left, title, subtitle) => {
    const { getByText } = await render(
      <ReviewSummaryView
        mode="due"
        cardCount={8}
        wordCount={8}
        scriptCount={0}
        accuracy={accuracy}
        sessionXp={0}
        remainingWordDueCount={left}
        remainingScriptDueCount={0}
        onNextRound={jest.fn()}
        onFinish={jest.fn()}
      />
    );
    expect(getByText(title)).toBeTruthy();
    expect(getByText(subtitle)).toBeTruthy();
  });
});
