import React from "react";
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { DualScriptText } from "../../../components/typography/DualScriptText";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import type { AnswerDetail } from "../model/quizFeedbackSolution";

/** Keeps a long sentence from pushing the question off a small screen with large text. */
const MAX_DETAIL_SCREEN_SHARE = 0.35;

interface AnswerVerdictProps {
  isCorrect: boolean;
  /** Short verdict; an explanation belongs in `detail`. */
  verdictNl?: string;
  detail?: AnswerDetail | null;
}

/**
 * Shared answer feedback for lessons, review, and script practice: a short centered verdict,
 * and below it at most one thing the screen does not show yet. No icon: the marked answer
 * already has one, and the words carry the result without relying on color.
 */
export const AnswerVerdict: React.FC<AnswerVerdictProps> = ({
  isCorrect,
  verdictNl = isCorrect ? "Goed!" : "Niet goed",
  detail,
}) => {
  const theme = useSuryoyeTheme();
  const { height } = useWindowDimensions();
  const color = isCorrect ? theme.oliveText : theme.errorText;
  const separator = /[.!?]$/.test(verdictNl) ? " " : ". ";

  return (
    <View
      testID="answer-verdict"
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={detail ? `${verdictNl}${separator}${detail.latin}` : verdictNl}
      style={styles.wrap}
    >
      <Text style={[styles.verdict, { color }]}>{verdictNl}</Text>
      {detail ? (
        <ScrollView
          testID="answer-verdict-detail"
          nestedScrollEnabled
          showsVerticalScrollIndicator={true}
          persistentScrollbar={true}
          style={[styles.detail, { maxHeight: Math.round(height * MAX_DETAIL_SCREEN_SHARE) }]}
          contentContainerStyle={styles.detailContent}
        >
          <DualScriptText
            serto={detail.serto}
            latin={detail.latin}
            forceMode={detail.mode}
            align="center"
          />
        </ScrollView>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    gap: 4,
  },
  verdict: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 16,
    textAlign: "center",
  },
  detail: {
    alignSelf: "stretch",
    flexGrow: 0,
  },
  detailContent: {
    alignItems: "center",
  },
});
