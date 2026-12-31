import { StyleSheet } from "react-native";
import { SuryoyeButton } from "@suryoye-ui";
import { ExamLevelSheet } from "../../../components/shell/ExamLevelSheet";
import { type ExamLevel, formatExamLevelChangeNl } from "../../../core/config/examLevelOptions";
import { usePreferenceSheet } from "../../../hooks/usePreferenceSheet";

interface ExamLevelChangeButtonProps {
  /** Level of the attempt on screen, which a new choice never changes. */
  attemptLevel: ExamLevel;
  questionCount: number;
}

/** Way out for a learner who is stuck on one exam. The label confirms a new choice. */
export function ExamLevelChangeButton({ attemptLevel, questionCount }: ExamLevelChangeButtonProps) {
  const sheet = usePreferenceSheet("examLevel");

  return (
    <>
      <SuryoyeButton
        label={formatExamLevelChangeNl(attemptLevel, sheet.value)}
        variant="ghost"
        size="md"
        onPress={sheet.open}
        style={styles.button}
      />
      <ExamLevelSheet
        visible={sheet.isOpen}
        value={sheet.value}
        questionCount={questionCount}
        saveFailed={sheet.saveFailed}
        onSelect={sheet.select}
        onClose={sheet.close}
      />
    </>
  );
}

const styles = StyleSheet.create({
  button: { width: "100%" },
});
