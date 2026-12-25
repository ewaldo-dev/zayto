import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Mic, MicOff, Volume2, VolumeX } from "lucide-react-native";
import { BottomSheet } from "../../../components/suryoye-ui/BottomSheet";
import { SheetHeader } from "../../../components/suryoye-ui/SheetHeader";
import { SheetOptionRow } from "../../../components/suryoye-ui/SheetRows";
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

  const speakingOptions: readonly {
    mode: ScriptSpeakingMode;
    titleNl: string;
    subtitleNl: string;
  }[] = [
    {
      mode: "all",
      titleNl: "Alle tekens",
      subtitleNl: `Aanbevolen (${totalTargetCount} tekens)`,
    },
    {
      mode: "focus",
      titleNl: "Focus",
      subtitleNl: "3 kernklanken",
    },
    {
      mode: "silent",
      titleNl: "Stil oefenen",
      subtitleNl: "Zonder microfoon",
    },
  ];

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      maxWidth={540}
      contentPaddingHorizontal={20}
      minBottomPadding={28}
    >
      <SheetHeader title="Lesinstellingen" closeVariant="plain" onClose={onClose} />

      <View style={styles.content}>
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
            onPress={onToggleAutoPlay}
          />
        </View>

        {hasSpeakingSupport && (
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>MEESPREKEN</Text>
            <Text style={[styles.sectionHint, { color: theme.textSecondary }]}>
              Hardop nazeggen helpt je sneller onthouden. 100% prive op je telefoon.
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
});
