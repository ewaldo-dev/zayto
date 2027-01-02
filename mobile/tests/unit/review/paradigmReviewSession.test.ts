import { act, renderHook } from "@testing-library/react-native";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";
import { useReviewSessionController } from "../../../src/features/review/hooks/useReviewSessionController";

const mockRecordParadigmTurn = jest.fn();
const mockRecordExerciseAttempt = jest.fn(async () => ({ xpEarned: 5 }));
const mockLoadReviewBatch = jest.fn();

jest.mock("../../../src/engine/sessionFeedback", () => ({ endSession: jest.fn() }));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
}));
jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: { playPronunciation: jest.fn(), stop: jest.fn() },
}));
jest.mock("../../../src/engine/tracker", () => ({
  recordExerciseAttempt: () => mockRecordExerciseAttempt(),
  recordLessonCompletion: jest.fn(async () => undefined),
  recordParadigmTurn: (params: unknown) => mockRecordParadigmTurn(params),
}));
jest.mock("../../../src/engine/levels", () => ({ resolveRoundBonusXp: () => 0 }));
jest.mock("../../../src/core/db/repositories", () => ({
  missedWordsRepository: { markRecovered: jest.fn() },
  analyticsRepository: {
    countDueWords: () => 0,
    getDueScriptReviewCount: () => 0,
    getDueParadigmReviewCount: () => 0,
  },
}));
jest.mock("../../../src/features/review/model/reviewBatchLoader", () => ({
  loadReviewBatch: () => mockLoadReviewBatch(),
}));

function paradigmGroup(paradigmId: string, size = 2) {
  return Array.from({ length: size }, (_, groupIndex) => ({
    type: "paradigm_review",
    stepKey: `${paradigmId}_${groupIndex}`,
    paradigmId,
    entry: { paradigm: { id: paradigmId }, forms: Array.from({ length: size }) },
    question: {
      skill: groupIndex === 0 ? "recognition" : "production",
      targetForm: { person: `p${groupIndex}` },
    },
    groupIndex,
    groupSize: size,
    isLastInGroup: groupIndex === size - 1,
    repetitions: 1,
    options: [],
  }));
}
const WORD_STEP = {
  type: "serto_tile_build",
  stepKey: "word",
  word: SAMPLE_WORDS[0],
  skillPillar: "serto_reading",
  options: [],
};
const batch = (steps: unknown[]) => ({ steps, wordCount: 0, scriptCount: 0, paradigmCount: 1 });
const RIGHT = {
  isCorrect: true,
  verdict: "exact" as const,
  matchedOtherForm: null,
  matchedOtherTense: null,
};

const openSession = (steps: unknown[]) => {
  mockLoadReviewBatch.mockReturnValue(batch(steps));
  return renderHook(() => useReviewSessionController("due", true));
};
type Session = Awaited<ReturnType<typeof openSession>>["result"];
const answer = (result: Session) =>
  act(async () => result.current.handleParadigmAnswer(RIGHT));
const next = (result: Session) => act(async () => result.current.handleNext());

describe("paradigms in a review round", () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers({ now: 1_000_000 });
    warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockRecordParadigmTurn.mockResolvedValue({ xpEarned: 10, rating: 3 });
  });

  afterEach(() => {
    warn.mockRestore();
    jest.useRealTimers();
  });

  test("a failed save blocks neither the last step nor the exit, and gives no XP", async () => {
    mockRecordParadigmTurn.mockRejectedValue(new Error("disk full"));
    const { result } = await openSession(paradigmGroup("a"));
    await answer(result);
    await next(result);
    await answer(result);

    await expect(result.current.sessionSoFar.waitForAnswers()).resolves.toBeUndefined();
    await next(result);
    expect(result.current.isCompleted).toBe(true);
    expect(result.current.sessionXp).toBe(0);
    expect(warn).toHaveBeenCalled();
  });

  test("waits for every open save, and counts XP only after it", async () => {
    const finish: (() => void)[] = [];
    mockRecordParadigmTurn.mockImplementation(
      () => new Promise((resolve) => finish.push(() => resolve({ xpEarned: 10, rating: 3 })))
    );
    const { result } = await openSession([...paradigmGroup("a"), ...paradigmGroup("b")]);
    for (let i = 0; i < 3; i += 1) {
      await answer(result);
      await next(result);
    }
    await answer(result);
    expect(finish).toHaveLength(2);
    expect(result.current.sessionXp).toBe(0);

    let isDone = false;
    await act(async () => {
      void result.current.sessionSoFar.waitForAnswers().then(() => (isDone = true));
    });
    await act(async () => finish[1]());
    expect(isDone).toBe(false);
    await act(async () => finish[0]());
    expect(isDone).toBe(true);
    expect(result.current.sessionXp).toBe(20);
  });

  test("each paradigm is timed from the moment its first question appears", async () => {
    const { result } = await openSession([...paradigmGroup("a"), ...paradigmGroup("b")]);
    for (const seconds of [20, 5, 7, 3]) {
      jest.setSystemTime(Date.now() + seconds * 1000);
      await answer(result);
      await next(result);
    }
    const times = mockRecordParadigmTurn.mock.calls.map(([turn]) => turn.responseTimeMs);
    expect(times).toEqual([25_000, 10_000]);
  });

  test("XP of a save from an earlier round is not added to the new round", async () => {
    let finish!: () => void;
    mockRecordParadigmTurn.mockImplementation(
      () => new Promise((resolve) => (finish = () => resolve({ xpEarned: 10, rating: 3 })))
    );
    const { result } = await openSession(paradigmGroup("a"));
    await answer(result);
    await next(result);
    await answer(result);
    await act(async () => result.current.startNewRound());
    await act(async () => finish());
    expect(result.current.sessionXp).toBe(0);
  });

  test("the exit message promises only what is stored", async () => {
    const unfinished = "Het rijtje waar je nu mee bezig bent, wordt niet bewaard.";
    const { result } = await openSession([...paradigmGroup("a"), WORD_STEP, ...paradigmGroup("b")]);
    await answer(result);
    expect(result.current.exitMessage).toBe(unfinished);
    await next(result);
    expect(result.current.exitMessage).toBe(unfinished);
    await answer(result);
    expect(result.current.exitMessage).toBe("Je beantwoorde rijtjes blijven bewaard.");
    await next(result);
    await act(async () => result.current.handleTileSubmit(true));
    expect(result.current.exitMessage).toBe("Je beantwoorde woorden en rijtjes blijven bewaard.");
    await next(result);
    await answer(result);
    expect(result.current.exitMessage).toBe(
      `Je beantwoorde woorden en rijtjes blijven bewaard. ${unfinished}`
    );
  });
});
