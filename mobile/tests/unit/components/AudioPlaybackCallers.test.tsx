import React from "react";
import { act, fireEvent, render } from "@testing-library/react-native";
import AlphabetPracticeScreen from "../../../src/features/alphabet/AlphabetPracticeScreen";
import { LessonIntroCard } from "../../../src/features/lesson/components/LessonIntroCard";
import { LessonStageView } from "../../../src/features/lesson/components/LessonStageView";
import { QuizFeedbackDock } from "../../../src/features/quiz/components/QuizFeedbackDock";
import { ScriptReviewPromptCard } from "../../../src/features/review/components/ScriptReviewPromptCard";
import ReviewSessionScreen from "../../../src/features/review/ReviewSessionScreen";

const mockListeners = new Set<() => void>();
let mockState = { activeItemId: null as string | null, status: "idle", errorItemId: null };
let mockRate = 1;
const mockMarkManualPlay = jest.fn();

function mockEmit(itemId: string, rate: number) {
  mockState = { activeItemId: itemId, status: "playing", errorItemId: null };
  mockRate = rate;
  mockListeners.forEach((listener) => listener());
}

const mockPlay = jest.fn(
  (itemId: string, _url?: string | null, rate = 1, _altUrl?: string | null) => {
    mockEmit(itemId, rate);
    return Promise.resolve(true);
  }
);

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    subscribe: (listener: () => void) => {
      mockListeners.add(listener);
      return () => mockListeners.delete(listener);
    },
    getPlaybackState: () => mockState,
    getPlaybackRate: () => mockRate,
    playPronunciation: (
      itemId: string,
      url?: string | null,
      rate?: number,
      altUrl?: string | null
    ) => mockPlay(itemId, url, rate, altUrl),
  },
}));
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({}),
  useRouter: () => ({}),
}));
jest.mock("../../../src/hooks/useSessionExitGuard", () => ({
  useSessionExitGuard: () => ({ requestExit: jest.fn() }),
}));
jest.mock("../../../src/store/useAppStore", () => ({
  useAppStore: (selector: (state: unknown) => unknown) =>
    selector({ scriptMode: "dual", reviewSilentMode: false }),
}));
jest.mock("../../../src/features/writing/components/WritingExerciseStep", () => ({
  WritingExerciseStep: () => null,
}));
let mockAlphabetQuestion: Record<string, unknown> = {};
jest.mock("../../../src/features/alphabet/hooks/useAlphabetPracticeController", () => ({
  useAlphabetPracticeController: () => ({
    questions: [mockAlphabetQuestion],
    current: mockAlphabetQuestion,
    currentIndex: 0,
    selectedId: null,
    isFinished: false,
    markManualPlay: mockMarkManualPlay,
  }),
}));
let mockReviewType = "audio_only";
jest.mock("../../../src/features/review/hooks/useReviewSessionController", () => ({
  useReviewSessionController: () => ({
    isCompleted: false,
    currentStep: {
      stepKey: "review_word",
      type: mockReviewType,
      word: {
        id: "review_word_id",
        suraytLat: "bayto",
        suraytSerto: "ܒܝܬܐ",
        audioUrl: "u",
        audioAltUrl: "alt",
      },
      options: [{ id: "o", labelPrimary: "huis", isCorrect: true }],
      repetitions: 1,
    },
    resolvedCardCount: 0,
    initialCardCount: 1,
    isAnswered: false,
    selectedOptionId: null,
    markManualPlay: mockMarkManualPlay,
  }),
}));

const SLOW = "Langzaam afspelen (0.75x)";
const PLAY = "Beluister uitspraak";
const OPTIONS = [{ id: "o", labelPrimary: "huis", isCorrect: true }];
const WORD = {
  id: "word_id",
  suraytSerto: "ܒܝܬܐ",
  suraytLat: "bayto",
  translationNl: "huis",
};

type View = Awaited<ReturnType<typeof render>>;

/** The slow pill only lights up when the itemId matches; a slow press counts as a listen. */
async function expectWiredTo(view: View, itemId: string) {
  await fireEvent.press(view.getByLabelText(SLOW));
  expect(mockPlay.mock.calls.at(-1)?.[0]).toBe(itemId);
  expect(mockMarkManualPlay).toHaveBeenCalledTimes(1);
  expect(view.getByLabelText(SLOW).props.accessibilityState.selected).toBe(true);
}

function lessonCtrl(playedId: string) {
  return {
    handlePlayAudio: (rate: number) => mockPlay(playedId, null, rate),
    isAnswered: false,
    selectedOptionId: null,
    showIntroLatin: true,
    markManualPlay: mockMarkManualPlay,
  } as never;
}

describe("audio playback callers", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockListeners.clear();
    mockState = { activeItemId: null, status: "idle", errorItemId: null };
    mockRate = 1;
    mockReviewType = "audio_only";
  });

  test("word review passes the fallback recording at both speeds", async () => {
    const view = await render(<ReviewSessionScreen />);
    await fireEvent.press(view.getByLabelText(PLAY));
    await fireEvent.press(view.getByLabelText(SLOW));
    expect(mockPlay.mock.calls).toEqual([
      ["review_word_id", "u", 1, "alt"],
      ["review_word_id", "u", 0.75, "alt"],
    ]);
  });

  test("word review with a visible word passes the fallback recording", async () => {
    mockReviewType = "surayt_to_nl";
    const view = await render(<ReviewSessionScreen />);
    await fireEvent.press(view.getByLabelText("Opnieuw horen"));
    expect(mockPlay).toHaveBeenLastCalledWith("review_word_id", "u", 1, "alt");
    expect(mockMarkManualPlay).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["word", { type: "audio_only", word: { ...WORD }, options: OPTIONS }, "word_id"],
    [
      "dialogue sentence",
      { type: "dialogue_listen", sentence: { id: "sentence_id" }, options: OPTIONS },
      "sentence_id",
    ],
  ])("B9: lesson %s prompt follows the played id", async (_label, step, itemId) => {
    const view = await render(
      <LessonStageView
        step={step as never}
        ctrl={lessonCtrl(itemId)}
        activeWriteTarget={null}
        isKeyboardVisible={false}
        onDrawingStateChange={jest.fn()}
      />
    );

    await expectWiredTo(view, itemId);
  });

  test("B9: word review prompt follows the played id", async () => {
    const view = await render(<ReviewSessionScreen />);
    await expectWiredTo(view, "review_word_id");
  });

  test("B9: script review prompt follows the played id", async () => {
    const step = {
      stepKey: "s",
      itemId: "letter_id",
      questionType: "audio_to_serto",
      audioUrl: "u",
    };
    const view = await render(
      <ScriptReviewPromptCard step={step as never} silentMode onManualPlay={mockMarkManualPlay} />
    );
    await expectWiredTo(view, "letter_id");
  });

  test.each([
    ["hero", undefined],
    ["compact", "ܒ"],
  ])("B9: alphabet %s prompt follows the played id", async (_label, promptSerto) => {
    mockAlphabetQuestion = {
      id: "alpha_id",
      audioUrl: "u",
      promptSerto,
      promptTitleNl: "Kies",
      options: [],
      correctOptionId: "alpha_id",
    };
    const view = await render(<AlphabetPracticeScreen />);
    await expectWiredTo(view, "alpha_id");
  });

  test("B8: lesson intro never offers stop and replays while playing", async () => {
    const onPlayAudio = jest.fn((rate: number) => mockPlay("word_id", null, rate));
    const view = await render(
      <LessonIntroCard word={WORD as never} showLatin onPlayAudio={onPlayAudio} />
    );

    await fireEvent.press(view.getByLabelText(PLAY));
    expect(view.queryByLabelText("Stop audio")).toBeNull();
    await fireEvent.press(view.getByLabelText(PLAY));
    expect(onPlayAudio).toHaveBeenCalledTimes(2);
  });

  test("B8: feedback replay keeps its label while the clip plays", async () => {
    const onReplayAudio = jest.fn(() => mockEmit("sentence_id", 1));
    const view = await render(
      <QuizFeedbackDock
        isCorrect
        earnedXp={0}
        dialogueSentence={{ ...WORD, id: "sentence_id" } as never}
        scriptContext="follow_preference"
        onReplayAudio={onReplayAudio}
        onNext={jest.fn()}
      />
    );

    await fireEvent.press(view.getByLabelText("Opnieuw luisteren"));
    await act(async () => mockEmit("sentence_id", 1));
    expect(view.queryByLabelText("Stop audio")).toBeNull();
    await fireEvent.press(view.getByLabelText("Opnieuw luisteren"));
    expect(onReplayAudio).toHaveBeenCalledTimes(2);
  });
});
