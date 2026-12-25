import { render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { LEVEL_TIERS, LevelProgress } from "../../../src/engine/levels";
import { RankHeroCard } from "../../../src/features/stats/components/RankHeroCard";

jest.mock("lucide-react-native", () => ({
  BookCheck: () => null,
  Flame: () => null,
  Target: () => null,
}));

jest.mock("react-native-svg", () => ({
  __esModule: true,
  default: () => null,
  Circle: () => null,
}));

jest.mock("../../../src/components/suryoye-ui/LevelBadge", () => ({
  LevelBadge: () => null,
}));

function makeLevelProgress(level: number, tierIndex: number): LevelProgress {
  return {
    level,
    tier: LEVEL_TIERS[tierIndex],
    totalXp: 2312,
    xpIntoLevel: 120,
    xpForNextLevel: 300,
    xpRemaining: 180,
    progressPercent: 40,
  };
}

describe("RankHeroCard", () => {
  test("renders full rank title with diacritics and colon without numberOfLines clipping beside Niveau pill", async () => {
    const { getByText } = await render(
      <RankHeroCard
        levelProgress={makeLevelProgress(9, 2)}
        todayXp={50}
        dailyGoalXp={50}
        currentStreak={12}
        longestStreak={25}
        learnedKpi={{ shortLabelNl: "142 woorden geleerd" }}
      />
    );

    const titleNode = getByText("Mšamšono: Hoeder");
    expect(titleNode.props.numberOfLines).toBeUndefined();

    const levelNode = getByText("Niveau 9");
    expect(levelNode).toBeTruthy();

    const dailyNode = getByText("Vandaag: 50/50 XP (doel behaald)");
    expect(dailyNode.props.numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(dailyNode.props.style)).toMatchObject({
      flexShrink: 1,
      minWidth: 0,
    });
  });

  test("allows footer KPI pills to wrap cleanly with explicit flexShrink on Text", async () => {
    const { getByText } = await render(
      <RankHeroCard
        levelProgress={makeLevelProgress(12, 3)}
        todayXp={20}
        dailyGoalXp={50}
        currentStreak={12}
        longestStreak={25}
        learnedKpi={{ shortLabelNl: "142 woorden geleerd" }}
      />
    );

    expect(getByText("Niveau 12")).toBeTruthy();
    expect(getByText("Sofro: Kalligraaf").props.numberOfLines).toBeUndefined();

    const streakNode = getByText("12d (max 25d)");
    const learnedNode = getByText("142 woorden geleerd");

    expect(streakNode.props.numberOfLines).toBeUndefined();
    expect(learnedNode.props.numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(streakNode.props.style)).toMatchObject({
      flexShrink: 1,
      minWidth: 0,
    });
    expect(StyleSheet.flatten(learnedNode.props.style)).toMatchObject({
      flexShrink: 1,
      minWidth: 0,
    });
  });
});
