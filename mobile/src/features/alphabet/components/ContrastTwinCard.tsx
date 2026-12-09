import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { ContrastTwinHint } from "../engine/scriptLetterMeta";

interface ContrastTwinCardProps {
  currentSerto: string;
  currentNameNl: string;
  currentSound: string;
  hint: ContrastTwinHint;
}

/**
 * Compact, single-border discrimination strip showing ONLY the already-learned
 * twin letter alongside an unambiguous symmetric comparison sentence, avoiding
 * nested boxes and redundant repetition of the hero glyph.
 */
export const ContrastTwinCard: React.FC<ContrastTwinCardProps> = ({
  currentNameNl,
  currentSound,
  hint,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View
      accessible
      accessibilityLabel={`Vergelijk ${currentNameNl} (${currentSound}) met ${hint.twinNameNl} (${hint.twinSound}). ${hint.tipNl}`}
      style={[styles.strip, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <View style={[styles.twinBadge, { backgroundColor: theme.surfaceElevated }]}>
        <Text style={[styles.twinGlyph, { color: theme.textPrimary }]}>
          {padSertoText(hint.twinSerto)}
        </Text>
        <Text style={[styles.twinMeta, { color: theme.textMuted }]}>
          {hint.twinNameNl} ({hint.twinSound})
        </Text>
      </View>

      <View style={styles.textCol}>
        <Text style={[styles.kicker, { color: theme.textMuted }]}>
          NIET VERWARREN MET {hint.twinNameNl.toUpperCase()}
        </Text>
        <Text style={[styles.tipText, { color: theme.textSecondary }]}>{hint.tipNl}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  strip: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 16,
  },
  twinBadge: {
    minWidth: 72,
    borderRadius: 12,
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  twinGlyph: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 26,
    lineHeight: 38,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  twinMeta: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    marginTop: -2,
    textAlign: "center",
  },
  textCol: { flex: 1 },
  kicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
    letterSpacing: 0.7,
    marginBottom: 3,
  },
  tipText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
  },
});
