import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { EmptyStateView, SectionHeader } from "@suryoye-ui";
import { MasteryInfoRow } from "../../../components/shell/MasteryInfoSheet";
import {
  nextVocabMilestone,
  normalizeSegmentedBarPcts,
} from "../../../core/progress/goalGradientModel";
import { getMasteryLabelNl } from "../../../core/progress/masteryLabels";
import type { VocabularyBreakdown } from "../../../core/db/repositories";
import { countLearnedWords } from "../../../engine/srsMastery";
import { SuryoyeTheme, useSuryoyeTheme, withAlpha } from "../../../theme/colors";
import { RADII, TABULAR_NUMS } from "../../../theme/tokens";
import { SURAYT_FONTS } from "../../../theme/typography";

interface PassportVocabOverviewProps {
  breakdown: VocabularyBreakdown;
  dictionaryWordCount: number;
}

// Olive that deepens per step; the lightest one still reaches 3:1 on the card.
const LIGHT_STEP_ALPHAS = [0.73, 0.82, 0.91, 1];
const DARK_STEP_ALPHAS = [0.58, 0.72, 0.86, 1];

function buildLearnedSteps(breakdown: VocabularyBreakdown, theme: SuryoyeTheme) {
  const alphas = theme.isDark ? DARK_STEP_ALPHAS : LIGHT_STEP_ALPHAS;
  return [
    { status: "learning" as const, count: breakdown.learningCount },
    { status: "review" as const, count: breakdown.reviewCount },
    { status: "almost_mastered" as const, count: breakdown.almostMasteredCount },
    { status: "mastered" as const, count: breakdown.masteredCount },
  ].map((step, index) => ({ ...step, color: withAlpha(theme.oliveText, alphas[index]) }));
}

export const PassportVocabOverview: React.FC<PassportVocabOverviewProps> = ({
  breakdown,
  dictionaryWordCount,
}) => {
  const theme = useSuryoyeTheme();
  const totalWords = Math.max(dictionaryWordCount, breakdown.total);

  if (totalWords <= 0) {
    return (
      <View style={[styles.section, { borderTopColor: theme.border }]}>
        <SectionHeader variant="title" title="Woordenschat" />
        <EmptyStateView
          variant="inline"
          message="Nog geen woorden beschikbaar. Zodra de woordenlijst is geladen, zie je hier je voortgang."
        />
      </View>
    );
  }

  const learnedWords = countLearnedWords(breakdown);
  const milestone = nextVocabMilestone(learnedWords, totalWords);
  const barTotal = milestone ?? learnedWords;
  const openWords = barTotal - learnedWords;
  const milestoneNl =
    milestone === null
      ? "Alle woorden geleerd"
      : learnedWords === 0
        ? `Eerste mijlpaal: ${milestone.toLocaleString("nl-NL")} woorden`
        : `Nog ${openWords} tot ${milestone.toLocaleString("nl-NL")}`;

  const steps = buildLearnedSteps(breakdown, theme);
  const parts = [...steps, { status: "open", count: openWords, color: theme.surface }];
  const partPcts = normalizeSegmentedBarPcts(parts.map(({ count }) => (count / barTotal) * 100));

  return (
    <View style={[styles.section, { borderTopColor: theme.border }]}>
      <SectionHeader
        variant="title"
        title="Woordenschat"
        right={
          <Text style={[styles.milestone, { color: theme.textSecondary }]}>{milestoneNl}</Text>
        }
      />

      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`Woordenschat: ${learnedWords.toLocaleString("nl-NL")} ${
          learnedWords === 1 ? "woord" : "woorden"
        } geleerd. ${milestoneNl}`}
        accessibilityValue={{ min: 0, max: barTotal, now: learnedWords }}
        style={styles.bar}
      >
        {parts.map(
          ({ status, color }, index) =>
            partPcts[index] > 0 && (
              <View
                key={status}
                testID={`vocab-part-${status}`}
                style={[styles.part, { flexGrow: partPcts[index], backgroundColor: color }]}
              />
            )
        )}
      </View>

      <View style={styles.legend}>
        {steps.map(({ status, count, color }) => (
          <View key={status} testID={`vocab-legend-${status}`} style={styles.legendItem}>
            <View
              testID={`vocab-dot-${status}`}
              style={[styles.legendDot, { backgroundColor: color }]}
            />
            <Text style={[styles.legendCount, { color: theme.textPrimary }]}>
              {count.toLocaleString("nl-NL")}
            </Text>
            <Text style={[styles.legendLabel, { color: theme.textSecondary }]}>
              {getMasteryLabelNl(status)}
            </Text>
          </View>
        ))}
      </View>

      <MasteryInfoRow />
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    gap: 10,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  milestone: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    fontVariant: [...TABULAR_NUMS],
  },
  bar: {
    height: 10,
    borderRadius: RADII.pill,
    overflow: "hidden",
    flexDirection: "row",
    gap: 2,
  },
  part: {
    flexBasis: 0,
    height: "100%",
  },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 12,
    rowGap: 8,
  },
  legendItem: {
    flexGrow: 1,
    minWidth: "40%",
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendCount: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    fontVariant: [...TABULAR_NUMS],
  },
  legendLabel: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    flexShrink: 1,
  },
});
