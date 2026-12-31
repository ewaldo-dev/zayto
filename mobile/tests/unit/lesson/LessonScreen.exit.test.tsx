import { BackHandler, Platform } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import LessonScreen from "../../../src/features/lesson/LessonScreen";

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: mockBack, replace: mockReplace, canGoBack: mockCanGoBack }),
  useLocalSearchParams: () => ({ id: "lesson_03_slomo" }),
  useNavigation: () => ({ setOptions: jest.fn() }),
  useFocusEffect: (effect: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual<typeof import("react")>("react");
    useEffect(() => effect(), [effect]);
  },
}));

// No round: the screen shows its empty state, which needs no lesson content.
jest.mock("../../../src/features/lesson/hooks/useLessonController", () => ({
  useLessonController: () => ({ hasSessionProgress: false, isCompleted: false, roundData: null }),
}));

jest.mock("../../../src/features/lesson/hooks/useMissedWordsPractice", () => ({
  useMissedWordsPractice: () => ({ openCount: 0, practicedCount: 0, openPractice: jest.fn() }),
}));

describe("LessonScreen without lesson progress", () => {
  const originalOs = Platform.OS;
  let backListener: (() => boolean) | undefined;
  let addSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    backListener = undefined;
    Object.defineProperty(Platform, "OS", { configurable: true, value: "android" });
    addSpy = jest.spyOn(BackHandler, "addEventListener").mockImplementation((_name, handler) => {
      backListener = handler as () => boolean;
      return { remove: jest.fn() };
    });
  });

  afterEach(() => {
    Object.defineProperty(Platform, "OS", { configurable: true, value: originalOs });
    addSpy.mockRestore();
  });

  test("opened straight from Fasetoets 1, every way out leads to the learning path", async () => {
    mockCanGoBack.mockReturnValue(false);
    const { getByRole } = await render(<LessonScreen />);
    expect(backListener?.()).toBe(true);
    await fireEvent.press(getByRole("button"));
    expect(mockReplace.mock.calls).toEqual([["/(tabs)/learn"], ["/(tabs)/learn"]]);
    expect(mockBack).not.toHaveBeenCalled();
  });

  test("with a previous screen, Android back keeps its normal behaviour", async () => {
    mockCanGoBack.mockReturnValue(true);
    await render(<LessonScreen />);
    expect(backListener?.()).toBe(false);
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
