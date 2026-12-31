import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { EmptyStateView, SectionHeader } from "@suryoye-ui";
import {
  nextVocabMilestone,
  normalizeSegmentedBarPcts,
} from "../../../core/progress/goalGradientModel";
import { getMasteryLabelNl } from "../../../core/progress/masteryLabels";
import type { VocabularyBreakdown } from "../../../core/db/repositories";
import { countLearnedWords } from "../../../engine/srsMastery";
import { useSuryoyeTheme } from "../../../theme/colors";
import { RADII, TABULAR_NUMS } from "../../../theme/tokens";
import { SURAYT_FONTS } from "../../../theme/typography";
import { MasteryLegend } from "./MasteryLegend";

interface PassportVocabOverviewProps {
  breakdown: VocabularyBreakdown;
  dictionaryWordCount: number;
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

  const { learningCount, reviewCount, almostMasteredCount, masteredCount } = breakdown;
  const { vocabGrowing, vocabAlmost, vocabMastered } = theme;
  // The first two steps are one part of the bar: a fourth olive would not stand out.
  const parts = [
    { key: "growing", count: learningCount + reviewCount, color: vocabGrowing },
    { key: "almost_mastered", count: almostMasteredCount, color: vocabAlmost },
    { key: "mastered", count: masteredCount, color: vocabMastered },
    { key: "open", count: openWords, color: theme.surface },
  ];
  const legend = [
    { key: "learning" as const, count: learningCount, fill: vocabGrowing },
    { key: "review" as const, count: reviewCount, fill: vocabGrowing },
    { key: "almost_mastered" as const, count: almostMasteredCount, fill: vocabAlmost },
    { key: "mastered" as const, count: masteredCount, fill: vocabMastered },
  ].map((item) => ({ ...item, label: getMasteryLabelNl(item.key) }));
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
          ({ key, color }, index) =>
            partPcts[index] > 0 && (
              <View
                key={key}
                testID={`vocab-part-${key}`}
                style={[styles.part, { flexGrow: partPcts[index], backgroundColor: color }]}
              />
            )
        )}
      </View>

      <MasteryLegend items={legend} />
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
});
