import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { CheckCircle2, XCircle } from "lucide-react-native";
import { SmoothProgressBar, SurfaceCard } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import {
  type ExamScoreRow,
  type ExamScoreState,
  type ExamTotalRow,
  formatScoreNl,
} from "../model/examResultModel";

export interface PillarScoreCardProps {
  total: ExamTotalRow;
  rows: readonly ExamScoreRow[];
}

/**
 * Score card shared by Part 1 and Part 2 exam reports. Every line has its own result, so a good
 * total stays green when a section failed the exam. Color always comes with an icon or a note
 * (WCAG 1.4.1), and a section without questions has no bar.
 */
export const PillarScoreCard: React.FC<PillarScoreCardProps> = ({ total, rows }) => {
  const theme = useSuryoyeTheme();
  const textColors: Record<ExamScoreState, string> = {
    passed: theme.oliveText,
    failed: theme.errorText,
    neutral: theme.textSecondary,
  };
  const barColors: Record<ExamScoreState, string> = {
    passed: theme.oliveIndicator,
    failed: theme.primaryIndicator,
    neutral: theme.textMuted,
  };

  const renderScore = (row: { correct: number; total: number; state: ExamScoreState }) => (
    <View style={styles.score}>
      <Text style={[styles.scoreText, { color: textColors[row.state] }]}>
        {formatScoreNl(row.correct, row.total)}
      </Text>
      {row.state === "passed" && <CheckCircle2 size={16} color={textColors.passed} />}
      {row.state === "failed" && <XCircle size={16} color={textColors.failed} />}
    </View>
  );

  const totalScoreNl = formatScoreNl(total.correct, total.total);

  return (
    <SurfaceCard tone="elevated" padding="md" style={styles.card}>
      <View
        accessible
        accessibilityLabel={`Totaal: ${totalScoreNl} goed. ${total.noteNl}`}
        style={[styles.totalRow, { borderBottomColor: theme.border }]}
      >
        <View style={styles.rowHeader}>
          <Text style={[styles.rowName, { color: theme.textPrimary }]}>Totaal</Text>
          {renderScore(total)}
        </View>
        <Text style={[styles.note, { color: theme.textSecondary }]}>{total.noteNl}</Text>
      </View>

      {rows.map((row) => (
        <View
          key={row.pillar}
          accessible
          accessibilityLabel={row.accessibilityLabelNl}
          style={styles.pillarRow}
        >
          <View style={styles.rowHeader}>
            <Text style={[styles.rowName, { color: theme.textPrimary }]}>{row.label}</Text>
            {row.total > 0 ? (
              renderScore(row)
            ) : (
              <Text style={[styles.note, { color: theme.textMuted }]}>Niet getoetst</Text>
            )}
          </View>
          {row.total > 0 && (
            <SmoothProgressBar
              fullWidth
              progressPct={row.pct === 0 ? 0 : Math.max(4, row.pct)}
              trackColor={theme.surface}
              fillColor={barColors[row.state]}
              height={6}
            />
          )}
          {row.noteNl ? (
            <Text style={[styles.note, { color: textColors[row.state] }]}>{row.noteNl}</Text>
          ) : null}
        </View>
      ))}
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  card: {
    width: "100%",
    marginBottom: 16,
    gap: 12,
  },
  totalRow: {
    gap: 2,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pillarRow: {
    gap: 6,
  },
  rowHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    columnGap: 8,
    rowGap: 4,
  },
  // The natural width, so a large font moves the score to the next line and never splits the name.
  rowName: {
    flexBasis: "auto",
    flexShrink: 1,
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
  },
  score: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  scoreText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
    fontVariant: ["tabular-nums"],
  },
  note: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
  },
});
