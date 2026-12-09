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
 * Side-by-side labeled discrimination card comparing the current Serto letter
 * against an already-learned look-alike twin, eliminating deictic ambiguity.
 */
export const ContrastTwinCard: React.FC<ContrastTwinCardProps> = ({
  currentSerto,
  currentNameNl,
  currentSound,
  hint,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View
      accessible
      accessibilityLabel={`Vergelijking: ${currentNameNl} (${currentSound}) en ${hint.twinNameNl} (${hint.twinSound}). ${hint.tipNl}`}
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
    >
      <Text style={[styles.kicker, { color: theme.textMuted }]}>VERGELIJK MET EERDERE LETTER</Text>
      <View style={styles.pairRow}>
        <View
          style={[
            styles.letterBox,
            { backgroundColor: theme.primarySoft, borderColor: theme.primary },
          ]}
        >
          <Text style={[styles.badge, { color: theme.primary }]}>NU</Text>
          <Text style={[styles.glyph, { color: theme.primary }]}>
            {padSertoText(currentSerto)}
          </Text>
          <Text style={[styles.meta, { color: theme.textPrimary }]} numberOfLines={1}>
            {currentNameNl} ({currentSound})
          </Text>
        </View>

        <View
          style={[
            styles.letterBox,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.badge, { color: theme.textMuted }]}>EERDER</Text>
          <Text style={[styles.glyph, { color: theme.textPrimary }]}>
            {padSertoText(hint.twinSerto)}
          </Text>
          <Text style={[styles.meta, { color: theme.textSecondary }]} numberOfLines={1}>
            {hint.twinNameNl} ({hint.twinSound})
          </Text>
        </View>
      </View>

      <Text style={[styles.tipText, { color: theme.textSecondary }]}>{hint.tipNl}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    width: "100%",
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 14,
  },
  kicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
    letterSpacing: 0.8,
    textAlign: "center",
    marginBottom: 8,
  },
  pairRow: {
    flexDirection: "row",
    gap: 8,
  },
  letterBox: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  badge: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 9,
    letterSpacing: 0.7,
    marginBottom: 2,
  },
  glyph: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 28,
    lineHeight: 42,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  meta: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    marginTop: 2,
    textAlign: "center",
  },
  tipText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
    marginTop: 8,
  },
});
