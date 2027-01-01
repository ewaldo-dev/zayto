import { Alert } from "react-native";
import { act, renderHook } from "@testing-library/react-native";
import { useScriptExamController } from "../../../src/features/alphabet/hooks/useScriptExamController";
import { SCRIPT_LESSONS } from "../../../src/features/alphabet/engine/scriptCurriculum";
import {
  SCRIPT_PHASE_EXAM_KEY,
  ScriptExamQuestion,
} from "../../../src/features/alphabet/engine/scriptExamEngine";
import { useAppStore } from "../../../src/store/useAppStore";

const mockGetResult = jest.fn();
const mockGetActiveSession = jest.fn();
const mockSaveActiveSession = jest.fn();
const mockClearActiveSession = jest.fn();
const mockRecordOutcome = jest.fn();
const mockGetScriptLessonProgress = jest.fn();
const mockRecordAlphabetQuizScore = jest.fn();
const mockSetScriptPhaseSkipped = jest.fn();
const mockRecordScriptLessonCompletion = jest.fn();
const mockGeneratePhase = jest.fn();
const mockGeneratePlacement = jest.fn();
const mockEvaluateScript = jest.fn();
const mockBuildReplacement = jest.fn();
const mockPlayPronunciation = jest.fn();
const mockAudioStop = jest.fn();
const mockRecordBatch = jest.fn().mockResolvedValue(undefined);
const mockRecordCompletion = jest.fn().mockResolvedValue(undefined);

jest.mock("../../../src/core/db/repositories", () => ({
  alphabetRepository: {
    getAllLetters: jest.fn(() => []),
    getAllVowels: jest.fn(() => []),
  },
  examRepository: {
    getResult: (...args: unknown[]) => mockGetResult(...args),
    getActiveSession: (...args: unknown[]) => mockGetActiveSession(...args),
    saveActiveSession: (...args: unknown[]) => mockSaveActiveSession(...args),
    clearActiveSession: (...args: unknown[]) => mockClearActiveSession(...args),
    recordOutcome: (...args: unknown[]) => mockRecordOutcome(...args),
  },
  studyContentRepository: {
    getScriptLessonProgress: (...args: unknown[]) => mockGetScriptLessonProgress(...args),
    isScriptPhaseSkipped: () => false,
    recordAlphabetQuizScore: (...args: unknown[]) => mockRecordAlphabetQuizScore(...args),
    setScriptPhaseSkipped: (...args: unknown[]) => mockSetScriptPhaseSkipped(...args),
    recordScriptLessonCompletion: (...args: unknown[]) => mockRecordScriptLessonCompletion(...args),
  },
}));

jest.mock("../../../src/features/alphabet/engine/scriptExamEngine", () => {
  const actual = jest.requireActual("../../../src/features/alphabet/engine/scriptExamEngine");
  return {
    ...actual,
    generateScriptPhaseExam: (...args: unknown[]) => mockGeneratePhase(...args),
    generateScriptPlacementExam: (...args: unknown[]) => mockGeneratePlacement(...args),
    evaluateScriptExam: (...args: unknown[]) => mockEvaluateScript(...args),
    buildScriptReplacementQuestion: (...args: unknown[]) => mockBuildReplacement(...args),
  };
});

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    playPronunciation: (...args: unknown[]) => mockPlayPronunciation(...args),
    stop: (...args: unknown[]) => mockAudioStop(...args),
  },
}));

jest.mock("../../../src/engine/tracker", () => ({
  recordExerciseAttemptsBatch: (...args: unknown[]) => mockRecordBatch(...args),
  recordLessonCompletion: (...args: unknown[]) => mockRecordCompletion(...args),
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

const sampleQuestions: ScriptExamQuestion[] = [
  {
    id: "sq1",
    type: "audio_to_serto",
    promptTitleNl: "Luister en kies",
    audioUrl: "https://example.com/a.mp3",
    options: [
      { id: "o1", label: "ܐ", isSerto: true },
      { id: "o2", label: "ܒ", isSerto: true },
    ],
    correctOptionId: "o1",
    explanationNl: "",
    pillar: "base_letters",
    itemId: "letter_1",
    itemType: "letter",
    skillPillar: "listening",
  },
];

function allScriptLessonsCompleted() {
  const map: Record<string, { status: string }> = {};
  for (const lesson of SCRIPT_LESSONS) {
    map[lesson.id] = { status: "completed" };
  }
  return map;
}

describe("useScriptExamController", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({ reviewSilentMode: false });
    mockGetResult.mockReturnValue(null);
    mockGetActiveSession.mockReturnValue(null);
    mockGetScriptLessonProgress.mockReturnValue(allScriptLessonsCompleted());
    mockGeneratePhase.mockReturnValue({
      examKey: SCRIPT_PHASE_EXAM_KEY,
      mode: "phase",
      titleNl: "Fasetoets 1: Het schrift",
      timeLimitSec: 300,
      questions: sampleQuestions,
    });
    mockGeneratePlacement.mockReturnValue({
      examKey: "placement_script",
      mode: "placement",
      titleNl: "Fasetoets 1: Het schrift",
      timeLimitSec: 360,
      questions: sampleQuestions,
    });
    mockEvaluateScript.mockReturnValue({
      totalCorrect: 1,
      totalQuestions: 1,
      totalPct: 100,
      passed: true,
      pillarScores: [],
      missedItemIds: [],
      creditedLessonIds: [],
    });
    mockBuildReplacement.mockImplementation((q: ScriptExamQuestion) => ({
      ...q,
      id: `${q.id}_rep`,
    }));
  });

  it.each(["phase", "placement"] as const)("names the %s version Fasetoets 1", async (mode) => {
    const { result } = await renderHook(() => useScriptExamController(mode));
    expect(result.current.examTitle).toBe("Fasetoets 1: Het schrift");
  });

  it("knows when a failed early exam leaves no lesson open", async () => {
    const lessonIds = SCRIPT_LESSONS.map((lesson) => lesson.id);
    mockGetScriptLessonProgress.mockReturnValue({ [lessonIds[0]]: { status: "completed" } });
    const fail = async (creditedLessonIds: string[]) => {
      mockEvaluateScript.mockReturnValue({
        totalCorrect: 0,
        totalQuestions: 1,
        totalPct: 70,
        passed: false,
        pillarScores: [],
        missedItemIds: [],
        creditedLessonIds,
      });
      const { result } = await renderHook(() => useScriptExamController("placement"));
      await act(async () => {
        result.current.submitAnswer("o2");
      });
      return result.current;
    };
    expect(await fail(lessonIds.slice(1))).toMatchObject({
      areAllLessonsDone: true,
      completedLessonIds: lessonIds,
    });
    expect(await fail(lessonIds.slice(2))).toMatchObject({
      areAllLessonsDone: false,
      completedLessonIds: [lessonIds[0], ...lessonIds.slice(2)],
    });
  });

  it("shows remediation gate in phase mode when needsRemediation is true and no active session", async () => {
    mockGetResult.mockReturnValue({ needsRemediation: true, passed: false });
    const { result } = await renderHook(() => useScriptExamController("phase"));

    expect(result.current.needsRemediationGate).toBe(true);
    expect(result.current.isRunning).toBe(false);
  });

  it("clears corrupt phase session row and falls back to fresh persisted phase session", async () => {
    mockGetActiveSession.mockReturnValue({
      examKey: SCRIPT_PHASE_EXAM_KEY,
      examType: "script_phase",
      questionsJson: "[]",
      answersJson: "[]",
      currentIndex: 0,
      leaveWarnings: 0,
      startedAt: Date.now(),
      timeLimitSec: 300,
      status: "in_progress",
    });

    const { result } = await renderHook(() => useScriptExamController("phase"));

    expect(mockClearActiveSession).toHaveBeenCalledWith(SCRIPT_PHASE_EXAM_KEY);
    expect(mockSaveActiveSession).toHaveBeenCalledTimes(1);
    expect(result.current.isRunning).toBe(true);
    expect(mockPlayPronunciation).toHaveBeenCalledTimes(1);
  });

  it("never persists active sessions in placement mode and unlocks Part 2 on pass", async () => {
    const { result } = await renderHook(() => useScriptExamController("placement"));

    expect(result.current.isRunning).toBe(true);
    expect(mockSaveActiveSession).not.toHaveBeenCalled();

    await act(async () => {
      result.current.submitAnswer("o1");
    });

    expect(result.current.evaluation?.passed).toBe(true);
    expect(mockRecordAlphabetQuizScore).toHaveBeenCalledWith(100);
    expect(mockSetScriptPhaseSkipped).toHaveBeenCalledWith(true);
    expect(mockRecordOutcome).toHaveBeenCalledWith(
      expect.objectContaining({ examKey: SCRIPT_PHASE_EXAM_KEY, passed: true, level: "normal" })
    );
    expect(mockRecordBatch).toHaveBeenCalledTimes(1);
    expect(mockRecordCompletion).toHaveBeenCalledWith(40);
  });

  it.each([
    ["phase", 0, false],
    ["phase", 1, true],
    ["placement", 1, false],
  ] as const)("a failed %s version after %i attempts: change offered %s", async (...args) => {
    const [mode, before, expected] = args;
    let attempts: number = before;
    useAppStore.setState({ examLevel: "strict" });
    mockGetResult.mockImplementation(() =>
      attempts > 0 ? { passed: false, needsRemediation: false, attempts } : null
    );
    mockRecordOutcome.mockImplementationOnce(() => {
      attempts += 1;
    });
    mockEvaluateScript.mockReturnValue({
      totalCorrect: 0,
      totalQuestions: 1,
      totalPct: 0,
      passed: false,
      pillarScores: [],
      missedItemIds: ["letter_1"],
      creditedLessonIds: [],
    });
    const { result } = await renderHook(() => useScriptExamController(mode));
    await act(async () => {
      result.current.submitAnswer("o2");
    });
    expect(mockEvaluateScript.mock.calls.at(-1)?.[2]).toBe("strict");
    expect(result.current.examLevel).toBe("strict");
    expect(result.current.canChangeExamLevel).toBe(expected);
    mockRecordOutcome.mockReset();
    useAppStore.setState({ examLevel: "normal" });
  });

  it("scores a syllable question but books it on no vowel card", async () => {
    const syllable: ScriptExamQuestion = {
      id: "se_syl_1_syl_shem",
      type: "vowel_to_sound",
      promptTitleNl: "Hoe lees je deze lettergreep?",
      promptSerto: "ܫܶܡ",
      options: [
        { id: "syl_shem", label: "šem", isSerto: false },
        { id: "syl_bab", label: "bab", isSerto: false },
      ],
      correctOptionId: "syl_shem",
      explanationNl: "",
      pillar: "vowels",
      itemId: "vowel_1",
      itemType: "vowel",
      skillPillar: "serto_reading",
    };
    mockGeneratePlacement.mockReturnValue({
      examKey: "placement_script",
      mode: "placement",
      titleNl: "Fasetoets 1: Het schrift",
      timeLimitSec: 360,
      questions: [syllable, sampleQuestions[0]],
    });
    const { result } = await renderHook(() => useScriptExamController("placement"));
    await act(async () => {
      result.current.submitAnswer("syl_bab");
    });
    await act(async () => {
      result.current.submitAnswer("o1");
    });

    const [questions, answers] = mockEvaluateScript.mock.calls.at(-1)!;
    expect(questions).toHaveLength(2);
    expect(answers.map((answer: { itemId: string }) => answer.itemId)).toEqual([
      "vowel_1",
      "letter_1",
    ]);
    const [attempts] = mockRecordBatch.mock.calls[0];
    expect(attempts.map((attempt: { itemId: string }) => attempt.itemId)).toEqual(["letter_1"]);
  });

  it("credits partial placement lessons on fail without setting remediation and suppresses autoplay in silent mode", async () => {
    useAppStore.setState({ reviewSilentMode: true, saveOfferArmed: true });
    mockEvaluateScript.mockReturnValue({
      totalCorrect: 0,
      totalQuestions: 1,
      totalPct: 40,
      passed: false,
      pillarScores: [{ pillar: "base_letters", correct: 5, total: 6, pct: 83, passed: true }],
      missedItemIds: ["letter_1"],
      creditedLessonIds: ["script_01_letters_a", "script_02_letters_b"],
    });

    const { result } = await renderHook(() => useScriptExamController("placement"));
    expect(mockPlayPronunciation).not.toHaveBeenCalled();

    await act(async () => {
      result.current.submitAnswer("o2");
    });

    expect(result.current.evaluation?.passed).toBe(false);
    expect(useAppStore.getState().saveOfferArmed).toBe(false);
    expect(mockSetScriptPhaseSkipped).not.toHaveBeenCalled();
    expect(mockRecordOutcome).not.toHaveBeenCalled();
    expect(mockRecordScriptLessonCompletion.mock.calls).toEqual([
      ["script_01_letters_a", 83, true],
      ["script_02_letters_b", 83, true],
    ]);
  });

  it("clears creditedLessonIds on abort, timeout, and 2 background strikes during placement exam", async () => {
    jest.useFakeTimers();
    try {
      mockEvaluateScript.mockReturnValue({
        totalCorrect: 1,
        totalQuestions: 2,
        totalPct: 50,
        passed: false,
        pillarScores: [],
        missedItemIds: ["letter_2"],
        creditedLessonIds: ["script_01_letters_a", "script_02_letters_b"],
      });
      mockGeneratePlacement.mockReturnValue({
        examKey: "placement_script",
        mode: "placement",
        titleNl: "Fasetoets 1: Het schrift",
        timeLimitSec: 15,
        questions: [...sampleQuestions, { ...sampleQuestions[0], id: "sq2", itemId: "letter_2" }],
      });

      // 1. Abort
      const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
      const abortHook = await renderHook(() => useScriptExamController("placement"));
      await act(async () => {
        abortHook.result.current.confirmAbort();
      });
      const buttons = alertSpy.mock.calls[0][2] as { onPress?: () => void }[];
      await act(async () => {
        buttons[1]?.onPress?.();
      });
      expect(abortHook.result.current.evaluation?.creditedLessonIds).toEqual([]);
      expect(mockRecordScriptLessonCompletion).not.toHaveBeenCalled();

      // 2. Timeout
      const timeoutHook = await renderHook(() => useScriptExamController("placement"));
      await act(async () => {
        jest.advanceTimersByTime(16_000);
      });
      expect(timeoutHook.result.current.evaluation?.creditedLessonIds).toEqual([]);
      expect(mockRecordScriptLessonCompletion).not.toHaveBeenCalled();

      // 3. 2 background strikes
      const strikeHook = await renderHook(() => useScriptExamController("placement"));
      await act(async () => {
        strikeHook.result.current.handleBackgroundStrike();
        strikeHook.result.current.handleBackgroundStrike();
      });
      expect(strikeHook.result.current.evaluation?.creditedLessonIds).toEqual([]);
      expect(mockRecordScriptLessonCompletion).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });
});
