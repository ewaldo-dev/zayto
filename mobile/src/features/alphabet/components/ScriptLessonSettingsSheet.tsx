import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, Mic, MicOff, Volume2, VolumeX, X } from "lucide-react-native";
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
  const insets = useSafeAreaInsets();

  if (!visible) return null;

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
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[
            styles.sheet,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              paddingBottom: Math.max(insets.bottom + 18, 28),
            },
          ]}
        >
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: theme.textPrimary }]}>Lesinstellingen</Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Sluiten"
            >
              <X size={20} color={theme.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>GELUID</Text>
            <Pressable
              onPress={() => {
                Haptics.selectionAsync();
                onToggleAutoPlay();
              }}
              accessibilityRole="switch"
              accessibilityState={{ checked: autoPlayAudio }}
              style={[
                styles.optionRow,
                {
                  backgroundColor: autoPlayAudio ? theme.primarySoft : theme.surface,
                  borderColor: autoPlayAudio ? theme.primary : theme.border,
                },
              ]}
            >
              {autoPlayAudio ? (
                <Volume2 size={16} color={theme.primaryText} />
              ) : (
                <VolumeX size={16} color={theme.textSecondary} />
              )}
              <View style={styles.optionTextWrap}>
                <Text style={[styles.optionTitle, { color: theme.textPrimary }]}>
                  {autoPlayAudio ? "Geluid speelt automatisch af" : "Geluid alleen wanneer je tikt"}
                </Text>
                <Text style={[styles.optionSub, { color: theme.textSecondary }]}>
                  {silentMode
                    ? "Stil-modus staat aan in de bovenbalk."
                    : "Je kunt elke letter altijd aantikken om te luisteren."}
                </Text>
              </View>
              {autoPlayAudio && <Check size={16} color={theme.primaryText} />}
            </Pressable>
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
                    <Pressable
                      key={opt.mode}
                      onPress={() => {
                        Haptics.selectionAsync();
                        onSelectSpeakingMode(opt.mode);
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected }}
                      style={[
                        styles.optionRow,
                        {
                          backgroundColor: isSelected ? theme.primarySoft : theme.surface,
                          borderColor: isSelected ? theme.primary : theme.border,
                        },
                      ]}
                    >
                      <Icon
                        size={16}
                        color={isSelected ? theme.primaryText : theme.textSecondary}
                      />
                      <View style={styles.optionTextWrap}>
                        <Text style={[styles.optionTitle, { color: theme.textPrimary }]}>
                          {opt.titleNl}
                        </Text>
                        <Text style={[styles.optionSub, { color: theme.textSecondary }]}>
                          {opt.subtitleNl}
                        </Text>
                      </View>
                      {isSelected && <Check size={16} color={theme.primaryText} />}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0, 0, 0, 0.45)",
  },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    gap: 16,
    width: "100%",
    maxWidth: 540,
    alignSelf: "center",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 17,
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
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  optionTextWrap: {
    flex: 1,
  },
  optionTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  optionSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
});
