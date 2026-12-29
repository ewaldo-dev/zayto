import React from "react";
import { StyleSheet, View } from "react-native";
import { GoalProgressCard } from "@suryoye-ui";
import { formatDailyGoalProgressNl } from "../../../core/progress/goalGradientModel";
import { useAppStore } from "../../../store/useAppStore";

interface DailyGoalStripProps {
  onPress: () => void;
}

/**
 * Compact daily XP goal strip on the Dashboard.
 * Appears only once the learner has earned XP today (todayXp > 0) so the Start screen
 * stays calm and guilt-free at 0 XP (Guardrail #1).
 */
export const DailyGoalStrip: React.FC<DailyGoalStripProps> = ({ onPress }) => {
  const todayXp = useAppStore((s) => s.todayXp);
  const dailyGoalXp = useAppStore((s) => s.dailyGoalXp);

  if (todayXp <= 0) {
    return null;
  }

  const daily = formatDailyGoalProgressNl(todayXp, dailyGoalXp);

  return (
    <View style={styles.container}>
      <GoalProgressCard
        title="Dagdoel"
        meta={daily.metaNl}
        progressPct={daily.pct}
        hint={daily.hintNl}
        tone={daily.reached ? "olive" : "saffron"}
        onPress={onPress}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 14,
  },
});
