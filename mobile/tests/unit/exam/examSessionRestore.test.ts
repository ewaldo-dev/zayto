import { PersistedExamSession } from "../../../src/core/db/repositories";
import { tryRestoreExamSession } from "../../../src/features/exam/model/examSessionRestore";

interface DummyQ {
  id: string;
}
interface DummyA {
  questionId: string;
  isCorrect: boolean;
}
interface DummyEval {
  passed: boolean;
  totalCorrect: number;
}

const evaluateDummy = (qs: DummyQ[], ans: DummyA[]): DummyEval => {
  const totalCorrect = ans.filter((a) => a.isCorrect).length;
  return { totalCorrect, passed: qs.length > 0 && totalCorrect / qs.length >= 0.8 };
};

function makeSession(overrides: Partial<PersistedExamSession> = {}): PersistedExamSession {
  return {
    examKey: "chapter_lesson_1",
    examType: "chapter",
    questionsJson: JSON.stringify([{ id: "q1" }, { id: "q2" }]),
    answersJson: JSON.stringify([{ questionId: "q1", isCorrect: true }]),
    currentIndex: 1,
    leaveWarnings: 0,
    startedAt: 1_000_000,
    timeLimitSec: 240,
    status: "in_progress",
    ...overrides,
  };
}

describe("tryRestoreExamSession", () => {
  it("restores a valid in-progress session with exact remaining time and leaveWarnings", () => {
    const res = tryRestoreExamSession(
      makeSession({ leaveWarnings: 1 }),
      evaluateDummy,
      1_000_000 + 60_000
    );

    expect(res).not.toBeNull();
    expect(res?.questions).toHaveLength(2);
    expect(res?.answers).toHaveLength(1);
    expect(res?.currentIndex).toBe(1);
    expect(res?.leaveWarnings).toBe(1);
    expect(res?.remainingSec).toBe(180);
    expect(res?.evaluation).toBeNull();
    expect(res?.abortReason).toBeNull();
    expect(res?.shouldFinalizeInitial).toBe(false);
  });

  it("forces passed=false and sets timeout reason when elapsed >= timeLimitSec", () => {
    const res = tryRestoreExamSession(
      makeSession({
        questionsJson: JSON.stringify([{ id: "q1" }]),
        answersJson: JSON.stringify([{ questionId: "q1", isCorrect: true }]),
        currentIndex: 0,
      }),
      evaluateDummy,
      1_000_000 + 250_000
    );

    expect(res).not.toBeNull();
    expect(res?.remainingSec).toBe(0);
    expect(res?.shouldFinalizeInitial).toBe(true);
    expect(res?.abortReason).toBe("De tijd voor deze toets is verlopen.");
    expect(res?.evaluation?.passed).toBe(false);
  });

  it("finalizes an already-completed session with true passed status when time remains", () => {
    const res = tryRestoreExamSession(
      makeSession({
        questionsJson: JSON.stringify([{ id: "q1" }, { id: "q2" }]),
        answersJson: JSON.stringify([
          { questionId: "q1", isCorrect: true },
          { questionId: "q2", isCorrect: true },
        ]),
        currentIndex: 2,
      }),
      evaluateDummy,
      1_000_000 + 30_000
    );

    expect(res).not.toBeNull();
    expect(res?.shouldFinalizeInitial).toBe(true);
    expect(res?.abortReason).toBeNull();
    expect(res?.evaluation?.passed).toBe(true);
  });

  it("clamps future startedAt (clock skew) so remainingSec never exceeds timeLimitSec", () => {
    const res = tryRestoreExamSession(
      makeSession({ startedAt: 2_000_000, timeLimitSec: 240 }),
      evaluateDummy,
      1_000_000
    );

    expect(res).not.toBeNull();
    expect(res?.remainingSec).toBe(240);
  });

  test.each([
    ["corrupt questionsJson", { questionsJson: "{not-json" }],
    ["corrupt answersJson", { answersJson: "[bad" }],
    ["empty questions array", { questionsJson: "[]", answersJson: "[]", currentIndex: 0 }],
    ["non-array questions", { questionsJson: "{}", answersJson: "[]", currentIndex: 0 }],
    ["question missing id", { questionsJson: JSON.stringify([{ id: "" }]), currentIndex: 0 }],
    ["non-object question", { questionsJson: JSON.stringify(["q1"]), currentIndex: 0 }],
    ["non-array answers", { answersJson: "{}" }],
    [
      "answers longer than questions",
      {
        questionsJson: JSON.stringify([{ id: "q1" }]),
        answersJson: JSON.stringify([
          { questionId: "q1", isCorrect: true },
          { questionId: "q2", isCorrect: true },
        ]),
      },
    ],
    ["negative currentIndex", { currentIndex: -1 }],
    ["currentIndex > questions.length", { currentIndex: 3 }],
    ["currentIndex > answers.length", { answersJson: "[]", currentIndex: 1 }],
    ["negative leaveWarnings", { leaveWarnings: -1 }],
    ["non-positive timeLimitSec", { timeLimitSec: 0 }],
    ["NaN startedAt", { startedAt: Number.NaN }],
  ])("returns null for invalid session: %s", (_label, overrides) => {
    const res = tryRestoreExamSession(makeSession(overrides), evaluateDummy, 1_000_000 + 10_000);
    expect(res).toBeNull();
  });
});
