const MAX_LEAVES = 14;
const MAX_OLIVES = 5;
const DAYS_PER_OLIVE = 5;
/** After a break the new shoot grows from an older branch that kept its leaves. */
export const OLD_BRANCH_LEAVES = 3;

/** One leaf a day and one olive every five days. A full branch keeps all it has. */
export function resolveBranchGrowth(days: number): { leaves: number; olives: number } {
  return {
    leaves: Math.min(days, MAX_LEAVES),
    olives: Math.min(Math.floor(days / DAYS_PER_OLIVE), MAX_OLIVES),
  };
}

type Point = readonly [x: number, y: number];
type Curve = readonly [Point, Point, Point, Point];

/** The drawing box. The tip of every branch lies where the left arm of the olive ends. */
export const BRANCH_STAGE = { width: 312, height: 184 } as const;
export const BRANCH_TIP: Point = [198, 119];
export const BRANCH_SUN = { x: 126, y: 96, radius: 66 } as const;
export const BRANCH_MASCOT = { x: 246, groundY: 171, size: 96 } as const;

export interface BranchLeaf {
  x: number;
  y: number;
  angle: number;
  length: number;
  halfWidth: number;
}

export interface BranchOlive {
  x: number;
  y: number;
  stalk: string;
  scale: number;
  tilt: number;
}

export interface BranchDrawing {
  base: Point;
  stem: string;
  leaves: readonly BranchLeaf[];
  olives: readonly BranchOlive[];
  /** Direction of the bud at the tip. */
  tipAngle: number;
}

const YOUNG: Curve = [[112, 172], [108, 128], [150, 96], BRANCH_TIP];
const FULL: Curve = [[74, 173], [0, 72], [102, -62], BRANCH_TIP];
const OLD: Curve = [
  [6, 112],
  [44, 158],
  [92, 166],
  [158, 178],
];
/** Hand-picked variation, so the leaves look grown and not stamped. */
const LEAF_TURNS = [4, -7, 9, -3, 6, -10, 2, 8, -5, 5, -8, 3, 7];
const LEAF_SIZES = [0.94, 1.06, 0.98, 1.1, 0.92, 1.04, 1, 0.9, 1.08, 0.96, 1.05, 0.93, 1];
/** Places on the stem, in the order in which the olives ripen. */
const OLIVE_SPOTS = [0.5, 0.66, 0.34, 0.8, 0.9] as const;
const OLIVE_DROPS = [16, 14, 17, 12, 15] as const;
/** Olives on the steep part of the stem hang free of it, on the side of the sun. */
const OLIVE_LEANS = [2, -1, 13, -4, -7] as const;

const round = (value: number) => Math.round(value * 100) / 100;
const mix = (from: number, to: number, part: number) => from + (to - from) * part;
const toDegrees = (radians: number) => (radians * 180) / Math.PI;

function pointOn([a, b, c, d]: Curve, t: number): Point {
  const rest = 1 - t;
  const along = (axis: 0 | 1) =>
    rest ** 3 * a[axis] +
    3 * rest * rest * t * b[axis] +
    3 * rest * t * t * c[axis] +
    t ** 3 * d[axis];
  return [along(0), along(1)];
}

function directionOn(curve: Curve, t: number): number {
  const [fromX, fromY] = pointOn(curve, Math.max(0, t - 0.01));
  const [toX, toY] = pointOn(curve, Math.min(1, t + 0.01));
  return Math.atan2(toY - fromY, toX - fromX);
}

/** Outline with round ends that gets thinner towards the tip, which a stroke cannot do. */
function taperedStem(curve: Curve, thickness: number, tipThickness: number): string {
  const steps = 28;
  const upper: string[] = [];
  const lower: string[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    const [x, y] = pointOn(curve, t);
    const normal = directionOn(curve, t) + Math.PI / 2;
    const half = mix(thickness, tipThickness, t ** 0.8) / 2;
    const [offsetX, offsetY] = [Math.cos(normal) * half, Math.sin(normal) * half];
    upper.push(`${round(x + offsetX)} ${round(y + offsetY)}`);
    lower.unshift(`${round(x - offsetX)} ${round(y - offsetY)}`);
  }
  const end = (radius: number) => ` A${round(radius)} ${round(radius)} 0 0 0 `;
  return (
    `M${upper.join(" L")}${end(tipThickness / 2)}${lower.join(" L")}` +
    `${end(thickness / 2)}${upper[0]} Z`
  );
}

function leafOn(curve: Curve, t: number, index: number, length: number): BranchLeaf {
  const [x, y] = pointOn(curve, t);
  const side = index % 2 === 0 ? -1 : 1;
  const size = length * LEAF_SIZES[index % LEAF_SIZES.length];
  const spread = 52 + LEAF_TURNS[index % LEAF_TURNS.length];
  return {
    x: round(x),
    y: round(y),
    angle: round(toDegrees(directionOn(curve, t)) + side * spread),
    length: round(size),
    halfWidth: round(size * 0.145),
  };
}

/** A young shoot is short; with every leaf the branch reaches further around the sun. */
export function drawBranch(days: number): BranchDrawing {
  const { leaves, olives } = resolveBranchGrowth(days);
  const growth = ((leaves - 1) / (MAX_LEAVES - 1)) ** 0.75;
  const mixPoint = (index: number): Point => [
    mix(YOUNG[index][0], FULL[index][0], growth),
    mix(YOUNG[index][1], FULL[index][1], growth),
  ];
  const curve: Curve = [mixPoint(0), mixPoint(1), mixPoint(2), BRANCH_TIP];
  const older = leaves - 1;

  return {
    base: curve[0],
    stem: taperedStem(curve, mix(5.4, 6.8, growth), 2.4),
    leaves: Array.from({ length: older }, (_, index) => {
      const t = older === 1 ? 0.5 : mix(mix(0.34, 0.12, growth), 0.86, index / (older - 1));
      // Shorter towards the tip, where the leaves are younger.
      return leafOn(curve, t, index, mix(35, 27, t ** 2));
    }),
    olives: Array.from({ length: olives }, (_, index) => {
      const [x, y] = pointOn(curve, OLIVE_SPOTS[index]);
      const drop = OLIVE_DROPS[index];
      const lean = OLIVE_LEANS[index];
      return {
        x: round(x + lean),
        y: round(y + drop + 10),
        stalk:
          `M${round(x)} ${round(y)} ` +
          `C${round(x + lean * 0.7)} ${round(y + drop * 0.1)} ` +
          `${round(x + lean)} ${round(y + drop * 0.7)} ${round(x + lean)} ${round(y + drop)}`,
        scale: 0.33,
        tilt: index % 2 === 0 ? 6 : -6,
      };
    }),
    tipAngle: round(toDegrees(directionOn(curve, 1))),
  };
}

const YOUNG_DAYS = 7;

/** Empty height above a young branch and its sun. A longer branch reaches up into it. */
export function resolveBranchHeadroom(days: number): number {
  return days <= YOUNG_DAYS ? 24 : 0;
}

/** The branch of before the break, calm and behind the new shoot. */
export const OLD_BRANCH = {
  stem: taperedStem(OLD, 9, 5.5),
  leaves: [0.18, 0.32, 0.62]
    .slice(0, OLD_BRANCH_LEAVES)
    .map((t, index) => leafOn(OLD, t, index, 34)),
};

/** Opens almost upright, free of the face and the crest of the olive. */
export const NEW_LEAF: BranchLeaf = {
  x: BRANCH_TIP[0],
  y: BRANCH_TIP[1],
  angle: -98,
  length: 48,
  halfWidth: 8.4,
};
