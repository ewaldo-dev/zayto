import React from "react";
import { StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";
import { AlphabetPracticeSummary } from "../../../src/features/alphabet/components/AlphabetPracticeSummary";
import { ScriptLessonSummaryView } from "../../../src/features/alphabet/components/ScriptLessonSummaryView";
import { StoryCompletionView } from "../../../src/features/chapter-story/components/StoryCompletionView";
import { ExamReportView } from "../../../src/features/exam/components/ExamReportView";
import { LessonSummaryView } from "../../../src/features/lesson/components/LessonSummaryView";
import {
  type LessonCompletionSnapshot,
  type LessonSessionMode,
  resolveLessonCompletionState,
} from "../../../src/features/lesson/model/lessonCompletionModel";
import { ReviewSummaryView } from "../../../src/features/review/components/ReviewSummaryView";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

const mockCreateElement = React.createElement;
const mockIconView = "View";
const mockUseWindowDimensions = jest.fn();

jest.mock(
  "lucide-react-native",
  () =>
    new Proxy(
      {},
      {
        get: (_target, name) => () =>
          mockCreateElement(mockIconView, { testID: `icon-${String(name)}` }),
      }
    )
);
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockUseWindowDimensions(),
}));
jest.mock("../../../src/features/store-review/hooks/useStoreReviewPrompt", () => ({
  useStoreReviewPrompt: jest.fn(),
}));

const noop = jest.fn();
const hidden = { includeHiddenElements: true };
const BASE_SNAPSHOT: LessonCompletionSnapshot = {
  lessonId: "lesson_03_slomo",
  lessonTitleNl: "Hallo",
  roundNumber: 5,
  totalRounds: 5,
  totalWords: 20,
  learnedWords: 20,
  examPassed: false,
  needsRemediation: false,
  hasAttemptedExam: false,
  isLocked: false,
  lockMessageNl: null,
  activeExamSession: null,
};

const OPEN_EXAM = { examKey: "exam_lesson_03_slomo", remainingSec: 600 };

function lesson(
  overrides: Partial<LessonCompletionSnapshot> = {},
  options: { isEntryShortcut?: boolean; mode?: LessonSessionMode } = {},
  { isEarned = true, isNothingSpoken = false } = {}
) {
  const snapshot = { ...BASE_SNAPSHOT, ...overrides };
  const { isEntryShortcut, mode = "normal" } = options;
  return (
    <LessonSummaryView
      resolution={resolveLessonCompletionState({
        mode,
        snapshot,
        isEntryShortcut,
        isNothingSpoken,
      })}
      completionSnapshot={snapshot}
      wordCount={4}
      correctCount={isEarned ? 9 : 4}
      totalCount={10}
      isEarned={isEarned}
      sessionXp={20}
      onPrimaryAction={noop}
      onSecondaryAction={noop}
    />
  );
}

const review = (accuracy = 90) => (
  <ReviewSummaryView
    mode="due"
    cardCount={4}
    wordCount={4}
    scriptCount={0}
    accuracy={accuracy}
    sessionXp={20}
    remainingWordDueCount={0}
    remainingScriptDueCount={0}
    onNextRound={noop}
    onFinish={noop}
  />
);

const script = (passed: boolean) => (
  <ScriptLessonSummaryView
    lessonTitleNl="Letters A"
    summaryMeta={{
      passed,
      isSaved: true,
      wasAlreadyPassed: false,
      isEarned: passed,
      accuracyPct: passed ? 90 : 50,
      earnedXp: 20,
    }}
    isRemediationMode={false}
    isWeakMode={false}
    nextScriptLesson={null}
    onStartPhaseExam={noop}
    onOpenNextLesson={noop}
    onRestart={noop}
    onBack={noop}
  />
);

const alphabet = (correctCount = 8) => (
  <AlphabetPracticeSummary
    correctCount={correctCount}
    totalCount={10}
    earnedXp={20}
    onRestart={noop}
    onBack={noop}
  />
);

const story = (correctCount = 1) => (
  <StoryCompletionView
    storyTitleNl="Het gezin"
    totalCount={2}
    correctCount={correctCount}
    completionResult={{ awardedXp: 20 } as never}
    onFinishToPath={noop}
    onOpenPostReview={noop}
    onRestartStory={noop}
  />
);

const exam = (passed: boolean) => (
  <ExamReportView
    examTitle="Hoofdstuktoets"
    evaluation={{
      passed,
      totalPct: passed ? 90 : 40,
      totalCorrect: 9,
      totalQuestions: 10,
      pillarScores: [],
      missedWordIds: [],
      missedQuestions: [],
    }}
    examLevel="normal"
    canChangeExamLevel={false}
    isOutcomeSaved
    abortReason={null}
    onStartRemediation={noop}
    onBack={noop}
  />
);

type View = Awaited<ReturnType<typeof render>>;
const hasOlive = (view: View) => view.queryByTestId("olive-celebration", hidden) !== null;
const pieceCount = (view: View) => view.queryAllByTestId("olive-piece", hidden).length;

describe("the olive on result screens", () => {
  beforeEach(() => {
    mockUseWindowDimensions.mockReturnValue({ width: 390, height: 844, fontScale: 1, scale: 2 });
    useAppStore.setState({
      showLevelUpModal: false,
      todayXp: 30,
      dailyGoalXp: 60,
      sessionEndSeq: 1,
      practicedToday: true,
    });
  });

  test.each([
    ["lesson", lesson({ learnedWords: 8 }), 80],
    ["review", review(), 80],
    ["script lesson", script(true), 72],
    ["alphabet", alphabet(), 72],
    ["story", story(), 72],
    ["exam", exam(true), 80],
  ])("%s: passed shows the olive in a badge of the same size", async (_name, element, badge) => {
    const view = await render(element);
    const root = view.getByTestId("olive-celebration", hidden);
    expect(StyleSheet.flatten(root.parent?.props.style)).toMatchObject({
      width: badge,
      height: badge,
    });
    for (const button of view.getAllByRole("button")) {
      expect(button.props.accessibilityState?.disabled ?? false).toBe(false);
    }
  });

  test.each([
    ["script lesson", script(false), "icon-Award"],
    ["exam", exam(false), "icon-ShieldAlert"],
    [
      "lesson that was already complete",
      lesson({}, { isEntryShortcut: true }),
      "icon-ClipboardCheck",
    ],
  ])("%s: nothing achieved keeps the icon", async (_name, element, icon) => {
    const view = await render(element);
    expect(hasOlive(view)).toBe(false);
    expect(view.getByTestId(icon, hidden)).toBeTruthy();
  });

  test.each([
    ["the last new words of a chapter", {}, {}, 8],
    ["the last words while the exam is locked", { isLocked: true }, {}, 8],
    ["a round halfway a chapter", { learnedWords: 8 }, {}, 0],
    ["a round after an exam attempt", { hasAttemptedExam: true }, {}, 0],
    ["a passed chapter", { examPassed: true }, {}, 0],
    ["a refresher round", {}, { mode: "refresh" as const }, 0],
  ])("%s: %#", async (_name, snapshot, options, pieces) => {
    expect(pieceCount(await render(lesson(snapshot, options)))).toBe(pieces);
  });

  test.each([
    ["review", review()],
    ["script lesson", script(true)],
    ["alphabet", alphabet()],
    ["story", story()],
    ["lesson", lesson({ learnedWords: 8 })],
  ])("%s: reaching the daily goal makes it leap", async (_name, element) => {
    useAppStore.setState({ todayXp: 65 });
    expect(pieceCount(await render(element))).toBe(8);
  });

  test.each([
    ["a story with a mistake", story()],
    ["a round before remediation", lesson({ needsRemediation: true })],
    ["a round while an exam is open", lesson({ activeExamSession: OPEN_EXAM })],
  ])("%s: the olive stands on an olive disc", async (_name, element) => {
    const view = await render(element);
    const disc = view.getByTestId("olive-celebration", hidden).parent;
    expect(StyleSheet.flatten(disc?.props.style).backgroundColor).toBe(
      buildSuryoyeTheme("light").oliveSoft
    );
  });

  test("a perfect score alone changes nothing", async () => {
    const view = await render(review(100));
    expect(pieceCount(view)).toBe(0);
  });

  test.each([
    ["lesson", lesson({ learnedWords: 8 }, {}, { isEarned: false }), "Ronde voltooid!"],
    [
      "catch-up round",
      lesson({}, { mode: "speaking" }, { isEarned: false, isNothingSpoken: true }),
      "Bewaard voor later",
    ],
    ["review", review(49), "Je fouten komen terug in de herhaling."],
    ["alphabet", alphabet(0), "Met elke ronde worden de letters vertrouwder."],
    ["story", story(0), /Lees het gerust nog eens rustig na/],
  ])("%s: not earned gets a calm leaf and honest words", async (_name, element, copy) => {
    useAppStore.setState({ todayXp: 65 });
    const view = await render(element);
    expect(hasOlive(view)).toBe(false);
    const leaf = view.getByTestId("icon-Leaf", hidden);
    expect(StyleSheet.flatten(leaf.parent?.props.style).backgroundColor).toBe(
      buildSuryoyeTheme("light").oliveSoft
    );
    expect(view.getByText(copy)).toBeTruthy();
    expect(view.queryByText(/goed geoefend|goed begrepen|bijgewerkt/i)).toBeNull();
  });
});
