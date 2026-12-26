export const CONTENT_MAX_WIDTH = 640;

export const TAB_BAR_BASE_HEIGHT = 66;
export const MIN_TAB_BAR_BOTTOM_INSET = 10;

export function getTabBarHeight(insetsBottom: number): number {
  return TAB_BAR_BASE_HEIGHT + Math.max(insetsBottom, MIN_TAB_BAR_BOTTOM_INSET);
}

export const centeredContentStyle = {
  width: "100%" as const,
  maxWidth: CONTENT_MAX_WIDTH,
  alignSelf: "center" as const,
};
