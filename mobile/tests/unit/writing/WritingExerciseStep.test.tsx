import { fireEvent, render } from "@testing-library/react-native";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";
import type { AudioPlaybackSnapshot } from "../../../src/engine/audio";
import { WritingExerciseStep } from "../../../src/features/writing/components/WritingExerciseStep";
import type { WritingTarget } from "../../../src/features/writing/model/writingTypes";

const mockUseAudioPlaybackState = jest.fn<AudioPlaybackSnapshot, []>();
const mockTogglePronunciation = jest.fn();
let mockEvaluation: Record<string, unknown> | null = null;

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
    togglePronunciation: (...args: unknown[]) => mockTogglePronunciation(...args),
  },
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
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
    hasInk: false,
    evaluation: mockEvaluation,
    checkDrawing: jest.fn(() => null),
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
