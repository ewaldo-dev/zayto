import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { BookOpen } from "lucide-react-native";
import { SurfaceCard } from "@suryoye-ui";
import type { SuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import type { ParadigmGrammarCard } from "../model/paradigmGrammarCards";

interface ParadigmGrammarCardBannerProps {
  card: ParadigmGrammarCard;
  theme: SuryoyeTheme;
}

/**
 * Type A introductory grammar card rendered above Overview 1 when a pattern has not
 * been practised within the last 30 days.
 */
export const ParadigmGrammarCardBanner: React.FC<ParadigmGrammarCardBannerProps> = ({
  card,
  theme,
}) => (
  <SurfaceCard
    testID="paradigm-grammar-intro-banner"
    tone="surface"
    padding="sm"
    style={[
      styles.banner,
      { backgroundColor: theme.goldSoft, borderColor: theme.goldBorder },
    ]}
  >
    <View style={styles.headerRow}>
      <BookOpen size={14} color={theme.goldText} />
      <Text style={[styles.title, { color: theme.goldText }]}>{card.titleNl}</Text>
    </View>
    <Text style={[styles.body, { color: theme.textPrimary }]}>{card.ruleSummaryNl}</Text>
  </SurfaceCard>
);

const styles = StyleSheet.create({
  banner: {
    borderWidth: 1,
    gap: 6,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    flexShrink: 1,
  },
  body: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 18,
  },
});
