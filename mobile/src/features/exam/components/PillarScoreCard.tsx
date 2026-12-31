import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { CheckCircle2, XCircle } from "lucide-react-native";
import { SectionHeader, SmoothProgressBar, SurfaceCard } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

export interface ExamPillarScoreItem {
  pillar: string;
  label: string;
  correct: number;
  total: number;
  pct: number;
  passed: boolean;
}

export interface PillarScoreCardProps {
  sectionLabel: string;
  pillarScores: readonly ExamPillarScoreItem[];
  headerSummary?: {
    label: string;
    value: string;
    /** The pass mark of this attempt, always on its own line. */
    note: string;
    passed: boolean;
  };
}

/**
 * Conjunctive skill-pillar score card shared by Part 1 and Part 2 exam reports.
 * Always pairs color with pass/fail icons (WCAG 1.4.1) and omits progress bars
 * and icons when a pillar has `total === 0` ("Niet getoetst").
 */
export const PillarScoreCard: React.FC<PillarScoreCardProps> = ({
  sectionLabel,
  pillarScores,
  headerSummary,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <SurfaceCard tone="elevated" padding="md" style={styles.card}>
      {headerSummary && (
        <View style={[styles.summaryHeader, { borderBottomColor: theme.border }]}>
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>
              {headerSummary.label}
            </Text>
            <Text
              style={[
                styles.summaryValue,
                { color: headerSummary.passed ? theme.oliveText : theme.primaryText },
              ]}
            >
              {headerSummary.value}
            </Text>
          </View>
          <Text style={[styles.summaryNote, { color: theme.textSecondary }]}>
            {headerSummary.note}
          </Text>
        </View>
      )}

      <SectionHeader variant="kicker" title={sectionLabel} style={styles.sectionLabel} />

      {pillarScores.map((p, idx) => {
        const isLast = idx === pillarScores.length - 1;
        const isTested = p.total > 0;
        const rowA11yLabel = isTested
          ? `${p.label}: ${p.pct}%, ${p.correct} van ${p.total} goed, ${p.passed ? "gehaald" : "niet gehaald"}`
          : `${p.label}: Niet getoetst`;

        return (
          <View
            key={p.pillar}
            accessible
            accessibilityLabel={rowA11yLabel}
            style={[styles.pillarRow, isLast && styles.pillarRowLast]}
          >
            <View style={styles.pillarHeader}>
              <Text style={[styles.pillarName, { color: theme.textPrimary }]}>{p.label}</Text>
              <View style={styles.pillarRight}>
                {isTested ? (
                  <>
                    <Text
                      style={[
                        styles.pillarPct,
                        { color: p.passed ? theme.oliveText : theme.errorText },
                      ]}
                    >
                      {p.pct}% ({p.correct}/{p.total})
                    </Text>
                    {p.passed ? (
                      <CheckCircle2 size={16} color={theme.oliveText} />
                    ) : (
                      <XCircle size={16} color={theme.errorText} />
                    )}
                  </>
                ) : (
                  <Text style={[styles.untestedText, { color: theme.textMuted }]}>
                    Niet getoetst
                  </Text>
                )}
              </View>
            </View>

            {isTested && (
              <SmoothProgressBar
                fullWidth
                progressPct={p.pct === 0 ? 0 : Math.max(4, p.pct)}
                trackColor={theme.surface}
                fillColor={p.passed ? theme.oliveIndicator : theme.primaryIndicator}
                height={6}
              />
            )}
          </View>
        );
      })}
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  card: {
    width: "100%",
    marginBottom: 16,
  },
  summaryHeader: {
    gap: 2,
    paddingBottom: 10,
    marginBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  summaryRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    columnGap: 10,
    rowGap: 4,
  },
  summaryNote: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
  },
  summaryLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  summaryValue: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 17,
    fontVariant: ["tabular-nums"],
  },
  sectionLabel: {
    marginBottom: 12,
  },
  pillarRow: {
    marginBottom: 12,
  },
  pillarRowLast: {
    marginBottom: 0,
  },
  pillarHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "flex-start",
    columnGap: 8,
    rowGap: 4,
    marginBottom: 6,
  },
  pillarName: {
    flex: 1,
    minWidth: 0,
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
  },
  pillarRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  pillarPct: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    fontVariant: ["tabular-nums"],
  },
  untestedText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
});
