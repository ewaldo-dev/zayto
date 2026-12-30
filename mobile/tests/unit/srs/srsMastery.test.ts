import {
  countLearnedWords,
  deriveMasteryStatus,
  MasteryStatus,
} from "../../../src/engine/srsMastery";
import { getSrsItemPolicy } from "../../../src/engine/srsItemPolicy";

const DAY_MS = 86_400_000;
const NOW = 1_700_000_000_000;
const WORD = getSrsItemPolicy("word");

function statusOf(
  stability: number,
  daysAgo: number | null,
  pillars: number,
  policy = WORD,
  status: "new" | "learning" | "review" | "mastered" = "review"
): MasteryStatus {
  return deriveMasteryStatus(
    {
      status,
      stability,
      intervalDays: 1,
      lastReviewedAt: daysAgo === null ? null : NOW - daysAgo * DAY_MS,
    },
    pillars,
    policy,
    NOW
  );
}

describe("deriveMasteryStatus", () => {
  test("needs 21 days of stability", () => {
    expect(statusOf(20.99, 0, 3)).toBe("review");
    expect(statusOf(21, 0, 3)).toBe("mastered");
  });

  test("expires once the recall chance drops below 85%", () => {
    expect(statusOf(21, 34, 3)).toBe("mastered");
    expect(statusOf(21, 35, 3)).toBe("review");
    expect(statusOf(21, 35, 2)).toBe("review");
  });

  test("shows a missing pillar as almost mastered", () => {
    expect(statusOf(21, 0, 2)).toBe("almost_mastered");
    expect(statusOf(21, 0, 0)).toBe("almost_mastered");
  });

  test("asks base letters for two pillars, variants and vowels for one", () => {
    const base = getSrsItemPolicy("letter", "base_letter");
    expect(statusOf(30, 0, 1, base)).toBe("almost_mastered");
    expect(statusOf(30, 0, 2, base)).toBe("mastered");
    expect(statusOf(30, 0, 1, getSrsItemPolicy("letter", "variant"))).toBe("mastered");
    expect(statusOf(30, 0, 1, getSrsItemPolicy("vowel"))).toBe("mastered");
  });

  test("keeps new and learning cards as they are", () => {
    expect(statusOf(0, null, 0, WORD, "new")).toBe("new");
    expect(statusOf(30, 0, 3, WORD, "new")).toBe("new");
    expect(statusOf(3, 0, 3, WORD, "learning")).toBe("learning");
  });

  test("never trusts a stored mastered status or an invalid stability", () => {
    expect(statusOf(5, 0, 3, WORD, "mastered")).toBe("review");
    expect(statusOf(NaN, 0, 3)).toBe("review");
  });
});

test("countLearnedWords includes almost mastered words", () => {
  expect(
    countLearnedWords({
      learningCount: 1,
      reviewCount: 2,
      almostMasteredCount: 4,
      masteredCount: 8,
    })
  ).toBe(15);
});
