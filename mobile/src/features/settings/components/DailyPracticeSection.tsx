import { Keyboard } from "react-native";
import { Target } from "lucide-react-native";
import { NoticeBox, OptionSheet, SettingsActionRow } from "@suryoye-ui";
import { DailyGoalPicker } from "../../../components/shell/DailyGoalPicker";
import {
  DAILY_GOAL_HINT_NL,
  DAILY_GOAL_SAVE_FAILED_NL,
  getDailyGoalSummaryNl,
} from "../../../core/config/dailyGoalOptions";
import { usePreferenceSheet } from "../../../hooks/usePreferenceSheet";
import { useSuryoyeTheme } from "../../../theme/colors";
import { ReminderSettingsRow } from "../../reminders/components/ReminderSettingsRow";
import { SETTINGS_SECTION_TITLES_NL, SettingsRowId } from "../model/settingsSearchIndex";
import { SettingsSection } from "./SettingsSection";

/** Settings card for coming back every day: the daily goal and the practice reminder. */
export function DailyPracticeSection({ shows }: { shows: (id: SettingsRowId) => boolean }) {
  const theme = useSuryoyeTheme();
  const goalSheet = usePreferenceSheet("dailyGoal");

  return (
    <>
      <SettingsSection title={SETTINGS_SECTION_TITLES_NL.daily}>
        {shows("dailyGoal") ? (
          <SettingsActionRow
            icon={<Target size={19} color={theme.primaryText} />}
            label="Dagdoel"
            sublabel={getDailyGoalSummaryNl(goalSheet.value)}
            onPress={() => {
              Keyboard.dismiss();
              goalSheet.open();
            }}
          />
        ) : null}
        {shows("reminders") ? <ReminderSettingsRow /> : null}
      </SettingsSection>

      <OptionSheet
        visible={goalSheet.isOpen}
        title="Dagdoel"
        hint={DAILY_GOAL_HINT_NL}
        onClose={goalSheet.close}
      >
        <DailyGoalPicker value={goalSheet.value} onChange={goalSheet.select} />
        {goalSheet.saveFailed ? (
          <NoticeBox tone="warning" live>
            {DAILY_GOAL_SAVE_FAILED_NL}
          </NoticeBox>
        ) : null}
      </OptionSheet>
    </>
  );
}
