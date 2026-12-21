import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Volume2 } from "lucide-react-native";
import { suraytAudio } from "../../../engine/audio";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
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
  const showResult = selectedId !== null;

  return (
    <View style={styles.quizStage}>
      {isRetry && (
        <View style={[styles.retryBadge, { backgroundColor: theme.goldSoft }]}>
          <Text style={[styles.retryBadgeText, { color: theme.textPrimary }]}>HERKANSING</Text>
        </View>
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

      <View style={styles.optionsGrid}>
        {question.options.map((opt) => {
          const isSelected = selectedId === opt.id;
          const isCorrect = opt.id === question.correctOptionId;

          let borderColor = theme.border;
          let bg = theme.surfaceElevated;
          if (showResult && isCorrect) {
            borderColor = theme.olive;
            bg = theme.oliveSoft;
          } else if (showResult && isSelected && !isCorrect) {
            borderColor = theme.error;
            bg = theme.primarySoft;
          }

          return (
            <Pressable
              key={opt.id}
              onPress={() => onSelectOption(opt.id)}
              disabled={showResult}
              style={({ pressed }) => [
                styles.optionCard,
                {
                  backgroundColor: bg,
                  borderColor,
                  opacity: pressed && !showResult ? 0.82 : 1,
                },
              ]}
            >
              <Text
                style={[
                  opt.isSerto ? styles.optionSerto : styles.optionLatin,
                  { color: theme.textPrimary },
                ]}
              >
                {opt.isSerto ? padSertoText(opt.label) : opt.label}
              </Text>
              {opt.sublabel && (
                <Text style={[styles.optionSub, { color: theme.textSecondary }]}>
                  {opt.sublabel}
                </Text>
              )}
            </Pressable>
          );
        })}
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
  retryBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  retryBadgeText: {
    fontFamily: SURAYT_FONTS.latinBold,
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
  optionsGrid: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
  },
  optionCard: {
    width: "48.5%",
    borderRadius: 16,
    borderWidth: 1.5,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 82,
  },
  optionSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 38,
    lineHeight: 56,
    paddingHorizontal: 8,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  optionLatin: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 16, textAlign: "center" },
  optionSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    marginTop: 2,
    textAlign: "center",
  },
});
