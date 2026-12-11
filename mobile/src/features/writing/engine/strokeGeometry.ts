import { BoundingBox, StrokePoint } from "../model/writingTypes";

export interface CanvasTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  viewBox: BoundingBox;
}

/**
 * Uniform aspect-preserving transform between target viewBox units and canvas pixels.
 * Shared by WritingCanvas and end-to-end tests so touch mapping is verified verbatim.
 */
export function createCanvasTransform(
  canvasWidth: number,
  canvasHeight: number,
  viewBox: BoundingBox
): CanvasTransform {
  const scale = Math.min(canvasWidth / viewBox.width, canvasHeight / viewBox.height);
  const offsetX = (canvasWidth - viewBox.width * scale) / 2;
  const offsetY = (canvasHeight - viewBox.height * scale) / 2;
  return { scale, offsetX, offsetY, viewBox };
}

export function targetToScreen(pt: StrokePoint, transform: CanvasTransform): StrokePoint {
  return {
    x: transform.offsetX + (pt.x - transform.viewBox.minX) * transform.scale,
    y: transform.offsetY + (pt.y - transform.viewBox.minY) * transform.scale,
  };
}

export function screenToTarget(pt: StrokePoint, transform: CanvasTransform): StrokePoint {
  return {
    x: transform.viewBox.minX + (pt.x - transform.offsetX) / transform.scale,
    y: transform.viewBox.minY + (pt.y - transform.offsetY) / transform.scale,
  };
}

/** Euclidean distance between two 2D points. */
export function pointDistance(a: StrokePoint, b: StrokePoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Total polyline path length. */
export function strokePathLength(points: readonly StrokePoint[]): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += pointDistance(points[i - 1], points[i]);
  }
  return total;
}

/**
 * Resamples a polyline into exactly `count` equidistant points while preserving
 * start and end points and stroke direction.
 */
export function resampleStroke(points: readonly StrokePoint[], count: number): StrokePoint[] {
  if (points.length === 0 || count <= 0) return [];
  if (points.length === 1 || count === 1) {
    return Array.from({ length: count }, () => ({ x: points[0].x, y: points[0].y }));
  }

  const totalLen = strokePathLength(points);
  if (totalLen < 1e-6) {
    return Array.from({ length: count }, () => ({ x: points[0].x, y: points[0].y }));
  }

  const step = totalLen / (count - 1);
  const result: StrokePoint[] = [{ x: points[0].x, y: points[0].y }];
  let accumulated = 0;
  let prev = points[0];

  for (let i = 1; i < points.length; i += 1) {
    let curr = points[i];
    let segLen = pointDistance(prev, curr);
    while (accumulated + segLen >= step && result.length < count) {
      const remaining = step - accumulated;
      const ratio = segLen > 1e-6 ? remaining / segLen : 0;
      const nextPt: StrokePoint = {
        x: prev.x + ratio * (curr.x - prev.x),
        y: prev.y + ratio * (curr.y - prev.y),
      };
      result.push(nextPt);
      prev = nextPt;
      segLen = pointDistance(prev, curr);
      accumulated = 0;
    }
    accumulated += segLen;
    prev = curr;
  }

  while (result.length < count) {
    const last = points[points.length - 1];
    result.push({ x: last.x, y: last.y });
  }
  return result;
}

/** Light 3-point moving average to reduce finger touch jitter while keeping endpoints fixed. */
export function smoothStroke(points: readonly StrokePoint[]): StrokePoint[] {
  if (points.length <= 2) return points.map((p) => ({ x: p.x, y: p.y }));
  const out: StrokePoint[] = [{ x: points[0].x, y: points[0].y }];
  for (let i = 1; i < points.length - 1; i += 1) {
    out.push({
      x: (points[i - 1].x + points[i].x * 2 + points[i + 1].x) / 4,
      y: (points[i - 1].y + points[i].y * 2 + points[i + 1].y) / 4,
    });
  }
  const last = points[points.length - 1];
  out.push({ x: last.x, y: last.y });
  return out;
}

/** Computes the enclosing bounding box of one or more strokes. */
export function computeBoundingBox(strokes: readonly (readonly StrokePoint[])[]): BoundingBox {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const stroke of strokes) {
    for (const p of stroke) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
  }

  if (!Number.isFinite(minX)) {
    return { minX: 0, minY: 0, width: 1, height: 1 };
  }
  return {
    minX,
    minY,
    width: Math.max(maxX - minX, 1e-4),
    height: Math.max(maxY - minY, 1e-4),
  };
}

/**
 * Normalizes a set of strokes into a centered [-0.5, 0.5] square preserving aspect ratio.
 */
export function normalizeStrokes(strokes: readonly (readonly StrokePoint[])[]): StrokePoint[][] {
  const box = computeBoundingBox(strokes);
  const scale = Math.max(box.width, box.height, 1e-4);
  const cx = box.minX + box.width / 2;
  const cy = box.minY + box.height / 2;

  return strokes.map((stroke) =>
    stroke.map((p) => ({
      x: (p.x - cx) / scale,
      y: (p.y - cy) / scale,
    }))
  );
}

/**
 * Computes normalized Dynamic Time Warping (DTW) distance between two ordered polylines.
 * Lower values indicate closer shape similarity while allowing elastic width/tempo stretch.
 */
export function computeDtwDistance(
  userPoints: readonly StrokePoint[],
  refPoints: readonly StrokePoint[]
): number {
  const n = userPoints.length;
  const m = refPoints.length;
  if (n === 0 || m === 0) return Infinity;

  const prev = new Float64Array(m + 1).fill(Infinity);
  const curr = new Float64Array(m + 1).fill(Infinity);
  prev[0] = 0;

  for (let i = 1; i <= n; i += 1) {
    curr[0] = Infinity;
    const up = userPoints[i - 1];
    for (let j = 1; j <= m; j += 1) {
      const cost = pointDistance(up, refPoints[j - 1]);
      const bestPrev = Math.min(prev[j], curr[j - 1], prev[j - 1]);
      curr[j] = cost + bestPrev;
    }
    prev.set(curr);
  }

  return prev[m] / Math.max(n, m);
}

/**
 * Measures directional alignment [-1..1] between two resampled strokes of equal length.
 * Values near +1 mean same direction (e.g. RTL), values near -1 mean reversed (LTR).
 */
export function computeDirectionAlignment(
  userPoints: readonly StrokePoint[],
  refPoints: readonly StrokePoint[]
): number {
  const len = Math.min(userPoints.length, refPoints.length);
  if (len < 2) return 0;

  let dotSum = 0;
  let validSegments = 0;

  for (let i = 1; i < len; i += 1) {
    const ux = userPoints[i].x - userPoints[i - 1].x;
    const uy = userPoints[i].y - userPoints[i - 1].y;
    const rx = refPoints[i].x - refPoints[i - 1].x;
    const ry = refPoints[i].y - refPoints[i - 1].y;
    const uMag = Math.hypot(ux, uy);
    const rMag = Math.hypot(rx, ry);
    if (uMag > 1e-5 && rMag > 1e-5) {
      dotSum += (ux * rx + uy * ry) / (uMag * rMag);
      validSegments += 1;
    }
  }

  return validSegments > 0 ? dotSum / validSegments : 0;
}

/** Shortest Euclidean distance from a point to a polyline. */
export function distanceToPolyline(pt: StrokePoint, polyline: readonly StrokePoint[]): number {
  if (polyline.length === 0) return Infinity;
  if (polyline.length === 1) return pointDistance(pt, polyline[0]);

  let minDist = Infinity;
  for (let i = 1; i < polyline.length; i += 1) {
    const a = polyline[i - 1];
    const b = polyline[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 1e-8) {
      t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq));
    }
    const proj = { x: a.x + t * dx, y: a.y + t * dy };
    const d = pointDistance(pt, proj);
    if (d < minDist) minDist = d;
  }
  return minDist;
}
