import {
  BodyCoveragePoint,
  StrokePoint,
  TargetDiacritic,
  WritingStage,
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
  missedDiacritics: TargetDiacritic[];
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

function nearestDiacriticDistance(
  centroid: StrokePoint,
  diacritics: readonly TargetDiacritic[]
): number {
  let best = Infinity;
  for (const d of diacritics) {
    const dist = pointDistance(centroid, d.anchor);
    if (dist < best) best = dist;
  }
  return best;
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

/**
 * Geometric stroke classifier for target-space strokes (guided, and post-alignment
 * empty-canvas refinement). Accurately separates Zow'e vowels (even generous fingertip triangles or
 * 2-stroke marks like Dotted Zlama and Seyome) from multi-stroke consonant chunks.
 */
function isTargetSpaceDiacriticStroke(
  stroke: readonly StrokePoint[],
  target: WritingTarget
): boolean {
  if (target.diacritics.length === 0 || stroke.length === 0) return false;
  const box = computeBoundingBox([stroke]);
  const diag = Math.hypot(box.width, box.height);
  if (diag > 0.65) return false;

  const centroid = strokeCentroid(stroke);
  const { avg: bodyDist } = strokeClearanceStats(stroke, target.bodyPoints);
  const diacDist = nearestDiacriticDistance(centroid, target.diacritics);

  const maxAnchorRadius = target.kind === "word" ? 0.48 : 0.38;
  if (diacDist <= maxAnchorRadius && bodyDist >= 0.075 && diacDist <= bodyDist * 1.35) {
    return true;
  }
  if ((stroke.length <= 3 || diag <= 0.22) && bodyDist >= 0.08) {
    return true;
  }
  return false;
}

/**
 * Separates consonant body strokes from diacritic strokes (dots, tildes, Zow'e).
 * - In guided mode: uses exact target-space geometry against bodyPoints vs diacritic anchors.
 * - In copy/freehand modes (empty canvas): uses length, body-contact absorption, and compact
 *   bounding-box heuristics.
 */
export function partitionUserStrokes(
  userStrokes: readonly (readonly StrokePoint[])[],
  target: WritingTarget,
  stage: WritingStage = "freehand"
): PartitionedUserStrokes {
  const nonEmpty = userStrokes.filter((s) => s.length > 0).map((s) => s.map((p) => ({ ...p })));
  if (target.diacritics.length === 0 || nonEmpty.length <= 1) {
    return { body: nonEmpty, diacritics: [] };
  }

  if (stage === "guided") {
    const body: StrokePoint[][] = [];
    const diacritics: StrokePoint[][] = [];
    for (const stroke of nonEmpty) {
      if (isTargetSpaceDiacriticStroke(stroke, target)) {
        diacritics.push(stroke);
      } else {
        body.push(stroke);
      }
    }
    if (body.length > 0) {
      return { body, diacritics };
    }
    const ranked = [...nonEmpty].sort(
      (a, b) =>
        strokeClearanceStats(a, target.bodyPoints).avg -
        strokeClearanceStats(b, target.bodyPoints).avg
    );
    return { body: [ranked[0]], diacritics: ranked.slice(1) };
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
  const hasTildeOrVowel = target.diacritics.some(
    (d) => d.kind === "tilde" || d.kind === "vowel_mark" || d.kind === "double_dot"
  );
  const diacriticThreshold = hasTildeOrVowel
    ? Math.min(0.85, Math.max(0.32, minBodyLen * 0.92))
    : Math.min(0.55, Math.max(0.22, minBodyLen * 0.85));
  const compactDiagLimit = target.kind === "word" ? 0.38 : 0.22;

  const body: StrokePoint[][] = [];
  const diacritics: StrokePoint[][] = [];
  for (const item of indexed) {
    if (bodyIdxSet.has(item.idx)) {
      body.push(item.stroke);
    } else if (
      item.len <= diacriticThreshold ||
      item.stroke.length <= 3 ||
      item.bboxDiag <= compactDiagLimit
    ) {
      diacritics.push(item.stroke);
    } else {
      body.push(item.stroke);
    }
  }
  return { body, diacritics };
}

/**
 * Post-alignment refinement for empty-canvas stages (copy/freehand): identifies any detached
 * small stroke that landed squarely on a target diacritic anchor (such as a generous fingertip
 * Pthoho triangle) and returns the refined partition along with the body indices moved to
 * diacritics so the evaluator can re-align the cleaned body strokes without bbox distortion.
 */
export function refineAlignedFreehandPartition(
  alignedBody: readonly (readonly StrokePoint[])[],
  alignedDiacritics: readonly (readonly StrokePoint[])[],
  target: WritingTarget
): PartitionedUserStrokes & { movedBodyIndices: number[] } {
  if (target.diacritics.length === 0 || alignedBody.length <= 1) {
    return {
      body: alignedBody.map((s) => [...s]),
      diacritics: alignedDiacritics.map((s) => [...s]),
      movedBodyIndices: [],
    };
  }
  const nextBody: StrokePoint[][] = [];
  const nextDiacritics: StrokePoint[][] = alignedDiacritics.map((s) => [...s]);
  const movedBodyIndices: number[] = [];
  for (let i = 0; i < alignedBody.length; i += 1) {
    const stroke = alignedBody[i];
    if (isTargetSpaceDiacriticStroke(stroke, target)) {
      nextDiacritics.push([...stroke]);
      movedBodyIndices.push(i);
    } else {
      nextBody.push([...stroke]);
    }
  }
  if (nextBody.length === 0) {
    return {
      body: alignedBody.map((s) => [...s]),
      diacritics: alignedDiacritics.map((s) => [...s]),
      movedBodyIndices: [],
    };
  }
  return { body: nextBody, diacritics: nextDiacritics, movedBodyIndices };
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
 * Evaluates expected diacritics (dots, tildes, Zow'e) with generous mobile fingertip anchor
 * tolerance, multi-stroke vowel mark absorption (e.g. 2-dash Dotted Zlama, Seyome, 2-stroke
 * Pthoho), above/below validation, and extra detached mark detection for base-vs-variant contrast.
 */
export function evaluateDiacritics(
  alignedUserBody: readonly (readonly StrokePoint[])[],
  alignedUserDiacritics: readonly (readonly StrokePoint[])[],
  target: WritingTarget,
  stage: WritingStage = "freehand"
): DiacriticEvalResult {
  const expectedDiacritics: readonly TargetDiacritic[] = target.diacritics;
  if (expectedDiacritics.length === 0) {
    const unexpected = hasUnexpectedDetachedMarkInBody(alignedUserBody, target);
    return {
      score: unexpected ? 0 : 100,
      missing: false,
      wrongSide: false,
      unexpected,
      missedDiacritics: [],
    };
  }
  if (alignedUserDiacritics.length === 0) {
    return {
      score: 0,
      missing: true,
      wrongSide: false,
      unexpected: false,
      missedDiacritics: [...expectedDiacritics],
    };
  }

  const bodyBox = computeBoundingBox(alignedUserBody);
  const bodyMidY = bodyBox.minY + bodyBox.height * 0.5;

  const computeLocalBodyMidY = (anchorX: number): number => {
    if (target.kind !== "word") return bodyMidY;
    let localMinY = Infinity;
    let localMaxY = -Infinity;
    let count = 0;
    for (const stroke of alignedUserBody) {
      for (const pt of stroke) {
        if (Math.abs(pt.x - anchorX) <= 0.35) {
          if (pt.y < localMinY) localMinY = pt.y;
          if (pt.y > localMaxY) localMaxY = pt.y;
          count += 1;
        }
      }
    }
    return count >= 2 ? (localMinY + localMaxY) * 0.5 : bodyMidY;
  };

  const userMarks = alignedUserDiacritics.map((s) => {
    const c = strokeCentroid(s);
    return {
      stroke: s,
      centroid: c,
      used: false,
    };
  });

  const expectedMeta = expectedDiacritics.map((expected) => {
    const refMidY = computeLocalBodyMidY(expected.anchor.x);
    const isInteriorMark =
      target.kind === "letter" && Math.abs(expected.anchor.y - bodyMidY) < 0.08;
    const isVowelLike = expected.kind === "vowel_mark" || expected.kind === "double_dot";
    const wideVowelBonus =
      target.kind === "word" && isVowelLike && stage !== "guided" && target.bodyBox.width > 1.8
        ? Math.min(0.12, (target.bodyBox.width - 1.8) * 0.04)
        : 0;
    const anchorLimit = isInteriorMark
      ? 0.25
      : target.kind === "word"
        ? isVowelLike
          ? 0.5 + wideVowelBonus
          : 0.42
        : 0.32;
    return { expected, refMidY, isInteriorMark, anchorLimit };
  });

  // Global minimum-distance assignment so an earlier diacritic cannot steal a mark
  // drawn closer to an adjacent diacritic on the same side.
  const candidates: { expIdx: number; userIdx: number; dist: number }[] = [];
  for (let expIdx = 0; expIdx < expectedMeta.length; expIdx += 1) {
    const { expected, refMidY, isInteriorMark, anchorLimit } = expectedMeta[expIdx];
    for (let userIdx = 0; userIdx < userMarks.length; userIdx += 1) {
      const u = userMarks[userIdx];
      const userSide = u.centroid.y < refMidY ? ("above" as const) : ("below" as const);
      if (!isInteriorMark && userSide !== expected.placement) continue;
      const dist = pointDistance(u.centroid, expected.anchor);
      if (dist <= anchorLimit) {
        candidates.push({ expIdx, userIdx, dist });
      }
    }
  }
  candidates.sort((a, b) => a.dist - b.dist);

  const matchedExpected = new Array<boolean>(expectedDiacritics.length).fill(false);
  let matchedCount = 0;
  let wrongSideCount = 0;
  const matchedRecords: { expected: TargetDiacritic; refMidY: number; centroid: StrokePoint }[] =
    [];

  for (const cand of candidates) {
    if (matchedExpected[cand.expIdx] || userMarks[cand.userIdx].used) continue;
    matchedExpected[cand.expIdx] = true;
    userMarks[cand.userIdx].used = true;
    matchedRecords.push({
      expected: expectedMeta[cand.expIdx].expected,
      refMidY: expectedMeta[cand.expIdx].refMidY,
      centroid: userMarks[cand.userIdx].centroid,
    });
    matchedCount += 1;
  }

  for (let expIdx = 0; expIdx < expectedDiacritics.length; expIdx += 1) {
    if (matchedExpected[expIdx]) continue;
    const misplacedIdx = userMarks.findIndex(
      (u) =>
        !u.used &&
        matchedRecords.every(
          (mr) =>
            pointDistance(u.centroid, mr.centroid) > 0.24 &&
            pointDistance(u.centroid, mr.expected.anchor) > 0.28
        )
    );
    if (misplacedIdx >= 0) {
      userMarks[misplacedIdx].used = true;
      wrongSideCount += 1;
    }
  }

  // Absorb companion strokes belonging to multi-stroke Zow'e vowels (e.g. 2 dashes of ܹ or ̈)
  // or repeated taps on the same mark, while keeping strict base-vs-variant separation on letters.
  const unexpected = userMarks.some((u) => {
    if (u.used) return false;
    if (!isDetachedMarkStroke(u.stroke, target.bodyPoints)) return false;

    const belongsToMatchedMark = matchedRecords.some((mr) => {
      const isMultiStrokeCapable =
        mr.expected.kind === "vowel_mark" ||
        mr.expected.kind === "double_dot" ||
        mr.expected.kind === "tilde";
      const clusterRadius = isMultiStrokeCapable ? 0.3 : 0.075;
      const anchorRadius = isMultiStrokeCapable ? 0.34 : 0.085;
      const uSide = u.centroid.y < mr.refMidY ? ("above" as const) : ("below" as const);
      return (
        uSide === mr.expected.placement &&
        (pointDistance(u.centroid, mr.centroid) <= clusterRadius ||
          pointDistance(u.centroid, mr.expected.anchor) <= anchorRadius)
      );
    });
    if (belongsToMatchedMark) return false;

    if (target.kind === "word" && expectedDiacritics.some((d) => d.kind === "vowel_mark")) {
      return expectedDiacritics.every((d) => pointDistance(u.centroid, d.anchor) > 0.42);
    }
    return true;
  });

  const missedDiacritics = expectedDiacritics.filter((_, idx) => !matchedExpected[idx]);
  const ratio = matchedCount / expectedDiacritics.length;
  return {
    score: unexpected ? Math.min(Math.round(ratio * 100), 40) : Math.round(ratio * 100),
    missing: matchedCount + wrongSideCount < expectedDiacritics.length,
    wrongSide: wrongSideCount > 0,
    unexpected,
    missedDiacritics,
  };
}
