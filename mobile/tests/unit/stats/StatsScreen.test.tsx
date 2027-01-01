import React from "react";
import { StyleSheet, Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { ScriptMasteryBreakdown, VocabularyBreakdown } from "../../../src/core/db/repositories";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";
import StatsScreen from "../../../src/features/stats/StatsScreen";
import { PassportStageItem } from "../../../src/features/stats/model/statsModel";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

const mockCreateElement = React.createElement;
const mockText = Text;

jest.mock("lucide-react-native", () => ({
  ArrowRight: () => null,
  ChevronDown: () => null,
  ChevronRight: () => null,
  Lock: () => null,
  Settings: ({ size, color }: { size?: number; color?: string }) =>
    mockCreateElement(mockText, { testID: "settings-icon" }, `${size}|${color}`),
}));

jest.mock("react-native-svg", () => ({
  __esModule: true,
  default: () => null,
  Circle: () => null,
  Ellipse: () => null,
  G: () => null,
  Path: () => null,
  Rect: () => null,
}));

const mockPush = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
}));

jest.mock("../../../src/features/stats/components/RankHeroCard", () => ({
  RankHeroCard: () => null,
}));

jest.mock("../../../src/features/stats/components/OliveBranchWeekCard", () => ({
  OliveBranchWeekCard: () => null,
}));

const EMPTY_SCRIPT_MASTERY: ScriptMasteryBreakdown = {
  baseLetters: { learned: 0, mastered: 0, total: 0 },
  variants: { learned: 0, mastered: 0, total: 0 },
  vowels: { learned: 0, mastered: 0, total: 0 },
  totalItems: 0,
  learnedTotal: 0,
  masteredTotal: 0,
  weakItems: [],
  allItems: [],
};

const EMPTY_BREAKDOWN: VocabularyBreakdown = {
  total: 0,
  newCount: 0,
  learningCount: 0,
  reviewCount: 0,
  almostMasteredCount: 0,
  masteredCount: 0,
  dueNowCount: 0,
};

const SCRIPT_STAGE: PassportStageItem = {
  key: "stage_script",
  kind: "script",
  titleNl: "Deel 1: Het schrift",
  status: "completed",
  defaultExpanded: true,
  showVocabOverview: false,
  stampLabelNl: "92%",
  summaryMetaNl: "Schrift aangetoond",
  progressRatio: 1,
  scriptLessonsDone: 0,
  scriptLessonsTotal: 6,
  scriptShortcutIntroNl: "Je hebt Fasetoets 1 gehaald zonder alle schriftlessen te doen.",
};

const mockController = {
  currentStreak: 0,
  longestStreak: 0,
  practicedToday: false,
  restDays: 0,
  coveredDates: [],
  totalXp: 0,
  todayXp: 0,
  dailyGoalXp: 50,
  levelProgress: {
    level: 1,
    tier: { primaryColor: "#000000", secondaryColor: "#000000" },
  },
  weekCells: [],
  weekSummary: { totalXp: 0, totalStudySeconds: 0, activeDays: 0, defaultSelectedIndex: 0 },
  learnedKpi: { shortLabelNl: "0 woorden geleerd" },
  breakdown: EMPTY_BREAKDOWN,
  dictionaryWordCount: 0,
  scriptMastery: EMPTY_SCRIPT_MASTERY,
  inkGroups: [],
  struggleWords: [],
  passportStages: [SCRIPT_STAGE],
  toggleStage: jest.fn(),
  isStageExpanded: (_key: string, defaultExpanded: boolean) => defaultExpanded,
};

jest.mock("../../../src/features/stats/hooks/useStatsController", () => ({
  useStatsController: () => mockController,
}));

describe("StatsScreen shortcut script stage", () => {
  beforeEach(() => {
    mockPush.mockClear();
    jest.mocked(triggerSelectionHaptic).mockClear();
  });

  test("shows the same round settings button as Start and opens settings", async () => {
    const { getByLabelText, getByTestId } = await render(<StatsScreen />);
    const settingsBtn = getByLabelText("Instellingen");
    const style = StyleSheet.flatten(settingsBtn.props.style);

    expect(style.width).toBe(36);
    expect(style.height).toBe(36);
    expect(style.borderRadius).toBe(18);
    expect(style.marginRight).toBeUndefined();
    expect(style.borderWidth).toBe(1);
    expect(style.backgroundColor).toBe(buildSuryoyeTheme("light").surface);
    expect(style.borderColor).toBe(buildSuryoyeTheme("light").border);
    expect(getByTestId("settings-icon").props.children).toBe(
      `20|${buildSuryoyeTheme("light").textSecondary}`
    );

    await fireEvent.press(settingsBtn);

    expect(triggerSelectionHaptic).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith("/settings");
  });

  test("navigates to the alphabet practice route from Alfabet oefenen", async () => {
    const { getByText, queryByText } = await render(<StatsScreen />);

    expect(
      getByText("Je hebt Fasetoets 1 gehaald zonder alle schriftlessen te doen.")
    ).toBeTruthy();
    expect(queryByText("Letters")).toBeNull();

    await fireEvent.press(getByText("Alfabet oefenen"));

    expect(mockPush).toHaveBeenCalledWith("/alphabet/practice");
  });
});
