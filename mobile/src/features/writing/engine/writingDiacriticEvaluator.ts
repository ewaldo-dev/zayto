import {
  BodyCoveragePoint,
  StrokePoint,
  TargetDiacritic,
  WritingTarget,
} from "../model/writingTypes";
import { computeBoundingBox, pointDistance, strokePathLength } from "./strokeGeometry";

export interface PartitionedUserStrokes {
  body: StrokePoint[][];
  diacritics: StrokePoint[][];
}

export interface DiacriticEvalResult {
  score: number;
  missing: boolean;
  wrongSide: boolean;
  unexpected: boolean;
}

/**
 * Effective clearance from a point to the filled font body (0 when inside excess thickness).
 * Keeps thin strokes sharp while letting a single finger line pass cleanly through thick
 * triangular or teardrop regions (Shin, Dolath, Rish) without needing to color them in.
 */
export function distanceToFilledBody(
  pt: StrokePoint,
  bodyPoints: readonly BodyCoveragePoint[]
): number {
  let best = Infinity;
  for (let i = 0; i < bodyPoints.length; i += 1) {
    const bp = bodyPoints[i];
    const extraThick = Math.max(0, bp.r - 0.042);
    const d = Math.max(0, Math.hypot(pt.x - bp.x, pt.y - bp.y) - extraThick * 1.15);
    if (d < best) best = d;
  }
  return best;
}

function strokeCentroid(stroke: readonly StrokePoint[]): StrokePoint {
  let sx = 0;
  let sy = 0;
  for (const p of stroke) {
    sx += p.x;
    sy += p.y;
  }
  const n = Math.max(stroke.length, 1);
  return { x: sx / n, y: sy / n };
}

function strokeClearanceStats(
  stroke: readonly StrokePoint[],
  bodyPoints: readonly BodyCoveragePoint[]
): { avg: number; min: number } {
  if (stroke.length === 0 || bodyPoints.length === 0) {
    return { avg: 0, min: 0 };
  }
  let sum = 0;
  let min = Infinity;
  for (const p of stroke) {
    const d = distanceToFilledBody(p, bodyPoints);
    sum += d;
    if (d < min) min = d;
  }
  return { avg: sum / stroke.length, min };
}

function minDistanceToStrokes(
  pt: StrokePoint,
  strokes: readonly (readonly StrokePoint[])[]
): number {
  let best = Infinity;
  for (const s of strokes) {
    for (const p of s) {
      const d = Math.hypot(pt.x - p.x, pt.y - p.y);
      if (d < best) best = d;
    }
  }
  return best;
}

function strokeSeparationFromPrimary(
  stroke: readonly StrokePoint[],
  primaryStrokes: readonly (readonly StrokePoint[])[]
): { avg: number; min: number } {
  if (stroke.length === 0 || primaryStrokes.length === 0) {
    return { avg: 0, min: 0 };
  }
  let sum = 0;
  let min = Infinity;
  for (const p of stroke) {
    const d = minDistanceToStrokes(p, primaryStrokes);
    sum += d;
    if (d < min) min = d;
  }
  return { avg: sum / stroke.length, min };
}

/**
 * Returns true if a stroke looks like a detached dot or tilde drawn outside the glyph body
 * (or clearly detached from the user's own primary consonant stroke in freehand mode)
 * rather than a legitimate multi-stroke segment of the consonant body itself.
 */
function isDetachedMarkStroke(
  stroke: readonly StrokePoint[],
  bodyPoints: readonly BodyCoveragePoint[],
  primaryUserStrokes?: readonly (readonly StrokePoint[])[]
): boolean {
  const len = strokePathLength(stroke);
  const { avg, min } = strokeClearanceStats(stroke, bodyPoints);
  if (len <= 0.14 || stroke.length <= 3) {
    if (avg >= 0.075) return true;
    if (primaryUserStrokes && primaryUserStrokes.length > 0) {
      const sep = strokeSeparationFromPrimary(stroke, primaryUserStrokes);
      return sep.min >= 0.075;
    }
    return false;
  }
  if (len <= 0.44) {
    if (avg >= 0.105 && min >= 0.065) return true;
    if (primaryUserStrokes && primaryUserStrokes.length > 0) {
      const sep = strokeSeparationFromPrimary(stroke, primaryUserStrokes);
      return sep.avg >= 0.1 && sep.min >= 0.075;
    }
    return false;
  }
  return false;
}

function minDistanceBetweenStrokes(
  strokeA: readonly StrokePoint[],
  strokesB: readonly (readonly StrokePoint[])[]
): number {
  let best = Infinity;
  for (const p of strokeA) {
    const d = minDistanceToStrokes(p, strokesB);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Separates consonant body strokes from diacritic strokes (dots, tildes, Zow'e).
 * Strokes that touch or overlap the primary body (e.g. multi-stroke coloring inside a thick
 * letter like Rish or Dolath) always stay in body; detached short/compact marks go to diacritics.
 */
export function partitionUserStrokes(
  userStrokes: readonly (readonly StrokePoint[])[],
  target: WritingTarget
): PartitionedUserStrokes {
  const nonEmpty = userStrokes.filter((s) => s.length > 0).map((s) => s.map((p) => ({ ...p })));
  if (target.diacritics.length === 0 || nonEmpty.length <= 1) {
    return { body: nonEmpty, diacritics: [] };
  }

  const indexed = nonEmpty.map((stroke, idx) => {
    const box = computeBoundingBox([stroke]);
    return {
      stroke,
      idx,
      len: strokePathLength(stroke),
      bboxDiag: Math.hypot(box.width, box.height),
    };
  });
  const sortedDesc = [...indexed].sort((a, b) => b.len - a.len);

  const expectedBodyCount = Math.min(target.expectedChunkCount, nonEmpty.length);
  const bodyIdxSet = new Set<number>();
  for (let i = 0; i < expectedBodyCount; i += 1) {
    bodyIdxSet.add(sortedDesc[i].idx);
  }

  // Absorb non-dot strokes that touch/overlap the consonant body (multi-stroke shading/fill)
  let absorbed = true;
  while (absorbed) {
    absorbed = false;
    const currentBody = indexed.filter((item) => bodyIdxSet.has(item.idx)).map((i) => i.stroke);
    for (const item of indexed) {
      if (bodyIdxSet.has(item.idx)) continue;
      if (item.stroke.length <= 3 || item.len <= 0.08) continue;
      if (minDistanceBetweenStrokes(item.stroke, currentBody) < 0.045) {
        bodyIdxSet.add(item.idx);
        absorbed = true;
      }
    }
  }

  const minBodyLen = sortedDesc[Math.max(0, expectedBodyCount - 1)]?.len ?? 0.2;
  const hasTilde = target.diacritics.some((d) => d.kind === "tilde");
  const diacriticThreshold = hasTilde
    ? Math.max(0.28, minBodyLen * 0.92)
    : Math.max(0.22, minBodyLen * 0.85);

  const body: StrokePoint[][] = [];
  const diacritics: StrokePoint[][] = [];
  for (const item of indexed) {
    if (bodyIdxSet.has(item.idx)) {
      body.push(item.stroke);
    } else if (item.len <= diacriticThreshold || item.stroke.length <= 3 || item.bboxDiag <= 0.22) {
      diacritics.push(item.stroke);
    } else {
      body.push(item.stroke);
    }
  }
  return { body, diacritics };
}

/**
 * Detects an unwanted detached dot or tilde drawn on a plain base letter that expects
 * zero diacritics (for example drawing Beth-v on plain Beth, or Shin-c on plain Shin).
 */
export function hasUnexpectedDetachedMarkInBody(
  alignedUserBody: readonly (readonly StrokePoint[])[],
  target: WritingTarget
): boolean {
  if (target.diacritics.length > 0 || alignedUserBody.length <= target.expectedChunkCount) {
    return false;
  }

  const indexed = alignedUserBody.map((stroke, idx) => ({
    stroke,
    idx,
    len: strokePathLength(stroke),
  }));
  const sortedDesc = [...indexed].sort((a, b) => b.len - a.len);
  const primaryItems = sortedDesc.slice(0, target.expectedChunkCount);
  const primarySet = new Set(primaryItems.map((i) => i.idx));
  const primaryStrokes = primaryItems.map((i) => i.stroke);

  for (const item of indexed) {
    if (primarySet.has(item.idx)) continue;
    if (isDetachedMarkStroke(item.stroke, target.bodyPoints, primaryStrokes)) {
      return true;
    }
  }
  return false;
}

/**
 * Evaluates expected diacritics (dots, tildes, Zow'e) with anchor proximity + above/below
 * checks, and flags extra detached marks (e.g. drawing Doladh-soft on plain Dolath).
 */
export function evaluateDiacritics(
  alignedUserBody: readonly (readonly StrokePoint[])[],
  alignedUserDiacritics: readonly (readonly StrokePoint[])[],
  target: WritingTarget
): DiacriticEvalResult {
  const expectedDiacritics: readonly TargetDiacritic[] = target.diacritics;
  if (expectedDiacritics.length === 0) {
    const unexpected = hasUnexpectedDetachedMarkInBody(alignedUserBody, target);
    return { score: unexpected ? 0 : 100, missing: false, wrongSide: false, unexpected };
  }
  if (alignedUserDiacritics.length === 0) {
    return { score: 0, missing: true, wrongSide: false, unexpected: false };
  }

  const bodyBox = computeBoundingBox(alignedUserBody);
  const bodyMidY = bodyBox.minY + bodyBox.height * 0.5;
  const maxAnchorDist = target.kind === "word" ? 0.44 : 0.32;

  const userMarks = alignedUserDiacritics.map((s) => {
    const c = strokeCentroid(s);
    return {
      stroke: s,
      centroid: c,
      side: c.y < bodyMidY ? ("above" as const) : ("below" as const),
      used: false,
    };
  });

  let matchedCount = 0;
  let wrongSideCount = 0;
  const matchedCentroids: StrokePoint[] = [];

  for (const expected of expectedDiacritics) {
    const isInteriorMark = Math.abs(expected.anchor.y - bodyMidY) < 0.08;
    const anchorLimit = isInteriorMark ? 0.25 : maxAnchorDist;

    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < userMarks.length; i += 1) {
      const u = userMarks[i];
      if (u.used) continue;
      if (!isInteriorMark && u.side !== expected.placement) continue;
      const d = pointDistance(u.centroid, expected.anchor);
      if (d <= anchorLimit && d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }

    if (bestIdx >= 0) {
      userMarks[bestIdx].used = true;
      matchedCentroids.push(userMarks[bestIdx].centroid);
      matchedCount += 1;
    } else {
      const misplacedIdx = userMarks.findIndex((u) => !u.used);
      if (misplacedIdx >= 0) {
        userMarks[misplacedIdx].used = true;
        wrongSideCount += 1;
      }
    }
  }

  // Flag any leftover detached mark that is not a duplicate tap on an already matched mark
  const unexpected = userMarks.some(
    (u) =>
      !u.used &&
      isDetachedMarkStroke(u.stroke, target.bodyPoints) &&
      matchedCentroids.every((mc) => pointDistance(u.centroid, mc) > 0.075)
  );

  const ratio = matchedCount / expectedDiacritics.length;
  return {
    score: unexpected ? Math.min(Math.round(ratio * 100), 40) : Math.round(ratio * 100),
    missing: matchedCount + wrongSideCount < expectedDiacritics.length,
    wrongSide: wrongSideCount > 0,
    unexpected,
  };
}
