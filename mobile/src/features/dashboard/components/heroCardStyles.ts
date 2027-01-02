import { StyleSheet } from "react-native";
import { SuryoyeTheme, withAlpha } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

/** Shared by the card and the lava layer behind it. */
export const HERO_CARD_RADIUS = 22;
export const HERO_CTA_RADIUS = 12;
export const HERO_CTA_CUTOUT_FONT_SIZE = 19;

function buildHeroCardStyles(theme: SuryoyeTheme) {
  const solidBorder = withAlpha(theme.onSolid, 0.2);
  const solidPreviewTileBg = withAlpha(theme.onSolid, 0.14);
  const solidPreviewMoreBg = withAlpha(theme.onSolid, 0.1);
  const inkBorder = withAlpha(theme.onSaffron, 0.16);

  return StyleSheet.create({
    heroCard: {
      borderRadius: HERO_CARD_RADIUS,
      padding: 20,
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
      marginBottom: 4,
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
      fontSize: 19,
      lineHeight: 25,
      color: theme.onSolid,
    },
    heroSubText: {
      fontFamily: SURAYT_FONTS.latinRegular,
      fontSize: 13,
      lineHeight: 19,
      color: theme.onSolidMuted,
      marginTop: 4,
      marginBottom: 8,
    },
    heroSuraytRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      columnGap: 0,
      marginBottom: -4,
    },
    heroSerto: {
      marginLeft: -6,
    },
    scriptTilesRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 8,
      marginTop: 4,
      marginBottom: 8,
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
    letterRoundGlyph: {
      fontFamily: SURAYT_FONTS.sertoRegular,
      fontSize: 34,
      lineHeight: 54,
      color: theme.onSolid,
      paddingHorizontal: 8,
      includeFontPadding: true,
      writingDirection: "rtl",
    },
    letterRoundSound: {
      fontFamily: SURAYT_FONTS.latinBold,
      fontSize: 15,
      lineHeight: 20,
      color: theme.onSolid,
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
      fontSize: 19,
      color: theme.onSolid,
    },
    scriptHeroActivity: {
      fontFamily: SURAYT_FONTS.latinRegular,
      fontSize: 13,
      color: theme.onSolidMuted,
      marginTop: 3,
      marginBottom: 8,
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
      marginBottom: 8,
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
      marginBottom: 8,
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
      backgroundColor: withAlpha(theme.celebrationBackdrop, 0.24),
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },
    recoveryStepLockedNum: {
      fontFamily: SURAYT_FONTS.latinBold,
      fontSize: 10,
      color: theme.onSolid,
    },
    recoveryStepMuted: {
      fontFamily: SURAYT_FONTS.latinRegular,
      fontSize: 12,
      color: theme.onSolidMuted,
      flexShrink: 1,
    },
    heroFooter: {
      gap: 6,
    },
    heroFooterSpaced: {
      gap: 6,
      marginTop: 0,
    },
    heroHint: {
      fontFamily: SURAYT_FONTS.latinRegular,
      fontSize: 12,
      lineHeight: 17,
      color: theme.onSolidMuted,
    },
    // The letters are holes in the SVG face; this text only gives the button its size and name.
    // Nearly clear instead of "transparent", which Android can draw black; screen readers still read it.
    heroCtaCutoutText: {
      fontSize: HERO_CTA_CUTOUT_FONT_SIZE,
      color: withAlpha(theme.onPrimary, 0.01),
    },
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
