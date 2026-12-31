import { act, renderHook } from "@testing-library/react-native";
import { useLessonController } from "../../../src/features/lesson/hooks/useLessonController";
import { readLiveCompletionSnapshot } from "../../../src/features/lesson/model/lessonRoundLoader";
import { suraytAudio } from "../../../src/engine/audio";
import { playCue } from "../../../src/engine/feedbackSounds";
import { endSession } from "../../../src/engine/sessionFeedback";
import { recordSpeakingPractice } from "../../../src/engine/tracker";
import { useAppStore } from "../../../src/store/useAppStore";

const mockLoadRound = jest.fn();
const mockUpdateUserPreferences = jest.fn();
const mockRecordLessonCompletion = jest.fn();
const mockRecordExerciseAttempt = jest.fn();

jest.mock("../../../src/engine/tracker", () => ({
  recordLessonCompletion: (...args: unknown[]) => mockRecordLessonCompletion(...args),
  recordSpeakingPractice: jest.fn(async (xp: number) => xp),
  recordExerciseAttempt: (...args: unknown[]) => mockRecordExerciseAttempt(...args),
}));

jest.mock("../../../src/engine/feedbackSounds", () => ({ playCue: jest.fn() }));
jest.mock("../../../src/engine/sessionFeedback", () => ({ endSession: jest.fn() }));
const mockMarkChapterResumed = jest.fn();

jest.mock("../../../src/engine/chapterResume", () => ({
  markChapterResumedIfSkipped: (...args: unknown[]) => mockMarkChapterResumed(...args),
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
}));

jest.mock("../../../src/core/preferences/userPreferencesActions", () => ({
  updateUserPreferences: (...args: unknown[]) => mockUpdateUserPreferences(...args),
}));

jest.mock("../../../src/core/db/repositories", () => ({
  examRepository: {
    clearRemediation: jest.fn(),
    getAllResults: jest.fn(() => []),
    getActiveSessionSummaries: jest.fn(() => []),
  },
  lessonRepository: {
    getAllWithProgress: jest.fn(() => []),
  },
  speakingProgressRepository: {
    recordOutcome: jest.fn(),
    markDeferred: jest.fn(),
  },
}));

jest.mock("../../../src/features/lesson/model/lessonRoundLoader", () => ({
  loadLessonRoundForMode: (...args: unknown[]) => mockLoadRound(...args),
  readLiveCompletionSnapshot: jest.fn(() => null),
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    stop: jest.fn(),
    playPronunciation: jest.fn(),
  },
}));

jest.mock("../../../src/features/feedback/model/breadcrumbTracker", () => ({
  clearActiveStudyContext: jest.fn(),
  setActiveStudyContext: jest.fn(),
}));

describe("useLessonController writing session lifecycle", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLoadRound.mockReturnValue({
      roundData: null,
      steps: [],
      isCompleted: false,
      completionResolution: null,
    });
    useAppStore.setState({ reviewSilentMode: false, scriptSpeakingMode: "all" });
  });

  test.each([
    ["intro", { word: { id: "w", audioUrl: "u", audioAltUrl: "alt" } }, "w"],
    ["audio_only", { word: { id: "w", audioUrl: "u", audioAltUrl: "alt" } }, "w"],
    ["dialogue_listen", { sentence: { id: "s", audioUrl: "u", audioAltUrl: "alt" } }, "s"],
  ])("%s passes the fallback recording on autoplay and replay", async (type, content, itemId) => {
    mockLoadRound.mockReturnValue({
      roundData: { batchWords: [] },
      steps: [{ stepKey: "step", type, options: [], ...content }],
      isCompleted: false,
      completionResolution: null,
    });
    const { result } = await renderHook(() => useLessonController("lesson_1", "normal", undefined));
    expect(suraytAudio.playPronunciation).toHaveBeenLastCalledWith(itemId, "u", 1, "alt", {
      haptic: false,
    });

    await act(async () => result.current.handlePlayAudio(0.75));
    expect(suraytAudio.playPronunciation).toHaveBeenLastCalledWith(
      itemId,
      "u",
      0.75,
      "alt",
      undefined
    );
  });

  test("a new step and the result both stop the previous clip", async () => {
    const word = (id: string) => ({ id, audioUrl: "u", audioAltUrl: "alt" });
    mockLoadRound.mockReturnValue({
      roundData: { batchWords: [], lesson: { titleNl: "Les" } },
      steps: ["w1", "w2"].map((id) => ({
        stepKey: id,
        type: "audio_only",
        options: [],
        word: word(id),
      })),
      isCompleted: false,
      completionResolution: null,
    });
    const { result } = await renderHook(() => useLessonController("lesson_1", "normal", undefined));
    const stop = jest.mocked(suraytAudio.stop).mockClear();
    const play = jest.mocked(suraytAudio.playPronunciation).mockClear();

    await act(async () => result.current.handleContinue());
    expect(stop).toHaveBeenCalledTimes(1);
    expect(play.mock.calls).toEqual([["w2", "u", 1, "alt", { haptic: false }]]);
    expect(stop.mock.invocationCallOrder[0]).toBeLessThan(play.mock.invocationCallOrder[0]);

    await act(async () => result.current.handleContinue());
    expect(result.current.isCompleted).toBe(true);
    expect(stop).toHaveBeenCalledTimes(2);
    expect(play).toHaveBeenCalledTimes(1);
  });

  test("collects each word missed on its first try once, and starts empty every round", async () => {
    mockRecordExerciseAttempt.mockResolvedValue({ xpEarned: 0 });
    const step = (stepKey: string, id: string, extra = {}) => ({
      stepKey,
      type: "nl_to_surayt",
      skillPillar: "vocabulary",
      options: [],
      word: { id, audioUrl: "u" },
      ...extra,
    });
    mockLoadRound.mockReturnValue({
      roundData: { batchWords: [], distractorPool: [], lesson: { titleNl: "Les" } },
      steps: [
        step("a", "w1"),
        step("b", "w1"),
        step("c", "w2"),
        step("d", "w3", { isRetry: true }),
      ],
      isCompleted: false,
      completionResolution: null,
    });
    const { result } = await renderHook(() => useLessonController("lesson_1", "normal", undefined));
    expect(result.current.missedWords.wordIds).toEqual([]);
    for (const isCorrect of [false, false, true, false]) {
      await act(async () => result.current.handleTileSubmit(isCorrect));
      await act(async () => result.current.handleContinue());
    }
    expect(result.current.missedWords.wordIds).toEqual(["w1"]);
    expect(result.current.missedWords.missedAtMs).toBeGreaterThan(0);

    await act(async () => result.current.loadRound());
    expect(result.current.missedWords.wordIds).toEqual([]);
  });

  test("keeps writing muted across next-round loads within the same lesson session", async () => {
    const { result } = await renderHook(() => useLessonController("lesson_1", "normal", undefined));
    expect(mockLoadRound).toHaveBeenLastCalledWith("lesson_1", "normal", undefined, false);

    await act(async () => {
      result.current.handleSkipWritingSession();
    });
    expect(result.current.writingMutedForSession).toBe(true);

    await act(async () => {
      await result.current.loadRound();
    });
    expect(mockLoadRound).toHaveBeenLastCalledWith("lesson_1", "normal", undefined, true);
    expect(result.current.writingMutedForSession).toBe(true);
  });

  test("uses an explicit false override when the route changes and resets the mute", async () => {
    const { result, rerender } = await renderHook(
      ({ lessonId }: { lessonId: string }) => useLessonController(lessonId, "normal", undefined),
      { initialProps: { lessonId: "lesson_1" } }
    );
    await act(async () => {
      result.current.handleSkipWritingSession();
    });
    expect(result.current.writingMutedForSession).toBe(true);

    await rerender({ lessonId: "lesson_2" });

    expect(mockLoadRound).toHaveBeenLastCalledWith("lesson_2", "normal", undefined, false);
    expect(result.current.writingMutedForSession).toBe(false);
  });

  test("keeps writing muted on a refresh-round reload", async () => {
    const { result } = await renderHook(() =>
      useLessonController("lesson_1", "refresh", undefined)
    );
    await act(async () => {
      result.current.handleSkipWritingSession();
    });

    await act(async () => {
      await result.current.loadRound();
    });

    expect(mockLoadRound).toHaveBeenLastCalledWith("lesson_1", "refresh", undefined, true);
    expect(result.current.writingMutedForSession).toBe(true);
  });

  test("unmuting writing allows the next round to include writing again", async () => {
    const { result } = await renderHook(() => useLessonController("lesson_1", "normal", undefined));
    await act(async () => {
      result.current.handleSkipWritingSession();
    });
    await act(async () => {
      result.current.handleUnmuteWritingSession();
    });
    expect(result.current.writingMutedForSession).toBe(false);

    await act(async () => {
      await result.current.loadRound();
    });
    expect(mockLoadRound).toHaveBeenLastCalledWith("lesson_1", "normal", undefined, false);
  });

  test("does not clear session speaking mute when the silent preference write fails", async () => {
    useAppStore.setState({ reviewSilentMode: true });
    mockUpdateUserPreferences.mockReturnValue(false);
    const { result } = await renderHook(() => useLessonController("lesson_1", "normal", undefined));

    await act(async () => {
      result.current.handleMuteSpeakingSession();
    });
    expect(result.current.sessionSpeakingMuted).toBe(true);

    await act(async () => {
      result.current.handleUnmuteSpeakingSession();
    });
    expect(mockUpdateUserPreferences).toHaveBeenCalledWith({ reviewSilentMode: false });
    expect(result.current.sessionSpeakingMuted).toBe(true);
  });

  test("fails open to summary when recordLessonCompletion throws SQLITE_BUSY", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    mockRecordLessonCompletion.mockRejectedValueOnce(new Error("SQLITE_BUSY"));
    const { result } = await renderHook(() => useLessonController("lesson_1", "normal", undefined));

    await act(async () => {
      await result.current.handleContinue({ skipHaptic: true });
    });

    expect(mockRecordLessonCompletion).toHaveBeenCalledWith(15);
    expect(result.current.isCompleted).toBe(true);
    expect(result.current.completionResolution).not.toBeNull();
    expect(jest.mocked(endSession).mock.calls).toEqual([[true]]);
    warnSpy.mockRestore();
  });

  const oneStepRound = () =>
    mockLoadRound.mockReturnValue({
      roundData: { batchWords: [], lesson: { titleNl: "Les" } },
      steps: [{ stepKey: "one", type: "audio_only", options: [], word: { id: "w" } }],
      isCompleted: false,
      completionResolution: null,
    });

  test("a failed save is logged, gives no XP and leaves the lesson finishable", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    mockRecordExerciseAttempt.mockRejectedValueOnce(new Error("SQLITE_BUSY"));
    oneStepRound();
    const { result } = await renderHook(() => useLessonController("lesson_1", "normal", undefined));

    await act(async () => result.current.handleTileSubmit(true));
    expect(warnSpy).toHaveBeenCalledWith("Failed to persist quiz answer:", expect.any(Error));
    expect(result.current.lastEarnedXp).toBe(0);
    await act(async () => result.current.handleContinue());
    expect(result.current.isCompleted).toBe(true);
    warnSpy.mockRestore();
  });

  test("an unreadable end state still shows the summary and books the bonus once", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.mocked(readLiveCompletionSnapshot).mockImplementationOnce(() => {
      throw new Error("SQLITE_BUSY");
    });
    oneStepRound();
    const { result } = await renderHook(() => useLessonController("lesson_1", "normal", undefined));

    await act(async () => result.current.handleContinue());
    expect(result.current.isCompleted).toBe(true);
    expect(result.current.completionResolution).not.toBeNull();
    expect(mockRecordLessonCompletion).toHaveBeenCalledTimes(1);
    warnSpy.mockRestore();
  });

  test.each([
    [[true, true], 15, true],
    [[true, false, true], 8, true],
    [[true, false, false, true], 8, true],
    [[false, false, true, true], 0, false],
  ])("two questions answered %j give %i XP, earned: %s", async (answers, bonusXp, earned) => {
    mockRecordExerciseAttempt.mockResolvedValue({ xpEarned: 0 });
    const word = { id: "w", audioUrl: null, audioAltUrl: null };
    mockLoadRound.mockReturnValue({
      roundData: { batchWords: [], lesson: { titleNl: "Les" } },
      steps: ["one", "two"].map((stepKey) => ({ stepKey, type: "audio_only", options: [], word })),
      isCompleted: false,
      completionResolution: null,
    });
    const { result } = await renderHook(() => useLessonController("lesson_1", "normal", undefined));
    for (const isCorrect of answers) {
      await act(async () => result.current.handleTileSubmit(isCorrect));
      await act(async () => result.current.handleContinue());
    }
    expect(result.current.isCompleted).toBe(true);
    expect(mockRecordLessonCompletion.mock.calls).toEqual([[bonusXp]]);
    expect(result.current.sessionXp).toBe(bonusXp);
    expect(jest.mocked(endSession).mock.calls).toEqual([[earned]]);
  });

  test.each([
    ["autoplay only", false, 0, false],
    ["replay after autoplay", false, 1, true],
    ["first play in silent mode", true, 1, false],
  ])("%s decides whether the answer had help", async (_label, silent, plays, wasAssisted) => {
    useAppStore.setState({ reviewSilentMode: silent });
    mockRecordExerciseAttempt.mockResolvedValue({ xpEarned: 5 });
    const word = { id: "w", audioUrl: "u", audioAltUrl: null };
    mockLoadRound.mockReturnValue({
      roundData: { batchWords: [] },
      steps: ["one", "two"].map((stepKey) => ({ stepKey, type: "audio_only", options: [], word })),
      isCompleted: false,
      completionResolution: null,
    });
    const { result } = await renderHook(() => useLessonController("lesson_1", "normal", undefined));
    const answer = () => act(async () => result.current.handleTileSubmit(true));

    await act(async () => {
      for (let i = 0; i < plays; i += 1) result.current.markManualPlay();
    });
    await answer();
    expect(mockRecordExerciseAttempt).toHaveBeenLastCalledWith(
      expect.objectContaining({ wasAssisted })
    );

    // The clip that plays after a correct answer must not count for the next step.
    await act(async () => result.current.handleContinue());
    await answer();
    expect(mockRecordExerciseAttempt).toHaveBeenLastCalledWith(
      expect.objectContaining({ wasAssisted: false })
    );
  });

  describe("marking a skipped chapter as started", () => {
    const word = { id: "w", audioUrl: null, audioAltUrl: null };
    const loadSteps = (types: string[]) =>
      mockLoadRound.mockReturnValue({
        roundData: { batchWords: [] },
        steps: types.map((type, idx) => ({ stepKey: `s${idx}`, type, options: [], word })),
        isCompleted: false,
        completionResolution: null,
      });

    test("checks once per round, before the first answer is stored", async () => {
      mockRecordExerciseAttempt.mockResolvedValue({ xpEarned: 5 });
      loadSteps(["intro", "nl_to_surayt_type", "nl_to_surayt_type"]);
      const { result } = await renderHook(() =>
        useLessonController("lesson_1", "normal", undefined)
      );

      await act(async () => result.current.handleContinue());
      expect(mockMarkChapterResumed).not.toHaveBeenCalled();

      await act(async () => result.current.handleTileSubmit(true));
      await act(async () => result.current.handleContinue());
      await act(async () => result.current.handleTileSubmit(true));

      expect(mockRecordExerciseAttempt).toHaveBeenCalledTimes(2);
      expect(mockMarkChapterResumed.mock.calls).toEqual([["lesson_1"]]);
      expect(mockMarkChapterResumed.mock.invocationCallOrder[0]).toBeLessThan(
        mockRecordExerciseAttempt.mock.invocationCallOrder[0]
      );

      await act(async () => result.current.loadRound());
      await act(async () => result.current.handleTileSubmit(true));
      expect(mockMarkChapterResumed).toHaveBeenCalledTimes(2);
    });

    test.each([
      ["normal", "confident", 1],
      ["normal", "deferred", 0],
      ["speaking", "confident", 0],
    ] as const)("%s mode with a %s speaking step checks %i times", async (mode, outcome, calls) => {
      loadSteps(["speak_shadow", "intro"]);
      const { result } = await renderHook(() => useLessonController("lesson_1", mode, undefined));
      await act(async () => result.current.handleSpeakingComplete(outcome));
      expect(mockMarkChapterResumed).toHaveBeenCalledTimes(calls);
    });
  });
});

describe("useLessonController step cues", () => {
  const word = { id: "w", audioUrl: null, audioAltUrl: null };
  const cues = () => jest.mocked(playCue).mock.calls.map(([cue]) => cue);

  beforeEach(() => {
    jest.clearAllMocks();
    mockRecordExerciseAttempt.mockResolvedValue({ xpEarned: 0 });
  });

  async function openLesson(types: string[], mode = "normal") {
    mockLoadRound.mockReturnValue({
      roundData: { batchWords: [], lesson: { titleNl: "Les" } },
      steps: types.map((type, idx) => ({ stepKey: `${type}_${idx}`, type, options: [], word })),
      isCompleted: false,
      completionResolution: null,
    });
    const { result } = await renderHook(() => useLessonController("lesson_1", mode, undefined));
    return result;
  }

  test("each finished step sounds once, and the last tap only gives the session end", async () => {
    const lesson = await openLesson([
      "intro",
      "intro",
      "audio_only",
      "speak_shadow",
      "speak_shadow",
    ]);
    await act(async () => lesson.current.handleContinue());
    await act(async () => lesson.current.handleContinue());
    await act(async () => lesson.current.handleTileSubmit(true));
    await act(async () => lesson.current.handleContinue());
    await act(async () => lesson.current.handleSpeakingComplete("confident"));
    expect(cues()).toEqual(["completion-1", "completion-2", "correct-1", "completion-3"]);

    await act(async () => lesson.current.handleSpeakingComplete("confident"));
    expect(cues()).toHaveLength(4);
    expect(lesson.current.isCompleted).toBe(true);
    expect(endSession).toHaveBeenCalledTimes(1);

    await act(async () => lesson.current.loadRound());
    await act(async () => lesson.current.handleContinue());
    expect(cues().at(-1)).toBe("completion-1");
  });

  test("the silent check and failed drawings share the run of the answers", async () => {
    const lesson = await openLesson(["audio_only", "speak_shadow", "word_write", "audio_only"]);
    await act(async () => lesson.current.handleTileSubmit(true));
    await act(async () => lesson.current.handleContinue());
    for (let i = 0; i < 2; i += 1) {
      await act(async () => lesson.current.handleCheckAnswered(true));
    }
    expect(cues()).toEqual(["correct-1", "correct-1", "correct-2"]);

    await act(async () => lesson.current.handleSpeakingComplete("deferred"));
    await act(async () => lesson.current.handleCheckAnswered(false, { haptic: false }));
    await act(async () => lesson.current.handleWritingComplete({ passed: true }));
    expect(cues().slice(3)).toEqual(["wrong", "correct-1"]);
    expect(mockRecordExerciseAttempt).toHaveBeenCalledTimes(2);
  });

  test("the first tap on a reloaded round with the same steps moves on", async () => {
    const lesson = await openLesson(["intro", "intro"]);
    for (let i = 0; i < 2; i += 1) await act(async () => lesson.current.handleContinue());
    await act(async () => lesson.current.loadRound());
    await act(async () => lesson.current.handleContinue());
    expect(lesson.current.currentIdx).toBe(1);
  });

  test("a last intro card gives only the session end", async () => {
    const lesson = await openLesson(["intro"]);
    await act(async () => lesson.current.handleContinue());
    expect(cues()).toEqual([]);
    expect(endSession).toHaveBeenCalledTimes(1);
  });

  test("a double tap on an intro card or a speaking step sounds once", async () => {
    const lesson = await openLesson(["intro", "speak_shadow", "audio_only"]);
    await act(async () => {
      void lesson.current.handleContinue();
      void lesson.current.handleContinue();
    });
    expect(cues()).toEqual(["completion-1"]);
    await act(async () => {
      void lesson.current.handleSpeakingComplete("confident");
      void lesson.current.handleSpeakingComplete("confident");
    });
    expect(cues()).toEqual(["completion-1", "completion-2"]);
  });

  test.each([
    ["confident", ["completion-1"]],
    ["needs_practice", ["completion-1"]],
    ["deferred", []],
  ] as const)("speaking that ends as %s gives %j", async (outcome, expected) => {
    const lesson = await openLesson(["speak_shadow", "audio_only"]);
    await act(async () => lesson.current.handleSpeakingComplete(outcome));
    expect(cues()).toEqual(expected);
    expect(lesson.current.currentIdx).toBe(1);
  });

  test.each([
    ["everything is saved for later", ["deferred", "deferred"], false, "Bewaard voor later"],
    ["only the last card is spoken", ["deferred", "confident"], true, "Uitspraak bijgewerkt!"],
    ["the last card needs practice", ["deferred", "needs_practice"], true, "Uitspraak bijgewerkt!"],
    ["only the first card is spoken", ["confident", "deferred"], true, "Uitspraak bijgewerkt!"],
  ] as const)("a catch-up round where %s", async (_name, outcomes, isEarned, title) => {
    const lesson = await openLesson(["speak_shadow", "speak_shadow"], "speaking");
    for (const outcome of outcomes) {
      await act(async () => lesson.current.handleSpeakingComplete(outcome));
    }
    expect(jest.mocked(endSession).mock.calls).toEqual([[isEarned]]);
    expect(lesson.current.isEarned).toBe(isEarned);
    expect(lesson.current.completionResolution?.titleNl).toBe(title);
  });

  test("the cue does not wait until the speaking practice is saved", async () => {
    let save!: (xp: number) => void;
    jest.mocked(recordSpeakingPractice).mockReturnValueOnce(
      new Promise((resolve) => {
        save = resolve;
      }) as never
    );
    const lesson = await openLesson(["speak_shadow", "audio_only"]);
    let done!: Promise<void>;
    await act(async () => {
      done = lesson.current.handleSpeakingComplete("confident");
    });
    expect(cues()).toEqual(["completion-1"]);
    expect(lesson.current.currentIdx).toBe(0);
    await act(async () => {
      save(0);
      await done;
    });
    expect(cues()).toHaveLength(1);
    expect(lesson.current.currentIdx).toBe(1);
  });
});
