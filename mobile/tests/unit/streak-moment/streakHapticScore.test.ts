import {
  resolveStillCue,
  resolveStreakHapticScore,
  takeDueCue,
} from "../../../src/features/streak-moment/model/streakHapticScore";
import type { StreakMomentKind } from "../../../src/features/streak-moment/model/streakMomentModel";

const KINDS: StreakMomentKind[] = ["first", "return", "milestone", "daily"];

/** Cues of one full run of the clock, with the time of the frame that gave them. */
function playScore(kind: StreakMomentKind, frameMs: number, endMs = 3000) {
  const score = resolveStreakHapticScore(kind);
  const given: [string, number][] = [];
  let previous: number | null = null;
  for (let at = 0; at <= endMs; at += frameMs) {
    const cue = takeDueCue(score, previous, at);
    if (cue) given.push([cue, at]);
    previous = at;
  }
  return given;
}

describe("streak haptic score", () => {
  test("follows the leaf, the check, and the landing of a milestone", () => {
    const full = [
      { at: 1580, cue: "leaf" },
      { at: 2500, cue: "check" },
    ];
    expect(resolveStreakHapticScore("first")).toEqual(full);
    expect(resolveStreakHapticScore("return")).toEqual(full);
    expect(resolveStreakHapticScore("milestone")).toEqual([
      ...full,
      { at: 2850, cue: "milestone" },
    ]);
    expect(resolveStreakHapticScore("daily")).toEqual([
      { at: 750, cue: "leaf" },
      { at: 1450, cue: "check" },
    ]);
  });

  test.each(KINDS)("%s leaves at least 250 ms between two pulses", (kind) => {
    const times = resolveStreakHapticScore(kind).map(({ at }) => at);
    times.slice(1).forEach((at, index) => expect(at - times[index]).toBeGreaterThanOrEqual(250));
  });

  describe.each([1000 / 120, 16, 33])("with frames of %d ms", (frameMs) => {
    test.each(KINDS)("%s gives every cue once, in order, within a frame", (kind) => {
      const score = resolveStreakHapticScore(kind);
      const given = playScore(kind, frameMs);
      expect(given.map(([cue]) => cue)).toEqual(score.map(({ cue }) => cue));
      given.forEach(([, at], index) => {
        expect(at).toBeGreaterThanOrEqual(score[index].at);
        expect(at - score[index].at).toBeLessThan(frameMs);
      });
    });
  });

  test("frames of 120 ms drop a cue that would come over 80 ms late", () => {
    // Frames at 1680 (100 late), 2520 (20 late), and 2880 (30 late).
    expect(playScore("milestone", 120)).toEqual([
      ["check", 2520],
      ["milestone", 2880],
    ]);
  });

  test("80 ms late still counts, 81 ms does not", () => {
    const score = resolveStreakHapticScore("daily");
    expect(takeDueCue(score, 700, 830)).toBe("leaf");
    expect(takeDueCue(score, 700, 831)).toBeNull();
  });

  test("a frame exactly on a cue gives it once", () => {
    const score = resolveStreakHapticScore("daily");
    expect(takeDueCue(score, 740, 750)).toBe("leaf");
    expect(takeDueCue(score, 750, 766)).toBeNull();
  });

  test("a stalled screen gives at most the one cue that is still fresh", () => {
    const score = resolveStreakHapticScore("milestone");
    expect(takeDueCue(score, 1500, 2900)).toBe("milestone");
    expect(takeDueCue(score, 1500, 3000)).toBeNull();
  });

  test("the first reading and a clock that is set back give nothing", () => {
    const score = resolveStreakHapticScore("daily");
    expect(takeDueCue(score, null, 760)).toBeNull();
    expect(takeDueCue(score, 1900, 750)).toBeNull();
  });

  test("the still end pose has one pulse", () => {
    expect(KINDS.map(resolveStillCue)).toEqual(["check", "check", "milestone", "check"]);
  });
});
