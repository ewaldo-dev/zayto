import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { VocabularyBreakdown } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { RADII, TABULAR_NUMS } from "../../../theme/tokens";
import { SURAYT_FONTS } from "../../../theme/typography";

const ACTIVE_RING_R = 13;
const ACTIVE_RING_CIRCUMFERENCE = 2 * Math.PI * ACTIVE_RING_R;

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
  const clamped = Math.max(0.08, Math.min(1, ratio));
  const dashOffset = ACTIVE_RING_CIRCUMFERENCE * (1 - clamped);
  return (
    <Svg width={32} height={32} viewBox="0 0 32 32">
      <Circle
        cx={16}
        cy={16}
        r={ACTIVE_RING_R}
        stroke={theme.primarySoft}
        strokeWidth={2.8}
        fill="none"
      />
      <Circle
        cx={16}
        cy={16}
        r={ACTIVE_RING_R}
        stroke={theme.primary}
        strokeWidth={2.8}
        strokeLinecap="round"
        strokeDasharray={`${ACTIVE_RING_CIRCUMFERENCE} ${ACTIVE_RING_CIRCUMFERENCE}`}
        strokeDashoffset={dashOffset}
        rotation={-90}
        origin="16, 16"
        fill="none"
      />
      <Circle cx={16} cy={16} r={3.5} fill={theme.primary} />
    </Svg>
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
  const learnedWords = breakdown.learningCount + breakdown.reviewCount + breakdown.masteredCount;
  const inProgressWords = breakdown.learningCount + breakdown.reviewCount;
  const totalWords = Math.max(dictionaryWordCount, breakdown.total);
  const hasWords = totalWords > 0;
  const newWordsCount = hasWords ? Math.max(0, totalWords - learnedWords) : 0;
  const masteredPct = hasWords ? (breakdown.masteredCount / totalWords) * 100 : 0;
  const inProgressPct = hasWords ? (inProgressWords / totalWords) * 100 : 0;

  return (
    <View style={[styles.sectionBlock, styles.vocabDivider, { borderTopColor: theme.border }]}>
      <View style={styles.rowBetween}>
        <Text style={[styles.sectionLabel, { color: theme.textPrimary }]}>Woordenschat</Text>
        {hasWords && (
          <Text style={[styles.vocabMeta, { color: theme.textSecondary }]}>
            {learnedWords} / {totalWords.toLocaleString("nl-NL")}
          </Text>
        )}
      </View>

      {hasWords ? (
        <>
          <View style={[styles.vocabTrack, { backgroundColor: theme.surface }]}>
            {masteredPct > 0 && (
              <View
                style={[
                  styles.vocabSegment,
                  { width: `${masteredPct}%`, backgroundColor: theme.olive },
                ]}
              />
            )}
            {inProgressPct > 0 && (
              <View
                style={[
                  styles.vocabSegment,
                  { width: `${inProgressPct}%`, backgroundColor: theme.saffronIndicator },
                ]}
              />
            )}
          </View>

          <View style={styles.vocabLegend}>
            <View style={styles.vocabLegendItem}>
              <View style={[styles.vocabDot, { backgroundColor: theme.olive }]} />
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
        <Text style={[styles.emptyVocabText, { color: theme.textSecondary }]}>
          Nog geen woorden beschikbaar. Zodra de woordenlijst is geladen, zie je hier je voortgang.
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  sectionBlock: {
    gap: 10,
  },
  vocabDivider: {
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowBetween: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  sectionLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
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
  emptyVocabText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 20,
  },
});
