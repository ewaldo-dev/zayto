import React from "react";
import { StyleSheet, Text, View } from "react-native";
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

  const scoreTone =
    evaluation.tier === "pass"
      ? theme.success
      : evaluation.tier === "close"
        ? theme.terracotta
        : theme.error;

  return (
    <View
      style={[
        styles.evaluatedCard,
        {
          backgroundColor: theme.surfaceElevated,
          borderColor: scoreTone,
        },
      ]}
    >
      <View style={[styles.scoreBadge, { backgroundColor: scoreTone }]}>
        <Text style={styles.scoreBadgeText}>{evaluation.totalScore}%</Text>
      </View>
      <Text style={[styles.feedbackText, { color: theme.textPrimary }]}>
        {evaluation.feedbackNl}
      </Text>
      {evaluation.tier === "pass" && earnedXp > 0 && (
        <View style={[styles.xpBadge, { backgroundColor: theme.goldSoft }]}>
          <Text style={[styles.xpBadgeText, { color: theme.goldText }]}>+{earnedXp} XP</Text>
        </View>
      )}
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
  scoreBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  scoreBadgeText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    color: "#FFFFFF",
  },
  feedbackText: {
    flex: 1,
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  xpBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  xpBadgeText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
});
