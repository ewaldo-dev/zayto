import type { ExamResultRow, LessonWithProgress } from "../../../src/core/db/repositories";
import type { LearningGoal } from "../../../src/core/preferences/userPreferencesModel";
import { isScriptMainStep, resolveLearningProgress } from "../../../src/engine/learningProgress";
import type { CourseRound } from "../../../src/engine/learningProgressModel";
import {
  resolveScriptPhaseSummary,
  SCRIPT_LESSONS,
} from "../../../src/features/alphabet/engine/scriptCurriculum";
import { SCRIPT_ROUNDS } from "../../../src/features/alphabet/engine/scriptRounds";
import { useBesidePath } from "../../helpers/besidePath";
import { makeExamResult, makeLesson } from "./learningProgressFixtures";

jest.mock("../../../src/core/db/repositories", () => ({}));

// The test path has three letter rounds in the first three chapters, and chapters of 10 words.
const words = (learnedWords: number) => ({ learnedWords, isPractised: true });
const passed = { ...words(10), examPassed: true };

interface Situation {
  chapters?: Partial<LessonWithProgress>[];
  rounds?: number;
  last?: CourseRound | null;
  goal?: LearningGoal;
  start?: number | null;
  exams?: Record<string, ExamResultRow>;
}

function resolve({ chapters = [], rounds = 0, last = "words", ...rest }: Situation) {
  const done = { status: "completed" as const, bestScore: 90 };
  const finished = SCRIPT_LESSONS.filter(({ id }) =>
    SCRIPT_ROUNDS.every((r, idx) => r.lessonId !== id || idx < rounds)
  );
  const script = resolveScriptPhaseSummary(
    Object.fromEntries(finished.map(({ id }) => [id, done])),
    false,
    null,
    Object.fromEntries(SCRIPT_ROUNDS.slice(0, rounds).map(({ key }) => [key, done]))
  );
  const lessons = Array.from({ length: 6 }, (_, idx) => makeLesson(idx + 1, chapters[idx]));
  return resolveLearningProgress(
    lessons,
    rest.exams ?? {},
    [],
    0,
    script,
    rest.goal ?? "speak",
    rest.start ?? null,
    last
  );
}

/** "letters 2" or the kind of step with its chapter. */
function nextOf(situation: Situation): string {
  const action = resolve(situation).primaryAction;
  if (action?.kind === "script_lesson") return `letters ${action.round?.key}`;
  return action && "lesson" in action ? `${action.kind} ${action.lesson?.id}` : `${action?.kind}`;
}

const A = "letters script_01_letters_a";

beforeEach(() => useBesidePath());
afterEach(() => jest.restoreAllMocks());

test("words, letters, words", () => {
  expect(nextOf({ last: null })).toBe("lesson lesson_01");
  expect(nextOf({ chapters: [words(4)] })).toBe(`${A}_1`);
  expect(nextOf({ chapters: [words(4)], rounds: 1, last: "letters" })).toBe("lesson lesson_01");
});

test("never letters twice in a row, and never before the first word round", () => {
  expect(nextOf({ chapters: [words(8)], last: "letters" })).toBe("lesson lesson_01");
  expect(nextOf({ chapters: [words(8)], last: null })).toBe("lesson lesson_01");
  expect(nextOf({ last: "words" })).toBe("lesson lesson_01");
});

test("letters that were put off come back after one word round", () => {
  const { primaryAction } = resolve({ chapters: [words(4)] });
  expect(primaryAction).toMatchObject({
    alternative: { kind: "lesson", lesson: { id: "lesson_01" } },
  });
  expect(nextOf({ chapters: [words(8)], last: "words" })).toBe(`${A}_1`);
});

test("the rounds of one chapter are spread over it", () => {
  expect(nextOf({ chapters: [words(3)], rounds: 1 })).toBe("lesson lesson_01");
  expect(nextOf({ chapters: [words(4)], rounds: 1 })).toBe(`${A}_2`);
  expect(nextOf({ chapters: [words(6)], rounds: 2 })).toBe("lesson lesson_01");
  expect(nextOf({ chapters: [words(7)], rounds: 2 })).toBe(`${A}_3`);
  expect(nextOf({ chapters: [words(7)], rounds: 3 })).toBe("lesson lesson_01");
});

test("letters come once before the chapter exam and never hold it back", () => {
  expect(nextOf({ chapters: [words(10)], rounds: 1 })).toBe(`${A}_2`);
  expect(resolve({ chapters: [words(10)], rounds: 1 }).primaryAction).toMatchObject({
    alternative: { kind: "chapter_exam" },
  });
  expect(nextOf({ chapters: [words(10)], rounds: 2, last: "letters" })).toBe(
    "chapter_exam lesson_01"
  );
  const progress = resolve({ chapters: [words(10)], rounds: 0 });
  expect(progress.chapterLocks["lesson_02"].isLocked).toBe(false);
});

test("practising mistakes of an exam is never interrupted", () => {
  const failed = { ...words(10), hasAttemptedExam: true, needsRemediation: true };
  expect(nextOf({ chapters: [failed] })).toBe("remediate_exam lesson_01");
});

test("letters left over from an earlier chapter stay due", () => {
  expect(nextOf({ chapters: [passed], rounds: 1, last: "words" })).toBe(`${A}_2`);
  expect(nextOf({ chapters: [passed], rounds: 3, last: "words" })).toBe("lesson lesson_02");
});

test("a learner who starts later takes turns too, from the first letters", () => {
  expect(nextOf({ start: 102, last: null })).toBe("lesson lesson_04");
  expect(nextOf({ start: 102, chapters: [{}, {}, {}, words(4)] })).toBe(`${A}_1`);
  expect(nextOf({ start: 102, chapters: [{}, {}, {}, words(4)], rounds: 1, last: "letters" })).toBe(
    "lesson lesson_04"
  );
});

test("a turn for letters is not the script as the main step, and keeps the phase", () => {
  const progress = resolve({ start: 102, chapters: [{}, {}, {}, words(4)] });
  expect(isScriptMainStep(progress)).toBe(false);
  expect(progress.currentPhase?.phase.id).toBe(102);
  expect(progress.scriptSideAction).toBeNull();
});

test("with the goal to read and write the letters go first, round after round", () => {
  const goal = "read_write" as const;
  expect(nextOf({ goal, last: null })).toBe(`${A}_1`);
  expect(nextOf({ goal, rounds: 1, last: "letters" })).toBe(`${A}_2`);
  expect(isScriptMainStep(resolve({ goal }))).toBe(true);
  expect(nextOf({ goal, rounds: 17, last: "letters" })).toBe("script_phase_exam");
});

test("the script exam waits for the last chapter with letters", () => {
  const chapters = Array.from({ length: 5 }, () => passed);
  const exams = { phase_101: makeExamResult("phase_101") };
  expect(resolve({ chapters, exams, rounds: 17 }).scriptSideAction?.kind).toBe("script_phase_exam");
  expect(resolve({ chapters, exams, rounds: 16 }).scriptSideAction).toBeNull();
  expect(resolve({ chapters: [passed], rounds: 17 }).scriptSideAction).toBeNull();
});

test("the chapter stays the active card of the path while the letters have their turn", () => {
  useBesidePath();
  const chapters = [makeLesson(1, { learnedWords: 5, isPractised: true })];
  const progress = resolve({ chapters, last: "words" });
  expect(progress.primaryAction?.kind).toBe("script_lesson");
  expect(progress.activeLessonId).toBe(chapters[0].id);
});
