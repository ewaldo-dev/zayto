import { renderHook, waitFor } from "@testing-library/react-native";
import { useExamController } from "../../../src/features/exam/hooks/useExamController";

const mockGetResult = jest.fn();
const mockGetActiveSession = jest.fn();
const mockSaveActiveSession = jest.fn();
const mockRecordOutcome = jest.fn();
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
    getAllWithProgress: jest.fn(() => []),
  },
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    stop: jest.fn(),
    play: jest.fn(),
    playPronunciation: jest.fn(),
  },
}));

jest.mock("../../../src/engine/tracker", () => ({
  recordDialogueAttempt: jest.fn(),
  recordExerciseAttempt: jest.fn(),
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
        expect(result.current.loading).toBe(false);
      });
      expect(result.current.needsRemediationGate).toBe(true);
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
        expect(result.current.loading).toBe(false);
      });
      expect(result.current.examTitle).toBe(expectedTitle);
      expect(mockSaveActiveSession).not.toHaveBeenCalled();
    }
  );

  test("auto-finalizes an expired resumed session without saving a new active session", async () => {
    mockGetResult.mockReturnValue(null);
    mockGetActiveSession.mockReturnValue({
      ...makeActiveSession("chapter_lesson_1"),
      startedAt: Date.now() - 600_000,
      timeLimitSec: 420,
    });

    const { result } = await renderHook(() => useExamController("chapter_lesson_1"));

    expect(result.current.loading).toBe(false);
    expect(result.current.evaluation).not.toBeNull();
    expect(result.current.evaluation?.passed).toBe(false);
    expect(result.current.abortReason).toBe("De tijd voor deze toets is verlopen.");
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
});
