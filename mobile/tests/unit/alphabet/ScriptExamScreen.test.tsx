import React from "react";
import { BackHandler, Platform } from "react-native";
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
  useFocusEffect: (effect: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual<typeof import("react")>("react");
    useEffect(() => effect(), [effect]);
  },
}));

const mockReadLearningProgress = jest.fn();
const mockReadScriptPhaseSummary = jest.fn();
jest.mock("../../../src/engine/learningProgressReader", () => ({
  readLearningProgress: () => mockReadLearningProgress(),
  readScriptPhaseSummary: () => mockReadScriptPhaseSummary(),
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
  Check: () => null,
  Lock: () => null,
  MapPin: () => null,
  SkipForward: () => null,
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
    completedLessonIds: [],
    lessonsDoneBefore: 0,
    lessonsTotal: 6,
    outcomePersisted: true,
    examLevel: "normal",
    canChangeExamLevel: false,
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
    expect(getByText("18 van de 20")).toBeTruthy();
    expect(getByText("Start met Deel 2")).toBeTruthy();

    mockUseScriptExamController.mockReturnValue(
      makeCtrl({
        isRunning: false,
        evaluation: failedEvaluation,
      })
    );
    await rerender(<ScriptExamScreen mode="placement" />);
    expect(queryByTestId("olive-seal", hidden)).toBeNull();
    expect(getByText("Fasetoets 1 nog niet gehaald")).toBeTruthy();
    expect(getByText("Je had 12 van de 24 goed. Je hebt er 18 nodig.")).toBeTruthy();
    expect(getByText("Start met Deel 1")).toBeTruthy();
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

  const passedEvaluation = { ...failedEvaluation, totalCorrect: 22, totalPct: 92, passed: true };
  const LEARN = "/(tabs)/learn";
  const ROUTE_CARD = "script-exam-route-card";

  function mockResult(overrides: Record<string, unknown> = {}) {
    mockUseScriptExamController.mockReturnValue(
      makeCtrl({ isRunning: false, evaluation: passedEvaluation, ...overrides })
    );
  }

  test.each([
    [
      0,
      "Overgeslagen (blijft in het leerpad)",
      "Deel 1: Het schrift, overgeslagen, blijft in het leerpad. Deel 2: Basiscursus, hier begin je.",
    ],
    [
      2,
      "2 gehaald, 4 overgeslagen (blijft in het leerpad)",
      "Deel 1: Het schrift, 2 gehaald, 4 overgeslagen, blijft in het leerpad. Deel 2: Basiscursus, hier begin je.",
    ],
    [6, "Afgerond", "Deel 1: Het schrift, afgerond. Deel 2: Basiscursus, hier begin je."],
  ])(
    "passed with %i lessons done: one route for eyes and TalkBack",
    async (done, status, label) => {
      mockResult({ lessonsDoneBefore: done });
      const view = await render(<ScriptExamScreen mode="placement" />);
      expect(view.getByText(status)).toBeTruthy();
      expect(view.getByText("Hier begin je")).toBeTruthy();
      const card = view.getByTestId(ROUTE_CARD);
      expect(card.props.accessible).toBe(true);
      expect(card.props.accessibilityLabel).toBe(label);
      for (const icon of view.getAllByTestId("route-rail", { includeHiddenElements: true })) {
        expect(icon.props.importantForAccessibility).toBe("no-hide-descendants");
        expect(icon.props.accessibilityElementsHidden).toBe(true);
      }
      expect(Boolean(view.queryByText("Deel 1 toch oefenen"))).toBe(done < 6);

      const tree = JSON.stringify(view.toJSON());
      expect(tree.indexOf("Hier begin je")).toBeLessThan(tree.indexOf("Start met Deel 2"));
      expect(tree.indexOf("Start met Deel 2")).toBeLessThan(tree.indexOf("Totaal"));
    }
  );

  test.each([
    ["passed again", { isRepeat: true }, "Terug naar leerpad"],
    ["failed early", { evaluation: failedEvaluation }, "Start met Deel 1"],
    ["failed halfway", { evaluation: failedEvaluation, lessonsDoneBefore: 2 }, "Verder met Deel 1"],
    [
      "failed with every lesson ticked off",
      { evaluation: failedEvaluation, areAllLessonsDone: true },
      "Verder in het leerpad",
    ],
  ])("%s: no route, and the score stays above the button", async (_label, overrides, button) => {
    mockResult(overrides);
    const view = await render(<ScriptExamScreen mode="placement" />);
    expect(view.queryByTestId(ROUTE_CARD)).toBeNull();
    const tree = JSON.stringify(view.toJSON());
    expect(tree.indexOf(button)).toBeGreaterThan(tree.indexOf("Totaal"));
  });

  test.each([
    ["6-6-3-2", [6, 6, 3, 2], ["script_04_joining_forms"], true],
    ["3-3-3-3", [3, 3, 3, 3], [], false],
  ])("failed early with %s names ticks only when the card has one", async (_l, c, done, has) => {
    const labels = { joining_forms: "Verbindingsvormen", variants: "Klankvarianten" };
    const pillarScores = [
      { pillar: "joining_forms", label: labels.joining_forms, correct: c[0], total: 6, pct: 100 },
      { pillar: "variants", label: labels.variants, correct: c[2], total: 6, pct: 50 },
    ];
    mockResult({ evaluation: { ...failedEvaluation, pillarScores }, completedLessonIds: done });
    const view = await render(<ScriptExamScreen mode="placement" />);
    expect(Boolean(view.queryByText(/Onderdelen met een vinkje zijn afgerond/))).toBe(has);
    expect(view.getAllByText("Afvinken vanaf 5 van de 6 goed")).toHaveLength(has ? 1 : 2);
  });

  test("the short version keeps a half right section green", async () => {
    const pillarScores = [{ pillar: "vowels", label: "Klinkers", correct: 3, total: 5, pct: 60 }];
    mockResult({ evaluation: { ...failedEvaluation, pillarScores } });
    const view = await render(<ScriptExamScreen mode="phase" />);
    expect(view.getByLabelText("Klinkers: 3 van de 5 goed, gehaald")).toBeTruthy();
    expect(view.queryByText(/^Afvinken vanaf/)).toBeNull();
  });

  const PART_TWO = { kind: "lesson", lesson: { id: "lesson_03_slomo" } };
  const PART_TWO_ROUTE = { pathname: "/lesson/[id]", params: { id: "lesson_03_slomo" } };
  const PART_ONE_ROUTE = {
    pathname: "/alphabet/lesson/[id]",
    params: { id: "script_02_letters_b" },
  };

  test.each([
    ["Start met Deel 2", { primaryAction: PART_TWO }, null, PART_TWO_ROUTE],
    ["Start met Deel 2", { primaryAction: null }, null, LEARN],
    ["Start met Deel 2", { primaryAction: { kind: "chapter_exam" } }, null, LEARN],
    ["Deel 1 toch oefenen", null, { id: "script_02_letters_b" }, PART_ONE_ROUTE],
    ["Deel 1 toch oefenen", null, null, LEARN],
  ])("%s with %j and %j", async (button, progress, activeLesson, destination) => {
    mockReadLearningProgress.mockReturnValue(progress);
    mockReadScriptPhaseSummary.mockReturnValue({ activeLesson });
    mockResult();
    const { getByText } = await render(<ScriptExamScreen mode="placement" />);
    await fireEvent.press(getByText(button));
    await fireEvent.press(getByText("Start met Deel 2"));
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith(destination);
  });

  test("a failed read still leads to the learning path", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockReadLearningProgress.mockImplementation(() => {
      throw new Error("database is locked");
    });
    mockResult();
    const { getByText } = await render(<ScriptExamScreen mode="placement" />);
    await fireEvent.press(getByText("Start met Deel 2"));
    expect(mockReplace).toHaveBeenCalledWith(LEARN);
    warnSpy.mockRestore();
  });

  test("a tap before the result is saved waits, and the first tap wins", async () => {
    mockReadScriptPhaseSummary.mockReturnValue({ activeLesson: { id: "script_02_letters_b" } });
    mockResult({ outcomePersisted: false });
    const { getByText, rerender } = await render(<ScriptExamScreen mode="placement" />);
    await fireEvent.press(getByText("Deel 1 toch oefenen"));
    await fireEvent.press(getByText("Start met Deel 2"));
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockReadScriptPhaseSummary).not.toHaveBeenCalled();

    mockResult({ outcomePersisted: true });
    await rerender(<ScriptExamScreen mode="placement" />);
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith(PART_ONE_ROUTE);
  });

  test("a failed short version can offer another level, the score keeps its own", async () => {
    const evaluation = { ...failedEvaluation, totalCorrect: 14, totalQuestions: 20, totalPct: 70 };
    mockResult({ evaluation, canChangeExamLevel: true });
    const view = await render(<ScriptExamScreen mode="phase" />);
    expect(view.getByText("70% goed, nodig op normaal: 15")).toBeTruthy();
    expect(view.getByText("Toetsnorm aanpassen")).toBeTruthy();

    mockResult({ evaluation });
    await view.rerender(<ScriptExamScreen mode="phase" />);
    expect(view.queryByText("Toetsnorm aanpassen")).toBeNull();
  });

  describe("Android back without a previous screen", () => {
    const originalOs = Platform.OS;
    let listeners: (() => boolean)[] = [];
    let addSpy: jest.SpyInstance;

    beforeEach(() => {
      listeners = [];
      Object.defineProperty(Platform, "OS", { configurable: true, value: "android" });
      addSpy = jest.spyOn(BackHandler, "addEventListener").mockImplementation((_name, handler) => {
        listeners.push(handler as () => boolean);
        return { remove: jest.fn() };
      });
    });

    afterEach(() => {
      Object.defineProperty(Platform, "OS", { configurable: true, value: originalOs });
      addSpy.mockRestore();
    });

    test("the result goes to the learning path instead of closing the app", async () => {
      mockResult();
      await render(<ScriptExamScreen mode="placement" />);
      expect(listeners.at(-1)?.()).toBe(true);
      expect(mockReplace).toHaveBeenCalledWith(LEARN);
      expect(mockBack).not.toHaveBeenCalled();
    });

    test("a running exam never leaves this way", async () => {
      mockUseScriptExamController.mockReturnValue(makeCtrl());
      await render(<ScriptExamScreen mode="placement" />);
      expect(listeners).toHaveLength(0);
    });
  });
});
