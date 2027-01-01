import { Keyboard } from "react-native";
import { Mic, MicOff, Music, Vibrate, Volume2, VolumeX } from "lucide-react-native";
import { SettingsActionRow, SettingsToggleRow } from "@suryoye-ui";
import {
  SILENT_MODE_LABEL_NL,
  SILENT_MODE_SUBLABEL_NL,
  SPEAKING_SETTINGS_TITLE_NL,
} from "../../../core/config/learningPreferencesCopy";
import { getSpeakingModeSummaryNl } from "../../../core/config/speakingModeOptions";
import { updateUserPreferences } from "../../../core/preferences/userPreferencesActions";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { playCue } from "../../../engine/feedbackSounds";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import type { useSettingsController } from "../hooks/useSettingsController";
import { SETTINGS_SECTION_TITLES_NL, SettingsRowId } from "../model/settingsSearchIndex";
import { SettingsSection } from "./SettingsSection";

interface SoundAndSpeakingSectionProps {
  ctrl: Pick<
    ReturnType<typeof useSettingsController>,
    | "reviewSilentMode"
    | "handleToggleSilentMode"
    | "scriptSpeakingMode"
    | "openSpeakingSheet"
    | "scriptAutoPlayAudio"
    | "handleToggleAutoPlayAudio"
  >;
  /** Set while silent practice pauses the rows below it. */
  pausedAlert?: string;
  shows: (id: SettingsRowId) => boolean;
}

/**
 * Settings card for sound and speaking. The rows that silent practice pauses sit right below its
 * switch; vibration comes last, since web leaves it out.
 */
export function SoundAndSpeakingSection({
  ctrl,
  pausedAlert,
  shows,
}: SoundAndSpeakingSectionProps) {
  const theme = useSuryoyeTheme();
  const soundEffects = useAppStore((s) => s.soundEffects);
  const haptics = useAppStore((s) => s.haptics);

  const handleToggleSound = (nextValue: boolean) => {
    const saved = updateUserPreferences({ soundEffects: nextValue });
    if (saved && nextValue) playCue("correct-1");
  };

  const handleToggleHaptics = (nextValue: boolean) => {
    const saved = updateUserPreferences({ haptics: nextValue });
    // The row's own tick was still muted, so let the learner feel what was turned on.
    if (saved && nextValue) triggerSelectionHaptic();
  };

  const soundIconColor = ctrl.reviewSilentMode
    ? theme.disabledText
    : soundEffects
      ? theme.primaryText
      : theme.textSecondary;

  return (
    <SettingsSection title={SETTINGS_SECTION_TITLES_NL.sound}>
      {shows("silentMode") ? (
        <SettingsToggleRow
          icon={
            ctrl.reviewSilentMode ? (
              <VolumeX size={19} color={theme.primaryText} />
            ) : (
              <Volume2 size={19} color={theme.textSecondary} />
            )
          }
          label={SILENT_MODE_LABEL_NL}
          sublabel={SILENT_MODE_SUBLABEL_NL}
          value={ctrl.reviewSilentMode}
          onValueChange={ctrl.handleToggleSilentMode}
        />
      ) : null}
      {shows("speakingMode") ? (
        <SettingsActionRow
          icon={
            ctrl.reviewSilentMode ? (
              <MicOff size={19} color={theme.disabledText} />
            ) : ctrl.scriptSpeakingMode === "silent" ? (
              <MicOff size={19} color={theme.textSecondary} />
            ) : (
              <Mic size={19} color={theme.primaryText} />
            )
          }
          label={SPEAKING_SETTINGS_TITLE_NL}
          sublabel={getSpeakingModeSummaryNl(ctrl.scriptSpeakingMode)}
          alert={pausedAlert}
          disabled={ctrl.reviewSilentMode}
          onPress={() => {
            Keyboard.dismiss();
            ctrl.openSpeakingSheet();
          }}
        />
      ) : null}
      {shows("autoPlayAudio") ? (
        <SettingsToggleRow
          icon={
            ctrl.reviewSilentMode ? (
              <VolumeX size={19} color={theme.disabledText} />
            ) : ctrl.scriptAutoPlayAudio ? (
              <Volume2 size={19} color={theme.primaryText} />
            ) : (
              <VolumeX size={19} color={theme.textSecondary} />
            )
          }
          label="Uitspraak automatisch afspelen"
          sublabel="Leest nieuwe letters in het schrift automatisch voor"
          value={ctrl.scriptAutoPlayAudio}
          onValueChange={ctrl.handleToggleAutoPlayAudio}
          disabled={ctrl.reviewSilentMode}
          alert={pausedAlert}
        />
      ) : null}
      {shows("soundEffects") ? (
        <SettingsToggleRow
          icon={<Music size={19} color={soundIconColor} />}
          label="Geluidseffecten"
          sublabel="Korte tonen bij antwoorden en afronden"
          value={soundEffects}
          onValueChange={handleToggleSound}
          disabled={ctrl.reviewSilentMode}
          alert={pausedAlert}
        />
      ) : null}
      {shows("vibration") ? (
        <SettingsToggleRow
          icon={<Vibrate size={19} color={haptics ? theme.primaryText : theme.textSecondary} />}
          label="Trillingen"
          sublabel="Zachte tik bij kiezen en antwoorden"
          value={haptics}
          onValueChange={handleToggleHaptics}
        />
      ) : null}
    </SettingsSection>
  );
}
