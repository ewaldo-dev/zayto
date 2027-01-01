import type { ReactElement } from "react";
import { BackHandler, Platform } from "react-native";
import { act, render } from "@testing-library/react-native";
import AlphabetPracticeScreen from "../../../src/features/alphabet/AlphabetPracticeScreen";
import ScriptLessonScreen from "../../../src/features/alphabet/ScriptLessonScreen";
import ChapterStoryScreen from "../../../src/features/chapter-story/ChapterStoryScreen";
import LessonScreen from "../../../src/features/lesson/LessonScreen";
import ReviewSessionScreen from "../../../src/features/review/ReviewSessionScreen";

const mockRouter = {
  back: jest.fn(),
  replace: jest.fn(),
  push: jest.fn(),
  canGoBack: () => true,
};
const mockSetOptions = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useNavigation: () => ({ setOptions: mockSetOptions }),
  useFocusEffect: (effect: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual<typeof import("react")>("react");
    useEffect(() => effect(), [effect]);
  },
}));
jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual<object>("react-native-safe-area-context"),
  useSafeAreaInsets: () => ({ top: 24, right: 0, bottom: 48, left: 0 }),
}));

let mockIsNext = true;
const mockHeld: (() => void)[] = [];
jest.mock("../../../src/features/streak-moment/engine/streakMomentEngine", () => ({
  isStreakMomentNext: () => mockIsNext,
  leaveThroughStreakMoment: (action: () => void) => {
    if (mockIsNext) mockHeld.push(action);
    else action();
  },
}));
jest.mock("../../../src/features/post-session/engine/postSessionOfferEngine", () => ({
  claimPostSessionOffer: () => null,
}));

/** Props of the summary that is on screen. */
let mockSummary: Record<string, (...args: unknown[]) => unknown> = {};
const mockCapture = (props: typeof mockSummary) => {
  mockSummary = props;
  return null;
};
jest.mock("../../../src/features/lesson/components/LessonSummaryView", () => ({
  LessonSummaryView: (props: never) => mockCapture(props),
}));
jest.mock("../../../src/features/review/components/ReviewSummaryView", () => ({
  ReviewSummaryView: (props: never) => mockCapture(props),
}));
jest.mock("../../../src/features/alphabet/components/AlphabetPracticeSummary", () => ({
  AlphabetPracticeSummary: (props: never) => mockCapture(props),
}));
jest.mock("../../../src/features/alphabet/components/ScriptLessonSummaryView", () => ({
  ScriptLessonSummaryView: (props: never) => mockCapture(props),
}));
jest.mock("../../../src/features/chapter-story/components/StoryCompletionView", () => ({
  StoryCompletionView: (props: never) => mockCapture(props),
}));

const mockAgain = jest.fn();
const mockMissedWords = jest.fn();
let mockPrimaryKind = "next_round";
jest.mock("../../../src/features/lesson/hooks/useLessonController", () => ({
  useLessonController: () => ({
    isCompleted: true,
    hasSessionProgress: false,
    completionResolution: {
      primaryAction: { kind: mockPrimaryKind },
      secondaryAction: { kind: "go_to_learn_path" },
    },
    loadRound: mockAgain,
    steps: [],
  }),
}));
jest.mock("../../../src/features/lesson/hooks/useMissedWordsPractice", () => ({
  useMissedWordsPractice: () => ({
    openCount: 2,
    practicedCount: 0,
    openPractice: mockMissedWords,
  }),
}));
jest.mock("../../../src/features/review/hooks/useReviewSessionController", () => ({
  useReviewSessionController: () => ({
    isCompleted: true,
    hasSessionProgress: false,
    startNewRound: mockAgain,
  }),
}));
jest.mock("../../../src/features/alphabet/hooks/useAlphabetPracticeController", () => ({
  useAlphabetPracticeController: () => ({
    questions: [{}],
    currentIndex: 0,
    isFinished: true,
    handleRestart: mockAgain,
  }),
}));
jest.mock("../../../src/features/alphabet/hooks/useScriptLessonController", () => ({
  useScriptLessonController: () => ({
    deck: { lesson: { dashboardTitleNl: "Les 1" } },
    summaryMeta: { passed: true },
    handleRestart: mockAgain,
  }),
}));
jest.mock("../../../src/features/chapter-story/hooks/useChapterStoryController", () => ({
  useChapterStoryController: () => ({
    story: { titleNl: "Op reis", sourceSection: "1.1" },
    phase: "complete",
    answersByQuestionId: {},
    shuffledQuestions: [],
    handleOpenPostCompletionReview: mockAgain,
    handleRestartStory: mockAgain,
  }),
}));

const navigations = () =>
  [mockRouter.back, mockRouter.replace, mockRouter.push, mockAgain].reduce(
    (sum, fn) => sum + fn.mock.calls.length,
    0
  );

const originalOs = Platform.OS;
const setOs = (value: string) =>
  Object.defineProperty(Platform, "OS", { configurable: true, value });
let backListeners: (() => boolean)[] = [];
let backSpy: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  mockIsNext = true;
  mockHeld.length = 0;
  mockSummary = {};
  mockParams = { id: "x" };
  mockPrimaryKind = "next_round";
  backListeners = [];
  setOs("android");
  backSpy = jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, handler) => {
    const listener = handler as () => boolean;
    backListeners.push(listener);
    return { remove: () => void (backListeners = backListeners.filter((l) => l !== listener)) };
  });
});

afterEach(() => {
  setOs(originalOs);
  backSpy.mockRestore();
});

const SCREENS: [string, ReactElement, string[]][] = [
  ["lesson", <LessonScreen key="l" />, ["onPrimaryAction", "onSecondaryAction"]],
  ["review", <ReviewSessionScreen key="r" />, ["onNextRound", "onFinish"]],
  ["alphabet practice", <AlphabetPracticeScreen key="a" />, ["onRestart", "onBack"]],
  [
    "script lesson",
    <ScriptLessonScreen key="s" />,
    ["onStartPhaseExam", "onOpenNextLesson", "onRestart", "onBack"],
  ],
  [
    "chapter story",
    <ChapterStoryScreen key="c" />,
    ["onFinishToPath", "onOpenPostReview", "onRestartStory"],
  ],
];
const EXITS = SCREENS.flatMap(([name, screen, exits]) =>
  exits.map((exit) => [name, exit, screen] as const)
);

describe("every way out of a result passes the streak screen", () => {
  test.each(EXITS)("%s: %s waits for it, then runs once", async (_name, exit, screen) => {
    await render(screen);
    await act(async () => void mockSummary[exit]("script_02"));
    expect(mockHeld).toHaveLength(1);
    expect(navigations()).toBe(0);
    await act(async () => mockHeld[0]());
    expect(navigations()).toBe(1);
  });

  test.each(SCREENS)("%s: Android back waits for it too", async (_name, screen) => {
    await render(screen);
    await act(async () => {
      expect([...backListeners].reverse().some((listener) => listener())).toBe(true);
    });
    expect(mockHeld).toHaveLength(1);
    expect(navigations()).toBe(0);
    await act(async () => mockHeld[0]());
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  test.each(SCREENS)("%s: swiping back on iOS cannot slip past it", async (_name, screen) => {
    setOs("ios");
    await render(screen);
    expect(mockSetOptions).toHaveBeenLastCalledWith({ gestureEnabled: false });
  });
});

describe("where the streak screen does not belong", () => {
  test("the missed words of a lesson open directly and come back to its result", async () => {
    await render(<LessonScreen />);
    const { openPractice } = mockSummary.missedWords as unknown as { openPractice: () => void };
    await act(async () => openPractice());
    expect(mockMissedWords).toHaveBeenCalledTimes(1);
    expect(mockHeld).toHaveLength(0);
  });

  test("a mistakes round from a lesson returns to that lesson without it", async () => {
    mockParams = { mode: "missed", words: "w1", from: "lesson" };
    await render(<ReviewSessionScreen />);
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(mockHeld).toHaveLength(0);
    expect(mockSetOptions).not.toHaveBeenCalledWith({ gestureEnabled: false });
  });
});
