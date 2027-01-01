import { toEpochMs } from "./deviceClock.mjs";
import { NARROW_LARGE_TEXT, SMALL_PHONE } from "./streakDevice.mjs";

/**
 * End-to-end scenarios for the streak screen (ADR-026). The order on every day is level-up,
 * streak, result, and then at most one offer. All start on Wednesday 24 March 2027.
 */
const START = "2027-03-24 19:00";
const TODAY = "2027-03-24";
const LATE = "2027-03-24 23:58";

const seed = (preset, at = START) => ({
  name: `${preset}-${at.replace(/\D/g, "")}`,
  preset,
  nowMs: toEpochMs(at),
});
const EMPTY = seed("fresh_onboarded");
const LEVEL_UP = seed("level_up_ready", "2027-03-23 19:00");
const DAY_5 = seed("streak_day_5");
const DAY_5_LATE = seed("streak_day_5", LATE);

function assertEqual(actual, expected, label) {
  if (actual !== expected) throw new Error(`${label}: expected "${expected}", got "${actual}"`);
}

async function open(s, { name }, { at = START, display = SMALL_PHONE, expect = /Leerpad/ } = {}) {
  s.setDisplay(display);
  await s.prepare({ seed: name, at });
  await s.openApp({ expect });
}

/** One right card, the streak screen, and the result below it. */
function dayScenario(name, preset, days, options = {}) {
  const spec = seed(preset);
  return {
    name,
    seeds: [spec],
    async run(s) {
      await open(s, spec, options);
      await s.answerCard();
      await s.finishRound();
      await s.expectStreak(days);
      assertEqual(s.readShownOn(), TODAY, "Stored day");
      s.shot(`${name}-1-streak`);
      if (options.display) {
        s.scrollDown();
        s.shot(`${name}-1-streak-scrolled`);
      }
      await s.continueToResult(days);
      s.shot(`${name}-2-result`);
    },
  };
}

export const STREAK_SCENARIOS = [
  {
    // A real first lesson: 90 XP make level 2, and the reminder is the only offer.
    name: "first-lesson",
    seeds: [EMPTY],
    async run(s) {
      await open(s, EMPTY);
      await s.playScriptLesson("script_01_letters_a");
      await s.waitForText(/^Niveau 2$/);
      assertEqual(s.readShownOn(), "", "Stored day below the level-up");
      s.shot("first-lesson-1-level-up");
      await s.continueLevelUp();
      await s.expectStreak(1);
      s.shot("first-lesson-2-streak");
      await s.continueToResult(1);
      s.shot("first-lesson-3-result");
      await s.tapOn([/^Volgende: /]);
      await s.waitForText(/^Zal ik je af en toe herinneren\?$/);
      s.shot("first-lesson-4-reminder");
      await s.tapOn([/^reminder-offer-later$/]);
      // No second offer: the next lesson opens, and the exam level waits for a later session.
      await s.waitForText(/^Start les$/);

      await s.closeApp();
      s.clock.set("2027-03-25 19:00");
      await s.openApp();
      await s.playRound();
      await s.waitForText(/^Kies je toetsnorm$/);
      s.shot("first-lesson-5-exam-level-next-day");
      await s.tapOn([/^exam-level-offer-continue$/]);
      await s.playRound();
      await s.waitForText(/^Bewaar je voortgang$/);
    },
  },
  {
    // On a later day too, the level-up comes before the streak.
    name: "level-up-later-day",
    seeds: [LEVEL_UP],
    async run(s) {
      await open(s, LEVEL_UP);
      await s.playScriptLesson("script_01_letters_a");
      await s.waitForText(/^Niveau 2$/);
      await s.continueLevelUp();
      await s.expectStreak(4);
      await s.continueToResult(4);
    },
  },
  dayScenario("day-1", "streak_day_1", 1),
  dayScenario("day-5", "streak_day_5", 5),
  dayScenario("rest-day", "streak_rest_day", 6),
  dayScenario("after-break", "streak_after_break", 1),
  dayScenario("day-7", "streak_milestone", 7),
  dayScenario("day-365", "streak_long", 365),
  dayScenario("day-1-large-text", "streak_day_1", 1, { display: NARROW_LARGE_TEXT }),
  dayScenario("day-365-large-text", "streak_long", 365, { display: NARROW_LARGE_TEXT }),
  {
    name: "only-wrong",
    seeds: [DAY_5],
    async run(s) {
      await open(s, DAY_5);
      const translation = await s.answerCard({ isRight: false });
      await s.finishRound();
      // The card comes back until the round gives up on it.
      for (let retry = 0; retry < 6; retry += 1) {
        const { id } = await s.waitForNode([/^quiz-option-0$/, /^Klaar$/]);
        if (id !== "quiz-option-0") break;
        await s.chooseOption(translation, false);
        await s.finishRound();
      }
      await s.waitForText(/^Klaar$/);
      s.expectNoStreak();
      assertEqual(s.readShownOn(), "", "Stored day after only wrong answers");
      s.shot("only-wrong-result");
    },
  },
  {
    // Stopped after one right answer: no result, but the streak and then the reminder.
    name: "half-first-lesson",
    seeds: [EMPTY],
    async run(s) {
      await open(s, EMPTY);
      await s.playScriptLesson("script_01_letters_a", { maxAnswers: 1 });
      await s.leaveHalfway();
      await s.expectStreak(1);
      s.shot("half-first-lesson-1-streak");
      await s.closeStreak();
      await s.waitForText(/^Zal ik je af en toe herinneren\?$/);
      s.shot("half-first-lesson-2-reminder");
      await s.tapOn([/^reminder-offer-later$/]);
      await s.waitForText(/^Leerpad$/);
      s.expectNoStreak();
      s.shot("half-first-lesson-3-start");
    },
  },
  {
    name: "half-review",
    seeds: [DAY_5],
    async run(s) {
      await open(s, DAY_5);
      await s.answerCard();
      await s.leaveHalfway(s.pressBack);
      await s.expectStreak(5);
      s.shot("half-review-1-streak");
      await s.closeStreak();
      await s.waitForText(/^Leerpad$/);
      s.shot("half-review-2-start");
    },
  },
  {
    name: "half-without-right-answer",
    seeds: [DAY_5],
    async run(s) {
      await open(s, DAY_5);
      await s.answerCard({ isRight: false });
      await s.leaveHalfway();
      await s.waitForText(/^Leerpad$/);
      // Longer than the screen waits for the exercise to slide away.
      await new Promise((resolve) => setTimeout(resolve, 2000));
      s.expectNoStreak();
      assertEqual(s.readShownOn(), "", "Stored day after leaving with a wrong answer");
      s.shot("half-without-right-answer-start");
    },
  },
  {
    // Answered before midnight, finished after it: the session belongs to the new day.
    name: "midnight",
    seeds: [DAY_5_LATE],
    async run(s) {
      await open(s, DAY_5_LATE, { at: LATE });
      await s.answerCard();
      s.clock.set("2027-03-25 00:03");
      await s.finishRound();
      await s.expectStreak(6);
      assertEqual(s.readShownOn(), "2027-03-25", "Stored day after midnight");
      s.shot("midnight-streak");
      await s.continueToResult(6);
    },
  },
  {
    name: "close-and-reopen",
    seeds: [DAY_5],
    async run(s) {
      await open(s, DAY_5);
      await s.answerCard();
      await s.finishRound();
      await s.expectStreak(5);
      s.forceStop();
      await s.openApp();
      s.expectNoStreak();
      const closed = await s.playRound();
      assertEqual(closed.join(), "", "Screens over the second result of the day");
    },
  },
  {
    name: "double-tap",
    seeds: [DAY_5],
    async run(s) {
      await open(s, DAY_5);
      await s.answerCard();
      const last = s.readNodes().find(({ text }) => /^Volgende$/.test(text));
      s.doubleTap(last);
      await s.expectStreak(5);
      const leave = s.readNodes().find(({ id }) => id === "streak-moment-continue-btn");
      s.doubleTap(leave);
      // The second tap may not press anything on the result that appears below.
      await s.waitForText(/^Vandaag actief, reeks van 5 dagen$/);
    },
  },
  {
    name: "hardware-back",
    seeds: [DAY_5],
    async run(s) {
      await open(s, DAY_5);
      await s.answerCard();
      await s.finishRound();
      await s.expectStreak(5);
      s.pressBack();
      await s.waitForText(/^Vandaag actief, reeks van 5 dagen$/);
      s.pressBack();
      await s.waitForText(/^Reeks van 5 dagen/);
      s.expectNoStreak();
      s.shot("start-after-practice");
      await s.tapOn([/^nav-tab-stats$/]);
      await s.waitForText(/reeks/i);
      s.shot("voortgang-after-practice");
    },
  },
  {
    name: "start-before-practice",
    seeds: [DAY_5],
    async run(s) {
      await open(s, DAY_5);
      s.shot("start-before-practice");
    },
  },
];

const specs = STREAK_SCENARIOS.flatMap(({ seeds }) => seeds);
export const STREAK_SEEDS = [...new Map(specs.map((spec) => [spec.name, spec])).values()];
