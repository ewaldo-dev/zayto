import { act, renderHook } from "@testing-library/react-native";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
} from "../../../src/core/utils/hapticsUtils";
import { playCue } from "../../../src/engine/feedbackSounds";
import { useQuizStepState } from "../../../src/features/quiz/hooks/useQuizStepState";

jest.mock("../../../src/engine/feedbackSounds", () => ({ playCue: jest.fn() }));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
}));

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (err: unknown) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("useQuizStepState", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("guards double taps synchronously before selectedOptionId can be overwritten", async () => {
    const order: string[] = [];
    const deferred = createDeferred<number>();
    const onAnswerFinalized = jest.fn(() => {
      order.push("sync_finalized");
    });
    const persistAnswer = jest.fn(() => {
      order.push("persist_called");
      return deferred.promise;
    });

    const { result } = await renderHook(() =>
      useQuizStepState({
        hasActiveStep: true,
        onAnswerFinalized,
        persistAnswer,
      })
    );

    await act(async () => {
      const p1 = result.current.handleSelectOption({
        id: "opt_1",
        labelPrimary: "First",
        isCorrect: true,
      });
      const p2 = result.current.handleSelectOption({
        id: "opt_2",
        labelPrimary: "Second",
        isCorrect: false,
      });
      expect(order).toEqual(["sync_finalized", "persist_called"]);
      deferred.resolve(10);
      await Promise.all([p1, p2]);
    });

    expect(onAnswerFinalized).toHaveBeenCalledTimes(1);
    expect(persistAnswer).toHaveBeenCalledTimes(1);
    expect(result.current.selectedOptionId).toBe("opt_1");
    expect(result.current.isLastCorrect).toBe(true);
    expect(result.current.lastEarnedXp).toBe(10);
    expect(result.current.sessionXp).toBe(10);
  });

  test("a right silent check next to a wrong answer is no right answer", async () => {
    const { result } = await renderHook(() =>
      useQuizStepState({ hasActiveStep: true, persistAnswer: async () => 0 })
    );
    await act(async () => result.current.handleCheckAnswered(true));
    await act(async () => result.current.finalizeAnswer(false));
    expect(result.current.hasRightAnswer).toBe(false);
    await act(async () => result.current.resetStepAnswerState());
    await act(async () => result.current.finalizeAnswer(true));
    expect(result.current.hasRightAnswer).toBe(true);
  });

  test("prevents stale lastEarnedXp on next step while keeping same-session XP", async () => {
    const d1 = createDeferred<number>();
    const persistAnswer = jest.fn(() => d1.promise);

    const { result } = await renderHook(() =>
      useQuizStepState({
        hasActiveStep: true,
        persistAnswer,
      })
    );

    let firstPromise!: Promise<void>;
    await act(async () => {
      firstPromise = result.current.handleTileSubmit(true);
    });

    await act(async () => {
      result.current.resetStepAnswerState();
    });

    await act(async () => {
      d1.resolve(12);
      await firstPromise;
    });

    expect(result.current.lastEarnedXp).toBe(0);
    expect(result.current.sessionXp).toBe(12);
  });

  test("discards both lastEarnedXp and sessionXp when resetSessionAnswerState runs", async () => {
    const d1 = createDeferred<number>();
    const persistAnswer = jest.fn(() => d1.promise);

    const { result } = await renderHook(() =>
      useQuizStepState({
        hasActiveStep: true,
        persistAnswer,
      })
    );

    let oldPromise!: Promise<void>;
    await act(async () => {
      oldPromise = result.current.handleTileSubmit(true);
    });

    await act(async () => {
      result.current.resetSessionAnswerState();
    });

    await act(async () => {
      d1.resolve(20);
      await oldPromise;
    });

    expect(result.current.lastEarnedXp).toBe(0);
    expect(result.current.sessionXp).toBe(0);
  });

  test("waitForInFlightAnswer waits for multiple overlapping writes and tolerates rejections", async () => {
    const d1 = createDeferred<number>();
    const d2 = createDeferred<number>();
    let callIdx = 0;
    const persistAnswer = jest.fn(() => {
      callIdx += 1;
      return callIdx === 1 ? d1.promise : d2.promise;
    });

    const { result } = await renderHook(() =>
      useQuizStepState({
        hasActiveStep: true,
        persistAnswer,
      })
    );

    await act(async () => {
      void result.current.handleTileSubmit(true);
      result.current.resetStepAnswerState();
      void result.current.handleTileSubmit(false);
    });

    let waitResolved = false;
    let waitPromise!: Promise<void>;
    await act(async () => {
      waitPromise = result.current.waitForInFlightAnswer().then(() => {
        waitResolved = true;
      });
    });

    expect(waitResolved).toBe(false);

    await act(async () => {
      d1.reject(new Error("transient sqlite error"));
      await Promise.resolve();
    });
    expect(waitResolved).toBe(false);

    await act(async () => {
      d2.resolve(5);
      await waitPromise;
    });

    expect(waitResolved).toBe(true);
    expect(result.current.sessionXp).toBe(5);
  });

  test("formats almost typing note and reports an assisted writing pass", async () => {
    const persistAnswer = jest.fn(async () => 8);

    const { result } = await renderHook(() =>
      useQuizStepState({
        hasActiveStep: true,
        persistAnswer,
      })
    );

    await act(async () => {
      await result.current.handleTypingSubmit({
        isCorrect: true,
        verdict: "almost",
        expectedDisplay: "shlomo",
        userInput: "slomo",
      } as never);
    });

    expect(result.current.feedbackNote).toEqual({
      verdictNl: "Bijna exact!",
      detailNl: "Officiële spelling: shlomo",
    });

    await act(async () => {
      result.current.resetStepAnswerState();
      await result.current.handleWritingComplete({
        passed: true,
        wasAssisted: true,
        score: 85,
        feedbackNl: "Goed gedaan!",
      });
    });

    expect(result.current.feedbackNote).toEqual({
      verdictNl: "Goed gedaan!",
      detailNl: "Score: 85%",
    });

    expect(persistAnswer).toHaveBeenLastCalledWith(
      expect.objectContaining({
        isCorrect: true,
        wasAssisted: true,
      })
    );
  });

  test("uses safe elapsed time when markStepStarted was never called and warns on persist failure", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    const persistAnswer = jest.fn(async () => {
      throw new Error("sqlite busy");
    });

    const { result } = await renderHook(() =>
      useQuizStepState({
        hasActiveStep: true,
        minResponseTimeMs: 300,
        persistAnswer,
      })
    );

    await act(async () => {
      await result.current.handleTileSubmit(true);
    });

    expect(persistAnswer).toHaveBeenCalledWith(
      expect.objectContaining({
        responseTimeMs: 300,
      })
    );
    expect(warnSpy).toHaveBeenCalledWith("Failed to persist quiz answer:", expect.any(Error));
    expect(result.current.lastEarnedXp).toBe(0);
    warnSpy.mockRestore();
  });

  test("keeps handler references stable when callback props change between renders", async () => {
    const { result, rerender } = await renderHook(
      ({ stepTag }: { stepTag: string }) =>
        useQuizStepState({
          hasActiveStep: true,
          onAnswerFinalized: () => {
            void stepTag;
          },
          persistAnswer: async () => (stepTag === "a" ? 5 : 9),
        }),
      { initialProps: { stepTag: "a" } }
    );

    const firstFinalize = result.current.finalizeAnswer;
    const firstSelect = result.current.handleSelectOption;
    const firstTile = result.current.handleTileSubmit;

    await rerender({ stepTag: "b" });

    expect(result.current.finalizeAnswer).toBe(firstFinalize);
    expect(result.current.handleSelectOption).toBe(firstSelect);
    expect(result.current.handleTileSubmit).toBe(firstTile);

    await act(async () => {
      await result.current.handleTileSubmit(true);
    });

    expect(result.current.lastEarnedXp).toBe(9);
  });

  describe("help before the answer", () => {
    const option = { id: "o", labelPrimary: "huis", isCorrect: true };
    type Quiz = ReturnType<typeof useQuizStepState>;

    test.each<[string, (quiz: Quiz) => void, boolean]>([
      ["nothing", () => {}, false],
      ["Latin hint", (quiz) => quiz.revealLatinHint(), true],
      ["autoplay only", (quiz) => quiz.markAudioAutoplayed(), false],
      [
        "replay after autoplay",
        (quiz) => {
          quiz.markAudioAutoplayed();
          quiz.markManualPlay();
        },
        true,
      ],
      ["first play in silent mode", (quiz) => quiz.markManualPlay(), false],
      [
        "second play in silent mode",
        (quiz) => {
          quiz.markManualPlay();
          quiz.markManualPlay();
        },
        true,
      ],
    ])("%s", async (_label, help, wasAssisted) => {
      const persistAnswer = jest.fn(async () => 5);
      const { result } = await renderHook(() =>
        useQuizStepState({ hasActiveStep: true, persistAnswer })
      );
      await act(async () => help(result.current));
      await act(async () => result.current.handleSelectOption(option));
      expect(persistAnswer).toHaveBeenCalledWith(expect.objectContaining({ wasAssisted }));
    });

    test("does not carry over to the next step or session, also when used after answering", async () => {
      const persistAnswer = jest.fn(async () => 5);
      const { result } = await renderHook(() =>
        useQuizStepState({ hasActiveStep: true, persistAnswer })
      );
      for (const reset of ["resetStepAnswerState", "resetSessionAnswerState"] as const) {
        await act(async () => result.current.handleSelectOption(option));
        await act(async () => {
          result.current.revealLatinHint();
          result.current.markManualPlay();
          result.current.markManualPlay();
          result.current[reset]();
        });
      }
      await act(async () => result.current.handleSelectOption(option));
      expect(persistAnswer).toHaveBeenCalledTimes(3);
      for (const call of persistAnswer.mock.calls as unknown[][]) {
        expect(call[0]).toMatchObject({ wasAssisted: false });
      }
    });
  });

  describe("answer feedback", () => {
    const cues = () => jest.mocked(playCue).mock.calls.map(([cue]) => cue);
    const wrong = { id: "o2", labelPrimary: "B", isCorrect: false };
    const right = { id: "o1", labelPrimary: "A", isCorrect: true };

    test("a double tap gives one cue, before the answer is handled further", async () => {
      const onAnswerFinalized = jest.fn();
      const { result } = await renderHook(() =>
        useQuizStepState({ hasActiveStep: true, onAnswerFinalized, persistAnswer: async () => 5 })
      );
      await act(async () => {
        void result.current.handleSelectOption(right);
        void result.current.handleSelectOption(wrong);
      });
      expect(cues()).toEqual(["correct-1"]);
      expect(jest.mocked(playCue).mock.invocationCallOrder[0]).toBeLessThan(
        onAnswerFinalized.mock.invocationCallOrder[0]
      );
    });

    test("the run goes on over steps, stops at a mistake and starts over in a new session", async () => {
      const { result } = await renderHook(() =>
        useQuizStepState({ hasActiveStep: true, persistAnswer: async () => 5 })
      );
      const answer = (isCorrect: boolean) =>
        act(async () => {
          await result.current.handleTileSubmit(isCorrect);
          result.current.resetStepAnswerState();
        });
      for (const isCorrect of [true, true, true, false, true, true, true]) await answer(isCorrect);
      await act(async () => result.current.resetSessionAnswerState());
      await answer(true);
      expect(cues()).toEqual([
        "correct-1",
        "correct-1",
        "correct-2",
        "wrong",
        "correct-1",
        "correct-1",
        "correct-2",
        "correct-1",
      ]);
    });

    test("a wrong answer is a light tap, never the error pattern", async () => {
      const { result } = await renderHook(() =>
        useQuizStepState({ hasActiveStep: true, persistAnswer: async () => 0 })
      );
      await act(async () => result.current.handleSelectOption(wrong));
      expect(triggerNotificationHaptic).not.toHaveBeenCalled();
      expect(jest.mocked(triggerImpactHaptic).mock.calls).toEqual([["light"]]);
    });

    test("writing only sounds, because the check already gave the haptic", async () => {
      const { result } = await renderHook(() =>
        useQuizStepState({ hasActiveStep: true, persistAnswer: async () => 5 })
      );
      await act(async () => result.current.handleWritingComplete({ passed: true }));
      expect(cues()).toEqual(["correct-1"]);
      expect(triggerNotificationHaptic).not.toHaveBeenCalled();
    });

    test("a drawing that was skipped stays silent, because the check already said it", async () => {
      const { result } = await renderHook(() =>
        useQuizStepState({ hasActiveStep: true, persistAnswer: async () => 0 })
      );
      await act(async () => result.current.handleWritingComplete({ passed: false }));
      expect(cues()).toEqual([]);
      expect(triggerImpactHaptic).not.toHaveBeenCalled();
    });

    test("finished steps have their own phrase, which a new session starts again", async () => {
      const { result } = await renderHook(() =>
        useQuizStepState({ hasActiveStep: true, persistAnswer: async () => 0 })
      );
      await act(async () => {
        result.current.completeStep();
        result.current.completeStep();
        result.current.resetSessionAnswerState();
        result.current.completeStep();
      });
      expect(cues()).toEqual(["completion-1", "completion-2", "completion-1"]);
    });

    test("an answer that cannot be saved still gets its feedback", async () => {
      const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
      const { result } = await renderHook(() =>
        useQuizStepState({
          hasActiveStep: true,
          persistAnswer: async () => {
            throw new Error("locked");
          },
        })
      );
      await act(async () => result.current.handleSelectOption(right));
      expect(cues()).toEqual(["correct-1"]);
      warnSpy.mockRestore();
    });
  });
});
