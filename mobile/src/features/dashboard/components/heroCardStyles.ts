import { StyleSheet } from "react-native";
import { SuryoyeTheme, withAlpha } from "../../../theme/colors";
import { getSertoTextStyle, SURAYT_FONTS } from "../../../theme/typography";

/**
 * Tighter than `SERTO_LINE_HEIGHT_SCALE` (1.55) to cut the white under the large hero word.
 * A chosen trade-off for this card only: vowel marks can clip on Android.
 */
const HERO_SERTO_LINE_HEIGHT_SCALE = 1.38;

/** Shared by the card and the lava layer behind it. */
export const HERO_CARD_RADIUS = 22;
export const HERO_CTA_RADIUS = 12;
/** White veil of the button on the bordeaux cards: the letter tiles' look, a bit more solid. */
export const HERO_CTA_VEIL_ALPHA = 0.30;

function buildHeroCardStyles(theme: SuryoyeTheme) {
  const solidBorder = withAlpha(theme.onSolid, 0.2);
  const solidPreviewTileBg = withAlpha(theme.onSolid, 0.14);
  const solidPreviewMoreBg = withAlpha(theme.onSolid, 0.1);
  const solidStepLockedBg = withAlpha(theme.onSolid, 0.22);
  const inkBorder = withAlpha(theme.onSaffron, 0.16);

  return StyleSheet.create({
    heroCard: {
      borderRadius: HERO_CARD_RADIUS,
      padding: 16,
      marginBottom: 12,
      elevation: 4,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.22,
      shadowRadius: 12,
    },
    heroTopRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
      columnGap: 8,
      rowGap: 6,
    },
    kickerRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      flexShrink: 1,
      minWidth: 0,
    },
    heroKicker: {
      fontFamily: SURAYT_FONTS.latinBold,
      fontSize: 11,
      letterSpacing: 1.1,
      color: theme.onSolidMuted,
      flexShrink: 1,
    },
    heroMainTitle: {
      fontFamily: SURAYT_FONTS.latinBold,
      fontSize: 21,
      lineHeight: 27,
      color: theme.onSolid,
    },
    heroSubText: {
      fontFamily: SURAYT_FONTS.latinRegular,
      fontSize: 13,
      lineHeight: 19,
      color: theme.onSolidMuted,
      marginTop: 4,
      marginBottom: 12,
    },
    heroSuraytRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      columnGap: 0,
    },
    heroSerto: {
      paddingHorizontal: 1,
      paddingBottom: 0,
      lineHeight: Math.round(
        (getSertoTextStyle("hero").fontSize ?? 0) * HERO_SERTO_LINE_HEIGHT_SCALE
      ),
    },
    scriptTilesRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 8,
      marginTop: 4,
      marginBottom: 14,
    },
    scriptPreviewTile: {
      minWidth: 48,
      paddingHorizontal: 8,
      paddingVertical: 6,
      borderRadius: 12,
      backgroundColor: solidPreviewTileBg,
      alignItems: "center",
      justifyContent: "center",
    },
    scriptPreviewGlyph: {
      fontFamily: SURAYT_FONTS.sertoRegular,
      fontSize: 22,
      lineHeight: 32,
      color: theme.onSolid,
      paddingHorizontal: 4,
      includeFontPadding: true,
      writingDirection: "rtl",
    },
    scriptPreviewSound: {
      fontFamily: SURAYT_FONTS.latinBold,
      fontSize: 11,
      color: theme.onSolid,
      marginTop: -2,
    },
    scriptPreviewMore: {
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 12,
      backgroundColor: solidPreviewMoreBg,
      alignItems: "center",
      justifyContent: "center",
    },
    scriptPreviewMoreText: {
      fontFamily: SURAYT_FONTS.latinBold,
      fontSize: 12,
      color: theme.onSolid,
    },
    scriptHeroTitle: {
      fontFamily: SURAYT_FONTS.latinBold,
      fontSize: 21,
      color: theme.onSolid,
    },
    scriptHeroActivity: {
      fontFamily: SURAYT_FONTS.latinRegular,
      fontSize: 13,
      color: theme.onSolidMuted,
      marginTop: 3,
      marginBottom: 12,
    },
    heroCta: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      width: "100%",
      minHeight: 48,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: HERO_CTA_RADIUS,
      gap: 8,
    },
    heroProgressWrap: {
      gap: 6,
      marginTop: 4,
      marginBottom: 12,
    },
    heroProgressMeta: {
      fontFamily: SURAYT_FONTS.latinBold,
      fontSize: 12,
      lineHeight: 17,
      color: theme.onSolidMuted,
    },
    recoveryStepsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 6,
      marginTop: 4,
      marginBottom: 12,
    },
    recoveryStepActive: {
      width: 18,
      height: 18,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },
    recoveryStepNum: {
      fontFamily: SURAYT_FONTS.latinBold,
      fontSize: 10,
    },
    recoveryStepLabel: {
      fontFamily: SURAYT_FONTS.latinBold,
      fontSize: 12,
      color: theme.onSolid,
      flexShrink: 1,
    },
    recoveryStepLocked: {
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: solidStepLockedBg,
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },
    recoveryStepLockedNum: {
      fontFamily: SURAYT_FONTS.latinBold,
      fontSize: 10,
      color: theme.onSolidMuted,
    },
    recoveryStepMuted: {
      fontFamily: SURAYT_FONTS.latinRegular,
      fontSize: 12,
      color: theme.onSolidMuted,
      flexShrink: 1,
    },
    heroFooter: {
      gap: 8,
    },
    heroFooterSpaced: {
      gap: 8,
      marginTop: 4,
    },
    heroHint: {
      fontFamily: SURAYT_FONTS.latinRegular,
      fontSize: 12,
      lineHeight: 17,
      color: theme.onSolidMuted,
    },
    heroCtaVeil: { backgroundColor: withAlpha(theme.onSolid, HERO_CTA_VEIL_ALPHA) },
    // 19pt bold counts as large text, which the veil needs to stay readable.
    heroCtaVeilText: { fontSize: 19 },
    heroCtaText: {
      fontFamily: SURAYT_FONTS.latinBold,
      fontSize: 16,
      flexShrink: 1,
      textAlign: "center",
    },
    secondaryEscapeRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 44,
      marginTop: 10,
      paddingTop: 11,
      borderTopWidth: 1,
      gap: 8,
    },
    secondaryEscapeSolidBorder: {
      borderTopColor: solidBorder,
    },
    secondaryEscapeInkBorder: {
      borderTopColor: inkBorder,
    },
    secondaryEscapeText: {
      fontFamily: SURAYT_FONTS.latinRegular,
      fontSize: 12,
      color: theme.onSolidMuted,
      flexShrink: 1,
    },
  });
}

export type HeroCardStyles = ReturnType<typeof buildHeroCardStyles>;

const heroCardStylesCache = new WeakMap<SuryoyeTheme, HeroCardStyles>();

export function createHeroCardStyles(theme: SuryoyeTheme): HeroCardStyles {
  const cached = heroCardStylesCache.get(theme);
  if (cached) return cached;
  const styles = buildHeroCardStyles(theme);
  heroCardStylesCache.set(theme, styles);
  return styles;
}
