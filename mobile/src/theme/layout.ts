import { PixelRatio } from "react-native";

export type NavigationLayoutMode = "bottom" | "rail" | "sidebar";

export const CONTENT_MAX_WIDTH = 640;

export const COMPACT_WIDTH_BREAKPOINT = 360;
export const COMPACT_HEIGHT_BREAKPOINT = 620;

const NAV_RAIL_MIN_WIDTH = 600;
const NAV_LANDSCAPE_RAIL_MIN_WIDTH = 540;
const NAV_SIDEBAR_MIN_WIDTH = 1024;
const NAV_SIDEBAR_MIN_HEIGHT = 540;

export const NAV_RAIL_WIDTH = 88;
export const NAV_SIDEBAR_WIDTH = 228;

const TAB_BAR_BASE_HEIGHT = 66;
export const MIN_TAB_BAR_BOTTOM_INSET = 10;

/**
 * Resolves the responsive navigation shell mode from Window Size Classes:
 * compact portrait phones use the bottom bar, landscape phones and portrait
 * tablets use the left navigation rail, and expanded tablets/desktops use the
 * left sidebar.
 */
export function getNavigationLayoutMode(width: number, height: number): NavigationLayoutMode {
  if (width >= NAV_SIDEBAR_MIN_WIDTH && height >= NAV_SIDEBAR_MIN_HEIGHT) {
    return "sidebar";
  }
  if (width >= NAV_RAIL_MIN_WIDTH || (width > height && width >= NAV_LANDSCAPE_RAIL_MIN_WIDTH)) {
    return "rail";
  }
  return "bottom";
}

export function isSideNavigationMode(mode: NavigationLayoutMode): boolean {
  return mode !== "bottom";
}

export function getTabBarHeight(
  insetsBottom: number,
  mode: NavigationLayoutMode = "bottom"
): number {
  if (mode !== "bottom") {
    return 0;
  }
  return TAB_BAR_BASE_HEIGHT + Math.max(insetsBottom, MIN_TAB_BAR_BOTTOM_INSET);
}

export function getSideNavWidth(insetsLeft: number, mode: NavigationLayoutMode): number {
  if (mode === "sidebar") {
    return NAV_SIDEBAR_WIDTH + insetsLeft;
  }
  if (mode === "rail") {
    return NAV_RAIL_WIDTH + insetsLeft;
  }
  return 0;
}

const OLIVE_MAX_FONT_SCALE = 1.3;
/**
 * Space in px that a result screen keeps above its hero for each width of the olive. The leaves
 * reach up to 70, 103, or 131 px above the center of the badge, and half of the smallest badge is
 * 36 px.
 */
const OLIVE_ROOM = { 96: 40, 120: 72, 144: 100 } as const;

/**
 * Width of the olive in px on a result screen. A lower window or larger text gets a smaller one,
 * so the olive, the text, and the main button fit together.
 */
export function resolveOliveSize(windowHeight: number, fontScale: number): keyof typeof OLIVE_ROOM {
  if (fontScale > OLIVE_MAX_FONT_SCALE || windowHeight < 700) return 96;
  return windowHeight < 780 ? 120 : 144;
}

/** Space in px above the hero of a result screen, enough for the olive of `resolveOliveSize`. */
export function resolveOliveRoom(windowHeight: number, fontScale: number): number {
  return OLIVE_ROOM[resolveOliveSize(windowHeight, fontScale)];
}

/**
 * Computes a pixel-ratio-safe card width for flex-wrap grids so physical pixel
 * rounding never pushes the last card in a row onto the next line.
 */
export function computeGridCardWidth(
  containerWidth: number,
  columns: number,
  gap: number,
  pixelRatio: number = PixelRatio.get()
): number {
  if (columns <= 0 || containerWidth <= 0) return 0;
  const safeRatio = pixelRatio > 0 ? pixelRatio : 1;
  const availablePx = Math.floor(containerWidth * safeRatio);
  const totalGapPx = Math.max(0, columns - 1) * Math.ceil(Math.max(0, gap) * safeRatio);
  const cardPx = Math.floor(Math.max(0, availablePx - totalGapPx) / columns);
  return cardPx / safeRatio;
}

export const centeredContentStyle = {
  width: "100%" as const,
  maxWidth: CONTENT_MAX_WIDTH,
  alignSelf: "center" as const,
};
