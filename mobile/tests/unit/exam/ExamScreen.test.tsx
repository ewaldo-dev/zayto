import React from "react";
import { BackHandler, Platform } from "react-native";
import { render } from "@testing-library/react-native";
import ExamScreen from "../../../src/features/exam/ExamScreen";

const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockCanGoBack = false;

jest.mock("expo-router", () => ({
  useRouter: () => ({
    canGoBack: () => mockCanGoBack,
    back: mockBack,
    replace: mockReplace,
  }),
  useLocalSearchParams: () => ({ key: "phase_1" }),
  useFocusEffect: (effect: () => void) =>
    jest.requireActual<typeof import("react")>("react").useEffect(effect, [effect]),
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaInsetsContext: jest.requireActual("react").createContext(null),
  SafeAreaView: ({ children }: { children?: React.ReactNode }) => children,
}));

let mockControllerState = {
  isActive: false,
  lockMessageNl: "Voltooi eerst Deel 1.",
  needsRemediationGate: false,
  examTitle: "Fasetoets 2",
  evaluation: null as null | Record<string, unknown>,
  outcomePersisted: true,
  abortReason: null,
  isRepeat: false,
  parsed: { examType: "phase", targetId: "1" },
  targetLessonId: null,
  currentQuestion: null,
  questions: [],
  currentIndex: 0,
  leaveWarnings: 0,
  startedAt: 0,
  timeLimitSec: 420,
  warningBanner: null,
  submitAnswer: jest.fn(),
  replaceCurrentQuestion: jest.fn(),
  handleBackgroundStrike: jest.fn(),
  handleShieldDismissed: jest.fn(),
  markPendingTimerReset: jest.fn(),
  confirmAbort: jest.fn(),
  handlePlayExamAudio: jest.fn(),
};

jest.mock("../../../src/features/exam/hooks/useExamController", () => ({
  useExamController: () => mockControllerState,
}));

jest.mock("../../../src/features/exam/hooks/useExamProctoring", () => ({
  useExamProctoring: () => ({ isPrivacyShielded: false, isSplitScreenBlocked: false }),
}));

jest.mock("../../../src/hooks/useKeyboardHeight", () => ({
  useKeyboardHeight: () => ({
    keyboardLiftStyle: {},
    isKeyboardVisible: false,
    onContainerLayout: jest.fn(),
    containerRef: { current: null },
  }),
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: { stop: jest.fn() },
}));

describe("ExamScreen Android root-back fallback", () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    Platform.OS = "android";
    mockCanGoBack = false;
    mockReplace.mockClear();
    mockBack.mockClear();
    mockControllerState = {
      ...mockControllerState,
      isActive: false,
      lockMessageNl: "Voltooi eerst Deel 1.",
    };
  });

  afterAll(() => {
    Platform.OS = originalOs;
  });

  it("navigates to the learning path on Android back when the stack is empty and no exam is active", async () => {
    let handler: (() => boolean) | undefined;
    const spy = jest.spyOn(BackHandler, "addEventListener").mockImplementation((_ev, cb) => {
      handler = cb as () => boolean;
      return { remove: jest.fn() };
    });

    await render(<ExamScreen />);
    expect(handler).toBeDefined();
    expect(handler!()).toBe(true);
    expect(mockReplace).toHaveBeenCalledWith("/(tabs)/learn");
    spy.mockRestore();
  });

  it("lets normal back navigation run when a previous screen exists", async () => {
    mockCanGoBack = true;
    let handler: (() => boolean) | undefined;
    const spy = jest.spyOn(BackHandler, "addEventListener").mockImplementation((_ev, cb) => {
      handler = cb as () => boolean;
      return { remove: jest.fn() };
    });

    await render(<ExamScreen />);
    expect(handler!()).toBe(false);
    expect(mockReplace).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
