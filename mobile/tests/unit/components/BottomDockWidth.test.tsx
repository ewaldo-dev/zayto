import React from "react";
import { StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";
import ChapterStoryScreen from "../../../src/features/chapter-story/ChapterStoryScreen";
import LessonScreen from "../../../src/features/lesson/LessonScreen";
import ReviewSessionScreen from "../../../src/features/review/ReviewSessionScreen";

type View = Awaited<ReturnType<typeof render>>;
type Node = ReturnType<View["getByRole"]>;

const mockStory = {
  phase: "read",
  answersByQuestionId: {} as Record<string, string>,
};

jest.mock("react-native-safe-area-context", () => {
  const { View } = jest.requireActual("react-native");
  return {
    SafeAreaView: View,
    useSafeAreaInsets: () => ({ top: 0, bottom: 34, left: 0, right: 0 }),
  };
});
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ id: "x" }),
  useRouter: () => ({}),
  useNavigation: () => ({ setOptions: jest.fn() }),
  useFocusEffect: jest.fn(),
}));
jest.mock("../../../src/hooks/useSessionExitGuard", () => ({
  useSessionExitGuard: () => ({ requestExit: jest.fn() }),
}));
jest.mock("../../../src/hooks/useKeyboardHeight", () => ({
  useKeyboardHeight: () => ({
    keyboardLiftStyle: {},
    isKeyboardVisible: false,
    onContainerLayout: jest.fn(),
    containerRef: { current: null },
  }),
}));
jest.mock("../../../src/features/lesson/components/LessonStageView", () => ({
  LessonStageView: () => null,
}));
jest.mock("../../../src/features/chapter-story/components/StoryWordGlossModal", () => ({
  StoryWordGlossModal: () => null,
}));
jest.mock("../../../src/features/chapter-story/hooks/useChapterStoryController", () => ({
  useChapterStoryController: () => ({
    ...mockStory,
    story: { id: "x", titleNl: "Verhaal", sourceSection: "1" },
    readingMode: "reading",
    scriptMode: "both",
    questionIndex: 0,
    shuffledQuestions: [
      {
        id: "q",
        promptNl: "Vraag",
        optionsNl: ["ja", "nee"],
        correctOptionNl: "ja",
        explanationNl: "uitleg",
      },
    ],
    sentenceModels: [],
    openPostReviewIds: new Set(),
    pausedSentenceIdx: null,
    playbackSnapshot: { activeItemId: null, status: "idle", errorItemId: null },
    playbackRate: 1,
  }),
}));
jest.mock("../../../src/features/lesson/hooks/useLessonController", () => ({
  useLessonController: () => ({
    currentStep: { stepKey: "i", type: "intro" },
    roundData: {},
    steps: [{}],
    resolvedStepCount: 0,
    initialStepCount: 1,
  }),
}));
jest.mock("../../../src/features/review/hooks/useReviewSessionController", () => ({
  useReviewSessionController: () => ({
    currentStep: { stepKey: "r", type: "audio_only", word: { id: "w" }, options: [] },
    resolvedCardCount: 0,
    initialCardCount: 1,
    isAnswered: true,
  }),
}));
jest.mock("../../../src/features/quiz/components/QuizFeedbackDock", () => {
  const { Text } = jest.requireActual("react-native");
  return { QuizFeedbackDock: () => <Text>Juist</Text> };
});

const styleOf = (node: Node | null) => StyleSheet.flatten(node?.props.style) ?? {};

/** The dock is the closest ancestor with a hairline top border. */
function findDock(node: Node): Node {
  let current: Node | null = node;
  while (current && styleOf(current).borderTopWidth !== StyleSheet.hairlineWidth) {
    current = current.parent;
  }
  if (!current) throw new Error("No dock found");
  return current;
}

function ancestorsOf(node: Node): Node[] {
  const result: Node[] = [];
  for (let current = node.parent; current; current = current.parent) result.push(current);
  return result;
}

const expectFullWidth = (dock: Node) =>
  expect(ancestorsOf(dock).map((node) => styleOf(node).maxWidth)).not.toContain(640);

/** The content column keeps its width limit, so only the bars span a tablet. */
const expectCentered = (node: Node) =>
  expect(
    [node, ...ancestorsOf(node)].flatMap((entry) => [
      styleOf(entry).maxWidth,
      StyleSheet.flatten(entry.props.contentContainerStyle)?.maxWidth,
    ])
  ).toContain(640);

describe("bottom docks on tablet width", () => {
  beforeEach(() => {
    mockStory.phase = "read";
    mockStory.answersByQuestionId = {};
  });

  test("story reading: dock and script bar span the screen", async () => {
    const view = await render(<ChapterStoryScreen />);
    expectFullWidth(findDock(view.getByLabelText("Naar begripsvragen")));

    const bar = ancestorsOf(view.getByText("Beide")).find(
      (node) => styleOf(node).borderBottomWidth === StyleSheet.hairlineWidth
    );
    if (!bar) throw new Error("No script bar found");
    expectFullWidth(bar);
    expectCentered(view.getByText("Beide"));
  });

  test("story questions: the dock owns the bottom inset exactly once", async () => {
    mockStory.phase = "questions";
    mockStory.answersByQuestionId = { q: "ja" };
    const view = await render(<ChapterStoryScreen />);
    const dock = findDock(view.getByRole("button", { name: "Afronden" }));

    expectFullWidth(dock);
    expect(styleOf(dock).paddingBottom).toBe(44);
    expect(ancestorsOf(dock).map((node) => styleOf(node).paddingBottom ?? 0)).toEqual(
      ancestorsOf(dock).map(() => 0)
    );
    expectCentered(view.getByText("Vraag 1 van 1"));
  });

  test("lesson dock spans the screen and the top bar stays centered", async () => {
    const view = await render(<LessonScreen />);
    expectFullWidth(findDock(view.getByRole("button", { name: "Begrepen" })));
    expectCentered(view.getByLabelText("Sluiten"));
  });

  test("review dock spans the screen and the top bar stays centered", async () => {
    const view = await render(<ReviewSessionScreen />);
    expectFullWidth(findDock(view.getByText("Juist")));
    expectCentered(view.getByLabelText("Sluiten"));
  });
});
