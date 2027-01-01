import type React from "react";
import { render } from "@testing-library/react-native";
import { leaveSession } from "../../../src/engine/sessionFeedback";
import AlphabetPracticeScreen from "../../../src/features/alphabet/AlphabetPracticeScreen";
import ScriptLessonScreen from "../../../src/features/alphabet/ScriptLessonScreen";
import ChapterStoryScreen from "../../../src/features/chapter-story/ChapterStoryScreen";
import LessonScreen from "../../../src/features/lesson/LessonScreen";
import ReviewSessionScreen from "../../../src/features/review/ReviewSessionScreen";

const SO_FAR = { firstTryCorrect: 1, firstTryTotal: 2, spokenCount: 0, hasRightAnswer: true };
const mockReplace = jest.fn();
let mockConfirmExit = () => {};
let mockHasProgress = true;
const mockController = () => ({
  // Without content a screen shows its empty state, which needs no lesson data.
  questions: [],
  shuffledQuestions: [],
  answersByQuestionId: {},
  deck: null,
  story: null,
  roundData: null,
  steps: [],
  hasSessionProgress: mockHasProgress,
  sessionSoFar: SO_FAR,
});

jest.mock("lucide-react-native", () => new Proxy({}, { get: () => () => null }));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: jest.requireActual("react-native").View,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("expo-router", () => ({
  useRouter: () => ({ canGoBack: () => false, replace: mockReplace }),
  useLocalSearchParams: () => ({ id: "x" }),
  useNavigation: () => ({ setOptions: jest.fn() }),
  useFocusEffect: jest.fn(),
  usePathname: () => "/lesson/x",
}));
jest.mock("../../../src/hooks/useSessionExitGuard", () => ({
  useSessionExitGuard: ({ onConfirmExit }: { onConfirmExit: () => void }) => {
    mockConfirmExit = onConfirmExit;
    return { requestExit: onConfirmExit };
  },
}));
jest.mock("../../../src/engine/sessionFeedback", () => ({ leaveSession: jest.fn() }));
jest.mock("../../../src/engine/audio", () => ({ suraytAudio: { stop: jest.fn() } }));
jest.mock("../../../src/features/alphabet/hooks/useAlphabetPracticeController", () => ({
  useAlphabetPracticeController: () => mockController(),
}));
jest.mock("../../../src/features/alphabet/hooks/useScriptLessonController", () => ({
  useScriptLessonController: () => mockController(),
}));
jest.mock("../../../src/features/chapter-story/hooks/useChapterStoryController", () => ({
  useChapterStoryController: () => mockController(),
}));
jest.mock("../../../src/features/lesson/hooks/useLessonController", () => ({
  useLessonController: () => mockController(),
}));
jest.mock("../../../src/features/lesson/hooks/useMissedWordsPractice", () => ({
  useMissedWordsPractice: () => null,
}));
jest.mock("../../../src/features/review/hooks/useReviewSessionController", () => ({
  useReviewSessionController: () => mockController(),
}));

const SCREENS: [string, React.ComponentType, string][] = [
  ["lesson", LessonScreen, "/(tabs)/learn"],
  ["review", ReviewSessionScreen, "/(tabs)/review"],
  ["letter practice", AlphabetPracticeScreen, "/alphabet"],
  ["script lesson", ScriptLessonScreen, "/(tabs)/learn"],
  ["chapter story", ChapterStoryScreen, "/(tabs)/learn"],
];

beforeEach(() => {
  jest.clearAllMocks();
  mockHasProgress = true;
});

describe.each(SCREENS)("%s", (_name, Screen, destination) => {
  test("a confirmed exit halfway goes through leaveSession once, also after a double tap", async () => {
    await render(<Screen />);
    mockConfirmExit();
    mockConfirmExit();
    expect(jest.mocked(leaveSession).mock.calls).toEqual([[SO_FAR, expect.any(Function)]]);
    expect(mockReplace).not.toHaveBeenCalled();
    jest.mocked(leaveSession).mock.calls[0][1]();
    expect(mockReplace.mock.calls).toEqual([[destination]]);
  });

  test("without progress the exit only navigates", async () => {
    mockHasProgress = false;
    await render(<Screen />);
    mockConfirmExit();
    expect(leaveSession).not.toHaveBeenCalled();
    expect(mockReplace.mock.calls).toEqual([[destination]]);
  });
});
