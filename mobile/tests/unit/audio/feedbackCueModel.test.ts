import { canPlayCue, resolveCorrectCue } from "../../../src/engine/feedbackCueModel";

describe("feedbackCueModel", () => {
  test("the pitch rises with the number of correct answers in a row", () => {
    const steps = Array.from({ length: 10 }, (_, idx) => resolveCorrectCue(idx + 1).slice(-1));
    expect(steps.join("")).toBe("1122333444");
  });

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
