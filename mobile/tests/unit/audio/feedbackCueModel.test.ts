import {
  canPlayCue,
  FEEDBACK_CUE_DURATION_MS,
  FEEDBACK_CUE_VOICE_WAIT_MS,
  FeedbackCue,
  resolveCompletionCue,
  resolveCorrectCue,
} from "../../../src/engine/feedbackCueModel";

describe("feedbackCueModel", () => {
  test("the pitch rises with the number of correct answers in a row", () => {
    const steps = Array.from({ length: 10 }, (_, idx) => resolveCorrectCue(idx + 1).slice(-1));
    expect(steps.join("")).toBe("1122333444");
  });

  test("finished steps climb four notes and then start a new phrase", () => {
    const steps = Array.from({ length: 9 }, (_, idx) => resolveCompletionCue(idx + 1));
    expect(steps.map((cue) => cue.slice(-1)).join("")).toBe("123412341");
    expect(steps[0]).toBe("completion-1");
  });

  test.each([
    ["correct-1", 140],
    ["correct-4", 140],
    ["wrong", 60],
    ["completion-1", 140],
    ["completion-4", 140],
    ["complete", 380],
    ["level-up", 660],
  ] as [FeedbackCue, number][])(
    "%s sounds %i ms at most before a word fades it",
    (cue, limitMs) => {
      expect(FEEDBACK_CUE_VOICE_WAIT_MS[cue]).toBeLessThanOrEqual(limitMs);
      expect(FEEDBACK_CUE_VOICE_WAIT_MS[cue]).toBeLessThan(FEEDBACK_CUE_DURATION_MS[cue]);
    }
  );

  test.each([
    ["free to play", {}, true],
    ["sound effects off", { soundEffects: false }, false],
    ["silent practice", { silentMode: true }, false],
    ["spoken audio or a recording", { voiceActive: true }, false],
  ])("%s", (_label, change, expected) => {
    const free = { soundEffects: true, silentMode: false, voiceActive: false };
    expect(canPlayCue({ ...free, ...change })).toBe(expected);
  });
});
