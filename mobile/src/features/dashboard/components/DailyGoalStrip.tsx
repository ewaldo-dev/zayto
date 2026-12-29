import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Check, ChevronRight } from "lucide-react-native";
import { CircularProgressRing, SurfaceCard } from "@suryoye-ui";
import { formatDailyGoalProgressNl } from "../../../core/progress/goalGradientModel";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { TABULAR_NUMS } from "../../../theme/tokens";
import { SURAYT_FONTS } from "../../../theme/typography";

interface DailyGoalStripProps {
  onPress: () => void;
  todayXp?: number;
  dailyGoalXp?: number;
}

/**
 * Compact Daily Goal Bento tile on the Dashboard.
 * - todayXp <= 0: returns null (Guardrail #1: guilt-free Start screen).
 * - 1% to 99%: saffron SVG ring + single compact value (`30/100 XP` or `Nog 45 XP`).
 * - >= 100%: closed olive SVG ring with center Check icon + honest earned XP (`144 XP`).
 */
export const DailyGoalStrip: React.FC<DailyGoalStripProps> = ({
  onPress,
  todayXp: todayXpProp,
  dailyGoalXp: dailyGoalXpProp,
}) => {
  const theme = useSuryoyeTheme();
  const storeTodayXp = useAppStore((s) => s.todayXp);
  const storeDailyGoalXp = useAppStore((s) => s.dailyGoalXp);
  const todayXp = todayXpProp ?? storeTodayXp;
  const dailyGoalXp = dailyGoalXpProp ?? storeDailyGoalXp;

  if (todayXp <= 0) {
    return null;
  }

  const daily = formatDailyGoalProgressNl(todayXp, dailyGoalXp);
  const ringFillColor = daily.reached ? theme.oliveIndicator : theme.saffronIndicator;
  const a11yLabel = daily.reached
    ? `Dagdoel behaald, ${daily.metaNl}`
    : `Dagdoel: ${daily.metaNl}, ${Math.round(daily.pct)}%${daily.hintNl ? `. ${daily.hintNl}` : ""}`;

  return (
    <SurfaceCard
      tone="elevated"
      padding="sm"
      onPress={onPress}
      accessibilityLabel={a11yLabel}
      style={styles.card}
    >
      <View
        style={styles.inner}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>Dagdoel</Text>
          <ChevronRight size={14} color={theme.textMuted} />
        </View>

        <View style={styles.bodyRow}>
          <CircularProgressRing
            progressPct={daily.pct}
            size={38}
            strokeWidth={4}
            trackColor={theme.borderStrong}
            fillColor={ringFillColor}
          >
            {daily.reached ? <Check size={15} strokeWidth={2.5} color={theme.oliveText} /> : null}
          </CircularProgressRing>

          <Text style={[styles.value, { color: theme.textPrimary }]}>{daily.compactValueNl}</Text>
        </View>
      </View>
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 0,
    overflow: "hidden",
  },
  inner: {
    flex: 1,
    justifyContent: "space-between",
    gap: 10,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
    minWidth: 0,
  },
  bodyRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 10,
    rowGap: 6,
    minHeight: 38,
  },
  value: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 18,
    fontVariant: [...TABULAR_NUMS],
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 56,
  },
});
