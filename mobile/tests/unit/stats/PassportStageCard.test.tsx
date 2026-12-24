import { render } from "@testing-library/react-native";
import { ScriptMasteryBreakdown, VocabularyBreakdown } from "../../../src/core/db/repositories";
import { LEARNING_PHASES } from "../../../src/engine/learningPathMeta";
import { PassportStageCard } from "../../../src/features/stats/components/PassportStageCard";
import { PassportStageItem } from "../../../src/features/stats/model/statsModel";

jest.mock("lucide-react-native", () => ({
  ChevronDown: () => null,
  ChevronRight: () => null,
  Lock: () => null,
}));

jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(),
}));

jest.mock("react-native-svg", () => ({
  __esModule: true,
  default: () => null,
  Circle: () => null,
  Path: () => null,
}));

jest.mock("../../../src/features/stats/components/ScriptInkMosaicSection", () => ({
  ScriptInkMosaicSection: () => null,
}));

jest.mock("../../../src/features/stats/components/StruggleWordsCard", () => ({
  StruggleWordsCard: () => null,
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

function makeBreakdown(overrides: Partial<VocabularyBreakdown> = {}): VocabularyBreakdown {
  return {
    total: 0,
    newCount: 0,
    learningCount: 0,
    reviewCount: 0,
    masteredCount: 0,
    dueNowCount: 0,
    avgFluencyMs: 0,
    ...overrides,
  };
}

function makeCefrStage(overrides: Partial<PassportStageItem> = {}): PassportStageItem {
  return {
    key: "stage_phase_phase_1",
    kind: "cefr_phase",
    titleNl: "Fase 1: Eerste gesprekken",
    cefrLabel: "A1",
    status: "active",
    defaultExpanded: true,
    showVocabOverview: true,
    stampLabelNl: null,
    summaryMetaNl: "0/4 hoofdstukken",
    phaseSummary: {
      phase: LEARNING_PHASES[0],
      lessons: [],
      passedChapters: 0,
      totalChapters: 4,
      allChaptersPassed: false,
      phaseExamKey: "phase_1",
      phaseExamPassed: false,
      phaseExamNeedsRemediation: false,
      phaseExamBestScore: null,
      isPhaseExamReady: false,
      isPhaseUnlocked: true,
      phaseLockMessageNl: null,
      isPhaseExamUnlocked: false,
      phaseExamLockMessageNl: null,
    },
    ...overrides,
  };
}

const EMPTY_STATE_TEXT =
  "Nog geen woorden beschikbaar. Zodra de woordenlijst is geladen, zie je hier je voortgang.";

function renderCard(options: {
  stage?: PassportStageItem;
  breakdown?: VocabularyBreakdown;
  dictionaryWordCount?: number;
}) {
  return render(
    <PassportStageCard
      stage={options.stage ?? makeCefrStage()}
      expanded
      onToggleExpand={jest.fn()}
      scriptMastery={EMPTY_SCRIPT_MASTERY}
      inkGroups={[]}
      breakdown={options.breakdown ?? makeBreakdown()}
      dictionaryWordCount={options.dictionaryWordCount ?? 0}
      struggleWords={[]}
      onPracticeWeakAll={jest.fn()}
      onPracticeSingleWeak={jest.fn()}
      onOpenAlphabet={jest.fn()}
      onPracticeStruggles={jest.fn()}
      onOpenLearnPath={jest.fn()}
    />
  );
}

describe("PassportStageCard", () => {
  test("renders a Dutch empty-state message instead of 0 / 0 or 0 / 1 when there are no words", async () => {
    const { getByText, queryByText } = await renderCard({
      breakdown: makeBreakdown(),
      dictionaryWordCount: 0,
    });

    expect(getByText("Woordenschat")).toBeTruthy();
    expect(getByText(EMPTY_STATE_TEXT)).toBeTruthy();
    expect(queryByText("0 / 0")).toBeNull();
    expect(queryByText("0 / 1")).toBeNull();
    expect(queryByText("Beheerst")).toBeNull();
    expect(queryByText("Aan het leren")).toBeNull();
    expect(queryByText("Nieuw")).toBeNull();
  });

  test("renders formatted total and legend when the database has words but none are learned yet", async () => {
    const { getByText, queryByText } = await renderCard({
      breakdown: makeBreakdown(),
      dictionaryWordCount: 1200,
    });

    expect(getByText("0 / 1.200")).toBeTruthy();
    expect(getByText("Beheerst")).toBeTruthy();
    expect(getByText("Aan het leren")).toBeTruthy();
    expect(getByText("Nieuw")).toBeTruthy();
    expect(getByText("1.200")).toBeTruthy();
    expect(queryByText(EMPTY_STATE_TEXT)).toBeNull();
  });

  test("renders accurate counts for mastered, in-progress, and new words", async () => {
    const { getByText, getAllByText } = await renderCard({
      breakdown: makeBreakdown({
        total: 40,
        masteredCount: 20,
        learningCount: 15,
        reviewCount: 5,
      }),
      dictionaryWordCount: 100,
    });

    expect(getByText("40 / 100")).toBeTruthy();
    expect(getAllByText("20")).toHaveLength(2);
    expect(getByText("60")).toBeTruthy();
  });

  test("hides the vocabulary section when showVocabOverview is false", async () => {
    const { queryByText } = await renderCard({
      stage: makeCefrStage({ showVocabOverview: false }),
      dictionaryWordCount: 0,
    });

    expect(queryByText("Woordenschat")).toBeNull();
    expect(queryByText(EMPTY_STATE_TEXT)).toBeNull();
  });

  test("renders full phase title without numberOfLines clipping and groups metadata in header accessibility label", async () => {
    const stage = makeCefrStage({
      titleNl: "Fase 7: Verdieping alledaags leven",
      cefrLabel: "A2",
      status: "completed",
      stampLabelNl: "Behaald",
      summaryMetaNl: "5/5 hoofdstukken",
    });
    const { getByText, getByRole } = await renderCard({ stage });

    const titleNode = getByText("Fase 7: Verdieping alledaags leven");
    expect(titleNode.props.numberOfLines).toBeUndefined();
    expect(getByText("A2")).toBeTruthy();
    expect(getByText("Behaald")).toBeTruthy();
    expect(getByText("5/5 hoofdstukken")).toBeTruthy();

    const headerButton = getByRole("button");
    expect(headerButton.props.accessible).toBe(true);
    expect(headerButton.props.accessibilityLabel).toBe(
      "Fase 7: Verdieping alledaags leven, A2, 5/5 hoofdstukken, Behaald"
    );
  });
});
