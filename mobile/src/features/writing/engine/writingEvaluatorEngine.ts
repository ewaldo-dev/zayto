import {
  BodyCoveragePoint,
  GuidedStrokeProgress,
  StrokePoint,
  TargetDiacritic,
  WritingEvaluationResult,
  WritingFeedbackCode,
  WritingStage,
  WritingTarget,
} from "../model/writingTypes";
import {
  computeBoundingBox,
  distanceToPolyline,
  pointDistance,
  resampleStroke,
  smoothStroke,
  strokePathLength,
} from "./strokeGeometry";

const GUIDED_CHECKPOINTS = 18;
const PASS_THRESHOLD = 75;
const CLOSE_THRESHOLD = 55;
const MAX_SAMPLED_USER_POINTS = 320;
const MIN_FREEHAND_SCALE = 0.65;
const MAX_FREEHAND_SCALE = 1.38;

const FEEDBACK_MESSAGES_NL: Record<WritingFeedbackCode, string> = {
  excellent: "Uitstekend geschreven!",
  good: "Goed gedaan!",
  wrong_direction: "Begin aan de rechterkant en schrijf naar links.",
  missing_diacritic: "Vergeet de punt of het klinkerteken niet.",
  diacritic_wrong_side: "Let op de plek van de punt of het klinkerteken (boven of onder).",
  shape_off: "De vorm wijkt nog iets af. Bekijk het voorbeeld en probeer opnieuw.",
  too_short: "Teken de volledige vorm voordat je controleert.",
};

export interface EvaluateDrawingOptions {
  stage?: WritingStage;
}

/**
 * Evaluates live RTL checkpoint progress during guided tracing on a single target stroke.
 * All coordinates are expected in the target's normalized viewBox space.
 */
export function evaluateGuidedProgress(
  userStroke: readonly StrokePoint[],
  targetStroke: readonly StrokePoint[],
  corridorRadius?: number
): GuidedStrokeProgress {
  if (userStroke.length === 0 || targetStroke.length < 2) {
    return { progress: 0, isOnTrack: true, completed: false, wrongDirection: false };
  }

  const effectiveRadius =
    corridorRadius ?? Math.min(0.2, Math.max(0.09, strokePathLength(targetStroke) * 0.2));
  const checkpoints = resampleStroke(targetStroke, GUIDED_CHECKPOINTS);
  const sampledUser =
    userStroke.length >= 2
      ? resampleStroke(userStroke, Math.max(userStroke.length, GUIDED_CHECKPOINTS * 2))
      : userStroke;
  let reachedIndex = 0;

  for (const pt of sampledUser) {
    const lookAheadEnd = Math.min(checkpoints.length - 1, reachedIndex + 3);
    for (let idx = reachedIndex; idx <= lookAheadEnd; idx += 1) {
      if (pointDistance(pt, checkpoints[idx]) <= effectiveRadius) {
        reachedIndex = idx;
      }
    }
  }

  const latest = userStroke[userStroke.length - 1];
  const isOnTrack = distanceToPolyline(latest, checkpoints) <= effectiveRadius * 1.15;
  const progress = reachedIndex / (checkpoints.length - 1);

  let wrongDirection = false;
  if (userStroke.length >= 2 && progress < 0.7) {
    const startDistToEnd = pointDistance(userStroke[0], checkpoints[checkpoints.length - 1]);
    const startDistToStart = pointDistance(userStroke[0], checkpoints[0]);
    if (startDistToEnd < startDistToStart * 0.7) {
      wrongDirection = true;
    }
  }

  return {
    progress,
    isOnTrack,
    completed: progress >= 0.88 && !wrongDirection,
    wrongDirection,
  };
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

function bboxCenter(strokes: readonly (readonly StrokePoint[])[]): StrokePoint {
  const box = computeBoundingBox(strokes);
  return { x: box.minX + box.width / 2, y: box.minY + box.height / 2 };
}

/**
 * Resamples strokes at uniform arc-length spacing so longer scribbles generate
 * proportionally more points and cannot hide extra ink.
 */
function sampleStrokesBySpacing(
  strokes: readonly (readonly StrokePoint[])[],
  spacing: number,
  maxTotalPoints: number
): StrokePoint[][] {
  const lengths = strokes.map((s) => strokePathLength(s));
  const totalLen = lengths.reduce((acc, v) => acc + v, 0);
  const effectiveSpacing =
    totalLen / Math.max(spacing, 1e-4) > maxTotalPoints ? totalLen / maxTotalPoints : spacing;

  return strokes.map((stroke, idx) => {
    if (stroke.length <= 1 || lengths[idx] < 1e-5) {
      return stroke.map((p) => ({ x: p.x, y: p.y }));
    }
    const count = Math.max(
      4,
      Math.min(maxTotalPoints, Math.round(lengths[idx] / effectiveSpacing) + 1)
    );
    return resampleStroke(smoothStroke(stroke), count);
  });
}

function pointCoverage(dist: number, tau: number): number {
  const core = tau * 0.55;
  if (dist <= core) return 1;
  const falloff = tau * 0.85;
  const z = (dist - core) / Math.max(falloff, 1e-5);
  return Math.exp(-z * z);
}

interface OrientedPoint {
  x: number;
  y: number;
  tx: number;
  ty: number;
  hasTangent: boolean;
}

function buildOrientedCloud(strokes: readonly (readonly StrokePoint[])[]): OrientedPoint[] {
  const out: OrientedPoint[] = [];
  for (const stroke of strokes) {
    for (let i = 0; i < stroke.length; i += 1) {
      const prev = stroke[Math.max(0, i - 1)];
      const next = stroke[Math.min(stroke.length - 1, i + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const mag = Math.hypot(dx, dy);
      out.push({
        x: stroke[i].x,
        y: stroke[i].y,
        tx: mag > 1e-5 ? dx / mag : 0,
        ty: mag > 1e-5 ? dy / mag : 0,
        hasTangent: mag > 1e-5,
      });
    }
  }
  return out;
}

function nearestOrientedMatch(
  pt: StrokePoint,
  cloud: readonly OrientedPoint[]
): { dist: number; idx: number } {
  let bestDist = Infinity;
  let bestIdx = 0;
  for (let i = 0; i < cloud.length; i += 1) {
    const d = Math.hypot(pt.x - cloud[i].x, pt.y - cloud[i].y);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return { dist: bestDist, idx: bestIdx };
}

/**
 * Effective clearance from a user point to the filled font body (0 when inside ink thickness).
 * Ensures single-line traces inside thick triangular/teardrop regions (Shin, Dolath, Rish)
 * get 100% precision without requiring the user to color in thick shapes.
 */
function distanceToFilledBody(pt: StrokePoint, bodyPoints: readonly BodyCoveragePoint[]): number {
  let best = Infinity;
  for (let i = 0; i < bodyPoints.length; i += 1) {
    const bp = bodyPoints[i];
    // Only grant extra thickness clearance on genuinely thick filled areas (Shin triangle, Dolath bulb)
    const extraThick = Math.max(0, bp.r - 0.042);
    const d = Math.max(0, Math.hypot(pt.x - bp.x, pt.y - bp.y) - extraThick * 1.15);
    if (d < best) best = d;
  }
  return best;
}

interface PartitionedUserStrokes {
  skeleton: StrokePoint[][];
  diacritics: StrokePoint[][];
}

/**
 * Separates skeleton strokes from diacritic strokes (dots / Zow'e).
 * - When target expects 0 diacritics, all strokes stay in skeleton so stray marks hurt Precision.
 * - When target expects diacritics, preserves at least `expectedSkeletonCount` longest strokes
 *   as skeleton so short consonant chunks (e.g. in ܕܰܪ) are never misclassified as diacritics.
 */
function partitionUserStrokes(
  userStrokes: readonly (readonly StrokePoint[])[],
  target: WritingTarget
): PartitionedUserStrokes {
  const nonEmpty = userStrokes.filter((s) => s.length > 0).map((s) => s.map((p) => ({ ...p })));
  if (target.diacritics.length === 0 || nonEmpty.length <= 1) {
    return { skeleton: nonEmpty, diacritics: [] };
  }

  const lengths = nonEmpty.map((s) => strokePathLength(s));
  const indexed = nonEmpty.map((stroke, idx) => ({ stroke, idx, len: lengths[idx] }));
  const sortedByLenDesc = [...indexed].sort((a, b) => b.len - a.len);

  const expectedSkelCount = Math.min(target.skeletonStrokes.length, nonEmpty.length);
  const skeletonIdxSet = new Set<number>();
  for (let i = 0; i < expectedSkelCount; i += 1) {
    skeletonIdxSet.add(sortedByLenDesc[i].idx);
  }

  const minSkelLen = sortedByLenDesc[Math.max(0, expectedSkelCount - 1)]?.len ?? 0.2;
  const diacriticThreshold = Math.max(0.22, minSkelLen * 0.85);

  const skeleton: StrokePoint[][] = [];
  const diacritics: StrokePoint[][] = [];

  for (const item of indexed) {
    if (skeletonIdxSet.has(item.idx)) {
      skeleton.push(item.stroke);
    } else if (item.len <= diacriticThreshold || item.stroke.length <= 3) {
      diacritics.push(item.stroke);
    } else {
      skeleton.push(item.stroke);
    }
  }

  return { skeleton, diacritics };
}

interface AlignedUserInput {
  skeleton: StrokePoint[][];
  diacritics: StrokePoint[][];
}

/**
 * Aligns user strokes to the reference target space according to the active stage:
 * - guided / faded: anchored directly to target coordinates (allows tiny fingertip micro-shift).
 * - freehand: centroid translation + bounded uniform diagonal scale preserving aspect ratio.
 */
function alignUserToTarget(
  userSkeleton: readonly (readonly StrokePoint[])[],
  userDiacritics: readonly (readonly StrokePoint[])[],
  target: WritingTarget,
  stage: WritingStage
): AlignedUserInput {
  const refBox = computeBoundingBox(target.skeletonStrokes);
  const refDiag = Math.max(Math.hypot(refBox.width, refBox.height), 0.35);

  if (stage === "guided" || stage === "faded") {
    const uCenter = bboxCenter(userSkeleton);
    const rCenter = bboxCenter(target.skeletonStrokes);
    const dx = rCenter.x - uCenter.x;
    const dy = rCenter.y - uCenter.y;
    const dist = Math.hypot(dx, dy);
    const maxMicroShift = Math.max(0.04, refDiag * 0.07);
    const shiftFactor = dist > maxMicroShift && dist > 1e-6 ? maxMicroShift / dist : 1;
    const sdx = dx * shiftFactor;
    const sdy = dy * shiftFactor;

    const shift = (s: readonly StrokePoint[]) => s.map((p) => ({ x: p.x + sdx, y: p.y + sdy }));
    return {
      skeleton: userSkeleton.map(shift),
      diacritics: userDiacritics.map(shift),
    };
  }

  // Freehand: uniform aspect-ratio-preserving scale clamped to realistic human handwriting range
  const uBox = computeBoundingBox(userSkeleton);
  const uDiag = Math.max(Math.hypot(uBox.width, uBox.height), 1e-4);
  const rawScale = refDiag / uDiag;
  const uniformScale = Math.max(MIN_FREEHAND_SCALE, Math.min(MAX_FREEHAND_SCALE, rawScale));
  const uCenter = bboxCenter(userSkeleton);
  const rCenter = bboxCenter(target.skeletonStrokes);

  const transform = (s: readonly StrokePoint[]) =>
    s.map((p) => ({
      x: rCenter.x + (p.x - uCenter.x) * uniformScale,
      y: rCenter.y + (p.y - uCenter.y) * uniformScale,
    }));

  return {
    skeleton: userSkeleton.map(transform),
    diacritics: userDiacritics.map(transform),
  };
}

/**
 * Computes monotonic progression [-1..1] of matched reference indices along ordered user strokes.
 * Near +1 means faithful RTL/top-to-bottom progression; near -1 means reversed (even on C-hooks).
 */
function computeOrderProgression(matchedIndices: readonly number[]): number {
  if (matchedIndices.length < 6) return 0;
  let forwardPairs = 0;
  let backwardPairs = 0;
  const stride = Math.max(1, Math.floor(matchedIndices.length / 26));
  for (let i = 0; i < matchedIndices.length; i += stride) {
    for (let k = i + stride; k < matchedIndices.length; k += stride) {
      const diff = matchedIndices[k] - matchedIndices[i];
      if (diff > 1) forwardPairs += 1;
      else if (diff < -1) backwardPairs += 1;
    }
  }
  const total = forwardPairs + backwardPairs;
  return total > 0 ? (forwardPairs - backwardPairs) / total : 0;
}

interface SkeletonEvalResult {
  score: number;
  wrongDirection: boolean;
  isIncomplete: boolean;
}

function evaluateSkeletonBidirectional(
  alignedUserSkeleton: readonly (readonly StrokePoint[])[],
  target: WritingTarget,
  stage: WritingStage
): SkeletonEvalResult {
  const refSkeleton = target.skeletonStrokes;
  if (alignedUserSkeleton.length === 0 || refSkeleton.length === 0) {
    return { score: 0, wrongDirection: false, isIncomplete: true };
  }

  const hasBodyPoints = target.bodyPoints.length > 0;
  const isSingleLoopLetter = target.kind === "letter" && target.hasClosedLoop;
  const refBox = hasBodyPoints
    ? computeBoundingBox([target.bodyPoints])
    : computeBoundingBox(refSkeleton);
  const refDiag = Math.max(Math.hypot(refBox.width, refBox.height), 0.35);
  const spacing = Math.max(0.018, refDiag / 28);

  const sampledRef = sampleStrokesBySpacing(refSkeleton, spacing, MAX_SAMPLED_USER_POINTS);
  const sampledUser = sampleStrokesBySpacing(alignedUserSkeleton, spacing, MAX_SAMPLED_USER_POINTS);

  const refCloud = buildOrientedCloud(sampledRef);
  const userCloud = buildOrientedCloud(sampledUser);
  if (refCloud.length === 0 || userCloud.length === 0) {
    return { score: 0, wrongDirection: false, isIncomplete: true };
  }

  // Tolerance radius: fingertip floor for small glyphs, capped at letter-scale for multi-letter words
  const tau =
    stage === "guided"
      ? Math.min(0.112, Math.max(0.072, refDiag * 0.108))
      : Math.min(0.115, Math.max(0.072, refDiag * 0.11));

  // 1. Recall (Reference Body -> User): genuinely thick regions expand tolerance by excess thickness
  //    so single-line finger traces over Shin's triangle or Dolath's bulb never need coloring in.
  let recall = 0;
  if (hasBodyPoints) {
    let recallSum = 0;
    for (let i = 0; i < target.bodyPoints.length; i += 1) {
      const bp = target.bodyPoints[i];
      const { dist } = nearestOrientedMatch(bp, userCloud);
      const extraThick = Math.max(0, bp.r - 0.042);
      const localTau = tau + extraThick * 1.25;
      recallSum += pointCoverage(dist, localTau);
    }
    recall = recallSum / target.bodyPoints.length;
  } else {
    let recallSum = 0;
    for (let i = 0; i < refCloud.length; i += 1) {
      const { dist } = nearestOrientedMatch(refCloud[i], userCloud);
      recallSum += pointCoverage(dist, tau);
    }
    recall = recallSum / refCloud.length;
  }

  // 2. Precision (User -> Filled Body) + local tangent alignment + ordered index progression
  let precisionSum = 0;
  let tangentCosSum = 0;
  let tangentCount = 0;
  const matchedIndices: number[] = [];

  for (let i = 0; i < userCloud.length; i += 1) {
    const up = userCloud[i];
    const bodyDist = hasBodyPoints
      ? distanceToFilledBody(up, target.bodyPoints)
      : nearestOrientedMatch(up, refCloud).dist;
    const cov = pointCoverage(bodyDist, tau);
    precisionSum += cov;

    const { idx } = nearestOrientedMatch(up, refCloud);
    matchedIndices.push(idx);

    const rp = refCloud[idx];
    if (up.hasTangent && rp.hasTangent && cov > 0.2) {
      const dot = up.tx * rp.tx + up.ty * rp.ty;
      // Closed-loop letters (Mim, Waw, He, Teth) may be traced CW or CCW legitimately
      tangentCosSum += isSingleLoopLetter ? Math.abs(dot) : dot;
      tangentCount += 1;
    }
  }
  const precision = precisionSum / userCloud.length;

  // Endpoint anchor consistency: strong on open glyphs (separates circle from Beth), light on loops
  const uFirst = userCloud[0];
  const uLast = userCloud[userCloud.length - 1];
  const rFirst = refCloud[0];
  const rLast = refCloud[refCloud.length - 1];
  const startCov = pointCoverage(pointDistance(uFirst, rFirst), tau * 1.45);
  const endCov = pointCoverage(pointDistance(uLast, rLast), tau * 1.45);
  const endpointScore = 0.5 * (startCov + endCov);

  // Geometric bidirectional score: requires BOTH high Recall and high Precision
  const f1 = precision + recall > 1e-6 ? (2 * precision * recall) / (precision + recall) : 0;
  const minPR = Math.min(precision, recall);
  let score = isSingleLoopLetter
    ? 100 * (0.62 * f1 + 0.38 * minPR)
    : 100 * (0.52 * f1 + 0.3 * minPR + 0.18 * endpointScore);

  // Aspect ratio guard: allow any user aspect ratio within the natural [centerline..filledBody] band
  const refSkelBox = computeBoundingBox(refSkeleton);
  const uBox = computeBoundingBox(alignedUserSkeleton);
  const rSkelAspect = (refSkelBox.width + 0.08) / (refSkelBox.height + 0.08);
  const rBodyAspect = (refBox.width + 0.08) / (refBox.height + 0.08);
  const minRefAspect = Math.min(rSkelAspect, rBodyAspect);
  const maxRefAspect = Math.max(rSkelAspect, rBodyAspect);
  const uAspect = (uBox.width + 0.08) / (uBox.height + 0.08);
  const aspectRatioDiff =
    uAspect < minRefAspect
      ? minRefAspect / uAspect
      : uAspect > maxRefAspect
        ? uAspect / maxRefAspect
        : 1;
  if (aspectRatioDiff > 1.38) {
    score *= Math.max(0.6, 1.38 / aspectRatioDiff);
  }

  // Open vs closed loop guard: active on open shapes AND pure tail-less closed loops (e.g. Waw)
  const rClosure = pointDistance(rFirst, rLast) / refDiag;
  const uClosure = pointDistance(uFirst, uLast) / refDiag;
  const isPureClosedLoop = isSingleLoopLetter && rClosure < 0.16;
  if (!isSingleLoopLetter || isPureClosedLoop) {
    const closureGap = Math.abs(rClosure - uClosure);
    const gapThreshold = isPureClosedLoop ? 0.2 : 0.32;
    const slope = isPureClosedLoop ? 1.5 : 0.9;
    if (closureGap > gapThreshold) {
      score *= Math.max(0.55, 1 - (closureGap - gapThreshold) * slope);
    }
  }

  // Direction & orientation check (disabled for rotational loop spin on single closed-loop letters)
  const meanTangentCos = tangentCount > 0 ? tangentCosSum / tangentCount : 0;
  const orderProgression = computeOrderProgression(matchedIndices);
  const wrongDirection =
    !isSingleLoopLetter && f1 >= 0.45 && (orderProgression < -0.3 || meanTangentCos < -0.45);

  if (!wrongDirection && tangentCount >= 6) {
    const orientFactor = Math.max(
      0.55,
      Math.min(1, 0.55 + ((meanTangentCos - 0.15) / 0.65) * 0.45)
    );
    score *= orientFactor;
  }

  // 3. Ink length ratio penalty (using smoothed resampled strokes; generous upper bound for compact bulbs)
  const refLen = sampledRef.reduce((acc, s) => acc + strokePathLength(s), 0);
  const userLen = sampledUser.reduce((acc, s) => acc + strokePathLength(smoothStroke(s)), 0);
  const inkRatio = refLen > 1e-4 ? userLen / refLen : 1;
  const maxInkRatio = refLen < 0.55 ? 1.9 : 1.48;
  const minInkRatio = isSingleLoopLetter && recall >= 0.82 ? 0.56 : 0.72;

  let isIncomplete = false;
  if (inkRatio < minInkRatio) {
    score *= Math.max(0.25, inkRatio / minInkRatio);
    if (inkRatio < 0.64 || recall < 0.66) {
      isIncomplete = true;
    }
  } else if (inkRatio > maxInkRatio) {
    score *= Math.max(0.2, maxInkRatio / inkRatio);
  }
  if (recall < 0.62) {
    isIncomplete = true;
  }

  // 4. Extra disconnected strokes penalty (e.g. 3-stroke smiley on 1-stroke Olaf)
  const extraStrokes = Math.max(0, alignedUserSkeleton.length - refSkeleton.length);
  if (extraStrokes === 1) {
    score *= 0.94;
  } else if (extraStrokes >= 2) {
    score *= Math.max(0.4, 1 - 0.24 * (extraStrokes - 1));
  }

  if (wrongDirection) {
    score = Math.min(score, 44);
  } else if (isIncomplete) {
    score = Math.min(score, 58);
  }

  return {
    score: Math.max(0, Math.min(100, Math.round(score))),
    wrongDirection,
    isIncomplete,
  };
}

function evaluateDiacritics(
  alignedUserSkeleton: readonly (readonly StrokePoint[])[],
  alignedUserDiacritics: readonly (readonly StrokePoint[])[],
  expectedDiacritics: readonly TargetDiacritic[]
): { score: number; missing: boolean; wrongSide: boolean } {
  if (expectedDiacritics.length === 0) {
    return { score: 100, missing: false, wrongSide: false };
  }
  if (alignedUserDiacritics.length === 0) {
    return { score: 0, missing: true, wrongSide: false };
  }

  const skelBox = computeBoundingBox(alignedUserSkeleton);
  const skelMidY = skelBox.minY + skelBox.height * 0.5;
  const maxHorizontalTolerance = Math.max(0.42, skelBox.width * 0.55);

  const userMarks = alignedUserDiacritics.map((s) => {
    const c = strokeCentroid(s);
    return {
      centroid: c,
      side: c.y < skelMidY ? ("above" as const) : ("below" as const),
      used: false,
    };
  });

  let matchedCount = 0;
  let wrongSideCount = 0;

  for (const expected of expectedDiacritics) {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < userMarks.length; i += 1) {
      const u = userMarks[i];
      if (u.used || u.side !== expected.placement) continue;
      const dx = Math.abs(u.centroid.x - expected.anchor.x);
      if (dx <= maxHorizontalTolerance) {
        const d = pointDistance(u.centroid, expected.anchor);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
    }

    if (bestIdx >= 0) {
      userMarks[bestIdx].used = true;
      matchedCount += 1;
    } else {
      const otherSideIdx = userMarks.findIndex((u) => !u.used);
      if (otherSideIdx >= 0) {
        userMarks[otherSideIdx].used = true;
        wrongSideCount += 1;
      }
    }
  }

  const ratio = matchedCount / expectedDiacritics.length;
  return {
    score: Math.round(ratio * 100),
    missing: matchedCount + wrongSideCount < expectedDiacritics.length,
    wrongSide: wrongSideCount > 0,
  };
}

/**
 * Evaluates a completed drawing against a WritingTarget using stage-aware bidirectional matching:
 * - guided / faded: anchored to the visible ghost guide in target coordinates.
 * - freehand: position- and bounded uniform-scale-invariant while preserving aspect ratio.
 */
export function evaluateDrawing(
  userStrokes: readonly (readonly StrokePoint[])[],
  target: WritingTarget,
  options: EvaluateDrawingOptions = {}
): WritingEvaluationResult {
  const stage = options.stage ?? "freehand";
  const totalUserLen = userStrokes.reduce((acc, s) => acc + strokePathLength(s), 0);

  if (userStrokes.length === 0 || (totalUserLen < 0.06 && userStrokes.every((s) => s.length < 3))) {
    return {
      totalScore: 0,
      skeletonScore: 0,
      diacriticScore: 0,
      tier: "retry",
      feedbackCode: "too_short",
      feedbackNl: FEEDBACK_MESSAGES_NL.too_short,
    };
  }

  const { skeleton, diacritics } = partitionUserStrokes(userStrokes, target);
  const aligned = alignUserToTarget(skeleton, diacritics, target, stage);
  const skelResult = evaluateSkeletonBidirectional(aligned.skeleton, target, stage);
  const diacResult = evaluateDiacritics(aligned.skeleton, aligned.diacritics, target.diacritics);

  const hasDiacritics = target.diacritics.length > 0;
  let totalScore = hasDiacritics
    ? Math.round(skelResult.score * 0.75 + diacResult.score * 0.25)
    : skelResult.score;

  // Prevent false passes when direction is reversed, incomplete, or a distinguishing dot is wrong
  if (skelResult.wrongDirection) {
    totalScore = Math.min(totalScore, 44);
  } else if (diacResult.wrongSide) {
    totalScore = Math.min(totalScore, 48);
  } else if (diacResult.missing && target.diacritics.some((d) => d.kind === "dot")) {
    totalScore = Math.min(totalScore, 58);
  } else if (skelResult.isIncomplete) {
    totalScore = Math.min(totalScore, 60);
  }

  let feedbackCode: WritingFeedbackCode = "shape_off";
  if (skelResult.wrongDirection) {
    feedbackCode = "wrong_direction";
  } else if (diacResult.wrongSide) {
    feedbackCode = "diacritic_wrong_side";
  } else if (diacResult.missing) {
    feedbackCode = "missing_diacritic";
  } else if (skelResult.isIncomplete) {
    feedbackCode = "too_short";
  } else if (totalScore >= 88) {
    feedbackCode = "excellent";
  } else if (totalScore >= PASS_THRESHOLD) {
    feedbackCode = "good";
  }

  const tier =
    totalScore >= PASS_THRESHOLD ? "pass" : totalScore >= CLOSE_THRESHOLD ? "close" : "retry";

  return {
    totalScore,
    skeletonScore: skelResult.score,
    diacriticScore: diacResult.score,
    tier,
    feedbackCode,
    feedbackNl: FEEDBACK_MESSAGES_NL[feedbackCode],
  };
}

/**
 * Convenience wrapper for freehand evaluation.
 */
export function evaluateFreehandDrawing(
  userStrokes: readonly (readonly StrokePoint[])[],
  target: WritingTarget
): WritingEvaluationResult {
  return evaluateDrawing(userStrokes, target, { stage: "freehand" });
}
