import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { CircularProgressRing, EmptyStateView, SectionHeader } from "@suryoye-ui";
import { normalizeSegmentedBarPcts } from "../../../core/progress/goalGradientModel";
import { VocabularyBreakdown } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { RADII, TABULAR_NUMS } from "../../../theme/tokens";
import { SURAYT_FONTS } from "../../../theme/typography";
import { countLearnedWords } from "../../../engine/srsMastery";

export const PassportSealSvg: React.FC<{ size?: number }> = ({ size = 32 }) => {
  const theme = useSuryoyeTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 36 36">
      <Circle
        cx={18}
        cy={18}
        r={16}
        fill={theme.oliveSoft}
        stroke={theme.olive}
        strokeWidth={1.6}
      />
      <Circle
        cx={18}
        cy={18}
        r={12.5}
        fill="none"
        stroke={theme.olive}
        strokeWidth={1}
        strokeDasharray="2.5 2.5"
        opacity={0.75}
      />
      <Path
        d="M12.5 18.5 L16.2 22.2 L23.8 14.2"
        stroke={theme.olive}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
};

export const ActiveProgressRingSvg: React.FC<{ ratio: number }> = ({ ratio }) => {
  const theme = useSuryoyeTheme();
  const safePct = Number.isFinite(ratio) ? Math.max(0, Math.min(100, ratio * 100)) : 0;
  return (
    <CircularProgressRing
      progressPct={safePct}
      size={32}
      strokeWidth={2.8}
      trackColor={theme.primarySoft}
      fillColor={theme.primaryIndicator}
    >
      <View style={[styles.activeRingDot, { backgroundColor: theme.primaryIndicator }]} />
    </CircularProgressRing>
  );
};

interface PassportVocabOverviewProps {
  breakdown: VocabularyBreakdown;
  dictionaryWordCount: number;
}

export const PassportVocabOverview: React.FC<PassportVocabOverviewProps> = ({
  breakdown,
  dictionaryWordCount,
}) => {
  const theme = useSuryoyeTheme();
  const learnedWords = countLearnedWords(breakdown);
  const inProgressWords = learnedWords - breakdown.masteredCount;
  const totalWords = Math.max(dictionaryWordCount, breakdown.total);
  const hasWords = totalWords > 0;
  const newWordsCount = hasWords ? Math.max(0, totalWords - learnedWords) : 0;
  const masteredPct = hasWords ? (breakdown.masteredCount / totalWords) * 100 : 0;
  const inProgressPct = hasWords ? (inProgressWords / totalWords) * 100 : 0;
  const [visibleMasteredPct, visibleInProgressPct] = normalizeSegmentedBarPcts([
    masteredPct,
    inProgressPct,
  ]);

  return (
    <View style={[styles.sectionBlock, styles.vocabDivider, { borderTopColor: theme.border }]}>
      <SectionHeader
        variant="title"
        title="Woordenschat"
        right={
          hasWords ? (
            <Text style={[styles.vocabMeta, { color: theme.textSecondary }]}>
              {learnedWords} / {totalWords.toLocaleString("nl-NL")}
            </Text>
          ) : undefined
        }
      />

      {hasWords ? (
        <>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`Woordenschat: ${learnedWords} van ${totalWords} woorden`}
            accessibilityValue={{
              min: 0,
              max: 100,
              now: Math.round((learnedWords / totalWords) * 100),
            }}
            style={[styles.vocabTrack, { backgroundColor: theme.surface }]}
          >
            {visibleMasteredPct > 0 && (
              <View
                style={[
                  styles.vocabSegment,
                  { width: `${visibleMasteredPct}%`, backgroundColor: theme.oliveIndicator },
                ]}
              />
            )}
            {visibleInProgressPct > 0 && (
              <View
                style={[
                  styles.vocabSegment,
                  { width: `${visibleInProgressPct}%`, backgroundColor: theme.saffronIndicator },
                ]}
              />
            )}
          </View>

          <View style={styles.vocabLegend}>
            <View style={styles.vocabLegendItem}>
              <View style={[styles.vocabDot, { backgroundColor: theme.oliveIndicator }]} />
              <Text style={[styles.vocabCount, { color: theme.textPrimary }]}>
                {breakdown.masteredCount.toLocaleString("nl-NL")}
              </Text>
              <Text style={[styles.vocabCaption, { color: theme.textSecondary }]}>Beheerst</Text>
            </View>

            <View style={styles.vocabLegendItem}>
              <View style={[styles.vocabDot, { backgroundColor: theme.saffronIndicator }]} />
              <Text style={[styles.vocabCount, { color: theme.textPrimary }]}>
                {inProgressWords.toLocaleString("nl-NL")}
              </Text>
              <Text style={[styles.vocabCaption, { color: theme.textSecondary }]}>
                Aan het leren
              </Text>
            </View>

            <View style={styles.vocabLegendItem}>
              <View style={[styles.vocabDot, { backgroundColor: theme.border }]} />
              <Text style={[styles.vocabCount, { color: theme.textPrimary }]}>
                {newWordsCount.toLocaleString("nl-NL")}
              </Text>
              <Text style={[styles.vocabCaption, { color: theme.textSecondary }]}>Nieuw</Text>
            </View>
          </View>
        </>
      ) : (
        <EmptyStateView
          variant="inline"
          message="Nog geen woorden beschikbaar. Zodra de woordenlijst is geladen, zie je hier je voortgang."
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  activeRingDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  sectionBlock: {
    gap: 10,
  },
  vocabDivider: {
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  vocabMeta: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    fontVariant: [...TABULAR_NUMS],
  },
  vocabTrack: {
    height: 10,
    borderRadius: RADII.pill,
    overflow: "hidden",
    flexDirection: "row",
  },
  vocabSegment: {
    height: "100%",
  },
  vocabLegend: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    columnGap: 8,
    rowGap: 6,
  },
  vocabLegendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  vocabDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  vocabCount: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    fontVariant: [...TABULAR_NUMS],
  },
  vocabCaption: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
  },
});
