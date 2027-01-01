import { Keyboard } from "react-native";
import { ClipboardCheck } from "lucide-react-native";
import { SettingsActionRow } from "@suryoye-ui";
import { ExamLevelSheet } from "../../../components/shell/ExamLevelSheet";
import { EXAM_LEVEL_TITLE_NL, getExamLevelSummaryNl } from "../../../core/config/examLevelOptions";
import { usePreferenceSheet } from "../../../hooks/usePreferenceSheet";
import { useSuryoyeTheme } from "../../../theme/colors";

/** Settings row with its sheet for the pass mark of every exam. */
export function ExamLevelSettingsRow() {
  const theme = useSuryoyeTheme();
  const sheet = usePreferenceSheet("examLevel");

  return (
    <>
      <SettingsActionRow
        icon={<ClipboardCheck size={19} color={theme.textSecondary} />}
        label={EXAM_LEVEL_TITLE_NL}
        sublabel={getExamLevelSummaryNl(sheet.value)}
        onPress={() => {
          Keyboard.dismiss();
          sheet.open();
        }}
      />
      <ExamLevelSheet
        visible={sheet.isOpen}
        value={sheet.value}
        saveFailed={sheet.saveFailed}
        onSelect={sheet.select}
        onClose={sheet.close}
      />
    </>
  );
}
