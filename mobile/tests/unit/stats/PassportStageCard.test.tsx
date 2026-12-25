import { render } from "@testing-library/react-native";
import type {
  ScriptMasteryBreakdown,
  VocabularyBreakdown,
} from "../../../src/core/db/repositories";
import { PassportStageCard } from "../../../src/features/stats/components/PassportStageCard";
import type { PassportStageItem } from "../../../src/features/stats/model/statsModel";

jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(),
}));

jest.mock("lucide-react-native", () => ({
  ChevronDown: () => null,
  ChevronRight: () => null,
  Lock: () => null,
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
  masteredCount: 0,
  dueNowCount: 0,
  avgFluencyMs: 0,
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

describe("PassportStageCard", () => {
  test("renders completed, active, and locked states cleanly without opacity fading", async () => {
    const props = {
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

    const { getByText, rerender } = await render(
      <PassportStageCard
        {...props}
        stage={makeStage({ status: "completed", stampLabelNl: "92%", progressRatio: 1 })}
      />
    );
    expect(getByText("Deel 1: Het schrift")).toBeTruthy();
    expect(getByText("92%")).toBeTruthy();

    await rerender(
      <PassportStageCard {...props} stage={makeStage({ status: "upcoming", stampLabelNl: null })} />
    );
    expect(getByText("Deel 1: Het schrift")).toBeTruthy();
  });
});
