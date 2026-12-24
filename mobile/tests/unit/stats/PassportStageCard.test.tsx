import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import {
  ScriptMasteryBreakdown,
  ScriptMasteryItem,
  VocabularyBreakdown,
} from "../../../src/core/db/repositories";
import { LEARNING_PHASES } from "../../../src/engine/learningPathMeta";
import { PassportStageCard } from "../../../src/features/stats/components/PassportStageCard";
import { PassportStageItem } from "../../../src/features/stats/model/statsModel";

jest.mock("lucide-react-native", () => ({
  ArrowRight: () => null,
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
  Rect: () => null,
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

const WEAK_SCRIPT_ITEM: ScriptMasteryItem = {
  id: "letter_alap",
  kind: "base_letter",
  serto: "ܐ",
  sound: "a",
  nameLat: "Alap",
  status: "learning",
  isLearned: true,
  lapses: 2,
  totalReviews: 5,
  totalCorrect: 3,
  errorRatePercent: 40,
};

const WEAK_SCRIPT_MASTERY: ScriptMasteryBreakdown = {
  ...EMPTY_SCRIPT_MASTERY,
  baseLetters: { learned: 1, mastered: 0, total: 1 },
  totalItems: 1,
  learnedTotal: 1,
  weakItems: [WEAK_SCRIPT_ITEM],
  allItems: [WEAK_SCRIPT_ITEM],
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

function makePhaseStage(overrides: Partial<PassportStageItem> = {}): PassportStageItem {
  return {
    key: "stage_phase_phase_1",
    kind: "phase",
    titleNl: "Fase 1: Eerste gesprekken",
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

function makeScriptStage(overrides: Partial<PassportStageItem> = {}): PassportStageItem {
  return {
    key: "stage_script",
    kind: "script",
    titleNl: "Deel 1: Het schrift",
    status: "completed",
    defaultExpanded: false,
    showVocabOverview: false,
    stampLabelNl: "92%",
    summaryMetaNl: "Schrift aangetoond",
    scriptLessonsDone: 0,
    scriptLessonsTotal: 6,
    scriptShortcut: true,
    ...overrides,
  };
}

interface TestNode {
  props: { style?: unknown };
  parent: TestNode | null;
}

function findBodyStyle(node: TestNode): Record<string, unknown> {
  let current = node.parent;
  while (current) {
    const style = StyleSheet.flatten(current.props.style as never) as
      Record<string, unknown> | undefined;
    if (style?.borderTopWidth !== undefined && style?.marginTop !== undefined) {
      return style;
    }
    current = current.parent;
  }
  throw new Error("Body style was not found");
}

const EMPTY_STATE_TEXT =
  "Nog geen woorden beschikbaar. Zodra de woordenlijst is geladen, zie je hier je voortgang.";

function renderCard(options: {
  stage?: PassportStageItem;
  breakdown?: VocabularyBreakdown;
  dictionaryWordCount?: number;
  scriptMastery?: ScriptMasteryBreakdown;
  onOpenAlphabetPractice?: () => void;
}) {
  return render(
    <PassportStageCard
      stage={options.stage ?? makePhaseStage()}
      expanded
      onToggleExpand={jest.fn()}
      scriptMastery={options.scriptMastery ?? EMPTY_SCRIPT_MASTERY}
      inkGroups={[]}
      breakdown={options.breakdown ?? makeBreakdown()}
      dictionaryWordCount={options.dictionaryWordCount ?? 0}
      struggleWords={[]}
      onPracticeWeakAll={jest.fn()}
      onPracticeSingleWeak={jest.fn()}
      onOpenAlphabet={jest.fn()}
      onOpenAlphabetPractice={options.onOpenAlphabetPractice ?? jest.fn()}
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
      stage: makePhaseStage({ showVocabOverview: false }),
      dictionaryWordCount: 0,
    });

    expect(queryByText("Woordenschat")).toBeNull();
    expect(queryByText(EMPTY_STATE_TEXT)).toBeNull();
  });

  test("renders full phase title without numberOfLines clipping and groups metadata in header accessibility label", async () => {
    const stage = makePhaseStage({
      titleNl: "Fase 7: Verdieping alledaags leven",
      status: "completed",
      stampLabelNl: "Behaald",
      summaryMetaNl: "5/5 hoofdstukken",
    });
    const { getByText, getByRole } = await renderCard({ stage });

    const titleNode = getByText("Fase 7: Verdieping alledaags leven");
    expect(titleNode.props.numberOfLines).toBeUndefined();
    expect(getByText("Behaald")).toBeTruthy();
    expect(getByText("5/5 hoofdstukken")).toBeTruthy();

    const headerButton = getByRole("button");
    expect(headerButton.props.accessible).toBe(true);
    expect(headerButton.props.accessibilityLabel).toBe(
      "Fase 7: Verdieping alledaags leven, 5/5 hoofdstukken, Behaald"
    );
  });

  test("shortcut script stage shows the honest body, navigates to alphabet practice, and matches the phase divider spacing", async () => {
    const onOpenAlphabetPractice = jest.fn();
    const scriptCard = await renderCard({
      stage: makeScriptStage(),
      onOpenAlphabetPractice,
    });
    const shortcutMarker = scriptCard.getByText(
      "Je hebt het schrift aangetoond via de plaatsingstoets."
    );
    const action = scriptCard.getByText("Alfabet oefenen");
    expect(scriptCard.queryByText("Tekens bekijken of opfrissen")).toBeNull();
    expect(scriptCard.queryByText("Tekens verbergen")).toBeNull();
    expect(scriptCard.queryByText("Letters")).toBeNull();
    expect(scriptCard.queryByText("Geleerd 1/1")).toBeNull();
    expect(scriptCard.queryByText("Beheerst 0/1")).toBeNull();

    await fireEvent.press(action);
    expect(onOpenAlphabetPractice).toHaveBeenCalledTimes(1);

    const scriptBodyStyle = findBodyStyle(shortcutMarker as unknown as TestNode);
    await scriptCard.unmount();

    const phaseCard = await renderCard({ stage: makePhaseStage() });
    const phaseBodyStyle = findBodyStyle(
      phaseCard.getByText("Hoofdstukken") as unknown as TestNode
    );

    expect(scriptBodyStyle).toMatchObject({
      marginTop: 14,
      paddingTop: 14,
    });
    expect(scriptBodyStyle.marginTop).toBe(phaseBodyStyle.marginTop);
    expect(scriptBodyStyle.paddingTop).toBe(phaseBodyStyle.paddingTop);
    expect(scriptBodyStyle.borderTopWidth).toBe(phaseBodyStyle.borderTopWidth);
    expect(scriptBodyStyle.borderTopColor).toBe(phaseBodyStyle.borderTopColor);
  });

  test("shortcut script stage keeps weak items reachable without the mosaic", async () => {
    const { getByText, queryByText } = await renderCard({
      stage: makeScriptStage(),
      scriptMastery: WEAK_SCRIPT_MASTERY,
    });

    expect(getByText("Zwakke tekens")).toBeTruthy();
    expect(queryByText("Letters")).toBeNull();
    expect(queryByText("1/1 geleerd")).toBeNull();
    expect(queryByText("22/38")).toBeNull();
  });
});
