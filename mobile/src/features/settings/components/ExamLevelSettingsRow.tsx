import { useState } from "react";
import { ClipboardCheck } from "lucide-react-native";
import { SettingsActionRow } from "@suryoye-ui";
import { ExamLevelSheet } from "../../../components/shell/ExamLevelSheet";
import {
  EXAM_LEVEL_TITLE_NL,
  type ExamLevel,
  getExamLevelSummaryNl,
} from "../../../core/config/examLevelOptions";
import { updateUserPreferences } from "../../../core/preferences/userPreferencesActions";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";

/** Settings row with its sheet for the pass mark of every exam. */
export function ExamLevelSettingsRow() {
  const theme = useSuryoyeTheme();
  const examLevel = useAppStore((s) => s.examLevel);
  const [isOpen, setIsOpen] = useState(false);

  const select = (level: ExamLevel) => {
    if (updateUserPreferences({ examLevel: level })) setIsOpen(false);
  };

  return (
    <>
      <SettingsActionRow
        icon={<ClipboardCheck size={19} color={theme.textSecondary} />}
        label={EXAM_LEVEL_TITLE_NL}
        sublabel={getExamLevelSummaryNl(examLevel)}
        onPress={() => setIsOpen(true)}
      />
      <ExamLevelSheet
        visible={isOpen}
        value={examLevel}
        onSelect={select}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
}
