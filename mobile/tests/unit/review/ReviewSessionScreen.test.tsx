import { fireEvent, render } from "@testing-library/react-native";
import ReviewSessionScreen from "../../../src/features/review/ReviewSessionScreen";

const mockUnmute = jest.fn();

jest.mock("lucide-react-native", () => new Proxy({}, { get: () => () => null }));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: jest.requireActual("react-native").View,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({}),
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
jest.mock("../../../src/features/review/hooks/useReviewSessionController", () => ({
  useReviewSessionController: () => ({
    currentStep: { stepKey: "r", type: "audio_only", word: { id: "w" }, options: [] },
    resolvedCardCount: 0,
    initialCardCount: 1,
    writingMutedForSession: true,
    handleUnmuteWritingSession: mockUnmute,
  }),
}));

test("the review top bar turns writing back on with the shared pill", async () => {
  const { getByText, getByLabelText } = await render(<ReviewSessionScreen />);
  expect(getByText("Schrijven uit")).toBeTruthy();
  fireEvent.press(getByLabelText("Schrijven weer aanzetten"));
  expect(mockUnmute).toHaveBeenCalledTimes(1);
});
