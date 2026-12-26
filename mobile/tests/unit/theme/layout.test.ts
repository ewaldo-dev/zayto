import {
  COMPACT_HEIGHT_BREAKPOINT,
  COMPACT_WIDTH_BREAKPOINT,
  computeGridCardWidth,
  CONTENT_MAX_WIDTH,
} from "../../../src/theme/layout";

describe("layout helpers", () => {
  test("exports expected compact breakpoints", () => {
    expect(COMPACT_WIDTH_BREAKPOINT).toBe(360);
    expect(COMPACT_HEIGHT_BREAKPOINT).toBe(620);
  });

  test("returns 0 for non-positive columns or container width", () => {
    expect(computeGridCardWidth(0, 2, 10, 1.5)).toBe(0);
    expect(computeGridCardWidth(-10, 2, 10, 1.5)).toBe(0);
    expect(computeGridCardWidth(288, 0, 10, 1.5)).toBe(0);
    expect(computeGridCardWidth(288, -2, 10, 1.5)).toBe(0);
  });

  test("computes pixel-ratio-safe widths for 320dp, 360dp, and 640dp", () => {
    expect(computeGridCardWidth(288, 2, 10, 1.5)).toBeCloseTo(208 / 1.5, 6);
    expect(computeGridCardWidth(328, 3, 10, 2)).toBeCloseTo(205 / 2, 6);
    expect(computeGridCardWidth(CONTENT_MAX_WIDTH - 32, 3, 10, 2)).toBeCloseTo(392 / 2, 6);
  });

  test.each([1.5, 2, 2.625, 3])(
    "guarantees zero physical pixel row overflow at pixelRatio=%s",
    (ratio) => {
      const cases = [
        { containerWidth: 288, columns: 2, gap: 10 },
        { containerWidth: 328, columns: 3, gap: 10 },
        { containerWidth: 358, columns: 3, gap: 10 },
        { containerWidth: 608, columns: 3, gap: 10 },
      ];

      for (const { containerWidth, columns, gap } of cases) {
        const cardWidth = computeGridCardWidth(containerWidth, columns, gap, ratio);
        const totalRenderedPx =
          columns * Math.round(cardWidth * ratio) + (columns - 1) * Math.ceil(gap * ratio);
        expect(cardWidth).toBeGreaterThan(0);
        expect(totalRenderedPx).toBeLessThanOrEqual(Math.floor(containerWidth * ratio));
      }
    }
  );
});
