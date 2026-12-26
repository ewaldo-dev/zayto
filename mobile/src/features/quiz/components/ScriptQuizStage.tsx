import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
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
          <Pressable
            onPress={handlePlayAudio}
            accessibilityRole="button"
            accessibilityLabel={examMode ? "Opnieuw afspelen" : "Speel af"}
            style={({ pressed }) => [
              styles.audioTrigger,
              { backgroundColor: theme.primarySoft, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Volume2 size={examMode ? 22 : 24} color={theme.primaryText} />
            <Text
              selectable={examMode ? false : undefined}
              style={[styles.audioTriggerText, { color: theme.primaryText }]}
            >
              {examMode ? "Opnieuw afspelen" : "Speel af"}
            </Text>
          </Pressable>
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
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 999,
    marginTop: 4,
  },
  audioTriggerText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
  },
});
