import { StyleSheet, View } from "react-native";
import { ExamLevelPicker } from "../../../components/shell/ExamLevelPicker";
import {
  EXAM_LEVEL_CHOICE_TITLE_NL,
  EXAM_LEVEL_HINT_NL,
  type ExamLevel,
} from "../../../core/config/examLevelOptions";
import { SuryoyeTheme } from "../../../theme/colors";
import { SCRIPT_PLACEMENT_EXAM_QUESTIONS } from "../../alphabet/engine/scriptExamEngine";
import { OnboardingStepIntro } from "./OnboardingStepIntro";

interface OnboardingExamLevelStepProps {
  theme: SuryoyeTheme;
  compact?: boolean;
  examLevel: ExamLevel;
  onExamLevelChange: (level: ExamLevel) => void;
}

/** Last step for readers only: their next screen is the early Fasetoets 1. */
export function OnboardingExamLevelStep({
  theme,
  compact = false,
  examLevel,
  onExamLevelChange,
}: OnboardingExamLevelStepProps) {
  return (
    <View style={styles.stepWrap} testID="onboarding-exam-level-step">
      <OnboardingStepIntro
        theme={theme}
        compact={compact}
        title={EXAM_LEVEL_CHOICE_TITLE_NL}
        subtitle={EXAM_LEVEL_HINT_NL}
      />
      <ExamLevelPicker
        value={examLevel}
        questionCount={SCRIPT_PLACEMENT_EXAM_QUESTIONS}
        onChange={onExamLevelChange}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stepWrap: { alignItems: "center", width: "100%" },
});
