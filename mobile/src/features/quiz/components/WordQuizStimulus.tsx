import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Eye, Volume2 } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { DualScriptText } from "../../../components/typography/DualScriptText";

export interface WordQuizStimulusWord {
  suraytSerto: string;
  suraytSertoUnvocalized?: string | null;
  suraytLat: string;
}

export interface WordQuizStimulusProps {
  mode: "surayt_to_nl" | "serto_only_to_nl";
  word: WordQuizStimulusWord;
  useUnvocalizedSerto?: boolean;
  repetitions?: number;
  latinHintRevealed?: boolean;
  onRevealLatinHint?: () => void;
  onPlayAudio?: () => void;
  examMode?: boolean;
}

/**
 * Shared stimulus card for word-level reading quizzes (`surayt_to_nl` and `serto_only_to_nl`)
 * across lesson, review, and exam screens.
 *
 * Audio replays delegate haptic feedback to `suraytAudio.playPronunciation` to avoid
 * duplicate selection haptics.
 */
export const WordQuizStimulus: React.FC<WordQuizStimulusProps> = ({
  mode,
  word,
  useUnvocalizedSerto = false,
  repetitions = 0,
  latinHintRevealed = false,
  onRevealLatinHint,
  onPlayAudio,
  examMode = false,
}) => {
  const theme = useSuryoyeTheme();

  if (mode === "serto_only_to_nl") {
    const sertoText =
      useUnvocalizedSerto && word.suraytSertoUnvocalized
        ? word.suraytSertoUnvocalized
        : word.suraytSerto;

    return (
      <View
        style={[
          styles.stimulusCard,
          examMode && styles.stimulusCardExam,
          {
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.border,
          },
        ]}
      >
        <DualScriptText
          serto={sertoText}
          forceMode="serto_only"
          variant="hero"
          bold
          align="center"
        />
      </View>
    );
  }

  const showDual = repetitions <= 1 || latinHintRevealed;
  const showHintPill = !examMode && repetitions === 2 && !latinHintRevealed && onRevealLatinHint;
  const showAudioPill = !examMode && Boolean(onPlayAudio);

  return (
    <View
      style={[
        styles.stimulusCard,
        {
          backgroundColor: theme.surfaceElevated,
          borderColor: theme.border,
        },
      ]}
    >
      <DualScriptText
        serto={word.suraytSerto}
        latin={showDual ? word.suraytLat : undefined}
        forceMode={showDual ? "dual" : "serto_only"}
        variant="2xl"
        bold
        align="center"
      />

      {showHintPill && (
        <Pressable
          onPress={onRevealLatinHint}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Uitspraak-hint"
          style={({ pressed }) => [
            styles.inlineAudioPill,
            { backgroundColor: theme.surface, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Eye size={14} color={theme.textSecondary} />
          <Text style={[styles.hintText, { color: theme.textSecondary }]}>Uitspraak-hint</Text>
        </Pressable>
      )}

      {showAudioPill && (
        <Pressable
          onPress={onPlayAudio}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Opnieuw horen"
          style={({ pressed }) => [
            styles.inlineAudioPill,
            { backgroundColor: theme.primarySoft, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Volume2 size={16} color={theme.primaryText} />
          <Text style={[styles.inlineAudioText, { color: theme.primaryText }]}>Opnieuw horen</Text>
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  stimulusCard: {
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 22,
    paddingHorizontal: 18,
    alignItems: "center",
    marginBottom: 16,
  },
  stimulusCardExam: {
    paddingVertical: 28,
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  inlineAudioPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    marginTop: 12,
  },
  inlineAudioText: {
    fontFamily: "NotoSans-Bold",
    fontSize: 13,
  },
  hintText: {
    fontFamily: "NotoSans-Bold",
    fontSize: 13,
  },
});
