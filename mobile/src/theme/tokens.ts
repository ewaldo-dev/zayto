import { Platform, ViewStyle } from "react-native";

/** Shared nested border-radius tokens across cards, controls, sheets, and pills. */
export const RADII = {
  card: 20,
  surfaceCard: 16,
  inner: 14,
  sheetTop: 24,
  pill: 999,
} as const;

/** Aligns numerals vertically inside XP counters, KPI tiles, and percentages. */
export const TABULAR_NUMS = ["tabular-nums"] as const;

/** Consistent tracking adjustments for titles, headings, and compact pills. */
export const LETTER_SPACING = {
  screenTitle: -0.4,
  sectionHeading: -0.4,
  badge: 0.2,
} as const;

/** Shared vertical spacing rhythm between sections and related cards. */
export const SPACING = {
  sectionTop: 28,
  cardGap: 14,
  cardPadding: 16,
} as const;

/** Warm, whisper-soft card elevation paired with a 1px border. */
export const CARD_SHADOW: ViewStyle = Platform.select<ViewStyle>({
  android: {
    elevation: 1,
    shadowColor: "#231E17",
  },
  default: {
    shadowColor: "#231E17",
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
}) as ViewStyle;
