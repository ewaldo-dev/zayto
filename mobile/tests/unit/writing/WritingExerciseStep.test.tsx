import { StyleSheet } from "react-native";
import { act, fireEvent, render, renderHook } from "@testing-library/react-native";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";
import type { AudioPlaybackSnapshot } from "../../../src/engine/audio";
import { playCue } from "../../../src/engine/feedbackSounds";
import { WritingExerciseStep } from "../../../src/features/writing/components/WritingExerciseStep";
import { useQuizStepState } from "../../../src/features/quiz/hooks/useQuizStepState";
import type { WritingTarget } from "../../../src/features/writing/model/writingTypes";

const mockUseAudioPlaybackState = jest.fn<AudioPlaybackSnapshot, []>();
const mockTogglePronunciation = jest.fn();
let mockEvaluation: Record<string, unknown> | null = null;
let mockHasInk = false;
const mockCheckDrawing = jest.fn<Record<string, unknown> | null, []>(() => null);

jest.mock("../../../src/engine/useAudioPlaybackState", () => ({
  useAudioPlaybackState: () => mockUseAudioPlaybackState(),
  useAudioItemPlaybackStatus: (itemId: string | null | undefined) => {
    const state = mockUseAudioPlaybackState();
    if (!itemId) return "idle";
    if (state.status === "error" && state.errorItemId === itemId) return "error";
    if (state.activeItemId !== itemId) return "idle";
    return state.status === "playing" || state.status === "loading" ? state.status : "idle";
  },
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    stop: jest.fn(),
    togglePronunciation: (...args: unknown[]) => mockTogglePronunciation(...args),
  },
}));

jest.mock("../../../src/engine/feedbackSounds", () => ({ playCue: jest.fn() }));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
}));

jest.mock("../../../src/features/writing/components/WritingCanvas", () => ({
  WritingCanvas: () => null,
}));

jest.mock("../../../src/features/writing/hooks/useWritingController", () => ({
  useWritingController: () => ({
    stage: "guided",
    userStrokes: [],
    activeStroke: null,
    isActiveOnGlyph: false,
    hasInk: mockHasInk,
    evaluation: mockEvaluation,
    checkDrawing: () => mockCheckDrawing(),
    resetCanvas: jest.fn(),
    handleStrokeStart: jest.fn(),
    handleStrokeMove: jest.fn(),
    handleStrokeEnd: jest.fn(),
  }),
}));

jest.mock("lucide-react-native", () => ({
  Eye: () => null,
  PenOff: () => null,
  RotateCcw: () => null,
  Square: () => null,
  Volume2: () => null,
}));

const MOCK_TARGET: WritingTarget = {
  id: "word_slomo",
  kind: "word",
  displaySerto: "ܫܠܳܡܳܐ",
  paths: [],
  diacritics: [],
  baselineY: 0.68,
} as unknown as WritingTarget;

describe("WritingExerciseStep retry feedback", () => {
  afterEach(() => {
    mockEvaluation = null;
  });

  test("announces the score exactly once together with the feedback", async () => {
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: null,
      status: "idle",
      errorItemId: null,
    });
    mockEvaluation = { tier: "close", totalScore: 65, feedbackNl: "Bijna goed." };
    const { getByLabelText, queryByText } = await render(
      <WritingExerciseStep
        onCheckAnswered={jest.fn()}
        target={MOCK_TARGET}
        stage="guided"
        promptTitleNl="Hallo"
        onComplete={jest.fn()}
      />
    );
    expect(getByLabelText("65%, Bijna goed.")).toBeTruthy();
    expect(queryByText("65%")).toBeNull();
  });
});

describe("WritingExerciseStep audio button", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: null,
      status: "idle",
      errorItemId: null,
    });
  });

  test("uses togglePronunciation without firing an extra selection haptic", async () => {
    const { getByLabelText } = await render(
      <WritingExerciseStep
        onCheckAnswered={jest.fn()}
        target={MOCK_TARGET}
        stage="guided"
        promptTitleNl="Hallo"
        audioItemId="w_slomo"
        audioUrl="https://textbook.surayt.com/slomo.mp3"
        audioAltUrl="https://textbook.surayt.com/slomo_alt.mp3"
        onComplete={jest.fn()}
      />
    );

    await fireEvent.press(getByLabelText("Beluister uitspraak"));

    expect(mockTogglePronunciation).toHaveBeenCalledWith(
      "w_slomo",
      "https://textbook.surayt.com/slomo.mp3",
      1.0,
      "https://textbook.surayt.com/slomo_alt.mp3"
    );
    expect(triggerSelectionHaptic).not.toHaveBeenCalled();
  });

  test("shows busy and stop state only for the matching audioItemId", async () => {
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: "w_slomo",
      status: "loading",
      errorItemId: null,
    });

    const { getByLabelText, rerender } = await render(
      <WritingExerciseStep
        onCheckAnswered={jest.fn()}
        target={MOCK_TARGET}
        stage="guided"
        promptTitleNl="Hallo"
        audioItemId="w_slomo"
        audioUrl="https://textbook.surayt.com/slomo.mp3"
        onComplete={jest.fn()}
      />
    );

    const loadingBtn = getByLabelText("Beluister uitspraak");
    expect(loadingBtn.props.accessibilityState).toMatchObject({ disabled: true, busy: true });
    await fireEvent.press(loadingBtn);
    expect(mockTogglePronunciation).not.toHaveBeenCalled();

    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: "w_slomo",
      status: "playing",
      errorItemId: null,
    });
    await rerender(
      <WritingExerciseStep
        onCheckAnswered={jest.fn()}
        target={MOCK_TARGET}
        stage="guided"
        promptTitleNl="Hallo"
        audioItemId="w_slomo"
        audioUrl="https://textbook.surayt.com/slomo.mp3"
        onComplete={jest.fn()}
      />
    );
    expect(getByLabelText("Stop audio")).toBeTruthy();

    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: "other_word",
      status: "playing",
      errorItemId: null,
    });
    await rerender(
      <WritingExerciseStep
        onCheckAnswered={jest.fn()}
        target={MOCK_TARGET}
        stage="guided"
        promptTitleNl="Hallo"
        audioItemId="w_slomo"
        audioUrl="https://textbook.surayt.com/slomo.mp3"
        onComplete={jest.fn()}
      />
    );
    expect(getByLabelText("Beluister uitspraak")).toBeTruthy();
  });
});

describe("WritingExerciseStep help", () => {
  const PASS = { tier: "pass", totalScore: 90, feedbackNl: "Goed" };
  const MISS = { tier: "close", totalScore: 60, feedbackNl: "Bijna" };

  beforeEach(() => {
    jest.clearAllMocks();
    mockHasInk = true;
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: null,
      status: "idle",
      errorItemId: null,
    });
  });

  afterEach(() => {
    mockHasInk = false;
    mockEvaluation = null;
  });

  async function renderStep() {
    const onComplete = jest.fn();
    const view = await render(
      <WritingExerciseStep
        onCheckAnswered={jest.fn()}
        target={MOCK_TARGET}
        stage="freehand"
        promptTitleNl="Hallo"
        promptSubtitleNl="slomo"
        hideSubtitleInFreehand
        audioItemId="w_slomo"
        audioUrl="u"
        onComplete={onComplete}
      />
    );
    return { view, onComplete };
  }

  test.each([
    ["first check", [], [PASS], false],
    ["second check", [], [MISS, PASS], true],
    ["after showing the sound", ["Toon klank"], [PASS], true],
    ["after hearing the hidden sound", ["Beluister uitspraak"], [PASS], true],
  ])("pass on %s", async (_label, helpLabels, results, wasAssisted) => {
    const { view, onComplete } = await renderStep();
    for (const label of helpLabels) await fireEvent.press(view.getByLabelText(label));
    for (const result of results) {
      mockCheckDrawing.mockReturnValueOnce(result);
      await fireEvent.press(view.getByText("Controleer"));
    }
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith(
      expect.objectContaining({ passed: true, score: 90, feedbackNl: "Goed", wasAssisted })
    );
  });

  test("giving up is reported as not passed", async () => {
    mockEvaluation = MISS;
    const { view, onComplete } = await renderStep();
    mockCheckDrawing.mockReturnValueOnce(MISS);
    await fireEvent.press(view.getByText("Controleer"));
    await fireEvent.press(view.getByText("Overslaan"));
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ passed: false }));
  });
});

describe("WritingExerciseStep cues in a quiz session", () => {
  const PASS = { tier: "pass", totalScore: 90, feedbackNl: "Goed" };
  const MISS = { tier: "close", totalScore: 60, feedbackNl: "Bijna" };
  const cues = () => jest.mocked(playCue).mock.calls.map(([cue]) => cue);

  beforeEach(() => {
    jest.clearAllMocks();
    mockHasInk = true;
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: null,
      status: "idle",
      errorItemId: null,
    });
  });

  afterEach(() => {
    mockHasInk = false;
    mockEvaluation = null;
  });

  async function openStep() {
    const quiz = await renderHook(() =>
      useQuizStepState({ hasActiveStep: true, persistAnswer: async () => 0 })
    );
    const element = () => (
      <WritingExerciseStep
        onCheckAnswered={quiz.result.current.handleCheckAnswered}
        target={MOCK_TARGET}
        stage="copy"
        promptTitleNl="Hallo"
        onComplete={(outcome) => void quiz.result.current.handleWritingComplete(outcome)}
      />
    );
    const view = await render(element());
    /** Checks a new drawing; the feedback on it stays until `draw`. */
    const check = async (result: typeof PASS) => {
      mockCheckDrawing.mockReturnValueOnce(result);
      await fireEvent.press(view.getByText("Controleer"));
      mockEvaluation = result;
      await view.rerender(element());
    };
    const draw = async () => {
      mockEvaluation = null;
      await view.rerender(element());
    };
    return { quiz, view, check, draw };
  }

  test("each failed drawing sounds, then the one that passes", async () => {
    const { check, draw } = await openStep();
    await check(MISS);
    await draw();
    await check(MISS);
    await draw();
    await check(PASS);
    expect(cues()).toEqual(["wrong", "wrong", "correct-1"]);
    expect(triggerSelectionHaptic).not.toHaveBeenCalled();
  });

  test("a failed drawing ends the run that the earlier answers built", async () => {
    const { quiz, check, draw } = await openStep();
    for (let i = 0; i < 2; i += 1) {
      await act(async () => {
        await quiz.result.current.handleTileSubmit(true);
        quiz.result.current.resetStepAnswerState();
      });
    }
    await check(MISS);
    await draw();
    await check(PASS);
    expect(cues()).toEqual(["correct-1", "correct-1", "wrong", "correct-1"]);
  });

  test("a second tap on the same failed drawing does not sound again", async () => {
    const { check } = await openStep();
    await check(MISS);
    await check(MISS);
    expect(cues()).toEqual(["wrong"]);
  });

  test("skipping after a failed check adds nothing", async () => {
    const { view, check } = await openStep();
    await check(MISS);
    await fireEvent.press(view.getByText("Overslaan"));
    expect(cues()).toEqual(["wrong"]);
  });

  test("an empty canvas is silent", async () => {
    mockHasInk = false;
    const { view } = await openStep();
    await fireEvent.press(view.getByText("Controleer"));
    expect(cues()).toEqual([]);
  });
});

describe("WritingExerciseStep session skip", () => {
  test("is a shared pill that skips writing with one haptic", async () => {
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: null,
      status: "idle",
      errorItemId: null,
    });
    jest.mocked(triggerSelectionHaptic).mockClear();
    const onSkipWritingSession = jest.fn();
    const { getByRole } = await render(
      <WritingExerciseStep
        onCheckAnswered={jest.fn()}
        target={MOCK_TARGET}
        stage="copy"
        promptTitleNl="Hallo"
        onComplete={jest.fn()}
        onSkipWritingSession={onSkipWritingSession}
      />
    );
    const skip = getByRole("button", { name: "Kan nu niet schrijven" });
    const { minHeight } = StyleSheet.flatten(skip.props.style);
    const { top, bottom } = skip.props.hitSlop;
    expect(minHeight + top + bottom).toBeGreaterThanOrEqual(44);
    fireEvent.press(skip);
    expect(onSkipWritingSession).toHaveBeenCalledTimes(1);
    expect(triggerSelectionHaptic).toHaveBeenCalledTimes(1);
  });
});
