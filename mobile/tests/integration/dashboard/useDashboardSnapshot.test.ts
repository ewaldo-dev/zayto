import { act, renderHook } from "@testing-library/react-native";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { getDb } from "../../../src/db/client";
import { srsCards, words } from "../../../src/db/schema";
import { missedWordsRepository } from "../../../src/core/db/repositories";
import { recordExerciseAttempt } from "../../../src/engine/tracker";
import { useDashboardSnapshot } from "../../../src/features/dashboard/hooks/useDashboardSnapshot";

let mockReturn: () => void = () => undefined;
jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));
jest.mock("../../../src/hooks/useRefreshOnReturn", () => ({
  useRefreshOnReturn: (refresh: () => void) => {
    mockReturn = refresh;
  },
}));

const DAY_MS = 86_400_000;
let db: Awaited<ReturnType<typeof createTestDrizzleDb>>["db"];
let nowMs: number;
let clock: jest.SpyInstance;

const insertWords = (ids: string[]) =>
  db
    .insert(words)
    .values(
      ids.map((id) => ({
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
const miss = (itemId: string) =>
  recordExerciseAttempt({
    itemId,
    skillPillar: "vocabulary",
    isCorrect: false,
    responseTimeMs: 900,
  });

beforeEach(async () => {
  ({ db } = await createTestDrizzleDb());
  (getDb as unknown as jest.Mock).mockReturnValue(db);
  nowMs = new Date(2026, 5, 10, 12, 0).getTime();
  clock = jest.spyOn(Date, "now").mockImplementation(() => (nowMs += 1));
});

afterEach(() => clock.mockRestore());

test("Start holds the open mistakes and the next planned round only", async () => {
  const missed = Array.from({ length: 12 }, (_, i) => `m_${i}`);
  const due = Array.from({ length: 60 }, (_, i) => `d_${i}`);
  insertWords([...missed, ...due]);
  for (const id of missed) await miss(id);
  db.insert(srsCards)
    .values(
      due.map((itemId) => ({
        itemId,
        status: "review" as const,
        stability: 5,
        difficulty: 5,
        intervalDays: 5,
        repetitions: 3,
        meaningQualified: 1,
        lastReviewedAt: nowMs - 5 * DAY_MS,
        nextReviewAt: nowMs - DAY_MS,
      }))
    )
    .run();

  const { result } = await renderHook(() => useDashboardSnapshot());
  expect(result.current.practice.missedWordIds).toHaveLength(10);
  expect(result.current.practice.reviewCount).toBe(10);
  expect(result.current.practice.reviewLoad).toBeCloseTo(1, 1);
});

test("a recovered word is gone when the learner returns to Start", async () => {
  insertWords(["m_1", "m_2"]);
  await miss("m_1");
  await miss("m_2");
  const { result } = await renderHook(() => useDashboardSnapshot());
  expect(result.current.practice.missedWordIds).toEqual(["m_2", "m_1"]);
  missedWordsRepository.markRecovered("m_1");
  await act(async () => mockReturn());
  expect(result.current.practice.missedWordIds).toEqual(["m_2"]);
});

test("a failing practice query never takes Start down", async () => {
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
  jest.spyOn(missedWordsRepository, "getMissedTodayIds").mockImplementationOnce(() => {
    throw new Error("locked");
  });
  const { result } = await renderHook(() => useDashboardSnapshot());
  expect(result.current.practice).toEqual({ missedWordIds: [], reviewCount: 0, reviewLoad: 0 });
  jest.restoreAllMocks();
});
