import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ArrowRight, Mic } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { SpeakingSummary } from "../../core/db/repositories";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";

interface SpeakingQueueBannerProps {
  summary: SpeakingSummary;
  unitLabelNl: "klanken" | "woorden";
  showWhenOnlyUnspoken?: boolean;
  onStartCatchUp: () => void;
}

/**
 * Shared guilt-free catch-up banner prompting learners to practice deferred, pinned,
 * or needs-practice sounds/words in a short speaking burst.
 */
export const SpeakingQueueBanner: React.FC<SpeakingQueueBannerProps> = ({
  summary,
  unitLabelNl,
  showWhenOnlyUnspoken = true,
  onStartCatchUp,
}) => {
  const theme = useSuryoyeTheme();
  const deferredCount = summary.deferredIds.length;
  const pinnedCount = summary.pinnedIds.length;
  const queueCount = deferredCount + pinnedCount + summary.needsPracticeCount;

  if (queueCount === 0 && (!showWhenOnlyUnspoken || summary.unspokenIds.length === 0)) {
    return null;
  }

  const headlineNl =
    deferredCount > 0
      ? `Uitspraak bijwerken: ${deferredCount} bewaarde ${unitLabelNl} klaar`
      : pinnedCount > 0
        ? `Uitspraak focus: ${pinnedCount} gepinde ${unitLabelNl} oefenen`
        : summary.needsPracticeCount > 0
          ? `Uitspraak herhalen: ${summary.needsPracticeCount} ${unitLabelNl}`
          : `Nog ${summary.unspokenIds.length} ${unitLabelNl} om hardop te proberen`;

  const subtitleNl =
    summary.totalCount > 0 && showWhenOnlyUnspoken
      ? `Gesproken: ${summary.spokenCount}/${summary.totalCount} ${unitLabelNl} (korte ronde)`
      : "Korte spreekronde om je stem bij te werken";

  return (
    <Pressable
      onPress={() => {
        triggerSelectionHaptic();
        onStartCatchUp();
      }}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.banner,
        {
          backgroundColor: theme.surfaceElevated,
          borderColor: theme.border,
          opacity: pressed ? 0.84 : 1,
        },
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: theme.primarySoft }]}>
        <Mic size={16} color={theme.primaryText} />
      </View>
      <View style={styles.copy}>
        <Text style={[styles.title, { color: theme.textPrimary }]} numberOfLines={2}>
          {headlineNl}
        </Text>
        <Text style={[styles.sub, { color: theme.textSecondary }]} numberOfLines={2}>
          {subtitleNl}
        </Text>
      </View>
      <ArrowRight size={16} color={theme.textMuted} />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 12,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: { flex: 1, gap: 2 },
  title: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  sub: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 11 },
});
