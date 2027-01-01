import React from "react";
import { render } from "@testing-library/react-native";
import { AlphabetPracticeSummary } from "../../../src/features/alphabet/components/AlphabetPracticeSummary";
import { ScriptLessonSummaryView } from "../../../src/features/alphabet/components/ScriptLessonSummaryView";
import { StoryCompletionView } from "../../../src/features/chapter-story/components/StoryCompletionView";
import { LessonSummaryView } from "../../../src/features/lesson/components/LessonSummaryView";
import { resolveLessonCompletionState } from "../../../src/features/lesson/model/lessonCompletionModel";
import { ReviewSummaryView } from "../../../src/features/review/components/ReviewSummaryView";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("lucide-react-native", () => new Proxy({}, { get: () => () => null }));
jest.mock("../../../src/features/store-review/hooks/useStoreReviewPrompt", () => ({
  useStoreReviewPrompt: jest.fn(),
}));

let mockIsStreakNext = false;
jest.mock("../../../src/features/streak-moment/engine/streakMomentEngine", () => ({
  isStreakMomentNext: () => mockIsStreakNext,
}));

const noop = jest.fn();
const snapshot = {
  lessonId: "lesson_03_slomo",
  lessonTitleNl: "Hallo",
  roundNumber: 2,
  totalRounds: 5,
  totalWords: 20,
  learnedWords: 8,
  examPassed: false,
  needsRemediation: false,
  isLocked: false,
  lockMessageNl: null,
  activeExamSession: null,
};

function lessonSummary(isEntryShortcut: boolean) {
  return (
    <LessonSummaryView
      resolution={resolveLessonCompletionState({ mode: "normal", snapshot, isEntryShortcut })}
      completionSnapshot={snapshot}
      wordCount={4}
      correctCount={9}
      totalCount={10}
      isEarned
      sessionXp={20}
      onPrimaryAction={noop}
      onSecondaryAction={noop}
    />
  );
}

const SUMMARIES: [string, React.ReactElement][] = [
  [
    "review",
    <ReviewSummaryView
      key="review"
      mode="due"
      cardCount={4}
      wordCount={4}
      scriptCount={0}
      accuracy={90}
      sessionXp={20}
      remainingWordDueCount={0}
      remainingScriptDueCount={0}
      onNextRound={noop}
      onFinish={noop}
    />,
  ],
  ["lesson", lessonSummary(false)],
  [
    "script lesson",
    <ScriptLessonSummaryView
      key="script"
      lessonTitleNl="Letters"
      summaryMeta={{
        accuracyPct: 100,
        passed: true,
        isEarned: true,
        earnedXp: 20,
        scriptProgress: {
          completedLessons: 1,
          totalLessons: 6,
          nextLesson: null,
          isPartTwoOpen: false,
        },
      }}
      isRemediationMode={false}
      isWeakMode={false}
      nextScriptLesson={null}
      onStartPhaseExam={noop}
      onOpenNextLesson={noop}
      onRestart={noop}
      onBack={noop}
    />,
  ],
  [
    "alphabet practice",
    <AlphabetPracticeSummary
      key="alphabet"
      correctCount={4}
      totalCount={5}
      earnedXp={20}
      onRestart={noop}
      onBack={noop}
    />,
  ],
  [
    "chapter story",
    <StoryCompletionView
      key="story"
      storyTitleNl="Op reis"
      totalCount={2}
      correctCount={2}
      completionResult={null}
      onFinishToPath={noop}
      onOpenPostReview={noop}
      onRestartStory={noop}
    />,
  ],
];

describe("active day line in session summaries", () => {
  test.each(SUMMARIES)(
    "the %s summary shows it below the card, once active",
    async (_, summary) => {
      useAppStore.setState({
        todayXp: 20,
        dailyGoalXp: 60,
        currentStreak: 1,
        practicedToday: true,
      });
      const active = await render(summary);
      const serialized = JSON.stringify(active.toJSON());
      const lineAt = serialized.indexOf("Vandaag actief, reeks van 1 dag");
      expect(lineAt).toBeGreaterThan(serialized.indexOf('"progressbar"'));
      expect(
        active.getByTestId("streak-twig-active", { includeHiddenElements: true })
      ).toBeTruthy();
      expect(active.queryByText("Dagdoel behaald")).toBeNull();
      await active.unmount();

      useAppStore.setState({ practicedToday: false });
      const inactive = await render(summary);
      expect(inactive.queryByText(/Vandaag actief/)).toBeNull();
    }
  );

  test.each(SUMMARIES)(
    "the %s summary keeps it back when the streak screen follows",
    async (_, summary) => {
      useAppStore.setState({ todayXp: 20, currentStreak: 1, practicedToday: true });
      mockIsStreakNext = true;
      const view = await render(summary);
      mockIsStreakNext = false;
      // It stays away once the streak screen is closed, so nothing jumps under the learner.
      await view.rerender(summary);
      expect(view.queryByText(/Vandaag actief/)).toBeNull();
      expect(view.getByRole("progressbar")).toBeTruthy();
    }
  );

  test("a lesson that ended before any practice shows no day status", async () => {
    useAppStore.setState({ todayXp: 20, currentStreak: 1, practicedToday: true });
    const view = await render(lessonSummary(true));
    expect(view.queryByText(/Vandaag actief/)).toBeNull();
  });
});
