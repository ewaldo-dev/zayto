import { render } from "@testing-library/react-native";
import AlphabetPracticeScreen from "../../../src/features/alphabet/AlphabetPracticeScreen";

jest.mock("lucide-react-native", () => new Proxy({}, { get: () => () => null }));
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({}),
  useRouter: () => ({}),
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
    current: undefined,
    currentIndex: 0,
    selectedId: null,
    isFinished: false,
  }),
}));

describe("AlphabetPracticeScreen", () => {
  test("keeps the last answer clear of the system navigation bar", async () => {
    const { toJSON } = await render(<AlphabetPracticeScreen />);
    const root = toJSON() as unknown as { type: string; props: { edges: unknown } };
    expect(root.type).toBe("RNCSafeAreaView");
    expect(root.props.edges).toMatchObject({ top: "additive", bottom: "additive" });
  });
});
