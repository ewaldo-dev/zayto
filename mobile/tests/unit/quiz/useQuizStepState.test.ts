import { act, renderHook } from "@testing-library/react-native";
import { useQuizStepState } from "../../../src/features/quiz/hooks/useQuizStepState";

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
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

  test("formats almost typing note and maps hinted writing pass to explicitRating 2", async () => {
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

    expect(result.current.feedbackNote).toBe("Bijna exact! Officiële spelling: shlomo");

    await act(async () => {
      result.current.resetStepAnswerState();
      await result.current.handleWritingComplete({
        passed: true,
        usedHint: true,
        feedbackNl: "Netjes geschreven",
      });
    });

    expect(persistAnswer).toHaveBeenLastCalledWith(
      expect.objectContaining({
        isCorrect: true,
        explicitRating: 2,
        note: "Netjes geschreven",
      })
    );
  });
});
