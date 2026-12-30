import { dailyEpochs, toEpochMs } from "./deviceClock.mjs";

/**
 * End-to-end scenarios for practice reminders (ADR-023). Every scenario starts on Wednesday
 * 24 March 2027 in Amsterdam, so the texts are fixed and the clock change of 28 March falls
 * within the 14 planned days.
 */
const START = "2027-03-24 19:00";
const TODAY = toEpochMs("2027-03-24 20:30");
const TOMORROW = toEpochMs("2027-03-25 20:30");
const FROM_TODAY = dailyEpochs("2027-03-24 20:30", 14);
const FROM_TOMORROW = FROM_TODAY.slice(1);

const NEW_YORK = "America/New_York";
const IN_NEW_YORK = dailyEpochs("2027-03-24 20:30", 14, { timeZone: NEW_YORK });

/** At the start it is already 25 March, 03:00 in Tokyo; that day began at 16:00 in Amsterdam. */
const TOKYO = "Asia/Tokyo";
const IN_TOKYO = dailyEpochs("2027-03-25 20:30", 14, { timeZone: TOKYO });

const TEXT_TODAY = "Je ziet ze vaker dan je denkt.";
const TEXT_TOMORROW = "Van klank naar letter.";

const SAVE_OFFER = /^Bewaar je voortgang$/;
const BLOCKED = /Uitgeschakeld in toestelinstellingen/;

/** Presets count as practice on their own day, so they are seeded as if reached yesterday. */
const YESTERDAY_MS = toEpochMs("2027-03-23 19:00");
const seed = (preset, practice) => ({
  name: practice ? `${preset}-${practice}` : `${preset}-yesterday`,
  preset,
  nowMs: YESTERDAY_MS,
  ...(practice ? { practice: { kind: practice, atMs: toEpochMs("2027-03-24 10:00") } } : {}),
});

const SCRIPT = seed("reminder_script");
const SUNDAY = seed("reminder_sunday");
const WORDS_DUE = seed("reminder_words_due");
const EXAM_NEXT = seed("reminder_exam_next");
const SECOND_OFFER = seed("reminder_second_offer");
const HIDDEN_PRACTICE = ["exam_dialogue", "repeated_story", "spoken_word"].map((kind) =>
  seed("reminder_script", kind)
);
const [PRACTICED_TODAY] = HIDDEN_PRACTICE;

function assertEqual(actual, expected, label) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
    );
  }
}

/** Planned from today with the app closed: the start of most delivery scenarios. */
async function startPlanned(t, seedSpec = SCRIPT, expected = FROM_TODAY) {
  await t.prepare({ seed: seedSpec.name, at: START });
  await t.openApp();
  await t.expectScheduled(expected);
  await t.closeApp();
}

async function expectTodayDelivered(t) {
  await t.jumpPast(TODAY);
  const [reminder] = await t.expectPosted([TODAY]);
  assertEqual(reminder.title, TEXT_TODAY, "Reminder title");
  return reminder;
}

export const REMINDER_SCENARIOS = [
  {
    name: "full-flow",
    seeds: [],
    async run(t) {
      t.forceStop();
      t.clearApp();
      t.clock.set(START);
      await t.openApp({ expect: /Akkoord en doorgaan/ });
      t.maestro("onboarding");
      await t.playRound();
      t.maestro("offer-answer", { ANSWER: "allow" });
      assertEqual(t.readReminderState()?.preset, "evening", "Stored choice");
      await t.expectScheduled(FROM_TOMORROW);
      await t.closeApp();

      await t.jumpToSilence(TODAY);
      t.clock.setEpoch(TOMORROW - 60 * 1000);
      await t.expectSilence();
      await t.jumpPast(TOMORROW);
      const [reminder] = await t.expectPosted([TOMORROW]);
      assertEqual(reminder.title, TEXT_TOMORROW, "Reminder title");
      // The letter of yesterday is due, so the review session comes before the first lesson.
      t.tapReminder(reminder.title, "Welke (klank hoort|Serto-letter).*");

      t.forceStop();
      await t.openApp();
      await t.playRound();
      await t.waitForText(SAVE_OFFER);
    },
  },
  {
    name: "offer-refused",
    seeds: [SECOND_OFFER],
    async run(t) {
      await t.prepare({ seed: SECOND_OFFER.name, at: START, permission: "unasked" });
      await t.openApp();
      await t.playRound();
      t.maestro("offer-answer", { ANSWER: "deny" });
      const state = t.readReminderState();
      assertEqual([state.preset, state.isOfferClosed], ["off", true], "State after refusal");
      await t.expectScheduled([]);
      await t.playRound();
      await t.waitForText(SAVE_OFFER);
    },
  },
  {
    name: "second-offer-later",
    seeds: [SECOND_OFFER],
    async run(t) {
      await t.prepare({ seed: SECOND_OFFER.name, at: START, permission: "unasked" });
      await t.openApp();
      await t.playRound();
      t.maestro("offer-answer", { ANSWER: "later" });
      assertEqual(t.readReminderState().offerCount, 2, "Offer count");
      await t.expectScheduled([]);
      await t.playRound();
      await t.waitForText(SAVE_OFFER);
    },
  },
  {
    name: "half-session",
    seeds: [SCRIPT],
    async run(t) {
      await t.prepare({ seed: SCRIPT.name, at: START });
      await t.openApp();
      await t.expectScheduled(FROM_TODAY);
      t.maestro("half-round");
      await t.expectScheduled(FROM_TOMORROW);
      await t.closeApp();
      await t.jumpToSilence(TODAY);
      await t.jumpPast(TOMORROW);
      await t.expectPosted([TOMORROW]);
    },
  },
  ...HIDDEN_PRACTICE.map((spec) => ({
    name: `practiced-${spec.practice.kind.replace("_", "-")}`,
    seeds: [spec],
    async run(t) {
      await startPlanned(t, spec, FROM_TOMORROW);
      await t.jumpToSilence(TODAY);
    },
  })),
  {
    name: "app-in-front",
    seeds: [SCRIPT],
    async run(t) {
      await t.prepare({ seed: SCRIPT.name, at: START });
      await t.openApp();
      await t.expectScheduled(FROM_TODAY);
      await t.jumpPast(TODAY);
      await t.expectSilence();
    },
  },
  {
    name: "change-time",
    seeds: [SCRIPT],
    async run(t) {
      await t.prepare({ seed: SCRIPT.name, at: START });
      await t.openApp();
      await t.expectScheduled(FROM_TODAY);
      t.maestro("settings", { CHOICE: "Elke namiddag.*", EXPECT: "Elke namiddag rond 16:30" });
      await t.expectScheduled(dailyEpochs("2027-03-25 16:30", 14));
      t.maestro("settings", { CHOICE: "Uit", EXPECT: "Uit" });
      await t.expectScheduled([]);
    },
  },
  {
    name: "sunday-and-clock-change",
    seeds: [SUNDAY],
    async run(t) {
      // The clocks go forward in the night before the first of these Sundays.
      const sundays = dailyEpochs("2027-03-28 16:30", 2, { stepDays: 7 });
      await startPlanned(t, SUNDAY, sundays);
      await t.jumpPast(sundays[0]);
      const [first] = await t.expectPosted([sundays[0]]);
      assertEqual(first.title, TEXT_TOMORROW, "First Sunday");
    },
  },
  {
    name: "stops-after-two-weeks",
    seeds: [SCRIPT],
    async run(t) {
      await startPlanned(t);
      for (const epoch of FROM_TODAY) await t.jumpPast(epoch);
      await t.expectPosted(FROM_TODAY);
      await t.expectScheduled([]);
      t.clock.set("2027-04-10 22:00");
      await t.expectSilence(FROM_TODAY);
    },
  },
  {
    name: "time-zone-restart",
    seeds: [SCRIPT],
    async run(t) {
      await startPlanned(t);
      t.clock.setTimeZone(NEW_YORK);
      await t.openApp();
      await t.expectScheduled(IN_NEW_YORK);
      await t.closeApp();
      t.clock.set(START);
      await t.openApp();
      await t.expectScheduled(FROM_TODAY);
    },
  },
  {
    // The app stays in memory, like after a flight with the phone in the pocket.
    name: "time-zone-in-memory",
    seeds: [SCRIPT],
    async run(t) {
      await t.prepare({ seed: SCRIPT.name, at: START });
      await t.openApp();
      await t.expectScheduled(FROM_TODAY);
      await t.goHome();
      t.clock.setTimeZone(NEW_YORK);
      await t.openApp();
      await t.expectScheduled(IN_NEW_YORK);
    },
  },
  {
    // Practice at 10:00 in Amsterdam belongs to 24 March, so the new day in Tokyo is still open.
    name: "time-zone-new-day",
    seeds: [PRACTICED_TODAY],
    async run(t) {
      await t.prepare({ seed: PRACTICED_TODAY.name, at: START });
      await t.openApp();
      await t.expectScheduled(FROM_TOMORROW);
      await t.goHome();
      t.clock.setTimeZone(TOKYO);
      await t.openApp();
      await t.expectScheduled(IN_TOKYO);
    },
  },
  {
    name: "app-update",
    seeds: [SCRIPT],
    async run(t) {
      await startPlanned(t);
      t.updateApp();
      await t.expectScheduled(FROM_TODAY);
      await expectTodayDelivered(t);
    },
  },
  {
    name: "force-stop",
    seeds: [SCRIPT],
    async run(t) {
      await startPlanned(t);
      t.forceStop();
      t.clock.set("2027-03-24 21:32");
      await t.expectSilence();
      await t.openApp();
      await t.expectScheduled(dailyEpochs("2027-03-25 20:30", 14));
    },
  },
  {
    name: "permission-off-and-on",
    seeds: [SCRIPT],
    async run(t) {
      await startPlanned(t);
      t.setPermission(false);
      await t.openApp();
      await t.expectScheduled([]);
      t.openLink("zayto://settings");
      await t.waitForText(BLOCKED);
      await t.goHome();
      t.setPermission(true);
      await t.openApp({ expect: /Herinneringen/ });
      await t.expectScheduled(FROM_TODAY);

      await t.toggleChannel(false);
      await t.openApp({ expect: BLOCKED });
      await t.expectScheduled([]);
      await t.toggleChannel(true);
      await t.openApp({ expect: /Herinneringen/ });
      await t.expectScheduled(FROM_TODAY);
    },
  },
  {
    name: "tap-due-words",
    seeds: [WORDS_DUE],
    async run(t) {
      await startPlanned(t, WORDS_DUE);
      await t.jumpPast(TODAY);
      const [reminder] = await t.expectPosted([TODAY]);
      t.tapReminder(reminder.title, "Lees het Serto en kies de vertaling");
    },
  },
  {
    name: "tap-before-exam",
    seeds: [EXAM_NEXT],
    async run(t) {
      await startPlanned(t, EXAM_NEXT);
      const { title } = await expectTodayDelivered(t);
      t.tapReminder(title, "Deel 1: 6.6 lessen voor Fasetoets 1");
    },
  },
  {
    name: "tap-during-lesson",
    seeds: [SCRIPT],
    async run(t) {
      await t.prepare({ seed: SCRIPT.name, at: START });
      await t.openApp();
      await t.expectScheduled(FROM_TODAY);
      // Not the next lesson of this preset, so leaving it would be visible.
      t.openLink("zayto://alphabet/lesson/script_01_letters_a");
      await t.waitForText(/^Je eerste 7 letters$/);
      await t.goHome();
      const { title } = await expectTodayDelivered(t);
      t.tapReminder(title, "Je eerste 7 letters");
    },
  },
  {
    // Last on purpose: the restart takes the most time and nothing depends on it.
    name: "reboot",
    seeds: [SCRIPT],
    async run(t) {
      await startPlanned(t);
      await t.reboot();
      await t.expectScheduled(FROM_TODAY);
      await expectTodayDelivered(t);
    },
  },
];

export const REMINDER_SEEDS = [
  ...new Map(
    REMINDER_SCENARIOS.flatMap(({ seeds }) => seeds).map((spec) => [spec.name, spec])
  ).values(),
];

/** Runs all chosen scenarios, also after a failure, and throws when at least one failed. */
export async function runReminderScenarios({ scenarios, createDevice }) {
  const results = [];
  for (const { name, run } of scenarios) {
    const startedAt = Date.now();
    const t = createDevice(name);
    t.clearEvidence();
    let error = null;
    try {
      await run(t);
    } catch (caught) {
      error = caught instanceof Error ? caught : new Error(String(caught));
      t.saveEvidence();
    }
    const seconds = Math.round((Date.now() - startedAt) / 1000);
    results.push({ name, seconds, error });
    console.log(`[reminders] ${error ? "FAIL" : "ok"} ${name} (${seconds}s)`);
    if (error) console.error(`  ${error.message}`);
  }
  const failed = results.filter(({ error }) => error);
  console.log(`[reminders] ${results.length - failed.length} of ${results.length} passed`);
  if (failed.length > 0) {
    throw new Error(`Failed scenarios: ${failed.map(({ name }) => name).join(", ")}`);
  }
}
