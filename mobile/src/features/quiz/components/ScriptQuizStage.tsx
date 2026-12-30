import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Volume2 } from "lucide-react-native";
import { Pill } from "@suryoye-ui";
import type { AudioPlaybackRate } from "../../../engine/useAudioPlaybackState";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { AudioPromptCard } from "./AudioPromptCard";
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
  onPlayAudio: (playbackRate: AudioPlaybackRate) => void;
}

/**
 * Shared multiple-choice retrieval stage for Part 1 script lessons and script exams.
 * The caller owns audio replay through `onPlayAudio` (single-owner haptic via audio manager).
 * In `examMode`, suppresses retry badges, disables text selection, offers the normal speed
 * only, and never leaks `correctOptionId` to `ScriptOptionGrid`.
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
            onPress={() => onPlayAudio(1)}
            style={styles.audioTrigger}
          />
        )}
      </View>

      <View style={styles.answerBlock}>
        {hasAudio && !examMode && (
          <AudioPromptCard
            itemId={question.id}
            onPlayNormal={() => onPlayAudio(1)}
            onPlaySlow={() => onPlayAudio(0.75)}
          />
        )}
        <ScriptOptionGrid
          options={question.options}
          selectedId={examMode ? null : selectedId}
          correctOptionId={examMode ? undefined : question.correctOptionId}
          examMode={examMode}
          onSelect={onSelectOption}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  quizStage: {
    width: "100%",
    alignItems: "center",
    gap: 18,
  },
  answerBlock: {
    width: "100%",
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
