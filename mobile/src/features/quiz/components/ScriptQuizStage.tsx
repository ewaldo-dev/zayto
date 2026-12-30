import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Volume2 } from "lucide-react-native";
import { Pill } from "@suryoye-ui";
import { BoundAudioPlaybackControls } from "../../../components/audio/AudioPlaybackControls";
import { suraytAudio } from "../../../engine/audio";
import type { AudioPlaybackRate } from "../../../engine/useAudioPlaybackState";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { ScriptOptionGrid, ScriptOptionItem } from "./ScriptOptionGrid";

export interface ScriptQuizQuestionModel {
  id: string;
  type: string;
  promptTitleNl: string;
  promptSerto?: string;
  audioUrl?: string | null;
  audioAltUrl?: string | null;
  options: readonly ScriptOptionItem[];
  correctOptionId?: string;
}

export interface ScriptQuizStageProps {
  question: ScriptQuizQuestionModel;
  selectedId: string | null;
  onSelectOption: (optionId: string) => void;
  isRetry?: boolean;
  examMode?: boolean;
  onPlayAudio?: (playbackRate?: AudioPlaybackRate) => void;
}

/**
 * Shared multiple-choice retrieval stage for Part 1 script lessons and script exams.
 * Audio replay delegates directly to `onPlayAudio` / `suraytAudio.playPronunciation`
 * (single-owner haptic via audio manager). In `examMode`, suppresses retry badges,
 * disables text selection, offers the normal speed only, and never leaks `correctOptionId` to `ScriptOptionGrid`.
 */
export const ScriptQuizStage: React.FC<ScriptQuizStageProps> = ({
  question,
  selectedId,
  onSelectOption,
  isRetry = false,
  examMode = false,
  onPlayAudio,
}) => {
  const theme = useSuryoyeTheme();
  const hasAudio =
    question.type === "audio_to_serto" && Boolean(question.audioUrl || question.audioAltUrl);

  const handlePlayAudio = (playbackRate: AudioPlaybackRate) => {
    if (onPlayAudio) {
      onPlayAudio(playbackRate);
      return;
    }
    suraytAudio.playPronunciation(
      question.id,
      question.audioUrl,
      playbackRate,
      question.audioAltUrl
    );
  };

  return (
    <View style={styles.quizStage}>
      {!examMode && isRetry && <Pill label="HERKANSING" tone="gold" size="xs" uppercase />}

      <View style={styles.promptWrap}>
        <Text
          selectable={examMode ? false : undefined}
          style={[styles.promptTitle, { color: theme.textPrimary }]}
        >
          {question.promptTitleNl}
        </Text>

        {Boolean(question.promptSerto) && (
          <Text
            selectable={examMode ? false : undefined}
            style={[styles.promptSerto, { color: theme.primaryText }]}
          >
            {padSertoText(question.promptSerto as string)}
          </Text>
        )}

        {hasAudio && !examMode && (
          <BoundAudioPlaybackControls
            itemId={question.id}
            size="hero"
            onPlay={() => handlePlayAudio(1)}
            onPlaySlow={() => handlePlayAudio(0.75)}
          />
        )}

        {hasAudio && examMode && (
          <Pill
            label="Opnieuw afspelen"
            tone="primary"
            size="md"
            haptic={false}
            hitSlop={8}
            selectable={false}
            leadingIcon={<Volume2 size={20} color={theme.primaryText} />}
            accessibilityLabel="Opnieuw afspelen"
            onPress={() => handlePlayAudio(1)}
            style={styles.audioTrigger}
          />
        )}
      </View>

      <ScriptOptionGrid
        options={question.options}
        selectedId={examMode ? null : selectedId}
        correctOptionId={examMode ? undefined : question.correctOptionId}
        examMode={examMode}
        onSelect={onSelectOption}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  quizStage: {
    width: "100%",
    alignItems: "center",
    gap: 18,
  },
  promptWrap: {
    alignItems: "center",
    gap: 8,
  },
  promptTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 18,
    textAlign: "center",
  },
  promptSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 60,
    lineHeight: 88,
    paddingHorizontal: 14,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  audioTrigger: {
    alignSelf: "center",
    minHeight: 44,
    paddingHorizontal: 22,
    paddingVertical: 10,
    marginTop: 4,
    gap: 8,
  },
});
