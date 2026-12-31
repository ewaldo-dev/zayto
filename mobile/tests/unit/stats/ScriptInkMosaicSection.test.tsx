import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { ScriptMasteryBreakdown, ScriptMasteryItem } from "../../../src/core/db/repositories";
import { ScriptInkMosaicSection } from "../../../src/features/stats/components/ScriptInkMosaicSection";
import { InkMosaicGroup } from "../../../src/features/stats/model/statsModel";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

jest.mock("lucide-react-native", () => ({
  ArrowRight: () => null,
  ChevronDown: () => null,
  ChevronRight: () => null,
  X: () => null,
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("react-native-svg", () => ({
  __esModule: true,
  default: () => null,
  Rect: () => null,
}));

const WEAK_ITEM: ScriptMasteryItem = {
  id: "letter_alap",
  kind: "base_letter",
  serto: "ܐ",
  sound: "a",
  nameLat: "Alap",
  status: "learning",
  isLearned: true,
  totalReviews: 5,
  totalCorrect: 3,
};

const MASTERY: ScriptMasteryBreakdown = {
  baseLetters: { learned: 1, mastered: 0, total: 1 },
  variants: { learned: 0, mastered: 0, total: 0 },
  vowels: { learned: 0, mastered: 0, total: 0 },
  totalItems: 1,
  learnedTotal: 1,
  masteredTotal: 0,
  weakItems: [WEAK_ITEM],
  allItems: [WEAK_ITEM],
};

const GROUPS: InkMosaicGroup[] = [
  {
    key: "base_letter",
    labelNl: "Letters",
    learned: 1,
    mastered: 0,
    total: 1,
    items: [
      {
        id: WEAK_ITEM.id,
        kind: WEAK_ITEM.kind,
        serto: WEAK_ITEM.serto,
        sound: WEAK_ITEM.sound,
        nameLat: WEAK_ITEM.nameLat,
        inkState: "learning",
        needsAttention: true,
        masteryRatio: 0.5,
      },
    ],
  },
];

const SHORTCUT_INTRO = "Je hebt Fasetoets 1 gehaald zonder alle schriftlessen te doen.";

async function renderSection(options: { shortcutMode: boolean; mastery?: ScriptMasteryBreakdown }) {
  const handlers = {
    onPracticeWeakAll: jest.fn(),
    onPracticeSingleWeak: jest.fn(),
    onOpenAlphabet: jest.fn(),
    onOpenAlphabetPractice: jest.fn(),
  };
  const result = await render(
    <ScriptInkMosaicSection
      mastery={options.mastery ?? MASTERY}
      groups={GROUPS}
      lessonsDone={0}
      lessonsTotal={6}
      shortcutIntroNl={options.shortcutMode ? SHORTCUT_INTRO : undefined}
      {...handlers}
    />
  );
  return { ...result, handlers };
}

describe("ScriptInkMosaicSection shortcut mode", () => {
  test("stacks the explanation above a real alphabet practice action without a mosaic or toggle", async () => {
    const { getByText, queryByText, handlers } = await renderSection({ shortcutMode: true });
    const theme = buildSuryoyeTheme("light");

    const intro = getByText(SHORTCUT_INTRO);
    const action = getByText("Alfabet oefenen");

    expect(queryByText("Losse tekens zijn optioneel")).toBeNull();
    expect(queryByText("Tekens bekijken of opfrissen")).toBeNull();
    expect(queryByText("Tekens verbergen")).toBeNull();
    expect(queryByText("Letters")).toBeNull();
    expect(queryByText("Wat betekenen deze stappen?")).toBeNull();
    expect(queryByText("1/1 geleerd")).toBeNull();
    expect(queryByText("Geleerd 1/1")).toBeNull();
    expect(queryByText("Beheerst 0/1")).toBeNull();
    expect(intro.props.numberOfLines).toBeUndefined();
    expect(action.props.numberOfLines).toBeUndefined();

    const headerStyle = StyleSheet.flatten(intro.parent?.props.style);
    expect(headerStyle).toMatchObject({
      flexDirection: "column",
      alignItems: "flex-start",
      gap: 10,
    });

    const introStyle = StyleSheet.flatten(intro.props.style);
    expect(introStyle).toMatchObject({
      alignSelf: "stretch",
      color: theme.textSecondary,
    });

    const actionPressable = action.parent;
    const actionStyle = StyleSheet.flatten(actionPressable?.props.style);
    expect(actionStyle).toMatchObject({
      minHeight: 40,
      justifyContent: "center",
    });
    expect(actionPressable?.props.accessibilityRole).toBe("button");
    expect(actionPressable?.props.accessibilityState?.expanded).toBeUndefined();

    await fireEvent.press(action);

    expect(handlers.onOpenAlphabetPractice).toHaveBeenCalledTimes(1);
    expect(queryByText("Letters")).toBeNull();
  });

  test("keeps weak items reachable without rendering the mosaic or learned counters", async () => {
    const { getByLabelText, getByText, queryByText, handlers } = await renderSection({
      shortcutMode: true,
    });

    expect(getByText("Zwakke tekens")).toBeTruthy();
    expect(queryByText("Letters")).toBeNull();
    expect(queryByText("1/1 geleerd")).toBeNull();
    expect(queryByText("22/38")).toBeNull();

    await fireEvent.press(getByText("Oefen 1 teken"));
    expect(handlers.onPracticeWeakAll).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByLabelText("Oefen teken Alap (a)"));
    expect(handlers.onPracticeSingleWeak).toHaveBeenCalledWith(WEAK_ITEM.id);
  });

  test("shows only the explanation and action when there are no weak items", async () => {
    const { getByText, queryByText } = await renderSection({
      shortcutMode: true,
      mastery: { ...MASTERY, weakItems: [] },
    });

    expect(getByText(SHORTCUT_INTRO)).toBeTruthy();
    expect(getByText("Alfabet oefenen")).toBeTruthy();
    expect(queryByText("Zwakke tekens")).toBeNull();
  });

  test("regular mode keeps the mosaic, learned/mastered metrics, and alphabet link", async () => {
    const { getByText, queryByText, handlers } = await renderSection({ shortcutMode: false });

    expect(getByText("Open alfabet")).toBeTruthy();
    expect(getByText("Geleerd 1/1")).toBeTruthy();
    expect(getByText("Beheerst 0/1")).toBeTruthy();
    expect(getByText("Letters")).toBeTruthy();
    expect(getByText("1/1 geleerd")).toBeTruthy();
    expect(getByText("Even herhalen")).toBeTruthy();
    expect(queryByText(SHORTCUT_INTRO)).toBeNull();
    expect(queryByText("Alfabet oefenen")).toBeNull();

    await fireEvent.press(getByText("Open alfabet"));
    expect(handlers.onOpenAlphabet).toHaveBeenCalledTimes(1);
  });

  test("explains the grouped dot colour and opens the steps", async () => {
    const { getByText, queryByText } = await renderSection({ shortcutMode: false });

    expect(getByText("Beheerst")).toBeTruthy();
    expect(getByText("Geleerd, nog niet beheerst")).toBeTruthy();
    expect(getByText("Nieuw")).toBeTruthy();
    expect(queryByText("Aan het leren")).toBeNull();

    await fireEvent.press(getByText("Wat betekenen deze stappen?"));
    expect(getByText("Bijna beheerst")).toBeTruthy();
  });
});
