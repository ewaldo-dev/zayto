import { deriveChapterState } from "../../../src/engine/chapterStateModel";

const BASE = {
  totalWords: 10,
  learnedWords: 0,
  examPassed: false,
  needsRemediation: false,
  hasAttemptedExam: false,
};

describe("deriveChapterState", () => {
  test("returns passed whenever the exam is passed, even with remediation flags", () => {
    expect(
      deriveChapterState({
        ...BASE,
        learnedWords: 4,
        needsRemediation: true,
        examPassed: true,
      })
    ).toBe("passed");
  });

  test("keeps the defensive legacy passed state", () => {
    expect(
      deriveChapterState({
        ...BASE,
        learnedWords: 2,
        existingState: "passed",
      })
    ).toBe("passed");
  });

  test("classifies learned chapters, remediation, attempts, progress, and upcoming", () => {
    expect(deriveChapterState({ ...BASE, learnedWords: 10 })).toBe("ready_for_exam");
    expect(deriveChapterState({ ...BASE, learnedWords: 5, needsRemediation: true })).toBe(
      "needs_remediation"
    );
    expect(deriveChapterState({ ...BASE, learnedWords: 5, hasAttemptedExam: true })).toBe(
      "ready_for_exam"
    );
    expect(deriveChapterState({ ...BASE, learnedWords: 3 })).toBe("in_progress");
    expect(deriveChapterState(BASE)).toBe("upcoming");
  });

  test("ignores exam outcomes for empty lessons", () => {
    expect(deriveChapterState({ ...BASE, totalWords: 0, hasAttemptedExam: true })).toBe("upcoming");
    expect(deriveChapterState({ ...BASE, totalWords: 0, needsRemediation: true })).toBe("upcoming");
  });
});
