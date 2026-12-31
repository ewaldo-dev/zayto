import { useState } from "react";
import { StyleSheet } from "react-native";
import { SuryoyeButton } from "@suryoye-ui";
import { ExamLevelSheet } from "../../../components/shell/ExamLevelSheet";
import { type ExamLevel, formatExamLevelChangeNl } from "../../../core/config/examLevelOptions";
import { updateUserPreferences } from "../../../core/preferences/userPreferencesActions";
import { useAppStore } from "../../../store/useAppStore";

interface ExamLevelChangeButtonProps {
  /** Level of the attempt on screen, which a new choice never changes. */
  attemptLevel: ExamLevel;
  questionCount: number;
}

/** Way out for a learner who is stuck on one exam. The label confirms a new choice. */
export function ExamLevelChangeButton({ attemptLevel, questionCount }: ExamLevelChangeButtonProps) {
  const nextLevel = useAppStore((s) => s.examLevel);
  const [isOpen, setIsOpen] = useState(false);

  const select = (level: ExamLevel) => {
    if (updateUserPreferences({ examLevel: level })) setIsOpen(false);
  };

  return (
    <>
      <SuryoyeButton
        label={formatExamLevelChangeNl(attemptLevel, nextLevel)}
        variant="ghost"
        size="md"
        onPress={() => setIsOpen(true)}
        style={styles.button}
      />
      <ExamLevelSheet
        visible={isOpen}
        value={nextLevel}
        questionCount={questionCount}
        onSelect={select}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  button: { width: "100%" },
});
