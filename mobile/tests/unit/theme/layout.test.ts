import {
  COMPACT_HEIGHT_BREAKPOINT,
  COMPACT_WIDTH_BREAKPOINT,
  computeGridCardWidth,
  CONTENT_MAX_WIDTH,
  getNavigationLayoutMode,
  getSideNavWidth,
  getTabBarHeight,
  isSideNavigationMode,
  NAV_RAIL_WIDTH,
  NAV_SIDEBAR_WIDTH,
} from "../../../src/theme/layout";

describe("layout helpers", () => {
  test("exports expected compact breakpoints", () => {
    expect(COMPACT_WIDTH_BREAKPOINT).toBe(360);
    expect(COMPACT_HEIGHT_BREAKPOINT).toBe(620);
  });

  test("resolves 3-tier navigation layout mode from window dimensions", () => {
    expect(getNavigationLayoutMode(390, 844)).toBe("bottom");
    expect(getNavigationLayoutMode(320, 568)).toBe("bottom");
    expect(getNavigationLayoutMode(599, 800)).toBe("bottom");

    expect(getNavigationLayoutMode(844, 390)).toBe("rail");
    expect(getNavigationLayoutMode(640, 360)).toBe("rail");
    expect(getNavigationLayoutMode(1080, 400)).toBe("rail");
    expect(getNavigationLayoutMode(768, 1024)).toBe("rail");

    expect(getNavigationLayoutMode(1024, 768)).toBe("sidebar");
    expect(getNavigationLayoutMode(1280, 800)).toBe("sidebar");
  });

  test("computes side navigation mode, bottom bar height, and side nav width", () => {
    expect(isSideNavigationMode("bottom")).toBe(false);
    expect(isSideNavigationMode("rail")).toBe(true);
    expect(isSideNavigationMode("sidebar")).toBe(true);

    expect(getTabBarHeight(20)).toBe(86);
    expect(getTabBarHeight(20, "bottom")).toBe(86);
    expect(getTabBarHeight(20, "rail")).toBe(0);
    expect(getTabBarHeight(20, "sidebar")).toBe(0);

    expect(NAV_RAIL_WIDTH).toBe(88);
    expect(getSideNavWidth(12, "bottom")).toBe(0);
    expect(getSideNavWidth(12, "rail")).toBe(NAV_RAIL_WIDTH + 12);
    expect(getSideNavWidth(12, "sidebar")).toBe(NAV_SIDEBAR_WIDTH + 12);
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
