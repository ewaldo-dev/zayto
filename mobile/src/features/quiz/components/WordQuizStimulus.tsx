import React from "react";
import { StyleSheet } from "react-native";
import { Eye, Volume2 } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { DualScriptText } from "../../../components/typography/DualScriptText";
import { Pill, SurfaceCard } from "@suryoye-ui";
import { useAppStore } from "../../../store/useAppStore";
import { QuizScriptContext, resolveWordStimulusScript } from "../model/quizScriptDisplay";

export interface WordQuizStimulusWord {
  suraytSerto: string;
  suraytSertoUnvocalized?: string | null;
  suraytLat: string;
}

export interface WordQuizStimulusProps {
  mode: "surayt_to_nl" | "serto_only_to_nl";
  scriptContext: QuizScriptContext;
  word: WordQuizStimulusWord;
  useUnvocalizedSerto?: boolean;
  repetitions?: number;
  /** The learner cannot read this word in Serto yet. */
  latinOnly?: boolean;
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
  scriptContext,
  word,
  useUnvocalizedSerto = false,
  repetitions = 0,
  latinOnly = false,
  latinHintRevealed = false,
  onRevealLatinHint,
  onPlayAudio,
  examMode = false,
}) => {
  const theme = useSuryoyeTheme();
  const preference = useAppStore((s) => s.scriptMode);

  if (mode === "serto_only_to_nl") {
    const sertoText =
      useUnvocalizedSerto && word.suraytSertoUnvocalized
        ? word.suraytSertoUnvocalized
        : word.suraytSerto;

    return (
      <SurfaceCard
        tone="elevated"
        padding="lg"
        style={[styles.stimulusCard, examMode && styles.stimulusCardExam]}
      >
        <DualScriptText
          serto={sertoText}
          forceMode="serto_only"
          variant="hero"
          bold
          align="center"
        />
      </SurfaceCard>
    );
  }

  const resolution = resolveWordStimulusScript({
    task: mode,
    scriptContext,
    preference: latinOnly ? "latin_only" : preference,
    examMode,
    repetitions,
    latinHintRevealed,
  });
  const revealLatinHint =
    resolution.canRevealLatinHint && onRevealLatinHint ? onRevealLatinHint : null;
  const showAudioPill = !examMode && Boolean(onPlayAudio);

  return (
    <SurfaceCard tone="elevated" padding="lg" style={styles.stimulusCard}>
      <DualScriptText
        serto={word.suraytSerto}
        latin={resolution.displayMode === "serto_only" ? undefined : word.suraytLat}
        forceMode={resolution.displayMode}
        variant="2xl"
        bold
        align="center"
      />

      {revealLatinHint && (
        <Pill
          label="Uitspraak-hint"
          tone="neutral"
          size="md"
          hitSlop={8}
          onPress={revealLatinHint}
          accessibilityLabel="Uitspraak-hint"
          leadingIcon={<Eye size={14} color={theme.textSecondary} />}
          style={styles.inlineAudioPill}
        />
      )}

      {showAudioPill && onPlayAudio && (
        <Pill
          label="Opnieuw horen"
          tone="primary"
          size="md"
          hitSlop={8}
          onPress={onPlayAudio}
          accessibilityLabel="Opnieuw horen"
          leadingIcon={<Volume2 size={16} color={theme.primaryText} />}
          style={styles.inlineAudioPill}
        />
      )}
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  stimulusCard: {
    alignItems: "center",
    marginBottom: 16,
  },
  stimulusCardExam: {
    marginBottom: 20,
  },
  inlineAudioPill: {
    minHeight: 36,
    marginTop: 12,
  },
});
