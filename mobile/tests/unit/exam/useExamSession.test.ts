import { Alert } from "react-native";
import { act, renderHook } from "@testing-library/react-native";
import { endSession, signalSessionEnd } from "../../../src/engine/sessionFeedback";
import {
  InitialExamSessionState,
  PER_QUESTION_TIMEOUT_SEC,
  useExamSession,
  UseExamSessionConfig,
} from "../../../src/features/exam/hooks/useExamSession";

const mockSaveActiveSession = jest.fn();
const mockClearActiveSession = jest.fn();
const mockAudioStop = jest.fn();
const mockSelectionHaptic = jest.fn();

jest.mock("../../../src/core/db/repositories", () => ({
  examRepository: {
    saveActiveSession: (...args: unknown[]) => mockSaveActiveSession(...args),
    clearActiveSession: (...args: unknown[]) => mockClearActiveSession(...args),
  },
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    stop: (...args: unknown[]) => mockAudioStop(...args),
  },
}));

jest.mock("../../../src/engine/sessionFeedback", () => ({
  endSession: jest.fn(),
  signalSessionEnd: jest.fn(),
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: (...args: unknown[]) => mockSelectionHaptic(...args),
}));

interface TestQ {
  id: string;
}
interface TestA {
  questionId: string;
  isCorrect: boolean;
  timedOut: boolean;
}
interface TestEval {
  passed: boolean;
  correct: number;
}

type TestInit = InitialExamSessionState<TestQ, TestA, TestEval>;

function makeInit(overrides: Partial<TestInit> = {}): TestInit {
  const now = Date.now();
  return {
    sessionId: `sess::${now}`,
    needsRemediationGate: false,
    lockMessageNl: null,
    examTitle: "Testtoets",
    examLevel: "normal",
    questions: [{ id: "q1" }, { id: "q2" }],
    answers: [],
    currentIndex: 0,
    leaveWarnings: 0,
    startedAt: now,
    timeLimitSec: 120,
    remainingSec: 120,
    evaluation: null,
    abortReason: null,
    shouldPersistInitial: true,
    shouldFinalizeInitial: false,
    shouldClearCorruptSession: false,
    ...overrides,
  };
}

function makeConfig(
  overrides: Partial<UseExamSessionConfig<TestQ, TestA, boolean, TestEval, TestInit>> = {}
): UseExamSessionConfig<TestQ, TestA, boolean, TestEval, TestInit> {
  return {
    sessionKey: "chapter_lesson_1",
    examKey: "chapter_lesson_1",
    examType: "chapter",
    isPersisted: true,
    initSession: () => makeInit(),
    evaluate: (qs, ans) => {
      const correct = ans.filter((a) => a.isCorrect).length;
      return { correct, passed: qs.length > 0 && correct / qs.length >= 0.8 };
    },
    buildAnswer: (q, isCorrect, _ms, timedOut) => ({
      questionId: q.id,
      isCorrect: !timedOut && isCorrect,
      timedOut,
    }),
    timeoutInput: false,
    buildReplacement: (cur) => ({ id: `${cur.id}_rep` }),
    persistOutcome: jest.fn().mockResolvedValue(undefined),
    abortDialogMessageNl: "Weet je zeker dat je wilt stoppen?",
    abortReasonNl: "Toets voortijdig afgebroken.",
    ...overrides,
  };
}

describe("useExamSession", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-26T12:00:00Z"));
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("persists a fresh session when isPersisted=true and skips persistence when isPersisted=false", async () => {
    await renderHook(() => useExamSession(makeConfig({ isPersisted: true })));
    expect(mockSaveActiveSession).toHaveBeenCalledTimes(1);

    mockSaveActiveSession.mockClear();
    await renderHook(() => useExamSession(makeConfig({ isPersisted: false, examType: null })));
    expect(mockSaveActiveSession).not.toHaveBeenCalled();
  });

  it("clears corrupt session row before saving fresh session, and clears even when locked", async () => {
    const order: string[] = [];
    mockClearActiveSession.mockImplementation(() => order.push("clear"));
    mockSaveActiveSession.mockImplementation(() => order.push("save"));

    await renderHook(() =>
      useExamSession(
        makeConfig({
          initSession: () => makeInit({ shouldClearCorruptSession: true }),
        })
      )
    );
    expect(order).toEqual(["clear", "save"]);

    order.length = 0;
    await renderHook(() =>
      useExamSession(
        makeConfig({
          initSession: () =>
            makeInit({
              shouldClearCorruptSession: true,
              lockMessageNl: "Vergrendeld",
              questions: [],
              shouldPersistInitial: false,
            }),
        })
      )
    );
    expect(order).toEqual(["clear"]);
  });

  it("keeps the level of the start in every save, the evaluation and the outcome", async () => {
    const evaluate = jest.fn(() => ({ correct: 0, passed: false }));
    const persistOutcome = jest.fn().mockResolvedValue(undefined);
    const { result, rerender } = await renderHook(
      ({ level }: { level: TestInit["examLevel"] }) =>
        useExamSession(
          makeConfig({
            evaluate,
            persistOutcome,
            initSession: () => makeInit({ examLevel: level }),
          })
        ),
      { initialProps: { level: "strict" } as { level: TestInit["examLevel"] } }
    );
    await rerender({ level: "lenient" });
    await act(async () => result.current.submitAnswer(true));
    await act(async () => result.current.replaceCurrentQuestion("Vervangen"));
    await act(async () => result.current.submitAnswer(true));

    expect(mockSaveActiveSession.mock.calls.map(([saved]) => saved.examLevel)).toEqual([
      "strict",
      "strict",
      "strict",
    ]);
    expect(evaluate).toHaveBeenCalledWith(expect.any(Array), expect.any(Array), "strict");
    expect(persistOutcome.mock.calls[0][3]).toBe("strict");
    expect(result.current.examLevel).toBe("strict");
  });

  it("blocks same-tick double submitAnswer and clears Strike 1 banner on next answer", async () => {
    const { result } = await renderHook(() =>
      useExamSession(
        makeConfig({
          initSession: () => makeInit({ questions: [{ id: "q1" }, { id: "q2" }, { id: "q3" }] }),
        })
      )
    );

    await act(async () => {
      result.current.handleBackgroundStrike();
    });
    expect(result.current.warningBanner).toContain("waarschuwing 1/2");
    expect(result.current.leaveWarnings).toBe(1);

    await act(async () => {
      result.current.submitAnswer(true);
      result.current.submitAnswer(false);
    });

    expect(result.current.answers).toHaveLength(1);
    expect(result.current.answers[0].isCorrect).toBe(true);
    expect(result.current.currentIndex).toBe(1);
    expect(result.current.warningBanner).toBeNull();
    expect(result.current.leaveWarnings).toBe(1);
  });

  it("allows submitting a replacement question even when the pool reuses the same question id", async () => {
    const { result } = await renderHook(() =>
      useExamSession(
        makeConfig({
          buildReplacement: (cur) => ({ id: cur.id }),
        })
      )
    );

    await act(async () => {
      result.current.replaceCurrentQuestion("Vervangen");
    });
    await act(async () => {
      result.current.submitAnswer(true);
    });

    expect(result.current.answers).toHaveLength(1);
    expect(result.current.currentIndex).toBe(1);
  });

  it("handles same-tick double background strike by aborting on Strike 2 even at 100% score", async () => {
    const persistOutcome = jest.fn().mockResolvedValue(undefined);
    const { result } = await renderHook(() =>
      useExamSession(
        makeConfig({
          persistOutcome,
          initSession: () => makeInit({ questions: [{ id: "q1" }, { id: "q2" }] }),
        })
      )
    );

    await act(async () => {
      result.current.submitAnswer(true);
    });

    await act(async () => {
      result.current.handleBackgroundStrike();
      result.current.handleBackgroundStrike();
    });

    expect(result.current.leaveWarnings).toBe(2);
    expect(result.current.evaluation?.passed).toBe(false);
    expect(result.current.abortReason).toContain("te vaak verlaten");
    expect(persistOutcome).toHaveBeenCalledTimes(1);
    expect(mockAudioStop).toHaveBeenCalled();

    // Subsequent submissions after finalization are ignored
    await act(async () => {
      result.current.submitAnswer(true);
    });
    expect(persistOutcome).toHaveBeenCalledTimes(1);
  });

  it("auto-submits timedOut=true after 30s per question and resets timer on replacement", async () => {
    const { result } = await renderHook(() =>
      useExamSession(
        makeConfig({
          initSession: () => makeInit({ questions: [{ id: "q1" }, { id: "q2" }] }),
        })
      )
    );

    await act(async () => {
      jest.advanceTimersByTime(20_000);
    });
    expect(result.current.answers).toHaveLength(0);

    // Replacement resets the 30s per-question timer
    await act(async () => {
      result.current.replaceCurrentQuestion("Vervangen");
    });
    await act(async () => {
      jest.advanceTimersByTime(20_000);
    });
    expect(result.current.answers).toHaveLength(0);

    await act(async () => {
      jest.advanceTimersByTime((PER_QUESTION_TIMEOUT_SEC - 19) * 1000);
    });
    expect(result.current.answers).toHaveLength(1);
    expect(result.current.answers[0]).toMatchObject({ isCorrect: false, timedOut: true });
    expect(result.current.currentIndex).toBe(1);
  });

  it("forces fail when total exam timer reaches zero and stops audio on unmount", async () => {
    const persistOutcome = jest.fn().mockResolvedValue(undefined);
    const { result, unmount } = await renderHook(() =>
      useExamSession(
        makeConfig({
          persistOutcome,
          initSession: () => makeInit({ timeLimitSec: 15, remainingSec: 15 }),
        })
      )
    );

    await act(async () => {
      jest.advanceTimersByTime(16_000);
    });

    expect(result.current.evaluation?.passed).toBe(false);
    expect(result.current.abortReason).toBe("De tijd voor deze toets is verlopen.");
    expect(persistOutcome).toHaveBeenCalledTimes(1);

    mockAudioStop.mockClear();
    await unmount();
    expect(mockAudioStop).toHaveBeenCalledTimes(1);
  });

  it("handles confirmAbort cancel vs destructive confirmation and logs persistOutcome errors", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    const persistOutcome = jest.fn().mockRejectedValue(new Error("db write error"));
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});

    const { result } = await renderHook(() => useExamSession(makeConfig({ persistOutcome })));

    await act(async () => {
      result.current.confirmAbort();
    });
    const buttons = alertSpy.mock.calls[0][2] as { onPress?: () => void }[];
    // Cancel leaves exam active
    expect(result.current.evaluation).toBeNull();

    // Destructive confirm finalizes and catches persistOutcome rejection cleanly
    await act(async () => {
      buttons[1]?.onPress?.();
    });

    expect(result.current.evaluation?.passed).toBe(false);
    expect(result.current.abortReason).toBe("Toets voortijdig afgebroken.");
    expect(warnSpy).toHaveBeenCalledWith("Failed to persist exam outcome:", expect.any(Error));
  });

  it("re-initializes cleanly on sessionKey change even after previous session finished", async () => {
    const persistA = jest.fn().mockResolvedValue(undefined);
    const persistB = jest.fn().mockResolvedValue(undefined);

    const { result, rerender } = await renderHook(
      ({ sessionKey, expired }: { sessionKey: string; expired: boolean }) =>
        useExamSession(
          makeConfig({
            sessionKey,
            examKey: sessionKey,
            persistOutcome: sessionKey === "exam_a" ? persistA : persistB,
            initSession: () =>
              expired
                ? makeInit({
                    sessionId: `${sessionKey}::expired`,
                    remainingSec: 0,
                    evaluation: { passed: false, correct: 0 },
                    abortReason: "De tijd voor deze toets is verlopen.",
                    shouldPersistInitial: false,
                    shouldFinalizeInitial: true,
                  })
                : makeInit({ sessionId: `${sessionKey}::fresh` }),
          })
        ),
      { initialProps: { sessionKey: "exam_a", expired: true } }
    );

    expect(result.current.evaluation?.passed).toBe(false);
    expect(persistA).toHaveBeenCalledTimes(1);

    // Switch to a second already-expired session: must NOT be blocked by previous isFinishedRef
    await rerender({ sessionKey: "exam_b", expired: true });
    expect(result.current.evaluation?.passed).toBe(false);
    expect(persistB).toHaveBeenCalledTimes(1);

    // Switch to a fresh active session: must allow answering and reset outcomePersisted
    await rerender({ sessionKey: "exam_c", expired: false });
    expect(result.current.isActive).toBe(true);
    expect(result.current.outcomePersisted).toBe(false);
    await act(async () => {
      result.current.submitAnswer(true);
    });
    expect(result.current.answers).toHaveLength(1);
  });

  it("replaces current question and persists strike even during a render transition", async () => {
    const { result } = await renderHook(() =>
      useExamSession(
        makeConfig({
          initSession: () => makeInit({ questions: [{ id: "q1" }, { id: "q2" }, { id: "q3" }] }),
        })
      )
    );

    mockSaveActiveSession.mockClear();
    await act(async () => {
      result.current.submitAnswer(true);
      result.current.handleBackgroundStrike();
    });

    expect(result.current.leaveWarnings).toBe(1);
    expect(result.current.currentQuestion?.id).toBe("q2_rep");
    expect(result.current.warningBanner).toContain("waarschuwing 1/2");
    expect(mockSaveActiveSession).toHaveBeenCalledTimes(2);
  });

  it("invokes onForceFail on abort/timeout/Strike 2 and sets outcomePersisted after persistence", async () => {
    const onForceFail = jest.fn((ev: TestEval) => ({ ...ev, passed: false, correct: 0 }));
    const persistOutcome = jest.fn().mockResolvedValue(undefined);
    const { result } = await renderHook(() =>
      useExamSession(
        makeConfig({
          onForceFail,
          persistOutcome,
          initSession: () => makeInit({ questions: [{ id: "q1" }, { id: "q2" }] }),
        })
      )
    );

    await act(async () => {
      result.current.submitAnswer(true);
      result.current.handleBackgroundStrike();
      result.current.handleBackgroundStrike();
    });

    expect(onForceFail).toHaveBeenCalledTimes(1);
    expect(result.current.evaluation).toEqual({ passed: false, correct: 0 });
    expect(persistOutcome).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      { passed: false, correct: 0 },
      "normal"
    );
    expect(result.current.outcomePersisted).toBe(true);
  });

  it("skips 30s timeout after Strike 1 until handleShieldDismissed while total timer still expires", async () => {
    const { result } = await renderHook(() =>
      useExamSession(
        makeConfig({
          initSession: () => makeInit({ timeLimitSec: 120, remainingSec: 120 }),
        })
      )
    );

    await act(async () => {
      result.current.handleBackgroundStrike();
      jest.advanceTimersByTime(35_000);
    });

    expect(result.current.answers).toHaveLength(0);
    expect(result.current.evaluation).toBeNull();

    await act(async () => {
      result.current.handleShieldDismissed();
      jest.advanceTimersByTime(20_000);
    });
    expect(result.current.answers).toHaveLength(0);

    await act(async () => {
      jest.advanceTimersByTime(11_000);
    });
    expect(result.current.answers).toHaveLength(1);
    expect(result.current.answers[0]).toMatchObject({ timedOut: true, isCorrect: false });
  });

  it("pauses question 0 timeout on markPendingTimerReset until handleShieldDismissed", async () => {
    const { result } = await renderHook(() =>
      useExamSession(
        makeConfig({
          initSession: () => makeInit({ timeLimitSec: 90, remainingSec: 90 }),
        })
      )
    );

    await act(async () => {
      result.current.markPendingTimerReset();
      jest.advanceTimersByTime(45_000);
    });
    expect(result.current.answers).toHaveLength(0);
    expect(result.current.evaluation).toBeNull();

    await act(async () => {
      jest.advanceTimersByTime(46_000);
    });
    expect(result.current.evaluation?.passed).toBe(false);
    expect(result.current.abortReason).toBe("De tijd voor deze toets is verlopen.");
  });

  it("does not reset the 30s question clock on handleShieldDismissed without prior replacement", async () => {
    const { result } = await renderHook(() => useExamSession(makeConfig()));

    await act(async () => {
      jest.advanceTimersByTime(20_000);
      result.current.handleShieldDismissed();
      jest.advanceTimersByTime(11_000);
    });

    expect(result.current.answers).toHaveLength(1);
    expect(result.current.answers[0]).toMatchObject({ timedOut: true, isCorrect: false });
  });

  it("triggers zero React re-renders per second while counting down", async () => {
    let renders = 0;
    await renderHook(() => {
      renders += 1;
      return useExamSession(makeConfig({ initSession: () => makeInit({ timeLimitSec: 60 }) }));
    });
    const rendersAfterMount = renders;

    await act(async () => {
      jest.advanceTimersByTime(10_000);
    });

    expect(renders).toBe(rendersAfterMount);
  });

  it.each([
    ["passed", true, ["record", "end:true:exam"]],
    ["failed", false, ["record", "signal:false"]],
  ])("signals a %s exam once, after recording it", async (_label, isCorrect, expected) => {
    const order: string[] = [];
    jest.mocked(signalSessionEnd).mockImplementation((passed) => order.push(`signal:${passed}`));
    jest
      .mocked(endSession)
      .mockImplementation((earned, kind) => order.push(`end:${earned}:${kind}`));
    const persistOutcome = jest.fn(async () => {
      await Promise.resolve();
      order.push("record");
    });
    const { result } = await renderHook(() => useExamSession(makeConfig({ persistOutcome })));
    await act(async () => result.current.submitAnswer(isCorrect));
    expect(order).toEqual([]);
    await act(async () => result.current.submitAnswer(isCorrect));
    expect(order).toEqual(expected);
  });

  it("still signals the result when it cannot be stored", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    const persistOutcome = jest.fn().mockRejectedValue(new Error("db write error"));
    const { result } = await renderHook(() => useExamSession(makeConfig({ persistOutcome })));
    await act(async () => result.current.submitAnswer(true));
    await act(async () => result.current.submitAnswer(true));
    expect(jest.mocked(endSession).mock.calls).toEqual([[true, "exam"]]);
    warnSpy.mockRestore();
  });
});
