import { StyleSheet } from "react-native";
import { SuryoyeTheme, withAlpha } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

function buildHeroCardStyles(theme: SuryoyeTheme) {
  const solidBorder = withAlpha(theme.onSolid, 0.2);
  const solidPillBg = withAlpha(theme.onSolid, 0.2);
  const solidPreviewTileBg = withAlpha(theme.onSolid, 0.14);
  const solidPreviewMoreBg = withAlpha(theme.onSolid, 0.1);
  const solidStepLockedBg = withAlpha(theme.onSolid, 0.22);
  const inkPillBg = withAlpha(theme.onSaffron, 0.12);
  const inkBorder = withAlpha(theme.onSaffron, 0.16);

  return StyleSheet.create({
    heroCard: {
      borderRadius: 22,
      padding: 18,
      marginBottom: 14,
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
    heroPill: {
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: 999,
      backgroundColor: solidPillBg,
      flexShrink: 0,
    },
    heroPillInk: {
      backgroundColor: inkPillBg,
    },
    heroPillText: {
      fontFamily: SURAYT_FONTS.latinBold,
      fontSize: 12,
      color: theme.onSolid,
    },
    heroMainTitle: {
      fontFamily: SURAYT_FONTS.latinBold,
      fontSize: 20,
      color: theme.onSolid,
      marginTop: 2,
    },
    heroSubText: {
      fontFamily: SURAYT_FONTS.latinRegular,
      fontSize: 13,
      lineHeight: 19,
      color: theme.onSolidMuted,
      marginTop: 4,
      marginBottom: 16,
    },
    scriptTilesRow: {
      flexDirection: "row",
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
      color: theme.onSolidMuted,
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
      color: theme.onSolidMuted,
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
      marginBottom: 16,
    },
    heroCtaFull: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      width: "100%",
      minHeight: 46,
      borderRadius: 999,
      gap: 8,
    },
    heroTitleNl: {
      fontFamily: SURAYT_FONTS.latinBold,
      fontSize: 16,
      color: theme.onSolid,
      marginTop: 8,
    },
    heroProgressWrap: {
      flexDirection: "column",
      gap: 6,
      marginTop: 12,
      marginBottom: 16,
    },
    heroProgressMetaRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      justifyContent: "space-between",
      columnGap: 8,
      rowGap: 4,
    },
    heroProgressDuration: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      flexShrink: 0,
    },
    heroProgressMeta: {
      fontFamily: SURAYT_FONTS.latinBold,
      fontSize: 11,
      color: theme.onSolidMuted,
      flexShrink: 1,
      minWidth: 0,
    },
    heroProgressDurationText: {
      fontFamily: SURAYT_FONTS.latinBold,
      fontSize: 11,
      color: theme.onSolidMuted,
      flexShrink: 0,
    },
    recoveryStepsRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 12,
      marginBottom: 16,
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
    heroFooterRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 10,
    },
    heroFooterRowSpaced: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 10,
      marginTop: 16,
    },
    heroHint: {
      fontFamily: SURAYT_FONTS.latinRegular,
      fontSize: 12,
      color: theme.onSolidMuted,
      flexGrow: 1,
      flexShrink: 1,
    },
    heroCtaBtn: {
      flexDirection: "row",
      alignItems: "center",
      marginLeft: "auto",
      paddingHorizontal: 15,
      paddingVertical: 9,
      borderRadius: 999,
      gap: 6,
      flexShrink: 0,
    },
    heroCtaText: {
      fontFamily: SURAYT_FONTS.latinBold,
      fontSize: 13,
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
