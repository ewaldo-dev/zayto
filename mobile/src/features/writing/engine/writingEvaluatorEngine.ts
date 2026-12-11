import {
  BodyCoveragePoint,
  StrokePoint,
  TargetDiacritic,
  WritingEvaluationResult,
  WritingFeedbackCode,
  WritingStage,
  WritingTarget,
} from "../model/writingTypes";
import {
  computeBoundingBox,
  pointDistance,
  resampleStroke,
  smoothStroke,
  strokePathLength,
} from "./strokeGeometry";

const PASS_THRESHOLD = 75;
const CLOSE_THRESHOLD = 55;
const MAX_SAMPLED_USER_POINTS = 320;
const MIN_FREEHAND_SCALE = 0.65;
const MAX_FREEHAND_SCALE = 1.38;

const FEEDBACK_MESSAGES_NL: Record<WritingFeedbackCode, string> = {
  excellent: "Uitstekend geschreven!",
  good: "Goed gedaan!",
  wrong_direction: "Schrijf van rechts naar links.",
  missing_diacritic: "Vergeet de punt of het klinkerteken niet.",
  diacritic_wrong_side: "Let op de plek van de punt of het klinkerteken (boven of onder).",
  shape_off: "De vorm wijkt nog iets af. Bekijk het voorbeeld en probeer opnieuw.",
  too_short: "Teken de volledige vorm voordat je controleert.",
};

export interface EvaluateDrawingOptions {
  stage?: WritingStage;
}

/**
 * Effective clearance from a point to the filled font body (0 when inside excess thickness).
 * Keeps thin strokes sharp while letting a single finger line pass cleanly through thick
 * triangular or teardrop regions (Shin, Dolath, Rish) without needing to color them in.
 */
function distanceToFilledBody(pt: StrokePoint, bodyPoints: readonly BodyCoveragePoint[]): number {
  let best = Infinity;
  for (let i = 0; i < bodyPoints.length; i += 1) {
    const bp = bodyPoints[i];
    const extraThick = Math.max(0, bp.r - 0.042);
    const d = Math.max(0, Math.hypot(pt.x - bp.x, pt.y - bp.y) - extraThick * 1.15);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Live on-glyph check used in guided mode to tint the active finger stroke green while on
 * the letter or diacritic and terracotta when drifting outside.
 */
export function isPointNearTarget(pt: StrokePoint, target: WritingTarget): boolean {
  const bodyDiag = Math.max(Math.hypot(target.bodyBox.width, target.bodyBox.height), 0.35);
  const tolerance = Math.min(0.14, Math.max(0.09, bodyDiag * 0.14));
  if (distanceToFilledBody(pt, target.bodyPoints) <= tolerance) {
    return true;
  }
  return target.diacritics.some((d) => pointDistance(pt, d.anchor) <= tolerance * 1.2);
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
  const core = tau * 0.45;
  if (dist <= core) return 1;
  const falloff = tau * 0.6;
  const z = (dist - core) / Math.max(falloff, 1e-5);
  return Math.exp(-z * z);
}

function nearestPointDistance(pt: StrokePoint, cloud: readonly StrokePoint[]): number {
  let best = Infinity;
  for (let i = 0; i < cloud.length; i += 1) {
    const d = Math.hypot(pt.x - cloud[i].x, pt.y - cloud[i].y);
    if (d < best) best = d;
  }
  return best;
}

interface PartitionedUserStrokes {
  body: StrokePoint[][];
  diacritics: StrokePoint[][];
}

/**
 * Separates consonant body strokes from diacritic strokes (dots / Zow'e).
 * When 0 diacritics are expected, all strokes stay in body so stray marks hurt Precision.
 */
function partitionUserStrokes(
  userStrokes: readonly (readonly StrokePoint[])[],
  target: WritingTarget
): PartitionedUserStrokes {
  const nonEmpty = userStrokes.filter((s) => s.length > 0).map((s) => s.map((p) => ({ ...p })));
  if (target.diacritics.length === 0 || nonEmpty.length <= 1) {
    return { body: nonEmpty, diacritics: [] };
  }

  const indexed = nonEmpty.map((stroke, idx) => ({
    stroke,
    idx,
    len: strokePathLength(stroke),
  }));
  const sortedDesc = [...indexed].sort((a, b) => b.len - a.len);

  const expectedBodyCount = Math.min(target.expectedChunkCount, nonEmpty.length);
  const bodyIdxSet = new Set<number>();
  for (let i = 0; i < expectedBodyCount; i += 1) {
    bodyIdxSet.add(sortedDesc[i].idx);
  }

  const minBodyLen = sortedDesc[Math.max(0, expectedBodyCount - 1)]?.len ?? 0.2;
  const diacriticThreshold = Math.max(0.22, minBodyLen * 0.85);

  const body: StrokePoint[][] = [];
  const diacritics: StrokePoint[][] = [];
  for (const item of indexed) {
    if (bodyIdxSet.has(item.idx)) {
      body.push(item.stroke);
    } else if (item.len <= diacriticThreshold || item.stroke.length <= 3) {
      diacritics.push(item.stroke);
    } else {
      body.push(item.stroke);
    }
  }
  return { body, diacritics };
}

interface AlignedUserInput {
  body: StrokePoint[][];
  diacritics: StrokePoint[][];
}

/**
 * Stage-aware alignment:
 * - guided / faded: anchored directly to canvas target position (only tiny fingertip micro-shift).
 * - freehand: centroid translation + bounded uniform diagonal scaling preserving aspect ratio.
 */
function alignUserToTarget(
  userBody: readonly (readonly StrokePoint[])[],
  userDiacritics: readonly (readonly StrokePoint[])[],
  target: WritingTarget,
  stage: WritingStage
): AlignedUserInput {
  const refBox = target.bodyBox;
  const refDiag = Math.max(Math.hypot(refBox.width, refBox.height), 0.35);
  const rCenter = { x: refBox.minX + refBox.width / 2, y: refBox.minY + refBox.height / 2 };

  if (stage === "guided" || stage === "faded") {
    const uCenter = bboxCenter(userBody);
    const dx = rCenter.x - uCenter.x;
    const dy = rCenter.y - uCenter.y;
    const dist = Math.hypot(dx, dy);
    const maxMicroShift = Math.max(0.04, refDiag * 0.07);
    const shiftFactor = dist > maxMicroShift && dist > 1e-6 ? maxMicroShift / dist : 1;
    const sdx = dx * shiftFactor;
    const sdy = dy * shiftFactor;

    const shift = (s: readonly StrokePoint[]) => s.map((p) => ({ x: p.x + sdx, y: p.y + sdy }));
    return { body: userBody.map(shift), diacritics: userDiacritics.map(shift) };
  }

  const uBox = computeBoundingBox(userBody);
  const uDiag = Math.max(Math.hypot(uBox.width, uBox.height), 1e-4);
  const uniformScale = Math.max(MIN_FREEHAND_SCALE, Math.min(MAX_FREEHAND_SCALE, refDiag / uDiag));
  const uCenter = bboxCenter(userBody);

  const transform = (s: readonly StrokePoint[]) =>
    s.map((p) => ({
      x: rCenter.x + (p.x - uCenter.x) * uniformScale,
      y: rCenter.y + (p.y - uCenter.y) * uniformScale,
    }));

  return { body: userBody.map(transform), diacritics: userDiacritics.map(transform) };
}

/**
 * Simple global RTL check for words and wide single letters (width > height * 1.2).
 * Compares the mean X of the first quarter of drawn points against the last quarter:
 * never penalizes closed-loop spin (Mim, Waw, Semkat), but catches full LTR writing.
 */
function isClearlyLeftToRight(
  sampledUserStrokes: readonly (readonly StrokePoint[])[],
  target: WritingTarget
): boolean {
  const isWideGlyph = target.bodyBox.width > target.bodyBox.height * 1.2;
  if (target.kind !== "word" && !isWideGlyph) return false;

  const pts = sampledUserStrokes.flat();
  if (pts.length < 8) return false;

  const qSize = Math.max(2, Math.floor(pts.length * 0.25));
  let startX = 0;
  let endX = 0;
  for (let i = 0; i < qSize; i += 1) {
    startX += pts[i].x;
    endX += pts[pts.length - 1 - i].x;
  }
  const meanStartX = startX / qSize;
  const meanEndX = endX / qSize;

  return meanEndX - meanStartX > target.bodyBox.width * 0.26;
}

interface ShapeEvalResult {
  score: number;
  wrongDirection: boolean;
  isIncomplete: boolean;
}

function evaluateShapeOverlap(
  alignedUserBody: readonly (readonly StrokePoint[])[],
  target: WritingTarget,
  stage: WritingStage
): ShapeEvalResult {
  if (alignedUserBody.length === 0 || target.bodyPoints.length === 0) {
    return { score: 0, wrongDirection: false, isIncomplete: true };
  }

  const refBox = target.bodyBox;
  const refDiag = Math.max(Math.hypot(refBox.width, refBox.height), 0.35);
  const spacing = Math.max(0.018, refDiag / 28);

  const sampledUser = sampleStrokesBySpacing(alignedUserBody, spacing, MAX_SAMPLED_USER_POINTS);
  const userCloud = sampledUser.flat();
  if (userCloud.length === 0) {
    return { score: 0, wrongDirection: false, isIncomplete: true };
  }

  // Tolerance radius: fingertip floor for compact glyphs, capped at single-letter scale for words
  const tau =
    stage === "guided"
      ? Math.min(0.112, Math.max(0.072, refDiag * 0.108))
      : Math.min(0.115, Math.max(0.072, refDiag * 0.11));

  // 1. Recall (Reference Body -> User): thick filled areas expand tolerance by excess thickness
  let recallSum = 0;
  for (let i = 0; i < target.bodyPoints.length; i += 1) {
    const bp = target.bodyPoints[i];
    const dist = nearestPointDistance(bp, userCloud);
    const extraThick = Math.max(0, bp.r - 0.042);
    recallSum += pointCoverage(dist, tau + extraThick * 1.25);
  }
  const recall = recallSum / target.bodyPoints.length;

  // 2. Precision (User -> Filled Body): penalizes all ink drawn outside the glyph
  let precisionSum = 0;
  for (let i = 0; i < userCloud.length; i += 1) {
    precisionSum += pointCoverage(distanceToFilledBody(userCloud[i], target.bodyPoints), tau);
  }
  const precision = precisionSum / userCloud.length;

  const f1 = precision + recall > 1e-6 ? (2 * precision * recall) / (precision + recall) : 0;
  const minPR = Math.min(precision, recall);
  let score = 100 * (0.62 * f1 + 0.38 * minPR);

  // 3. Aspect ratio check: penalizes gross proportion mismatch (e.g. circle on wide Beth or tall Olaf)
  //    Allows thin 1-line traces inside narrow bulbs (like Dolath/Rish) via generous floor padding.
  const uBox = computeBoundingBox(alignedUserBody);
  const pad = Math.min(0.14, refBox.width < 0.28 ? 0.14 : 0.08);
  const rAspect = (refBox.width + pad) / (refBox.height + pad);
  const uAspect = (uBox.width + pad) / (uBox.height + pad);
  const aspectRatioDiff = Math.max(rAspect / uAspect, uAspect / rAspect);
  if (aspectRatioDiff > 1.38) {
    score *= Math.max(0.55, 1.38 / aspectRatioDiff);
  }

  // 4. Ink length ratio check: rejects half-letters and back-and-forth scribbling
  const userLen = sampledUser.reduce((acc, s) => acc + strokePathLength(smoothStroke(s)), 0);
  const inkRatio = userLen / Math.max(target.expectedInkLength, 0.25);
  const maxInkRatio = target.expectedInkLength < 0.55 ? 1.95 : 1.55;

  let isIncomplete = recall < 0.62;
  if (inkRatio < 0.66) {
    score *= Math.max(0.25, inkRatio / 0.66);
    if (inkRatio < 0.58 || recall < 0.72) {
      isIncomplete = true;
    }
  } else if (inkRatio > maxInkRatio) {
    score *= Math.max(0.2, maxInkRatio / inkRatio);
  }

  // 5. Extra disconnected strokes penalty (e.g. 3-stroke smiley on 1-stroke Olaf)
  const extraStrokes = Math.max(0, alignedUserBody.length - target.expectedChunkCount);
  if (extraStrokes === 1) {
    score *= 0.95;
  } else if (extraStrokes >= 2) {
    score *= Math.max(0.4, 1 - 0.24 * (extraStrokes - 1));
  }

  // 6. Simple global RTL check on words and wide single letters
  const wrongDirection = f1 >= 0.45 && isClearlyLeftToRight(sampledUser, target);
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
  alignedUserBody: readonly (readonly StrokePoint[])[],
  alignedUserDiacritics: readonly (readonly StrokePoint[])[],
  expectedDiacritics: readonly TargetDiacritic[]
): { score: number; missing: boolean; wrongSide: boolean } {
  if (expectedDiacritics.length === 0) {
    return { score: 100, missing: false, wrongSide: false };
  }
  if (alignedUserDiacritics.length === 0) {
    return { score: 0, missing: true, wrongSide: false };
  }

  const bodyBox = computeBoundingBox(alignedUserBody);
  const bodyMidY = bodyBox.minY + bodyBox.height * 0.5;
  const maxHorizontalTolerance = Math.max(0.42, bodyBox.width * 0.55);

  const userMarks = alignedUserDiacritics.map((s) => {
    const c = strokeCentroid(s);
    return {
      centroid: c,
      side: c.y < bodyMidY ? ("above" as const) : ("below" as const),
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
 * Evaluates a completed drawing against a WritingTarget using stroke-order-free bidirectional
 * shape overlap, diacritic side matching, and a global RTL check for words and wide letters.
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
      shapeScore: 0,
      diacriticScore: 0,
      tier: "retry",
      feedbackCode: "too_short",
      feedbackNl: FEEDBACK_MESSAGES_NL.too_short,
    };
  }

  const { body, diacritics } = partitionUserStrokes(userStrokes, target);
  const aligned = alignUserToTarget(body, diacritics, target, stage);
  const shapeResult = evaluateShapeOverlap(aligned.body, target, stage);
  const diacResult = evaluateDiacritics(aligned.body, aligned.diacritics, target.diacritics);

  const hasDiacritics = target.diacritics.length > 0;
  let totalScore = hasDiacritics
    ? Math.round(shapeResult.score * 0.75 + diacResult.score * 0.25)
    : shapeResult.score;

  if (shapeResult.wrongDirection) {
    totalScore = Math.min(totalScore, 44);
  } else if (diacResult.wrongSide) {
    totalScore = Math.min(totalScore, 48);
  } else if (diacResult.missing && target.diacritics.some((d) => d.kind === "dot")) {
    totalScore = Math.min(totalScore, 58);
  } else if (shapeResult.isIncomplete) {
    totalScore = Math.min(totalScore, 60);
  }

  let feedbackCode: WritingFeedbackCode = "shape_off";
  if (shapeResult.wrongDirection) {
    feedbackCode = "wrong_direction";
  } else if (diacResult.wrongSide) {
    feedbackCode = "diacritic_wrong_side";
  } else if (diacResult.missing) {
    feedbackCode = "missing_diacritic";
  } else if (shapeResult.isIncomplete) {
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
    shapeScore: shapeResult.score,
    diacriticScore: diacResult.score,
    tier,
    feedbackCode,
    feedbackNl: FEEDBACK_MESSAGES_NL[feedbackCode],
  };
}
