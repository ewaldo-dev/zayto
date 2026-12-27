import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Mic, MicOff, Volume2, VolumeX } from "lucide-react-native";
import { BottomSheet } from "../../../components/suryoye-ui/BottomSheet";
import { SheetHeader } from "../../../components/suryoye-ui/SheetHeader";
import { SheetOptionRow } from "../../../components/suryoye-ui/SheetRows";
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
  onToggleAutoPlay,
  onSelectSpeakingMode,
  onClose,
}) => {
  const theme = useSuryoyeTheme();

  const speakingOptions = buildSpeakingModeOptions(totalTargetCount);
  const pausedHintNl = "Zet eerst Stil oefenen uit om dit aan te passen";

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      scrollable
      maxWidth={540}
      contentPaddingHorizontal={20}
      minBottomPadding={28}
      header={<SheetHeader title="Lesinstellingen" closeVariant="plain" onClose={onClose} />}
    >
      <View style={styles.content}>
        {silentMode && (
          <Text style={[styles.pausedStatus, { color: theme.terracottaText }]}>
            Gepauzeerd door Stil oefenen
          </Text>
        )}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>GELUID</Text>
          <SheetOptionRow
            icon={
              autoPlayAudio ? (
                <Volume2 size={16} color={theme.primaryText} />
              ) : (
                <VolumeX size={16} color={theme.textSecondary} />
              )
            }
            title={autoPlayAudio ? "Geluid speelt automatisch af" : "Geluid alleen wanneer je tikt"}
            subtitle={
              silentMode
                ? "Stil-modus staat aan in de bovenbalk."
                : "Je kunt elke letter altijd aantikken om te luisteren."
            }
            selected={autoPlayAudio}
            accessibilityRole="switch"
            accessibilityHint={silentMode ? pausedHintNl : undefined}
            disabled={silentMode}
            onPress={onToggleAutoPlay}
          />
        </View>

        {hasSpeakingSupport && (
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>MEESPREKEN</Text>
            <Text style={[styles.sectionHint, { color: theme.textSecondary }]}>
              {SPEAKING_PRIVACY_HINT_NL}
            </Text>
            <View style={styles.optionGroup}>
              {speakingOptions.map((opt) => {
                const isSelected = speakingMode === opt.mode;
                const Icon = opt.mode === "silent" ? MicOff : Mic;
                return (
                  <SheetOptionRow
                    key={opt.mode}
                    icon={
                      <Icon
                        size={16}
                        color={isSelected ? theme.primaryText : theme.textSecondary}
                      />
                    }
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
            </View>
          </View>
        )}
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  content: {
    gap: 16,
  },
  section: {
    gap: 8,
  },
  sectionLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 0.9,
  },
  sectionHint: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  optionGroup: {
    gap: 8,
  },
  pausedStatus: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
});
