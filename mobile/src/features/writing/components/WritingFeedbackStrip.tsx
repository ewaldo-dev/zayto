import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { NoticeBox, NoticeBoxTone, Pill, PillTone } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { WritingEvaluationResult } from "../model/writingTypes";

interface WritingFeedbackStripProps {
  evaluation: WritingEvaluationResult | null;
  hintTextNl: string;
  earnedXp?: number;
}

/**
 * Displays a calm, borderless helper hint while idle or drawing, and upgrades
 * into a shared NoticeBox score banner once the learner checks their stroke.
 */
export const WritingFeedbackStrip: React.FC<WritingFeedbackStripProps> = ({
  evaluation,
  hintTextNl,
  earnedXp = 0,
}) => {
  const theme = useSuryoyeTheme();

  if (!evaluation) {
    return (
      <View style={styles.idleWrap}>
        <Text style={[styles.hintText, { color: theme.textMuted }]}>{hintTextNl}</Text>
      </View>
    );
  }

  const scoreTone: PillTone =
    evaluation.tier === "pass"
      ? "solidSuccess"
      : evaluation.tier === "close"
        ? "solidTerracotta"
        : "solidError";
  const noticeTone: NoticeBoxTone =
    evaluation.tier === "pass" ? "success" : evaluation.tier === "close" ? "warning" : "error";

  const accessibilityLabel =
    evaluation.tier === "pass" && earnedXp > 0
      ? `${evaluation.totalScore}%, ${evaluation.feedbackNl}, +${earnedXp} XP`
      : `${evaluation.totalScore}%, ${evaluation.feedbackNl}`;

  return (
    <NoticeBox
      tone={noticeTone}
      live
      icon={<Pill label={`${evaluation.totalScore}%`} tone={scoreTone} size="sm" />}
    >
      <Text
        accessibilityLabel={accessibilityLabel}
        style={[styles.feedbackText, { color: theme.textPrimary }]}
      >
        {evaluation.feedbackNl}
      </Text>
    </NoticeBox>
  );
};

const styles = StyleSheet.create({
  idleWrap: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  hintText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
  },
  feedbackText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 18,
    flexShrink: 1,
  },
});
