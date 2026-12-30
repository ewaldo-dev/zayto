import { getDb } from "../../src/db/client";
import { useAppStore } from "../../src/store/useAppStore";
import { createTestDrizzleDb } from "./createTestDrizzleDb";

export function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function todayIso(): string {
  return isoDaysAgo(0);
}

// Recording activity schedules a deferred backup. Let it run before Jest tears the suite down.
afterAll(() => new Promise((resolve) => setTimeout(resolve, 100)));

/** Needs `jest.mock` of `src/db/client` with a mocked `getDb` in the test file. */
export async function setupTrackerDb() {
  const { db } = await createTestDrizzleDb();
  jest.mocked(getDb).mockReturnValue(db as never);
  useAppStore.setState({
    totalXp: 0,
    todayXp: 0,
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDateIso: null,
  });
  return db;
}
