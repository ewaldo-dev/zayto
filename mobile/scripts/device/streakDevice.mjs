import path from "node:path";
import { learnFromIntro, pickLearnedOption } from "./scriptLessonAnswers.mjs";
import { findUiTarget } from "./uiDump.mjs";

const LEVEL_UP_CONTINUE = /^level-up-continue-btn$/;
const STREAK_CONTINUE = /^streak-moment-continue-btn$/;
const COVERS = [LEVEL_UP_CONTINUE, STREAK_CONTINUE];
const LAST_STEP = /^Bekijk resultaat$/;
const NEXT_STEP = /^(Volgende|Oefen nu|Start les|Kan nu niet schrijven)$/;
const NEXT_CARD = /^Volgende$/;
const OPTION = /^(script|quiz)-option-\d$/;

/** Every phone of the plan at 480 dpi: the small default, and the narrowest one. */
export const SMALL_PHONE = { size: "1080x1920", fontScale: 1 };
export const NARROW_LARGE_TEXT = { size: "960x1704", fontScale: 2 };

/** Adds the steps of the streak screen (ZAY-119) to the reminder device `t`. */
export function createStreakDevice(t, { shotDir }) {
  const { device } = t;
  const readDue = () =>
    device.query(
      "SELECT w.translation_nl FROM srs_cards c JOIN words w ON w.id = c.item_id " +
        `WHERE c.repetitions > 0 AND c.next_review_at <= ${t.clock.nowMs()} ` +
        "ORDER BY c.next_review_at LIMIT 1"
    );

  const s = {
    ...t,

    /** Only while the app is closed: Android rebuilds the screen after a change. */
    setDisplay({ size, fontScale }) {
      device.shell(`wm size ${size}; wm density 480`);
      device.shell(`settings put system font_scale ${fontScale}`);
    },

    resetDisplay() {
      device.shell("wm size reset; wm density reset; settings put system font_scale 1.0");
    },

    scrollDown: () => device.shell("input swipe 480 1300 480 400 300"),

    shot: (name) => t.screenshot(path.join(shotDir, `${name}.png`)),

    /**
     * Plays a script lesson with only right answers, until something covers its result or
     * `maxAnswers` are given.
     */
    async playScriptLesson(lessonId, { maxAnswers = Infinity } = {}) {
      const learned = new Map();
      let answers = 0;
      t.openLink(`zayto://alphabet/lesson/${lessonId}`);
      await t.tapOn([/^Stil oefenen$/]);
      for (let step = 0; step < 80; step += 1) {
        await t.waitForNode([...COVERS, LAST_STEP, NEXT_STEP, OPTION]);
        const nodes = t.readNodes();
        if (findUiTarget(nodes, COVERS)) return;
        learnFromIntro(nodes, learned);
        const button = findUiTarget(nodes, [LAST_STEP, NEXT_STEP]);
        const target = button ?? pickLearnedOption(nodes, learned);
        if (!target) throw new Error(`No answer known for: ${nodes.map((n) => n.text).join("|")}`);
        t.tap(target);
        if (!button) answers += 1;
        if (answers >= maxAnswers) {
          await t.waitForNode([NEXT_STEP]);
          return;
        }
      }
      throw new Error("The script lesson did not end within 80 steps.");
    },

    /** Opens the one due card on Start and answers it; the last button stays on screen. */
    async answerCard({ isRight = true } = {}) {
      const translation = readDue();
      await t.tapOn([/^Herhaal 1 kaart/]);
      await t.waitForNode([OPTION]);
      await s.chooseOption(translation, isRight);
      return translation;
    },

    /** Large text can push an option below the edge, so this scrolls until it is there. */
    async chooseOption(translation, isRight) {
      for (let swipe = 0; swipe < 4; swipe += 1) {
        const nodes = t.readNodes();
        // The label of a word option is the text element right after its button.
        const option = nodes.find(
          ({ id }, index) =>
            OPTION.test(id) && (nodes[index + 1]?.text === translation) === isRight
        );
        if (option) {
          t.tap(option);
          await t.waitForNode([NEXT_CARD]);
          return;
        }
        s.scrollDown();
      }
      throw new Error(`No ${isRight ? "right" : "wrong"} option for "${translation}".`);
    },

    /** Confirms that the session stops halfway; `askToLeave` opens the question. */
    async leaveHalfway(askToLeave = () => t.tapOn([/^Sluiten$/])) {
      await askToLeave();
      await t.tapOn([/^Stoppen$/i]);
    },

    finishRound: () => t.tapOn([NEXT_CARD]),

    async expectStreak(days) {
      await t.waitForText(new RegExp(`^Reeks van ${days} dag(en)?$`));
      await t.waitForNode([STREAK_CONTINUE]);
    },

    /** Closes the streak screen and proves that the result with its streak line lies below it. */
    async continueToResult(days) {
      await t.tapOn([STREAK_CONTINUE]);
      await t.waitForText(/^XP$/);
      const streakLine = new RegExp(`^Vandaag actief, reeks van ${days} dag(en)?$`);
      // With large text the line lies below the edge of the result.
      if (!findUiTarget(t.readNodes(), [streakLine])) s.scrollDown();
      await t.waitForNode([streakLine]);
      s.expectNoStreak();
    },

    closeStreak: () => t.tapOn([STREAK_CONTINUE]),

    continueLevelUp: () => t.tapOn([LEVEL_UP_CONTINUE]),

    expectNoStreak() {
      if (findUiTarget(t.readNodes(), COVERS)) throw new Error("A celebration is still open.");
    },

    readShownOn: () =>
      device.query("SELECT value FROM app_meta WHERE key = 'streak_moment_shown_on'"),

    /** Two quick taps in turn: two at once mix their events, which Android rejects. */
    doubleTap: ({ x, y }) => device.shell(`input tap ${x} ${y}; input tap ${x} ${y}`),

    pressBack: () => device.shell("input keyevent BACK"),
  };
  return s;
}
