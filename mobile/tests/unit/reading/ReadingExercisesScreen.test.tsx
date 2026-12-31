import { act, render } from "@testing-library/react-native";
import { playCue } from "../../../src/engine/feedbackSounds";
import ReadingExercisesScreen from "../../../src/features/reading/ReadingExercisesScreen";

type Mark = (qKey: string, status: "understood" | "practice") => void;

let mockId = "reading_1";
let mockProgress: Record<string, string> = {};
let mockMark: Mark = () => {};

jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: jest.fn(), canGoBack: () => true, back: jest.fn() }),
  useLocalSearchParams: () => ({ id: mockId }),
}));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock("../../../src/engine/feedbackSounds", () => ({ playCue: jest.fn() }));
jest.mock("../../../src/engine/audio", () => ({ suraytAudio: { stop: jest.fn() } }));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerNotificationHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
}));
jest.mock("../../../src/core/db/repositories", () => ({
  studyContentRepository: {
    getReadingTextById: (id: string) => ({
      id,
      sourceSection: "1.1",
      titleNl: "Verhaal",
      paragraphs: [],
      glossary: [],
      exercises: [
        { id: "ex", sectionKey: "A", layout: "open", items: [{ cells: ["a"] }, { cells: ["b"] }] },
      ],
    }),
    getReadingPreferences: () => ({ scriptMode: "both" }),
    getExerciseProgress: () => ({}),
    setExerciseQuestionStatus: (_id: string, qKey: string, status: string | null) => {
      mockProgress = { ...mockProgress };
      if (status) mockProgress[qKey] = status;
      else delete mockProgress[qKey];
      return mockProgress;
    },
  },
}));
jest.mock("../../../src/features/reading/components/ExerciseSummaryHeader", () => ({
  ExerciseSummaryHeader: () => null,
}));
jest.mock("../../../src/features/reading/components/ExerciseStorySheet", () => ({
  ExerciseStorySheet: () => null,
}));
jest.mock("../../../src/features/reading/components/GrammarTermSheet", () => ({
  GrammarTermSheet: () => null,
}));
jest.mock("../../../src/features/reading/components/OpenQuestionCard", () => ({
  OpenQuestionCard: ({ onSetStatus }: { onSetStatus: Mark }) => {
    mockMark = onSetStatus;
    return null;
  },
}));

const cues = () => jest.mocked(playCue).mock.calls.map(([cue]) => cue);
const mark: Mark = (qKey, status) => act(async () => mockMark(qKey, status));

describe("ReadingExercisesScreen cues", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockId = "reading_1";
    mockProgress = {};
  });

  test("only the first mark of an item sounds, and another story starts the phrase again", async () => {
    const view = await render(<ReadingExercisesScreen />);
    await mark("ex_0", "practice");
    expect(cues()).toEqual(["completion-1"]);
    await mark("ex_0", "understood");
    await mark("ex_0", "understood");
    expect(cues()).toEqual(["completion-1"]);
    await mark("ex_1", "understood");
    expect(cues()).toEqual(["completion-1", "completion-2"]);

    mockId = "reading_2";
    mockProgress = {};
    await view.rerender(<ReadingExercisesScreen />);
    await mark("ex_0", "understood");
    expect(cues().at(-1)).toBe("completion-1");
  });
});
