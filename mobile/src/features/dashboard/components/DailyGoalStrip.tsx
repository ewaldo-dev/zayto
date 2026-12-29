import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { CheckCircle2, ChevronRight } from "lucide-react-native";
import { GoalProgressCard, PressableScale } from "@suryoye-ui";
import { formatDailyGoalProgressNl } from "../../../core/progress/goalGradientModel";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { TABULAR_NUMS } from "../../../theme/tokens";
import { SURAYT_FONTS } from "../../../theme/typography";

interface DailyGoalStripProps {
  onPress: () => void;
}

/**
 * Compact daily XP goal strip on the Dashboard.
 * - todayXp <= 0: returns null (Guardrail #1: guilt-free Start screen).
 * - 1% to 99%: renders interactive GoalProgressCard.
 * - >= 100%: collapses to a calm, neutral 1-line row without duplicating copy.
 */
export const DailyGoalStrip: React.FC<DailyGoalStripProps> = ({ onPress }) => {
  const theme = useSuryoyeTheme();
  const todayXp = useAppStore((s) => s.todayXp);
  const dailyGoalXp = useAppStore((s) => s.dailyGoalXp);

  if (todayXp <= 0) {
    return null;
  }

  const daily = formatDailyGoalProgressNl(todayXp, dailyGoalXp);

  if (daily.reached) {
    return (
      <PressableScale
        onPress={onPress}
        accessible
        accessibilityRole="button"
        accessibilityLabel={`Dagdoel behaald, ${daily.metaNl}`}
        borderRadius={12}
        showPressTint
        activeScale={0.985}
        style={[
          styles.completedRow,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
          },
        ]}
      >
        <View
          style={styles.completedInner}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          <View style={styles.completedLeft}>
            <CheckCircle2 size={16} color={theme.oliveText} />
            <Text style={[styles.completedTitle, { color: theme.textPrimary }]}>
              Dagdoel behaald
            </Text>
          </View>
          <View style={styles.completedRight}>
            <Text style={[styles.completedMeta, { color: theme.textSecondary }]}>
              {daily.metaNl}
            </Text>
            <ChevronRight size={15} color={theme.textSecondary} />
          </View>
        </View>
      </PressableScale>
    );
  }

  return (
    <View style={styles.container}>
      <GoalProgressCard
        title="Dagdoel"
        meta={daily.metaNl}
        progressPct={daily.pct}
        hint={daily.hintNl}
        tone="saffron"
        onPress={onPress}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
  },
  completedRow: {
    borderRadius: 12,
    borderWidth: 1,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    overflow: "hidden",
    justifyContent: "center",
    marginBottom: 12,
  },
  completedInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  completedLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  completedTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 18,
    flexShrink: 1,
  },
  completedRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 0,
  },
  completedMeta: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    lineHeight: 18,
    fontVariant: [...TABULAR_NUMS],
  },
});
