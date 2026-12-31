import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import { act, renderHook } from "@testing-library/react-native";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "../../../src/core/utils/hapticsUtils";
import { playCue } from "../../../src/engine/feedbackSounds";
import { useScriptExamController } from "../../../src/features/alphabet/hooks/useScriptExamController";
import { useExamController } from "../../../src/features/exam/hooks/useExamController";
import { useAppStore } from "../../../src/store/useAppStore";

const mockGetActiveSession = jest.fn();

jest.mock("../../../src/engine/feedbackSounds", () => ({ playCue: jest.fn() }));
jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: { stop: jest.fn(), playPronunciation: jest.fn() },
}));
jest.mock("../../../src/engine/tracker", () => ({
  recordDialogueAttempt: jest.fn(async () => undefined),
  recordExerciseAttemptsBatch: jest.fn(async () => undefined),
  recordLessonCompletion: jest.fn(async () => undefined),
}));
jest.mock("../../../src/core/backup/progressBackupService", () => ({
  markProgressBackupDirty: jest.fn(),
  scheduleDeferredProgressBackupSync: jest.fn(),
}));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
}));
jest.mock("../../../src/core/db/repositories", () => ({
  alphabetRepository: { getAllLetters: () => [], getAllVowels: () => [] },
  examRepository: {
    getResult: () => null,
    getActiveSession: () => mockGetActiveSession(),
    saveActiveSession: jest.fn(),
    clearActiveSession: jest.fn(),
    recordOutcome: jest.fn(),
  },
  lessonRepository: { getLatestLessonIdForPhase: () => "lesson_1" },
  studyContentRepository: {
    recordAlphabetQuizScore: jest.fn(),
    getScriptLessonProgress: () => ({}),
    isScriptPhaseSkipped: () => false,
  },
}));
jest.mock("../../../src/engine/chapterResume", () => ({ markChapterResumedIfSkipped: jest.fn() }));

const QUESTION_COUNT = 10;
const RIGHT = "letter_1";

function activeSession(questions: unknown[]) {
  return {
    examType: "chapter",
    questionsJson: JSON.stringify(questions),
    answersJson: "[]",
    currentIndex: 0,
    leaveWarnings: 0,
    startedAt: Date.now(),
    timeLimitSec: 420,
    examLevel: "normal",
  };
}

const wordQuestions = Array.from({ length: QUESTION_COUNT }, (_, idx) => ({
  id: `q${idx}`,
  type: "serto_only_to_nl",
  pillar: "serto_reading",
  word: { id: `w${idx}`, audioUrl: null },
}));
const scriptQuestions = Array.from({ length: QUESTION_COUNT }, (_, idx) => ({
  id: `s${idx}`,
  type: "serto_to_sound",
  options: [],
  correctOptionId: RIGHT,
  pillar: "base_letters",
  itemId: `letter_${idx}`,
  itemType: "letter",
  skillPillar: "serto_reading",
}));

async function openChapterExam() {
  mockGetActiveSession.mockReturnValue(activeSession(wordQuestions));
  const { result } = await renderHook(() => useExamController("chapter_lesson_1"));
  return {
    answer: (isCorrect: boolean) => act(async () => result.current.submitAnswer(isCorrect)),
    evaluation: () => result.current.evaluation,
  };
}

async function openScriptExam() {
  mockGetActiveSession.mockReturnValue(activeSession(scriptQuestions));
  const { result } = await renderHook(() => useScriptExamController("phase"));
  return {
    answer: (isCorrect: boolean) =>
      act(async () => result.current.submitAnswer(isCorrect ? RIGHT : "other")),
    evaluation: () => result.current.evaluation,
  };
}

/** Everything the learner can hear or feel, in order. */
function takeSignals(): string[] {
  const spies = { playCue, triggerImpactHaptic, triggerNotificationHaptic, triggerSelectionHaptic };
  const signals = Object.entries(spies).flatMap(([name, spy]) => {
    const { calls, invocationCallOrder } = (spy as jest.Mock).mock;
    return calls.map((args, idx) => ({
      at: invocationCallOrder[idx],
      text: `${name}(${args.join()})`,
    }));
  });
  jest.clearAllMocks();
  return signals.sort((a, b) => a.at - b.at).map(({ text }) => text);
}

describe.each([
  ["chapter exam", openChapterExam],
  ["script exam", openScriptExam],
])("%s reveals nothing before the result", (_label, openExam) => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({ pendingLevelUp: null, soundEffects: true, reviewSilentMode: false });
  });

  test("a right and a wrong answer give the same single selection tick", async () => {
    const exam = await openExam();
    takeSignals();
    for (let idx = 0; idx < QUESTION_COUNT - 1; idx += 1) {
      await exam.answer(idx % 2 === 0);
      expect(takeSignals()).toEqual(["triggerSelectionHaptic()"]);
    }
    expect(exam.evaluation()).toBeNull();
  });

  test.each([
    [true, ["triggerNotificationHaptic(success)", "playCue(complete)"]],
    [false, ["triggerImpactHaptic(light)"]],
  ])("the end (passed: %s) signals once", async (passed, expected) => {
    const exam = await openExam();
    for (let idx = 0; idx < QUESTION_COUNT; idx += 1) {
      takeSignals();
      await exam.answer(passed);
    }
    expect(exam.evaluation()?.passed).toBe(passed);
    expect(takeSignals()).toEqual(["triggerSelectionHaptic()", ...expected]);
  });
});

describe("feature sources", () => {
  const CUE_SOURCES = /playCue|useAnswerFeedback|SpeakStage|SpeakShadowStep|WritingExerciseStep/;
  const featuresDir = join(__dirname, "../../../src/features");
  const sources = readdirSync(featuresDir, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => ({ file, text: readFileSync(join(featuresDir, file), "utf8") }));

  test("no feature uses the error pattern", () => {
    const offenders = sources.filter(({ text }) => text.includes('Haptic("error")'));
    expect(offenders.map(({ file }) => file)).toEqual([]);
  });

  test("no exam file uses answer cues, or a step that gives them", () => {
    const exams = sources.filter(({ file }) => /(^|[/\\])exam[/\\]|Exam/.test(file));
    expect(exams.length).toBeGreaterThan(5);
    const offenders = exams.filter(({ text }) => CUE_SOURCES.test(text));
    expect(offenders.map(({ file }) => file)).toEqual([]);
  });
});
