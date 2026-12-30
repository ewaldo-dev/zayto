import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import ScriptExamScreen from "../../../src/features/alphabet/ScriptExamScreen";

const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockCanGoBack = jest.fn(() => false);
const mockUseLocalSearchParams = jest.fn(() => ({ mode: "phase" }));
const mockUseScriptExamController = jest.fn();
const mockUseExamProctoring = jest.fn((..._args: unknown[]) => ({
  isPrivacyShielded: false,
  isSplitScreenBlocked: false,
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({
    replace: (...args: unknown[]) => mockReplace(...args),
    back: (...args: unknown[]) => mockBack(...args),
    canGoBack: () => mockCanGoBack(),
  }),
  useLocalSearchParams: () => mockUseLocalSearchParams(),
  useNavigation: () => ({ setOptions: jest.fn() }),
}));

jest.mock("../../../src/features/alphabet/hooks/useScriptExamController", () => ({
  useScriptExamController: (...args: unknown[]) => mockUseScriptExamController(...args),
}));

jest.mock("../../../src/features/exam/hooks/useExamProctoring", () => ({
  useExamProctoring: (...args: unknown[]) => mockUseExamProctoring(...args),
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    stop: jest.fn(),
    playPronunciation: jest.fn(),
  },
}));

jest.mock("lucide-react-native", () => ({
  AlertTriangle: () => null,
  ArrowRight: () => null,
  Award: () => null,
  CheckCircle2: () => null,
  Clock: () => null,
  Lock: () => null,
  ShieldAlert: () => null,
  Volume2: () => null,
  X: () => null,
  XCircle: () => null,
}));

function makeCtrl(overrides: Record<string, unknown> = {}) {
  return {
    needsRemediationGate: false,
    lockMessageNl: null,
    examTitle: "Fasetoets 1: Het schrift",
    questions: [
      {
        id: "sq1",
        type: "serto_to_latin",
        promptTitleNl: "Welke letter is dit?",
        promptSerto: "ܐ",
        options: [
          { id: "o1", label: "Olaf", isSerto: false },
          { id: "o2", label: "Beṯ", isSerto: false },
        ],
        correctOptionId: "o1",
        pillar: "base_letters",
        itemId: "l1",
        itemType: "letter",
        skillPillar: "serto_reading",
      },
    ],
    currentQuestion: {
      id: "sq1",
      type: "serto_to_latin",
      promptTitleNl: "Welke letter is dit?",
      promptSerto: "ܐ",
      options: [
        { id: "o1", label: "Olaf", isSerto: false },
        { id: "o2", label: "Beṯ", isSerto: false },
      ],
      correctOptionId: "o1",
      pillar: "base_letters",
      itemId: "l1",
      itemType: "letter",
      skillPillar: "serto_reading",
    },
    currentIndex: 0,
    leaveWarnings: 0,
    startedAt: Date.now() - 10_000,
    timeLimitSec: 300,
    warningBanner: null,
    evaluation: null,
    abortReason: null,
    isRunning: true,
    submitAnswer: jest.fn(),
    replaceCurrentQuestion: jest.fn(),
    handleBackgroundStrike: jest.fn(),
    handleShieldDismissed: jest.fn(),
    markPendingTimerReset: jest.fn(),
    confirmAbort: jest.fn(),
    playQuestionAudio: jest.fn(),
    ...overrides,
  };
}

describe("ScriptExamScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseLocalSearchParams.mockReturnValue({ mode: "phase" });
    mockUseExamProctoring.mockReturnValue({
      isPrivacyShielded: false,
      isSplitScreenBlocked: false,
    });
  });

  it("renders EmptyStateView when locked and when currentQuestion is null", async () => {
    mockUseScriptExamController.mockReturnValue(
      makeCtrl({
        lockMessageNl: "Rond eerst alle 5 schriftlessen af.",
        isRunning: false,
        questions: [],
        currentQuestion: null,
      })
    );
    const { getByText, rerender } = await render(<ScriptExamScreen />);
    expect(getByText("Fasetoets vergrendeld")).toBeTruthy();
    expect(getByText("Rond eerst alle 5 schriftlessen af.")).toBeTruthy();

    mockUseScriptExamController.mockReturnValue(
      makeCtrl({ isRunning: false, questions: [], currentQuestion: null })
    );
    await rerender(<ScriptExamScreen />);
    expect(getByText("Kon deze toets niet laden.")).toBeTruthy();
  });

  it("renders terracotta ExamGateView for remediation", async () => {
    mockUseScriptExamController.mockReturnValue(
      makeCtrl({ needsRemediationGate: true, isRunning: false })
    );
    const { getByText } = await render(<ScriptExamScreen />);
    expect(getByText("Eerst je fouten oefenen")).toBeTruthy();
    await fireEvent.press(getByText("Fouten oefenen (5 vragen)"));
    expect(mockReplace).toHaveBeenCalledWith(
      expect.objectContaining({ pathname: "/alphabet/lesson/[id]" })
    );
  });

  it("renders active exam with ExamTopBar, warning banner, ScriptQuizStage, and modal ExamShieldOverlay", async () => {
    const submitAnswer = jest.fn();
    mockUseScriptExamController.mockReturnValue(
      makeCtrl({
        leaveWarnings: 1,
        warningBanner: "Je hebt de app verlaten.",
        submitAnswer,
      })
    );

    const { getByText, getByTestId, queryByTestId, rerender } = await render(<ScriptExamScreen />);
    expect(getByTestId("exam-strike-pill")).toBeTruthy();
    expect(getByText("Je hebt de app verlaten.")).toBeTruthy();
    expect(getByText("Welke letter is dit?").props.selectable).toBe(false);
    expect(queryByTestId("exam-shield-overlay")).toBeNull();

    await fireEvent.press(getByText("Olaf"));
    expect(submitAnswer).toHaveBeenCalledWith("o1");

    // Activating shield renders modal overlay and hides exam elements from screen readers
    mockUseExamProctoring.mockReturnValue({
      isPrivacyShielded: true,
      isSplitScreenBlocked: false,
    });
    await rerender(<ScriptExamScreen />);
    expect(getByTestId("exam-shield-overlay")).toBeTruthy();
    expect(queryByTestId("exam-strike-pill")).toBeNull();
  });

  it("renders ExamReportLayout with PillarScoreCard for passed phase and failed placement", async () => {
    mockUseScriptExamController.mockReturnValue(
      makeCtrl({
        isRunning: false,
        evaluation: {
          totalCorrect: 18,
          totalQuestions: 20,
          totalPct: 90,
          passed: true,
          pillarScores: [
            {
              pillar: "base_letters",
              label: "Basisletters",
              correct: 5,
              total: 5,
              pct: 100,
              passed: true,
            },
          ],
          missedItemIds: [],
          creditedLessonIds: [],
        },
      })
    );

    const hidden = { includeHiddenElements: true };
    const { getByText, queryByTestId, rerender } = await render(<ScriptExamScreen />);
    expect(queryByTestId("olive-seal", hidden)).toBeTruthy();
    expect(getByText("Fasetoets 1 behaald")).toBeTruthy();
    expect(getByText("90% (18/20)")).toBeTruthy();
    expect(getByText("Naar Deel 2: Basiscursus")).toBeTruthy();

    mockUseLocalSearchParams.mockReturnValue({ mode: "placement" });
    mockUseScriptExamController.mockReturnValue(
      makeCtrl({
        isRunning: false,
        evaluation: {
          totalCorrect: 12,
          totalQuestions: 24,
          totalPct: 50,
          passed: false,
          pillarScores: [],
          missedItemIds: ["l1"],
          creditedLessonIds: ["script_01_letters_a"],
        },
      })
    );
    await rerender(<ScriptExamScreen />);
    expect(queryByTestId("olive-seal", hidden)).toBeNull();
    expect(getByText("Schrift nog niet aangetoond")).toBeTruthy();
    expect(getByText("Verder met Deel 1: Het schrift")).toBeTruthy();
  });
});
