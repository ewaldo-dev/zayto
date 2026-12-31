import {
  buildReminderPlan,
  hasReminderTimePassedToday,
  ReminderPlanInput,
} from "../../../src/features/reminders/model/reminderPlanModel";
import {
  GOAL_REMINDER_BODIES_NL,
  SCRIPT_REMINDERS_NL,
  WORD_REMINDERS_NL,
} from "../../../src/features/reminders/model/reminderMessages";

const SPEAKING_TITLE = "Eerst even zonder publiek.";

/** Tuesday 29 December 2026, 10:00 local time. */
function plan(overrides: Partial<ReminderPlanInput> = {}) {
  return buildReminderPlan({
    preset: "evening",
    now: new Date(2026, 11, 29, 10, 0),
    todayXp: 0,
    dailyGoalXp: 30,
    hasLearnedWords: true,
    isSpeakingEnabled: true,
    ...overrides,
  });
}

describe("reminderPlanModel", () => {
  test("plans nothing when reminders are off", () => {
    expect(plan({ preset: "off" })).toEqual([]);
  });

  test.each([
    ["afternoon", 16, 14],
    ["evening", 20, 14],
    ["sunday", 16, 2],
  ] as const)("%s plans the right time within 14 days", (preset, hour, count) => {
    const reminders = plan({ preset });
    expect(reminders).toHaveLength(count);
    expect(new Set(reminders.map((r) => r.id)).size).toBe(count);
    for (const { date } of reminders) {
      expect([date.getHours(), date.getMinutes()]).toEqual([hour, 30]);
      if (preset === "sunday") expect(date.getDay()).toBe(0);
    }
  });

  test("skips a quiet day, but only that day", () => {
    expect(plan({ quietDateIso: "2026-12-29" })[0].date.getDate()).toBe(30);
    expect(plan({ quietDateIso: "2026-12-28" })).toEqual(plan());
  });

  // 27 December 2026 is a Sunday.
  test.each([
    ["before its time", "afternoon", 26, [29, 16, 29], false],
    ["at its time", "afternoon", 26, [29, 16, 30], true],
    ["chosen after its time", "afternoon", 29, [29, 17, 1], false],
    ["on a Sunday", "sunday", 26, [27, 17, 0], true],
    ["on another day than Sunday", "sunday", 26, [29, 17, 0], false],
    ["while off", "off", 26, [29, 23, 0], false],
  ] as const)("knows if today's time has passed: %s", (_label, preset, since, now, expected) => {
    const sinceMs = new Date(2026, 11, since, 17, 0).getTime();
    const [day, hour, minute] = now;
    const at = new Date(2026, 11, day, hour, minute);
    expect(hasReminderTimePassedToday(preset, sinceMs, at)).toBe(expected);
  });

  test("gives another time on the same day its own id", () => {
    const [evening] = plan();
    const [afternoon] = plan({ preset: "afternoon" });
    expect(afternoon.date.toDateString()).toBe(evening.date.toDateString());
    expect(afternoon.id).not.toBe(evening.id);
  });

  test.each([
    [0, 30, 29],
    [29, 30, 29],
    [30, 30, 30],
    [30, 60, 29],
    [75, 60, 30],
  ])("%i of %i XP today: the first reminder is on day %i", (todayXp, dailyGoalXp, day) => {
    expect(plan({ todayXp, dailyGoalXp })[0].date.getDate()).toBe(day);
  });

  test("keeps today after its time until the goal is reached, plus 14 coming days", () => {
    const now = new Date(2026, 11, 29, 20, 35);
    const open = plan({ now });
    expect(open).toHaveLength(15);
    expect(open[0].id).toBe(plan()[0].id);
    expect(open.at(-1)?.date).toEqual(new Date(2027, 0, 12, 20, 30));
    const reached = plan({ now, todayXp: 30 });
    expect(reached).toHaveLength(14);
    expect(reached[0].date.getDate()).toBe(30);
  });

  test.each([
    [15, 30, "Nog 15 XP tot je dagdoel."],
    [20, 30, "Nog 10 XP tot je dagdoel."],
    [30, 60, "Nog 30 XP tot je dagdoel."],
    [40, 60, "Nog 20 XP tot je dagdoel."],
    [50, 100, "Nog 50 XP tot je dagdoel."],
  ])("from half the goal, %i of %i XP, only today says what is left", (todayXp, goal, title) => {
    const [today, ...later] = plan({ todayXp, dailyGoalXp: goal });
    expect(today.title).toBe(title);
    expect(GOAL_REMINDER_BODIES_NL).toContain(today.body);
    expect(later).toEqual(plan().slice(1));
  });

  test.each([
    [14, 30],
    [29, 60],
    [49, 100],
  ])("below half the goal, %i of %i XP, keeps the usual text", (todayXp, dailyGoalXp) => {
    expect(plan({ todayXp, dailyGoalXp })).toEqual(plan());
  });

  test("rotates the goal text per day, and per week on Sundays", () => {
    const bodyOn = (day: number, preset: "evening" | "sunday" = "evening") =>
      plan({ preset, now: new Date(2027, 0, day, 10, 0), todayXp: 20 })[0].body;
    expect(new Set([4, 5, 6].map((day) => bodyOn(day)))).toEqual(new Set(GOAL_REMINDER_BODIES_NL));
    expect(bodyOn(4)).toBe(bodyOn(4));
    expect(new Set([3, 10, 17].map((day) => bodyOn(day, "sunday"))).size).toBe(3);
  });

  test("keeps the local time and one reminder per day across the clock change", () => {
    const reminders = plan({ now: new Date(2027, 2, 20, 10, 0) });
    expect(reminders).toHaveLength(14);
    expect(reminders.every(({ date }) => date.getHours() === 20)).toBe(true);
    expect(new Set(reminders.map(({ date }) => date.toDateString())).size).toBe(14);
  });

  test("never promises words before a word was learned", () => {
    const titles = plan({ hasLearnedWords: false }).map((r) => r.title);
    expect(new Set(titles)).toEqual(new Set(SCRIPT_REMINDERS_NL.map((m) => m.title)));
  });

  test("uses the speaking text only while speaking is on", () => {
    expect(new Set(plan().map((r) => r.title)).size).toBe(WORD_REMINDERS_NL.length);
    expect(plan().map((r) => r.title)).toContain(SPEAKING_TITLE);
    expect(plan({ isSpeakingEnabled: false }).map((r) => r.title)).not.toContain(SPEAKING_TITLE);
  });

  test("changes the text every Sunday, also with seven texts", () => {
    const [first, second] = plan({ preset: "sunday", isSpeakingEnabled: false });
    expect(first.title).not.toBe(second.title);
  });

  test("offers 12 texts without em dashes or middle dots", () => {
    const all = [...SCRIPT_REMINDERS_NL, ...WORD_REMINDERS_NL];
    expect(all).toHaveLength(12);
    const texts = [...all.map(({ title, body }) => title + body), ...GOAL_REMINDER_BODIES_NL];
    for (const text of texts) expect(text).not.toMatch(/[\u2014\u00b7]/);
  });
});
