import { Platform } from "react-native";
import { Music, Target, Vibrate } from "lucide-react-native";
import { NoticeBox, OptionSheet, SettingsActionRow, SettingsToggleRow } from "@suryoye-ui";
import { DailyGoalPicker } from "../../../components/shell/DailyGoalPicker";
import {
  DAILY_GOAL_HINT_NL,
  DAILY_GOAL_SAVE_FAILED_NL,
  getDailyGoalSummaryNl,
} from "../../../core/config/dailyGoalOptions";
import { updateUserPreferences } from "../../../core/preferences/userPreferencesActions";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { playCue } from "../../../engine/feedbackSounds";
import { usePreferenceSheet } from "../../../hooks/usePreferenceSheet";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SettingsSection } from "./SettingsSection";

interface DailyGoalAndEffectsSectionProps {
  /** Set while silent practice pauses the sound effects. */
  pausedAlert?: string;
}

/** Settings card for the daily goal, sound effects, and haptics. */
export function DailyGoalAndEffectsSection({ pausedAlert }: DailyGoalAndEffectsSectionProps) {
  const theme = useSuryoyeTheme();
  const goalSheet = usePreferenceSheet("dailyGoal");
  const soundEffects = useAppStore((s) => s.soundEffects);
  const haptics = useAppStore((s) => s.haptics);
  const soundPaused = useAppStore((s) => s.reviewSilentMode);

  const handleToggleSound = (nextValue: boolean) => {
    const saved = updateUserPreferences({ soundEffects: nextValue });
    if (saved && nextValue) playCue("correct-1");
  };

  const handleToggleHaptics = (nextValue: boolean) => {
    const saved = updateUserPreferences({ haptics: nextValue });
    // The row's own tick was still muted, so let the learner feel what was turned on.
    if (saved && nextValue) triggerSelectionHaptic();
  };

  const soundIconColor = soundPaused
    ? theme.disabledText
    : soundEffects
      ? theme.primaryText
      : theme.textSecondary;

  return (
    <>
      <SettingsSection title="Dagdoel, geluid en trillingen">
        <SettingsActionRow
          icon={<Target size={19} color={theme.primaryText} />}
          label="Dagdoel"
          sublabel={getDailyGoalSummaryNl(goalSheet.value)}
          onPress={goalSheet.open}
        />
        <SettingsToggleRow
          icon={<Music size={19} color={soundIconColor} />}
          label="Geluidseffecten"
          sublabel="Korte tonen bij antwoorden en afronden"
          value={soundEffects}
          onValueChange={handleToggleSound}
          disabled={soundPaused}
          alert={pausedAlert}
        />
        {Platform.OS === "web" ? null : (
          <SettingsToggleRow
            icon={<Vibrate size={19} color={haptics ? theme.primaryText : theme.textSecondary} />}
            label="Trillingen"
            sublabel="Zachte tik bij kiezen en antwoorden"
            value={haptics}
            onValueChange={handleToggleHaptics}
          />
        )}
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
