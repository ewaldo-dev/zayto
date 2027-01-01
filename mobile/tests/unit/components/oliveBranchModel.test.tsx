import {
  BRANCH_MASCOT,
  BRANCH_TIP,
  drawBranch,
  OLD_BRANCH_LEAVES,
  OLIVE_LEAVES,
  oliveLeafAngle,
  pieceAt,
  resolveBranchBurst,
  resolveBranchGrowth,
  resolveBranchHeadroom,
  resolveMascotTimeline,
  resolveRippleStart,
  resolveStreakTimeline,
  samplePose,
  sampleTrack,
  type StreakGrowthKind,
} from "../../../src/components/suryoye-ui/display/oliveBranchModel";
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

describe("the drawing of the branch", () => {
  test("only a young branch leaves room above it, which the scene gives back", () => {
    expect([1, 5, 7].map(resolveBranchHeadroom)).toEqual([24, 24, 24]);
    expect([8, 14, 365].map(resolveBranchHeadroom)).toEqual([0, 0, 0]);
    for (const days of [1, 5, 7]) {
      const tops = drawBranch(days).leaves.map(
        ({ y, angle, length }) => y + Math.min(0, Math.sin((angle * Math.PI) / 180) * length)
      );
      expect(Math.min(...tops, Infinity)).toBeGreaterThan(24);
    }
  });

  test("the olives of a full branch hang apart", () => {
    const { olives } = drawBranch(365);
    for (const [index, a] of olives.entries()) {
      for (const b of olives.slice(index + 1)) {
        // Each is about 20 wide and 25 high.
        expect(Math.hypot((a.x - b.x) / 20, (a.y - b.y) / 25)).toBeGreaterThanOrEqual(1);
      }
    }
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

  test.each(KINDS)("%s: the bubble pops open once, a little past its size", (kind) => {
    const { bubble } = resolveStreakTimeline(kind).tracks;
    const sizes = Array.from({ length: 120 }, (_, i) => sampleTrack(bubble, i * 5));
    // Building the screen can take the first 200 ms on a slow phone; the pop comes after that.
    expect(sampleTrack(bubble, 200)).toBe(0.6);
    expect(Math.max(...sizes)).toBeCloseTo(1.06, 2);
    expect(sampleTrack(bubble, 500)).toBe(1);
    expect(bubble.at(-1)?.[1]).toBe(1);
  });

  test.each(KINDS)("%s: older days ripple 40 ms apart, all before the check of today", (kind) => {
    const { check } = resolveStreakTimeline(kind).tracks;
    const checkStart = check.filter(([, value]) => value === 0).at(-1)?.[0] as number;
    const starts = [6, 5, 4, 3, 2, 1].map((daysAgo) => resolveRippleStart(kind, daysAgo));
    for (const [index, start] of starts.entries()) {
      if (index > 0) expect(start - starts[index - 1]).toBe(40);
    }
    expect(starts.at(-1)).toBeLessThan(checkStart);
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

  test.each(KINDS)("%s still laughs in the end pose of an earned session", (kind) => {
    expect(posesOf(kind, true).at(-1)?.joy).toBe(1);
  });

  test.each(KINDS.flatMap((kind) => [[kind, true] as const, [kind, false] as const]))(
    "%s (earned: %s) ends with its arm at the leaf, not over its own face",
    (kind, isEarned) => {
      const pose = posesOf(kind, isEarned).at(-1);
      if (!pose) throw new Error("no end pose");
      expect(pose).toMatchObject({ x: 0, y: 0, stretch: 1, lean: 0 });
      const scale = BRANCH_MASCOT.size / 120;
      const { x, y, length } = OLIVE_LEAVES.armLeft;
      const angle = (oliveLeafAngle("armLeft", pose) * Math.PI) / 180;
      const hand = [
        BRANCH_MASCOT.x + (x - 60 + Math.cos(angle) * length) * scale,
        BRANCH_MASCOT.groundY + (y - 119 + Math.sin(angle) * length) * scale,
      ];
      // The bud around the tip is about 3 wide on each side; the largest scene is 1.22 times 184.
      const gapDp = (Math.hypot(hand[0] - BRANCH_TIP[0], hand[1] - BRANCH_TIP[1]) - 3) * 1.22;
      expect(gapDp).toBeLessThanOrEqual(4);
      expect(hand[0]).toBeLessThan(BRANCH_MASCOT.x - 30 * scale);
    }
  );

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

describe("the leaves that fly", () => {
  test.each([
    ["daily", 6, 0],
    ["first", 6, 6],
    ["return", 6, 6],
    ["milestone", 6, 14],
  ] as const)("%s: %i stay on the ground and %i fade", (kind, resting, passing) => {
    const burst = resolveBranchBurst(kind);
    expect(burst.resting.pieces).toHaveLength(resting);
    expect(burst.passing?.pieces.length ?? 0).toBe(passing);
    const { duration } = resolveStreakTimeline(kind);
    burst.resting.pieces.forEach((_piece, index) => {
      const landed = pieceAt(burst.resting, index, duration);
      const before = pieceAt(burst.resting, index, duration - 40);
      expect(landed).toEqual({ ...before, opacity: 1 });
      const ground = BRANCH_TIP[1] + landed.y;
      expect(Math.abs(ground - BRANCH_MASCOT.groundY)).toBeLessThanOrEqual(6);
    });
  });

  test.each(KINDS)("%s: what does not stay is gone at the end", (kind) => {
    const { duration, tracks } = resolveStreakTimeline(kind);
    if (resolveBranchBurst(kind).passing) expect(sampleTrack(tracks.burst, duration)).toBe(0);
  });
});
