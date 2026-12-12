import {
  computeBoundingBox,
  createCanvasTransform,
  resampleStroke,
  screenToTarget,
  smoothStroke,
  strokePathLength,
  targetToScreen,
} from "../../../src/features/writing/engine/strokeGeometry";

describe("strokeGeometry", () => {
  it("resamples a polyline into exact equidistant points preserving endpoints", () => {
    const line = [
      { x: 10, y: 0 },
      { x: 0, y: 0 },
    ];
    const resampled = resampleStroke(line, 6);
    expect(resampled).toHaveLength(6);
    expect(resampled[0]).toEqual({ x: 10, y: 0 });
    expect(resampled[5]).toEqual({ x: 0, y: 0 });
    expect(resampled[1].x).toBeCloseTo(8, 3);
    expect(resampled[3].x).toBeCloseTo(4, 3);
    expect(strokePathLength(line)).toBeCloseTo(10, 4);
  });

  it("keeps endpoints fixed when smoothing touch jitter", () => {
    const noisy = [
      { x: 1, y: 0 },
      { x: 0.5, y: 0.4 },
      { x: 0, y: 0 },
    ];
    const smoothed = smoothStroke(noisy);
    expect(smoothed[0]).toEqual({ x: 1, y: 0 });
    expect(smoothed[2]).toEqual({ x: 0, y: 0 });
    expect(smoothed[1].y).toBeCloseTo(0.2, 4);
  });

  it("round-trips target and screen coordinates uniformly preserving aspect ratio", () => {
    const viewBox = { minX: -1, minY: -0.8, width: 1.4, height: 1.2 };
    const transform = createCanvasTransform(360, 270, viewBox);
    const original = { x: -0.35, y: -0.15 };

    const screen = targetToScreen(original, transform);
    const back = screenToTarget(screen, transform);

    expect(back.x).toBeCloseTo(original.x, 5);
    expect(back.y).toBeCloseTo(original.y, 5);
    expect(
      computeBoundingBox([
        [
          { x: -1, y: -2 },
          { x: 3, y: 4 },
        ],
      ])
    ).toEqual({
      minX: -1,
      minY: -2,
      width: 4,
      height: 6,
    });
  });

  it("clamps degenerate viewBox and canvas dimensions so screenToTarget stays finite", () => {
    const transform = createCanvasTransform(0, 0, { minX: 0, minY: 0, width: 0, height: 0 });
    const pt = screenToTarget({ x: 50, y: 50 }, transform);
    expect(Number.isFinite(transform.scale)).toBe(true);
    expect(transform.scale).toBeGreaterThan(0);
    expect(Number.isFinite(pt.x)).toBe(true);
    expect(Number.isFinite(pt.y)).toBe(true);
  });
});
