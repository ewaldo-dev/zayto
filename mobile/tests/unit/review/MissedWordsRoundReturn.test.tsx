import { act, render } from "@testing-library/react-native";
import ReviewSessionScreen from "../../../src/features/review/ReviewSessionScreen";
import { useAppStore } from "../../../src/store/useAppStore";
import { makeStreakMoment } from "../../helpers/streakMomentFixture";

const mockBack = jest.fn();
const mockRouter = { canGoBack: () => true, back: mockBack, replace: jest.fn() };
const mockController = jest.fn();
let mockParams: Record<string, string> = {};
let mockIsCompleted = true;
let mockStep: unknown = null;

jest.mock("lucide-react-native", () => new Proxy({}, { get: () => () => null }));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: jest.requireActual("react-native").View,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => mockRouter,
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
jest.mock("../../../src/features/review/components/ReviewSummaryView", () => {
  const { Text } = jest.requireActual("react-native");
  return { ReviewSummaryView: () => <Text>Samenvatting</Text> };
});
jest.mock("../../../src/features/review/hooks/useReviewSessionController", () => ({
  useReviewSessionController: (...args: unknown[]) => {
    mockController(...args);
    return {
      isCompleted: mockIsCompleted,
      currentStep: mockStep,
      resolvedCardCount: 0,
      initialCardCount: 1,
    };
  },
}));

const levelUp = { fromLevel: 1, toLevel: 2, tier: "x", totalXp: 100 } as never;

beforeEach(() => {
  jest.clearAllMocks();
  mockIsCompleted = true;
  mockStep = { stepKey: "r", type: "audio_only", word: { id: "w" }, options: [] };
  mockParams = { mode: "missed", words: "w_1,w_2", from: "lesson" };
  useAppStore.setState({ showLevelUpModal: false, pendingLevelUp: null });
});

test("plays exactly the words from the link", async () => {
  await render(<ReviewSessionScreen />);
  expect(mockController).toHaveBeenCalledWith("missed", expect.any(Boolean), ["w_1", "w_2"]);
});

test("a finished round from a lesson goes straight back, without a second summary", async () => {
  const { queryByText } = await render(<ReviewSessionScreen />);
  expect(queryByText("Samenvatting")).toBeNull();
  expect(mockBack).toHaveBeenCalledTimes(1);
});

test("a new level is celebrated first; closing it goes back once", async () => {
  useAppStore.setState({ showLevelUpModal: true, pendingLevelUp: levelUp });
  const { queryByText } = await render(<ReviewSessionScreen />);
  expect(queryByText("Samenvatting")).toBeNull();
  expect(mockBack).not.toHaveBeenCalled();
  await act(async () => useAppStore.getState().dismissLevelUp());
  expect(mockBack).toHaveBeenCalledTimes(1);
  await act(async () => useAppStore.setState({ showLevelUpModal: true }));
  await act(async () => useAppStore.setState({ showLevelUpModal: false }));
  expect(mockBack).toHaveBeenCalledTimes(1);
});

test("the streak screen after a round is seen first; closing it goes back once", async () => {
  useAppStore.setState({ activeStreakMoment: makeStreakMoment() });
  await render(<ReviewSessionScreen />);
  expect(mockBack).not.toHaveBeenCalled();
  await act(async () => useAppStore.setState({ activeStreakMoment: null }));
  expect(mockBack).toHaveBeenCalledTimes(1);
});

test("an unfinished round stays open", async () => {
  mockIsCompleted = false;
  await render(<ReviewSessionScreen />);
  expect(mockBack).not.toHaveBeenCalled();
});

test.each([undefined, "unknown"])(
  "a mistakes round without cards (%p) says there are no mistakes",
  async (words) => {
    mockIsCompleted = false;
    mockStep = null;
    mockParams = words ? { mode: "missed", words } : { mode: "missed" };
    const { getByText } = await render(<ReviewSessionScreen />);
    expect(getByText("Er zijn geen fouten om te oefenen.")).toBeTruthy();
  }
);

test("a round from Start keeps its own summary", async () => {
  mockParams = { mode: "missed", words: "w_1" };
  const { getByText } = await render(<ReviewSessionScreen />);
  expect(getByText("Samenvatting")).toBeTruthy();
  expect(mockBack).not.toHaveBeenCalled();
});
