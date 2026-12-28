import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Pill, PillTone, resolvePillColors } from "../../../components/suryoye-ui/Pill";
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
 * into an elevated, status-accented score banner once the learner checks their stroke.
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
  const scoreColors = resolvePillColors(scoreTone, theme);

  const accessibilityLabel =
    evaluation.tier === "pass" && earnedXp > 0
      ? `${evaluation.totalScore}%, ${evaluation.feedbackNl}, +${earnedXp} XP`
      : `${evaluation.totalScore}%, ${evaluation.feedbackNl}`;

  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.evaluatedCard,
        {
          backgroundColor: theme.surfaceElevated,
          borderColor: scoreColors.bg,
        },
      ]}
    >
      <Pill label={`${evaluation.totalScore}%`} tone={scoreTone} size="sm" />
      <Text style={[styles.feedbackText, { color: theme.textPrimary }]}>
        {evaluation.feedbackNl}
      </Text>
    </View>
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
  evaluatedCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 14,
    borderWidth: 1.25,
    paddingHorizontal: 14,
    paddingVertical: 11,
    minHeight: 48,
  },
  feedbackText: {
    flex: 1,
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
});
