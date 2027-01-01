import { render } from "@testing-library/react-native";
import AlphabetPracticeScreen from "../../../src/features/alphabet/AlphabetPracticeScreen";

jest.mock("lucide-react-native", () => new Proxy({}, { get: () => () => null }));
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({}),
  useRouter: () => ({}),
  useNavigation: () => ({ setOptions: jest.fn() }),
  useFocusEffect: jest.fn(),
}));
jest.mock("../../../src/hooks/useSessionExitGuard", () => ({
  useSessionExitGuard: () => ({ requestExit: jest.fn() }),
}));
jest.mock("../../../src/engine/audio", () => ({ suraytAudio: {} }));
jest.mock("../../../src/features/quiz/components/AudioPromptCard", () => ({
  AudioPromptCard: () => null,
}));
jest.mock("../../../src/features/quiz/components/ScriptOptionGrid", () => ({
  ScriptOptionGrid: () => null,
}));
jest.mock("../../../src/features/writing/components/WritingExerciseStep", () => ({
  WritingExerciseStep: () => null,
}));
jest.mock("../../../src/features/alphabet/components/AlphabetPracticeSummary", () => ({
  AlphabetPracticeSummary: () => null,
}));
jest.mock("../../../src/features/alphabet/hooks/useAlphabetPracticeController", () => ({
  useAlphabetPracticeController: () => ({
    questions: [{}, {}],
    currentIndex: 0,
    isFinished: false,
    ...mockPractice,
  }),
}));

let mockPractice: Record<string, unknown> = { current: undefined, selectedId: null };
const answeredWith = (selectedId: string, explanationNl?: string) => ({
  selectedId,
  current: {
    id: "q",
    type: "audio_to_serto",
    promptTitleNl: "Welke Serto-letter hoor je?",
    options: [],
    correctOptionId: "b",
    explanationNl,
  },
});

describe("AlphabetPracticeScreen", () => {
  test("keeps the last answer clear of the system navigation bar", async () => {
    const { toJSON } = await render(<AlphabetPracticeScreen />);
    const root = toJSON() as unknown as { type: string; props: { edges: unknown } };
    expect(root.type).toBe("RNCSafeAreaView");
    expect(root.props.edges).toMatchObject({ top: "additive", bottom: "additive" });
  });

  test.each([
    ["b", "Bet", "Goed!"],
    ["v", "Bet", "Niet goed. Bet"],
    ["v", undefined, "Niet goed"],
  ])("answer %s with extra %s reads %s", async (selectedId, explanationNl, spoken) => {
    mockPractice = answeredWith(selectedId, explanationNl);
    const view = await render(<AlphabetPracticeScreen />);
    expect(view.getByTestId("answer-verdict").props.accessibilityLabel).toBe(spoken);
    expect(view.getByLabelText("Volgende")).toBeTruthy();
  });
});
