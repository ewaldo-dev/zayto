import {
  MissedBodyRegion,
  StrokePoint,
  TargetDiacritic,
  WRITING_CLOSE_THRESHOLD,
  WRITING_PASS_THRESHOLD,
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
import {
  distanceToFilledBody,
  evaluateDiacritics,
  partitionUserStrokes,
  refineAlignedFreehandPartition,
} from "./writingDiacriticEvaluator";

const MAX_SAMPLED_USER_POINTS = 320;
const MAX_WORD_SAMPLED_USER_POINTS = 720;
const MIN_FREEHAND_SCALE = 0.65;
const MAX_FREEHAND_SCALE = 1.38;
const MIN_WORD_FREEHAND_SCALE = 0.55;
const MAX_WORD_FREEHAND_SCALE = 1.5;

const FEEDBACK_MESSAGES_NL: Record<WritingFeedbackCode, string> = {
  excellent: "Uitstekend geschreven!",
  good: "Goed gedaan!",
  wrong_direction: "Schrijf van rechts naar links.",
  missing_diacritic: "Vergeet de punt of het teken niet.",
  diacritic_wrong_side: "Let op de plek van de punt of het teken (boven of onder).",
  unexpected_diacritic: "Deze letter heeft geen extra punt of teken.",
  shape_off: "De vorm wijkt nog iets af. Kijk goed naar de letter en probeer opnieuw.",
  too_short: "Teken de volledige vorm voordat je controleert.",
};

export interface EvaluateDrawingOptions {
  stage?: WritingStage;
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
  const diacriticRadius = Math.max(tolerance * 1.6, 0.22);
  return target.diacritics.some((d) => pointDistance(pt, d.anchor) <= diacriticRadius);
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

interface AlignedUserInput {
  body: StrokePoint[][];
  diacritics: StrokePoint[][];
}

/**
 * Stage-aware alignment:
 * - guided: anchored directly to canvas target position (only tiny fingertip micro-shift).
 * - copy / freehand (empty canvas): centroid translation + bounded uniform diagonal scaling
 *   preserving aspect ratio.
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

  if (stage === "guided") {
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
  const minScale = target.kind === "word" ? MIN_WORD_FREEHAND_SCALE : MIN_FREEHAND_SCALE;
  const maxScale = target.kind === "word" ? MAX_WORD_FREEHAND_SCALE : MAX_FREEHAND_SCALE;
  const uniformScale = Math.max(minScale, Math.min(maxScale, refDiag / uDiag));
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
  missedBodyRegion: MissedBodyRegion | null;
}

function resolveMissedBodyRegion(
  regionSums: readonly [number, number, number],
  regionCounts: readonly [number, number, number],
  overallRecall: number
): MissedBodyRegion | null {
  const keys: readonly MissedBodyRegion[] = ["left", "middle", "right"];
  let weakest: MissedBodyRegion | null = null;
  let weakestAvg = Infinity;

  for (let i = 0; i < 3; i += 1) {
    if (regionCounts[i] < 4) continue;
    const avg = regionSums[i] / regionCounts[i];
    if (avg < weakestAvg) {
      weakestAvg = avg;
      weakest = keys[i];
    }
  }

  if (weakest && weakestAvg < 0.65 && overallRecall - weakestAvg >= 0.12) {
    return weakest;
  }
  return null;
}

function evaluateShapeOverlap(
  alignedUserBody: readonly (readonly StrokePoint[])[],
  target: WritingTarget,
  stage: WritingStage
): ShapeEvalResult {
  if (alignedUserBody.length === 0 || target.bodyPoints.length === 0) {
    return { score: 0, wrongDirection: false, isIncomplete: true, missedBodyRegion: null };
  }

  const refBox = target.bodyBox;
  const refDiag = Math.max(Math.hypot(refBox.width, refBox.height), 0.35);
  const spacing = Math.min(0.032, Math.max(0.018, refDiag / 28));
  const maxSamplePoints = Math.min(
    MAX_WORD_SAMPLED_USER_POINTS,
    Math.max(MAX_SAMPLED_USER_POINTS, Math.round(target.expectedInkLength * 45))
  );

  const sampledUser = sampleStrokesBySpacing(alignedUserBody, spacing, maxSamplePoints);
  const userCloud = sampledUser.flat();
  if (userCloud.length === 0) {
    return { score: 0, wrongDirection: false, isIncomplete: true, missedBodyRegion: null };
  }

  // Tolerance radius: fingertip floor for compact glyphs, gently relaxed on wide multi-letter words
  const wideWordBonus =
    target.kind === "word" && refBox.width > 2.2
      ? Math.min(0.022, (refBox.width - 2.2) * 0.008)
      : 0;
  const tau =
    stage === "guided"
      ? Math.min(0.112 + wideWordBonus, Math.max(0.072, refDiag * 0.108))
      : Math.min(0.115 + wideWordBonus, Math.max(0.072, refDiag * 0.11));

  // 1. Recall (Reference Body -> User): thick filled areas expand tolerance by excess thickness
  let recallSum = 0;
  const regionSums: [number, number, number] = [0, 0, 0];
  const regionCounts: [number, number, number] = [0, 0, 0];
  const trackRegions = target.kind === "word" && refBox.width > 0.6;
  const thirdWidth = refBox.width / 3;

  for (let i = 0; i < target.bodyPoints.length; i += 1) {
    const bp = target.bodyPoints[i];
    const dist = nearestPointDistance(bp, userCloud);
    const extraThick = Math.max(0, bp.r - 0.042);
    const cov = pointCoverage(dist, tau + extraThick * 1.25);
    recallSum += cov;
    if (trackRegions) {
      const idx = bp.x < refBox.minX + thirdWidth ? 0 : bp.x < refBox.minX + thirdWidth * 2 ? 1 : 2;
      regionSums[idx] += cov;
      regionCounts[idx] += 1;
    }
  }
  const recall = recallSum / target.bodyPoints.length;
  const missedBodyRegion = trackRegions
    ? resolveMissedBodyRegion(regionSums, regionCounts, recall)
    : null;

  // 2. Precision (User -> Filled Body): penalizes all ink drawn outside the glyph
  //    Cache per-point distances so step 5 can reuse them without a second O(N * M) scan.
  const userPointDistances = new Float64Array(userCloud.length);
  let precisionSum = 0;
  for (let i = 0; i < userCloud.length; i += 1) {
    const dist = distanceToFilledBody(userCloud[i], target.bodyPoints);
    userPointDistances[i] = dist;
    precisionSum += pointCoverage(dist, tau);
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

  // 4. Ink length ratio check: rejects half-letters and out-of-bounds scribbling while
  //    allowing neat coloring/filling inside thick glyph areas (Rish, Dolath, Shin, Mim).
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
    const spillFactor = Math.max(0, Math.min(1, (0.9 - precision) / 0.25));
    if (spillFactor > 0) {
      const rawPenalty = Math.max(0.2, maxInkRatio / inkRatio);
      score *= 1 - spillFactor * (1 - rawPenalty);
    }
  }

  // 5. Extra disconnected strokes penalty: ignore extra strokes that stay cleanly inside the
  //    glyph mask (multi-stroke shading), while penalizing off-glyph strokes (e.g. smiley eyes).
  let offGlyphStrokeCount = 0;
  let offset = 0;
  for (let s = 0; s < sampledUser.length; s += 1) {
    const len = sampledUser[s].length;
    if (len === 0) continue;
    let distSum = 0;
    for (let i = 0; i < len; i += 1) {
      distSum += userPointDistances[offset + i];
    }
    offset += len;
    if (distSum / len > tau * 0.85) {
      offGlyphStrokeCount += 1;
    }
  }
  const extraStrokes = Math.max(0, alignedUserBody.length - target.expectedChunkCount);
  const penalizedExtraStrokes = Math.min(extraStrokes, offGlyphStrokeCount);
  if (penalizedExtraStrokes === 1) {
    score *= 0.95;
  } else if (penalizedExtraStrokes >= 2) {
    score *= Math.max(0.4, 1 - 0.24 * (penalizedExtraStrokes - 1));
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
    missedBodyRegion,
  };
}

/**
 * Evaluates a completed drawing against a WritingTarget using stroke-order-free bidirectional
 * shape overlap, diacritic anchor/side matching, and a global RTL check for words and wide letters.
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

  const { body, diacritics } = partitionUserStrokes(userStrokes, target, stage);
  const rawAligned = alignUserToTarget(body, diacritics, target, stage);
  let aligned: AlignedUserInput = rawAligned;
  if (stage !== "guided") {
    const refined = refineAlignedFreehandPartition(rawAligned.body, rawAligned.diacritics, target);
    if (refined.movedBodyIndices.length > 0) {
      const movedSet = new Set(refined.movedBodyIndices);
      const cleanedBody = body.filter((_, idx) => !movedSet.has(idx));
      const cleanedDiacritics = [...diacritics, ...body.filter((_, idx) => movedSet.has(idx))];
      aligned = alignUserToTarget(cleanedBody, cleanedDiacritics, target, stage);
    } else {
      aligned = refined;
    }
  }
  const shapeResult = evaluateShapeOverlap(aligned.body, target, stage);
  const diacResult = evaluateDiacritics(aligned.body, aligned.diacritics, target, stage);

  const hasDiacritics = target.diacritics.length > 0;
  let totalScore = hasDiacritics
    ? Math.round(shapeResult.score * 0.75 + diacResult.score * 0.25)
    : shapeResult.score;

  const hasRequiredModifier = target.diacritics.some((d) => d.kind === "dot" || d.kind === "tilde");

  if (shapeResult.wrongDirection) {
    totalScore = Math.min(totalScore, 44);
  } else if (diacResult.wrongSide) {
    totalScore = Math.min(totalScore, 48);
  } else if (diacResult.unexpected) {
    totalScore = Math.min(totalScore, 54);
  } else if (diacResult.missing && hasRequiredModifier) {
    totalScore = Math.min(totalScore, 58);
  } else if (diacResult.missing) {
    totalScore = Math.min(totalScore, 64);
  } else if (shapeResult.isIncomplete) {
    totalScore = Math.min(totalScore, 60);
  }

  let feedbackCode: WritingFeedbackCode = "shape_off";
  if (shapeResult.wrongDirection) {
    feedbackCode = "wrong_direction";
  } else if (diacResult.wrongSide) {
    feedbackCode = "diacritic_wrong_side";
  } else if (
    diacResult.unexpected &&
    shapeResult.score >= 42 &&
    aligned.body.length <= target.expectedChunkCount + 1
  ) {
    feedbackCode = "unexpected_diacritic";
  } else if (diacResult.missing) {
    feedbackCode = "missing_diacritic";
  } else if (shapeResult.isIncomplete) {
    feedbackCode = "too_short";
  } else if (totalScore >= 88) {
    feedbackCode = "excellent";
  } else if (totalScore >= WRITING_PASS_THRESHOLD) {
    feedbackCode = "good";
  }

  const tier =
    totalScore >= WRITING_PASS_THRESHOLD
      ? "pass"
      : totalScore >= WRITING_CLOSE_THRESHOLD
        ? "close"
        : "retry";

  const feedbackNl = buildSpecificFeedbackNl(
    feedbackCode,
    target.kind,
    diacResult.missedDiacritics,
    shapeResult.missedBodyRegion
  );

  return {
    totalScore,
    shapeScore: shapeResult.score,
    diacriticScore: diacResult.score,
    tier,
    feedbackCode,
    feedbackNl,
    missedDiacritics: diacResult.missedDiacritics,
    missedBodyRegion: shapeResult.missedBodyRegion,
  };
}

function buildSpecificFeedbackNl(
  feedbackCode: WritingFeedbackCode,
  kind: "letter" | "word",
  missedDiacritics: readonly TargetDiacritic[],
  missedBodyRegion: MissedBodyRegion | null
): string {
  const subject = kind === "word" ? "het woord" : "de letter";

  if (feedbackCode === "missing_diacritic" && missedDiacritics.length > 0) {
    const missedVowels = missedDiacritics.filter((d) => d.kind === "vowel_mark");
    const missedDots = missedDiacritics.filter((d) => d.kind !== "vowel_mark");

    if (missedVowels.length > 0 && missedDots.length === 0) {
      if (missedVowels.length > 1) {
        return `Je mist ${missedVowels.length} klinkertekens (gemarkeerd op het voorbeeld).`;
      }
      const side = missedVowels[0].placement === "above" ? "boven" : "onder";
      return `Je mist een klinkerteken ${side} ${subject}.`;
    }

    if (missedDots.length > 0 && missedVowels.length === 0) {
      const side = missedDots[0].placement === "above" ? "boven" : "onder";
      return `Vergeet de punt ${side} ${subject} niet.`;
    }

    return "Je mist nog een klinkerteken en een punt (gemarkeerd op het voorbeeld).";
  }

  if (feedbackCode === "diacritic_wrong_side" && missedDiacritics.length > 0) {
    const first = missedDiacritics[0];
    const side = first.placement === "above" ? "boven" : "onder";
    const label = first.kind === "vowel_mark" ? "het klinkerteken" : "de punt";
    return `Zet ${label} ${side} ${subject}.`;
  }

  if (kind === "word" && (feedbackCode === "shape_off" || feedbackCode === "too_short")) {
    if (missedBodyRegion === "right") {
      return "Het begin van het woord (rechts) wijkt nog af. Bekijk het voorbeeld en probeer opnieuw.";
    }
    if (missedBodyRegion === "middle") {
      return "Het midden van het woord wijkt nog af. Bekijk het voorbeeld en probeer opnieuw.";
    }
    if (missedBodyRegion === "left") {
      return "Het einde van het woord (links) wijkt nog af. Bekijk het voorbeeld en probeer opnieuw.";
    }
    if (feedbackCode === "shape_off") {
      return "De vorm wijkt nog iets af. Kijk goed naar het woord en probeer opnieuw.";
    }
  }

  if (kind === "word" && feedbackCode === "unexpected_diacritic") {
    return "Dit woord heeft hier geen extra punt of teken.";
  }

  return FEEDBACK_MESSAGES_NL[feedbackCode];
}
