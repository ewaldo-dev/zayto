import { PixelRatio } from "react-native";

export const CONTENT_MAX_WIDTH = 640;

export const COMPACT_WIDTH_BREAKPOINT = 360;
export const COMPACT_HEIGHT_BREAKPOINT = 620;

export const TAB_BAR_BASE_HEIGHT = 66;
export const MIN_TAB_BAR_BOTTOM_INSET = 10;

export function getTabBarHeight(insetsBottom: number): number {
  return TAB_BAR_BASE_HEIGHT + Math.max(insetsBottom, MIN_TAB_BAR_BOTTOM_INSET);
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
