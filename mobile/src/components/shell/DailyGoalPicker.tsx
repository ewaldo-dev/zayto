import { StyleSheet, View } from "react-native";
import { OliveTwig, type OliveTwigProps, SheetOptionRow } from "@suryoye-ui";
import { buildDailyGoalOptions } from "@/core/config/dailyGoalOptions";
import type { DailyGoal } from "@/core/preferences/userPreferencesModel";

interface DailyGoalPickerProps {
  value: DailyGoal;
  onChange: (goal: DailyGoal) => void;
}

const OLIVES: Readonly<Record<DailyGoal, OliveTwigProps["olives"]>> = {
  calm: 1,
  regular: 2,
  intensive: 3,
};

/** Radio rows for the daily goal, shared by onboarding and Settings. */
export function DailyGoalPicker({ value, onChange }: DailyGoalPickerProps) {
  return (
    <View accessibilityRole="radiogroup" style={styles.list}>
      {buildDailyGoalOptions().map((option) => (
        <SheetOptionRow
          key={option.goal}
          icon={<OliveTwig olives={OLIVES[option.goal]} selected={value === option.goal} />}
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
