import { render } from "@testing-library/react-native";
import { StyleSheet, View } from "react-native";
import { LEVEL_TIERS, LevelProgress } from "../../../src/engine/levels";
import { RankHeroCard } from "../../../src/features/stats/components/RankHeroCard";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

const mockView = (props: object) => <View {...props} />;

jest.mock("lucide-react-native", () => ({
  BookCheck: () => null,
  Moon: () => null,
  Target: (props: object) => mockView({ testID: "goal-icon", ...props }),
}));

jest.mock("react-native-svg", () => ({
  __esModule: true,
  default: (props: object) => mockView(props),
  Circle: (props: object) => mockView({ testID: "ring", ...props }),
  Ellipse: (props: object) => mockView(props),
  G: (props: object) => mockView(props),
  Path: (props: object) => mockView(props),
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
        practicedToday
        restDays={0}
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
    expect(progressBar.props.accessibilityLabel).toBe("Dagdoel");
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
        practicedToday
        restDays={0}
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
    const streakLabel = getByText("Reeks, langste 25 dagen");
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
        practicedToday
        restDays={0}
        learnedKpi={{
          shortLabelNl: "40 woorden geleerd",
          valueLabel: "40",
          captionNl: "Woorden geleerd",
        }}
      />
    );

    expect(getByText("Vandaag: 75/100 XP (nog 25 XP)")).toBeTruthy();
  });

  test.each([
    [29, "saffronIndicator", "saffronText"],
    [30, "oliveIndicator", "oliveText"],
  ] as const)("at %i of 30 XP ring and bar are %s", async (todayXp, indicator, iconToken) => {
    const theme = buildSuryoyeTheme("light");
    const view = await render(
      <RankHeroCard
        levelProgress={makeLevelProgress(5, 1)}
        todayXp={todayXp}
        dailyGoalXp={30}
        currentStreak={3}
        longestStreak={3}
        practicedToday
        restDays={0}
        learnedKpi={{ shortLabelNl: "", valueLabel: "40", captionNl: "Woorden geleerd" }}
      />
    );
    expect(view.getAllByTestId("ring").at(-1)?.props.stroke).toBe(theme[indicator]);
    expect(view.getByTestId("goal-icon").props.color).toBe(theme[iconToken]);
    expect(JSON.stringify(view.getByRole("progressbar"))).toContain(theme[indicator]);
  });

  describe("streak details", () => {
    function renderStreak(props: {
      todayXp: number;
      currentStreak: number;
      practicedToday: boolean;
      restDays: number;
    }) {
      return render(
        <RankHeroCard
          levelProgress={makeLevelProgress(5, 1)}
          dailyGoalXp={30}
          longestStreak={props.currentStreak}
          learnedKpi={{
            shortLabelNl: "40 woorden geleerd",
            valueLabel: "40",
            captionNl: "Woorden geleerd",
          }}
          {...props}
        />
      );
    }

    test("invites with one answer, without an empty goal bar, while today is open", async () => {
      const day = { todayXp: 0, practicedToday: false, restDays: 0 };
      const fresh = await renderStreak({ ...day, currentStreak: 0 });
      expect(fresh.getByText("Eén goed antwoord start je reeks")).toBeTruthy();
      expect(fresh.queryByText(/rustdag/)).toBeNull();
      expect(fresh.queryByRole("progressbar")).toBeNull();
      await fresh.unmount();

      const running = await renderStreak({ ...day, currentStreak: 2 });
      expect(running.getByText("Eén goed antwoord en je reeks telt door")).toBeTruthy();
      expect(running.getByText("Nog 3 oefendagen en je spaart een rustdag")).toBeTruthy();
    });

    test("drops the invitation when a correct retry made today active without XP", async () => {
      const view = await renderStreak({
        todayXp: 0,
        currentStreak: 2,
        practicedToday: true,
        restDays: 0,
      });
      expect(view.queryByText(/Eén goed antwoord/)).toBeNull();
      expect(view.getByText("Vandaag: 0/30 XP")).toBeTruthy();
    });

    test.each([
      [true, "streak-twig-active"],
      [false, "streak-twig-open"],
    ])("the streak twig with today active %s is %s", async (practicedToday, testId) => {
      const view = await renderStreak({
        todayXp: 0,
        currentStreak: 2,
        practicedToday,
        restDays: 0,
      });
      const twigs = view.getAllByTestId(/^streak-twig-(active|open)$/, {
        includeHiddenElements: true,
      });
      // While today is open, the invitation above the tile has a twig too.
      expect(twigs.map((twig) => twig.props.testID)).toEqual(
        Array(practicedToday ? 1 : 2).fill(testId)
      );
    });

    test("shows the saved rest days as plain text", async () => {
      const view = await renderStreak({
        todayXp: 30,
        currentStreak: 12,
        practicedToday: true,
        restDays: 2,
      });
      const row = view.getByText(
        "2 rustdagen gespaard, meer kan niet. Ze vangen gemiste dagen vanzelf op."
      );
      expect(row.props.numberOfLines).toBeUndefined();
      expect(StyleSheet.flatten(row.props.style)).toMatchObject({ flex: 1, minWidth: 0 });
      expect(view.queryByRole("button")).toBeNull();
    });
  });
});
