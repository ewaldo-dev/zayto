import { act, renderHook } from "@testing-library/react-native";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";
import { analyticsRepository } from "../../../src/core/db/repositories";
import { suraytAudio } from "../../../src/engine/audio";
import { endSession } from "../../../src/engine/sessionFeedback";
import * as reviewBatchBuilder from "../../../src/features/review/model/reviewBatchBuilder";
import { useReviewSessionController } from "../../../src/features/review/hooks/useReviewSessionController";

const mockCountDueWords = jest.fn(() => 0);
const mockGetDueScriptReviewCount = jest.fn(() => 0);
const mockRecordExerciseAttempt = jest.fn();
const mockMarkRecovered = jest.fn();
const mockRecordLessonCompletion = jest.fn(async (_xp?: number) => undefined);

jest.mock("../../../src/engine/sessionFeedback", () => ({ endSession: jest.fn() }));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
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
    missedWordsRepository: {
      markRecovered: (id: string) => mockMarkRecovered(id),
      getMissedToday: () => [],
    },
    analyticsRepository: {
      getReviewCardsByIds: (ids: string[]) =>
        SAMPLE_WORDS.filter((word) => ids.includes(word.id)).map((word) => ({
          word,
          status: "learning",
          correctStreak: 0,
          repetitions: 0,
          passedPillars: [],
        })),
      countDueWords: () => mockCountDueWords(),
      getDueScriptReviewCount: () => mockGetDueScriptReviewCount(),
      getDueParadigmReviewCount: () => 0,
      getDueParadigmReviewQueue: () => [],
      getStruggleReviewCards: jest.fn(() => [
        {
          word: SAMPLE_WORDS[0],
          status: "learning",
          correctStreak: 1,
          repetitions: 1,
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
    mockCountDueWords.mockReturnValue(0);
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
    mockCountDueWords.mockClear();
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
    expect(mockCountDueWords).not.toHaveBeenCalled();
    expect(mockGetDueScriptReviewCount).not.toHaveBeenCalled();

    await act(async () => {
      resolveAttempt({ xpEarned: 10 });
      await nextPromise;
    });

    expect(nextDone).toBe(true);
    expect(result.current.isCompleted).toBe(true);
    expect(mockCountDueWords).toHaveBeenCalledTimes(1);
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
      word.audioAltUrl,
      { haptic: false }
    );
  });

  test.each([
    ["recorded", async () => undefined],
    ["not recorded", async () => Promise.reject(new Error("locked"))],
  ])("signals the end of a round once when its XP is %s", async (_label, record) => {
    mockRecordExerciseAttempt.mockResolvedValue({ xpEarned: 10 });
    mockRecordLessonCompletion.mockImplementationOnce(record);
    const { result } = await renderHook(() => useReviewSessionController("struggle", true));
    await act(async () => result.current.handleTileSubmit(true));
    expect(endSession).not.toHaveBeenCalled();
    await act(async () => result.current.handleNext());
    expect(jest.mocked(endSession).mock.calls).toEqual([[true]]);
    expect(mockRecordLessonCompletion.mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(endSession).mock.invocationCallOrder[0]
    );
    expect(result.current.isCompleted).toBe(true);
  });

  test.each([
    [true, 15, 25],
    [false, 0, 0],
  ])("a round answered %s first gives a bonus of %i XP", async (isCorrect, bonusXp, sessionXp) => {
    mockRecordExerciseAttempt.mockResolvedValue({ xpEarned: isCorrect ? 10 : 0 });
    const { result } = await renderHook(() => useReviewSessionController("struggle", true));
    await act(async () => result.current.handleTileSubmit(isCorrect));
    await act(async () => result.current.handleNext());
    if (!isCorrect) {
      await act(async () => result.current.handleTileSubmit(true));
      await act(async () => result.current.handleNext());
    }
    expect(result.current.isCompleted).toBe(true);
    expect(mockRecordLessonCompletion.mock.calls).toEqual([[bonusXp]]);
    expect(jest.mocked(endSession).mock.calls).toEqual([[isCorrect]]);
    expect(result.current.sessionXp).toBe(sessionXp);
  });

  test("the session so far counts first tries, and knows a right retry", async () => {
    mockRecordExerciseAttempt.mockResolvedValue({ xpEarned: 0 });
    const { result } = await renderHook(() => useReviewSessionController("struggle", true));
    expect(result.current.hasSessionProgress).toBe(false);
    await act(async () => result.current.handleTileSubmit(false));
    const wrong = { firstTryCorrect: 0, firstTryTotal: 1, hasRightAnswer: false };
    expect(result.current.sessionSoFar).toMatchObject(wrong);
    await act(async () => result.current.handleNext());
    await act(async () => result.current.handleTileSubmit(true));
    expect(result.current.sessionSoFar).toMatchObject({ ...wrong, hasRightAnswer: true });
    await act(async () => result.current.sessionSoFar.waitForAnswers());
    await act(async () => result.current.startNewRound());
    expect(result.current.sessionSoFar).toMatchObject({ firstTryTotal: 0, hasRightAnswer: false });
  });

  describe("mistakes round", () => {
    const missed = [SAMPLE_WORDS[1].id, SAMPLE_WORDS[2].id];
    const start = (wordIds?: string[]) =>
      renderHook(() => useReviewSessionController("missed", true, wordIds));

    test("holds one card for each given word and nothing else", async () => {
      const { result } = await start(missed);
      expect(result.current.steps.map((step) => "word" in step && step.word.id).sort()).toEqual(
        [...missed].sort()
      );
    });

    test("recovers a word after a correct answer was saved, first try or retry", async () => {
      mockRecordExerciseAttempt.mockResolvedValue({ xpEarned: 10 });
      const { result } = await start([missed[0]]);
      await act(async () => result.current.handleTileSubmit(false));
      expect(mockMarkRecovered).not.toHaveBeenCalled();
      await act(async () => result.current.handleNext());
      await act(async () => result.current.handleTileSubmit(true));
      expect(mockMarkRecovered.mock.calls).toEqual([[missed[0]]]);
      expect(mockRecordExerciseAttempt.mock.invocationCallOrder[1]).toBeLessThan(
        mockMarkRecovered.mock.invocationCallOrder[0]
      );
    });

    test("a failed save recovers nothing", async () => {
      mockRecordExerciseAttempt.mockRejectedValueOnce(new Error("locked"));
      const { result } = await start([missed[0]]);
      await act(async () => {
        await Promise.resolve(result.current.handleTileSubmit(true)).catch(() => undefined);
      });
      expect(mockMarkRecovered).not.toHaveBeenCalled();
    });

    test("a failed recovery still keeps the answer and its XP", async () => {
      mockRecordExerciseAttempt.mockResolvedValue({ xpEarned: 10 });
      mockMarkRecovered.mockImplementationOnce(() => {
        throw new Error("locked");
      });
      const { result } = await start([missed[0]]);
      await act(async () => result.current.handleTileSubmit(true));
      expect(result.current.lastEarnedXp).toBe(10);
    });

    test.each([[[]], [["unknown"]]])(
      "without a loadable word (%p) there is no round at all",
      async (wordIds) => {
        const { result } = await start(wordIds);
        expect(result.current.steps).toEqual([]);
      }
    );

    test("other rounds ignore the words and never recover them", async () => {
      mockRecordExerciseAttempt.mockResolvedValue({ xpEarned: 10 });
      const { result } = await renderHook(() =>
        useReviewSessionController("struggle", true, missed)
      );
      expect(result.current.steps.map((step) => "word" in step && step.word.id)).toEqual([
        SAMPLE_WORDS[0].id,
      ]);
      await act(async () => result.current.handleTileSubmit(true));
      expect(mockMarkRecovered).not.toHaveBeenCalled();
    });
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

  describe("replay before the answer", () => {
    const wordStep = {
      stepKey: "w",
      type: "audio_only",
      skillPillar: "listening",
      word: SAMPLE_WORDS[0],
      options: [],
    };
    const scriptStep = {
      stepKey: "s",
      type: "script_review",
      questionType: "audio_to_serto",
      itemId: "alpha_02_b",
      itemType: "letter",
      skillPillar: "listening",
      audioUrl: "u",
      options: [],
    };

    test("a new step and the result both stop the previous clip", async () => {
      mockRecordExerciseAttempt.mockResolvedValue({ xpEarned: 10 });
      const spy = jest
        .spyOn(reviewBatchBuilder, "buildMixedReviewBatch")
        .mockReturnValue({ steps: [wordStep, scriptStep], wordCount: 1, scriptCount: 1 } as never);
      const { result } = await renderHook(() => useReviewSessionController("struggle", false));
      const stop = jest.mocked(suraytAudio.stop).mockClear();
      const play = jest.mocked(suraytAudio.playPronunciation).mockClear();

      await act(async () => result.current.handleNext());
      expect(stop).toHaveBeenCalledTimes(1);
      expect(play.mock.calls).toEqual([["alpha_02_b", "u", 1, undefined, { haptic: false }]]);
      expect(stop.mock.invocationCallOrder[0]).toBeLessThan(play.mock.invocationCallOrder[0]);

      await act(async () => result.current.handleNext());
      expect(result.current.isCompleted).toBe(true);
      expect(stop).toHaveBeenCalledTimes(2);
      expect(play).toHaveBeenCalledTimes(1);
      spy.mockRestore();
    });

    test.each([
      ["word", wordStep, false, 0, false],
      ["word", wordStep, false, 1, true],
      ["word in silent mode", wordStep, true, 1, false],
      ["script", scriptStep, false, 0, false],
      ["script", scriptStep, false, 1, true],
      ["script in silent mode", scriptStep, true, 1, false],
    ])("%s", async (_label, step, silent, manualPlays, wasAssisted) => {
      mockRecordExerciseAttempt.mockResolvedValue({ xpEarned: 10 });
      const spy = jest
        .spyOn(reviewBatchBuilder, "buildMixedReviewBatch")
        .mockReturnValue({ steps: [step], wordCount: 1, scriptCount: 0 } as never);
      const { result } = await renderHook(() => useReviewSessionController("struggle", silent));
      await act(async () => {
        for (let i = 0; i < manualPlays; i += 1) result.current.markManualPlay();
      });
      await act(async () => {
        void result.current.handleTileSubmit(true);
      });
      expect(mockRecordExerciseAttempt).toHaveBeenLastCalledWith(
        expect.objectContaining({ wasAssisted })
      );
      spy.mockRestore();
    });
  });

  test.each([
    ["plays a script clip once when its step appears", "https://example.com/b.mp3", false, 1],
    ["stays quiet without a recording", null, false, 0],
    ["stays quiet in silent mode", "https://example.com/b.mp3", true, 0],
  ])("%s", async (_label, audioUrl, silent, plays) => {
    const step = {
      type: "script_review",
      stepKey: "script_1",
      questionType: "audio_to_serto",
      itemId: "alpha_02_b",
      audioUrl,
      audioAltUrl: null,
    };
    const spy = jest
      .spyOn(reviewBatchBuilder, "buildMixedReviewBatch")
      .mockReturnValue({ steps: [step], wordCount: 0, scriptCount: 1 } as never);
    jest.mocked(suraytAudio.playPronunciation).mockClear();
    await renderHook(() => useReviewSessionController("struggle", silent));
    expect(suraytAudio.playPronunciation).toHaveBeenCalledTimes(plays);
    if (plays > 0) {
      expect(suraytAudio.playPronunciation).toHaveBeenCalledWith(
        "alpha_02_b",
        audioUrl,
        1.0,
        null,
        {
          haptic: false,
        }
      );
    }
    spy.mockRestore();
  });
});
