import {
  computeDirectionAlignment,
  computeDtwDistance,
  normalizeStrokes,
  resampleStroke,
  smoothStroke,
  strokePathLength,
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

  it("computes low DTW distance for elastically stretched shapes and high for different shapes", () => {
    const ref = resampleStroke(
      [
        { x: 1, y: 0 },
        { x: 0.7, y: -0.5 },
        { x: 0.4, y: 0 },
        { x: 0, y: 0 },
      ],
      24
    );
    const widerUser = resampleStroke(
      [
        { x: 1, y: 0 },
        { x: 0.55, y: -0.5 },
        { x: 0.25, y: 0 },
        { x: 0, y: 0 },
      ],
      24
    );
    const differentShape = resampleStroke(
      [
        { x: 0, y: -1 },
        { x: 0, y: 1 },
      ],
      24
    );

    const [normRef] = normalizeStrokes([ref]);
    const [normWider] = normalizeStrokes([widerUser]);
    const [normDiff] = normalizeStrokes([differentShape]);

    const dtwSimilar = computeDtwDistance(normWider, normRef);
    const dtwDifferent = computeDtwDistance(normDiff, normRef);

    expect(dtwSimilar).toBeLessThan(0.15);
    expect(dtwDifferent).toBeGreaterThan(dtwSimilar * 2);
  });

  it("distinguishes RTL alignment (+1) from reversed LTR alignment (-1)", () => {
    const rtl = [
      { x: 1, y: 0 },
      { x: 0.5, y: 0 },
      { x: 0, y: 0 },
    ];
    const ltr = [...rtl].reverse();

    expect(computeDirectionAlignment(rtl, rtl)).toBeCloseTo(1, 4);
    expect(computeDirectionAlignment(ltr, rtl)).toBeCloseTo(-1, 4);
    expect(strokePathLength(rtl)).toBeCloseTo(1, 4);
  });
});
