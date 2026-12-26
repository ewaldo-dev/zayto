import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ArrowRight, Mic } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { SpeakingSummary } from "../../core/db/repositories";
import { useSuryoyeTheme } from "../../theme/colors";
import { CARD_SHADOW, RADII, SPACING } from "../../theme/tokens";
import { SURAYT_FONTS } from "../../theme/typography";

const SINGULAR_UNIT_MAP: Record<string, string> = {
  woorden: "woord",
  klanken: "klank",
};

function formatUnit(count: number, unitLabelNl: "klanken" | "woorden"): string {
  if (count === 1) return SINGULAR_UNIT_MAP[unitLabelNl] ?? unitLabelNl;
  return unitLabelNl;
}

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

  const unspokenCount = summary.unspokenIds.length;
  const headlineNl =
    deferredCount > 0 || pinnedCount > 0
      ? "Uitspraak oefenen"
      : summary.needsPracticeCount > 0
        ? "Uitspraak herhalen"
        : "Hardop oefenen";

  const subtitleNl =
    deferredCount > 0
      ? `${deferredCount} ${formatUnit(deferredCount, unitLabelNl)} klaar (korte ronde)`
      : pinnedCount > 0
        ? `${pinnedCount} gepinde ${formatUnit(pinnedCount, unitLabelNl)} (korte ronde)`
        : summary.needsPracticeCount > 0
          ? `${summary.needsPracticeCount} ${formatUnit(summary.needsPracticeCount, unitLabelNl)} (korte ronde)`
          : `${unspokenCount} ${formatUnit(unspokenCount, unitLabelNl)} over (${summary.spokenCount}/${summary.totalCount} gesproken)`;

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
    ...CARD_SHADOW,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: RADII.card,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: SPACING.cardGap,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13, flexShrink: 1 },
  sub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
    flexShrink: 1,
  },
});
