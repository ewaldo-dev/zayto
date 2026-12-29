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

jest.mock("../../../src/components/suryoye-ui/display/LevelBadge", () => ({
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
    const { getByText, getByRole } = await render(
      <RankHeroCard
        levelProgress={makeLevelProgress(9, 2)}
        todayXp={50}
        dailyGoalXp={50}
        currentStreak={12}
        longestStreak={25}
        learnedKpi={{
          shortLabelNl: "142 woorden geleerd",
          valueLabel: "142",
          captionNl: "Woorden geleerd",
        }}
      />
    );

    const titleNode = getByText("Mšamšono: Hoeder");
    expect(titleNode.props.numberOfLines).toBeUndefined();

    expect(getByText("Niveau 9")).toBeTruthy();

    const dailyNode = getByText("Vandaag: 50/50 XP (doel behaald)");
    expect(dailyNode.props.numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(dailyNode.props.style)).toMatchObject({
      flexShrink: 1,
      minWidth: 0,
    });

    const progressBar = getByRole("progressbar");
    expect(progressBar.props.accessibilityValue).toMatchObject({
      min: 0,
      max: 100,
      now: 100,
    });
  });

  test("renders symmetrical 2-line KPI tiles with tabular numerals and clamps daily progress", async () => {
    const { getByText, getByRole } = await render(
      <RankHeroCard
        levelProgress={makeLevelProgress(12, 3)}
        todayXp={20}
        dailyGoalXp={50}
        currentStreak={12}
        longestStreak={25}
        learnedKpi={{
          shortLabelNl: "142 woorden geleerd",
          valueLabel: "142",
          captionNl: "Woorden geleerd",
        }}
      />
    );

    expect(getByText("Niveau 12")).toBeTruthy();
    expect(getByText("Sofro: Kalligraaf").props.numberOfLines).toBeUndefined();

    const streakValue = getByText("12 dagen");
    const streakLabel = getByText("Reeks (max 25d)");
    const learnedValue = getByText("142");
    const learnedLabel = getByText("Woorden geleerd");

    for (const node of [streakValue, streakLabel, learnedValue, learnedLabel]) {
      expect(node.props.numberOfLines).toBeUndefined();
      expect(StyleSheet.flatten(node.props.style)).toMatchObject({
        flexShrink: 1,
        minWidth: 0,
      });
    }

    expect(StyleSheet.flatten(streakValue.props.style).fontVariant).toEqual(["tabular-nums"]);
    expect(StyleSheet.flatten(learnedValue.props.style).fontVariant).toEqual(["tabular-nums"]);
    expect(getByRole("progressbar").props.accessibilityValue.now).toBe(40);
  });

  test("uses Small-Area remaining XP copy at >= 50% of daily goal", async () => {
    const { getByText } = await render(
      <RankHeroCard
        levelProgress={makeLevelProgress(5, 1)}
        todayXp={75}
        dailyGoalXp={100}
        currentStreak={3}
        longestStreak={3}
        learnedKpi={{
          shortLabelNl: "40 woorden geleerd",
          valueLabel: "40",
          captionNl: "Woorden geleerd",
        }}
      />
    );

    expect(getByText("Vandaag: 75/100 XP (nog 25 XP)")).toBeTruthy();
  });
});
