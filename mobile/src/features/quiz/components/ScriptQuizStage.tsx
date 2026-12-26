import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Volume2 } from "lucide-react-native";
import { Pill } from "../../../components/suryoye-ui/Pill";
import { suraytAudio } from "../../../engine/audio";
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
  onPlayAudio?: () => void;
}

/**
 * Shared multiple-choice retrieval stage for Part 1 script lessons and script exams.
 * Audio replay delegates directly to `onPlayAudio` / `suraytAudio.playPronunciation`
 * (single-owner haptic via audio manager). In `examMode`, suppresses retry badges,
 * disables text selection, and never leaks `correctOptionId` to `ScriptOptionGrid`.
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

  const handlePlayAudio = () => {
    if (onPlayAudio) {
      onPlayAudio();
      return;
    }
    suraytAudio.playPronunciation(question.id, question.audioUrl, 1.0, question.audioAltUrl);
  };

  return (
    <View style={styles.quizStage}>
      {!examMode && isRetry && (
        <Pill
          label="HERKANSING"
          tone="gold"
          size="xs"
          uppercase
          textStyle={styles.retryBadgeText}
        />
      )}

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

        {hasAudio && (
          <Pill
            label={examMode ? "Opnieuw afspelen" : "Speel af"}
            tone="primary"
            size="md"
            haptic={false}
            hitSlop={8}
            selectable={examMode ? false : undefined}
            leadingIcon={<Volume2 size={examMode ? 20 : 22} color={theme.primaryText} />}
            accessibilityLabel={examMode ? "Opnieuw afspelen" : "Speel af"}
            onPress={handlePlayAudio}
            style={styles.audioTrigger}
            textStyle={styles.audioTriggerText}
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
  retryBadgeText: {
    fontSize: 10,
    letterSpacing: 0.8,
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
  audioTriggerText: {
    fontSize: 14,
  },
});
