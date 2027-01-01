import { fireEvent, render } from "@testing-library/react-native";
import AlphabetPracticeScreen from "../../../src/features/alphabet/AlphabetPracticeScreen";

const mockController = {
  questions: [{}, {}],
  current: undefined,
  currentIndex: 0,
  selectedId: null,
  isFinished: false,
  quizFocus: "all",
  silentMode: false,
  writingMuted: true,
  handleUnmuteWriting: jest.fn(),
  toggleSilent: jest.fn(),
};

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
  useAlphabetPracticeController: () => mockController,
}));

describe("AlphabetPracticeScreen session controls", () => {
  test("shows muted writing as a labelled pill that turns writing back on", async () => {
    const { getByText, getByLabelText } = await render(<AlphabetPracticeScreen />);
    expect(getByText("Schrijven uit")).toBeTruthy();
    fireEvent.press(getByLabelText("Schrijven weer aanzetten"));
    expect(mockController.handleUnmuteWriting).toHaveBeenCalledTimes(1);
  });

  test.each([
    [false, "Geluid"],
    [true, "Stil"],
  ])("offers the shared sound switch when silent mode is %s", async (silentMode, label) => {
    mockController.silentMode = silentMode;
    mockController.toggleSilent.mockClear();
    const { getByText, getByRole } = await render(<AlphabetPracticeScreen />);
    expect(getByText(label)).toBeTruthy();
    const soundSwitch = getByRole("switch");
    expect(soundSwitch.props.accessibilityState.checked).toBe(silentMode);
    fireEvent.press(soundSwitch);
    expect(mockController.toggleSilent).toHaveBeenCalledTimes(1);
  });
});
