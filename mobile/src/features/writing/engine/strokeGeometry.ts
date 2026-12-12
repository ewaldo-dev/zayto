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
  const safeWidth = Math.max(Number.isFinite(viewBox.width) ? viewBox.width : 0, 1e-4);
  const safeHeight = Math.max(Number.isFinite(viewBox.height) ? viewBox.height : 0, 1e-4);
  const safeCanvasW = Math.max(Number.isFinite(canvasWidth) ? canvasWidth : 0, 1);
  const safeCanvasH = Math.max(Number.isFinite(canvasHeight) ? canvasHeight : 0, 1);
  const scale = Math.max(Math.min(safeCanvasW / safeWidth, safeCanvasH / safeHeight), 1e-4);
  const offsetX = (safeCanvasW - safeWidth * scale) / 2;
  const offsetY = (safeCanvasH - safeHeight * scale) / 2;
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
 * start and end points.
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
    const curr = points[i];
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

/** Computes the enclosing bounding box of one or more point lists. */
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
