import { render, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import type { LessonWithProgress } from "../../../src/core/db/repositories";
import type { LearningNextAction } from "../../../src/engine/learningProgress";
import { createHeroCardStyles } from "../../../src/features/dashboard/components/heroCardStyles";
import { DashboardHeroCard } from "../../../src/features/dashboard/components/DashboardHeroCard";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";
import { getSertoTextStyle, SURAYT_FONTS } from "../../../src/theme/typography";

jest.mock("lucide-react-native", () => ({
  ArrowRight: () => null,
  ClipboardCheck: () => null,
  Lock: () => null,
}));

const LESSON: LessonWithProgress = {
  id: "lesson_10",
  slug: "lesson-10",
  titleNl: "Water, brood en gastvrijheid",
  titleSuraytLat: "Muklo",
  titleSuraytSerto: "ܡܽܘܟ݂ܠܳܐ",
  locationTheme: "Midyat",
  orderIndex: 3,
  coursePart: 2,
  sourceSection: "2.3",
  descriptionNl: "Testles",
  totalWords: 27,
  learnedWords: 20,
  knownFromEarlier: 0,
  masteredWords: 0,
  progressPercent: 74,
  examPassed: false,
  bestExamScore: null,
  needsRemediation: false,
  hasAttemptedExam: false,
  chapterState: "in_progress",
  isResumed: false,
};

jest.mock("expo-router", () => ({ useIsFocused: () => true }));

const HANDLERS = {
  onOpenLesson: jest.fn(),
  onOpenExam: jest.fn(),
  onOpenReview: jest.fn(),
  onOpenScriptLesson: jest.fn(),
  onOpenLearnPath: jest.fn(),
};

const EXAM_PARTS = {
  lesson: LESSON,
  examKey: "chapter_lesson_10",
  secondaryLesson: null,
  lockNoteNl: null,
};

const ACTIONS: [string, LearningNextAction][] = [
  ["lesson", { kind: "lesson", lesson: LESSON, phase: null }],
  ["remediate_exam", { kind: "remediate_exam", ...EXAM_PARTS }],
  ["chapter_exam", { kind: "chapter_exam", ...EXAM_PARTS }],
];

const renderHero = (action: LearningNextAction) =>
  render(<DashboardHeroCard firstRoundNewWords={null} action={action} {...HANDLERS} />);

afterEach(() => {
  useAppStore.setState({ scriptMode: "dual" });
});

test.each(ACTIONS)("%s hero stacks Surayt under the Dutch title", async (_kind, action) => {
  const view = await renderHero(action);

  expect(view.getByText("Water, brood & gastvrijheid")).toBeTruthy();
  const surayt = view.getByTestId("hero-surayt");
  expect(within(surayt).getByText("Muklo")).toBeTruthy();
  const serto = within(surayt).getByText(/\u0721/);
  const sertoText = StyleSheet.flatten(serto.props.style);
  const { fontSize, lineHeight, paddingHorizontal } = sertoText;
  // The greeting's font and size, with no weight that could make Android pick a system font.
  expect(sertoText.fontFamily).toBe(SURAYT_FONTS.sertoRegular);
  expect(sertoText.fontWeight).toBeUndefined();
  expect(sertoText.includeFontPadding).toBe(true);
  expect(fontSize).toBe(getSertoTextStyle("xl").fontSize);
  // Tighter than the app-wide 1.55, on this card only, to cut the white under the word.
  expect(lineHeight).toBeGreaterThanOrEqual(fontSize * 1.3);
  expect(lineHeight).toBeLessThanOrEqual(fontSize * 1.4);
  // Tight on both sides, but never zero: Android clips Serto swashes without any padding.
  expect(paddingHorizontal).toBeGreaterThan(0);
  expect(paddingHorizontal).toBeLessThanOrEqual(1);
  // The line height already leaves room for the vowel marks below, so no extra padding there.
  expect(StyleSheet.flatten(serto.props.style).paddingBottom).toBe(0);
  const latinStyle = StyleSheet.flatten(within(surayt).getByText("Muklo").props.style);
  expect(latinStyle.fontSize).toBeGreaterThanOrEqual(19);
  expect(StyleSheet.flatten(surayt.props.style)).toMatchObject({
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 0,
  });
});

test("the hero keeps its inner spacing tight", () => {
  const styles = createHeroCardStyles(buildSuryoyeTheme("light"));

  expect(styles.heroCard.padding).toBe(14);
  expect(styles.heroTopRow.marginBottom).toBe(4);
  expect(styles.heroSubText.marginBottom).toBe(8);
  expect(styles.scriptTilesRow.marginBottom).toBe(8);
  expect(styles.recoveryStepsRow.marginBottom).toBe(8);
  expect(styles.heroFooter.gap).toBe(6);
  expect(styles.heroFooterSpaced).toMatchObject({ gap: 6, marginTop: 0 });
});

test.each([
  ["latin_only", "Muklo", /\u0721/],
  ["serto_only", /\u0721/, "Muklo"],
] as const)("the hero follows the %s script setting", async (scriptMode, shown, hidden) => {
  useAppStore.setState({ scriptMode });
  const view = await renderHero(ACTIONS[0][1]);

  expect(view.getByText(shown)).toBeTruthy();
  expect(view.queryByText(hidden)).toBeNull();
});
