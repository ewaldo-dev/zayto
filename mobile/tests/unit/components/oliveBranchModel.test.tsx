import {
  OLD_BRANCH_LEAVES,
  resolveBranchGrowth,
  resolveMascotTimeline,
  resolveStreakTimeline,
  type StreakGrowthKind,
} from "../../../src/components/suryoye-ui/display/oliveBranchModel";
import {
  samplePose,
  sampleTrack,
} from "../../../src/components/suryoye-ui/display/oliveTimelineModel";
import { resolveStreakHapticScore } from "../../../src/features/streak-moment/model/streakHapticScore";

const KINDS: StreakGrowthKind[] = ["first", "return", "milestone", "daily"];

describe("resolveBranchGrowth", () => {
  test.each([
    [1, 1, 0],
    [4, 4, 0],
    [5, 5, 1],
    [14, 14, 2],
    [15, 14, 3],
    [25, 14, 5],
    [365, 14, 5],
  ])("day %i has %i leaves and %i olives", (days, leaves, olives) => {
    expect(resolveBranchGrowth(days)).toEqual({ leaves, olives });
  });

  test("never loses a leaf or an olive as the streak grows", () => {
    let last = resolveBranchGrowth(1);
    for (let days = 2; days <= 1000; days += 1) {
      const next = resolveBranchGrowth(days);
      expect(next.leaves).toBeGreaterThanOrEqual(last.leaves);
      expect(next.olives).toBeGreaterThanOrEqual(last.olives);
      last = next;
    }
  });

  test("the older branch after a break is never bare", () => {
    expect(OLD_BRANCH_LEAVES).toBe(3);
  });
});

describe("streak timeline", () => {
  test.each([
    ["first", 3000],
    ["return", 3000],
    ["milestone", 3000],
    ["daily", 1900],
  ] as const)("%s lasts %i ms and every track ends within it", (kind, duration) => {
    const timeline = resolveStreakTimeline(kind);
    expect(timeline.duration).toBe(duration);
    for (const track of Object.values(timeline.tracks)) {
      const times = track.map(([at]) => at);
      expect(times).toEqual([...times].sort((a, b) => a - b));
      expect(times.at(-1)).toBeLessThanOrEqual(duration);
    }
  });

  test.each(KINDS)("%s tells one thing after the other: leaf, number, check", (kind) => {
    const { leaf, number, check } = resolveStreakTimeline(kind).tracks;
    const startOf = (track: typeof leaf) => track.filter(([, value]) => value === 0).at(-1)?.[0];
    expect(startOf(leaf)).toBeLessThan(startOf(number) as number);
    expect(startOf(number)).toBeLessThan(startOf(check) as number);
    expect([leaf, number, check].map((track) => track.at(-1)?.[1])).toEqual([1, 1, 1]);
  });

  test.each(KINDS)("%s: the leaf springs a little past open and comes back", (kind) => {
    const { duration, tracks } = resolveStreakTimeline(kind);
    const sizes = Array.from({ length: duration / 5 }, (_, i) => sampleTrack(tracks.leaf, i * 5));
    expect(Math.max(...sizes)).toBeCloseTo(1.12, 2);
    expect(Math.min(...sizes)).toBe(0);
  });

  test.each(KINDS)("%s: each pulse falls on what the eye sees", (kind) => {
    const { tracks } = resolveStreakTimeline(kind);
    const at = Object.fromEntries(resolveStreakHapticScore(kind).map((c) => [c.cue, c.at]));
    // The leaf is nearly open and still growing, the check has just become readable.
    expect(sampleTrack(tracks.leaf, at.leaf)).toBeGreaterThanOrEqual(0.5);
    expect(sampleTrack(tracks.leaf, at.leaf - 100)).toBeLessThan(
      sampleTrack(tracks.leaf, at.leaf)
    );
    expect(sampleTrack(tracks.check, at.check)).toBeGreaterThanOrEqual(0.5);
    expect(sampleTrack(tracks.check, at.check - 150)).toBeLessThan(0.5);
  });
});

describe("mascot", () => {
  const posesOf = (kind: StreakGrowthKind, isEarned: boolean) => {
    const { duration, tracks } = resolveMascotTimeline(kind, isEarned);
    return Array.from({ length: duration / 5 + 1 }, (_, i) => ({
      at: i * 5,
      ...samplePose(tracks, i * 5),
    }));
  };

  test.each(KINDS)("%s runs on the same clock as the branch", (kind) => {
    expect(resolveMascotTimeline(kind, true).duration).toBe(resolveStreakTimeline(kind).duration);
  });

  test.each(KINDS)("%s laughs only for an earned session", (kind) => {
    expect(posesOf(kind, true).some(({ joy }) => joy === 1)).toBe(true);
    expect(posesOf(kind, false).every(({ joy }) => joy === 0)).toBe(true);
  });

  test.each(["first", "return"] as const)("%s stands on the ground once it is there", (kind) => {
    const standing = posesOf(kind, true).filter(({ at }) => at >= 1250);
    expect(standing.every(({ y }) => y === 0)).toBe(true);
  });

  test("the daily olive never leaves the ground", () => {
    expect(posesOf("daily", true).every(({ y }) => y === 0)).toBe(true);
  });

  test("a milestone jumps, and lands on its pulse", () => {
    const poses = posesOf("milestone", true).filter(({ at }) => at >= 1250);
    const landing = resolveStreakHapticScore("milestone").at(-1)?.at as number;
    const inAir = poses.filter(({ y }) => y < 0).map(({ at }) => at);
    expect(inAir.length).toBeGreaterThan(0);
    expect(inAir[0]).toBeGreaterThanOrEqual(2600);
    expect(Math.abs((inAir.at(-1) as number) - landing)).toBeLessThanOrEqual(20);
  });

  test.each(KINDS)("%s touches the bud just before the leaf opens", (kind) => {
    const [touchStart, touchEnd] = kind === "daily" ? [500, 600] : [1300, 1400];
    const poses = posesOf(kind, false);
    const reach = (at: number) => {
      const pose = poses.find((p) => p.at === at);
      return Math.max(Math.abs(pose?.raiseL ?? 0), Math.abs(pose?.raiseR ?? 0));
    };
    expect(reach(touchEnd)).toBeGreaterThan(reach(touchStart));
  });
});
