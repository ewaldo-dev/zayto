import { act, renderHook } from "@testing-library/react-native";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";
import { analyticsRepository } from "../../../src/core/db/repositories";
import { suraytAudio } from "../../../src/engine/audio";
import { useReviewSessionController } from "../../../src/features/review/hooks/useReviewSessionController";

const mockGetVocabularyBreakdown = jest.fn(() => ({ dueNowCount: 0 }));
const mockGetDueScriptReviewCount = jest.fn(() => 0);
const mockRecordExerciseAttempt = jest.fn();
const mockRecordLessonCompletion = jest.fn(async (_xp?: number) => undefined);

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerNotificationHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    playPronunciation: jest.fn(),
    stop: jest.fn(),
  },
}));

jest.mock("../../../src/engine/tracker", () => ({
  recordExerciseAttempt: (...args: unknown[]) => mockRecordExerciseAttempt(...args),
  recordLessonCompletion: (xp?: number) => mockRecordLessonCompletion(xp),
}));

jest.mock("../../../src/core/db/repositories", () => {
  const { SAMPLE_WORDS } = jest.requireActual<typeof import("../../fixtures/words.fixture")>(
    "../../fixtures/words.fixture"
  );
  return {
    wordRepository: {
      getDistractorPool: () => SAMPLE_WORDS,
    },
    studyContentRepository: {
      isScriptPhaseSkipped: () => false,
    },
    alphabetRepository: {
      getAllLetters: () => [],
      getAllVowels: () => [],
    },
    analyticsRepository: {
      getVocabularyBreakdown: () => mockGetVocabularyBreakdown(),
      getDueScriptReviewCount: () => mockGetDueScriptReviewCount(),
      getStruggleReviewCards: jest.fn(() => [
        {
          word: SAMPLE_WORDS[0],
          status: "learning",
          easinessFactor: 2.5,
          intervalDays: 1,
          repetitions: 1,
          lapses: 0,
          avgResponseMs: 1200,
          passedPillars: ["vocabulary", "listening", "serto_reading", "grammar_roots"],
        },
      ]),
      getLearnedPracticeQueue: () => [],
      getDueReviewQueue: () => [],
      getDueScriptReviewQueue: () => [],
    },
  };
});

describe("useReviewSessionController final-card completion guard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetVocabularyBreakdown.mockReturnValue({ dueNowCount: 0 });
    mockGetDueScriptReviewCount.mockReturnValue(0);
  });

  test("waits for in-flight recordExerciseAttempt before reading remaining due counts", async () => {
    let resolveAttempt!: (value: { xpEarned: number }) => void;
    mockRecordExerciseAttempt.mockReturnValue(
      new Promise<{ xpEarned: number }>((resolve) => {
        resolveAttempt = resolve;
      })
    );

    const { result } = await renderHook(() => useReviewSessionController("struggle", true));
    expect(result.current.steps).toHaveLength(1);

    await act(async () => {
      void result.current.handleTileSubmit(true);
    });

    // Clear mount-time calls so we only observe completion-time due-count reads.
    mockGetVocabularyBreakdown.mockClear();
    mockGetDueScriptReviewCount.mockClear();

    let nextDone = false;
    let nextPromise!: Promise<void>;
    await act(async () => {
      nextPromise = result.current.handleNext().then(() => {
        nextDone = true;
      });
    });

    expect(nextDone).toBe(false);
    expect(result.current.isCompleted).toBe(false);
    expect(mockGetVocabularyBreakdown).not.toHaveBeenCalled();
    expect(mockGetDueScriptReviewCount).not.toHaveBeenCalled();

    await act(async () => {
      resolveAttempt({ xpEarned: 10 });
      await nextPromise;
    });

    expect(nextDone).toBe(true);
    expect(result.current.isCompleted).toBe(true);
    expect(mockGetVocabularyBreakdown).toHaveBeenCalledTimes(1);
    expect(mockGetDueScriptReviewCount).toHaveBeenCalledTimes(1);
  });

  test("plays the answered word with its fallback recording", async () => {
    mockRecordExerciseAttempt.mockResolvedValue({ xpEarned: 10 });
    const word = { ...SAMPLE_WORDS[0], audioAltUrl: "https://example.com/alt.mp3" };
    jest
      .mocked(analyticsRepository.getStruggleReviewCards)
      .mockReturnValueOnce([{ ...analyticsRepository.getStruggleReviewCards()[0], word }]);
    const { result } = await renderHook(() => useReviewSessionController("struggle", false));

    await act(async () => {
      void result.current.handleTileSubmit(true);
    });
    expect(suraytAudio.playPronunciation).toHaveBeenLastCalledWith(
      word.id,
      word.audioUrl,
      1.0,
      word.audioAltUrl
    );
  });

  test("unmutes writing through its own session state", async () => {
    const { result } = await renderHook(() => useReviewSessionController("struggle", false));

    await act(async () => {
      result.current.handleSkipWritingSession();
    });
    expect(result.current.writingMutedForSession).toBe(true);

    await act(async () => {
      result.current.handleUnmuteWritingSession();
    });
    expect(result.current.writingMutedForSession).toBe(false);
  });

  test("reloads batch when mode or silentMode changes while mounted", async () => {
    const { result, rerender } = await renderHook(
      ({ mode, silentMode }: { mode: "struggle" | "due"; silentMode: boolean }) =>
        useReviewSessionController(mode, silentMode),
      { initialProps: { mode: "struggle", silentMode: true } }
    );

    expect(result.current.steps).toHaveLength(1);

    await rerender({ mode: "due", silentMode: false });

    expect(result.current.steps).toHaveLength(0);
    expect(result.current.isCompleted).toBe(false);
    expect(result.current.currentIdx).toBe(0);
  });
});
