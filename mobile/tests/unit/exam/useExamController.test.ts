import { Alert } from "react-native";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { suraytAudio } from "../../../src/engine/audio";
import { useExamController } from "../../../src/features/exam/hooks/useExamController";
import { useAppStore } from "../../../src/store/useAppStore";
import { makeCourse16 } from "../engine/learningProgressFixtures";

const mockGetResult = jest.fn();
const mockGetActiveSession = jest.fn();
const mockSaveActiveSession = jest.fn();
const mockRecordOutcome = jest.fn();
const mockGetAllWithProgress = jest.fn((): unknown[] => []);
const mockGetLatestLessonIdForPhase = jest.fn(() => "lesson_5");

jest.mock("../../../src/core/db/repositories", () => ({
  examRepository: {
    getResult: (...args: unknown[]) => mockGetResult(...args),
    getActiveSession: (...args: unknown[]) => mockGetActiveSession(...args),
    saveActiveSession: (...args: unknown[]) => mockSaveActiveSession(...args),
    clearActiveSession: jest.fn(),
    recordOutcome: (...args: unknown[]) => mockRecordOutcome(...args),
    getAllResults: jest.fn(() => []),
    getActiveSessionSummaries: jest.fn(() => []),
  },
  lessonRepository: {
    getLatestLessonIdForPhase: () => mockGetLatestLessonIdForPhase(),
    getAllWithProgress: () => mockGetAllWithProgress(),
  },
  studyContentRepository: {
    getScriptLessonProgress: () => ({}),
    isScriptPhaseSkipped: () => false,
  },
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    stop: jest.fn(),
    play: jest.fn(),
    playPronunciation: jest.fn(),
  },
}));

jest.mock("../../../src/core/backup/progressBackupService", () => ({
  markProgressBackupDirty: jest.fn(),
  scheduleDeferredProgressBackupSync: jest.fn(),
}));

const mockMarkChapterResumed = jest.fn();

jest.mock("../../../src/engine/chapterResume", () => ({
  markChapterResumedIfSkipped: (...args: unknown[]) => mockMarkChapterResumed(...args),
}));

const mockRecordExerciseAttempt = jest.fn();
const mockRecordExerciseAttemptsBatch = jest.fn().mockResolvedValue(undefined);
const mockRecordDialogueAttempt = jest.fn().mockResolvedValue(undefined);

const mockRecordPhaseExamActivity = jest.fn().mockResolvedValue(undefined);

jest.mock("../../../src/engine/tracker", () => ({
  recordPhaseExamActivity: (...args: unknown[]) => mockRecordPhaseExamActivity(...args),
  recordDialogueAttempt: (...args: unknown[]) => mockRecordDialogueAttempt(...args),
  recordExerciseAttempt: (...args: unknown[]) => mockRecordExerciseAttempt(...args),
  recordExerciseAttemptsBatch: (...args: unknown[]) => mockRecordExerciseAttemptsBatch(...args),
  recordLessonCompletion: jest.fn(),
}));

function makeActiveSession(examKey: string) {
  return {
    examKey,
    examType: examKey.startsWith("phase_") ? "phase" : "chapter",
    questionsJson: JSON.stringify([
      { id: "q1", type: "audio_only", pillar: "listening", word: { id: "w1", audioUrl: null } },
    ]),
    answersJson: JSON.stringify([]),
    currentIndex: 0,
    leaveWarnings: 0,
    startedAt: Date.now(),
    timeLimitSec: 420,
    examLevel: "normal",
  };
}

describe("useExamController fallback phase exam titles", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test.each([
    { examKey: "phase_2", expectedTitle: "Fasetoets 3" },
    { examKey: "phase_6", expectedTitle: "Fasetoets 7" },
    { examKey: "chapter_lesson_1", expectedTitle: "Hoofdstuktoets" },
  ])(
    "formats remediation gate title for $examKey as '$expectedTitle'",
    async ({ examKey, expectedTitle }) => {
      mockGetResult.mockReturnValue({ needsRemediation: true });
      mockGetActiveSession.mockReturnValue(null);

      const { result } = await renderHook(() => useExamController(examKey));

      await waitFor(() => {
        expect(result.current.needsRemediationGate).toBe(true);
      });
      expect(result.current.examTitle).toBe(expectedTitle);
    }
  );

  test.each([
    { examKey: "phase_2", expectedTitle: "Fasetoets 3 (hervat)" },
    { examKey: "phase_6", expectedTitle: "Fasetoets 7 (hervat)" },
    { examKey: "chapter_lesson_1", expectedTitle: "Hoofdstuktoets (hervat)" },
  ])(
    "formats resumed session title for $examKey as '$expectedTitle'",
    async ({ examKey, expectedTitle }) => {
      mockGetResult.mockReturnValue(null);
      mockGetActiveSession.mockReturnValue(makeActiveSession(examKey));

      const { result } = await renderHook(() => useExamController(examKey));

      await waitFor(() => {
        expect(result.current.examTitle).toBe(expectedTitle);
      });
      expect(mockSaveActiveSession).not.toHaveBeenCalled();
    }
  );

  test("auto-finalizes an expired resumed session without saving a new active session", async () => {
    useAppStore.setState({ saveOfferArmed: true });
    mockGetResult.mockReturnValue(null);
    mockGetActiveSession.mockReturnValue({
      ...makeActiveSession("chapter_lesson_1"),
      startedAt: Date.now() - 600_000,
      timeLimitSec: 420,
    });

    const { result } = await renderHook(() => useExamController("chapter_lesson_1"));

    expect(result.current.evaluation).not.toBeNull();
    expect(result.current.evaluation?.passed).toBe(false);
    expect(result.current.abortReason).toBe("De tijd voor deze toets is verlopen.");
    expect(useAppStore.getState().saveOfferArmed).toBe(false);
    expect(mockSaveActiveSession).not.toHaveBeenCalled();
    expect(mockRecordOutcome).toHaveBeenCalledTimes(1);
  });

  test("re-initializes cleanly when examKey changes", async () => {
    mockGetResult.mockReturnValue({ needsRemediation: true });
    mockGetActiveSession.mockReturnValue(null);

    const { result, rerender } = await renderHook(
      ({ key }: { key: string }) => useExamController(key),
      { initialProps: { key: "phase_2" } }
    );
    expect(result.current.examTitle).toBe("Fasetoets 3");

    await rerender({ key: "chapter_lesson_1" });
    expect(result.current.examTitle).toBe("Hoofdstuktoets");
    expect(result.current.needsRemediationGate).toBe(true);
  });

  test("keeps isActive false and skips session persistence when exam is locked", async () => {
    mockGetResult.mockReturnValue(null);
    mockGetActiveSession.mockReturnValue(null);

    const { result } = await renderHook(() => useExamController("phase_1"));
    expect(result.current.isActive).toBe(false);
    expect(result.current.lockMessageNl).toBeTruthy();
    expect(mockSaveActiveSession).not.toHaveBeenCalled();
  });

  test("a direct route to a phase exam stays locked while Part 1 is not passed", async () => {
    mockGetResult.mockReturnValue(null);
    mockGetActiveSession.mockReturnValue(null);
    mockGetAllWithProgress.mockReturnValueOnce(makeCourse16());

    const { result } = await renderHook(() => useExamController("phase_1"));
    expect(result.current.isActive).toBe(false);
    expect(result.current.lockMessageNl).toContain("Fasetoets 1");
    expect(mockSaveActiveSession).not.toHaveBeenCalled();
  });

  test.each([
    [true, "blijft je eerdere resultaat staan"],
    [false, "moet je eerst je fouten oefenen"],
  ])("stopping an exam that was passed before (%s) names the real result", async (passed, text) => {
    mockGetResult.mockReturnValue(passed ? { passed: true, needsRemediation: false } : null);
    mockGetActiveSession.mockReturnValue(makeActiveSession("phase_1"));
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);

    const { result } = await renderHook(() => useExamController("phase_1"));
    expect(result.current.isRepeat).toBe(passed);
    result.current.confirmAbort();
    expect(alertSpy.mock.calls[0][1]).toContain(text);
    alertSpy.mockRestore();
  });

  test("a phase exam books one activity entry and never a word or sentence attempt", async () => {
    mockGetResult.mockReturnValue(null);
    mockGetActiveSession.mockReturnValue({
      ...makeActiveSession("phase_1"),
      questionsJson: JSON.stringify([
        { id: "q1", type: "audio_only", pillar: "listening", word: { id: "w1", audioUrl: null } },
        {
          id: "q2",
          type: "dialogue_listen",
          pillar: "listening",
          sentence: { id: "s1", audioUrl: null },
        },
        { id: "q3", type: "audio_only", pillar: "listening", word: { id: "w2", audioUrl: null } },
      ]),
    });

    const { result } = await renderHook(() => useExamController("phase_1"));
    for (const isCorrect of [true, true, false]) {
      await act(async () => result.current.submitAnswer(isCorrect));
    }

    expect(mockRecordPhaseExamActivity).toHaveBeenCalledTimes(1);
    expect(mockRecordPhaseExamActivity).toHaveBeenCalledWith(
      expect.objectContaining({ correctCount: 2, correctWordCount: 1 })
    );
    expect(mockRecordExerciseAttemptsBatch).not.toHaveBeenCalled();
    expect(mockRecordDialogueAttempt).not.toHaveBeenCalled();
    expect(mockRecordOutcome).toHaveBeenCalledTimes(1);
  });

  test("an attempt started on strict stays strict after a change of the setting", async () => {
    useAppStore.setState({ examLevel: "lenient" });
    mockGetResult.mockReturnValue(null);
    // 4 of 5 passes on lenient and normal, not on strict.
    mockGetActiveSession.mockReturnValue({
      ...makeActiveSession("chapter_lesson_1"),
      questionsJson: JSON.stringify(
        [1, 2, 3, 4, 5].map((n) => ({
          id: `q${n}`,
          type: "audio_only",
          pillar: "listening",
          word: { id: `w${n}`, audioUrl: null },
        }))
      ),
      examLevel: "strict",
    });
    const { result } = await renderHook(() => useExamController("chapter_lesson_1"));
    for (const isCorrect of [true, true, true, true, false]) {
      await act(async () => result.current.submitAnswer(isCorrect));
    }
    expect(result.current.examLevel).toBe("strict");
    expect(result.current.evaluation).toMatchObject({ totalPct: 80, passed: false });
    expect(mockRecordOutcome).toHaveBeenCalledWith(
      expect.objectContaining({ passed: false, level: "strict" })
    );
    useAppStore.setState({ examLevel: "normal" });
  });

  test.each([
    { before: 0, examLevel: "normal", passed: false, expected: false },
    { before: 1, examLevel: "normal", passed: false, expected: true },
    { before: 1, examLevel: "strict", passed: false, expected: true },
    { before: 1, examLevel: "lenient", passed: false, expected: false },
    { before: 4, examLevel: "normal", passed: true, expected: false },
  ])(
    "failing on $examLevel after $before attempts (passed before: $passed) offers a change: $expected",
    async ({ before, examLevel, passed, expected }) => {
      let attempts = before;
      mockGetResult.mockImplementation(() =>
        attempts > 0 ? { passed, needsRemediation: false, attempts } : null
      );
      mockRecordOutcome.mockImplementationOnce(() => {
        attempts += 1;
      });
      mockGetActiveSession.mockReturnValue({
        ...makeActiveSession("chapter_lesson_1"),
        examLevel,
      });
      const { result } = await renderHook(() => useExamController("chapter_lesson_1"));
      expect(result.current.canChangeExamLevel).toBe(false);
      await act(async () => result.current.submitAnswer(false));
      expect(result.current.canChangeExamLevel).toBe(expected);
    }
  );

  test("persists non-dialogue word attempts in a single batch call on exam completion", async () => {
    mockGetResult.mockReturnValue(null);
    mockGetActiveSession.mockReturnValue({
      examKey: "chapter_lesson_1",
      examType: "chapter",
      questionsJson: JSON.stringify([
        { id: "q1", type: "audio_only", pillar: "listening", word: { id: "w1", audioUrl: null } },
        {
          id: "q2",
          type: "serto_only_to_nl",
          pillar: "serto_reading",
          word: { id: "w2", audioUrl: null },
        },
      ]),
      answersJson: JSON.stringify([]),
      currentIndex: 0,
      leaveWarnings: 0,
      startedAt: Date.now(),
      timeLimitSec: 420,
      examLevel: "normal",
    });

    const { result } = await renderHook(() => useExamController("chapter_lesson_1"));
    await act(async () => {
      result.current.submitAnswer(true);
    });
    await act(async () => {
      result.current.submitAnswer(false);
    });

    expect(mockRecordExerciseAttempt).not.toHaveBeenCalled();
    expect(mockRecordExerciseAttemptsBatch).toHaveBeenCalledTimes(1);
    expect(mockRecordExerciseAttemptsBatch).toHaveBeenCalledWith([
      expect.objectContaining({ itemId: "w1", skillPillar: "listening", isCorrect: true }),
      expect.objectContaining({ itemId: "w2", skillPillar: "serto_reading", isCorrect: false }),
    ]);
  });

  test.each([
    {
      label: "word",
      question: {
        id: "q1",
        type: "audio_only",
        pillar: "listening",
        word: { id: "w1", audioUrl: null, audioAltUrl: "https://example.com/alt.mp3" },
      },
      itemId: "w1",
    },
    {
      label: "dialogue sentence",
      question: {
        id: "q1",
        type: "dialogue_listen",
        pillar: "listening",
        sentence: { id: "s1", audioUrl: null, audioAltUrl: "https://example.com/alt.mp3" },
      },
      itemId: "s1",
    },
  ])("plays alt-only $label audio automatically and on request", async ({ question, itemId }) => {
    mockGetResult.mockReturnValue(null);
    mockGetActiveSession.mockReturnValue({
      ...makeActiveSession("chapter_lesson_1"),
      questionsJson: JSON.stringify([question]),
    });
    const { result } = await renderHook(() => useExamController("chapter_lesson_1"));
    const expectedArgs = [itemId, null, 1.0, "https://example.com/alt.mp3"];
    expect(suraytAudio.playPronunciation).toHaveBeenCalledTimes(1);
    expect(suraytAudio.playPronunciation).toHaveBeenLastCalledWith(...expectedArgs, {
      haptic: false,
    });

    await act(async () => result.current.handlePlayExamAudio());
    expect(suraytAudio.playPronunciation).toHaveBeenCalledTimes(2);
    expect(suraytAudio.playPronunciation).toHaveBeenLastCalledWith(...expectedArgs, undefined);
  });

  test.each([
    ["chapter_lesson_1", true, [["lesson_1"]]],
    ["chapter_lesson_1", false, []],
    ["phase_1", true, []],
  ])("%s with an answer: %s marks %j as started", async (examKey, hasAnswer, expected) => {
    mockGetResult.mockReturnValue(null);
    mockGetActiveSession.mockReturnValue({
      ...makeActiveSession(examKey),
      startedAt: hasAnswer ? Date.now() : Date.now() - 600_000,
    });
    const { result } = await renderHook(() => useExamController(examKey));
    if (hasAnswer) await act(async () => result.current.submitAnswer(false));

    expect(mockRecordOutcome).toHaveBeenCalledTimes(1);
    expect(mockMarkChapterResumed.mock.calls).toEqual(expected);
    if (expected.length > 0) {
      expect(mockMarkChapterResumed.mock.invocationCallOrder[0]).toBeLessThan(
        mockRecordOutcome.mock.invocationCallOrder[0]
      );
    }
  });
});
