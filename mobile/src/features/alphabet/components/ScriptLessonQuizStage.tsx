import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Volume2 } from "lucide-react-native";
import { Pill } from "../../../components/suryoye-ui/Pill";
import { suraytAudio } from "../../../engine/audio";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { ScriptOptionGrid } from "../../quiz/components/ScriptOptionGrid";
import { AlphabetQuizQuestion } from "../engine/alphabetQuiz";

interface ScriptLessonQuizStageProps {
  question: AlphabetQuizQuestion;
  isRetry?: boolean;
  selectedId: string | null;
  onSelectOption: (optionId: string) => void;
}

/**
 * Interactive retrieval stage for a script lesson question, supporting both
 * 2-option starter micro-loops and standard 4-option grids.
 */
export const ScriptLessonQuizStage: React.FC<ScriptLessonQuizStageProps> = ({
  question,
  isRetry = false,
  selectedId,
  onSelectOption,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View style={styles.quizStage}>
      {isRetry && (
        <Pill
          label="HERKANSING"
          tone="gold"
          size="xs"
          uppercase
          textStyle={styles.retryBadgeText}
        />
      )}

      <View style={styles.promptWrap}>
        <Text style={[styles.promptTitle, { color: theme.textPrimary }]}>
          {question.promptTitleNl}
        </Text>

        {question.promptSerto && (
          <Text style={[styles.promptSerto, { color: theme.primaryText }]}>
            {padSertoText(question.promptSerto)}
          </Text>
        )}

        {question.type === "audio_to_serto" && (question.audioUrl || question.audioAltUrl) && (
          <Pressable
            onPress={() =>
              suraytAudio.playPronunciation(
                question.id,
                question.audioUrl,
                1.0,
                question.audioAltUrl
              )
            }
            style={({ pressed }) => [
              styles.audioTrigger,
              { backgroundColor: theme.primarySoft, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Volume2 size={24} color={theme.primaryText} />
            <Text style={[styles.audioTriggerText, { color: theme.primaryText }]}>Speel af</Text>
          </Pressable>
        )}
      </View>

      <ScriptOptionGrid
        options={question.options}
        selectedId={selectedId}
        correctOptionId={question.correctOptionId}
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
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
    marginTop: 6,
  },
  audioTriggerText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
});
