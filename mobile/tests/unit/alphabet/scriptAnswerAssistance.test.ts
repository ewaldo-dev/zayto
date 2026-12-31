import { act, renderHook } from "@testing-library/react-native";
import { suraytAudio } from "../../../src/engine/audio";
import * as alphabetQuiz from "../../../src/features/alphabet/engine/alphabetQuiz";
import { SCRIPT_LESSONS } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { useAlphabetPracticeController } from "../../../src/features/alphabet/hooks/useAlphabetPracticeController";
import { useScriptLessonController } from "../../../src/features/alphabet/hooks/useScriptLessonController";
import { useAppStore } from "../../../src/store/useAppStore";

let mockDeck: unknown;
const mockRecord = jest.fn(async (_params: unknown) => ({ xpEarned: 8 }));

jest.mock("../../../src/engine/tracker", () => ({
  recordExerciseAttempt: (params: unknown) => mockRecord(params),
  recordLessonCompletion: jest.fn(async () => undefined),
  recordSpeakingPractice: jest.fn(async () => undefined),
}));
jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: { playPronunciation: jest.fn(), stop: jest.fn() },
}));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerNotificationHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
}));
jest.mock("../../../src/core/preferences/userPreferencesActions", () => ({
  updateUserPreferences: jest.fn(() => true),
}));
jest.mock("../../../src/features/alphabet/engine/scriptLessonDeckBuilder", () => ({
  ...jest.requireActual<object>("../../../src/features/alphabet/engine/scriptLessonDeckBuilder"),
  buildScriptLessonDeck: () => mockDeck,
}));
jest.mock("../../../src/core/db/repositories", () => ({
  alphabetRepository: { getAllLetters: () => [], getAllVowels: () => [] },
  wordRepository: { getByIds: () => [] },
  scriptSpeakingRepository: { getAllStates: () => ({}) },
  analyticsRepository: {},
  examRepository: {},
  studyContentRepository: { recordAlphabetQuizScore: jest.fn() },
}));

const question = (id: string) => ({
  id,
  type: "audio_to_serto",
  promptTitleNl: "Kies",
  audioUrl: "u",
  options: [],
  correctOptionId: "alpha_02_b",
  explanationNl: "",
});
const writeOutcome = (wasAssisted: boolean) => ({
  passed: true,
  score: 90,
  feedbackNl: "",
  wasAssisted,
});

function expectLastAssisted(wasAssisted: boolean) {
  expect(mockRecord).toHaveBeenLastCalledWith(expect.objectContaining({ wasAssisted }));
}

/** The old clip stops first, so the clip that the new step starts by itself keeps playing. */
async function expectStopBeforeAutoplay(changeStep: () => unknown, autoplayedId: string) {
  jest.mocked(suraytAudio.stop).mockClear();
  jest.mocked(suraytAudio.playPronunciation).mockClear();
  await act(async () => {
    await changeStep();
  });
  expect(suraytAudio.stop).toHaveBeenCalledTimes(1);
  expect(suraytAudio.playPronunciation).toHaveBeenCalledTimes(1);
  expect(suraytAudio.playPronunciation).toHaveBeenCalledWith(autoplayedId, "u", 1, undefined, {
    haptic: false,
  });
  expect(jest.mocked(suraytAudio.stop).mock.invocationCallOrder[0]).toBeLessThan(
    jest.mocked(suraytAudio.playPronunciation).mock.invocationCallOrder[0]
  );
}

/** The result stops twice: the session signal before its cue, and the step that closes. */
async function expectStopOnly(changeStep: () => unknown, times = 1) {
  jest.mocked(suraytAudio.stop).mockClear();
  jest.mocked(suraytAudio.playPronunciation).mockClear();
  await act(async () => {
    await changeStep();
  });
  expect(suraytAudio.stop).toHaveBeenCalledTimes(times);
  expect(suraytAudio.playPronunciation).not.toHaveBeenCalled();
}

beforeEach(() => {
  jest.clearAllMocks();
  useAppStore.setState({ reviewSilentMode: false });
});

describe("script lesson", () => {
  async function renderLesson(steps: unknown[]) {
    mockDeck = { lesson: SCRIPT_LESSONS[0], steps };
    return renderHook(() => useScriptLessonController({ id: "script", skipBriefing: true }));
  }
  const quizSteps = ["q1", "q2"].map((id) => ({ kind: "quiz", question: question(id) }));

  test.each([
    ["autoplay only", false, 0, false],
    ["replay after autoplay", false, 1, true],
    ["first play in silent mode", true, 1, false],
    ["second play in silent mode", true, 2, true],
  ])("%s", async (_label, silent, plays, wasAssisted) => {
    useAppStore.setState({ reviewSilentMode: silent });
    const { result } = await renderLesson(quizSteps);
    await act(async () => {
      for (let i = 0; i < plays; i += 1) result.current.handleReplayQuestionAudio(1);
    });
    expect(suraytAudio.playPronunciation).toHaveBeenCalledTimes(plays + (silent ? 0 : 1));
    await act(async () => result.current.handleSelectOption("alpha_02_b"));
    expectLastAssisted(wasAssisted);

    await act(async () => result.current.handleAdvance());
    await act(async () => result.current.handleSelectOption("alpha_02_b"));
    expectLastAssisted(false);
  });

  test("a slow replay plays at 0.75x and counts as help like a normal replay", async () => {
    const { result } = await renderLesson(quizSteps);
    await act(async () => result.current.handleReplayQuestionAudio(0.75));
    expect(suraytAudio.playPronunciation).toHaveBeenLastCalledWith("q1", "u", 0.75, undefined);
    await act(async () => result.current.handleSelectOption("alpha_02_b"));
    expectLastAssisted(true);
  });

  test.each([true, false])("write step passes help: %s", async (wasAssisted) => {
    const { result } = await renderLesson([
      { kind: "write", prompt: { id: "w1", itemId: "alpha_02_b", itemType: "letter" } },
      quizSteps[0],
    ]);
    await act(async () => result.current.handleCompleteWriteStep(writeOutcome(wasAssisted)));
    expectLastAssisted(wasAssisted);
  });

  test("a new question stops the previous clip before its own clip starts", async () => {
    const { result } = await renderLesson(quizSteps);
    await act(async () => result.current.handleSelectOption("alpha_02_b"));
    await expectStopBeforeAutoplay(() => result.current.handleAdvance(), "q2");
  });

  test("finishing a write step stops the clip", async () => {
    const { result } = await renderLesson([
      { kind: "write", prompt: { id: "w1", itemId: "alpha_02_b", itemType: "letter" } },
      quizSteps[0],
    ]);
    await expectStopBeforeAutoplay(
      () => result.current.handleCompleteWriteStep(writeOutcome(false)),
      "q1"
    );
  });

  test("going back to the previous letter stops the clip", async () => {
    const { result } = await renderLesson(
      ["c1", "c2"].map((id) => ({ kind: "intro", card: { id, type: "vowel" } }))
    );
    await act(async () => result.current.handleAdvance());
    expect(result.current.stepIndex).toBe(1);
    await expectStopOnly(() => result.current.handleStepBack());
    expect(result.current.stepIndex).toBe(0);
  });

  test("the result screen stops the clip", async () => {
    const { result } = await renderLesson(quizSteps.slice(0, 1));
    await act(async () => result.current.handleSelectOption("alpha_02_b"));
    await expectStopOnly(() => result.current.handleAdvance(), 2);
    expect(result.current.summaryMeta).not.toBeNull();
  });
});

describe("alphabet practice", () => {
  async function renderPractice(questions: unknown[]) {
    jest.spyOn(alphabetQuiz, "buildAlphabetQuiz").mockReturnValue(questions as never);
    return renderHook(() => useAlphabetPracticeController());
  }

  test.each([
    ["autoplay only", 0, false],
    ["replay after autoplay", 1, true],
  ])("%s", async (_label, plays, wasAssisted) => {
    const { result } = await renderPractice([question("q1"), question("q2")]);
    await act(async () => {
      for (let i = 0; i < plays; i += 1) result.current.markManualPlay();
    });
    await act(async () => result.current.handleSelect("alpha_02_b"));
    expectLastAssisted(wasAssisted);

    await act(async () => result.current.handleNext());
    await act(async () => result.current.handleSelect("alpha_02_b"));
    expectLastAssisted(false);
  });

  test.each([true, false])("writing passes help: %s", async (wasAssisted) => {
    const { result } = await renderPractice([
      { ...question("w1"), type: "write_letter", writeGlyph: "ܒ" },
      question("q2"),
    ]);
    await act(async () => result.current.handleWriteComplete(writeOutcome(wasAssisted)));
    expectLastAssisted(wasAssisted);
  });

  test("a new question and the result both stop the previous clip", async () => {
    const { result } = await renderPractice([question("q1"), question("q2")]);
    await act(async () => result.current.handleSelect("alpha_02_b"));
    await expectStopBeforeAutoplay(() => result.current.handleNext(), "q2");

    await act(async () => result.current.handleSelect("alpha_02_b"));
    await expectStopOnly(() => result.current.handleNext(), 2);
    expect(result.current.isFinished).toBe(true);
  });
});
