import { act, renderHook } from "@testing-library/react-native";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
} from "../../../src/core/utils/hapticsUtils";
import { suraytAudio } from "../../../src/engine/audio";
import { playCue } from "../../../src/engine/feedbackSounds";
import { endSession } from "../../../src/engine/sessionFeedback";
import type { SpeakingCompletionOutcome } from "../../../src/engine/speakingEngine";
import { recordExerciseAttempt, recordLessonCompletion } from "../../../src/engine/tracker";
import * as alphabetQuiz from "../../../src/features/alphabet/engine/alphabetQuiz";
import { SCRIPT_LESSONS } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { useAlphabetPracticeController } from "../../../src/features/alphabet/hooks/useAlphabetPracticeController";
import { useScriptLessonController } from "../../../src/features/alphabet/hooks/useScriptLessonController";
import { useAppStore } from "../../../src/store/useAppStore";

let mockDeck: unknown;

jest.mock("../../../src/engine/feedbackSounds", () => ({ playCue: jest.fn() }));
jest.mock("../../../src/engine/sessionFeedback", () => ({ endSession: jest.fn() }));
jest.mock("../../../src/engine/tracker", () => ({
  recordExerciseAttempt: jest.fn(async () => ({ xpEarned: 8 })),
  recordLessonCompletion: jest.fn(async () => undefined),
  recordSpeakingPractice: jest.fn(async () => undefined),
}));
jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: { playPronunciation: jest.fn(), stop: jest.fn() },
}));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
}));
jest.mock("../../../src/features/alphabet/engine/scriptLessonDeckBuilder", () => ({
  ...jest.requireActual<object>("../../../src/features/alphabet/engine/scriptLessonDeckBuilder"),
  buildScriptLessonDeck: () => mockDeck,
}));
jest.mock("../../../src/features/alphabet/engine/scriptPracticeDeckBuilder", () => ({
  ...jest.requireActual<object>("../../../src/features/alphabet/engine/scriptPracticeDeckBuilder"),
  buildScriptSpeakingCatchUpDeck: () => mockDeck,
}));
jest.mock("../../../src/core/db/repositories", () => ({
  alphabetRepository: { getAllLetters: () => [], getAllVowels: () => [] },
  wordRepository: { getByIds: () => [] },
  scriptSpeakingRepository: {
    getAllStates: () => ({}),
    getSpeakingSummary: () => ({ spokenCount: 1, totalCount: 38 }),
    recordSpeakingOutcome: jest.fn(),
    markDeferred: jest.fn(),
  },
  analyticsRepository: {},
  examRepository: {},
  studyContentRepository: { recordAlphabetQuizScore: jest.fn() },
}));

const RIGHT = "alpha_02_b";
const question = (id: string) => ({
  id,
  type: "audio_to_serto",
  promptTitleNl: "Kies",
  audioUrl: "u",
  options: [],
  correctOptionId: RIGHT,
  explanationNl: "",
});
const quizStep = (id: string) => ({ kind: "quiz", question: question(id) });
const writeStep = {
  kind: "write",
  prompt: { id: "w1", itemId: RIGHT, itemType: "letter" },
};
const introStep = (id: string) => ({ kind: "intro", card: { id, audioUrl: null } });
const speakStep = (id: string) => ({
  kind: "speak",
  prompt: { id, targetItemId: RIGHT, letterNameNl: "Beth" },
});
const spoken = (outcomeKey: SpeakingCompletionOutcome) => ({
  itemId: RIGHT,
  outcome: outcomeKey,
});
const outcome = (passed: boolean) => ({ passed, score: 90, feedbackNl: "", wasAssisted: false });
const cues = () => jest.mocked(playCue).mock.calls.map(([cue]) => cue);

let order: string[];

beforeEach(() => {
  jest.clearAllMocks();
  order = [];
  jest.mocked(endSession).mockImplementation((earned) => order.push(`end:${earned}`));
  jest.mocked(recordLessonCompletion).mockImplementation(async () => {
    order.push("record");
  });
  useAppStore.setState({ reviewSilentMode: false });
});

describe("script lesson that cannot be stored", () => {
  test("ends no session until saving again works, and then once", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.mocked(recordLessonCompletion).mockRejectedValueOnce(new Error("disk full"));
    mockDeck = { lesson: SCRIPT_LESSONS[0], steps: [quizStep("q1")], totalQuizQuestions: 1 };
    const { result } = await renderHook(() =>
      useScriptLessonController({ id: "script", skipBriefing: true })
    );
    await act(async () => result.current.handleSelectOption(RIGHT));
    await act(async () => result.current.handleAdvance());
    expect(result.current.summaryMeta?.isSaved).toBe(false);
    expect(endSession).not.toHaveBeenCalled();

    await act(async () => {
      result.current.retrySave();
      result.current.retrySave();
    });
    expect(result.current.summaryMeta?.isSaved).toBe(true);
    expect(recordLessonCompletion).toHaveBeenCalledTimes(2);
    expect(endSession).toHaveBeenCalledTimes(1);
  });
});

describe("script lesson feedback", () => {
  async function renderLesson(steps: unknown[], totalQuizQuestions = steps.length, mode?: string) {
    mockDeck = { lesson: SCRIPT_LESSONS[0], steps, totalQuizQuestions };
    return renderHook(() => useScriptLessonController({ id: "script", mode, skipBriefing: true }));
  }

  test("one cue per answer, a correct retry starts a new run", async () => {
    const { result } = await renderLesson([quizStep("q1"), quizStep("q2"), quizStep("q3")]);
    for (const optionId of [RIGHT, RIGHT, "other", RIGHT]) {
      await act(async () => result.current.handleSelectOption(optionId));
      await act(async () => result.current.handleSelectOption(optionId));
      await act(async () => result.current.handleAdvance());
    }
    expect(cues()).toEqual(["correct-1", "correct-1", "wrong", "correct-1"]);
    expect(triggerNotificationHaptic).toHaveBeenCalledTimes(3);
    expect(triggerNotificationHaptic).not.toHaveBeenCalledWith("error");
    expect(jest.mocked(triggerImpactHaptic).mock.calls).toEqual([["light"]]);
  });

  test.each([
    [true, ["correct-1"]],
    [false, []],
  ])("a write step (passed: %s) gives %j without a second haptic", async (passed, expected) => {
    const { result } = await renderLesson([writeStep, quizStep("q1")]);
    await act(async () => result.current.handleCompleteWriteStep(outcome(passed)));
    expect(cues()).toEqual(expected);
    expect(triggerNotificationHaptic).not.toHaveBeenCalled();
    expect(triggerImpactHaptic).not.toHaveBeenCalled();
  });

  test.each([
    [true, RIGHT],
    [false, "other"],
  ])("the end (passed: %s) is signalled after recording", async (passed, optionId) => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const { result } = await renderLesson([quizStep("q1")]);
    await act(async () => result.current.handleSelectOption(optionId));
    await act(async () => result.current.handleAdvance());
    if (!passed) {
      await act(async () => result.current.handleSelectOption(optionId));
      await act(async () => result.current.handleAdvance());
    }
    expect(order).toEqual(["record", `end:${passed}`]);
  });

  test("the summary shows all XP of the run, and a restart counts again", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const { result } = await renderLesson([quizStep("q1"), quizStep("q2")]);
    const playRun = async () => {
      for (let i = 0; i < 2; i += 1) {
        await act(async () => result.current.handleSelectOption(RIGHT));
        await act(async () => result.current.handleAdvance());
      }
    };
    await playRun();
    // 2 answers of 8 XP, plus the lesson bonus of 2 x 3 + 10.
    expect(result.current.summaryMeta?.earnedXp).toBe(32);
    await act(async () => result.current.handleRestart());
    await playRun();
    expect(result.current.summaryMeta?.earnedXp).toBe(32);
  });

  test("a lesson without a correct answer gives no XP", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const { result } = await renderLesson([quizStep("q1")]);
    for (let i = 0; i < 2; i += 1) {
      jest.mocked(recordExerciseAttempt).mockResolvedValueOnce({ xpEarned: 0 } as never);
      await act(async () => result.current.handleSelectOption("other"));
      await act(async () => result.current.handleAdvance());
    }
    expect(recordLessonCompletion).toHaveBeenCalledWith(0, false, expect.any(Function));
    expect(result.current.summaryMeta?.earnedXp).toBe(0);
  });

  test("the session so far leaves out cards and retries", async () => {
    const { result } = await renderLesson([introStep("i1"), quizStep("q1"), quizStep("q2")]);
    await act(async () => result.current.handleAdvance());
    expect(result.current.sessionSoFar).toMatchObject({ firstTryTotal: 0, hasRightAnswer: false });
    await act(async () => result.current.handleSelectOption("other"));
    await act(async () => result.current.handleAdvance());
    await act(async () => result.current.handleSelectOption(RIGHT));
    await act(async () => result.current.handleAdvance());
    const expected = { firstTryCorrect: 1, firstTryTotal: 2, spokenCount: 0, hasRightAnswer: true };
    expect(result.current.sessionSoFar).toMatchObject(expected);
    await act(async () => result.current.handleSelectOption(RIGHT));
    expect(result.current.sessionSoFar).toMatchObject(expected);
  });

  test("cards and spoken steps climb one phrase, and the last tap only ends the lesson", async () => {
    const lesson = await renderLesson([
      introStep("i1"),
      introStep("i2"),
      quizStep("q1"),
      speakStep("s1"),
      speakStep("s2"),
    ]);
    const { result } = lesson;
    await act(async () => {
      result.current.handleAdvance();
      result.current.handleAdvance();
    });
    await act(async () => result.current.handleAdvance());
    await act(async () => result.current.handleSelectOption(RIGHT));
    await act(async () => result.current.handleAdvance());
    await act(async () => {
      result.current.handleCompleteSpeakStep(spoken("confident"));
      result.current.handleCompleteSpeakStep(spoken("confident"));
    });
    expect(cues()).toEqual(["completion-1", "completion-2", "correct-1", "completion-3"]);
    await act(async () => result.current.handleCompleteSpeakStep(spoken("confident")));
    expect(cues()).toHaveLength(4);
    expect(endSession).toHaveBeenCalledTimes(1);

    await act(async () => result.current.handleRestart());
    await act(async () => result.current.handleAdvance());
    expect(cues().at(-1)).toBe("completion-1");
  });

  test("a card seen before is silent, and going back does not restart the phrase", async () => {
    const { result } = await renderLesson([introStep("i1"), introStep("i2"), quizStep("q1")]);
    await act(async () => result.current.handleAdvance());
    await act(async () => result.current.handleStepBack());
    expect(result.current.stepIndex).toBe(0);
    await act(async () => result.current.handleAdvance());
    expect(cues()).toEqual(["completion-1"]);
    await act(async () => result.current.handleAdvance());
    expect(cues()).toEqual(["completion-1", "completion-2"]);
  });

  test("a step that is saved for later is silent, like any skip", async () => {
    const { result } = await renderLesson([speakStep("s1"), speakStep("s2"), quizStep("q1")]);
    await act(async () => result.current.handleCompleteSpeakStep(spoken("deferred")));
    expect(cues()).toEqual([]);
    await act(async () => result.current.handleCompleteSpeakStep(spoken("needs_practice")));
    expect(cues()).toEqual(["completion-1"]);
  });

  test.each([
    ["everything is saved for later", ["deferred", "deferred"], false],
    ["only the last card is spoken", ["deferred", "confident"], true],
    ["the last card needs practice", ["deferred", "needs_practice"], true],
    ["only the first card is spoken", ["confident", "deferred"], true],
  ] as const)("a catch-up round where %s", async (_name, outcomes, isEarned) => {
    const { result } = await renderLesson([speakStep("s1"), speakStep("s2")], 0, "speaking");
    for (const key of outcomes) {
      await act(async () => result.current.handleCompleteSpeakStep(spoken(key)));
    }
    expect(jest.mocked(endSession).mock.calls).toEqual([[isEarned]]);
    expect(result.current.summaryMeta?.isEarned).toBe(isEarned);
  });

  test.each([true, false])("a last drawing (passed: %s) only ends the lesson", async (passed) => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const { result } = await renderLesson([writeStep]);
    await act(async () => result.current.handleCompleteWriteStep(outcome(passed)));
    expect(cues()).toEqual([]);
    expect(jest.mocked(endSession).mock.calls).toEqual([[passed]]);
  });

  test("a restarted lesson starts the pitch from the bottom", async () => {
    const steps = ["q1", "q2", "q3"].map(quizStep);
    const { result } = await renderLesson(steps);
    for (let i = 0; i < 3; i += 1) {
      await act(async () => result.current.handleSelectOption(RIGHT));
      await act(async () => result.current.handleAdvance());
    }
    await act(async () => result.current.handleRestart());
    await act(async () => result.current.handleSelectOption(RIGHT));
    expect(cues()).toEqual(["correct-1", "correct-1", "correct-2", "correct-1"]);
  });

  test("a right silent check is no right answer of the session so far", async () => {
    const { result } = await renderLesson([speakStep("s1"), quizStep("q1"), quizStep("q2")]);
    await act(async () => result.current.handleCheckAnswered(true));
    await act(async () => result.current.handleCompleteSpeakStep(spoken("deferred")));
    await act(async () => result.current.handleSelectOption("other"));
    expect(result.current.sessionSoFar).toMatchObject({ firstTryTotal: 1, hasRightAnswer: false });
  });

  test("the silent check and failed drawings share the run of the answers", async () => {
    const { result } = await renderLesson([quizStep("q1"), speakStep("s1"), writeStep]);
    await act(async () => result.current.handleSelectOption(RIGHT));
    await act(async () => result.current.handleAdvance());
    await act(async () => result.current.handleCheckAnswered(true));
    await act(async () => result.current.handleCheckAnswered(true));
    await act(async () => result.current.handleCheckAnswered(false, { haptic: false }));
    await act(async () => result.current.handleCheckAnswered(true));
    expect(cues()).toEqual(["correct-1", "correct-1", "correct-2", "wrong", "correct-1"]);
  });

  test("a clip that starts by itself gives no haptic, a replay does", async () => {
    const { result } = await renderLesson([quizStep("q1")]);
    expect(jest.mocked(suraytAudio.playPronunciation).mock.calls[0][4]).toEqual({ haptic: false });
    await act(async () => result.current.handleReplayQuestionAudio(1));
    expect(jest.mocked(suraytAudio.playPronunciation).mock.calls[1][4]).toBeUndefined();
  });
});

describe("alphabet practice feedback", () => {
  async function renderPractice(questions: unknown[]) {
    jest.spyOn(alphabetQuiz, "buildAlphabetQuiz").mockReturnValue(questions as never);
    return renderHook(() => useAlphabetPracticeController());
  }

  test("answers, the end and a new round", async () => {
    const { result } = await renderPractice(["q1", "q2", "q3"].map(question));
    for (let i = 0; i < 3; i += 1) {
      await act(async () => result.current.handleSelect(RIGHT));
      await act(async () => result.current.handleSelect(RIGHT));
      await act(async () => result.current.handleNext());
    }
    expect(cues()).toEqual(["correct-1", "correct-1", "correct-2"]);
    expect(order).toEqual(["record", "end:true"]);

    await act(async () => result.current.handleRestart());
    await act(async () => result.current.handleSelect("other"));
    await act(async () => result.current.handleNext());
    await act(async () => result.current.handleSelect(RIGHT));
    expect(cues().slice(3)).toEqual(["wrong", "correct-1"]);
    expect(triggerNotificationHaptic).not.toHaveBeenCalledWith("error");
  });

  test("a round without a correct answer gives no XP", async () => {
    jest.mocked(recordExerciseAttempt).mockResolvedValueOnce({ xpEarned: 0 } as never);
    const { result } = await renderPractice([question("q1")]);
    await act(async () => result.current.handleSelect("other"));
    await act(async () => result.current.handleNext());
    expect(recordLessonCompletion).toHaveBeenCalledWith(0);
    expect(result.current.sessionXp).toBe(0);
    expect(order).toEqual(["record", "end:false"]);
  });

  test("a restart resets the run", async () => {
    const { result } = await renderPractice(["q1", "q2", "q3"].map(question));
    for (let i = 0; i < 2; i += 1) {
      await act(async () => result.current.handleSelect(RIGHT));
      await act(async () => result.current.handleNext());
    }
    await act(async () => result.current.handleRestart());
    await act(async () => result.current.handleSelect(RIGHT));
    expect(cues()).toEqual(["correct-1", "correct-1", "correct-1"]);
  });

  test("a passed drawing sounds, a skipped one does not, and the last one only ends", async () => {
    const write = (id: string) => ({ ...question(id), type: "write_letter", writeGlyph: "ܒ" });
    const { result } = await renderPractice(["w1", "w2", "w3"].map(write));
    await act(async () => result.current.handleWriteComplete(outcome(true)));
    expect(cues()).toEqual(["correct-1"]);
    await act(async () => result.current.handleWriteComplete(outcome(false)));
    await act(async () => result.current.handleWriteComplete(outcome(true)));
    expect(cues()).toEqual(["correct-1"]);
    expect(triggerNotificationHaptic).not.toHaveBeenCalled();
    expect(order).toEqual(["record", "end:true"]);
  });

  test("a right silent check is no right answer of the round so far", async () => {
    const { result } = await renderPractice([question("q1")]);
    await act(async () => result.current.handleCheckAnswered(true));
    expect(result.current.sessionSoFar.hasRightAnswer).toBe(false);
  });

  test("a failed drawing resets the run of the answers", async () => {
    const { result } = await renderPractice(["q1", "q2", "q3", "q4"].map(question));
    for (let i = 0; i < 2; i += 1) {
      await act(async () => result.current.handleSelect(RIGHT));
      await act(async () => result.current.handleNext());
    }
    await act(async () => result.current.handleCheckAnswered(false, { haptic: false }));
    await act(async () => result.current.handleSelect(RIGHT));
    expect(cues()).toEqual(["correct-1", "correct-1", "wrong", "correct-1"]);
  });

  test("the round still ends with its signal when the XP cannot be stored", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.mocked(recordLessonCompletion).mockRejectedValueOnce(new Error("locked"));
    const { result } = await renderPractice([question("q1")]);
    await act(async () => result.current.handleSelect(RIGHT));
    await act(async () => result.current.handleNext());
    expect(order).toEqual(["end:true"]);
    expect(result.current.isFinished).toBe(true);
    warnSpy.mockRestore();
  });
});
