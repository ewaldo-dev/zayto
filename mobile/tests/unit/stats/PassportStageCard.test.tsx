import { StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";
import type {
  ScriptMasteryBreakdown,
  VocabularyBreakdown,
} from "../../../src/core/db/repositories";
import { PassportStageCard } from "../../../src/features/stats/components/PassportStageCard";
import { getLearningPath } from "../../../src/engine/learningPathMeta";
import type { PassportStageItem } from "../../../src/features/stats/model/statsModel";
import { SURYOYE_PALETTE } from "../../../src/theme/colors";

const LEARNING_PHASES = getLearningPath().phases;

jest.mock("lucide-react-native", () => ({
  ChevronDown: () => null,
  ChevronRight: () => null,
  Lock: () => null,
  Signpost: () => null,
}));

jest.mock("react-native-svg", () => ({
  __esModule: true,
  default: () => null,
  Circle: () => null,
  Path: () => null,
}));

const EMPTY_SCRIPT_MASTERY: ScriptMasteryBreakdown = {
  baseLetters: { total: 22, learned: 0, mastered: 0 },
  variants: { total: 6, learned: 0, mastered: 0 },
  vowels: { total: 10, learned: 0, mastered: 0 },
  totalItems: 38,
  learnedTotal: 0,
  masteredTotal: 0,
  weakItems: [],
  allItems: [],
};

const EMPTY_VOCAB: VocabularyBreakdown = {
  total: 0,
  newCount: 0,
  learningCount: 0,
  reviewCount: 0,
  almostMasteredCount: 0,
  masteredCount: 0,
  dueNowCount: 0,
};

function makeStage(overrides: Partial<PassportStageItem>): PassportStageItem {
  return {
    key: "stage_test",
    kind: "script",
    titleNl: "Deel 1: Het schrift",
    status: "active",
    defaultExpanded: false,
    showVocabOverview: false,
    stampLabelNl: null,
    summaryMetaNl: "12/38 tekens geleerd",
    progressRatio: 0.32,
    ...overrides,
  };
}

const PROPS = {
  expanded: false,
  onToggleExpand: jest.fn(),
  scriptMastery: EMPTY_SCRIPT_MASTERY,
  inkGroups: [],
  breakdown: EMPTY_VOCAB,
  dictionaryWordCount: 0,
  struggleWords: [],
  onPracticeWeakAll: jest.fn(),
  onPracticeSingleWeak: jest.fn(),
  onOpenAlphabet: jest.fn(),
  onOpenAlphabetPractice: jest.fn(),
  onPracticeStruggles: jest.fn(),
  onOpenLearnPath: jest.fn(),
};

describe("PassportStageCard", () => {
  test("renders completed, active, and locked states cleanly without opacity fading", async () => {
    const { getByText, rerender } = await render(
      <PassportStageCard
        {...PROPS}
        stage={makeStage({ status: "completed", stampLabelNl: "92%", progressRatio: 1 })}
      />
    );
    expect(getByText("Deel 1: Het schrift")).toBeTruthy();
    expect(getByText("92%")).toBeTruthy();

    await rerender(
      <PassportStageCard {...PROPS} stage={makeStage({ status: "upcoming", stampLabelNl: null })} />
    );
    expect(getByText("Deel 1: Het schrift")).toBeTruthy();
  });

  test("announces the date and the best score apart", async () => {
    const { getByRole } = await render(
      <PassportStageCard
        {...PROPS}
        stage={makeStage({
          status: "completed",
          stampLabelNl: "92%",
          summaryMetaNl: "Behaald op 14 dec 2026",
        })}
      />
    );
    const header = getByRole("button");
    expect(header.props.accessibilityLabel).toBe("Deel 1: Het schrift, Behaald op 14 dec 2026");
    expect(header.props.accessibilityValue).toEqual({ text: "92%" });
  });

  test("draws a border around the active chapter only", async () => {
    const lessons = ["lesson_a", "lesson_b", "lesson_c"].map((id) => ({
      id,
      chapterState: "in_progress",
    }));
    const phaseSummary = { phase: LEARNING_PHASES[0], lessons } as unknown as NonNullable<
      PassportStageItem["phaseSummary"]
    >;
    const { getByTestId } = await render(
      <PassportStageCard
        {...PROPS}
        expanded
        stage={makeStage({ kind: "phase", phaseSummary, activeLessonId: "lesson_b" })}
      />
    );
    const borders = lessons.map(
      ({ id }) => StyleSheet.flatten(getByTestId(`chapter-segment-${id}`).props.style).borderWidth
    );
    expect(borders).toEqual([undefined, 1.5, undefined]);
  });

  test("keeps the active and locked states on the shared card shell", async () => {
    const theme = SURYOYE_PALETTE.light;
    const { toJSON, rerender } = await render(
      <PassportStageCard {...PROPS} stage={makeStage({ status: "active" })} />
    );
    const card = () => StyleSheet.flatten(toJSON()?.props.style);
    expect(card()).toMatchObject({
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.activeCardBorder,
    });
    expect(card().shadowColor).toBeUndefined();

    await rerender(<PassportStageCard {...PROPS} stage={makeStage({ status: "upcoming" })} />);
    expect(card()).toMatchObject({
      backgroundColor: theme.disabledSurface,
      borderColor: theme.border,
    });
  });

  test("renders a neutral expandable state for phases before the start point", async () => {
    const theme = SURYOYE_PALETTE.light;
    const { getByRole, getByTestId, toJSON } = await render(
      <PassportStageCard
        {...PROPS}
        stage={makeStage({
          kind: "phase",
          status: "before_start",
          stampLabelNl: null,
          summaryMetaNl: "Vóór je startpunt",
        })}
      />
    );
    expect(getByTestId("passport-before-start-icon-stage_test")).toBeTruthy();
    expect(getByRole("button")).toBeTruthy();
    const card = StyleSheet.flatten(toJSON()?.props.style);
    expect(card.borderColor).toBe(theme.border);
    expect(card.backgroundColor).not.toBe(theme.disabledSurface);
  });
});
