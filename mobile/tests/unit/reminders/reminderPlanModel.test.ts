import {
  buildReminderPlan,
  ReminderPlanInput,
} from "../../../src/features/reminders/model/reminderPlanModel";
import {
  SCRIPT_REMINDERS_NL,
  WORD_REMINDERS_NL,
} from "../../../src/features/reminders/model/reminderMessages";

const SPEAKING_TITLE = "Eerst even zonder publiek.";

/** Tuesday 29 December 2026, 10:00 local time. */
function plan(overrides: Partial<ReminderPlanInput> = {}) {
  return buildReminderPlan({
    preset: "evening",
    now: new Date(2026, 11, 29, 10, 0),
    hasPracticedToday: false,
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

  test("gives another time on the same day its own id", () => {
    const [evening] = plan();
    const [afternoon] = plan({ preset: "afternoon" });
    expect(afternoon.date.toDateString()).toBe(evening.date.toDateString());
    expect(afternoon.id).not.toBe(evening.id);
  });

  test("skips today after practice or once the time has passed", () => {
    expect(plan()[0].date.getDate()).toBe(29);
    expect(plan({ hasPracticedToday: true })[0].date.getDate()).toBe(30);
    const late = plan({ now: new Date(2026, 11, 29, 20, 30) });
    expect(late[0].date.getDate()).toBe(30);
    expect(late.at(-1)?.date).toEqual(new Date(2027, 0, 12, 20, 30));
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
    for (const { title, body } of all) expect(`${title}${body}`).not.toMatch(/[\u2014\u00b7]/);
  });
});
