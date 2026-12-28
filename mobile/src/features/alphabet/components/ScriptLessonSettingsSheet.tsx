import React from "react";
import { StyleSheet, Text } from "react-native";
import { Mic, MicOff, Volume2, VolumeX } from "lucide-react-native";
import { OptionSheet, OptionSheetSection } from "../../../components/suryoye-ui/OptionSheet";
import { SheetOptionRow } from "../../../components/suryoye-ui/SheetRows";
import {
  PREFERENCE_PAUSED_HINT_NL,
  PREFERENCE_PAUSED_STATUS_NL,
  SCRIPT_LESSON_SETTINGS_TITLE_NL,
  SILENT_MODE_LABEL_NL,
  SILENT_MODE_SUBLABEL_NL,
} from "../../../core/config/learningPreferencesCopy";
import {
  buildSpeakingModeOptions,
  SPEAKING_PRIVACY_HINT_NL,
} from "../../../core/config/speakingModeOptions";
import { ScriptSpeakingMode } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface ScriptLessonSettingsSheetProps {
  visible: boolean;
  silentMode: boolean;
  autoPlayAudio: boolean;
  speakingMode: ScriptSpeakingMode;
  totalTargetCount: number;
  hasSpeakingSupport: boolean;
  onToggleSilent: () => void;
  onToggleAutoPlay: () => void;
  onSelectSpeakingMode: (mode: ScriptSpeakingMode) => void;
  onClose: () => void;
}

/**
 * Calm bottom-sheet modal holding optional pre-lesson audio and speaking preferences.
 * Keeps the main ScriptLessonBriefingView distraction-free for beginners.
 */
export const ScriptLessonSettingsSheet: React.FC<ScriptLessonSettingsSheetProps> = ({
  visible,
  silentMode,
  autoPlayAudio,
  speakingMode,
  totalTargetCount,
  hasSpeakingSupport,
  onToggleSilent,
  onToggleAutoPlay,
  onSelectSpeakingMode,
  onClose,
}) => {
  const theme = useSuryoyeTheme();

  const speakingOptions = buildSpeakingModeOptions(totalTargetCount);
  const pausedHintNl = PREFERENCE_PAUSED_HINT_NL;
  const autoPlayIconColor = silentMode
    ? theme.disabledText
    : autoPlayAudio
      ? theme.primaryText
      : theme.textSecondary;

  return (
    <OptionSheet
      visible={visible}
      title={SCRIPT_LESSON_SETTINGS_TITLE_NL}
      onClose={onClose}
    >
      {silentMode && (
        <Text style={[styles.pausedStatus, { color: theme.terracottaText }]}>
          {PREFERENCE_PAUSED_STATUS_NL}
        </Text>
      )}
      <SheetOptionRow
        icon={
          silentMode ? (
            <VolumeX size={16} color={theme.primaryText} />
          ) : (
            <Volume2 size={16} color={theme.textSecondary} />
          )
        }
        title={SILENT_MODE_LABEL_NL}
        subtitle={SILENT_MODE_SUBLABEL_NL}
        selected={silentMode}
        accessibilityRole="switch"
        accessibilityLabel={SILENT_MODE_LABEL_NL}
        haptic={false}
        onPress={onToggleSilent}
      />
      <OptionSheetSection label="GELUID">
        <SheetOptionRow
          icon={
            autoPlayAudio ? (
              <Volume2 size={16} color={autoPlayIconColor} />
            ) : (
              <VolumeX size={16} color={autoPlayIconColor} />
            )
          }
          title={autoPlayAudio ? "Geluid speelt automatisch af" : "Geluid alleen wanneer je tikt"}
          subtitle={
            silentMode
              ? "Stil oefenen staat aan."
              : "Je kunt elke letter altijd aantikken om te luisteren."
          }
          selected={autoPlayAudio}
          accessibilityRole="switch"
          accessibilityHint={silentMode ? pausedHintNl : undefined}
          disabled={silentMode}
          onPress={onToggleAutoPlay}
        />
      </OptionSheetSection>

      {hasSpeakingSupport && (
        <OptionSheetSection label="MEESPREKEN" hint={SPEAKING_PRIVACY_HINT_NL}>
          {speakingOptions.map((opt) => {
            const isSelected = speakingMode === opt.mode;
            const Icon = opt.mode === "silent" ? MicOff : Mic;
            const iconColor = silentMode
              ? theme.disabledText
              : isSelected
                ? theme.primaryText
                : theme.textSecondary;
            return (
              <SheetOptionRow
                key={opt.mode}
                icon={<Icon size={16} color={iconColor} />}
                title={opt.titleNl}
                subtitle={opt.subtitleNl}
                selected={isSelected}
                accessibilityRole="radio"
                accessibilityHint={silentMode ? pausedHintNl : undefined}
                disabled={silentMode}
                onPress={() => onSelectSpeakingMode(opt.mode)}
              />
            );
          })}
        </OptionSheetSection>
      )}
    </OptionSheet>
  );
};

const styles = StyleSheet.create({
  pausedStatus: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
});
