import type {
  OliveBurstData,
  OlivePiece,
  OlivePose,
  OliveTimeline,
  OliveTrack,
} from "./oliveTimelines";

/** Plays the tracks of this model, on the stage of the branch. */
export { BRANCH_MASCOT, BRANCH_TIP } from "./oliveBranchModel";
export {
  OLIVE_LEAVES,
  oliveLeafAngle,
  pieceAt,
  samplePose,
  sampleTrack,
} from "./oliveTimelineModel";

/** Same four kinds as `StreakMomentKind`; the UI map does not import from features. */
export type StreakGrowthKind = "first" | "return" | "milestone" | "daily";

type StreakTrackName =
  | "backdrop"
  | "sunRise"
  | "sunOpacity"
  | "glow"
  | "bud"
  | "stem"
  | "older"
  | "branchSway"
  | "mascot"
  | "leaf"
  | "burst"
  | "number"
  | "numberPop"
  | "bubble"
  | "row"
  | "check"
  | "todayPop";

export interface StreakTimeline {
  duration: number;
  tracks: Record<StreakTrackName, OliveTrack>;
}

/** First days, returns, and milestones: suspense around the bud before the leaf opens. */
// prettier-ignore
const FULL_TIMELINE: StreakTimeline = {
  duration: 3000,
  tracks: {
    backdrop: [[0, 0], [120, 1]],
    sunRise: [[0, 24], [100, 24], [400, 0, "out"]],
    sunOpacity: [[0, 0], [100, 0], [400, 0.28, "out"]],
    glow: [[0, 0], [1420, 0], [2000, 1, "out"]],
    bud: [
      [0, 1], [150, 1], [300, 1.25, "io"], [450, 1, "io"], [1380, 1], [1410, 0.8, "out"],
      [1500, 1.3, "out"], [1700, 0.62, "io"],
    ],
    stem: [[0, 0.5], [400, 0.5], [1000, 1, "back"]],
    older: [[0, 0], [560, 0], [1000, 1]],
    branchSway: [
      [0, 0], [1340, 0], [1410, 1.6, "out"], [1560, -2.4, "io"], [1750, 1.3, "io"],
      [2000, 0, "io"],
    ],
    mascot: [[0, 0], [900, 0], [970, 1]],
    leaf: [[0, 0], [1400, 0], [1640, 1.12, "rise"], [1750, 1, "io"]],
    burst: [[0, 1], [2450, 1], [2950, 0]],
    number: [[0, 0], [1700, 0], [2000, 1, "out"]],
    numberPop: [[0, 1], [1760, 1], [1920, 1.16, "out"], [2050, 1, "io"]],
    bubble: [
      [0, 0.6], [200, 0.6], [380, 1.06, "out"], [500, 1, "io"], [2000, 1], [2130, 1.045, "out"],
      [2300, 1, "io"],
    ],
    row: [[0, 0], [2200, 0], [2310, -4, "out"], [2420, 0, "io"]],
    check: [[0, 0], [2400, 0], [2520, 1.2, "out"], [2600, 1, "io"]],
    todayPop: [[0, 1], [2400, 1], [2510, 1.2, "out"], [2640, 1, "io"]],
  },
};

/** Every other day: the branch stands there already and only the leaf of today grows. */
// prettier-ignore
const DAILY_TIMELINE: StreakTimeline = {
  duration: 1900,
  tracks: {
    backdrop: [[0, 0], [120, 1]],
    sunRise: [[0, 24], [250, 0, "out"]],
    sunOpacity: [[0, 0], [250, 0.28, "out"]],
    glow: [[0, 0], [620, 0], [1150, 1, "out"]],
    bud: [[0, 1], [570, 1], [605, 0.8, "out"], [690, 1.3, "out"], [860, 0.62, "io"]],
    stem: [[0, 0.9], [100, 0.9], [450, 1, "back"]],
    older: [[0, 0.72], [100, 0.72], [450, 1]],
    branchSway: [
      [0, 0], [550, 0], [610, 1.4, "out"], [740, -2, "io"], [900, 1, "io"], [1100, 0, "io"],
    ],
    mascot: [[0, 1]],
    leaf: [[0, 0], [600, 0], [800, 1.12, "rise"], [900, 1, "io"]],
    burst: [[0, 1]],
    number: [[0, 0], [850, 0], [1100, 1, "out"]],
    numberPop: [[0, 1], [900, 1], [1040, 1.14, "out"], [1150, 1, "io"]],
    bubble: [
      [0, 0.6], [200, 0.6], [380, 1.06, "out"], [500, 1, "io"], [1050, 1], [1160, 1.04, "out"],
      [1300, 1, "io"],
    ],
    row: [[0, 0], [1250, 0], [1330, -3, "out"], [1410, 0, "io"]],
    check: [[0, 0], [1350, 0], [1470, 1.2, "out"], [1550, 1, "io"]],
    todayPop: [[0, 1], [1350, 1], [1460, 1.2, "out"], [1580, 1, "io"]],
  },
};

export function resolveStreakTimeline(kind: StreakGrowthKind): StreakTimeline {
  return kind === "daily" ? DAILY_TIMELINE : FULL_TIMELINE;
}

const RIPPLE_STEP_MS = 40;
const RIPPLE_MS = 180;

/** The circles before today swell one after the other, so the eye arrives at today. */
export function resolveRippleStart(kind: StreakGrowthKind, daysBeforeToday: number): number {
  // The check stays hidden up to its second key frame.
  const [, [checkStart]] = resolveStreakTimeline(kind).tracks.check;
  return checkStart - daysBeforeToday * RIPPLE_STEP_MS;
}

export function sampleRipple(startMs: number, atMs: number): number {
  "worklet";
  const progress = Math.min(1, Math.max(0, (atMs - startMs) / RIPPLE_MS));
  return 1 + 0.14 * Math.sin(Math.PI * progress);
}

type PoseTracks = OliveTimeline["tracks"];

/** The arm lies against the bud: the pose that touches it is also the pose that stays. */
const ARM_AT_BUD = 70;

/** Hops in from the side, touches the bud, and holds the leaf that springs open. */
// prettier-ignore
const FULL_TOUCH = {
  x: [[0, 62], [900, 62], [1220, 0, "io"]],
  y: [[0, 0], [910, 0], [1060, -30, "rise"], [1220, 0, "in"]],
  stretch: [
    [0, 0.84], [900, 0.84], [950, 1.1, "out"], [1060, 1, "io"], [1215, 1.08, "in"],
    [1262, 0.84, "out"], [1420, 1, "spring"],
  ],
  lean: [
    [0, 0], [900, 0], [1060, -7, "io"], [1240, 0, "io"], [1290, 2, "io"], [1400, -4, "io"],
    [1560, 3, "out"], [1820, 0, "io"],
  ],
  perk: [
    [0, 0], [900, 0], [1040, -18, "out"], [1240, 18, "io"], [1420, 4, "io"], [1560, -14, "out"],
    [1960, 0, "spring"],
  ],
  raiseL: [
    [0, 0], [900, 0], [1060, 34, "out"], [1290, -6, "io"], [1400, 72, "io"], [1450, 74],
    [1620, 44, "out"], [1960, ARM_AT_BUD, "spring"],
  ],
  raiseR: [[0, 0], [900, 0], [1060, 40, "out"], [1290, 4, "io"], [1960, 10, "io"]],
  look: [[0, 0], [1230, 0], [1290, -4, "io"], [2250, -4], [2330, 0, "io"]],
  eyes: [
    [0, 1], [2649, 1], [2700, 0.08, "io"], [2790, 1, "out"],
  ],
} satisfies PoseTracks;

// prettier-ignore
const DAILY_TOUCH = {
  stretch: [
    [0, 1], [380, 1], [470, 0.94, "io"], [590, 1.03, "io"], [660, 0.94, "out"], [980, 1, "spring"],
  ],
  lean: [[0, 0], [360, 0], [480, 2, "io"], [600, -4, "io"], [740, 3, "out"], [980, 0, "io"]],
  perk: [[0, 0], [420, 6, "io"], [600, 2, "io"], [740, -14, "out"], [1120, 0, "spring"]],
  raiseL: [
    [0, 10], [380, 10], [490, -6, "io"], [600, 72, "io"], [640, 74], [800, 44, "out"],
    [1120, ARM_AT_BUD, "spring"],
  ],
  raiseR: [[0, 10], [1900, 10]],
  look: [[0, 0], [300, 0], [380, -4, "io"], [1300, -4], [1380, 0, "io"]],
  eyes: [[0, 1], [1620, 1], [1670, 0.08, "io"], [1760, 1, "out"]],
} satisfies PoseTracks;

/** Laughs from the open leaf to the end, with an arm up and the crest waving. */
// prettier-ignore
const FULL_JOY = {
  joy: [[0, 0], [1500, 1, "step"]],
  sway: [
    [0, 0], [1540, 0], [1680, 12, "io"], [1840, -12, "io"], [2000, 8, "io"], [2260, 0, "io"],
  ],
  raiseL: [
    [0, 0], [900, 0], [1060, 34, "out"], [1290, -6, "io"], [1400, 72, "io"], [1450, 74],
    [1600, 30, "io"], [1760, 52, "io"], [1920, 30, "io"], [2240, ARM_AT_BUD, "io"],
  ],
  raiseR: [
    [0, 0], [900, 0], [1060, 40, "out"], [1290, 4, "io"], [1470, 4], [1620, 78, "back"],
    [1760, 50, "io"], [1910, 78, "io"], [2240, 10, "io"],
  ],
} satisfies PoseTracks;

// prettier-ignore
const DAILY_JOY = {
  joy: [[0, 0], [700, 1, "step"]],
  sway: [[0, 0], [720, 0], [850, 10, "io"], [1000, -10, "io"], [1280, 0, "io"]],
  raiseR: [
    [0, 10], [660, 10], [800, 76, "back"], [930, 50, "io"], [1060, 74, "io"], [1320, 10, "io"],
  ],
} satisfies PoseTracks;

/** Adds a jump at the end that lands together with the last pulse. */
// prettier-ignore
const MILESTONE_JUMP = {
  y: [...FULL_TOUCH.y, [2620, 0], [2735, -30, "rise"], [2850, 0, "in"]],
  stretch: [
    ...FULL_TOUCH.stretch, [2520, 1], [2590, 0.78, "io"], [2650, 1.12, "out"], [2735, 1, "io"],
    [2848, 1.08, "in"], [2885, 0.86, "out"], [3000, 1, "io"],
  ],
  eyes: [[0, 1], [3000, 1]],
} satisfies PoseTracks;

// prettier-ignore
const MILESTONE_JOY = {
  raiseL: [...FULL_JOY.raiseL, [2560, 0, "io"], [2730, 62, "back"], [3000, ARM_AT_BUD, "io"]],
  raiseR: [...FULL_JOY.raiseR, [2560, 0, "io"], [2730, 74, "back"], [3000, 66, "io"]],
  sway: [...FULL_JOY.sway, [2620, 0], [2740, -12, "io"], [2880, 12, "io"], [3000, 0, "io"]],
} satisfies PoseTracks;

/** The olive stays kind after a weak round: it helps the leaf open, but does not laugh. */
export function resolveMascotTimeline(kind: StreakGrowthKind, isEarned: boolean): OliveTimeline {
  const { duration } = resolveStreakTimeline(kind);
  const tracks: Partial<Record<keyof OlivePose, OliveTrack>> =
    kind === "daily"
      ? { ...DAILY_TOUCH, ...(isEarned ? DAILY_JOY : null) }
      : {
          ...FULL_TOUCH,
          ...(isEarned ? FULL_JOY : null),
          ...(kind === "milestone" ? MILESTONE_JUMP : null),
          ...(kind === "milestone" && isEarned ? MILESTONE_JOY : null),
        };
  return { duration, tracks };
}

/** From the bud to the ground: end x, end y, rise, size, end angle, turn, delay, kind. */
// prettier-ignore
const FLYING_LEAVES: readonly OlivePiece[] = [
  [-62, 53, 58, 15, -16, -300, 0, 0],
  [-118, 54, 72, 14, 24, 260, 30, 3],
  [20, 54, 66, 13, -30, 220, 10, 1],
  [-150, 52, 84, 16, 8, -360, 50, 0],
  [82, 53, 70, 15, -22, 300, 40, 3],
  [-32, 55, 44, 10, 30, -200, 20, 2],
  [-88, 55, 96, 13, -40, 340, 70, 1],
  [96, 55, 90, 14, 14, 360, 80, 0],
  [-172, 55, 60, 13, -12, -280, 20, 3],
  [4, 52, 98, 14, 36, 260, 90, 0],
  [70, 55, 50, 9, 10, 180, 60, 2],
  [-136, 55, 104, 12, 46, -320, 100, 1],
  [-46, 55, 108, 15, -28, 380, 140, 3],
  [-190, 54, 92, 14, 18, -360, 120, 0],
  [106, 52, 106, 13, -44, 320, 130, 3],
  [-104, 52, 112, 10, 16, 200, 160, 2],
  [36, 55, 110, 14, 22, -300, 150, 1],
  [-162, 54, 110, 13, -34, 340, 180, 3],
  [88, 55, 112, 14, 40, -340, 170, 0],
  [-20, 54, 114, 13, -10, 300, 190, 3],
];

const RESTING_LEAVES = 6;

/** A few leaves stay where they land, so the end pose keeps something of the party. */
export function resolveBranchBurst(kind: StreakGrowthKind): {
  resting: OliveBurstData;
  passing: OliveBurstData | null;
} {
  const count = { daily: 6, first: 12, return: 12, milestone: FLYING_LEAVES.length }[kind];
  const isDaily = kind === "daily";
  const fall = (pieces: readonly OlivePiece[]): OliveBurstData => ({
    path: "fall",
    at: isDaily ? 630 : 1440,
    life: isDaily ? 880 : 1050,
    startY: 0,
    pieces,
  });
  return {
    resting: fall(FLYING_LEAVES.slice(0, RESTING_LEAVES)),
    passing: count > RESTING_LEAVES ? fall(FLYING_LEAVES.slice(RESTING_LEAVES, count)) : null,
  };
}
