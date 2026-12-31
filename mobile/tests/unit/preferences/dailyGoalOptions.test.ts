import {
  buildDailyGoalOptions,
  DAILY_GOAL_HINT_NL,
  DAILY_GOAL_XP,
  getDailyGoalSummaryNl,
} from "../../../src/core/config/dailyGoalOptions";

describe("dailyGoalOptions", () => {
  test("offers three goals, lightest first, with the XP that the app checks", () => {
    expect(buildDailyGoalOptions().map((option) => DAILY_GOAL_XP[option.goal])).toEqual([
      30, 60, 100,
    ]);
    for (const { goal, subtitleNl } of buildDailyGoalOptions()) {
      expect(subtitleNl).toContain(`(${DAILY_GOAL_XP[goal]}\u00a0XP)`);
    }
  });

  test("promises a number of answers that fits 5 to 10 XP per correct answer", () => {
    for (const { goal, subtitleNl } of buildDailyGoalOptions()) {
      const answers = Number(/(\d+) goede/.exec(subtitleNl)?.[1]);
      expect(answers).toBeGreaterThanOrEqual(Math.ceil(DAILY_GOAL_XP[goal] / 10));
      expect(answers).toBeLessThanOrEqual(Math.ceil(DAILY_GOAL_XP[goal] / 5));
      expect(subtitleNl).toContain("Zo'n ");
    }
  });

  test("summarises the choice and follows the copy rules", () => {
    expect(getDailyGoalSummaryNl("calm")).toBe("Rustig, 30 XP per dag");
    const copy = [DAILY_GOAL_HINT_NL, ...buildDailyGoalOptions().map((o) => o.subtitleNl)].join();
    expect(copy).not.toMatch(/[\u00b7\u2014]|streak/i);
  });
});
