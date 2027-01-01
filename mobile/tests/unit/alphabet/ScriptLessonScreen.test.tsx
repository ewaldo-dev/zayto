import { Alert, BackHandler, Platform } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import ScriptLessonScreen from "../../../src/features/alphabet/ScriptLessonScreen";

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn(() => true);
const mockSetOptions = jest.fn();
const mockUseScriptLessonController = jest.fn();
const mockSummaryProps = jest.fn();
const mockClaimOffer = jest.fn<"exam_level" | "reminder" | "save" | null, []>(() => null);

jest.mock("lucide-react-native", () => ({
  ArrowLeft: () => null,
  ArrowRight: () => null,
  CheckCircle2: () => null,
  MicOff: () => null,
  RotateCcw: () => null,
  TriangleAlert: () => null,
  PenOff: () => null,
  Volume2: () => null,
  VolumeX: () => null,
  XCircle: () => null,
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({
    back: mockBack,
    replace: mockReplace,
    canGoBack: mockCanGoBack,
  }),
  useLocalSearchParams: () => ({ id: "script_01_letters_a" }),
  useNavigation: () => ({
    setOptions: mockSetOptions,
  }),
  useFocusEffect: (effect: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual<typeof import("react")>("react");
    useEffect(() => {
      const cleanup = effect();
      return () => {
        if (typeof cleanup === "function") cleanup();
      };
    }, [effect]);
  },
}));

jest.mock("../../../src/features/alphabet/hooks/useScriptLessonController", () => ({
  useScriptLessonController: (...args: unknown[]) => mockUseScriptLessonController(...args),
}));

jest.mock("../../../src/features/alphabet/components/ScriptLessonBriefingView", () => ({
  ScriptLessonBriefingView: () => null,
}));
jest.mock("../../../src/features/alphabet/components/ScriptIntroCardView", () => ({
  ScriptIntroCardView: () => null,
}));
jest.mock("../../../src/features/quiz/components/ScriptQuizStage", () => ({
  ScriptQuizStage: () => null,
}));
jest.mock("../../../src/features/alphabet/components/ScriptLessonSummaryView", () => ({
  ScriptLessonSummaryView: (props: Record<string, unknown>) => {
    mockSummaryProps(props);
    return null;
  },
}));
jest.mock("../../../src/features/post-session/engine/postSessionOfferEngine", () => ({
  claimPostSessionOffer: () => mockClaimOffer(),
}));
jest.mock("../../../src/features/alphabet/components/ScriptSpeakStage", () => ({
  ScriptSpeakStage: () => null,
}));
jest.mock("../../../src/features/writing/components/WritingExerciseStep", () => ({
  WritingExerciseStep: () => null,
}));

function makeControllerState(overrides: Record<string, unknown> = {}) {
  return {
    deck: {
      lesson: { id: "script_01_letters_a", dashboardTitleNl: "Les 1: Eerste letters" },
      introCards: [],
      steps: [
        { kind: "intro", card: { id: "c1" } },
        { kind: "intro", card: { id: "c2" } },
      ],
      questions: [],
      speakPrompts: [],
      writePrompts: [],
      totalQuizQuestions: 2,
    },
    isRemediationMode: false,
    isWeakMode: false,
    isSpeakingCatchUpMode: false,
    showBriefing: false,
    hasSessionProgress: false,
    queue: [
      { kind: "intro", card: { id: "c1" } },
      { kind: "intro", card: { id: "c2" } },
    ],
    stepIndex: 0,
    activeStep: { kind: "intro", card: { id: "c1" } },
    activeSilentCheck: undefined,
    nextScriptLesson: null,
    canGoBackIntro: false,
    selectedId: null,
    joiningIndex: 0,
    visitedJoiningIndices: [0],
    introCtaLabel: "Volgende",
    introCtaIsJoiningStep: false,
    summaryMeta: null,
    spokenCountThisRun: 0,
    silentMode: false,
    writingMutedForSession: false,
    autoPlayAudio: false,
    speakingMode: "all",
    sessionSpeakingMuted: false,
    hasSpeakingSupport: true,
    handleStartFromBriefing: jest.fn(),
    handleSelectJoiningIndex: jest.fn(),
    handleStepBack: jest.fn(),
    handleAdvance: jest.fn(),
    handleSelectOption: jest.fn(),
    handleCompleteSpeakStep: jest.fn(),
    handleCompleteWriteStep: jest.fn(),
    handleSkipWritingSession: jest.fn(),
    handleUnmuteWritingSession: jest.fn(),
    handleMuteSpeakingSession: jest.fn(),
    handleUnmuteSpeakingSession: jest.fn(),
    handleRestart: jest.fn(),
    toggleSilent: jest.fn(),
    toggleAutoPlay: jest.fn(),
    selectSpeakingMode: jest.fn(),
    ...overrides,
  };
}

describe("ScriptLessonScreen next lesson", () => {
  test("back to the learning path also opens a waiting offer first, once", async () => {
    mockReplace.mockReset();
    mockBack.mockReset();
    mockClaimOffer.mockReturnValueOnce("exam_level");
    mockUseScriptLessonController.mockReturnValue(
      makeControllerState({ summaryMeta: { passed: true, isSaved: true } })
    );
    await render(<ScriptLessonScreen />);
    mockSummaryProps.mock.lastCall[0].onBack();
    mockSummaryProps.mock.lastCall[0].onOpenNextLesson("script_02");
    expect(mockReplace.mock.calls).toEqual([
      [{ pathname: "/exam-level-offer", params: { exitTo: "learn" } }],
    ]);
    expect(mockBack).not.toHaveBeenCalled();
  });

  test.each([
    ["exam_level", { pathname: "/exam-level-offer", params: { nextScriptLessonId: "script_02" } }],
    ["reminder", { pathname: "/reminder-offer", params: { nextScriptLessonId: "script_02" } }],
    ["save", { pathname: "/save-progress", params: { nextScriptLessonId: "script_02" } }],
    [null, { pathname: "/alphabet/lesson/[id]", params: { id: "script_02" } }],
  ] as const)("offer due: %s, and a second tap is ignored", async (offer, destination) => {
    mockReplace.mockReset();
    mockClaimOffer.mockReturnValueOnce(offer);
    mockUseScriptLessonController.mockReturnValue(
      makeControllerState({ summaryMeta: { passed: true, isSaved: true } })
    );
    await render(<ScriptLessonScreen />);
    mockSummaryProps.mock.lastCall[0].onOpenNextLesson("script_02");
    mockSummaryProps.mock.lastCall[0].onOpenNextLesson("script_02");
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith(destination);
  });
});

describe("ScriptLessonScreen unsaved result", () => {
  test("offers to save again and leaves without an offer screen", async () => {
    mockReplace.mockReset();
    mockBack.mockReset();
    mockSummaryProps.mockReset();
    mockClaimOffer.mockClear();
    const retrySave = jest.fn();
    mockUseScriptLessonController.mockReturnValue(
      makeControllerState({
        summaryMeta: { passed: true, isSaved: false },
        isSaving: false,
        retrySave,
      })
    );
    const view = await render(<ScriptLessonScreen />);
    expect(view.getByText("Niet opgeslagen")).toBeTruthy();
    expect(mockSummaryProps).not.toHaveBeenCalled();

    await fireEvent.press(view.getByText("Opnieuw opslaan"));
    expect(retrySave).toHaveBeenCalledTimes(1);
    await fireEvent.press(view.getByText("Terug zonder opslaan"));
    expect(mockBack.mock.calls.length + mockReplace.mock.calls.length).toBe(1);
    expect(mockClaimOffer).not.toHaveBeenCalled();
  });

  test.each([false, true])("hardware back while saving is %s", async (isSaving) => {
    mockReplace.mockReset();
    mockBack.mockReset();
    mockCanGoBack.mockReturnValue(true);
    const handlers: (() => boolean)[] = [];
    const add = jest.spyOn(BackHandler, "addEventListener").mockImplementation((_name, handler) => {
      handlers.push(handler as () => boolean);
      return { remove: jest.fn() };
    });
    mockUseScriptLessonController.mockReturnValue(
      makeControllerState({
        summaryMeta: { passed: true, isSaved: false },
        isSaving,
        retrySave: jest.fn(),
      })
    );
    await render(<ScriptLessonScreen />);
    expect(handlers.at(-1)!()).toBe(true);
    expect(mockBack.mock.calls.length + mockReplace.mock.calls.length).toBe(isSaving ? 0 : 1);
    add.mockRestore();
  });
});

describe("ScriptLessonScreen exit safety", () => {
  const originalPlatformOs = Platform.OS;
  let alertSpy: jest.SpyInstance;
  let backAddSpy: jest.SpyInstance;
  let backListener: (() => boolean) | null = null;

  beforeEach(() => {
    mockBack.mockReset();
    mockReplace.mockReset();
    mockCanGoBack.mockReturnValue(true);
    mockSetOptions.mockReset();
    mockUseScriptLessonController.mockReset();
    backListener = null;
    Object.defineProperty(Platform, "OS", { configurable: true, value: "android" });
    alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    backAddSpy = jest
      .spyOn(BackHandler, "addEventListener")
      .mockImplementation((_eventName, handler) => {
        backListener = handler as () => boolean;
        return { remove: jest.fn() };
      });
  });

  afterEach(() => {
    Object.defineProperty(Platform, "OS", { configurable: true, value: originalPlatformOs });
    alertSpy.mockRestore();
    backAddSpy.mockRestore();
  });

  test("exits immediately without alert on briefing and before step 0 progress", async () => {
    mockUseScriptLessonController.mockReturnValue(
      makeControllerState({ showBriefing: true, hasSessionProgress: false })
    );
    const { getByLabelText } = await render(<ScriptLessonScreen />);

    await fireEvent.press(getByLabelText("Sluiten"));

    expect(alertSpy).not.toHaveBeenCalled();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test("without a previous screen, closing and Android back open the learning path", async () => {
    mockCanGoBack.mockReturnValue(false);
    mockUseScriptLessonController.mockReturnValue(makeControllerState());
    const { getByLabelText } = await render(<ScriptLessonScreen />);

    await fireEvent.press(getByLabelText("Sluiten"));
    expect(backListener?.()).toBe(true);

    expect(mockReplace.mock.calls).toEqual([["/(tabs)/learn"], ["/(tabs)/learn"]]);
    expect(mockBack).not.toHaveBeenCalled();
  });

  test("prompts with Doorgaan / Stoppen during active lesson and intercepts Android hardware back", async () => {
    mockUseScriptLessonController.mockReturnValue(
      makeControllerState({ stepIndex: 1, hasSessionProgress: true })
    );
    const { getByLabelText } = await render(<ScriptLessonScreen />);

    // Top bar close button triggers confirmation
    await fireEvent.press(getByLabelText("Sluiten"));
    expect(alertSpy).toHaveBeenCalledTimes(1);
    const [title, message, buttons] = alertSpy.mock.calls[0];
    expect(title).toBe("Les stoppen?");
    expect(message).toContain("begin je de volgende keer weer bij het begin van deze les");
    expect(buttons.map((b: { text: string }) => b.text)).toEqual(["Doorgaan", "Stoppen"]);

    // Tapping Doorgaan keeps learner in lesson
    buttons[0].onPress();
    expect(mockBack).not.toHaveBeenCalled();

    // Android hardware back triggers the same confirmation
    expect(backListener?.()).toBe(true);
    expect(alertSpy).toHaveBeenCalledTimes(2);
    alertSpy.mock.calls[1][2][1].onPress();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test("uses remediation-specific copy when leaving an active remediation drill", async () => {
    mockUseScriptLessonController.mockReturnValue(
      makeControllerState({
        isRemediationMode: true,
        stepIndex: 1,
        hasSessionProgress: true,
      })
    );
    const { getByLabelText } = await render(<ScriptLessonScreen />);

    await fireEvent.press(getByLabelText("Sluiten"));
    expect(alertSpy).toHaveBeenCalledWith(
      "Oefening stoppen?",
      "Als je nu stopt, blijft het fouten oefenen voor de toets openstaan en begin je de volgende keer opnieuw.",
      expect.any(Array),
      expect.any(Object)
    );
  });

  test("renders EmptyStateView and exits directly when deck is not found", async () => {
    mockUseScriptLessonController.mockReturnValue(
      makeControllerState({ deck: null, hasSessionProgress: false })
    );
    const { getByText } = await render(<ScriptLessonScreen />);

    expect(getByText("Schriftles niet gevonden.")).toBeTruthy();
    await fireEvent.press(getByText("Terug"));
    expect(alertSpy).not.toHaveBeenCalled();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test("renders the topbar silent pill as a fixed switch with checked state", async () => {
    const toggleSilent = jest.fn();
    mockUseScriptLessonController.mockReturnValue(
      makeControllerState({ showBriefing: false, silentMode: false, toggleSilent })
    );
    const { getByLabelText, queryByLabelText, rerender } = await render(<ScriptLessonScreen />);

    const pill = getByLabelText("Stil oefenen");
    expect(pill.props.accessibilityRole).toBe("switch");
    expect(pill.props.accessibilityState).toEqual({ checked: false, disabled: false });
    expect(queryByLabelText("Geluid aanzetten")).toBeNull();
    expect(queryByLabelText("Stil oefenen aanzetten")).toBeNull();

    await fireEvent.press(pill);
    expect(toggleSilent).toHaveBeenCalledTimes(1);

    mockUseScriptLessonController.mockReturnValue(
      makeControllerState({ showBriefing: false, silentMode: true, toggleSilent })
    );
    await rerender(<ScriptLessonScreen />);

    const checkedPill = getByLabelText("Stil oefenen");
    expect(checkedPill.props.accessibilityRole).toBe("switch");
    expect(checkedPill.props.accessibilityState).toEqual({ checked: true, disabled: false });
  });
});

describe("ScriptLessonScreen progress", () => {
  test("the briefing starts at the same visible anchor as the first step", async () => {
    mockUseScriptLessonController.mockReturnValue(
      makeControllerState({ showBriefing: true, resolvedStepCount: 0, initialStepCount: 12 })
    );
    const { getByRole } = await render(<ScriptLessonScreen />);
    expect(getByRole("progressbar").props.accessibilityValue).toMatchObject({ now: 6 });
  });
});
