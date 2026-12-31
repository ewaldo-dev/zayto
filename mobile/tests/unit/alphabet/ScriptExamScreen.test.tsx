import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import ScriptExamScreen from "../../../src/features/alphabet/ScriptExamScreen";

const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockCanGoBack = jest.fn(() => false);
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
  useNavigation: () => ({ setOptions: jest.fn() }),
}));

jest.mock("../../../src/features/alphabet/hooks/useScriptExamController", () => ({
  useScriptExamController: (...args: unknown[]) => mockUseScriptExamController(...args),
}));

jest.mock("../../../src/features/exam/hooks/useExamProctoring", () => ({
  useExamProctoring: (...args: unknown[]) => mockUseExamProctoring(...args),
}));

const mockUseExamCelebration = jest.fn();
jest.mock("../../../src/features/post-session/hooks/useSessionCelebration", () => ({
  useExamCelebration: (isReady: boolean) => {
    mockUseExamCelebration(isReady);
    return { timeline: "stamp", playback: isReady ? "play" : "parked", size: 96 };
  },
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
    isRepeat: false,
    areAllLessonsDone: false,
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

const failedEvaluation = {
  totalCorrect: 12,
  totalQuestions: 24,
  totalPct: 50,
  passed: false,
  pillarScores: [],
  missedItemIds: ["l1"],
  creditedLessonIds: ["script_01_letters_a"],
};

describe("ScriptExamScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseExamProctoring.mockReturnValue({
      isPrivacyShielded: false,
      isSplitScreenBlocked: false,
    });
  });

  it("renders EmptyStateView when there is no question", async () => {
    mockUseScriptExamController.mockReturnValue(
      makeCtrl({ isRunning: false, questions: [], currentQuestion: null })
    );
    const { getByText } = await render(<ScriptExamScreen mode="phase" />);
    expect(getByText("Kon deze toets niet laden.")).toBeTruthy();
  });

  it("renders terracotta ExamGateView for remediation", async () => {
    mockUseScriptExamController.mockReturnValue(
      makeCtrl({ needsRemediationGate: true, isRunning: false })
    );
    const { getByText } = await render(<ScriptExamScreen mode="phase" />);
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

    const { getByText, getByTestId, queryByTestId, rerender } = await render(
      <ScriptExamScreen mode="phase" />
    );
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
    await rerender(<ScriptExamScreen mode="phase" />);
    expect(getByTestId("exam-shield-overlay")).toBeTruthy();
    expect(queryByTestId("exam-strike-pill")).toBeNull();
  });

  it.each([
    [true, false, false],
    [true, true, true],
    [false, true, false],
  ])("passed %s and saved %s: the olive may start is %s", async (passed, saved, isReady) => {
    mockUseScriptExamController.mockReturnValue(
      makeCtrl({
        isRunning: false,
        outcomePersisted: saved,
        evaluation: { ...failedEvaluation, passed },
      })
    );
    await render(<ScriptExamScreen mode="phase" />);
    expect(mockUseExamCelebration).toHaveBeenLastCalledWith(isReady);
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
    const { getByText, queryByText, queryByTestId, rerender } = await render(
      <ScriptExamScreen mode="phase" />
    );
    expect(queryByTestId("olive-seal", hidden)).toBeTruthy();
    expect(getByText("Fasetoets 1 gehaald")).toBeTruthy();
    expect(getByText("90% (18/20)")).toBeTruthy();
    expect(getByText("Naar Deel 2: Basiscursus")).toBeTruthy();

    mockUseScriptExamController.mockReturnValue(
      makeCtrl({
        isRunning: false,
        evaluation: failedEvaluation,
      })
    );
    await rerender(<ScriptExamScreen mode="placement" />);
    expect(queryByTestId("olive-seal", hidden)).toBeNull();
    expect(getByText("Fasetoets 1 nog niet gehaald")).toBeTruthy();
    expect(getByText("Wat je al kunt, is afgevinkt. Doe de rest in Deel 1.")).toBeTruthy();
    expect(getByText("Verder in het leerpad")).toBeTruthy();
    expect(queryByText("Terug naar leerpad")).toBeNull();
    expect(queryByText("Fouten oefenen voor herkansing")).toBeNull();

    // A failed repeat keeps Part 2 open and stores no mistakes to practise.
    mockUseScriptExamController.mockReturnValue(
      makeCtrl({ isRunning: false, isRepeat: true, evaluation: failedEvaluation })
    );
    await rerender(<ScriptExamScreen mode="phase" />);
    expect(getByText("Deze keer niet gehaald")).toBeTruthy();
    expect(getByText("Terug naar leerpad")).toBeTruthy();
    expect(queryByText("Fouten oefenen voor herkansing")).toBeNull();

    mockUseScriptExamController.mockReturnValue(
      makeCtrl({ isRunning: false, evaluation: failedEvaluation })
    );
    await rerender(<ScriptExamScreen mode="phase" />);
    expect(getByText("Fouten oefenen voor herkansing")).toBeTruthy();
  });
});
