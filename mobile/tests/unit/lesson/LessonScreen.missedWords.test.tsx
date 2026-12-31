import { fireEvent, render } from "@testing-library/react-native";
import LessonScreen from "../../../src/features/lesson/LessonScreen";
import { resolveLessonCompletionState } from "../../../src/features/lesson/model/lessonCompletionModel";

const mockOpenPractice = jest.fn();
const mockPractice = jest.fn();
const MISSED = { wordIds: ["w_1"], missedAtMs: 5 };
let mockCtrl: Record<string, unknown>;
let mockParams: Record<string, string>;

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => mockParams,
  useNavigation: () => ({ setOptions: jest.fn() }),
  useFocusEffect: jest.fn(),
}));
jest.mock("../../../src/features/lesson/hooks/useLessonController", () => ({
  useLessonController: () => mockCtrl,
}));
jest.mock("../../../src/features/lesson/hooks/useMissedWordsPractice", () => ({
  useMissedWordsPractice: (missed: unknown) => mockPractice(missed),
}));

const snapshot = {
  lessonId: "lesson_03_slomo",
  lessonTitleNl: "Hallo",
  roundNumber: 1,
  totalRounds: 5,
  totalWords: 20,
  learnedWords: 4,
  examPassed: false,
  needsRemediation: false,
  isLocked: false,
  lockMessageNl: null,
  activeExamSession: null,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { id: "lesson_03_slomo" };
  mockPractice.mockImplementation((missed) => ({
    openCount: missed ? 1 : 0,
    practicedCount: 0,
    openPractice: mockOpenPractice,
  }));
  mockCtrl = {
    isCompleted: true,
    completionResolution: resolveLessonCompletionState({ mode: "normal", snapshot }),
    completionSnapshot: snapshot,
    missedWords: MISSED,
    firstTryCorrect: 3,
    firstTryTotal: 4,
    sessionXp: 40,
    isEarned: true,
    hasSessionProgress: false,
  };
});

test("a finished lesson offers its mistakes and opens them", async () => {
  const { getByText } = await render(<LessonScreen />);
  expect(mockPractice).toHaveBeenLastCalledWith(MISSED);
  await fireEvent.press(getByText("Oefen 1 gemist woord"));
  expect(mockOpenPractice).toHaveBeenCalledTimes(1);
});

test.each([
  ["a running lesson", { isCompleted: false }, {}],
  ["speaking practice", {}, { mode: "speaking" }],
  [
    "a chapter that already asks to practise mistakes",
    {
      completionResolution: resolveLessonCompletionState({
        mode: "normal",
        snapshot: { ...snapshot, needsRemediation: true },
      }),
    },
    {},
  ],
])("%s offers nothing", async (_label, ctrl, params) => {
  Object.assign(mockCtrl, ctrl);
  Object.assign(mockParams, params);
  await render(<LessonScreen />);
  expect(mockPractice).toHaveBeenLastCalledWith(null);
});
