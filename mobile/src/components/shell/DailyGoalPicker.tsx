import { StyleSheet, View } from "react-native";
import { SheetOptionRow } from "@suryoye-ui";
import { buildDailyGoalOptions } from "@/core/config/dailyGoalOptions";
import type { DailyGoal } from "@/core/preferences/userPreferencesModel";

interface DailyGoalPickerProps {
  value: DailyGoal;
  onChange: (goal: DailyGoal) => void;
}

/** Radio rows for the daily goal, shared by onboarding and Settings. */
export function DailyGoalPicker({ value, onChange }: DailyGoalPickerProps) {
  return (
    <View accessibilityRole="radiogroup" style={styles.list}>
      {buildDailyGoalOptions().map((option) => (
        <SheetOptionRow
          key={option.goal}
          title={option.titleNl}
          subtitle={option.subtitleNl}
          selected={value === option.goal}
          accessibilityRole="radio"
          onPress={() => onChange(option.goal)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { width: "100%", gap: 8 },
});
