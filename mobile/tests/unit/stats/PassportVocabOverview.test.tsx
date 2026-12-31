import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render, within } from "@testing-library/react-native";
import type { VocabularyBreakdown } from "../../../src/core/db/repositories";
import { MASTERY_STEPS } from "../../../src/core/progress/masteryLabels";
import { PassportVocabOverview } from "../../../src/features/stats/components/PassportVocabOverview";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme, type ThemeMode } from "../../../src/theme/colors";
import { contrastRatio } from "../../helpers/contrast";

jest.mock("lucide-react-native", () => ({
  ChevronDown: () => null,
  ChevronRight: () => null,
  X: () => null,
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

const BAR_PARTS = ["growing", "almost_mastered", "mastered"];
const LEARNED_STEPS = MASTERY_STEPS.filter((step) => step.status !== "new");

function makeBreakdown(
  learningCount: number,
  reviewCount: number,
  almostMasteredCount: number,
  masteredCount: number
): VocabularyBreakdown {
  return {
    total: 200,
    newCount: 0,
    learningCount,
    reviewCount,
    almostMasteredCount,
    masteredCount,
    dueNowCount: 0,
  };
}

const renderOverview = (breakdown: VocabularyBreakdown, dictionaryWordCount = 1833) =>
  render(<PassportVocabOverview breakdown={breakdown} dictionaryWordCount={dictionaryWordCount} />);

type Screen = Awaited<ReturnType<typeof renderOverview>>;

function readPart(screen: Screen, status: string) {
  return StyleSheet.flatten(screen.getByTestId(`vocab-part-${status}`).props.style);
}

const countOf = (screen: Screen, status: string, count: string) =>
  within(screen.getByTestId(`legend-${status}`)).getByText(count);

describe("PassportVocabOverview", () => {
  beforeEach(() => {
    useAppStore.setState({ themeMode: "light" });
  });

  test("shows four learned steps with a count and the distance to the next milestone", async () => {
    const screen = await renderOverview(makeBreakdown(30, 20, 6, 3));

    for (const [idx, count] of ["30", "20", "6", "3"].entries()) {
      const { status, labelNl } = LEARNED_STEPS[idx];
      expect(countOf(screen, status, count)).toBeTruthy();
      expect(screen.getByText(labelNl)).toBeTruthy();
    }
    expect(screen.getByText("Nog 41 tot 100")).toBeTruthy();
    expect(screen.queryByText("Nieuw")).toBeNull();
    expect(screen.queryByText(/1\.833/)).toBeNull();
    const bar = screen.getByRole("progressbar");
    expect(bar.props.accessibilityLabel).toBe("Woordenschat: 59 woorden geleerd. Nog 41 tot 100");
    expect(bar.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 59 });
  });

  test("fills the bar towards the milestone and keeps the rest open", async () => {
    const screen = await renderOverview(makeBreakdown(30, 20, 6, 3));
    const parts = BAR_PARTS.map((part) => readPart(screen, part).flexGrow);
    expect(parts).toEqual([50, 6, 3]);
    expect(readPart(screen, "open").flexGrow).toBe(41);
  });

  test("names the first milestone before any word is learned", async () => {
    const screen = await renderOverview(makeBreakdown(0, 0, 0, 0));
    expect(screen.getByText("Eerste mijlpaal: 25 woorden")).toBeTruthy();
  });

  test("keeps one mastered word visible and a nearly full bar open", async () => {
    const screen = await renderOverview(makeBreakdown(498, 0, 0, 1));
    expect(readPart(screen, "mastered").flexGrow).toBeGreaterThanOrEqual(3);
    expect(readPart(screen, "open").flexGrow).toBeGreaterThan(0);
    expect(screen.queryByTestId("vocab-part-almost_mastered")).toBeNull();
  });

  test("always lists all four steps, also without learned words", async () => {
    const screen = await renderOverview(makeBreakdown(0, 0, 0, 0));
    for (const { status } of LEARNED_STEPS) {
      expect(countOf(screen, status, "0")).toBeTruthy();
    }
    for (const part of BAR_PARTS) expect(screen.queryByTestId(`vocab-part-${part}`)).toBeNull();
  });

  test("closes the bar once every word is learned", async () => {
    const screen = await renderOverview(makeBreakdown(100, 50, 30, 20), 200);
    expect(screen.getByText("Alle woorden geleerd")).toBeTruthy();
    expect(screen.queryByTestId("vocab-part-open")).toBeNull();
  });

  test("shows a lower count without loss wording", async () => {
    const screen = await renderOverview(makeBreakdown(0, 0, 0, 3));
    await screen.rerender(
      <PassportVocabOverview breakdown={makeBreakdown(0, 1, 0, 2)} dictionaryWordCount={1833} />
    );
    expect(countOf(screen, "mastered", "2")).toBeTruthy();
    expect(screen.queryByText(/verloren|gezakt|minder/i)).toBeNull();
  });

  test("opens and closes the explanation of every step", async () => {
    const screen = await renderOverview(makeBreakdown(1, 0, 0, 0));
    expect(screen.queryByText(MASTERY_STEPS[0].explanationNl)).toBeNull();

    const row = screen.getByRole("button", { name: "Wat betekenen deze stappen?" });
    expect(StyleSheet.flatten(row.props.style).minHeight).toBeGreaterThanOrEqual(44);
    await fireEvent.press(row);
    for (const step of MASTERY_STEPS) {
      expect(screen.getByText(step.explanationNl)).toBeTruthy();
    }

    await fireEvent.press(screen.getByLabelText("Sluiten"));
    expect(screen.queryByText(MASTERY_STEPS[0].explanationNl)).toBeNull();
  });

  test.each<ThemeMode>(["light", "dark"])(
    "the parts are easy to tell apart in %s",
    async (mode) => {
      useAppStore.setState({ themeMode: mode });
      const screen = await renderOverview(makeBreakdown(10, 10, 10, 10));
      const theme = buildSuryoyeTheme(mode);
      const fills = BAR_PARTS.map((part) => String(readPart(screen, part).backgroundColor));
      for (const fill of fills) {
        expect(contrastRatio(fill, theme.surfaceElevated)).toBeGreaterThanOrEqual(3);
      }
      const inOrder = [...fills, String(readPart(screen, "open").backgroundColor)];
      inOrder.slice(1).forEach((fill, index) => {
        expect(contrastRatio(fill, inOrder[index])).toBeGreaterThanOrEqual(1.5);
      });
      const dots = LEARNED_STEPS.map(({ status }) => {
        const dot = within(screen.getByTestId(`legend-${status}`)).getByTestId("legend-dot");
        return StyleSheet.flatten(dot.props.style).backgroundColor;
      });
      expect(dots).toEqual([fills[0], fills[0], fills[1], fills[2]]);
      const bar = StyleSheet.flatten(screen.getByRole("progressbar").props.style);
      expect(bar.gap).toBeGreaterThanOrEqual(2);
    }
  );

  test("explains an empty dictionary instead of a bar", async () => {
    const screen = await renderOverview({ ...makeBreakdown(0, 0, 0, 0), total: 0 }, 0);
    expect(screen.getByText(/Nog geen woorden beschikbaar/)).toBeTruthy();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });
});
