import { StyleSheet, View } from "react-native";
import { DailyGoalPicker } from "../../../components/shell/DailyGoalPicker";
import type { DailyGoal } from "../../../core/preferences/userPreferencesModel";
import { SuryoyeTheme } from "../../../theme/colors";
import { OnboardingStepIntro } from "./OnboardingStepIntro";

interface OnboardingGoalStepProps {
  theme: SuryoyeTheme;
  compact?: boolean;
  dailyGoal: DailyGoal;
  onDailyGoalChange: (goal: DailyGoal) => void;
}

export function OnboardingGoalStep({
  theme,
  compact = false,
  dailyGoal,
  onDailyGoalChange,
}: OnboardingGoalStepProps) {
  return (
    <View style={styles.stepWrap} testID="onboarding-goal-step">
      <OnboardingStepIntro
        theme={theme}
        compact={compact}
        title="Kies je dagdoel"
        subtitle="Met goede antwoorden verdien je XP. Je past dit later aan in Instellingen."
      />
      <DailyGoalPicker value={dailyGoal} onChange={onDailyGoalChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  stepWrap: { alignItems: "center", width: "100%" },
});
