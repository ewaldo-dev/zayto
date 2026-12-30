import type { LessonWithProgress } from "../../../src/core/db/repositories";
import {
  describeLessonStart,
  hasStartedLesson,
  type LessonStartInput,
} from "../../../src/engine/lessonStartModel";

function lesson(overrides: Partial<LessonStartInput> = {}): LessonStartInput {
  return {
    totalWords: 27,
    learnedWords: 0,
    knownFromEarlier: 0,
    hasAttemptedExam: false,
    chapterState: "upcoming",
    ...overrides,
  };
}

describe("lessonStartModel", () => {
  test.each([
    [27, "Eerste ronde: 4 nieuwe woorden"],
    [3, "Eerste ronde: 3 nieuwe woorden"],
    [1, "Eerste ronde: 1 nieuw woord"],
  ])("a new lesson of %i words names its first round", (totalWords, lineNl) => {
    expect(describeLessonStart(lesson({ totalWords }))).toEqual({
      isStarted: false,
      hasHeadStart: false,
      lineNl,
    });
  });

  test("words known from earlier lessons are a head start, not a started lesson", () => {
    const known = lesson({ learnedWords: 2, knownFromEarlier: 2, chapterState: "in_progress" });
    expect(describeLessonStart(known)).toEqual({
      isStarted: false,
      hasHeadStart: true,
      lineNl: "Je kent al 2 van de 27 woorden",
    });
  });

  test.each<[string, Partial<LessonStartInput>]>([
    ["a word learned in the lesson itself", { learnedWords: 6, knownFromEarlier: 2 }],
    ["all words learned", { learnedWords: 27, knownFromEarlier: 2 }],
    ["an exam attempt", { learnedWords: 2, knownFromEarlier: 2, hasAttemptedExam: true }],
  ])("%s means started", (_label, overrides) => {
    expect(hasStartedLesson(lesson({ chapterState: "in_progress", ...overrides }))).toBe(true);
    expect(describeLessonStart(lesson(overrides)).hasHeadStart).toBe(false);
  });

  test.each<LessonWithProgress["chapterState"]>(["ready_for_exam", "needs_remediation", "passed"])(
    "chapter state %s means started, even when every word came from earlier lessons",
    (chapterState) => {
      const all = { totalWords: 5, learnedWords: 5, knownFromEarlier: 5, chapterState };
      expect(hasStartedLesson(lesson(all))).toBe(true);
    }
  );
});
