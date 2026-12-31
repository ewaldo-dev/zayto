import { act, renderHook } from "@testing-library/react-native";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { getDb } from "../../../src/db/client";
import { srsCards, words } from "../../../src/db/schema";
import { missedWordsRepository } from "../../../src/core/db/repositories";
import { useMissedWordsPractice } from "../../../src/features/lesson/hooks/useMissedWordsPractice";
import { recordExerciseAttempt } from "../../../src/engine/tracker";

const mockPush = jest.fn();
const mockRouter = { push: mockPush };
let mockReturn: () => void = () => undefined;
let mockFocus: () => void = () => undefined;

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useFocusEffect: (effect: () => void) => {
    mockFocus = effect;
  },
}));
jest.mock("../../../src/hooks/useRefreshOnReturn", () => ({
  useRefreshOnReturn: (refresh: () => void) => {
    mockReturn = refresh;
  },
}));

type TestDb = Awaited<ReturnType<typeof createTestDrizzleDb>>["db"];
const WORD_IDS = Array.from({ length: 12 }, (_, i) => `w_${i}`);
let db: TestDb;
let nowMs: number;
let clock: jest.SpyInstance;

beforeEach(async () => {
  jest.clearAllMocks();
  ({ db } = await createTestDrizzleDb());
  (getDb as unknown as jest.Mock).mockReturnValue(db);
  nowMs = new Date(2026, 5, 10, 12, 0).getTime();
  clock = jest.spyOn(Date, "now").mockImplementation(() => (nowMs += 1));
  db.insert(words)
    .values(
      WORD_IDS.map((id) => ({
        id,
        suraytLat: id,
        suraytLatSearch: id,
        suraytSerto: "x",
        suraytSertoUnvocalized: "x",
        partOfSpeech: "noun",
        translationNl: "x",
        translationEn: "x",
        translationDe: "x",
      }))
    )
    .run();
});

afterEach(() => clock.mockRestore());

const answer = (itemId: string, isCorrect: boolean, isRetry = false) =>
  recordExerciseAttempt({
    itemId,
    skillPillar: "vocabulary",
    isCorrect,
    responseTimeMs: 900,
    isRetry,
  });

/** A lesson in which these words went wrong first and right in the retry. */
async function missInLesson(wordIds: string[]) {
  for (const id of wordIds) {
    await answer(id, false);
    await answer(id, true, true);
  }
  return { wordIds, missedAtMs: Date.now() };
}

const returnFromRound = () =>
  act(async () => {
    mockFocus();
    mockReturn();
  });

describe("mistakes button after a lesson", () => {
  test("offers the missed words and opens exactly those", async () => {
    const missed = await missInLesson(["w_1", "w_2", "w_3"]);
    const { result } = await renderHook(() => useMissedWordsPractice(missed));
    expect(result.current).toMatchObject({ openCount: 3, practicedCount: 0 });
    await act(async () => {
      result.current.openPractice();
      result.current.openPractice();
    });
    expect(mockPush.mock.calls).toEqual([
      [
        {
          pathname: "/review-session",
          params: { mode: "missed", words: "w_1,w_2,w_3", from: "lesson" },
        },
      ],
    ]);
  });

  test("a finished round with everything right is confirmed", async () => {
    const missed = await missInLesson(["w_1", "w_2"]);
    const { result } = await renderHook(() => useMissedWordsPractice(missed));
    ["w_1", "w_2"].forEach((id) => missedWordsRepository.markRecovered(id));
    await returnFromRound();
    expect(result.current).toMatchObject({ openCount: 0, practicedCount: 2 });
  });

  test("a round stopped halfway keeps the button for the rest, and it opens again", async () => {
    const missed = await missInLesson(["w_1", "w_2", "w_3"]);
    const { result } = await renderHook(() => useMissedWordsPractice(missed));
    await act(async () => result.current.openPractice());
    missedWordsRepository.markRecovered("w_2");
    await returnFromRound();
    expect(result.current).toMatchObject({ openCount: 2, practicedCount: 0 });
    await act(async () => result.current.openPractice());
    expect(mockPush.mock.calls[1][0].params.words).toBe("w_1,w_3");
  });

  test("stopping without a good answer, or coming back from the background, changes nothing", async () => {
    const missed = await missInLesson(["w_1", "w_2"]);
    const { result } = await renderHook(() => useMissedWordsPractice(missed));
    await returnFromRound();
    expect(result.current).toMatchObject({ openCount: 2, practicedCount: 0 });
  });

  test("a word recovered earlier today counts again when this lesson went wrong", async () => {
    await missInLesson(["w_1"]);
    missedWordsRepository.markRecovered("w_1");
    const missed = await missInLesson(["w_1"]);
    const { result } = await renderHook(() => useMissedWordsPractice(missed));
    expect(result.current).toMatchObject({ openCount: 1, practicedCount: 0 });
  });

  test("words without a card are neither counted nor opened", async () => {
    const missed = await missInLesson(["w_1", "w_2"]);
    db.update(srsCards).set({ archivedAt: 1 }).run();
    const { result } = await renderHook(() => useMissedWordsPractice(missed));
    expect(result.current).toMatchObject({ openCount: 0, practicedCount: 0 });
    await act(async () => result.current.openPractice());
    expect(mockPush).not.toHaveBeenCalled();
  });

  test("more than ten mistakes promise ten, then the rest", async () => {
    const missed = await missInLesson(WORD_IDS);
    const { result } = await renderHook(() => useMissedWordsPractice(missed));
    expect(result.current.openCount).toBe(10);
    await act(async () => result.current.openPractice());
    const opened = mockPush.mock.calls[0][0].params.words.split(",");
    expect(opened).toHaveLength(10);
    opened.forEach((id: string) => missedWordsRepository.markRecovered(id));
    await returnFromRound();
    expect(result.current).toMatchObject({ openCount: 2, practicedCount: 0 });
  });

  test("nothing is offered while the lesson runs; a finished one is read at once", async () => {
    const missed = await missInLesson(["w_1"]);
    const { result, rerender } = await renderHook(
      (props: { missed: typeof missed | null }) => useMissedWordsPractice(props.missed),
      { initialProps: { missed: null as typeof missed | null } }
    );
    expect(result.current.openCount).toBe(0);
    await rerender({ missed });
    expect(result.current.openCount).toBe(1);
  });
});
