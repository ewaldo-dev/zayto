import { renderHook, waitFor } from "@testing-library/react-native";

const mockGetResult = jest.fn();
const mockGetActiveSession = jest.fn();
const mockGetLatestLessonIdForPhase = jest.fn(() => "lesson_5");

jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(),
  selectionAsync: jest.fn(),
  NotificationFeedbackType: { Success: "success", Error: "error" },
}));

jest.mock("../../../src/core/db/repositories", () => ({
  examRepository: {
    getResult: (...args: unknown[]) => mockGetResult(...args),
    getActiveSession: (...args: unknown[]) => mockGetActiveSession(...args),
    saveActiveSession: jest.fn(),
    clearActiveSession: jest.fn(),
    recordResult: jest.fn(),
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
  },
}));

jest.mock("../../../src/engine/tracker", () => ({
  recordDialogueAttempt: jest.fn(),
  recordExerciseAttempt: jest.fn(),
  recordLessonCompletion: jest.fn(),
}));

import { useExamController } from "../../../src/features/exam/hooks/useExamController";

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
    }
  );
});
